"use client";

import Link from "next/link";
import { Component, useState, type ReactNode } from "react";
import useSWR from "swr";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { ApiError, errorMessage } from "@/lib/errors";
import { ACTIVITY_STATUS, MATCH_STATUS, activitiesKey, bookingsKey, matchesKey, sportsSchemaKey, sportLabel, fetchPage, fetchBookings, fetchList, type ProfileActivity, type ProfileMatch, type SportSchema, type Favorite, type PaymentReceipt, type PaymentStatus, type LedgerDetail } from "@/lib/profile-hub";
import { PlayerBookingCard } from "@/components/player/player-booking-card";
import { PlayerStatsCard } from "@/components/profile/player-stats-card";
import { useWallet, useLedger } from "@/lib/wallet-hooks";
import { formatToman } from "@/lib/wallet";
import { formatDateTime as formatDateTimeValue, formatCount, parseApiDateTime } from "@/lib/format";
const formatDateTime = (value: string | Date) => formatDateTimeValue(typeof value === "string" ? parseApiDateTime(value) : value);
import { BOOKING_STATUS } from "@/lib/labels";
import type { Order } from "@/lib/store";
import type { TournamentCard } from "@/lib/tournaments";

export class HubSectionBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <HubError error={new Error("این بخش موقتاً در دسترس نیست.")} retry={() => this.setState({ failed: false })} />;
    return this.props.children;
  }
}

export function HubSkeleton() {
  return <div className="hub-skeleton" role="status" aria-label="در حال دریافت اطلاعات"><span /><span /><span /></div>;
}

export function HubError({ error, retry }: { error: unknown; retry: () => void }) {
  return <div className="hub-message" role="alert"><p>{errorMessage(error)}</p><button className="btn btn-ghost" onClick={retry}>تلاش دوباره</button></div>;
}

export function HubEmpty({ children, href, action }: { children: ReactNode; href?: string; action?: string }) {
  return <div className="hub-message"><p>{children}</p>{href && <Link className="btn btn-ghost" href={href}>{action}</Link>}</div>;
}

export function BookingsTab() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [sportId, setSportId] = useState("");
  const { data, error, isLoading, mutate } = useSWR(bookingsKey(page, status, sportId), fetchBookings);
  return <section aria-label="رزروهای من">
    <div className="hub-section-head"><h2>رزروهای من</h2><SportFilter value={sportId} onChange={(value) => { setSportId(value); setPage(1); }} /><select aria-label="وضعیت رزرو" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">همه رزروها</option>{Object.entries(BOOKING_STATUS).map(([value, item]) => <option value={value} key={value}>{item.label}</option>)}</select></div>
    {isLoading ? <HubSkeleton /> : error ? <HubError error={error} retry={() => void mutate()} /> : !data?.items.length ? <HubEmpty href="/clubs" action="رزرو زمین">هنوز رزروی در این بخش ندارید.</HubEmpty> : <div className="hub-list">{data.items.map((booking) => <PlayerBookingCard key={booking.id} booking={booking} />)}</div>}
    {data && data.total > data.pageSize && <div className="hub-pagination"><button className="btn btn-ghost" disabled={page === 1 || isLoading} onClick={() => setPage(page - 1)}>قبلی</button><span>صفحه {formatCount(page)}</span><button className="btn btn-ghost" disabled={page * data.pageSize >= data.total || isLoading} onClick={() => setPage(page + 1)}>بعدی</button></div>}
  </section>;
}

export function SportFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const schema = useSWR(sportsSchemaKey, fetchList<SportSchema>);
  return <div><select aria-label="فیلتر ورزش" value={value} disabled={schema.isLoading} onChange={(event) => onChange(event.target.value)}><option value="">همه ورزش‌ها</option>{schema.data?.map((sport) => <option key={sport.id} value={sport.id}>{sportLabel(sport)}</option>)}</select>{schema.error && <HubError error={schema.error} retry={() => void schema.mutate()} />}</div>;
}

function PageControls({ page, total, pageSize, loading, onPage }: { page: number; total: number; pageSize: number; loading: boolean; onPage: (page: number) => void }) {
  if (total <= pageSize) return null;
  return <div className="hub-pagination"><button className="btn btn-ghost" disabled={page === 1 || loading} onClick={() => onPage(page - 1)}>قبلی</button><span>صفحه {formatCount(page)}</span><button className="btn btn-ghost" disabled={page * pageSize >= total || loading} onClick={() => onPage(page + 1)}>بعدی</button></div>;
}

export function MatchesTab({ statisticsUnavailable = false, retry }: { statisticsUnavailable?: boolean; retry?: () => void }) {
  const [page, setPage] = useState(1);
  const [sportId, setSportId] = useState("");
  const [status, setStatus] = useState("");
  const history = useSWR(matchesKey(page, sportId, status), fetchPage<ProfileMatch>);
  return <section><div className="hub-section-head"><h2>مسابقات و آمار</h2><SportFilter value={sportId} onChange={(value) => { setSportId(value); setPage(1); }} /><select aria-label="وضعیت مسابقه" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">همه وضعیت‌ها</option>{Object.entries(MATCH_STATUS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></div>
    {statisticsUnavailable && <HubError error={new ApiError(503, "آمار موقتاً در دسترس نیست.")} retry={retry ?? (() => {})} />}<PlayerStatsCard sportId={sportId} /><h3>تاریخچه مسابقات</h3>
    {history.isLoading ? <HubSkeleton /> : history.error ? <HubError error={history.error} retry={() => void history.mutate()} /> : !history.data?.items.length ? <HubEmpty>مسابقه‌ای در این بخش ندارید.</HubEmpty> : <div className="hub-list">{history.data.items.map((item) => <Link className="hub-row-card" href={`/matches/${item.id}`} key={item.id}><strong>{item.title || `مسابقه ${formatCount(item.id)}`}</strong><span>{MATCH_STATUS[item.status] || "وضعیت نامشخص"}</span>{item.startAt && <span>{formatDateTime(item.startAt)}</span>}</Link>)}</div>}
    {history.data && <PageControls page={page} total={history.data.total} pageSize={history.data.pageSize} loading={history.isLoading} onPage={setPage} />}
  </section>;
}

export function ActivitiesSection() {
  const [page, setPage] = useState(1);
  const state = useSWR(activitiesKey(page), fetchPage<ProfileActivity>);
  return <section><h2>تورنمنت‌های ثبت‌نام‌شده</h2>{state.isLoading ? <HubSkeleton /> : state.error ? <HubError error={state.error} retry={() => void state.mutate()} /> : !state.data?.items.length ? <HubEmpty>هنوز فعالیتی ثبت نشده است.</HubEmpty> : <div className="hub-list">{state.data.items.map((item) => <Link className="hub-row-card" key={item.id} href={`/tournaments/${item.tournamentId}`}><strong>{item.tournamentName}</strong><span>{item.teamName}</span><span>{ACTIVITY_STATUS[item.status] || "وضعیت نامشخص"}</span><span>{formatDateTime(item.createdAt)}</span></Link>)}</div>}{state.data && <PageControls page={page} total={state.data.total} pageSize={state.data.pageSize} loading={state.isLoading} onPage={setPage} />}</section>;
}

export function OrdersTab() {
  const orders = useSWR<Order[]>(proxyPath("orders/mine"), fetchList<Order>);
  return <section><h2>سفارش‌های من</h2>
    {orders.isLoading ? <HubSkeleton /> : orders.error ? <HubError error={orders.error} retry={() => void orders.mutate()} /> : !orders.data?.length ? <HubEmpty>هنوز سفارشی ثبت نکرده‌اید.</HubEmpty> : <div className="hub-list">{orders.data.map((order) => <article className="hub-row-card" key={order.id}><strong>سفارش {formatCount(order.id)}</strong><span>{formatToman(order.totalAmount)} تومان</span><span>{order.paidAt ? "پرداخت شده" : "پرداخت نشده"}</span><Link href="/orders">جزئیات سفارش</Link></article>)}</div>}
    <ActivitiesSection />
    <p className="hub-pending">رسید پرداخت پس از در دسترس بودن شناسه پرداخت از جزئیات تراکنش باز می‌شود.</p>
  </section>;
}

export function FavoritesView() {
  const [type, setType] = useState<"club" | "court">("club");
  const state = useSWR<Favorite[]>(proxyPath(`favorites?type=${type}`), fetchList<Favorite>);
  const [busy, setBusy] = useState<number | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  async function remove(item: Favorite) {
    if (busy !== null) return;
    const id = type === "club" ? item.clubId : item.courtId;
    if (!id) return;
    setBusy(item.id); setFailure(null);
    try { await apiMutate(`favorites/${type === "club" ? "clubs" : "courts"}/${id}`, undefined, "DELETE"); await state.mutate(); } catch (error) { setFailure(error); } finally { setBusy(null); }
  }
  return <section><div className="hub-section-head"><h2>ذخیره‌شده‌ها</h2><select aria-label="نوع علاقه‌مندی" value={type} onChange={(e) => setType(e.target.value as "club" | "court")}><option value="club">باشگاه‌ها</option><option value="court">زمین‌ها</option></select></div>
    {failure ? <p role="alert">{errorMessage(failure)}</p> : null}
    {state.isLoading ? <HubSkeleton /> : state.error ? <HubError error={state.error} retry={() => void state.mutate()} /> : !state.data?.length ? <HubEmpty>هنوز موردی ذخیره نکرده‌اید.</HubEmpty> : <div className="hub-list">{state.data.map((item) => <article className="hub-row-card" key={item.id}><Link href={type === "club" ? `/clubs/${item.clubId}` : `/courts/${item.courtId}`}>{item.courtName || item.clubName}</Link><button className="btn btn-ghost" disabled={busy !== null} onClick={() => void remove(item)}>حذف از ذخیره‌شده‌ها</button></article>)}</div>}
  </section>;
}

function PaymentView({ id }: { id: number }) {
  const status = useSWR<PaymentStatus>(proxyPath(`payments/${id}`), apiFetcher);
  const receipt = useSWR<PaymentReceipt>(proxyPath(`payments/${id}/receipt`), apiFetcher);
  return <section className="hub-receipt"><h3>رسید پرداخت</h3>{status.error ? <HubError error={status.error} retry={() => void status.mutate()} /> : status.isLoading ? <HubSkeleton /> : <p>وضعیت پرداخت: {status.data?.status || "—"}</p>}
    {receipt.error ? <HubError error={receipt.error} retry={() => void receipt.mutate()} /> : receipt.isLoading ? <HubSkeleton /> : receipt.data && <><dl><dt>شماره پرداخت</dt><dd dir="ltr">{receipt.data.paymentId}</dd><dt>کد پیگیری</dt><dd dir="ltr">{receipt.data.referenceCode || "—"}</dd><dt>مبلغ</dt><dd>{formatToman(receipt.data.amountToman)} تومان</dd><dt>درگاه</dt><dd dir="ltr">{receipt.data.gatewayKey || "—"}</dd><dt>زمان تأیید</dt><dd>{receipt.data.verifiedAt ? formatDateTime(parseApiDateTime(receipt.data.verifiedAt)) : "—"}</dd></dl><p>{receipt.data.summary}</p><button className="btn btn-ghost hub-no-print" onClick={() => window.print()}>چاپ رسید</button></>}
  </section>;
}

function LedgerView({ id }: { id: number }) {
  const state = useSWR<LedgerDetail>(proxyPath(`wallet/transactions/${id}`), apiFetcher);
  const [paymentId, setPaymentId] = useState("");
  const [showPayment, setShowPayment] = useState<number | null>(null);
  if (state.isLoading) return <HubSkeleton />;
  if (state.error) return <HubError error={state.error} retry={() => void state.mutate()} />;
  return <section className="hub-row-card"><h3>جزئیات تراکنش {formatCount(id)}</h3><p>{state.data?.description || "گردش کیف پول"}</p><p>{formatToman(state.data?.amount ?? 0)} تومان</p><p>مانده پس از تراکنش: {formatToman(state.data?.balanceAfter ?? 0)} تومان</p>
    <p className="muted">شناسه مرجع تراکنش الزاماً شناسه پرداخت نیست. برای مشاهده رسید، شناسه پرداخت تأییدشده را وارد کنید.</p>
    <form className="hub-section-head" onSubmit={(e) => { e.preventDefault(); const value = Number(paymentId); if (Number.isSafeInteger(value) && value > 0) setShowPayment(value); }}><label htmlFor="hub-payment-id">شناسه پرداخت</label><input id="hub-payment-id" dir="ltr" inputMode="numeric" type="number" min="1" step="1" required value={paymentId} onChange={(e) => setPaymentId(e.target.value)} /><button className="btn btn-ghost">مشاهده رسید</button></form>
    {showPayment && <PaymentView id={showPayment} />}
  </section>;
}

export function WalletView() {
  const wallet = useWallet();
  const [page, setPage] = useState(1);
  const ledger = useLedger(page);
  const [selected, setSelected] = useState<number | null>(null);
  return <section><h2>کیف پول و تراکنش‌ها</h2>{wallet.error ? <HubError error={wallet.error} retry={() => void wallet.mutate()} /> : wallet.isLoading ? <HubSkeleton /> : <div className="hub-balance"><span>موجودی قابل استفاده</span><strong>{formatToman(wallet.data?.balance ?? 0)} <small>تومان</small></strong><Link href="/wallet">افزایش موجودی</Link></div>}
    {selected ? <><button className="btn btn-ghost" onClick={() => setSelected(null)}>بازگشت به تراکنش‌ها</button><LedgerView id={selected} /></> : ledger.error ? <HubError error={ledger.error} retry={() => void ledger.mutate()} /> : ledger.isLoading ? <HubSkeleton /> : !ledger.data?.items.length ? <HubEmpty>هنوز تراکنشی ندارید.</HubEmpty> : <><div className="hub-list">{ledger.data.items.map((item) => <button className="hub-row-card" key={item.id} onClick={() => setSelected(item.id)}><strong>{item.description || "گردش کیف پول"}</strong><span>{formatToman(item.amount)} تومان</span><span>{formatDateTime(parseApiDateTime(item.createdAt))}</span></button>)}</div><div className="hub-pagination"><button className="btn btn-ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>قبلی</button><span>{formatCount(page)}</span><button className="btn btn-ghost" disabled={page * ledger.data.pageSize >= ledger.data.total} onClick={() => setPage(page + 1)}>بعدی</button></div></>}
  </section>;
}
