import { useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "./fetcher";
import type { StatusTone } from "./labels";

// ---------- محصولات فروشگاه باشگاه ----------

export type Product = {
  id: number;
  clubId: number | null;
  name: string;
  description: string | null;
  imageUrl: string | null;
  /** مقدار عددی enum سرور: ProductCategory */
  category: number;
  price: number;
  stockQuantity: number;
};

export type ProductPage = {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
};

export const ProductCategory = {
  Racket: 1,
  Ball: 2,
  Apparel: 3,
  Accessory: 4,
  Other: 5,
} as const;

export const PRODUCT_CATEGORY_LABELS: Record<number, string> = {
  [ProductCategory.Racket]: "راکت",
  [ProductCategory.Ball]: "توپ",
  [ProductCategory.Apparel]: "پوشاک",
  [ProductCategory.Accessory]: "لوازم جانبی",
  [ProductCategory.Other]: "سایر",
};

export const PRODUCT_CATEGORY_OPTIONS = [
  { value: ProductCategory.Racket, label: PRODUCT_CATEGORY_LABELS[ProductCategory.Racket] },
  { value: ProductCategory.Ball, label: PRODUCT_CATEGORY_LABELS[ProductCategory.Ball] },
  { value: ProductCategory.Apparel, label: PRODUCT_CATEGORY_LABELS[ProductCategory.Apparel] },
  { value: ProductCategory.Accessory, label: PRODUCT_CATEGORY_LABELS[ProductCategory.Accessory] },
  { value: ProductCategory.Other, label: PRODUCT_CATEGORY_LABELS[ProductCategory.Other] },
] as const;

// محدودیت‌های OrderLineDto سرور: تعداد هر خط بین ۱ تا ۲۰
export const MIN_LINE_QUANTITY = 1;
export const MAX_LINE_QUANTITY = 20;
export const MAX_ORDER_LINES = 20;
export const DELIVERY_ADDRESS_MAX_LENGTH = 500;

export const PRODUCT_PRICE_LIMITS = { min: 1, max: 1_000_000_000 };
export const PRODUCT_STOCK_LIMITS = { min: 0, max: 100_000 };

// ---------- سفارش‌ها ----------

export type OrderItem = {
  productId: number;
  name: string;
  quantity: number;
  unitPrice: number;
};

export type Order = {
  id: number;
  /** مقدار عددی enum سرور: OrderStatus */
  status: number;
  totalAmount: number;
  deliveryAddress: string | null;
  createdAt: string;
  paidAt: string | null;
  items: OrderItem[];
};

export const OrderStatus = {
  Pending: 1,
  Paid: 2,
  Delivered: 3,
  Cancelled: 4,
  Refunded: 5,
} as const;

export const ORDER_STATUS: Record<number, { label: string; tone: StatusTone }> = {
  [OrderStatus.Pending]: { label: "در انتظار پرداخت", tone: "warning" },
  [OrderStatus.Paid]: { label: "پرداخت‌شده", tone: "success" },
  [OrderStatus.Delivered]: { label: "تحویل‌شده", tone: "info" },
  [OrderStatus.Cancelled]: { label: "لغو شده", tone: "danger" },
  [OrderStatus.Refunded]: { label: "بازپرداخت‌شده", tone: "neutral" },
};

/** نتیجه‌ی POST orders/{id}/pay */
export type OrderPayResult = {
  status: "Paid" | "RedirectToGateway";
  redirectUrl: string | null;
};

/** روش پرداخت سفارش (enum سرور PaymentMethod): 1=کیف پول 2=درگاه */
export const PAY_METHOD_WALLET = 1;
export const PAY_METHOD_GATEWAY = 2;

// ---------- خدمات جانبی باشگاه (Extras) ----------

export type Extra = {
  id: number;
  name: string;
  description: string | null;
  /** مقدار عددی enum سرور: ExtraPricingType */
  pricingType: number;
  price: number;
  isActive: boolean;
};

export const ExtraPricingType = {
  Fixed: 1,
  PerPerson: 2,
} as const;

export const EXTRA_PRICING_LABELS: Record<number, string> = {
  [ExtraPricingType.Fixed]: "قیمت ثابت",
  [ExtraPricingType.PerPerson]: "هر نفر",
};

export const EXTRA_PRICING_OPTIONS = [
  { value: ExtraPricingType.Fixed, label: EXTRA_PRICING_LABELS[ExtraPricingType.Fixed] },
  { value: ExtraPricingType.PerPerson, label: EXTRA_PRICING_LABELS[ExtraPricingType.PerPerson] },
] as const;

export const EXTRA_PRICE_LIMITS = { min: 0, max: 100_000_000 };

// ---------- کلیدها و هوک‌های SWR ----------

export const storeKeys = {
  products: (clubId: number, pageSize: number) =>
    proxyPath(`products?clubId=${clubId}&pageSize=${pageSize}`),
  myOrders: proxyPath("orders/mine"),
  clubExtras: (clubId: number) => proxyPath(`clubs/${clubId}/extras?all=true`),
};

/** محصولات یک باشگاه برای ویترین عمومی (با بارگذاری مرحله‌ای) */
export function useClubProducts(clubId: number, initialPageSize = 12) {
  const [pageSize, setPageSize] = useState(initialPageSize);
  const { data, error, isLoading } = useSWR<ProductPage>(storeKeys.products(clubId, pageSize), apiFetcher);
  return {
    data,
    error,
    isLoading,
    pageSize,
    showMore: () => setPageSize((size) => size + initialPageSize),
    hasMore: (data?.total ?? 0) > (data?.items.length ?? 0),
  };
}

/** سفارش‌های من (خریدار) */
export function useMyOrders() {
  return useSWR<Order[]>(storeKeys.myOrders, apiFetcher);
}
