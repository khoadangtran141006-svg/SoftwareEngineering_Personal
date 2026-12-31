"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LogOut, ReceiptText, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { fetchMe, getCurrentUser, getToken, signOut, type AuthUser } from "@/services/auth";

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!getToken()) {
      router.replace("/login?next=/profile");
      return;
    }
    // Lấy dữ liệu mới nhất (điểm thưởng) từ backend.
    fetchMe().then((me) => {
      setUser(me ?? getCurrentUser());
      setLoading(false);
    });
  }, [router]);

  function handleSignOut() {
    signOut();
    router.replace("/");
  }

  if (loading) {
    return <main className="flex min-h-[60vh] items-center justify-center text-[#ffd339]">Loading account...</main>;
  }

  return (
    <main className="min-h-[70vh] bg-[#111111] px-5 py-12 text-[#f5f5f5] sm:px-8 sm:py-16">
      <section className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#ffcf24]">BI KAFFEE</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">{"Thông tin cá nhân"}</h1>
        <p className="mt-3 text-sm text-[#ffd339]/65">{"Quản lý tài khoản và theo dõi đơn hàng của bạn."}</p>

        <div className="mt-8 overflow-hidden rounded-3xl border border-[#363636] bg-[#202020] shadow-sm">
          <div className="flex items-center gap-4 border-b border-[#363636] bg-[#252525] p-6 sm:p-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ffd339] text-black"><UserRound size={25} /></div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-semibold">{"Tài khoản"}</h2>
                {user?.role === "OWNER" && (
                  <Link href="/staff/dashboard" className="rounded-full bg-[#ffd339] px-4 py-1.5 text-xs font-bold text-black">
                    Tới phần Quản lý
                  </Link>
                )}
              </div>
              <p className="mt-1 text-sm text-[#ffd339]/65">{user?.name ?? "Bi Kaffee customer"}</p>
              <p className="text-sm text-[#ffd339]/65">{user?.email ?? ""}</p>
              {user?.role === "STAFF" && (
                <Link href="/staff" className="mt-3 inline-flex rounded-full border border-[#704329] px-3 py-1 text-xs font-semibold text-[#ffd339] transition hover:bg-[#252525]">
                  Mở quầy pha chế
                </Link>
              )}
              {typeof user?.loyaltyPoints === "number" && (
                <p className="mt-2 inline-flex rounded-full bg-[#ffd339] px-3 py-1 text-xs font-semibold text-white">
                  {`${user.loyaltyPoints} điểm thưởng`}
                </p>
              )}
            </div>
          </div>

          <nav aria-label="Account navigation" className="divide-y divide-[#3a3a3a]">
            <Link href="/orders" className="flex items-center justify-between p-6 transition hover:bg-[#111111] sm:px-8">
              <span className="flex items-center gap-3 text-sm font-medium"><ReceiptText size={18} className="text-[#ffcf24]" />{"Lịch sử đơn hàng"}</span>
              <ArrowRight size={17} className="text-[#ffd339]/50" />
            </Link>
            <button type="button" onClick={handleSignOut} className="flex w-full items-center justify-between p-6 text-left transition hover:bg-[#111111] sm:px-8">
              <span className="flex items-center gap-3 text-sm font-medium text-red-700"><LogOut size={18} />{"Đăng xuất"}</span>
              <ArrowRight size={17} className="text-[#ffd339]/50" />
            </button>
          </nav>
        </div>
      </section>
    </main>
  );
}
