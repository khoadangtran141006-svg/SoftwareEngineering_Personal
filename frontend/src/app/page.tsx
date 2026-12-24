"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { getProducts } from "@/services/products";
import type { Product } from "@/types/product";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Clock3,
  Coffee,
  CreditCard,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";

const benefits = [
  {
    icon: Coffee,
    title: "Cà phê chất lượng",
    description: "Tuyển chọn hạt cà phê cao cấp",
  },
  {
    icon: Truck,
    title: "Giao hàng nhanh",
    description: "Nhanh chóng đến tận tay bạn",
  },
  {
    icon: CreditCard,
    title: "Thanh toán tiện lợi",
    description: "Cashless, đơn giản và an toàn",
  },
];

export default function HomePage() {
  const [products,setProducts]=useState<Product[]>([]);
  useEffect(()=>{const timer=window.setTimeout(()=>void getProducts().then(setProducts).catch(()=>setProducts([])),0);return()=>window.clearTimeout(timer)},[]);
  const homeProducts=products.map(product=>({id:product.id,name:product.name,description:product.description||product.categoryName||"Pha chế tại Bi Kaffee",price:`${Number(product.price).toLocaleString("vi-VN")} ₫`,image:product.imageUrl,tag:product.categoryName||"Bi Kaffee"}));
  const categories=Array.from(new Map(products.map(p=>[p.categoryId??p.category,{title:p.categoryName??p.category,subtitle:"Khám phá các món trong danh mục",image:p.imageUrl}])).values());
  return (
    <main className="overflow-hidden bg-[#111111] text-[#f5f5f5]">
      {/* =========================================================
          HERO
      ========================================================= */}
      <section className="px-4 pb-6 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        <div className="mx-auto max-w-7xl">
          <div className="relative min-h-[560px] overflow-hidden rounded-[28px] bg-[#161616] sm:min-h-[620px] lg:min-h-[650px]">
            {/* Background image */}
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage:
                  "url('https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=2000&q=90')",
              }}
            />

            {/* Dark overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#21120c]/90 via-[#21120c]/65 to-[#21120c]/10" />

            {/* Decorative glow */}
            <div className="absolute -right-32 -top-32 h-80 w-80 rounded-full bg-[#ffd339]/20 blur-3xl" />

            <div className="relative flex min-h-[560px] items-center px-7 py-16 sm:px-12 lg:min-h-[650px] lg:px-20">
              <div className="max-w-2xl">
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#202020]/10 px-4 py-2 text-xs font-medium text-white/90 backdrop-blur-md">
                  <Sparkles size={14} />
                  Cà phê ngon, mỗi ngày
                </div>

                <h1 className="max-w-xl text-5xl font-semibold leading-[0.98] tracking-[-0.05em] text-white sm:text-6xl lg:text-8xl">
                  Good Coffee
                  <br />
                  <span className="text-[#ffdf69]">Better Days</span>
                </h1>

                <p className="mt-7 max-w-lg text-base leading-7 text-white/75 sm:text-lg">
                  Những ly cà phê tuyệt hảo, khởi đầu cho những điều tuyệt vời.
                  Đặt món nhanh chóng và tận hưởng khoảnh khắc của riêng bạn.
                </p>

                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/menu"
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#ffd339] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-black/10 transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#ffdf69]"
                  >
                    Khám phá menu
                    <ArrowRight
                      size={17}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </Link>

                  <a
                    href="#featured"
                    className="inline-flex items-center justify-center rounded-full border border-white/25 bg-[#202020]/10 px-7 py-3.5 text-sm font-medium text-white backdrop-blur-md transition-all duration-300 hover:bg-[#202020]/15"
                  >
                    Xem món nổi bật
                  </a>
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs text-white/65">
                  <span className="flex items-center gap-2">
                    <Check size={15} className="text-[#ffdf69]" />
                    Thanh toán không tiền mặt
                  </span>

                  <span className="flex items-center gap-2">
                    <Check size={15} className="text-[#ffdf69]" />
                    Đặt món nhanh
                  </span>
                </div>
              </div>
            </div>

            {/* Floating rating card */}
            <div className="absolute bottom-6 right-6 hidden rounded-2xl border border-white/15 bg-[#202020]/10 p-4 backdrop-blur-xl sm:block lg:bottom-10 lg:right-10">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#ffdf69] text-[#f5f5f5]">
                  <Heart size={19} fill="currentColor" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-white">
                    Made with care
                  </p>
                  <p className="mt-0.5 text-xs text-white/60">
                    For your better day
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          BENEFITS
      ========================================================= */}
      <section className="px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-3 md:grid-cols-3">
          {benefits.map((benefit) => {
            const Icon = benefit.icon;

            return (
              <div
                key={benefit.title}
                className="group flex items-center gap-4 rounded-2xl border border-[#363636] bg-[#202020]/60 px-5 py-5 transition-all duration-300 hover:-translate-y-1 hover:bg-[#202020] hover:shadow-[0_15px_40px_rgba(63,36,23,0.07)]"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1b1b1b] text-[#ffd339] transition-colors duration-300 group-hover:bg-[#e8d5c3]">
                  <Icon size={20} strokeWidth={1.8} />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[#f5f5f5]">
                    {benefit.title}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-[#9a8b80]">
                    {benefit.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =========================================================
          FEATURED PRODUCTS
      ========================================================= */}
      <section id="featured" className="px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <div className="mx-auto max-w-7xl">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-[#ffd339]">
                Bi Kaffee selection
              </p>

              <h2 className="text-4xl font-semibold tracking-[-0.04em] text-[#f5f5f5] sm:text-5xl">
                Thức uống của Bi Kaffee
              </h2>

              <p className="mt-4 max-w-xl text-sm leading-6 text-[#c8c8c8] sm:text-base">
                Danh sách món đang bán được đồng bộ từ menu của quán.
              </p>
            </div>

            <Link
              href="/menu"
              className="group inline-flex items-center gap-2 text-sm font-semibold text-[#ffd339]"
            >
              Xem toàn bộ menu
              <ChevronRight
                size={17}
                className="transition-transform group-hover:translate-x-1"
              />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {homeProducts.map((product) => (
              <Link
                href={`/products/${product.id}`}
                key={product.id}
                className="group overflow-hidden rounded-[24px] border border-[#363636] bg-[#202020] transition-all duration-500 hover:-translate-y-2 hover:shadow-[0_25px_60px_rgba(63,36,23,0.10)]"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  <div className="absolute left-4 top-4 rounded-full bg-[#202020]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#ffd339] backdrop-blur-md">
                    {product.tag}
                  </div>

                  <div
  aria-label={`Yêu thích ${product.name}`}
  className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#202020]/90 text-[#ffd339] backdrop-blur-md transition-all hover:bg-[#202020]"
>
  <Heart size={16} />
</div>
                </div>

                <div className="p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold tracking-[-0.02em] text-[#f5f5f5]">
                        {product.name}
                      </h3>

                      <p className="mt-1.5 text-sm leading-5 text-[#9a8b80]">
                        {product.description}
                      </p>
                    </div>

                    <div className="shrink-0 text-sm font-bold text-[#ffd339]">
                      {product.price}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-[#f0e7df] pt-4">
                    <span className="text-xs font-medium text-[#a0a0a0]">
                      Từ {product.price}
                    </span>

                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ffd339] text-black transition-transform duration-300 group-hover:scale-110">
                      <ArrowRight size={16} />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================
          CATEGORY BANNER
      ========================================================= */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <div className="mx-auto max-w-7xl">
          <div className="mb-10 text-center">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.22em] text-[#ffd339]">
              Discover your favorite
            </p>

            <h2 className="text-4xl font-semibold tracking-[-0.04em] text-[#f5f5f5] sm:text-5xl">
              Chọn theo sở thích
            </h2>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {categories.map((category) => (
              <Link
                key={category.title}
                href="/menu"
                className="group relative min-h-[300px] overflow-hidden rounded-[24px]"
              >
                <div
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                  style={{
                    backgroundImage: `url('${category.image}')`,
                  }}
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#241711]/85 via-[#241711]/20 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-end justify-between">
                    <div>
                      <h3 className="text-2xl font-semibold tracking-[-0.03em] text-white">
                        {category.title}
                      </h3>

                      <p className="mt-1 text-sm text-white/70">
                        {category.subtitle}
                      </p>
                    </div>

                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202020]/15 text-white backdrop-blur-md transition-all group-hover:bg-[#ffd339]">
                      <ArrowRight size={17} />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* =========================================================
          STORY / CTA
      ========================================================= */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <div className="mx-auto max-w-7xl">
          <div className="relative overflow-hidden rounded-[28px] bg-[#f1e7dc]">
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#ffd339]/20 blur-3xl" />
            <div className="absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-[#ffd339]/10 blur-3xl" />

            <div className="relative grid items-center gap-10 px-7 py-14 sm:px-12 lg:grid-cols-2 lg:px-20 lg:py-20">
              <div>
                <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ffd339] text-black">
                  <Coffee size={21} />
                </div>

                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#ffd339]">
                  The Bi Kaffee experience
                </p>

                <h2 className="mt-4 max-w-lg text-4xl font-semibold leading-tight tracking-[-0.04em] text-[#f5f5f5] sm:text-5xl">
                  Một ly cà phê.
                  <br />
                  Một khoảnh khắc của riêng bạn.
                </h2>

                <p className="mt-5 max-w-lg text-sm leading-7 text-[#c8c8c8] sm:text-base">
                  Bi Kaffee được tạo ra để việc đặt cà phê trở nên đơn giản,
                  nhanh chóng và dễ chịu — từ lúc chọn món cho đến khi bạn cầm
                  ly cà phê trên tay.
                </p>

                <Link
                  href="/menu"
                  className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#ffd339] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-[#ffd339]"
                >
                  Bắt đầu đặt món
                  <ArrowRight size={17} />
                </Link>
              </div>

              <div className="relative mx-auto w-full max-w-md">
                <div className="aspect-square overflow-hidden rounded-[28px] shadow-2xl shadow-[#5a321f]/10">
                  <div
                    className="h-full w-full bg-cover bg-center"
                    style={{
                      backgroundImage:
                        "url('https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1000&q=85')",
                    }}
                  />
                </div>

                <div className="absolute -bottom-5 -left-5 rounded-2xl border border-white/70 bg-[#202020]/90 p-4 shadow-xl backdrop-blur-md">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1b1b1b] text-[#ffd339]">
                      <Clock3 size={18} />
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#f5f5f5]">
                        Đặt món nhanh
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#9a8b80]">
                        Tiết kiệm thời gian chờ
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================
          TRUST
      ========================================================= */}
      <section className="border-y border-[#363636] bg-[#202020]/50 px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-5xl gap-8 sm:grid-cols-3">
          <div className="text-center">
            <ShieldCheck
              className="mx-auto text-[#ffd339]"
              size={25}
              strokeWidth={1.7}
            />
            <h3 className="mt-3 text-sm font-semibold text-[#f5f5f5]">
              Thanh toán an toàn
            </h3>
            <p className="mt-1 text-xs text-[#9a8b80]">
              Bảo mật trong từng giao dịch
            </p>
          </div>

          <div className="text-center">
            <ShoppingBag
              className="mx-auto text-[#ffd339]"
              size={25}
              strokeWidth={1.7}
            />
            <h3 className="mt-3 text-sm font-semibold text-[#f5f5f5]">
              Đặt món dễ dàng
            </h3>
            <p className="mt-1 text-xs text-[#9a8b80]">
              Chọn món và thanh toán chỉ trong vài bước
            </p>
          </div>

          <div className="text-center">
            <MapPin
              className="mx-auto text-[#ffd339]"
              size={25}
              strokeWidth={1.7}
            />
            <h3 className="mt-3 text-sm font-semibold text-[#f5f5f5]">
              Sẵn sàng nhận món
            </h3>
            <p className="mt-1 text-xs text-[#9a8b80]">
              Đến quầy và nhận đơn nhanh chóng
            </p>
          </div>
        </div>
      </section>

      
    </main>
  );
}
