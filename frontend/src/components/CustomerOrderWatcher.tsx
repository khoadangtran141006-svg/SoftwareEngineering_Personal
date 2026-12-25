"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, getToken } from "@/services/auth";
import { ApiError, getErrorMessage } from "@/services/api-error";
import {
  activateCustomerNotificationSound,
  CUSTOMER_NOTIFICATION_SOUND_KEY,
  isCustomerNotificationSoundEnabled,
  playCustomerOrderNotificationSound,
  setCustomerNotificationSoundEnabled,
} from "@/services/customer-notification-sound";
import { clearPendingOrder, readPendingOrder } from "@/services/pending-order";
import { useCartStore } from "@/stores/cart-store";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const POLL_INTERVAL_MS = 5000;

type CustomerOrder = { id: number; orderCode: string; status: string };
type ToastMessage = { id: string; message: string; kind: "status" | "error" };

function readStorageRecord(key: string): Record<string, string> | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, string>;
  } catch {
    window.localStorage.removeItem(key);
  }
  return null;
}

export default function CustomerOrderWatcher() {
  const router = useRouter();
  const removePurchasedItems = useCartStore((state) => state.removePurchasedItems);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const lastError = useRef("");

  useEffect(() => {
    const updateAccount = (event?: Event) => {
      if (event instanceof StorageEvent && event.key === CUSTOMER_NOTIFICATION_SOUND_KEY) {
        setSoundEnabled(isCustomerNotificationSoundEnabled());
        return;
      }
      if (event instanceof StorageEvent && !["bike-token", "bike-user", "brewlite-token", "brewlite-user"].includes(event.key ?? "")) return;
      const current = getCurrentUser();
      const nextId = current?.role === "CUSTOMER" ? current.id : null;
      setCustomerId(nextId);
      setSoundEnabled(isCustomerNotificationSoundEnabled());
      setToast(null);
    };
    const timer = window.setTimeout(updateAccount, 0);
    window.addEventListener("bike-auth-change", updateAccount);
    window.addEventListener("storage", updateAccount);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("bike-auth-change", updateAccount);
      window.removeEventListener("storage", updateAccount);
    };
  }, []);

  useEffect(() => {
    if (customerId === null) return;
    let active = true;
    let loading = false;
    const statusKey = `bike-order-statuses:${customerId}`;
    const notifiedKey = `bike-order-notifications:${customerId}`;

    const poll = async () => {
      if (loading) return;
      const token = getToken();
      if (!token) return;
      loading = true;
      try {
        const response = await fetch(`${API_URL}/orders/me`, { headers: { Authorization: `Bearer ${token}` } });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const message = (result as { message?: string | string[] }).message;
          throw new ApiError(Array.isArray(message) ? message.join(". ") : message ?? "Không thể cập nhật trạng thái đơn hàng.", response.status);
        }
        if (!active) return;
        lastError.current = "";
        const orders = result as CustomerOrder[];
        const previous = readStorageRecord(statusKey);
        const notified = readStorageRecord(notifiedKey) ?? {};
        let nextToast: ToastMessage | null = null;

        for (const order of orders) {
          const previousStatus = previous?.[String(order.id)];
          const status = order.status;
          if (
            (!previousStatus || previousStatus !== status) &&
            (status === "PREPARING" || status === "READY" || status === "COMPLETED")
          ) {
            const notificationId = `${order.id}:${status}`;
            if (!notified[notificationId]) {
              notified[notificationId] = "true";
              playCustomerOrderNotificationSound(status);
              nextToast = {
                id: `${notificationId}:${Date.now()}`,
                kind: "status",
                message: status === "PREPARING"
                  ? "Quán đã nhận đơn, vui lòng đợi trong giây lát."
                  : status === "READY"
                    ? `Đồ uống của bạn đã có, vui lòng lại quầy và đọc mã đơn để lấy nước. Mã đơn: ${order.orderCode}`
                    : "Bạn đã nhận đồ uống. Cảm ơn quý khách!",
              };
            }
          }
        }

        window.localStorage.setItem(statusKey, JSON.stringify(Object.fromEntries(orders.map((order) => [String(order.id), order.status]))));
        window.localStorage.setItem(notifiedKey, JSON.stringify(notified));
        if (nextToast) setToast(nextToast);

        const pending = readPendingOrder(customerId);
        if (!pending) return;
        const paidOrder = orders.find((order) => order.id === pending.id && order.status === "PAID");
        if (!paidOrder) return;

        clearPendingOrder(customerId);
        removePurchasedItems(pending.cartLines);
        router.replace(`/order-success?order=${encodeURIComponent(paidOrder.orderCode)}`);
      } catch (error) {
        if (!active) return;
        const message = error instanceof ApiError && error.status === 401
          ? "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại."
          : getErrorMessage(error, "Không thể cập nhật trạng thái đơn hàng.");
        if (lastError.current !== message) {
          lastError.current = message;
          setToast({ id: `error:${Date.now()}`, kind: "error", message });
        }
      } finally {
        loading = false;
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      if (!document.hidden) void poll();
    }, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [customerId, removePurchasedItems, router]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 8000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (customerId === null) return null;
  const toggleSound = () => {
    const enabled = !soundEnabled;
    setSoundEnabled(enabled);
    setCustomerNotificationSoundEnabled(enabled);
    if (enabled) void activateCustomerNotificationSound();
  };

  return (
    <aside className="fixed bottom-4 right-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col items-end gap-2" aria-live="polite">
      <button
        type="button"
        aria-pressed={soundEnabled}
        onClick={toggleSound}
        className="rounded-full border border-white/20 bg-[#202020] px-3 py-2 text-xs font-semibold text-white shadow-lg"
      >
        Âm thanh: {soundEnabled ? "Bật" : "Tắt"}
      </button>
      {toast && (
        <div role={toast.kind === "error" ? "alert" : "status"} className={`w-full rounded-2xl border p-4 text-sm shadow-2xl ${toast.kind === "error" ? "border-red-300 bg-red-50 text-red-900" : "border-[#ffd339]/70 bg-[#202020] text-white"}`}>
          <div className="flex items-start gap-3">
            <p className="flex-1">{toast.message}</p>
            <button type="button" aria-label="Đóng thông báo" onClick={() => setToast(null)} className="font-bold text-white/70 hover:text-white">×</button>
          </div>
        </div>
      )}
    </aside>
  );
}
