"use client";

import { useEffect, useRef, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Category = { id: number; name: string; slug: string };
type Product = { id: number; name: string; price: number; isActive: boolean; categoryId: number | null; imageUrl: string | null; description: string | null };
type Topping = { id: number; name: string; price: number; is_active: boolean };
type Promotion = { id: number; code: string; discount_percent: number; discount_amount: number; is_active: boolean };
type Data = { categories: Category[]; products: Product[]; toppings: Topping[]; promotions: Promotion[] };

export default function MenuAdmin() {
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ name: "", categoryId: "", price: "", imageUrl: "", description: "" });
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const formSectionRef = useRef<HTMLElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [size, setSize] = useState({ productId: "", code: "M", name: "Vừa", price: "" });
  const [topping, setTopping] = useState({ name: "", price: "" });
  const [promotion, setPromotion] = useState({ code: "", discountPercent: "10" });
  const [association, setAssociation] = useState({ productId: "", toppingId: "" });
  const [category, setCategory] = useState({ name: "", slug: "" });

  async function call<T = unknown>(path: string, body?: unknown, method = "POST"): Promise<T> {
    const response = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error((result as { message?: string }).message ?? "Có lỗi xảy ra");
    return result as T;
  }
  async function load() { try { setData(await call<Data>("/admin/menu", undefined, "GET")); } catch (error) { setMsg(error instanceof Error ? error.message : "Không tải được menu"); } }
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function deleteItem(path: string, label: string) {
    if (!window.confirm(`Xóa ${label}? Mục này sẽ không còn bán hoặc áp dụng. Đơn cũ vẫn giữ nguyên thông tin.`)) return;
    setBusy(true);
    try { await call(path, undefined, "DELETE"); setMsg(`Đã xóa ${label}`); await load(); }
    catch (error) { setMsg(error instanceof Error ? error.message : `Không xóa được ${label}`); }
    finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file) return;
    const body = new FormData(); body.append("file", file);
    const response = await fetch(`${API}/admin/uploads/menu-image`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}` }, body });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message ?? "Không tải được ảnh");
    setForm((current) => ({ ...current, imageUrl: result.imageUrl }));
  }
  function editProduct(product: Product) {
    setEditingProductId(product.id);
    setForm({
      name: product.name,
      categoryId: product.categoryId === null ? "" : String(product.categoryId),
      price: String(product.price),
      imageUrl: product.imageUrl ?? "",
      description: product.description ?? "",
    });
    if (imageInputRef.current) imageInputRef.current.value = "";
    setMsg(`Đang chỉnh sửa món: ${product.name}`);
    formSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function cancelProductEdit() {
    setEditingProductId(null);
    setForm({ name: "", categoryId: "", price: "", imageUrl: "", description: "" });
    if (imageInputRef.current) imageInputRef.current.value = "";
    setMsg("Đã hủy chỉnh sửa món");
  }

  return <main className="mx-auto max-w-6xl space-y-6 p-4 pb-28 sm:p-8">
    <header><h1 className="text-3xl font-semibold">Quản lý menu</h1><p role="status" aria-live="polite" className="mt-2 text-sm text-white/80">{msg}</p></header>
    <section ref={formSectionRef} className="scroll-mt-6 rounded-2xl border border-white/10 bg-[#202020] p-4"><h2 className="mb-3 text-lg font-semibold">{editingProductId === null ? "Thêm món" : "Chỉnh sửa món"}</h2><form onSubmit={async (event) => { event.preventDefault(); setBusy(true); try { const product = { ...form, categoryId: Number(form.categoryId), price: Number(form.price) }; if (editingProductId === null) { await call("/admin/menu/products", product); setMsg("Đã lưu món"); setForm({ ...form, name: "", price: "", imageUrl: "" }); } else { await call("/admin/menu/product-update", { ...product, productId: editingProductId }); setMsg("Đã cập nhật món"); setEditingProductId(null); setForm({ name: "", categoryId: "", price: "", imageUrl: "", description: "" }); if (imageInputRef.current) imageInputRef.current.value = ""; } await load(); } catch (error) { setMsg(error instanceof Error ? error.message : "Không lưu được món"); } finally { setBusy(false); } }} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <input required placeholder="Tên món" className="rounded-xl border border-white/20 bg-[#111] p-3 text-white" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
      <select required className="rounded-xl border border-white/20 p-3" value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })}><option value="">Chọn danh mục</option>{data?.categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
      <input required type="number" min="0" step="1" placeholder="Giá cơ bản (VND)" className="rounded-xl border border-white/20 bg-[#111] p-3 text-white" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
      <input placeholder="Mô tả" className="rounded-xl border border-white/20 bg-[#111] p-3 text-white" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
      <label className="rounded-xl border border-white/20 p-3 text-sm">Ảnh món JPG/PNG/WebP, tối đa 5 MB<input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 block w-full" onChange={(event) => void upload(event.target.files?.[0]).catch((error: unknown) => setMsg(error instanceof Error ? error.message : "Không tải được ảnh"))} /></label>
      <input required placeholder="URL ảnh" className="rounded-xl border border-white/20 bg-[#111] p-3 text-white" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} />
      <div className="flex gap-2">
        <button disabled={busy} className="flex-1 rounded-xl bg-[#ffd339] p-3 font-semibold text-black disabled:opacity-60">{editingProductId === null ? "Thêm món" : "Lưu thay đổi"}</button>
        {editingProductId !== null && <button type="button" disabled={busy} onClick={cancelProductEdit} className="rounded-xl border border-white/20 px-4 py-3 disabled:opacity-60">Hủy</button>}
      </div>
    </form></section>

    <section className="rounded-2xl border border-white/10 bg-[#202020] p-4"><h2 className="mb-3 text-lg font-semibold">Món đang có</h2><div className="grid gap-2 sm:grid-cols-2">{data?.products.map((product) => <article key={product.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 p-3"><div className="min-w-0 flex-1"><b>{product.name}</b><small className="block text-white/70">{product.price.toLocaleString("vi-VN")} ₫ · {product.isActive ? "Đang bán" : "Đã ẩn"}</small></div>
      <button type="button" disabled={busy} onClick={() => editProduct(product)} className="rounded-lg border border-white/20 px-3 py-2">Sửa</button>
      <button type="button" disabled={busy} onClick={async () => { try { await call("/admin/menu/product-active", { productId: product.id, isActive: !product.isActive }); setMsg(product.isActive ? "Đã ẩn món" : "Đã hiện món"); await load(); } catch (error) { setMsg(error instanceof Error ? error.message : "Không cập nhật được món"); } }} className="rounded-lg border border-white/20 px-3 py-2">{product.isActive ? "Ẩn món" : "Hiện món"}</button>
      <button type="button" disabled={busy} onClick={() => void deleteItem(`/admin/menu/products/${product.id}`, `món ${product.name}`)} className="rounded-lg border border-[#ff5a54]/60 px-3 py-2 font-semibold text-[#ff8b85]">Xóa</button></article>)}</div></section>

    <section className="grid gap-4 lg:grid-cols-3">
      <form className="space-y-2 rounded-2xl border border-white/10 bg-[#202020] p-4" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/menu/sizes", { ...size, productId: Number(size.productId), price: Number(size.price) }); setMsg("Đã lưu size"); } catch (error) { setMsg(error instanceof Error ? error.message : "Không lưu được size"); } }}><h2 className="font-semibold">Size và giá</h2><select required className="w-full rounded border border-white/20 p-2" value={size.productId} onChange={(event) => setSize({ ...size, productId: event.target.value })}><option value="">Chọn món</option>{data?.products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><input className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Mã size S/M/L" value={size.code} onChange={(event) => setSize({ ...size, code: event.target.value })} /><input className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Tên size" value={size.name} onChange={(event) => setSize({ ...size, name: event.target.value })} /><input required type="number" min="0" step="1" className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Giá VND" value={size.price} onChange={(event) => setSize({ ...size, price: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 font-semibold text-black">Lưu size</button></form>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#202020] p-4"><form className="space-y-2" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/menu/toppings", { ...topping, price: Number(topping.price) }); setMsg("Đã thêm topping"); setTopping({ name: "", price: "" }); await load(); } catch (error) { setMsg(error instanceof Error ? error.message : "Không lưu được topping"); } }}><h2 className="font-semibold">Topping và giá</h2><input required className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Tên topping" value={topping.name} onChange={(event) => setTopping({ ...topping, name: event.target.value })} /><input required type="number" min="0" step="1" className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Giá VND" value={topping.price} onChange={(event) => setTopping({ ...topping, price: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 font-semibold text-black">Thêm topping</button></form>
        <div className="space-y-2">{data?.toppings.map((item) => <article key={item.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-3"><span className="min-w-0 flex-1"><b>{item.name}</b><small className="block text-white/70">{item.price.toLocaleString("vi-VN")} ₫{!item.is_active && " · Đã tắt"}</small></span><button type="button" disabled={busy} onClick={() => void deleteItem(`/admin/menu/toppings/${item.id}`, `topping ${item.name}`)} className="rounded-lg border border-[#ff5a54]/60 px-3 py-2 font-semibold text-[#ff8b85]">Xóa</button></article>)}</div><p className="text-xs text-white/65">Topping được áp dụng theo từng món qua thiết lập menu.</p></section>

      <section className="space-y-3 rounded-2xl border border-white/10 bg-[#202020] p-4"><form className="space-y-2" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/menu/promotions", { code: promotion.code, discountPercent: Number(promotion.discountPercent) }); setMsg("Đã lưu khuyến mãi"); setPromotion({ code: "", discountPercent: "10" }); await load(); } catch (error) { setMsg(error instanceof Error ? error.message : "Không lưu được mã"); } }}><h2 className="font-semibold">Mã khuyến mãi</h2><input required className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Mã" value={promotion.code} onChange={(event) => setPromotion({ ...promotion, code: event.target.value })} /><input required type="number" min="0" max="100" className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="% giảm" value={promotion.discountPercent} onChange={(event) => setPromotion({ ...promotion, discountPercent: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 font-semibold text-black">Lưu khuyến mãi</button></form>
        <div className="space-y-2">{data?.promotions.map((item) => <article key={item.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-3"><span className="min-w-0 flex-1"><b>{item.code}</b><small className="block text-white/70">Giảm {item.discount_percent}%{item.discount_amount ? ` + ${item.discount_amount.toLocaleString("vi-VN")} ₫` : ""}{!item.is_active && " · Đã tắt"}</small></span><button type="button" disabled={busy} onClick={() => void deleteItem(`/admin/menu/promotions/${item.id}`, `mã ${item.code}`)} className="rounded-lg border border-[#ff5a54]/60 px-3 py-2 font-semibold text-[#ff8b85]">Xóa</button></article>)}</div></section>
    </section>
    <section className="grid gap-4 sm:grid-cols-2"><form className="space-y-2 rounded-2xl border border-white/10 bg-[#202020] p-4" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/categories", category); setMsg("Đã thêm danh mục"); await load(); } catch (error) { setMsg(error instanceof Error ? error.message : "Không lưu được danh mục"); } }}><h2 className="font-semibold">Thêm danh mục</h2><input required className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Tên danh mục" value={category.name} onChange={(event) => setCategory({ ...category, name: event.target.value })} /><input required className="w-full rounded border border-white/20 bg-[#111] p-2 text-white" placeholder="Mã danh mục" value={category.slug} onChange={(event) => setCategory({ ...category, slug: event.target.value })} /><button className="rounded bg-[#ffd339] p-2 font-semibold text-black">Thêm danh mục</button></form>
      <form className="space-y-2 rounded-2xl border border-white/10 bg-[#202020] p-4" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/menu/product-toppings", { productId: Number(association.productId), toppingId: Number(association.toppingId), enabled: true }); setMsg("Đã gắn topping vào món"); } catch (error) { setMsg(error instanceof Error ? error.message : "Không gắn được topping"); } }}><h2 className="font-semibold">Topping áp dụng cho món</h2><select required className="w-full rounded border border-white/20 p-2" value={association.productId} onChange={(event) => setAssociation({ ...association, productId: event.target.value })}><option value="">Chọn món</option>{data?.products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select required className="w-full rounded border border-white/20 p-2" value={association.toppingId} onChange={(event) => setAssociation({ ...association, toppingId: event.target.value })}><option value="">Chọn topping</option>{data?.toppings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><button className="rounded bg-[#ffd339] p-2 font-semibold text-black">Áp dụng topping</button></form></section>
  </main>;
}
