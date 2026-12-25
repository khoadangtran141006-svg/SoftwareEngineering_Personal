"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchMe, getToken, type AuthUser } from "@/services/auth";

type StaffStatus = "PAID" | "PREPARING" | "READY";

type StaffOrder = {
  id: number;
  orderCode: string;
  status: StaffStatus;
  total: number;
  paymentMethod: string | null;
  createdAt: string;
  customerName: string | null;
  items: Array<{ id: number; quantity: number; size: string; sizeNameSnapshot?: string; productNameSnapshot?:string|null; toppings: string[]; product?: { name: string }; note?: string }>;
};

const COLUMNS: Array<{ status: StaffStatus; title: string; action: string; next: "PREPARING" | "READY" | "COMPLETED" }> = [
  { status: "PAID", title: "Đơn mới (đã thanh toán)", action: "Nhận đơn", next: "PREPARING" },
  { status: "PREPARING", title: "Đang pha chế", action: "Pha xong", next: "READY" },
  { status: "READY", title: "Sẵn sàng giao khách", action: "Đã giao khách", next: "COMPLETED" },
];

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const formatPrice = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });

function beep() {
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  tone.connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.3);
  tone.onended = () => void audio.close();
}

export default function StaffPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);
  const [orders, setOrders] = useState<StaffOrder[]>([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [inventoryWarnings,setInventoryWarnings]=useState<{lowIngredients:Array<{id:number;name:string;stock:number;usage_unit:string}>;missingRecipes:Array<{id:number;name:string}>}>({lowIngredients:[],missingRecipes:[]});

  const [unpaid, setUnpaid] = useState<StaffOrder[]>([]);
  const seen = useRef<Set<number> | null>(null);

  async function confirmPayment(order: StaffOrder, method: "Tiền mặt" | "Chuyển khoản") {
    if (!window.confirm(`Đã nhận ${formatPrice(order.total)} (${method}) cho đơn ${order.orderCode}?`)) return;
    const response = await fetch(`${API_URL}/orders/${order.id}/confirm-payment`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify({ method }),
    });
    if (!response.ok) setError((await response.json().catch(() => ({}))).message ?? "Không thể xác nhận");
    await load();
  }

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const response = await fetch(`${API_URL}/orders/staff`, { headers: { Authorization: `Bearer ${token}` } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? "Không thể tải danh sách đơn");
      const unpaidRes = await fetch(`${API_URL}/orders/staff/unpaid`, { headers: { Authorization: `Bearer ${token}` } });
      if (!unpaidRes.ok) throw new Error("Không thể tải đơn chờ thu tiền");
      const waiting: StaffOrder[] = await unpaidRes.json();
      const ids = [...waiting, ...(payload as StaffOrder[])].map((o) => o.id);
      // Kêu bíp khi có đơn mới (trình duyệt cần được bấm vào trang ít nhất một lần).
      if (seen.current && ids.some((id) => !seen.current!.has(id))) beep();
      seen.current = new Set(ids);
      setUnpaid(waiting);
      setOrders(payload);
      setUpdatedAt(new Date());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể tải danh sách đơn");
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchMe().then((me) => {
      if (!active) return;
      setUser(me);
      setChecking(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(()=>{if(user?.role!=='OWNER')return;const timer=window.setTimeout(()=>{void fetch(`${API_URL}/admin/dashboard`,{headers:{Authorization:`Bearer ${getToken()}`}}).then(r=>r.ok?r.json():null).then(data=>{if(data)setInventoryWarnings(data)}).catch(()=>undefined)},0);return()=>window.clearTimeout(timer)},[user]);

  useEffect(() => {
    if (user?.role !== "STAFF" && user?.role !== "OWNER") return;
    const initialLoad = window.setTimeout(() => void load(), 0);
    // Làm mới danh sách mỗi 10 giây khi tab đang hiển thị.
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [user, load]);

  async function changeStatus(order: StaffOrder, status: "PREPARING" | "READY" | "COMPLETED" | "CANCELLED") {
    const token = getToken();
    if (!token || busyId) return;
    if (status === "CANCELLED" && !window.confirm(`Hủy đơn ${order.orderCode}? Số lượng sẽ được hoàn lại kho.`)) return;
    setBusyId(order.id);
    try {
      const response = await fetch(`${API_URL}/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? "Không thể cập nhật trạng thái");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không thể cập nhật trạng thái");
    } finally {
      setBusyId(null);
    }
  }

  if (checking) {
    return <main className="min-h-screen bg-[#111111] p-10 text-[#ffd339]">Đang kiểm tra quyền truy cập...</main>;
  }

  if (!getToken() || !user) {
    return (
      <main className="min-h-screen bg-[#111111] p-10 text-[#f5f5f5]">
        <p>Vui lòng đăng nhập bằng tài khoản nhân viên.</p>
        <Link href="/login?next=/staff" className="mt-4 inline-block font-semibold text-[#ffd339] underline">Đăng nhập</Link>
      </main>
    );
  }

  if (user.role !== "STAFF" && user.role !== "OWNER") {
    return <main className="min-h-screen bg-[#111111] p-10 text-[#f5f5f5]">Trang này chỉ dành cho nhân viên quầy.</main>;
  }

  return (
    <main className="min-h-screen bg-[#111111] text-[#f5f5f5]">
      <div className="mx-auto max-w-7xl px-6 py-10 sm:px-8 lg:px-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold">Quầy pha chế</h1>
            <p className="mt-1 text-sm text-[#ffd339]/60">
              {updatedAt ? `Cập nhật lúc ${updatedAt.toLocaleTimeString("vi-VN")} · tự làm mới mỗi 10 giây` : "Đang tải..."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl border border-[#484848] px-4 py-2 text-sm font-semibold text-[#ffd339] transition hover:bg-[#252525]"
          >
            Làm mới
          </button>
        </div>

        {error && <p role="alert" className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}

        {user.role === "OWNER" &&
          (inventoryWarnings.lowIngredients.length > 0 || inventoryWarnings.missingRecipes.length > 0) && (
            <section className="mb-5 grid overflow-hidden rounded-2xl border border-amber-300 bg-amber-50 text-sm text-stone-900 md:grid-cols-[minmax(15rem,0.9fr)_1.1fr]">
              <div className="relative min-h-56 md:min-h-full">
                <Image
                  src="/images/barista-coffee-korat.jpg"
                  alt="Barista đang pha cà phê tại quán Rustic Barista Specialty Coffee ở Korat"
                  fill
                  sizes="(max-width: 768px) 100vw, 40vw"
                  className="object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2 pt-8 text-xs text-white">
                  <a
                    href="https://commons.wikimedia.org/wiki/File:2019_02_Rustic_Barista_Specialty_Coffee_Korat_01.jpg"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                  >
                    Ảnh: Takeaway · Wikimedia Commons
                  </a>
                  {" · "}
                  <a
                    href="https://creativecommons.org/licenses/by-sa/4.0/"
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-2"
                  >
                    CC BY-SA 4.0
                  </a>
                </div>
              </div>
              <div className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Cảnh báo kho</h2>
                <div className="mt-2 space-y-1">
                  {inventoryWarnings.lowIngredients.map((ingredient) => (
                    <p key={`low-${ingredient.id}`}>
                      Sắp hết: {ingredient.name} ({ingredient.stock} {ingredient.usage_unit})
                    </p>
                  ))}
                  {inventoryWarnings.missingRecipes.map((product) => (
                    <p key={`recipe-${product.id}`}>
                      Chưa có công thức: {product.name} · đơn vẫn bán được, chưa trừ kho
                    </p>
                  ))}
                </div>
              </div>
            </section>
          )}

        <Link href="/staff/products" className="mb-4 inline-block font-semibold underline">Quản lý menu và tồn kho</Link>
        <section className="mb-6 rounded-3xl border border-[#363636] bg-[#202020] p-4">
          <h2 className="mb-2 text-sm font-semibold uppercase">Chờ thu tiền ({unpaid.length})</h2>
          {unpaid.map((order) => (
            <div key={order.id} className="flex flex-wrap items-center gap-3 border-t border-[#363636] py-2 text-sm">
              <span className="flex-1">{order.orderCode} · {order.customerName ?? "Khách"} · {formatPrice(order.total)}</span>
              <button type="button" className="rounded-lg border px-3 py-2" onClick={() => void confirmPayment(order, "Tiền mặt")}>Đã nhận tiền mặt</button>
              <button type="button" className="rounded-lg border px-3 py-2" onClick={() => void confirmPayment(order, "Chuyển khoản")}>Đã nhận chuyển khoản</button>
              <button type="button" className="rounded-lg border px-3 py-2 text-red-700" onClick={() => void changeStatus(order, "CANCELLED")}>Hủy</button>
            </div>
          ))}
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          {COLUMNS.map((column) => {
            const columnOrders = orders.filter((order) => order.status === column.status);
            return (
              <section key={column.status} aria-label={column.title} className="rounded-3xl border border-[#363636] bg-[#202020] p-4">
                <h2 className="mb-4 flex items-center justify-between text-sm font-semibold uppercase tracking-wide text-[#ffd339]">
                  {column.title}
                  <span className="rounded-full bg-[#1b1b1b] px-2.5 py-0.5 text-xs">{columnOrders.length}</span>
                </h2>

                {columnOrders.length === 0 && <p className="py-6 text-center text-sm text-[#ffd339]/45">Không có đơn</p>}

                <ul className="space-y-3">
                  {columnOrders.map((order) => (
                    <li key={order.id} className="rounded-2xl border border-[#363636] bg-[#111111] p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold">{order.orderCode}</p>
                          <p className="text-xs text-[#ffd339]/60">{`${order.customerName ?? "Khách"} · ${formatTime(order.createdAt)}`}</p>
                        </div>
                        <p className="text-sm font-semibold">{formatPrice(order.total)}</p>
                      </div>

                      <ul className="mt-3 space-y-1 text-sm">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            {`${item.quantity} × ${item.productNameSnapshot ?? item.product?.name ?? "Món"} (${item.sizeNameSnapshot ?? item.size})`}
                            {item.toppings?.length > 0 && <span className="text-[#ffd339]/60">{` + ${item.toppings.join(", ")}`}</span>}
                            {item.note && <strong className="block text-[#a33a3a]">Ghi chú: {item.note}</strong>}
                          </li>
                        ))}
                      </ul>

                      <div className="mt-4 grid grid-cols-[1fr_auto] gap-2">
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void changeStatus(order, column.next)}
                          className="rounded-xl bg-[#ffd339] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#ffe16c] disabled:opacity-60"
                        >
                          {column.action}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => void changeStatus(order, "CANCELLED")}
                          className="rounded-xl border border-[#eccaca] px-3 py-2.5 text-sm font-semibold text-[#a33a3a] transition hover:bg-[#fceeee] disabled:opacity-60"
                        >
                          Hủy
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
