"use client";

import { useEffect, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Staff = { id: number; name: string; staffCode: string | null; isActive: boolean; mustChangePin: boolean; shiftStatus?:"NO_SHIFT"|"OPEN"|"CLOSED"; shiftOpenedAt?:string|null };

export default function StaffAdmin() {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [form, setForm] = useState({ name: "", staffCode: "", pin: "" });
  const [message, setMessage] = useState("");
  async function call<T = unknown>(path: string, body?: unknown, method = "POST"): Promise<T> {
    const response = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${getToken()}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(Array.isArray(data.message) ? data.message.join(". ") : data.message ?? "Yêu cầu không thành công");
    return data as T;
  }
  async function load() { try { setStaff(await call<Staff[]>("/admin/staff", undefined, "GET")); } catch (error) { setMessage(error instanceof Error ? error.message : "Không tải được nhân viên"); } }
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <main className="mx-auto max-w-5xl space-y-5 p-4 sm:p-8">
    <h1 className="text-3xl font-semibold">Nhân viên và mã đăng nhập</h1><p role="status">{message}</p>
    <form className="grid gap-3 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4 sm:grid-cols-2" onSubmit={async (event) => { event.preventDefault(); try { await call("/admin/staff", form); setMessage(`Đã tạo nhân viên ${form.staffCode}. Hãy cấp PIN ban đầu trực tiếp cho nhân viên.`); setForm({ name: "", staffCode: "", pin: "" }); await load(); } catch (error) { setMessage(error instanceof Error ? error.message : "Không tạo được nhân viên"); } }}>
      <h2 className="text-lg font-semibold sm:col-span-2">Cấp mã nhân viên và PIN ban đầu</h2>
      <input required className="rounded-xl border border-white/15 bg-[#111] p-3" placeholder="Họ tên" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/>
      <input required minLength={3} maxLength={24} className="rounded-xl border border-white/15 bg-[#111] p-3 uppercase" placeholder="Mã nhân viên, ví dụ NV001" value={form.staffCode} onChange={(event) => setForm({ ...form, staffCode: event.target.value.toUpperCase() })}/>
      <input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} type="password" className="rounded-xl border border-white/15 bg-[#111] p-3" placeholder="PIN ban đầu, đúng 6 số" value={form.pin} onChange={(event) => setForm({ ...form, pin: event.target.value.replace(/\D/g, "").slice(0, 6) })}/>
      <button className="rounded-xl bg-[#ffd339] p-3 font-semibold text-black">Tạo nhân viên</button>
    </form>
    <section className="space-y-2">{staff.map((person) => <article key={person.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#1b1b1b] p-4">
      <span className="min-w-40 flex-1"><b>{person.name}</b><small className="block text-white/65">{person.staffCode ?? "Chưa có mã"} · {person.isActive ? "Đang hoạt động" : "Đã khóa"} · {person.mustChangePin ? "Cần đổi PIN" : "PIN đã đổi"} · {person.shiftStatus==="OPEN"?`Đang trong ca từ ${new Date(person.shiftOpenedAt??"").toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}`:person.shiftStatus==="CLOSED"?"Đã đóng ca":"Chưa mở ca"}</small></span>
      <button className="rounded-lg border border-white/20 px-3 py-2" onClick={async () => { const name = prompt("Tên nhân viên", person.name); const staffCode = prompt("Mã nhân viên", person.staffCode ?? ""); if (name && staffCode) { try { await call(`/admin/staff/${person.id}`, { name, staffCode }, "PATCH"); await load(); } catch (error) { setMessage(String(error)); } } }}>Sửa thông tin</button>
      <button className="rounded-lg border border-white/20 px-3 py-2" onClick={async () => { const pin = prompt("PIN mới gồm đúng 6 số"); if (pin && /^\d{6}$/.test(pin)) { try { await call(`/admin/staff/${person.id}/reset-pin`, { pin }); setMessage("Đã đặt lại PIN; lần đăng nhập tiếp theo cần đổi PIN."); await load(); } catch (error) { setMessage(String(error)); } } }}>Đặt lại PIN</button>
      <button className="rounded-lg border border-white/20 px-3 py-2" onClick={async () => { try { await call(`/admin/staff/${person.id}/${person.isActive ? "lock" : "unlock"}`, {}, "PATCH"); await load(); } catch (error) { setMessage(String(error)); } }}>{person.isActive ? "Khóa" : "Mở khóa"}</button>
    </article>)}</section>
  </main>;
}
