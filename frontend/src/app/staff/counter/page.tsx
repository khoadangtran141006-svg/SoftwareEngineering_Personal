"use client";

import { useEffect, useMemo, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Product = { id: number; name: string; price: number; imageUrl: string; sizes: Array<{ code: string; name: string; price: number }> };
type Line = { productId: number; name: string; size: string; quantity: number; price: number };
type Channel = "IN_STORE" | "GRABFOOD" | "SHOPEEFOOD";
const channelNames: Record<Channel, string> = { IN_STORE: "Tại quán", GRABFOOD: "GrabFood", SHOPEEFOOD: "ShopeeFood" };

export default function CounterPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [channel, setChannel] = useState<Channel>("IN_STORE");
  const [message, setMessage] = useState("");
  const [orderCode, setOrderCode] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { const timer = window.setTimeout(() => { void fetch(`${API}/products`).then((response) => response.json()).then((rows: Product[]) => setProducts(rows)).catch(() => setMessage("Không tải được menu. Kiểm tra kết nối rồi thử lại.")); }, 0); return () => window.clearTimeout(timer); }, []);
  const total = useMemo(() => lines.reduce((sum, line) => sum + line.price * line.quantity, 0), [lines]);
  function add(product: Product) {
    const size = product.sizes?.[0];
    if (!size) return;
    setLines((current) => [...current, { productId: product.id, name: product.name, size: size.code, quantity: 1, price: size.price }]);
  }
  async function sell(method: "Tiền mặt" | "Chuyển khoản") {
    if (!lines.length || busy) return;
    setBusy(true);
    try {
      const headers = { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" };
      const response = await fetch(`${API}/orders/counter`, { method: "POST", headers, body: JSON.stringify({ salesChannel: channel, items: lines.map((line) => ({ productId: line.productId, size: line.size, quantity: line.quantity, toppings: [] })) }) });
      const order = await response.json();
      if (!response.ok) throw new Error(order.message ?? "Không tạo được đơn");
      const paid = await fetch(`${API}/orders/${order.id}/confirm-payment`, { method: "PATCH", headers, body: JSON.stringify({ method }) });
      if (!paid.ok) throw new Error("Đơn đã tạo nhưng chưa xác nhận thanh toán; mở hàng đợi đơn để xử lý.");
      setOrderCode(order.orderCode);
      setMessage(`Đã ghi nhận ${channelNames[channel]} · ${Number(order.total).toLocaleString("vi-VN")} ₫ · ${method}`);
      setLines([]);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể hoàn tất bán hàng"); }
    finally { setBusy(false); }
  }
  return <main className="mx-auto max-w-7xl space-y-5 p-4 pb-28 sm:p-8 sm:pb-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">Bán hàng nhanh</h1><p className="mt-1 text-sm text-white/70">Chạm món để thêm vào đơn.</p></div><label className="text-sm font-semibold">Kênh bán<select value={channel} onChange={(event) => setChannel(event.target.value as Channel)} className="ml-2 rounded-xl border border-white/20 bg-[#202020] p-3"><option value="IN_STORE">Tại quán</option><option value="GRABFOOD">GrabFood</option><option value="SHOPEEFOOD">ShopeeFood</option></select></label></header>
    <p role="status" aria-live="polite">{message}</p>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section aria-label="Danh sách món" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{products.map((product) => <button key={product.id} type="button" onClick={() => add(product)} disabled={!product.sizes?.length} className="overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b] text-left transition hover:border-[#ffd339] disabled:opacity-50"><div className="aspect-[4/3] bg-[#292929] bg-cover bg-center" style={{ backgroundImage: `url("${product.imageUrl}")` }}/><span className="block p-3"><b className="line-clamp-2">{product.name}</b><small className="mt-1 block text-white/65">Từ {Number(product.sizes?.[0]?.price ?? product.price).toLocaleString("vi-VN")} ₫</small></span></button>)}</section>
      <aside className="h-fit rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 lg:sticky lg:top-4"><h2 className="text-lg font-bold">Đơn · {channelNames[channel]}</h2>{lines.length === 0 ? <p className="py-8 text-center text-sm text-white/60">Chưa chọn món</p> : <div className="mt-3 space-y-2">{lines.map((line, index) => <div key={`${line.productId}-${index}`} className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-sm"><span className="min-w-0 flex-1">{line.name} · {line.size}<label className="sr-only" htmlFor={`quantity-${index}`}>Số lượng {line.name}</label><input id={`quantity-${index}`} type="number" min="1" max="20" className="ml-2 w-16 rounded-lg border border-white/20 bg-[#111] p-1.5" value={line.quantity} onChange={(event) => setLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: Math.max(1, Math.min(20, Number(event.target.value) || 1)) } : row))}/></span><span className="whitespace-nowrap">{(line.price * line.quantity).toLocaleString("vi-VN")} ₫</span></div>)}</div>}
        <p className="flex justify-between py-4 font-bold"><span>Tổng</span><span>{total.toLocaleString("vi-VN")} ₫</span></p><div className="grid grid-cols-2 gap-2"><button type="button" disabled={!lines.length || busy} onClick={() => void sell("Tiền mặt")} className="rounded-xl bg-[#ffd339] px-3 py-3 font-bold text-black disabled:opacity-50">Thu tiền mặt</button><button type="button" disabled={!lines.length || busy} onClick={() => void sell("Chuyển khoản")} className="rounded-xl border border-[#ffd339] px-3 py-3 font-bold text-[#ffd339] disabled:opacity-50">Đã nhận chuyển khoản</button></div>
      </aside>
    </div>
    {orderCode && <section className="ticket-print mx-auto w-full max-w-[320px] rounded border border-dashed border-white/50 bg-white p-4 text-center text-black"><b>BI KAFFEE</b><p>Số gọi món</p><strong className="text-4xl">{orderCode.split("-").at(-1)?.slice(-3)}</strong><p>{orderCode}</p><button className="mt-3 rounded border border-black px-3 py-2 print:hidden" onClick={() => window.print()}>In phiếu 80mm</button></section>}
    <style jsx global>{`@media print{@page{size:80mm auto;margin:4mm}body *{visibility:hidden}.ticket-print,.ticket-print *{visibility:visible}.ticket-print{position:absolute;left:0;top:0;width:72mm;max-width:none;border:0;font-family:monospace}}`}</style>
  </main>;
}
