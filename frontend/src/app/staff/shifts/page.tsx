"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Shift = { id: number; opening_cash: number; counted_cash: number | null; variance: number | null; opened_at: string; closed_at: string | null };

export default function Shifts() {
  const [rows, setRows] = useState<Shift[]>([]);
  const [cash, setCash] = useState("");
  const [message, setMessage] = useState("");
  async function request(path: string, body?: unknown) {
    const response = await fetch(`${API}/admin/shifts${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.message ?? "Yêu cầu không thành công"); return data;
  }
  async function load() { try { setRows(await request("")); } catch (error) { setMessage(error instanceof Error ? error.message : "Không tải được ca"); } }
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <main className="mx-auto max-w-5xl space-y-4 p-4 sm:p-8"><h1 className="text-3xl font-semibold">Mở ca và đối chiếu tiền mặt</h1><p role="status">{message}</p>
    <section className="flex flex-wrap gap-2 rounded-2xl border bg-white p-4"><input type="number" min="0" className="rounded border p-2" placeholder="Tiền mặt đầu ca (VND)" value={cash} onChange={event => setCash(event.target.value)} />
      <button className="rounded bg-[#704329] px-4 py-2 text-white" onClick={async () => { try { await request("/open", { openingCash: Number(cash) }); setMessage("Đã mở ca"); await load(); } catch (error) { setMessage(String(error)); } }}>Mở ca</button>
      <button className="rounded border px-4 py-2" onClick={async () => { try { await request("/close", { countedCash: Number(prompt("Tiền mặt thực đếm cuối ca (VND)") ?? 0) }); setMessage("Đã đóng ca"); await load(); } catch (error) { setMessage(String(error)); } }}>Đóng ca</button>
    </section>
    <section className="space-y-2">{rows.map(shift => <article key={shift.id} className="rounded-xl border bg-white p-4">Ca #{shift.id} · Mở {new Date(shift.opened_at).toLocaleString("vi-VN")} · Đầu ca {Number(shift.opening_cash).toLocaleString("vi-VN")} ₫ {shift.closed_at && `· Đếm ${Number(shift.counted_cash).toLocaleString("vi-VN")} ₫ · Chênh lệch ${Number(shift.variance).toLocaleString("vi-VN")} ₫`}</article>)}</section>
  </main>;
}
