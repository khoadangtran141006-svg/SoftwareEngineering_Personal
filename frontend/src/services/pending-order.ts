export const LEGACY_PENDING_ORDER_KEY = "bike-pending-vietqr-order";
const PENDING_ORDER_KEY_PREFIX = `${LEGACY_PENDING_ORDER_KEY}:`;

export type PendingOrder = {
  id: number;
  orderCode: string;
  userId: number;
  cartLines: Array<{ cartKey: string; quantity: number }>;
};

export function pendingOrderKey(userId: number) {
  return `${PENDING_ORDER_KEY_PREFIX}${userId}`;
}

export function readPendingOrder(userId: number): PendingOrder | null {
  const key = pendingOrderKey(userId);
  const saved = window.sessionStorage.getItem(key);
  if (!saved) return null;

  try {
    const pending = JSON.parse(saved) as PendingOrder;
    if (
      Number.isSafeInteger(pending.id) &&
      pending.id > 0 &&
      pending.userId === userId &&
      typeof pending.orderCode === "string" &&
      Array.isArray(pending.cartLines) &&
      pending.cartLines.every((line) => typeof line.cartKey === "string" && Number.isSafeInteger(line.quantity) && line.quantity > 0)
    ) {
      return pending;
    }
  } catch {
    window.sessionStorage.removeItem(key);
    return null;
  }

  window.sessionStorage.removeItem(key);
  return null;
}

export function savePendingOrder(pending: PendingOrder) {
  window.sessionStorage.setItem(pendingOrderKey(pending.userId), JSON.stringify(pending));
}

export function clearPendingOrder(userId: number) {
  window.sessionStorage.removeItem(pendingOrderKey(userId));
}
