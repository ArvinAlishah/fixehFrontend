"use client";

import { ActionList } from "@/components/action-list";

type Order = { id: number; status: number; totalAmount: number; deliveryAddress: string | null };
const PAID = 2;
const STATUS: Record<number, string> = { 1: "در انتظار پرداخت", 2: "پرداخت‌شده", 3: "تحویل‌شده", 4: "لغوشده", 5: "بازپرداخت‌شده" };
const ACTIONS = (id: number) => [{ label: "تحویل شد", path: `orders/${id}/deliver` }, { label: "بازپرداخت", path: `orders/${id}/refund` }];

export default function OrdersPage() {
  return <ActionList<Order> title="سفارش‌های فروشگاه" url="seller/orders" toRow={(o) => ({
    id: o.id, text: `سفارش ${o.id} — ${o.totalAmount.toLocaleString("fa-IR")} تومان — ${STATUS[o.status] ?? o.status} — ${o.deliveryAddress ?? ""}`,
    actions: o.status === PAID ? ACTIONS(o.id) : [],
  })} />;
}
