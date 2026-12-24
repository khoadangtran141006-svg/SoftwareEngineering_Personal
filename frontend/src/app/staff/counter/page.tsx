"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock3, QrCode, ShoppingBag } from "lucide-react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const PENDING_KEY = "bike-counter-pending-vietqr-order";
type Topping = { id: number; name: string; price: number };
type Size = { code: string; name: string; price: number };
type Product = { id: number; name: string; price: number; imageUrl: string; sizes: Size[]; toppings: Topping[] };
type Line = { productId: number; name: string; size: string; quantity: number; price: number; toppings: string[]; note: string };
type Channel = "IN_STORE" | "GRABFOOD" | "SHOPEEFOOD";
type PendingOrder = { id: number; orderCode: string; total: number; channel: Channel };
type PaymentInfo = { id: number; orderCode: string; status: string; total: number; paymentReference: string | null; expiresAt: string; expired: boolean; qrUrl: string | null };
const channelNames: Record<Channel, string> = { IN_STORE: "Tại quán", GRABFOOD: "GrabFood", SHOPEEFOOD: "ShopeeFood" };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${getToken()}`, ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers } });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (result as { message?: string | string[] }).message;
    throw new Error(Array.isArray(message) ? message.join(". ") : message ?? "Yêu cầu không thành công.");
  }
  return result as T;
}
function money(value: number) { return `${value.toLocaleString("vi-VN")} ₫`; }

export default function CounterPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [lines, setLines] = useState<Line[]>([]);
  const [channel, setChannel] = useState<Channel>("IN_STORE");
  const [message, setMessage] = useState("");
  const [ticketOrder, setTicketOrder] = useState("");
  const [busy, setBusy] = useState(false);
  const [customizing, setCustomizing] = useState<Product | null>(null);
  const [selectedSize, setSelectedSize] = useState("");
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState<PendingOrder | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetch(`${API}/products`).then(async (response) => { if (!response.ok) throw new Error("Không tải được menu."); setProducts(await response.json() as Product[]); }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : "Không tải được menu."));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = sessionStorage.getItem(PENDING_KEY);
      if (!saved) return;
      try { const order = JSON.parse(saved) as PendingOrder; if (Number.isSafeInteger(order.id) && order.id > 0 && order.channel === "IN_STORE") setPending(order); }
      catch { sessionStorage.removeItem(PENDING_KEY); }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!pending || pending.channel !== "IN_STORE") return;
    let active = true;
    const poll = async () => {
      try {
        const info = await request<PaymentInfo>(`/payments/vietqr/orders/${pending.id}`);
        if (!active) return;
        setPaymentInfo(info);
        if (info.status === "PAID") { sessionStorage.removeItem(PENDING_KEY); setTicketOrder(info.orderCode); setPending(null); setLines([]); setMessage(`Đã nhận ${money(info.total)} qua VietQR · ${info.orderCode}`); }
      } catch (error) { if (active) setMessage(error instanceof Error ? error.message : "Không tải được trạng thái đơn."); }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [pending]);

  const total = useMemo(() => lines.reduce((sum, line) => sum + line.price * line.quantity, 0), [lines]);
  function openProduct(product: Product) { if (!product.sizes?.length) return; setCustomizing(product); setSelectedSize(product.sizes[0].code); setSelectedToppings([]); setNote(""); }
  function addCustomizedProduct() {
    if (!customizing) return;
    const size = customizing.sizes.find((item) => item.code === selectedSize);
    if (!size) return;
    const toppings = customizing.toppings.filter((item) => selectedToppings.includes(item.name));
    setLines((current) => [...current, { productId: customizing.id, name: customizing.name, size: size.code, quantity: 1, price: size.price + toppings.reduce((sum, item) => sum + item.price, 0), toppings: toppings.map((item) => item.name), note: note.trim() }]);
    setCustomizing(null);
  }
  async function createOrder() {
    if (!lines.length || busy || pending) return;
    setBusy(true); setMessage("");
    try {
      if (channel === "IN_STORE") await request<{ configured: true }>("/payments/vietqr/config");
      const order = await request<{ id: number; orderCode: string; total: number }>("/orders/counter", { method: "POST", body: JSON.stringify({ salesChannel: channel, items: lines.map((line) => ({ productId: line.productId, size: line.size, quantity: line.quantity, toppings: line.toppings, note: line.note })) }) });
      if (channel === "IN_STORE") { const next = { ...order, channel }; sessionStorage.setItem(PENDING_KEY, JSON.stringify(next)); setPending(next); setPaymentInfo(null); }
      else { setPending({ ...order, channel }); setMessage(`Đơn ${channelNames[channel]} đang chờ ghi nhận theo quy trình hiện tại.`); }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể tạo đơn."); }
    finally { setBusy(false); }
  }
  async function confirmExternal(method: "Tiền mặt" | "Chuyển khoản") {
    if (!pending || pending.channel === "IN_STORE" || busy) return;
    setBusy(true);
    try { await request(`/orders/${pending.id}/confirm-payment`, { method: "PATCH", body: JSON.stringify({ method }) }); setTicketOrder(pending.orderCode); setMessage(`Đã ghi nhận ${channelNames[pending.channel]} · ${money(pending.total)} · ${method}`); setPending(null); setLines([]); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Không xác nhận được đơn."); }
    finally { setBusy(false); }
  }
  async function manualConfirmTransfer() {
    if (!pending || pending.channel !== "IN_STORE" || busy || !window.confirm("Bạn đã kiểm tra ứng dụng MBBank và xác nhận đã nhận đúng số tiền?")) return;
    setBusy(true);
    try { await request(`/orders/${pending.id}/confirm-payment`, { method: "PATCH", body: JSON.stringify({ method: "Chuyển khoản" }) }); sessionStorage.removeItem(PENDING_KEY); setTicketOrder(pending.orderCode); setMessage(`Đã xác nhận chuyển khoản · ${pending.orderCode}`); setPending(null); setPaymentInfo(null); setLines([]); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Không xác nhận được chuyển khoản."); }
    finally { setBusy(false); }
  }
  async function cancelPending() {
    if (!pending || busy || !window.confirm("Hủy đơn đang chờ thanh toán?")) return;
    setBusy(true);
    try { await request(`/orders/${pending.id}/cancel-counter`, { method: "PATCH" }); sessionStorage.removeItem(PENDING_KEY); setPending(null); setPaymentInfo(null); setMessage("Đơn đã được hủy và kho được hoàn lại."); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Không hủy được đơn."); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-7xl space-y-5 p-4 pb-28 sm:p-8 sm:pb-8">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-3xl font-bold">Bán hàng nhanh</h1><p className="mt-1 text-sm text-white/70">Chọn món, size và topping trước khi tạo đơn.</p></div><label className="text-sm font-semibold">Kênh bán<select disabled={Boolean(pending)} value={channel} onChange={(event) => setChannel(event.target.value as Channel)} className="ml-2 rounded-xl border border-white/20 bg-[#202020] p-3 text-white"><option value="IN_STORE">Tại quán</option><option value="GRABFOOD">GrabFood</option><option value="SHOPEEFOOD">ShopeeFood</option></select></label></header>
    <p role="status" aria-live="polite">{message}</p>
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section aria-label="Danh sách món" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{products.map((product) => <button key={product.id} type="button" onClick={() => openProduct(product)} disabled={!product.sizes?.length || Boolean(pending)} className="overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b1b] text-left transition hover:border-[#ffd339] disabled:opacity-50"><div className="aspect-[4/3] bg-[#292929] bg-cover bg-center" style={{ backgroundImage: `url("${product.imageUrl}")` }} /><span className="block p-3"><b className="line-clamp-2">{product.name}</b><small className="mt-1 block text-white/70">Từ {Number(product.sizes?.[0]?.price ?? product.price).toLocaleString("vi-VN")} ₫</small></span></button>)}</section>
      <aside className="h-fit rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 lg:sticky lg:top-4"><h2 className="flex items-center gap-2 text-lg font-bold"><ShoppingBag size={19} /> Đơn · {channelNames[channel]}</h2>{lines.length === 0 ? <p className="py-8 text-center text-sm text-white/60">Chưa chọn món</p> : <div className="mt-3 space-y-2">{lines.map((line, index) => <div key={`${line.productId}-${index}`} className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 text-sm"><span className="min-w-0 flex-1">{line.name} · {line.size}{line.toppings.length > 0 && <small className="block text-white/60">{line.toppings.join(", ")}</small>}<label className="sr-only" htmlFor={`quantity-${index}`}>Số lượng {line.name}</label><input id={`quantity-${index}`} type="number" min="1" max="20" className="ml-2 w-16 rounded-lg border border-white/20 bg-[#111] p-1.5 text-white" value={line.quantity} onChange={(event) => setLines((current) => current.map((row, rowIndex) => rowIndex === index ? { ...row, quantity: Math.max(1, Math.min(20, Number(event.target.value) || 1)) } : row))} /></span><span className="whitespace-nowrap">{money(line.price * line.quantity)}</span></div>)}</div>}
        <p className="flex justify-between py-4 font-bold"><span>Tổng tạm tính</span><span>{money(total)}</span></p>
        {pending?.channel === "IN_STORE" ? <div className="rounded-xl border border-[#ffd339]/40 bg-[#29251a] p-3 text-sm">Đơn {pending.orderCode} đang chờ thanh toán VietQR.</div> : pending && <div className="space-y-2"><p className="text-sm text-white/70">Đơn {pending.orderCode} · {money(pending.total)}</p><div className="grid grid-cols-2 gap-2"><button type="button" disabled={busy} onClick={() => void confirmExternal("Tiền mặt")} className="rounded-xl bg-[#ffd339] px-3 py-3 font-bold text-black disabled:opacity-50">Thu tiền mặt</button><button type="button" disabled={busy} onClick={() => void confirmExternal("Chuyển khoản")} className="rounded-xl border border-[#ffd339] px-3 py-3 font-bold text-[#ffd339] disabled:opacity-50">Đã nhận chuyển khoản</button></div></div>}
        {!pending && <button type="button" disabled={!lines.length || busy} onClick={() => void createOrder()} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#ffd339] px-3 py-3 font-bold text-black disabled:opacity-50">{busy ? "Đang tạo đơn…" : channel === "IN_STORE" ? <><QrCode size={18} /> Tạo đơn và hiện QR</> : "Tạo đơn"}</button>}
      </aside>
    </div>
    {customizing && <div className="fixed inset-0 z-40 grid place-items-center overflow-y-auto bg-black/80 p-4"><section role="dialog" aria-modal="true" aria-labelledby="customize-title" className="my-5 w-full max-w-lg rounded-3xl border border-white/10 bg-[#1b1b1b] p-5"><h2 id="customize-title" className="text-xl font-black">{customizing.name}</h2><label className="mt-4 block text-sm font-semibold">Size<select value={selectedSize} onChange={(event) => setSelectedSize(event.target.value)} className="mt-2 w-full rounded-xl border border-white/20 bg-[#111] p-3 text-white">{customizing.sizes.map((item) => <option key={item.code} value={item.code}>{item.name} · {money(item.price)}</option>)}</select></label><fieldset className="mt-4"><legend className="text-sm font-semibold">Topping</legend>{customizing.toppings.length ? <div className="mt-2 space-y-2">{customizing.toppings.map((item) => <label key={item.id} className="flex items-center gap-2 rounded-xl border border-white/10 p-3"><input type="checkbox" checked={selectedToppings.includes(item.name)} onChange={(event) => setSelectedToppings((current) => event.target.checked ? [...current, item.name] : current.filter((name) => name !== item.name))} className="accent-[#ffd339]" /><span className="flex-1">{item.name}</span><span>{money(item.price)}</span></label>)}</div> : <p className="mt-2 text-sm text-white/60">Món này chưa có topping.</p>}</fieldset><label className="mt-4 block text-sm font-semibold">Ghi chú<input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} placeholder="Ít đường, ít đá…" className="mt-2 h-12 w-full rounded-xl border border-white/20 bg-[#111] px-3 text-white" /></label><div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => setCustomizing(null)} className="rounded-xl border border-white/20 p-3 font-semibold">Đóng</button><button type="button" onClick={addCustomizedProduct} className="rounded-xl bg-[#ffd339] p-3 font-bold text-black">Thêm món</button></div></section></div>}
    {pending?.channel === "IN_STORE" && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/80 p-4"><section role="dialog" aria-modal="true" aria-labelledby="counter-qr-title" className="my-5 w-full max-w-md rounded-3xl border border-white/15 bg-[#1b1b1b] p-5 shadow-2xl"><h2 id="counter-qr-title" className="text-xl font-black">Thanh toán tại quầy · VietQR</h2><p className="mt-1 text-sm text-white/70">Mã đơn {paymentInfo?.orderCode ?? pending.orderCode}</p>{paymentInfo?.qrUrl ? <><div className="mx-auto mt-4 max-w-[300px] rounded-2xl bg-white p-3"><img src={paymentInfo.qrUrl} alt={`VietQR thanh toán ${money(paymentInfo.total)}`} className="h-auto w-full" /></div><p className="mt-3 text-center text-2xl font-black text-[#ffd339]">{money(paymentInfo.total)}</p><p className="text-center text-sm">Nội dung: <b className="select-all">{paymentInfo.paymentReference}</b></p><p className="mt-2 flex items-center justify-center gap-1 text-xs text-white/60"><Clock3 size={14} /> Đang chờ máy chủ xác nhận giao dịch…</p></> : paymentInfo?.expired || paymentInfo?.status === "EXPIRED" ? <p role="alert" className="mt-4 rounded-xl border border-[#ff5a54]/50 bg-[#541f1d] p-3">Đơn đã hết hạn. Không chuyển tiền theo mã QR này nữa.</p> : paymentInfo?.status === "PAID" ? <p className="mt-4 flex items-center gap-2 text-[#8de0a8]"><CheckCircle2 /> Đã thanh toán</p> : <p className="mt-4 text-center text-white/70">Đang tải mã QR…</p>}<button type="button" disabled={busy} onClick={() => void manualConfirmTransfer()} className="mt-4 h-12 w-full rounded-xl border border-[#ffd339]/70 font-bold text-[#ffd339] disabled:opacity-50">Đã nhận chuyển khoản (đã kiểm tra MBBank)</button><button type="button" disabled={busy} onClick={() => void cancelPending()} className="mt-2 h-12 w-full rounded-xl border border-[#ff5a54]/70 font-bold text-[#ff8b85] disabled:opacity-50">Hủy đơn</button></section></div>}
    {ticketOrder && <section className="ticket-print mx-auto w-full max-w-[320px] rounded border border-dashed border-white/50 bg-white p-4 text-center text-black"><b>BI KAFFEE</b><p>Số gọi món</p><strong className="text-4xl">{ticketOrder.replace(/\D/g, "").slice(-3)}</strong><p>{ticketOrder}</p><button className="mt-3 rounded border border-black px-3 py-2 print:hidden" onClick={() => window.print()}>In phiếu 80mm</button></section>}
    <style jsx global>{`@media print{@page{size:80mm auto;margin:4mm}body *{visibility:hidden}.ticket-print,.ticket-print *{visibility:visible}.ticket-print{position:absolute;left:0;top:0;width:72mm;max-width:none;border:0;font-family:monospace}}`}</style>
  </main>;
}
