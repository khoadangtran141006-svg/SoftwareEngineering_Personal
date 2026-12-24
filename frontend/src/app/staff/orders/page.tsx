"use client";

import { useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const channels = [["", "Tất cả kênh"], ["IN_STORE", "Tại quán"], ["GRABFOOD", "GrabFood"], ["SHOPEEFOOD", "ShopeeFood"], ["ONLINE", "Đặt trực tuyến"]];

export default function OrdersExportPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [channel, setChannel] = useState("");
  const [message, setMessage] = useState("");
  async function exportOrders() {
    const query = new URLSearchParams();
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    if (channel) query.set("channel", channel);
    try {
      const response = await fetch(`${API}/admin/orders.csv?${query}`, { headers: { Authorization: `Bearer ${getToken()}` } });
      if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.message ?? "Không xuất được đơn hàng"); }
      const blob = await response.blob(); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = "bi-kaffee-orders.csv"; anchor.click(); URL.revokeObjectURL(url); setMessage("Đã tải file đơn hàng CSV.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không xuất được đơn hàng"); }
  }
  return <main className="mx-auto max-w-5xl space-y-5 p-4 pb-28 sm:p-8 sm:pb-8"><h1 className="text-3xl font-bold">Đơn hàng</h1><p className="text-white/70">Lọc dữ liệu đơn và tải CSV để mở trong Excel.</p><p role="status">{message}</p><section className="grid gap-3 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm">Từ ngày<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 block w-full rounded-xl border border-white/20 bg-[#111] p-3"/></label><label className="text-sm">Đến ngày<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 block w-full rounded-xl border border-white/20 bg-[#111] p-3"/></label><label className="text-sm">Kênh bán<select value={channel} onChange={(event) => setChannel(event.target.value)} className="mt-1 block w-full rounded-xl border border-white/20 bg-[#111] p-3">{channels.map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label><button onClick={() => void exportOrders()} className="self-end rounded-xl bg-[#ffd339] px-4 py-3 font-bold text-black">Xuất đơn hàng CSV</button></section></main>;
}
