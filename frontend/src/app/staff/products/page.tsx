"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getToken } from "@/services/auth";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const FIELDS = [["name", "Tên món"], ["category", "Nhóm (coffee, tea, milk-tea)"], ["price", "Giá (đ)"], ["stock", "Tồn kho"], ["imageUrl", "Ảnh (/images/ten.jpg)"]] as const;
type Row = { id?: number; name: string; category: string; price: number | string; stock: number | string; imageUrl: string };
const EMPTY: Row = { name: "", category: "coffee", price: "", stock: "", imageUrl: "" };

export default function ProductAdminPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const list: Row[] = await (await fetch(`${API}/products`, { cache: "no-store" })).json();
    setRows([...list, { ...EMPTY }]);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function save(row: Row) {
    const { id, name, category, imageUrl } = row;
    const response = await fetch(`${API}/products${id ? `/${id}` : ""}`, {
      method: id ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${getToken()}` },
      body: JSON.stringify({ name, category, imageUrl, price: Number(row.price), stock: Number(row.stock) }),
    });
    const result = await response.json().catch(() => ({}));
    setMessage(response.ok ? `Đã lưu ${name}` : String(result.message ?? "Không lưu được"));
    if (response.ok) await load();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-4 px-6 py-10">
      <Link href="/staff" className="underline">← Quầy pha chế</Link>
      <h1 className="text-3xl font-semibold">Menu và tồn kho</h1>
      <p role="status">{message}</p>
      {rows.map((row, index) => (
        <div key={row.id ?? "new"} className="grid gap-2 rounded-2xl border p-3 sm:grid-cols-6">
          {FIELDS.map(([field, label]) => (
            <label key={field} className="text-xs">
              {label}
              <input className="mt-1 w-full rounded border p-2 text-sm" value={row[field]}
                onChange={(e) => setRows(rows.map((r, i) => (i === index ? { ...r, [field]: e.target.value } : r)))} />
            </label>
          ))}
          <button type="button" className="rounded bg-[#704329] p-2 text-white" onClick={() => void save(row)}>
            {row.id ? "Lưu" : "Thêm món"}
          </button>
        </div>
      ))}
    </main>
  );
}
