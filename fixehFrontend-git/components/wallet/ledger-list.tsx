"use client";

import { useState } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { LEDGER_DIRECTION_CREDIT, LEDGER_TYPE_LABELS, formatToman, formatWalletDate } from "@/lib/wallet";
import { useLedger } from "@/lib/wallet-hooks";

export function LedgerList() {
  const [page, setPage] = useState(1);
  const { data, error, isLoading } = useLedger(page);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <section className="wallet-card" aria-labelledby="ledger-title">
      <h2 id="ledger-title">تاریخچه تراکنش‌ها</h2>

      {isLoading && <p className="wallet-muted">در حال بارگذاری...</p>}
      {error && <Notice tone="error">{errorMessage(error)}</Notice>}
      {data && data.items.length === 0 && <p className="wallet-muted">هنوز تراکنشی ثبت نشده است.</p>}

      {data && data.items.length > 0 && (
        <ul className="wallet-list">
          {data.items.map((item) => {
            const isCredit = item.direction === LEDGER_DIRECTION_CREDIT;
            return (
              <li key={item.id} className="wallet-row">
                <div>
                  <strong>{LEDGER_TYPE_LABELS[item.type] ?? "تراکنش"}</strong>
                  {item.description && <span className="wallet-muted">{item.description}</span>}
                  <time dateTime={item.createdAt} className="wallet-muted">
                    {formatWalletDate(item.createdAt)}
                  </time>
                </div>
                <div className="wallet-amount-col">
                  <span className={isCredit ? "amount-credit" : "amount-debit"} dir="ltr">
                    {isCredit ? "+" : "-"}
                    {formatToman(item.amount)}
                  </span>
                  <span className="wallet-muted">موجودی: {formatToman(item.balanceAfter)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {data && totalPages > 1 && (
        <nav className="wallet-pagination" aria-label="صفحه‌بندی تراکنش‌ها">
          <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page <= 1}>
            قبلی
          </button>
          <span>
            صفحه {page} از {totalPages}
          </span>
          <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= totalPages}>
            بعدی
          </button>
        </nav>
      )}
    </section>
  );
}
