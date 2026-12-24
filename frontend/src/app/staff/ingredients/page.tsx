"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Ingredient = { id: number; name: string; purchase_unit: string; usage_unit: string; conversion_factor: number; stock: number; warning_threshold: number; average_cost: number; used_4h?:number };
type Product = { id: number; name: string };
type Topping = { id: number; name: string };
type Movement = { id: number; name: string; kind: string; quantity: number; usage_unit: string; actorName: string | null; created_at: string };

export default function IngredientsPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [message, setMessage] = useState("");
  const [ingredient, setIngredient] = useState({ name: "", purchaseUnit: "kg", usageUnit: "g", conversionFactor: "1000", warningThreshold: "0" });
  const [recipe, setRecipe] = useState({ productId: "", sizeCode: "*", ingredientId: "", quantity: "" });
  const [purchase, setPurchase] = useState({ supplier: "", ingredientId: "", quantity: "", unitCost: "" });
  const [toppingRecipe, setToppingRecipe] = useState({ toppingId: "", ingredientId: "", quantity: "" });
  const [adjustment, setAdjustment] = useState({ ingredientId: "", kind: "WASTE", quantity: "", note: "" });

  async function api<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${API}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message ?? "Yêu cầu không thành công");
    return data as T;
  }

  async function load() {
    try {
      const [stock, menu, drinks, history] = await Promise.all([
        api<Ingredient[]>("/admin/stock/overview"),
        api<{ toppings: Topping[] }>("/admin/menu"),
        fetch(`${API}/products`).then(response => response.json() as Promise<Product[]>),
        api<Movement[]>("/admin/stock/movements"),
      ]);
      setIngredients(stock); setToppings(menu.toppings); setProducts(drinks); setMovements(history);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không tải được kho"); }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ingredientSelect = (value: string, onChange: (id: string) => void) => <select required className="w-full rounded border p-2" value={value} onChange={event => onChange(event.target.value)}><option value="">Chọn nguyên liệu</option>{ingredients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>;

  return <main className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Kho nguyên liệu</h1><p role="status">{message}</p>
    <section className="grid gap-4 lg:grid-cols-3">
      <form className="space-y-2 rounded-2xl border bg-[#202020] p-4" onSubmit={async event => { event.preventDefault(); try { await api("/admin/ingredients", { ...ingredient, conversionFactor: Number(ingredient.conversionFactor), warningThreshold: Number(ingredient.warningThreshold) }); setMessage("Đã lưu nguyên liệu"); await load(); } catch (error) { setMessage(String(error)); } }}>
        <h2 className="font-semibold">Nguyên liệu và quy đổi</h2><input required className="w-full rounded border p-2" placeholder="Tên nguyên liệu" value={ingredient.name} onChange={event => setIngredient({ ...ingredient, name: event.target.value })} />
        <div className="flex gap-2"><input required className="w-full rounded border p-2" placeholder="Đơn vị nhập" value={ingredient.purchaseUnit} onChange={event => setIngredient({ ...ingredient, purchaseUnit: event.target.value })} /><input required className="w-full rounded border p-2" placeholder="Đơn vị dùng" value={ingredient.usageUnit} onChange={event => setIngredient({ ...ingredient, usageUnit: event.target.value })} /></div>
        <input required type="number" min="0.0001" step="0.0001" className="w-full rounded border p-2" placeholder="Số đơn vị dùng trên một đơn vị nhập" value={ingredient.conversionFactor} onChange={event => setIngredient({ ...ingredient, conversionFactor: event.target.value })} />
        <input type="number" min="0" step="0.01" className="w-full rounded border p-2" placeholder="Ngưỡng cảnh báo" value={ingredient.warningThreshold} onChange={event => setIngredient({ ...ingredient, warningThreshold: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 text-white">Lưu nguyên liệu</button>
      </form>
      <form className="space-y-2 rounded-2xl border bg-[#202020] p-4" onSubmit={async event => { event.preventDefault(); try { await api("/admin/stock/receipt", { supplier: purchase.supplier, items: [{ ingredientId: Number(purchase.ingredientId), quantity: Number(purchase.quantity), unitCost: Number(purchase.unitCost) }] }); setMessage("Đã nhập kho và ghi nhận khoản chi"); await load(); } catch (error) { setMessage(String(error)); } }}>
        <h2 className="font-semibold">Phiếu nhập</h2><input required className="w-full rounded border p-2" placeholder="Nhà cung cấp" value={purchase.supplier} onChange={event => setPurchase({ ...purchase, supplier: event.target.value })} />{ingredientSelect(purchase.ingredientId, ingredientId => setPurchase({ ...purchase, ingredientId }))}
        <input required type="number" min="0.0001" step="0.01" className="w-full rounded border p-2" placeholder="Số lượng nhập" value={purchase.quantity} onChange={event => setPurchase({ ...purchase, quantity: event.target.value })} /><input required type="number" min="0" step="1" className="w-full rounded border p-2" placeholder="Đơn giá mỗi đơn vị nhập (VND)" value={purchase.unitCost} onChange={event => setPurchase({ ...purchase, unitCost: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 text-white">Ghi nhận phiếu nhập</button>
      </form>
      <form className="space-y-2 rounded-2xl border bg-[#202020] p-4" onSubmit={async event => { event.preventDefault(); try { await api("/admin/recipes", { productId: Number(recipe.productId), sizeCode: recipe.sizeCode, items: [{ ingredientId: Number(recipe.ingredientId), quantity: Number(recipe.quantity) }] }); setMessage("Đã lưu thành phần công thức"); } catch (error) { setMessage(String(error)); } }}>
        <h2 className="font-semibold">Công thức món theo size</h2><select required className="w-full rounded border p-2" value={recipe.productId} onChange={event => setRecipe({ ...recipe, productId: event.target.value })}><option value="">Chọn món</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select>
        <input required className="w-full rounded border p-2" placeholder="Size (* dùng chung)" value={recipe.sizeCode} onChange={event => setRecipe({ ...recipe, sizeCode: event.target.value })} />{ingredientSelect(recipe.ingredientId, ingredientId => setRecipe({ ...recipe, ingredientId }))}<input required type="number" min="0.0001" step="0.01" className="w-full rounded border p-2" placeholder="Lượng dùng mỗi ly" value={recipe.quantity} onChange={event => setRecipe({ ...recipe, quantity: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 text-white">Lưu thành phần</button>
      </form>
    </section>
    <section className="grid gap-4 sm:grid-cols-2">
      <form className="space-y-2 rounded-2xl border bg-[#202020] p-4" onSubmit={async event => { event.preventDefault(); try { await api("/admin/topping-recipes", { toppingId: Number(toppingRecipe.toppingId), ingredientId: Number(toppingRecipe.ingredientId), quantity: Number(toppingRecipe.quantity) }); setMessage("Đã lưu công thức topping"); } catch (error) { setMessage(String(error)); } }}>
        <h2 className="font-semibold">Công thức topping</h2><select required className="w-full rounded border p-2" value={toppingRecipe.toppingId} onChange={event => setToppingRecipe({ ...toppingRecipe, toppingId: event.target.value })}><option value="">Chọn topping</option>{toppings.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{ingredientSelect(toppingRecipe.ingredientId, ingredientId => setToppingRecipe({ ...toppingRecipe, ingredientId }))}<input required type="number" min="0.0001" step="0.01" className="w-full rounded border p-2" placeholder="Lượng dùng mỗi phần topping" value={toppingRecipe.quantity} onChange={event => setToppingRecipe({ ...toppingRecipe, quantity: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 text-white">Lưu công thức topping</button>
      </form>
      <form className="space-y-2 rounded-2xl border bg-[#202020] p-4" onSubmit={async event => { event.preventDefault(); try { await api("/admin/stock/adjust", { ingredientId: Number(adjustment.ingredientId), kind: adjustment.kind, quantity: Number(adjustment.quantity), note: adjustment.note }); setMessage("Đã ghi nhận kiểm kê hoặc hao hụt"); await load(); } catch (error) { setMessage(String(error)); } }}>
        <h2 className="font-semibold">Kiểm kê hoặc hao hụt</h2>{ingredientSelect(adjustment.ingredientId, ingredientId => setAdjustment({ ...adjustment, ingredientId }))}<select className="w-full rounded border p-2" value={adjustment.kind} onChange={event => setAdjustment({ ...adjustment, kind: event.target.value })}><option value="WASTE">Ghi hao hụt</option><option value="COUNT">Kiểm kê tồn thực tế</option></select><input required type="number" min="0" step="0.01" className="w-full rounded border p-2" placeholder={adjustment.kind === "COUNT" ? "Tồn thực tế" : "Lượng hao hụt"} value={adjustment.quantity} onChange={event => setAdjustment({ ...adjustment, quantity: event.target.value })} /><input className="w-full rounded border p-2" placeholder="Ghi chú" value={adjustment.note} onChange={event => setAdjustment({ ...adjustment, note: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 text-white">Ghi kho</button>
      </form>
    </section>
    <section className="grid gap-3 sm:grid-cols-2"><article className="rounded-2xl border border-white/10 bg-[#202020] p-4"><span className="text-sm text-white/60">Giá trị tồn kho ước tính</span><strong className="mt-2 block text-2xl text-[#ffd339]">{ingredients.reduce((sum,item)=>sum+Number(item.stock)*Number(item.average_cost),0).toLocaleString("vi-VN")} ₫</strong></article><article className="rounded-2xl border border-white/10 bg-[#202020] p-4"><span className="text-sm text-white/60">Mức cảnh báo</span><strong className="mt-2 block text-2xl">{ingredients.filter(item=>Number(item.stock)<=Number(item.warning_threshold)).length} nguyên liệu</strong></article></section>
    <section className="space-y-3"><h2 className="text-lg font-semibold">Tình trạng tồn và gợi ý nhập</h2>{ingredients.map(item=>{const rate=Number(item.used_4h??0)/4;const hours=rate?Number(item.stock)/rate:null;const low=Number(item.stock)<=Number(item.warning_threshold);const watch=!low&&hours!==null&&hours<24;const recommend=Math.max(0,Math.ceil((Math.max(Number(item.warning_threshold)*2,rate*8)-Number(item.stock))/Number(item.conversion_factor)*10)/10);return <article key={item.id} className="rounded-2xl border border-white/10 bg-[#202020] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-bold">{item.name}</h3><p className="text-sm text-white/65">{Number(item.stock).toLocaleString("vi-VN")} {item.usage_unit} / ngưỡng {Number(item.warning_threshold).toLocaleString("vi-VN")} · giá trị {(Number(item.stock)*Number(item.average_cost)).toLocaleString("vi-VN")} ₫</p><p className="text-xs text-white/50">Dự báo: {hours===null?"chưa đủ dữ liệu bán 4 giờ":"còn khoảng "+hours.toFixed(1)+" giờ"}</p></div><span className={`rounded-full px-3 py-1 text-sm font-semibold ${low?"bg-[#ff534d]/15 text-[#ff817d]":watch?"bg-[#ffd339]/15 text-[#ffd339]":"bg-emerald-500/15 text-emerald-300"}`}>{low?"Sắp hết":watch?"Theo dõi":"Ổn định"}</span></div>{recommend>0&&<button type="button" onClick={()=>setPurchase({...purchase,ingredientId:String(item.id),quantity:String(recommend),unitCost:String(Math.round(Number(item.average_cost)*Number(item.conversion_factor)))})} className="mt-3 rounded-lg border border-[#ffd339]/40 px-3 py-2 text-sm font-semibold text-[#ffd339]">Duyệt gợi ý: nhập khoảng {recommend} {item.purchase_unit}</button>}</article>})}</section>
    <section className="overflow-x-auto rounded-2xl border bg-[#202020] p-4"><h2 className="mb-3 font-semibold">Lịch sử kho gần đây</h2><table className="w-full min-w-[650px] text-left text-sm"><thead><tr className="border-b"><th className="p-2">Thời gian</th><th>Nguyên liệu</th><th>Loại</th><th>Lượng</th><th>Người thao tác</th></tr></thead><tbody>{movements.map(move => <tr key={move.id} className="border-b"><td className="p-2">{new Date(move.created_at).toLocaleString("vi-VN")}</td><td>{move.name}</td><td>{move.kind}</td><td>{move.quantity} {move.usage_unit}</td><td>{move.actorName ?? "Hệ thống"}</td></tr>)}</tbody></table></section>
  </main>;
}
