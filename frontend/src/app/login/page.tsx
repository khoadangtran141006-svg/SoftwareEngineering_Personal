"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useEffect, useState } from "react";
import { ArrowLeft, Coffee, UserRound, ShieldCheck, Delete, KeyRound } from "lucide-react";
import { signIn, signInStaff, signOut, type AuthUser } from "@/services/auth";

type Mode = "CUSTOMER" | "STAFF" | "OWNER";
const modes: Array<{ id: Mode; title: string; detail: string }> = [
  { id: "CUSTOMER", title: "Khách hàng", detail: "Đặt món và theo dõi đơn" },
  { id: "STAFF", title: "Nhân viên", detail: "Đăng nhập bằng mã và PIN" },
  { id: "OWNER", title: "Chủ quán", detail: "Quản lý Bi Kaffee" },
];

export default function LoginPage() {
  return <Suspense fallback={<main className="min-h-dvh bg-[#111]" />}><LoginContent /></Suspense>;
}

function LoginContent() {
  const router = useRouter();
  const search = useSearchParams();
  const [mode, setMode] = useState<Mode>("CUSTOMER");
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [staffCode, setStaffCode] = useState("");
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const switching = search.get("switch") === "1";

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = window.localStorage.getItem("bike-selected-role");
      if (saved === "CUSTOMER" || saved === "STAFF" || saved === "OWNER") setMode(saved);
      if (switching) signOut();
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [switching]);

  function selectMode(next: Mode) {
    setMode(next);
    window.localStorage.setItem("bike-selected-role", next);
    setMessage("");
  }

  function pressDigit(digit: string) {
    setPin((current) => current.length < 6 ? current + digit : current);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      let user: AuthUser;
      if (mode === "STAFF") {
        if (!/^\d{6}$/.test(pin)) throw new Error("PIN phải có đúng 6 chữ số.");
        user = await signInStaff(staffCode.trim(), pin, remember);
      } else {
        user = await signIn(email.trim(), password, remember);
      }
      if (user.role !== mode) {
        signOut();
        throw new Error("Tài khoản này không thuộc vai trò đã chọn. Hãy đổi vai trò rồi đăng nhập lại.");
      }
      window.localStorage.setItem("bike-selected-role", mode);
      const next = search.get("next");
      if (user.mustChangePin || user.mustChangePassword) router.replace("/staff");
      else router.replace(next?.startsWith("/") && !next.startsWith("//") ? next : mode === "CUSTOMER" ? "/menu" : mode === "OWNER" ? "/staff/dashboard" : "/staff");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Đăng nhập không thành công.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <main className="min-h-dvh bg-[#111]" />;
  return <main className="min-h-dvh bg-[#111] px-4 py-6 text-white sm:grid sm:place-items-center sm:px-6">
    <div className="mx-auto w-full max-w-3xl">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-white/75 hover:text-[#ffd339]"><ArrowLeft size={17}/> Về trang chủ</Link>
      <section className="mt-5 rounded-[28px] border border-white/10 bg-[#1b1b1b] p-5 shadow-2xl sm:p-9">
        <header className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#ffd339] text-[#111]"><Coffee size={25}/></span>
          <div><p className="text-xl font-black tracking-tight">Bi Kaffee</p><p className="text-sm text-white/65">Chọn cách đăng nhập</p></div>
        </header>
        <div className="mt-7 grid gap-3 sm:grid-cols-3" role="group" aria-label="Chọn vai trò đăng nhập">
          {modes.map((item) => <button key={item.id} type="button" aria-pressed={mode === item.id} onClick={() => selectMode(item.id)} className={`min-h-24 rounded-2xl border p-4 text-left transition ${mode === item.id ? "border-[#ffd339] bg-[#ffd339] text-[#111]" : "border-white/15 bg-[#252525] text-white hover:border-white/40"}`}>
            <span className="flex items-center gap-2 font-bold">{item.id === "CUSTOMER" ? <UserRound size={19}/> : item.id === "STAFF" ? <KeyRound size={19}/> : <ShieldCheck size={19}/>} {item.title}</span>
            <span className={`mt-1 block text-sm ${mode === item.id ? "text-black/70" : "text-white/65"}`}>{item.detail}</span>
          </button>)}
        </div>

        <form onSubmit={submit} className="mx-auto mt-7 max-w-xl space-y-4">
          {mode === "STAFF" ? <>
            <label className="block text-sm font-semibold" htmlFor="staff-code">Mã nhân viên
              <input id="staff-code" autoComplete="username" required maxLength={24} value={staffCode} onChange={(event) => setStaffCode(event.target.value.toUpperCase())} className="mt-2 h-12 w-full rounded-xl border border-white/20 bg-[#111] px-4 text-lg text-white outline-none focus:border-[#ffd339]" placeholder="Ví dụ: NV001"/>
            </label>
            <div>
              <div className="mb-2 flex items-center justify-between"><label htmlFor="staff-pin" className="text-sm font-semibold">PIN 6 số</label><span className="text-xs text-white/60">{pin.length}/6</span></div>
              <input id="staff-pin" type="password" inputMode="numeric" autoComplete="current-password" pattern="[0-9]{6}" maxLength={6} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 6))} className="h-12 w-full rounded-xl border border-white/20 bg-[#111] px-4 text-center text-2xl tracking-[0.7em] text-white outline-none focus:border-[#ffd339]" aria-label="PIN sáu chữ số"/>
              <div className="mt-3 grid grid-cols-3 gap-2" aria-label="Bàn phím số">{["1","2","3","4","5","6","7","8","9","clear","0","delete"].map((key) => <button key={key} type="button" onClick={() => key === "clear" ? setPin("") : key === "delete" ? setPin((value) => value.slice(0, -1)) : pressDigit(key)} className="h-12 rounded-xl border border-white/10 bg-[#292929] text-lg font-bold text-white hover:border-[#ffd339]" aria-label={key === "clear" ? "Xóa PIN" : key === "delete" ? "Xóa số cuối" : key}>{key === "clear" ? "C" : key === "delete" ? <Delete className="mx-auto" size={18}/> : key}</button>)}</div>
            </div>
          </> : <>
            <label className="block text-sm font-semibold" htmlFor="email">Email<input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/20 bg-[#111] px-4 text-white outline-none focus:border-[#ffd339]"/></label>
            <label className="block text-sm font-semibold" htmlFor="password">Mật khẩu<input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/20 bg-[#111] px-4 text-white outline-none focus:border-[#ffd339]"/></label>
          </>}
          <label className="flex items-center gap-2 text-sm text-white/75"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="h-4 w-4 accent-[#ffd339]"/> Ghi nhớ phiên đăng nhập trên thiết bị này</label>
          {message && <p role="alert" className="rounded-xl border border-[#ff5a54]/40 bg-[#631f1d] p-3 text-sm text-white">{message}</p>}
          <button type="submit" disabled={busy} className="h-13 w-full rounded-xl bg-[#ffd339] px-5 font-bold text-[#111] transition hover:bg-[#ffe16c] disabled:opacity-60">{busy ? "Đang đăng nhập…" : "Đăng nhập"}</button>
          {mode === "CUSTOMER" && <div className="flex flex-wrap items-center justify-between gap-2 text-sm"><Link className="text-[#ffd339] underline" href="/forgot-password">Quên mật khẩu?</Link><Link className="text-[#ffd339] underline" href="/register">Tạo tài khoản khách hàng</Link></div>}
          {mode === "STAFF" && <p className="text-center text-sm text-white/60">Mã nhân viên và PIN do chủ quán cấp. Liên hệ chủ quán nếu tài khoản bị khóa.</p>}
          {mode === "OWNER" && <p className="text-center text-sm text-white/60">Chủ quán đăng nhập bằng email và mật khẩu quản trị.</p>}
        </form>
      </section>
    </div>
  </main>;
}
