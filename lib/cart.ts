"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ApiError, readApiError } from "./errors";
import { apiFetcher, proxyPath } from "./fetcher";

const STORAGE_KEY = "fixeh-cart";
const WARNINGS_KEY = "fixeh-cart-merge-warnings";
const META_KEY = "fixeh-cart-meta";
const CHANGE_EVENT = "fixeh:cart-change";
const WARNINGS_EVENT = "fixeh:cart-warnings";
const MAX_LINE_QUANTITY = 20;

export type CartItemKind = "court" | "product";

export type CartItemBase = {
  key: string;
  kind: CartItemKind;
  title: string;
  clubId: number | null;
  clubName: string;
  quantity: number;
  unitPrice: number;
  imageUrl: string | null;
  stockQuantity?: number | null;
  available?: boolean;
  serverItemId?: number;
};

export type CourtCartItem = CartItemBase & {
  kind: "court";
  courtId: number;
  courtName: string;
  date: string;
  startTime: string;
  endTime: string;
  timeLabel?: string;
  cityName?: string;
};

export type ProductCartItem = CartItemBase & {
  kind: "product";
  productId: number;
  productName: string;
  description?: string | null;
};

export type CartItem = CourtCartItem | ProductCartItem;

export type CartState = {
  items: CartItem[];
  count: number;
  subtotal: number;
  hasPhysicalProducts: boolean;
  hasCourtSlots: boolean;
  clubIds: number[];
  mixedSellerConflict: boolean;
};

export type CartGroup = {
  key: string;
  clubId: number | null;
  clubName: string;
  items: CartItem[];
  subtotal: number;
  count: number;
  hasPhysicalProducts: boolean;
  isPlatform: boolean;
};

export type CartWarning = string;

type StoredV2 = { version: 2; items: CartItem[] };
type CartMeta = Pick<CartItemBase, "key" | "title" | "clubName" | "imageUrl"> & {
  courtName?: string;
  productName?: string;
  timeLabel?: string;
};

const EMPTY_ITEMS: CartItem[] = [];
const EMPTY_WARNINGS: CartWarning[] = [];
let cachedRaw: string | null | undefined;
let cachedItems: CartItem[] = EMPTY_ITEMS;
let cachedWarningsRaw: string | null | undefined;
let cachedWarnings: CartWarning[] = [];

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function int(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeTimeValue(value: unknown): string | null {
  if (typeof value === "number" && Number.isFinite(value)) return new Date(value).toISOString();
  const stringValue = text(value);
  if (!stringValue) return null;
  const parsed = Date.parse(stringValue);
  return Number.isFinite(parsed) ? stringValue : stringValue;
}

function courtKey(courtId: number, date: string, startTime: string): string {
  return `court:${courtId}:${date}:${startTime}`;
}

function productKey(productId: number, clubId: number | null): string {
  return `product:${productId}:${clubId ?? 0}`;
}

function normalizeItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const kind: CartItemKind | null =
    record.kind === "court" || record.kind === "product"
      ? record.kind
      : int(record.courtId) !== null
        ? "court"
        : int(record.productId) !== null
          ? "product"
          : null;
  if (!kind) return null;

  const quantity = Math.max(1, Math.min(MAX_LINE_QUANTITY, int(record.quantity ?? record.qty ?? record.count) ?? 1));
  const unitPrice = Math.max(0, int(record.unitPrice ?? record.price) ?? 0);
  const rawClubId = int(record.clubId);
  const clubId = rawClubId !== null && rawClubId > 0 ? rawClubId : null;
  const clubName = text(record.clubName) || "باشگاه";
  const imageUrl = text(record.imageUrl) || null;
  const available = typeof record.available === "boolean" ? record.available : undefined;

  if (kind === "court") {
    const courtId = int(record.courtId);
    const date = text(record.date);
    const startTime = normalizeTimeValue(record.startTime);
    const endTime = normalizeTimeValue(record.endTime) ?? startTime;
    if (courtId === null || !date || !startTime || !endTime) return null;
    const courtName = text(record.courtName) || text(record.title) || "زمین ورزشی";
    const key = text(record.key) || courtKey(courtId, date, startTime);
    return {
      key,
      kind: "court",
      title: text(record.title) || courtName,
      courtId,
      courtName,
      clubId,
      clubName,
      quantity: 1,
      unitPrice,
      imageUrl,
      date,
      startTime,
      endTime,
      timeLabel: text(record.timeLabel) || undefined,
      cityName: text(record.cityName) || undefined,
      available,
      serverItemId: int(record.serverItemId ?? record.id ?? record.itemId) ?? undefined,
    };
  }

  const productId = int(record.productId);
  if (productId === null) return null;
  const productName = text(record.productName) || text(record.name) || text(record.title) || "محصول فروشگاه";
  const key = text(record.key) || productKey(productId, clubId);
  return {
    key,
    kind: "product",
    title: text(record.title) || productName,
    productId,
    productName,
    clubId,
    clubName: clubId === null ? text(record.clubName) || "فیکسه" : clubName,
    quantity,
    unitPrice,
    imageUrl,
    stockQuantity: int(record.stockQuantity ?? record.stock) ?? undefined,
    description: text(record.description) || null,
    available,
    serverItemId: int(record.serverItemId ?? record.id ?? record.itemId) ?? undefined,
  };
}

function normalizeItems(list: unknown): CartItem[] {
  if (!Array.isArray(list)) return [];
  const byKey = new Map<string, CartItem>();
  for (const raw of list) {
    const item = normalizeItem(raw);
    if (!item) continue;
    const existing = byKey.get(item.key);
    if (existing && existing.kind === "product") {
      const stock = item.stockQuantity ?? MAX_LINE_QUANTITY;
      const quantity = Math.min(Math.max(stock, 1), existing.quantity + item.quantity);
      byKey.set(item.key, { ...existing, quantity, unitPrice: item.unitPrice, available: item.available });
    } else {
      byKey.set(item.key, item);
    }
  }
  return [...byKey.values()];
}

function migrateV1(raw: unknown): CartItem[] {
  if (!raw || typeof raw !== "object") return [];
  const record = raw as Record<string, unknown>;
  if (Array.isArray(raw)) return normalizeItems(raw);
  if (Array.isArray(record.items)) return normalizeItems(record.items);
  // A single legacy product line (for example `{ productId, quantity }`).
  if (int(record.productId) !== null || int(record.courtId) !== null) return normalizeItems([record]);
  return [];
}

function parseStored(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const record = parsed as Partial<StoredV2> & Record<string, unknown>;
      if (record.version === 2 && Array.isArray(record.items)) return normalizeItems(record.items);
      const migrated = migrateV1(parsed);
      persistItems(migrated);
      return migrated;
    }
    if (Array.isArray(parsed)) {
      const migrated = normalizeItems(parsed);
      persistItems(migrated);
      return migrated;
    }
    return [];
  } catch {
    return [];
  }
}

function readItems(): CartItem[] {
  if (!hasWindow()) return EMPTY_ITEMS;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY_ITEMS;
  }
  if (raw === cachedRaw) return cachedItems;
  cachedRaw = raw;
  cachedItems = parseStored(raw);
  return cachedItems;
}

function persistItems(items: CartItem[]) {
  if (!hasWindow()) return;
  try {
    if (items.length === 0) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      const payload: StoredV2 = { version: 2, items };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    }
    cachedRaw = window.localStorage.getItem(STORAGE_KEY);
    cachedItems = items.length ? items : EMPTY_ITEMS;
  } catch {
    // Storage can be unavailable in private mode; keep the in-memory snapshot usable.
    cachedItems = items.length ? items : EMPTY_ITEMS;
    cachedRaw = items.length ? JSON.stringify({ version: 2, items }) : null;
  }
}

function emitCartChange() {
  if (hasWindow()) window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  if (!hasWindow()) return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === STORAGE_KEY) {
      cachedRaw = undefined;
      onChange();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function readWarnings(): CartWarning[] {
  if (!hasWindow()) return [];
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(WARNINGS_KEY);
  } catch {
    return [];
  }
  if (raw === cachedWarningsRaw) return cachedWarnings;
  cachedWarningsRaw = raw;
  if (!raw) {
    cachedWarnings = [];
    return cachedWarnings;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    cachedWarnings = Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    cachedWarnings = [];
  }
  return cachedWarnings;
}

function emitWarningsChange() {
  if (hasWindow()) window.dispatchEvent(new Event(WARNINGS_EVENT));
}

function subscribeWarnings(onChange: () => void) {
  if (!hasWindow()) return () => {};
  window.addEventListener(WARNINGS_EVENT, onChange);
  return () => window.removeEventListener(WARNINGS_EVENT, onChange);
}

export function setCartWarnings(warnings: CartWarning[]) {
  if (!hasWindow()) return;
  cachedWarningsRaw = warnings.length ? JSON.stringify(warnings) : null;
  cachedWarnings = warnings;
  try {
    if (warnings.length) window.sessionStorage.setItem(WARNINGS_KEY, JSON.stringify(warnings));
    else window.sessionStorage.removeItem(WARNINGS_KEY);
  } catch {
    // ignore storage errors
  }
  emitWarningsChange();
}

export function clearCartWarnings() {
  setCartWarnings([]);
}

export function useCartWarnings(): CartWarning[] {
  return useSyncExternalStore(subscribeWarnings, readWarnings, () => EMPTY_WARNINGS);
}

function saveMeta(items: CartItem[]) {
  if (!hasWindow()) return;
  try {
    const current = readMeta();
    const next: Record<string, CartMeta> = { ...current };
    for (const item of items) {
      next[item.key] = {
        key: item.key,
        title: item.title,
        clubName: item.clubName,
        imageUrl: item.imageUrl,
        courtName: item.kind === "court" ? item.courtName : undefined,
        productName: item.kind === "product" ? item.productName : undefined,
        timeLabel: item.kind === "court" ? item.timeLabel : undefined,
      };
    }
    window.sessionStorage.setItem(META_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function readMeta(): Record<string, CartMeta> {
  if (!hasWindow()) return {};
  try {
    const raw = window.sessionStorage.getItem(META_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, CartMeta>) : {};
  } catch {
    return {};
  }
}

export function readCartItems(): CartItem[] {
  return readItems();
}

export function getCartItems(): CartItem[] {
  return readItems();
}

export function getCartState(items: CartItem[] = readItems()): CartState {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const hasPhysicalProducts = items.some((item) => item.kind === "product");
  const hasCourtSlots = items.some((item) => item.kind === "court");
  const clubIds = [...new Set(items.map((item) => item.clubId).filter((id): id is number => typeof id === "number" && id > 0))];
  return {
    items,
    count,
    subtotal,
    hasPhysicalProducts,
    hasCourtSlots,
    clubIds,
    mixedSellerConflict: clubIds.length > 1,
  };
}

export function useCart(): CartState {
  const items = useSyncExternalStore(subscribe, readItems, () => EMPTY_ITEMS);
  return useMemo(() => getCartState(items), [items]);
}

export function useCartCount(): number {
  const items = useSyncExternalStore(subscribe, readItems, () => EMPTY_ITEMS);
  return useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
}

export function notifyCartChanged() {
  emitCartChange();
}

export function useServerCartCount(enabled: boolean): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) {
      setCount(0);
      return;
    }
    let active = true;
    const load = () => {
      fetchServerCart()
        .then((cart) => {
          if (active) setCount(cart.items.reduce((sum, item) => sum + item.quantity, 0));
        })
        .catch(() => {});
    };
    void load();
    const onChange = () => void load();
    window.addEventListener(CHANGE_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      active = false;
      window.removeEventListener(CHANGE_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [enabled]);
  return count;
}

export function readCartCount(): number {
  return readItems().reduce((sum, item) => sum + item.quantity, 0);
}


export type CartItemInput =
  | (Omit<CourtCartItem, "key"> & { key?: string })
  | (Omit<ProductCartItem, "key"> & { key?: string });

export function addCartItem(input: CartItemInput): CartItem | null {
  const items = readItems();
  const existingIndex = input.kind === "court"
    ? items.findIndex((item) => item.kind === "court" && item.courtId === input.courtId && item.date === input.date && item.startTime === input.startTime)
    : items.findIndex((item) => item.kind === "product" && item.productId === input.productId && item.clubId === input.clubId);
  const existing = existingIndex >= 0 ? items[existingIndex] : null;
  let nextItem: CartItem;

  if (input.kind === "court") {
    const key = courtKey(input.courtId, input.date, input.startTime);
    nextItem = { ...input, key, quantity: 1 };
  } else {
    const key = productKey(input.productId, input.clubId);
    const stock = input.stockQuantity ?? MAX_LINE_QUANTITY;
    const cap = Math.max(1, Math.min(MAX_LINE_QUANTITY, stock));
    const quantity = existing ? Math.min(cap, existing.quantity + Math.max(1, input.quantity || 1)) : Math.min(cap, Math.max(1, input.quantity || 1));
    nextItem = { ...input, key, quantity };
  }

  const next = existingIndex >= 0
    ? items.map((item, index) => (index === existingIndex ? nextItem : item))
    : [...items, nextItem];
  persistItems(next);
  emitCartChange();
  return nextItem;
}

export function updateCartQuantity(key: string, quantity: number) {
  const items = readItems();
  const capped = Math.max(1, Math.min(MAX_LINE_QUANTITY, Math.round(quantity)));
  const next = items.map((item) => {
    if (item.key !== key) return item;
    if (item.kind === "court") return item;
    const stock = item.stockQuantity ?? MAX_LINE_QUANTITY;
    return { ...item, quantity: Math.min(capped, Math.max(1, Math.min(MAX_LINE_QUANTITY, stock))) };
  });
  persistItems(next);
  emitCartChange();
}

export function removeCartItem(key: string) {
  const next = readItems().filter((item) => item.key !== key);
  persistItems(next);
  emitCartChange();
}

export function removeCartItemByServerId(objectKey: string, serverItemId: number) {
  const next = readItems().filter((item) => !(item.key === objectKey || item.serverItemId === serverItemId));
  persistItems(next);
  emitCartChange();
}

export function clearCart() {
  persistItems([]);
  emitCartChange();
}

export function groupCartByClub(items: CartItem[]): CartGroup[] {
  const map = new Map<string, CartGroup>();
  for (const item of items) {
    const isPlatform = item.clubId === null;
    const key = isPlatform ? "platform" : `club:${item.clubId}`;
    const current = map.get(key);
    if (current) {
      current.items.push(item);
      current.subtotal += item.unitPrice * item.quantity;
      current.count += item.quantity;
      current.hasPhysicalProducts = current.hasPhysicalProducts || item.kind === "product";
    } else {
      map.set(key, {
        key,
        clubId: item.clubId,
        clubName: isPlatform ? "فروشگاه فیکسه" : item.clubName || "باشگاه",
        items: [item],
        subtotal: item.unitPrice * item.quantity,
        count: item.quantity,
        hasPhysicalProducts: item.kind === "product",
        isPlatform,
      });
    }
  }
  return [...map.values()];
}

export function cartMergeItems(items: CartItem[]) {
  return items.map((item) => (
    item.kind === "court"
      ? {
          courtId: item.courtId,
          productId: null,
          clubId: item.clubId,
          quantity: 1,
          date: item.date,
          startTime: item.startTime,
          endTime: item.endTime,
          unitPrice: item.unitPrice,
        }
      : {
          courtId: null,
          productId: item.productId,
          clubId: item.clubId,
          quantity: item.quantity,
          date: null,
          startTime: null,
          endTime: null,
          unitPrice: item.unitPrice,
        }
  ));
}

function normalizeWarning(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return text(record.message) || text(record.reason) || text(record.title) || null;
  }
  return null;
}

export function normalizeCartWarnings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeWarning).filter((item): item is string => Boolean(item));
}

export async function mergeGuestCart(): Promise<{ merged: boolean; warnings: string[] }> {
  const items = readItems();
  if (items.length === 0) return { merged: true, warnings: [] };
  const response = await fetch(proxyPath("cart/merge"), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ items: cartMergeItems(items) }),
  });
  if (!response.ok) throw await readApiError(response);
  const data = (await response.json().catch(() => null)) as { items?: unknown; warnings?: unknown } | null;
  const warnings = normalizeCartWarnings(data?.warnings);
  saveMeta(items);
  if (warnings.length) setCartWarnings(warnings);
  else clearCartWarnings();
  clearCart();
  return { merged: true, warnings };
}

export function normalizeServerCartItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const meta = readMeta();
  const quantity = Math.max(1, Math.min(MAX_LINE_QUANTITY, int(record.quantity) ?? 1));
  const unitPrice = Math.max(0, int(record.unitPrice ?? record.price) ?? 0);
  const rawClubId = int(record.clubId);
  const clubId = rawClubId !== null && rawClubId > 0 ? rawClubId : null;
  const serverItemId = int(record.id ?? record.itemId) ?? undefined;
  const productId = int(record.productId);
  const courtId = int(record.courtId);

  if (productId !== null) {
    const key = text(record.key) || productKey(productId, clubId);
    const known = meta[key];
    return {
      key,
      kind: "product",
      productId,
      productName: text(record.productName) || text(record.name) || known?.productName || known?.title || "محصول فروشگاه",
      title: text(record.productName) || text(record.name) || known?.title || "محصول فروشگاه",
      description: text(record.description) || null,
      clubId,
      clubName: text(record.clubName) || (clubId === null ? "فیکسه" : known?.clubName || "باشگاه"),
      quantity,
      unitPrice,
      imageUrl: text(record.imageUrl) || known?.imageUrl || null,
      stockQuantity: int(record.stockQuantity ?? record.stock) ?? undefined,
      available: typeof record.available === "boolean" ? record.available : undefined,
      serverItemId,
    };
  }

  if (courtId !== null) {
    const date = text(record.date);
    const startTime = normalizeTimeValue(record.startTime);
    const endTime = normalizeTimeValue(record.endTime) ?? startTime;
    if (!date || !startTime || !endTime) return null;
    const key = courtKey(courtId, date, startTime);
    const known = meta[key];
    const courtName = text(record.courtName) || known?.courtName || known?.title || "زمین ورزشی";
    return {
      key,
      kind: "court",
      courtId,
      courtName,
      title: courtName,
      clubId,
      clubName: text(record.clubName) || (clubId === null ? "باشگاه" : known?.clubName || "باشگاه"),
      quantity: 1,
      unitPrice,
      imageUrl: text(record.imageUrl) || known?.imageUrl || null,
      date,
      startTime,
      endTime,
      timeLabel: text(record.timeLabel) || known?.timeLabel || undefined,
      available: typeof record.available === "boolean" ? record.available : undefined,
      serverItemId,
    };
  }

  return null;
}

export type ServerCart = {
  id?: number;
  subtotal: number;
  items: CartItem[];
  warnings: string[];
};

export type CartPreviewItemKind = "Slot" | "Product";

export type CartPreviewItem = {
  id: number;
  kind: CartPreviewItemKind;
  title: string;
  thumbnailUrl: string | null;
  clubName: string | null;
  startTime: string | null;
  endTime: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
};

export type CartPreview = {
  itemCount: number;
  subtotalAmount: number;
  items: CartPreviewItem[];
};

export const cartPreviewKey = proxyPath("cart/preview");

function parseCartPreview(value: unknown): CartPreview {
  const invalid = () => new ApiError(502, "پاسخ پیش‌نمایش سبد خرید معتبر نیست.");
  if (!value || typeof value !== "object") throw invalid();
  const record = value as Record<string, unknown>;
  if (typeof record.itemCount !== "number" || !Number.isFinite(record.itemCount) || typeof record.subtotalAmount !== "number" || !Number.isFinite(record.subtotalAmount) || !Array.isArray(record.items)) {
    throw invalid();
  }
  const nullableString = (value: unknown) => (typeof value === "string" ? value : null);
  const items: CartPreviewItem[] = record.items.map((raw) => {
    if (!raw || typeof raw !== "object") throw invalid();
    const item = raw as Record<string, unknown>;
    const kind = item.kind === "Slot" || item.kind === "Product" ? item.kind : null;
    if (kind === null || typeof item.id !== "number" || !Number.isFinite(item.id) || typeof item.title !== "string") {
      throw invalid();
    }
    const numberField = (key: "quantity" | "unitPrice" | "totalPrice") => {
      const rawValue = item[key];
      if (typeof rawValue !== "number" || !Number.isFinite(rawValue)) throw invalid();
      return rawValue;
    };
    return {
      id: item.id,
      kind,
      title: item.title,
      thumbnailUrl: nullableString(item.thumbnailUrl),
      clubName: nullableString(item.clubName),
      startTime: nullableString(item.startTime),
      endTime: nullableString(item.endTime),
      quantity: numberField("quantity"),
      unitPrice: numberField("unitPrice"),
      totalPrice: numberField("totalPrice"),
    };
  });
  return { itemCount: record.itemCount, subtotalAmount: record.subtotalAmount, items };
}

export async function fetchCartPreview(key: string): Promise<CartPreview> {
  return parseCartPreview(await apiFetcher<unknown>(key));
}

export async function fetchServerCart(): Promise<ServerCart> {
  const response = await fetch(proxyPath("cart"), { headers: { Accept: "application/json" }, cache: "no-store" });
  if (!response.ok) throw await readApiError(response);
  const data = (await response.json().catch(() => ({}))) as { id?: number; subtotal?: number; items?: unknown; warnings?: unknown };
  const items = Array.isArray(data.items)
    ? data.items.map(normalizeServerCartItem).filter((item): item is CartItem => item !== null)
    : [];
  const subtotal = typeof data.subtotal === "number" ? data.subtotal : items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  return {
    id: int(data.id) ?? undefined,
    subtotal,
    items,
    warnings: normalizeCartWarnings(data.warnings),
  };
}

export async function removeServerCartItem(item: CartItem): Promise<void> {
  if (!item.serverItemId) {
    removeCartItem(item.key);
    return;
  }
  const response = await fetch(proxyPath(`cart/items/${item.serverItemId}`), { method: "DELETE", headers: { Accept: "application/json" } });
  if (!response.ok) throw await readApiError(response);
  emitCartChange();
}

export async function fetchCartItemId(input: { courtId: number; date: string; startTime: string }): Promise<number | null> {
  const cart = await fetchServerCart();
  const item = cart.items.find((entry) => entry.kind === "court" && entry.courtId === input.courtId && entry.date === input.date && entry.startTime === input.startTime);
  return item?.serverItemId ?? null;
}
