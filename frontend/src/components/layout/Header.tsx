'use client';

import Link from 'next/link';
import {
  Coffee,
  ShoppingCart,
  UserRound,
  Menu,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useCartStore } from '@/stores/cart-store';

export default function Header() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const totalQuantity = useCartStore(
    (state) => state.getTotalQuantity(),
  );

  return (
    <header className="sticky top-0 z-50 border-b border-[#363636]/80 bg-[#111111]/95 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5 lg:px-8">
        {/* Logo */}
        <Link
          href="/"
          className="group flex items-center gap-2.5"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ffd339] text-black shadow-sm transition-transform duration-300 group-hover:scale-105">
            <Coffee size={21} strokeWidth={2.2} />
          </div>

          <div>
            <div className="text-[18px] font-bold tracking-[-0.03em] text-[#f5f5f5]">
              Bi Kaffee
            </div>
            <div className="hidden text-[9px] font-medium uppercase tracking-[0.22em] text-[#a0a0a0] sm:block">
              Cà phê ngon, mỗi ngày
            </div>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden items-center gap-9 md:flex">
          <Link
            href="/"
            className="text-sm font-medium text-[#f5f5f5] transition-colors hover:text-[#ffd339]"
          >
            Trang chủ
          </Link>

          <Link
            href="/menu"
            className="text-sm font-medium text-[#c8c8c8] transition-colors hover:text-[#ffd339]"
          >
            Menu
          </Link>

          <Link
            href="/about"
            className="text-sm font-medium text-[#c8c8c8] transition-colors hover:text-[#ffd339]"
          >
            Về chúng tôi
          </Link>
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Link href="/login?switch=1" className="hidden rounded-full border border-[#3a3a3a] px-3 py-2 text-xs font-semibold text-[#ffd339] hover:bg-[#252525] sm:inline-flex">Đổi vai trò</Link>
          <Link
            id="cart-button"
            href="/cart"
            aria-label="Giỏ hàng"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#f5f5f5] transition-all hover:bg-[#2a2a2a] md:h-10 md:w-10"
          >
            <ShoppingCart size={19} strokeWidth={1.8} />

            <span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#ffd339] px-1 text-[9px] font-bold text-white">
              {totalQuantity}
</span>
          </Link>

          <Link
            href="/profile"
            aria-label="Tài khoản"
            className="hidden h-10 w-10 items-center justify-center rounded-full text-[#f5f5f5] transition-all hover:bg-[#2a2a2a] md:flex"
          >
            <UserRound size={19} strokeWidth={1.8} />
          </Link>
        </div>

        {/* Mobile button */}
        <button
          type="button"
          aria-label="Mở menu"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="flex h-10 w-10 items-center justify-center rounded-full text-[#f5f5f5] hover:bg-[#2a2a2a] md:hidden"
        >
          {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <div className="border-t border-[#363636] bg-[#111111] px-5 py-5 md:hidden">
          <nav className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-[#f5f5f5] hover:bg-[#2a2a2a]"
            >
              Trang chủ
            </Link>

            <Link
              href="/menu"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-[#f5f5f5] hover:bg-[#2a2a2a]"
            >
              Menu
            </Link>

            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-[#f5f5f5] hover:bg-[#2a2a2a]"
            >
              Về chúng tôi
            </Link>

            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-[#f5f5f5] hover:bg-[#2a2a2a]"
            >
              Giỏ hàng
            </Link>

            <Link
              href="/profile"
              onClick={() => setMobileMenuOpen(false)}
              className="rounded-xl px-4 py-3 text-sm font-medium text-[#f5f5f5] hover:bg-[#2a2a2a]"
            >
              {"T\u00e0i kho\u1ea3n"}
            </Link>
            <Link href="/login?switch=1" onClick={() => setMobileMenuOpen(false)} className="rounded-xl px-4 py-3 text-sm font-semibold text-[#ffd339] hover:bg-[#2a2a2a]">Đổi vai trò</Link>
          </nav>
        </div>
      )}
    </header>
  );
}
