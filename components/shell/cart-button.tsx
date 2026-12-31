"use client";

import Link from "next/link";
import { Icon } from "./icons";
import { useCartCount } from "@/lib/cart";
import { toPersianDigits } from "@/lib/jalali";

export function CartButton() {
  const count = useCartCount();
  const badgeText = count > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(count);
  const label = count > 0 ? `سبد خرید (${toPersianDigits(count)} مورد)` : "سبد خرید";

  return (
    <Link href="/orders" className="top-bar-icon-btn top-bar-cart" aria-label={label} title={label}>
      <Icon name="cart" size={20} />
      {count > 0 ? (
        <span className="top-bar-cart-badge" aria-hidden="true">
          {badgeText}
        </span>
      ) : null}
    </Link>
  );
}
