"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock3, QrCode, ShoppingBag } from "lucide-react";
import { getCurrentUser, getToken } from "@/services/auth";
import { ApiError, getErrorMessage } from "@/services/api-error";
import { activateCustomerNotificationSound } from "@/services/customer-notification-sound";
import { useCartStore } from "@/stores/cart-store";
import { clearPendingOrder, readPendingOrder, savePendingOrder } from "@/services/pending-order";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type OrderResponse = { id: number; orderCode: string; total: number; discount: number };
type PaymentInfo = { id: number; orderCode: string; status: string; total: number; paymentReference: string | null; expiresAt: string; expired: boolean; qrUrl: string | null };

async function request<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (result as { message?: string | string[] }).message;
    throw new ApiError(Array.isArray(message) ? message.join(". ") : message ?? "Yêu cầu không thành công.", response.status);
  }
  return result as T;
}

function money(value: number) { return `${value.toLocaleString("vi-VN")} ₫`; }

export default function PaymentPage() {
  const router = useRouter();
  const cartItems = useCartStore((state) => state.items);
  const removePurchasedItems = useCartStore((state) => state.removePurchasedItems);
  const [promotionCode, setPromotionCode] = useState("");
  const [promotionDiscount, setPromotionDiscount] = useState(0);
  const [promotionMessage, setPromotionMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInfo | null>(null);
  const [sepayConfigured, setSepayConfigured] = useState<boolean | null>(null);
  const completed = useRef(false);
  const subtotal = useMemo(() => cartItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0), [cartItems]);
  const itemCount = useMemo(() => cartItems.reduce((sum, item) => sum + item.quantity, 0), [cartItems]);
  const estimatedTotal = Math.max(0, subtotal - promotionDiscount);

  const completePaidOrder = useCallback((info: PaymentInfo) => {
    if (completed.current) return;
    completed.current = true;
    const user = getCurrentUser();
    const pending = user?.role === "CUSTOMER" ? readPendingOrder(user.id) : null;
    if (pending?.id === info.id && user) {
      clearPendingOrder(user.id);
      removePurchasedItems(pending.cartLines);
    }
    router.replace(`/order-success?method=qr&order=${encodeURIComponent(info.orderCode)}`);
  }, [removePurchasedItems, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = getCurrentUser();
      const pending = current?.role === "CUSTOMER" ? readPendingOrder(current.id) : null;
      setPendingId(pending?.id ?? null);
    }, 0);
    const restoreCurrentAccount = () => {
      const current = getCurrentUser();
      const pending = current?.role === "CUSTOMER" ? readPendingOrder(current.id) : null;
      completed.current = false;
      setPendingId(pending?.id ?? null);
      setPaymentInfo(null);
      setPaymentError("");
    };
    window.addEventListener("bike-auth-change", restoreCurrentAccount);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("bike-auth-change", restoreCurrentAccount);
    };
  }, []);

  useEffect(() => {
    let active = true;
    request<{ configured: true; sepayConfigured: boolean }>("/payments/vietqr/config", null)
      .then((config) => { if (active) setSepayConfigured(config.sepayConfigured); })
      .catch(() => { if (active) setSepayConfigured(null); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!pendingId) return;
    let active = true;
    const poll = async () => {
      try {
        const info = await request<PaymentInfo>(`/payments/vietqr/orders/${pendingId}`, getToken());
        if (!active) return;
        setPaymentInfo(info);
        if (info.status === "PAID") completePaidOrder(info);
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
          const current = getCurrentUser();
          const pending = current?.role === "CUSTOMER" ? readPendingOrder(current.id) : null;
          if (current && pending?.id === pendingId) clearPendingOrder(current.id);
          setPendingId(null);
          setPaymentInfo(null);
        }
        setPaymentError(getErrorMessage(error, "Không tải được trạng thái thanh toán."));
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, [completePaidOrder, pendingId]);

  async function applyPromotion() {
    const code = promotionCode.trim();
    if (!code) return;
    setPaymentError("");
    setPromotionMessage("");
    try {
      const result = await request<{ code: string; discount: number }>(`/promotions/validate?code=${encodeURIComponent(code)}&subtotal=${subtotal}`, null);
      setPromotionCode(result.code);
      setPromotionDiscount(result.discount);
      setPromotionMessage(`Đã áp dụng mã ${result.code}`);
    } catch (error) {
      setPromotionDiscount(0);
      setPromotionMessage(getErrorMessage(error, "Mã khuyến mãi không hợp lệ."));
    }
  }

  async function createOrder() {
    if (!cartItems.length || busy || pendingId) return;
    setPaymentError("");
    if (!getToken()) { router.push("/login?next=/payment"); return; }
    const user = getCurrentUser();
    if (!user || user.role !== "CUSTOMER") { router.push("/login?next=/payment"); return; }
    void activateCustomerNotificationSound();
    setBusy(true);
    try {
      const config = await request<{ configured: true; sepayConfigured: boolean }>("/payments/vietqr/config", null);
      setSepayConfigured(config.sepayConfigured);
      const order = await request<OrderResponse>("/orders", getToken(), { method: "POST", body: JSON.stringify({ items: cartItems.map((item) => ({ productId: item.id, size: item.size, quantity: item.quantity, toppings: item.toppings, note: item.note })), ...(promotionCode.trim() ? { promotionCode: promotionCode.trim() } : {}) }) });
      savePendingOrder({ id: order.id, orderCode: order.orderCode, userId: user.id, cartLines: cartItems.map(({ cartKey, quantity }) => ({ cartKey, quantity })) });
      setPaymentInfo(null);
      setPendingId(order.id);
    } catch (error) {
      setPaymentError(getErrorMessage(error, "Không tạo được đơn hàng."));
    } finally { setBusy(false); }
  }

  async function cancelOrder() {
    if (!pendingId || busy || !window.confirm("Bạn muốn hủy đơn đang chờ thanh toán?")) return;
    setBusy(true);
    try {
      await request(`/orders/${pendingId}/cancel`, getToken(), { method: "PATCH" });
      const current = getCurrentUser();
      if (current?.role === "CUSTOMER") clearPendingOrder(current.id);
      setPendingId(null);
      setPaymentInfo(null);
      setPaymentError("Đơn hàng đã được hủy.");
    } catch (error) { setPaymentError(getErrorMessage(error, "Không hủy được đơn hàng.")); }
    finally { setBusy(false); }
  }

  function closePendingOrder() {
    const current = getCurrentUser();
    if (current?.role === "CUSTOMER") clearPendingOrder(current.id);
    setPendingId(null);
    setPaymentInfo(null);
    setPaymentError("");
  }

  return <main className="min-h-dvh bg-[#111] px-4 py-6 text-white sm:px-6 sm:py-10"><div className="mx-auto max-w-3xl">
    <Link href="/cart" className="inline-flex items-center gap-2 text-sm text-white/75 hover:text-[#ffd339]"><ArrowLeft size={18} /> Quay lại giỏ hàng</Link>
    <header className="mb-6 mt-5 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#ffd339] text-[#111]"><ShoppingBag size={24} /></span><div><h1 className="text-2xl font-black sm:text-3xl">Thanh toán</h1><p className="text-sm text-white/70">Bi Kaffee · Chuyển khoản VietQR MBBank</p></div></header>
    <section className="space-y-5 rounded-3xl border border-white/10 bg-[#1b1b1b] p-4 sm:p-7">
      <div><h2 className="mb-3 text-lg font-bold">Đơn hàng của bạn</h2>{cartItems.length ? <div className="divide-y divide-white/10">{cartItems.map((item) => <article key={item.cartKey} className="flex gap-3 py-3"><div className="min-w-0 flex-1"><p className="font-semibold">{item.name} · {item.size} × {item.quantity}</p>{item.toppings.length > 0 && <p className="text-sm text-white/70">Topping: {item.toppings.join(", ")}</p>}{item.note && <p className="text-sm text-white/70">Ghi chú: {item.note}</p>}</div><b className="whitespace-nowrap">{money(item.unitPrice * item.quantity)}</b></article>)}</div> : <p className="rounded-xl bg-[#252525] p-4 text-sm text-white/70">Giỏ hàng trống. <Link className="text-[#ffd339] underline" href="/menu">Quay lại menu</Link></p>}</div>
      <div className="rounded-2xl border border-white/10 bg-[#202020] p-4"><h2 className="font-bold">Mã khuyến mãi</h2><div className="mt-3 flex flex-col gap-2 sm:flex-row"><label className="sr-only" htmlFor="promotion-code">Mã khuyến mãi</label><input id="promotion-code" value={promotionCode} onChange={(event) => { setPromotionCode(event.target.value); setPromotionDiscount(0); setPromotionMessage(""); }} placeholder="Nhập mã khuyến mãi" className="h-12 min-w-0 flex-1 rounded-xl border border-white/20 bg-[#111] px-4 text-white outline-none focus:border-[#ffd339]" /><button type="button" onClick={() => void applyPromotion()} className="h-12 rounded-xl border border-[#ffd339] px-5 font-bold text-[#ffd339]">Áp dụng</button></div>{promotionMessage && <p role="status" className="mt-2 text-sm text-white/80">{promotionMessage}</p>}</div>
      <dl className="space-y-2 border-t border-white/10 pt-4 text-sm"><div className="flex justify-between"><dt>Tạm tính · {itemCount} món</dt><dd>{money(subtotal)}</dd></div>{promotionDiscount > 0 && <div className="flex justify-between text-[#ffd339]"><dt>Khuyến mãi</dt><dd>−{money(promotionDiscount)}</dd></div>}<div className="flex justify-between border-t border-white/10 pt-3 text-xl font-black"><dt>Tổng thanh toán</dt><dd>{money(estimatedTotal)}</dd></div></dl>
      {paymentError && <p role="alert" className="rounded-xl border border-[#ff5a54]/50 bg-[#541f1d] p-3 text-sm">{paymentError}</p>}
      <button type="button" disabled={!cartItems.length || busy || Boolean(pendingId)} onClick={() => void createOrder()} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-[#ffd339] px-5 font-black text-[#111] hover:bg-[#ffe16c] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "Đang xử lý…" : <><QrCode size={20} /> Thanh toán</>}</button>
    </section></div>
    {pendingId && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/80 p-4" role="presentation"><section role="dialog" aria-modal="true" aria-labelledby="qr-title" className="my-6 w-full max-w-md rounded-3xl border border-white/15 bg-[#1b1b1b] p-5 shadow-2xl sm:p-7"><div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#ffd339] text-[#111]"><QrCode size={22} /></span><div><h2 id="qr-title" className="text-xl font-black">Quét VietQR để thanh toán</h2><p className="text-sm text-white/70">Mã đơn {paymentInfo?.orderCode ?? "đang tải…"}</p></div></div>
      {paymentInfo?.qrUrl ? <><div className="mx-auto mt-5 w-full max-w-75 overflow-hidden rounded-2xl bg-white p-3"><Image src={paymentInfo.qrUrl} alt={`VietQR thanh toán ${money(paymentInfo.total)}`} width={276} height={276} unoptimized className="h-auto w-full" /></div><p className="mt-4 text-center text-2xl font-black text-[#ffd339]">{money(paymentInfo.total)}</p><p className="mt-1 text-center text-sm text-white/80">Nội dung chuyển khoản: <b className="select-all text-white">{paymentInfo.paymentReference}</b></p><p className="mt-2 flex items-center justify-center gap-1 text-xs text-white/60"><Clock3 size={14} /> {sepayConfigured === false ? "Vui lòng chờ nhân viên xác nhận" : "Hệ thống tự kiểm tra giao dịch và cập nhật trạng thái."}</p></> : paymentInfo?.expired || paymentInfo?.status === "EXPIRED" ? <p role="alert" className="mt-5 rounded-xl border border-[#ff5a54]/50 bg-[#541f1d] p-4">Đơn đã hết hạn. Không chuyển tiền theo mã QR này nữa.</p> : paymentInfo?.status === "CANCELLED" ? <p role="alert" className="mt-5 rounded-xl border border-[#ff5a54]/50 bg-[#541f1d] p-4">Đơn hàng đã bị hủy.</p> : paymentInfo?.status === "PAID" ? <p className="mt-5 flex items-center gap-2 rounded-xl bg-[#173b27] p-4 text-[#8de0a8]"><CheckCircle2 /> Đã nhận thanh toán. Đang chuyển trang…</p> : <p className="mt-5 text-center text-white/70">Đang tải mã QR an toàn từ máy chủ…</p>}
      {paymentInfo?.status !== "PAID" && (paymentInfo?.expired || paymentInfo?.status === "EXPIRED" || paymentInfo?.status === "CANCELLED" ? <button type="button" onClick={closePendingOrder} className="mt-5 h-12 w-full rounded-xl border border-white/30 font-bold">Đóng</button> : <button type="button" disabled={busy} onClick={() => void cancelOrder()} className="mt-5 h-12 w-full rounded-xl border border-[#ff5a54]/70 font-bold text-[#ff8b85] disabled:opacity-50">Hủy đơn</button>)}{paymentError && <p role="alert" className="mt-3 text-sm text-[#ff8b85]">{paymentError}</p>}
    </section></div>}
  </main>;
}
