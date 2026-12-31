"use client";

import Link from "next/link";
import { useState } from "react";
import { Notice } from "@/components/notice";
import { ErrorState } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import {
  ORDER_STATUS,
  Order,
  OrderPayResult,
  OrderStatus,
  PAY_METHOD_GATEWAY,
  PAY_METHOD_WALLET,
  useMyOrders,
} from "@/lib/store";
import "./order-list.css";

export function OrderStatusBadge({ status }: { status: number }) {
  const meta = ORDER_STATUS[status] ?? { label: "نامشخص", tone: "neutral" as const };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

type PendingAction = "wallet" | "gateway" | "cancel" | null;

export function OrderList() {
  const { data: orders, error, isLoading, mutate } = useMyOrders();

  if (error) {
    return (
      <ErrorState
        error={error}
        onRetry={() => {
          void mutate();
        }}
        retryLabel="دوباره تلاش کنید"
      />
    );
  }
  if (isLoading) {
    return (
      <p className="muted" role="status">
        در حال دریافت سفارش‌ها…
      </p>
    );
  }
  if (!orders) return null;

  if (orders.length === 0) {
    return (
      <div className="empty-state stack-sm">
        <p className="muted">هنوز سفارشی ثبت نکرده‌اید.</p>
        <Link className="btn btn-primary" href="/marketplace">
          مشاهده بازار
        </Link>
      </div>
    );
  }

  return <OrderListBody orders={orders} refresh={() => mutate()} />;
}

function OrderListBody({ orders, refresh }: { orders: Order[]; refresh: () => Promise<unknown> }) {
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function pay(order: Order, method: number) {
    setPendingId(order.id);
    setPendingAction(method === PAY_METHOD_WALLET ? "wallet" : "gateway");
    setFeedback(null);
    try {
      const result = await apiMutate<OrderPayResult>(`orders/${order.id}/pay`, { method });
      if (result.status === "RedirectToGateway") {
        if (!result.redirectUrl) throw new Error("درگاه پرداخت آدرس بازگشتی ندارد. لطفاً دوباره تلاش کنید.");
        window.location.assign(result.redirectUrl);
        return;
      }
      await refresh();
      setFeedback({
        tone: "success",
        text: `پرداخت سفارش شماره ${formatCount(order.id)} با کیف پول انجام شد.`,
      });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setPendingId(null);
      setPendingAction(null);
    }
  }

  async function cancel(order: Order) {
    if (!window.confirm(`سفارش شماره ${formatCount(order.id)} لغو شود؟`)) return;
    setPendingId(order.id);
    setPendingAction("cancel");
    setFeedback(null);
    try {
      await apiMutate(`orders/${order.id}/cancel`);
      await refresh();
      setFeedback({ tone: "success", text: `سفارش شماره ${formatCount(order.id)} لغو شد.` });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setPendingId(null);
      setPendingAction(null);
    }
  }

  return (
    <div className="stack">
      <p className="muted small">{formatCount(orders.length)} سفارش</p>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <ul className="order-list">
        {orders.map((order) => {
          const isPending = order.status === OrderStatus.Pending;
          const isBusy = pendingId === order.id;
          return (
            <li key={order.id} className="order-item stack-sm">
              <div className="row between wrap">
                <strong>سفارش شماره {formatCount(order.id)}</strong>
                <OrderStatusBadge status={order.status} />
              </div>
              <span className="small muted">
                ثبت: {formatDateTime(parseApiDateTime(order.createdAt))}
                {order.paidAt
                  ? ` — پرداخت: ${formatDateTime(parseApiDateTime(order.paidAt))}`
                  : ""}
              </span>
              {order.deliveryAddress ? (
                <span className="small muted">نشانی تحویل: {order.deliveryAddress}</span>
              ) : null}
              <ul className="order-items">
                {order.items.map((item) => (
                  <li key={item.productId} className="row between">
                    <span>
                      {item.name} × {formatCount(item.quantity)}
                    </span>
                    <span className="small muted">
                      {formatPrice(item.unitPrice * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="row between wrap">
                <span className="price">{formatPrice(order.totalAmount)}</span>
                {isPending ? (
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => pay(order, PAY_METHOD_WALLET)}
                      disabled={isBusy}
                    >
                      {isBusy && pendingAction === "wallet" ? "در حال پرداخت…" : "پرداخت با کیف پول"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => pay(order, PAY_METHOD_GATEWAY)}
                      disabled={isBusy}
                    >
                      {isBusy && pendingAction === "gateway" ? "در حال انتقال…" : "پرداخت از درگاه"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => cancel(order)}
                      disabled={isBusy}
                    >
                      {isBusy && pendingAction === "cancel" ? "در حال لغو…" : "لغو"}
                    </button>
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
