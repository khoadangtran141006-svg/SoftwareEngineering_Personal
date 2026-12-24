"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Shift = { id: number; opening_cash: number; counted_cash: number | null; variance: number | null; opened_at: string; closed_at: string | null };
type Report = { shift: Shift | null; orders: number; cash: number; transfer: number; expectedCash: number };

export default function Shifts() {
  const [report, setReport] = useState<Report | null>(null);
  const [rows, setRows] = useState<Shift[]>([]);
  const [cash, setCash] = useState("");
  const [message, setMessage] = useState("");
  async function request<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${API}/admin/shifts${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json(); if (!response.ok) throw new Error(data.message ?? "Yêu cầu không thành công"); return data as T;
  }
  async function load() { try { const [summary, history] = await Promise.all([request<Report>("/current-report"), request<Shift[]>("")]); setReport(summary); setRows(history); } catch (error) { setMessage(error instanceof Error ? error.message : "Không tải được báo cáo ca"); } }
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  async function openShift() { try { const amount = Number(cash); if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Tiền đầu ca phải là số nguyên VND"); await request("/open", { openingCash: amount }); setMessage("Đã mở ca làm việc"); setCash(""); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); } }
  async function closeShift() { const value = prompt(`Tiền mặt thực đếm. Dự kiến: ${Number(report?.expectedCash ?? 0).toLocaleString("vi-VN")} ₫`); if (value === null) return; try { const amount = Number(value); if (!Number.isSafeInteger(amount) || amount < 0) throw new Error("Số tiền phải là số nguyên VND"); await request("/close", { countedCash: amount }); setMessage("Đã đóng ca và lưu đối soát"); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : String(error)); } }
  const activeShift = report?.shift && !report.shift.closed_at ? report.shift : null;
  return <main className="mx-auto max-w-5xl space-y-5 p-4 pb-28 sm:p-8 sm:pb-8">
    <header><h1 className="text-3xl font-bold">Doanh thu ca của tôi</h1><p className="mt-1 text-sm text-white/65">Chỉ hiển thị giao dịch được ghi nhận trong ca của tài khoản này.</p></header><p role="status">{message}</p>
    <section className="grid gap-3 sm:grid-cols-2"><article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4"><span className="text-sm text-white/70">Tiền mặt trong ca</span><b className="mt-2 block text-2xl text-[#ffd339]">{Number(report?.cash ?? 0).toLocaleString("vi-VN")} ₫</b></article><article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4"><span className="text-sm text-white/70">Chuyển khoản / QR</span><b className="mt-2 block text-2xl">{Number(report?.transfer ?? 0).toLocaleString("vi-VN")} ₫</b></article><article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4"><span className="text-sm text-white/70">Số đơn đã thu</span><b className="mt-2 block text-2xl">{report?.orders ?? 0}</b></article><article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-4"><span className="text-sm text-white/70">Tiền mặt dự kiến cuối ca</span><b className="mt-2 block text-2xl">{Number(report?.expectedCash ?? 0).toLocaleString("vi-VN")} ₫</b></article></section>
    <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4"><label className="text-sm font-semibold">Tiền mặt đầu ca (VND)<input type="number" min="0" step="1" className="mt-1 block rounded-xl border border-white/20 bg-[#111] p-3" placeholder="0" value={cash} onChange={(event) => setCash(event.target.value)}/></label><button disabled={Boolean(activeShift)} onClick={() => void openShift()} className="rounded-xl bg-[#ffd339] px-4 py-3 font-bold text-black disabled:opacity-50">Mở ca</button><button disabled={!activeShift} onClick={() => void closeShift()} className="rounded-xl border border-[#ff5a54] px-4 py-3 font-bold text-[#ff817d] disabled:opacity-40">Đóng ca và đối soát</button>{activeShift && <p className="basis-full text-sm text-white/65">Ca #{activeShift.id} mở lúc {new Date(activeShift.opened_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p>}</section>
    <section className="space-y-2"><h2 className="text-lg font-bold">Lịch sử ca của tôi</h2>{rows.map((shift) => <article key={shift.id} className="rounded-xl border border-white/10 bg-[#1b1b1b] p-4">Ca #{shift.id} · Mở {new Date(shift.opened_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} · Đầu ca {Number(shift.opening_cash).toLocaleString("vi-VN")} ₫ {shift.closed_at && `· Đếm ${Number(shift.counted_cash).toLocaleString("vi-VN")} ₫ · Chênh lệch ${Number(shift.variance).toLocaleString("vi-VN")} ₫`}</article>)}</section>
  </main>;
}
