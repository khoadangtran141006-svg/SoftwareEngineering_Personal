"use client";

import { useEffect, useMemo, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
type Period = "today" | "week" | "month";
type Data = {
  period: Period;
  revenue: number;
  orders: number;
  averageOrder: number;
  grossProfit: number;
  chart: Array<{ bucket: string; revenue: number }>;
  popular: Array<{ name: string; quantity: number }>;
  channels: Array<{ channel: string; orders: number; revenue: number }>;
  lowIngredients: Array<{ name: string; stock: number; usage_unit: string }>;
  missingRecipes: Array<{ name: string }>;
};
type LoadState = { period: Period; data: Data | null; message: string };

const PERIODS: Array<{ value: Period; label: string }> = [
  { value: "today", label: "Hôm nay" },
  { value: "week", label: "Tuần này" },
  { value: "month", label: "Tháng này" },
];
const money = (amount: number) => `${Number(amount).toLocaleString("vi-VN")} ₫`;

function chartLabel(bucket: string, period: Period) {
  if (period === "today") return `${Number(bucket)}h`;
  return `${bucket.slice(8, 10)}/${bucket.slice(5, 7)}`;
}

export default function DashboardPage() {
  const [period, setPeriod] = useState<Period>("today");
  const [loadState, setLoadState] = useState<LoadState | null>(null);
  const data = loadState?.period === period ? loadState.data : null;
  const message = loadState?.period === period ? loadState.message : "";
  const loading = loadState?.period !== period;

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    void fetch(`${API}/admin/dashboard?period=${period}`, {
      headers: { Authorization: `Bearer ${getToken()}` },
      signal: controller.signal,
    }).then(async (response) => {
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const apiMessage = (body as { message?: string | string[] }).message;
        throw new Error(Array.isArray(apiMessage) ? apiMessage.join(". ") : apiMessage ?? "Không tải được tổng quan.");
      }
      if (active) setLoadState({ period, data: body as Data, message: "" });
    }).catch((error: unknown) => {
      if (!active || (error instanceof DOMException && error.name === "AbortError")) return;
      setLoadState({
        period,
        data: null,
        message: error instanceof Error ? error.message : "Không tải được tổng quan.",
      });
    });

    return () => {
      active = false;
      controller.abort();
    };
  }, [period]);

  const chart = useMemo(() => {
    if (!data) return [];
    if (period !== "today") return data.chart;
    const values = new Map(data.chart.map((row) => [row.bucket, Number(row.revenue)]));
    return Array.from({ length: 24 }, (_, hour) => {
      const bucket = String(hour).padStart(2, "0");
      return { bucket, revenue: values.get(bucket) ?? 0 };
    });
  }, [data, period]);
  const maximum = Math.max(1, ...chart.map((row) => Number(row.revenue)));

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-4 sm:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Tổng quan</h1>
          <p className="mt-1 text-sm text-white/65">Doanh thu chỉ tính đơn đã thu tiền; đơn hủy và hoàn tiền không được tính. Múi giờ Asia/Ho_Chi_Minh.</p>
        </div>
        <div className="flex rounded-xl border border-white/15 p-1" aria-label="Khoảng thời gian">
          {PERIODS.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setPeriod(option.value)}
              aria-pressed={period === option.value}
              className={`rounded-lg px-3 py-2 text-sm ${period === option.value ? "bg-[#ffd339] font-bold text-black" : "text-white/75"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </header>

      {loading && <p role="status">Đang tải báo cáo…</p>}
      {message && <p role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-900">{message}</p>}

      {data && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Doanh thu", money(data.revenue)],
              ["Đơn đã thu", String(data.orders)],
              ["Trung bình mỗi đơn", money(data.averageOrder)],
              ["Lãi gộp ước tính", money(data.grossProfit)],
            ].map(([label, value]) => (
              <article key={label} className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-5">
                <p className="text-sm text-white/65">{label}</p>
                <b className="mt-2 block text-2xl text-[#ffd339]">{value}</b>
              </article>
            ))}
          </section>

          <section className="grid gap-4 xl:grid-cols-[2fr_1fr]">
            <article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-5">
              <h2 className="mb-4 text-lg font-bold">{period === "today" ? "Doanh thu theo giờ hôm nay" : "Doanh thu theo ngày"}</h2>
              <div className="flex h-48 items-end gap-1 border-b border-white/15">
                {chart.map((row) => (
                  <div
                    key={row.bucket}
                    title={`${chartLabel(row.bucket, period)} · ${money(Number(row.revenue))}`}
                    className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  >
                    <div className="flex h-full w-full items-end justify-center">
                      <div
                        className="w-full max-w-5 rounded-t bg-[#ffd339]"
                        style={{ height: `${row.revenue ? Math.max(3, Number(row.revenue) / maximum * 100) : 0}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-white/55">{chartLabel(row.bucket, period)}</span>
                  </div>
                ))}
              </div>
            </article>

            <article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-5">
              <h2 className="mb-3 text-lg font-bold">Kênh bán</h2>
              {data.channels.map((row) => (
                <div key={row.channel} className="mb-3">
                  <div className="flex justify-between gap-2 text-sm">
                    <span>{row.channel === "IN_STORE" ? "Tại quán" : "Khách đặt online"}</span>
                    <b>{row.orders} đơn · {money(Number(row.revenue))}</b>
                  </div>
                  <div className="mt-1 h-2 rounded bg-white/10">
                    <div className="h-2 rounded bg-[#ff534d]" style={{ width: `${Math.max(3, row.orders / Math.max(1, data.orders) * 100)}%` }} />
                  </div>
                </div>
              ))}
              {!data.channels.length && <p className="text-sm text-white/60">Chưa có đơn đã thu trong kỳ.</p>}
            </article>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-2xl border border-white/10 bg-[#1b1b1b] p-5">
              <h2 className="mb-3 text-lg font-bold">Món bán chạy</h2>
              {data.popular.length
                ? data.popular.map((item, index) => (
                  <div key={`${item.name}-${index}`} className="flex justify-between border-b border-white/10 py-2">
                    <span>{index + 1}. {item.name}</span>
                    <b>{item.quantity} ly</b>
                  </div>
                ))
                : <p className="text-white/60">Chưa có giao dịch trong kỳ.</p>}
            </article>
            <article className="rounded-2xl border border-[#ff534d]/30 bg-[#211817] p-5">
              <h2 className="mb-3 text-lg font-bold text-[#ff817d]">Cần theo dõi</h2>
              {data.lowIngredients.map((item) => <p key={item.name} className="py-1">Kho thấp: {item.name} · {item.stock} {item.usage_unit}</p>)}
              {data.missingRecipes.map((item) => <p key={item.name} className="py-1">Chưa có công thức: {item.name}</p>)}
              {!data.lowIngredients.length && !data.missingRecipes.length && <p className="text-white/60">Không có cảnh báo kho hoặc công thức.</p>}
              <a href="/staff/ingredients" className="mt-3 inline-block text-sm font-semibold text-[#ffd339]">Mở quản lý kho →</a>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
