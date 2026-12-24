"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ArrowRight, Check, Coffee, Home, ReceiptText, ShoppingBag, X } from "lucide-react";
import { getToken } from "@/services/auth";

type OrderDetails = {
  id: number;
  orderCode: string;
  createdAt: string;
  status: string;
  total: number;
  paymentMethod: string | null;
  items: Array<{
    id: number;
    quantity: number;
    size: string;
    sizeNameSnapshot: string | null;
    productNameSnapshot: string | null;
    unitPriceSnapshot: number | null;
    lineTotal: number;
    toppingSnapshots: Array<{ name: string; price: number }>;
  }>;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const statusLabels: Record<string, string> = {
  PENDING: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  PREPARING: "Đang chuẩn bị",
  READY: "Sẵn sàng nhận",
  COMPLETED: "Đã giao",
  PAYMENT_FAILED: "Thanh toán thất bại",
  CANCELLED: "Đã hủy",
};

function formatPrice(price: number) {
  return `${price.toLocaleString("vi-VN")}₫`;
}

function OrderSuccessContent() {
  const searchParams = useSearchParams();
  const orderCode = searchParams.get("order");
  const [order, setOrder] = useState<OrderDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [invoiceOpen, setInvoiceOpen] = useState(false);

  useEffect(() => {
    if (!orderCode) {
      queueMicrotask(() => {
        setError("Không tìm thấy mã đơn hàng.");
        setLoading(false);
      });
      return;
    }

    let active = true;
    let loadingRequest = false;
    const loadOrder = async () => {
      const token = getToken();
      if (!token) {
        if (active) {
          setError("Hãy đăng nhập bằng tài khoản đã đặt đơn để xem trạng thái và hóa đơn.");
          setLoading(false);
        }
        return;
      }
      if (loadingRequest) return;
      loadingRequest = true;
      try {
        const response = await fetch(`${API_URL}/orders/me`, { headers: { Authorization: `Bearer ${token}` } });
        const result = await response.json().catch(() => []);
        if (!response.ok) {
          const message = (result as { message?: string | string[] }).message;
          throw new Error(Array.isArray(message) ? message.join(". ") : message ?? "Không thể tải thông tin đơn hàng.");
        }
        const found = (result as OrderDetails[]).find((item) => item.orderCode === orderCode);
        if (!found) throw new Error("Đơn hàng không tồn tại hoặc không thuộc tài khoản này.");
        if (active) {
          setOrder(found);
          setError("");
          setLoading(false);
        }
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : "Không thể tải thông tin đơn hàng.");
          setLoading(false);
        }
      } finally {
        loadingRequest = false;
      }
    };

    void loadOrder();
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadOrder();
    }, 5000);
    const onAuthChange = () => void loadOrder();
    window.addEventListener("bike-auth-change", onAuthChange);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("bike-auth-change", onAuthChange);
    };
  }, [orderCode]);

  const totalItems = order?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;
  const discount = order ? Math.max(0, order.items.reduce((sum, item) => sum + item.lineTotal, 0) - order.total) : 0;

  return (
    <main className="min-h-screen bg-[#111111] px-6 py-16 text-[#f5f5f5] sm:py-24">
      <section className="mx-auto max-w-2xl rounded-[28px] border border-[#363636] bg-[#202020] p-7 text-center shadow-[0_18px_55px_rgba(63,36,23,0.08)] sm:p-12">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#ffd339] text-black">
          {loading ? <Coffee size={32} /> : <Check size={38} />}
        </div>
        <p className="mt-7 text-xs font-semibold uppercase tracking-[0.22em] text-[#ffcf24]">Bi Kaffee</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
          {loading ? "Đang tải đơn hàng" : error ? "Chưa thể xác nhận đơn" : "Đặt hàng thành công!"}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-[#ffd339]/65">
          {error || "Cảm ơn bạn đã đặt hàng. Trạng thái đơn sẽ tự cập nhật khi quán xử lý."}
        </p>

        {order && (
          <div className="mt-8 rounded-2xl bg-[#111111] p-5 text-left sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#363636] pb-4">
              <div>
                <p className="text-xs text-[#ffd339]/55">Mã đơn hàng</p>
                <p className="mt-1 text-xl font-bold">{order.orderCode}</p>
              </div>
              <span className="rounded-full bg-[#edf6ee] px-3 py-1.5 text-xs font-semibold text-[#3e7145]" role="status">
                {statusLabels[order.status] ?? order.status}
              </span>
            </div>
            <div className="grid gap-4 pt-4 sm:grid-cols-3">
              <Summary icon={<ShoppingBag size={16} />} label="Số lượng" value={`${totalItems} món`} />
              <Summary icon={<ReceiptText size={16} />} label="Thanh toán" value={order.paymentMethod || "Chưa thanh toán"} />
              <Summary icon={<Coffee size={16} />} label="Tổng cộng" value={formatPrice(order.total)} />
            </div>
          </div>
        )}

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" disabled={!order} onClick={() => setInvoiceOpen(true)} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#4a4a4a] px-5 py-3.5 text-sm font-semibold text-[#ffd339] hover:bg-[#252525] disabled:cursor-not-allowed disabled:opacity-50">
            <ReceiptText size={17} /> Xem hóa đơn
          </button>
          <Link href="/orders" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#4a4a4a] px-5 py-3.5 text-sm font-semibold text-[#ffd339] hover:bg-[#252525]">
            Lịch sử đơn hàng <ArrowRight size={15} />
          </Link>
        </div>
        <Link href="/" className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#ffd339] px-5 py-3.5 text-sm font-semibold text-[#111] hover:bg-[#ffe16c]">
          <Home size={17} /> Quay lại trang chủ
        </Link>
      </section>

      {invoiceOpen && order && (
        <div className="fixed inset-0 z-[110] grid place-items-center overflow-y-auto bg-black/80 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInvoiceOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="invoice-title" className="my-6 w-full max-w-xl rounded-3xl border border-white/15 bg-[#1b1b1b] p-5 text-white shadow-2xl sm:p-7">
            <header className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div><h2 id="invoice-title" className="text-xl font-black">Hóa đơn</h2><p className="mt-1 text-sm text-white/65">{order.orderCode}</p></div>
              <button type="button" aria-label="Đóng hóa đơn" onClick={() => setInvoiceOpen(false)} className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white"><X size={20} /></button>
            </header>
            <p className="mt-4 text-sm text-white/70">Thời gian đặt: {new Date(order.createdAt).toLocaleString("vi-VN")}</p>
            <div className="mt-4 divide-y divide-white/10">
              {order.items.map((item) => (
                <article key={item.id} className="py-3">
                  <div className="flex justify-between gap-3 text-sm">
                    <p className="font-semibold">{item.productNameSnapshot ?? "Món"} · {item.sizeNameSnapshot ?? item.size} × {item.quantity}</p>
                    <b className="whitespace-nowrap">{formatPrice(item.lineTotal)}</b>
                  </div>
                  {item.toppingSnapshots?.length > 0 && <p className="mt-1 text-xs text-white/65">Topping: {item.toppingSnapshots.map((topping) => topping.name).join(", ")}</p>}
                  <p className="mt-1 text-xs text-white/50">Đơn giá: {formatPrice(item.unitPriceSnapshot ?? Math.round(item.lineTotal / item.quantity))}</p>
                </article>
              ))}
            </div>
            <dl className="mt-3 space-y-2 border-t border-white/10 pt-4 text-sm">
              <div className="flex justify-between"><dt>Tạm tính</dt><dd>{formatPrice(order.items.reduce((sum, item) => sum + item.lineTotal, 0))}</dd></div>
              <div className="flex justify-between text-[#ffd339]"><dt>Giảm giá</dt><dd>−{formatPrice(discount)}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-black"><dt>Tổng tiền</dt><dd>{formatPrice(order.total)}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </main>
  );
}

function Summary({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div>
    <div className="flex items-center gap-2 text-xs text-[#ffd339]/50">{icon}{label}</div>
    <p className="mt-2 text-sm font-bold text-[#f5f5f5]">{value}</p>
  </div>;
}

export default function OrderSuccessPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center">Đang tải...</main>}><OrderSuccessContent /></Suspense>;
}
