"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { BarChart3, ChevronLeft, ChevronRight, Coffee, LayoutDashboard, LogOut, Package, Shield, ShoppingBag, ClipboardList, KeyRound } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import { fetchMe, getToken, signOut, type AuthUser } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const SIDEBAR_COLLAPSED_KEY = "brewlite-owner-sidebar-collapsed";
const links = [
  { href: "/staff/dashboard", label: "Tổng quan", icon: LayoutDashboard, owner: true },
  { href: "/staff", label: "Quầy pha chế", icon: Coffee, owner: false },
  { href: "/staff/counter", label: "Bán hàng", icon: ShoppingBag, owner: false },
  { href: "/staff/shifts", label: "Doanh thu ca", icon: BarChart3, owner: false },
  { href: "/staff/orders", label: "Đơn hàng", icon: ClipboardList, owner: true },
  { href: "/staff/ingredients", label: "Kho", icon: Package, owner: true },
  { href: "/staff/staff", label: "Nhân viên", icon: Shield, owner: true },
  { href: "/staff/permissions", label: "Phân quyền", icon: Shield, owner: true },
  { href: "/staff/products", label: "Menu", icon: Coffee, owner: true },
  { href: "/staff/reports", label: "Báo cáo", icon: LayoutDashboard, owner: true },
  { href: "/staff/settings", label: "Cài đặt", icon: KeyRound, owner: true },
  { href: "/staff/security", label: "Bảo mật", icon: KeyRound, owner: true },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [pin, setPin] = useState("");
  const [currentPin, setCurrentPin] = useState("");
  const [password, setPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [message, setMessage] = useState("");
  const [permissions, setPermissions] = useState<string[] | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSidebarCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function toggleSidebar() {
    const next = !sidebarCollapsed;
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
    setSidebarCollapsed(next);
  }

  useEffect(() => {
    let active = true;
    void fetchMe().then((me) => {
      if (!active) return;
      setUser(me);
      setLoading(false);
      if (!me || !["STAFF", "OWNER"].includes(me.role ?? "")) router.replace("/login?switch=1");
      else if (me.role === "STAFF") void fetch(`${API}/admin/my-permissions`, { headers: { Authorization: `Bearer ${getToken()}` } }).then(r => r.ok ? r.json() as Promise<string[]> : []).then(setPermissions).catch(() => setPermissions([]));
    });
    return () => { active = false; };
  }, [router, pathname]);

  async function changeCredential(event: FormEvent) {
    event.preventDefault();
    const path = user?.mustChangePin ? "/auth/change-pin" : "/auth/change-password";
    const body = user?.mustChangePin ? { currentPin, newPin: pin } : { currentPassword, newPassword: password };
    try {
      const response = await fetch(`${API}${path}`, { method: "POST", headers: { Authorization: `Bearer ${getToken()}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message ?? "Không thể cập nhật thông tin đăng nhập");
      setMessage("Đã cập nhật thông tin đăng nhập. Vui lòng đăng nhập lại.");
      signOut();
      router.replace("/login?switch=1");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Không thể cập nhật"); }
  }

  if (loading) return <main className="min-h-dvh bg-[#111]" />;
  if (!user || !["STAFF", "OWNER"].includes(user.role ?? "")) return <main className="min-h-dvh bg-[#111]" />;
  if (user.mustChangePin || user.mustChangePassword) return <main className="grid min-h-dvh place-items-center bg-[#111] px-4 text-white"><form onSubmit={changeCredential} className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#1b1b1b] p-6"><h1 className="text-2xl font-bold">Đổi {user.mustChangePin ? "PIN" : "mật khẩu"}</h1><p className="text-white/70">Bạn cần đổi thông tin đăng nhập trước khi tiếp tục.</p><input required minLength={user.mustChangePin ? 6 : 1} maxLength={user.mustChangePin ? 6 : 128} pattern={user.mustChangePin ? "[0-9]{6}" : undefined} type="password" inputMode={user.mustChangePin ? "numeric" : undefined} autoComplete="current-password" value={user.mustChangePin ? currentPin : currentPassword} onChange={(e) => user.mustChangePin ? setCurrentPin(e.target.value) : setCurrentPassword(e.target.value)} className="w-full rounded-xl border border-white/20 bg-[#111] p-3" placeholder={user.mustChangePin ? "PIN hiện tại" : "Mật khẩu hiện tại"}/><input required minLength={user.mustChangePin ? 6 : 12} maxLength={user.mustChangePin ? 6 : 128} pattern={user.mustChangePin ? "[0-9]{6}" : undefined} type="password" inputMode={user.mustChangePin ? "numeric" : undefined} autoComplete="new-password" value={user.mustChangePin ? pin : password} onChange={(e) => user.mustChangePin ? setPin(e.target.value) : setPassword(e.target.value)} className="w-full rounded-xl border border-white/20 bg-[#111] p-3" placeholder={user.mustChangePin ? "PIN mới gồm 6 số" : "Mật khẩu mới (ít nhất 12 ký tự)"}/><p role="status">{message}</p><button className="w-full rounded-xl bg-[#ffd339] p-3 font-bold text-black">Lưu và đăng nhập lại</button></form></main>;

  const permissionFor:Record<string,string>={"/staff/counter":"STAFF_SALES","/staff":"STAFF_KITCHEN","/staff/shifts":"STAFF_SHIFT"};
  const visibleLinks = links.filter((item) => (!item.owner || user.role === "OWNER") && (user.role !== "STAFF" || !permissionFor[item.href] || permissions?.includes(permissionFor[item.href])));
  const primary = user.role === "OWNER" ? ["/staff/dashboard","/staff/counter","/staff/orders","/staff/ingredients"] : ["/staff/counter","/staff","/staff/shifts"];
  const mobilePrimary=visibleLinks.filter(link=>primary.includes(link.href));
  const extras=visibleLinks.filter(link=>!primary.includes(link.href));
  return <div className="min-h-dvh bg-[#111] text-white">
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/10 bg-[#111]/95 px-4 backdrop-blur md:px-8"><Link href="/staff" className="flex items-center gap-2 font-bold"><BrandLogo size={36}/>Bi Kaffee <span className="rounded-full bg-white/10 px-2 py-1 text-xs text-[#ffd339]">{user.role === "OWNER" ? "Chủ quán" : "Nhân viên"}</span></Link><div className="flex items-center gap-3"><span className="hidden text-sm text-white/70 sm:inline">{user.name}</span><Link href="/login?switch=1" className="rounded-lg border border-white/20 p-2 text-sm" title="Đăng xuất" aria-label="Đăng xuất"><LogOut size={18}/></Link></div></header>
    <aside className={`fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#171717]/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur md:bottom-auto md:top-16 md:h-[calc(100dvh-4rem)] md:border-r md:border-t-0 md:flex md:flex-col md:py-5 md:transition-[width] md:duration-200 md:ease-in-out ${sidebarCollapsed ? "md:w-16 md:px-2" : "md:w-56 md:px-3"}`}>
      <div className={`mb-3 hidden shrink-0 items-center md:flex ${sidebarCollapsed ? "justify-center" : "justify-end"}`}>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          aria-expanded={!sidebarCollapsed}
          title={sidebarCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          className="grid h-10 w-10 place-items-center rounded-xl text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          {sidebarCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>
      </div>
      <nav className="hidden md:flex md:min-h-0 md:flex-1 md:flex-col md:gap-1 md:overflow-y-auto md:overscroll-contain md:[scrollbar-color:#ffd339_transparent] md:[scrollbar-width:thin]">
        {visibleLinks.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={sidebarCollapsed ? label : undefined}
            title={sidebarCollapsed ? label : undefined}
            className={`flex shrink-0 items-center rounded-xl py-3 text-sm transition ${sidebarCollapsed ? "justify-center px-2" : "gap-3 px-3"} ${pathname === href ? "bg-[#ffd339] font-bold text-black" : "text-white/75 hover:bg-white/10"}`}
          >
            <Icon size={19} />
            <span className={sidebarCollapsed ? "sr-only" : ""}>{label}</span>
          </Link>
        ))}
      </nav>
      <nav className="flex items-center justify-around gap-1 md:hidden">
        {mobilePrimary.map(({href,label,icon:Icon})=><Link key={href} href={href} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] sm:text-xs ${pathname===href?"bg-[#ffd339] font-bold text-black":"text-white/75"}`}><Icon size={19}/><span className="truncate">{label}</span></Link>)}
        {extras.length>0&&<details className="relative flex-1 text-center"><summary className="list-none cursor-pointer rounded-xl px-2 py-2 text-xs">•••<span className="block">Thêm</span></summary><div className="absolute bottom-14 right-1 grid min-w-44 gap-1 rounded-xl border border-white/10 bg-[#202020] p-2 text-left shadow-xl">{extras.map(({href,label,icon:Icon})=><Link key={href} href={href} className="flex items-center gap-2 rounded-lg p-2 text-sm hover:bg-white/10"><Icon size={18}/>{label}</Link>)}</div></details>}
      </nav>
    </aside>
    <main className={`pb-24 md:pb-8 md:transition-[margin] md:duration-200 md:ease-in-out ${sidebarCollapsed ? "md:ml-16" : "md:ml-56"}`}>{children}</main>
  </div>;
}
