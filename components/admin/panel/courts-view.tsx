"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import { useToast } from "@/components/toast/toast-provider";
import { TomanInput } from "@/components/ui/toman-input";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice } from "@/lib/format";
import type { AdminClubRow, AdminCourtRow, Paged } from "@/lib/admin-panel";
import type { AdminSportRow } from "@/lib/types";
import { toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";

const PAGE_SIZE = 20;

type CourtFormState = {
  id: number | null;
  clubId: string;
  clubName: string;
  name: string;
  sportId: string;
  sportName: string;
  isIndoor: boolean;
  hourlyRate: string;
  minimumBookingPayment: string;
  description: string;
  features: string;
};

function parseFeatures(text: string): string[] {
  return Array.from(
    new Set(
      text
        .split(/[،,\n]/)
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  );
}

function validateCourt(form: CourtFormState): string | null {
  if (form.id === null && !(Number(form.clubId) > 0)) return "باشگاه را انتخاب کنید.";
  if (form.name.trim().length < 2) return "نام زمین را وارد کنید (حداقل ۲ حرف).";
  if (!(Number(form.sportId) > 0)) return "رشته ورزشی را انتخاب کنید.";
  const rate = Number(form.hourlyRate);
  const minimum = Number(form.minimumBookingPayment || "0");
  if (!(rate > 0)) return "قیمت ساعتی باید بیشتر از صفر باشد.";
  if (!(minimum >= 0)) return "حداقل پیش‌پرداخت نمی‌تواند منفی باشد.";
  if (minimum > rate) return "حداقل پیش‌پرداخت نمی‌تواند از قیمت ساعتی بیشتر باشد.";
  return null;
}

export function CourtsView() {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [clubFilter, setClubFilter] = useState("");
  const [sportFilter, setSportFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editor, setEditor] = useState<CourtFormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const listKey = proxyPath(
    `admin/courts${toQuery({
      q,
      clubId: clubFilter,
      sportId: sportFilter,
      isActive: statusFilter,
      page,
      pageSize: PAGE_SIZE,
    })}`,
  );
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminCourtRow>>(listKey, apiFetcher, {
    revalidateOnFocus: false,
  });
  const clubsQuery = useSWR<Paged<AdminClubRow>>(proxyPath("admin/clubs?pageSize=100"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const sportsQuery = useSWR<AdminSportRow[]>(proxyPath("admin/sports"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const clubs = useMemo(() => clubsQuery.data?.items ?? [], [clubsQuery.data]);
  const approvedClubs = useMemo(
    () => clubs.filter((club) => club.status === 3 && club.isActive),
    [clubs],
  );
  const sports = sportsQuery.data ?? [];
  const activeSports = useMemo(() => sports.filter((sport) => sport.isActive), [sports]);
  const rows = data?.items ?? [];

  useEffect(() => {
    if (!editor) return;
    document.body.classList.add("fx-sheet-open");
    return () => document.body.classList.remove("fx-sheet-open");
  }, [editor]);

  function openCreate() {
    setFormError(null);
    setEditor({
      id: null,
      clubId: "",
      clubName: "",
      name: "",
      sportId: activeSports[0] ? String(activeSports[0].id) : "1",
      sportName: activeSports[0]?.name ?? "پدل",
      isIndoor: false,
      hourlyRate: "",
      minimumBookingPayment: "0",
      description: "",
      features: "",
    });
  }

  function openEdit(row: AdminCourtRow) {
    setFormError(null);
    setEditor({
      id: row.id,
      clubId: String(row.clubId),
      clubName: row.clubName,
      name: row.name,
      sportId: String(row.sportId),
      sportName: row.sportName,
      isIndoor: row.isIndoor,
      hourlyRate: String(row.hourlyRate),
      minimumBookingPayment: String(row.minimumBookingPayment),
      description: row.description ?? "",
      features: row.features.join("، "),
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const invalid = validateCourt(editor);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setSaving(true);
    setFormError(null);
    const payload = {
      name: editor.name.trim(),
      description: editor.description.trim() || null,
      hourlyRate: Number(editor.hourlyRate),
      minimumBookingPayment: Number(editor.minimumBookingPayment || "0"),
      features: parseFeatures(editor.features),
      sportId: Number(editor.sportId),
      isIndoor: editor.isIndoor,
    };
    try {
      if (editor.id === null) {
        await apiMutate(`admin/clubs/${editor.clubId}/courts`, { ...payload, imageUrls: [] }, "POST");
        toast.success("زمین جدید ثبت شد.");
      } else {
        await apiMutate(`admin/courts/${editor.id}`, payload, "PUT");
        toast.success("تغییرات زمین ذخیره شد.");
      }
      setEditor(null);
      await mutate();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function setCourtActive(row: AdminCourtRow, active: boolean, reason: string) {
    await apiMutate(`admin/courts/${row.id}/${active ? "activate" : "deactivate"}`, { reason }, "POST");
    await mutate();
  }

  function renderActions(row: AdminCourtRow) {
    return (
      <div className="adm-actions">
        <button type="button" className="btn btn-ghost" onClick={() => openEdit(row)}>
          ویرایش
        </button>
        {row.isActive ? (
          <ReasonAction
            label="غیرفعال‌سازی"
            onConfirm={(reason) => setCourtActive(row, false, reason)}
          />
        ) : (
          <ReasonAction
            label="فعال‌سازی"
            tone="primary"
            onConfirm={(reason) => setCourtActive(row, true, reason)}
          />
        )}
      </div>
    );
  }

  const editorSportMissing =
    editor !== null &&
    !activeSports.some((sport) => String(sport.id) === editor.sportId);

  return (
    <>
      <PageHead
        title="مدیریت زمین‌ها"
        subtitle="افزودن، ویرایش، فعال‌سازی و غیرفعال‌سازی زمین‌های همه‌ی باشگاه‌ها"
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            افزودن زمین
          </button>
        }
      />

      <Toolbar>
        <div className="field">
          <label htmlFor="adm-court-q">جستجو</label>
          <input
            id="adm-court-q"
            value={q}
            onChange={(event) => { setQ(event.target.value); setPage(1); }}
            placeholder="نام زمین، باشگاه یا شهر"
          />
        </div>
        <div className="field">
          <label htmlFor="adm-court-club">باشگاه</label>
          <select
            id="adm-court-club"
            value={clubFilter}
            onChange={(event) => { setClubFilter(event.target.value); setPage(1); }}
          >
            <option value="">همه باشگاه‌ها</option>
            {clubs.map((club) => (
              <option key={club.id} value={club.id}>{club.name} — {club.cityName}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="adm-court-sport">رشته ورزشی</label>
          <select
            id="adm-court-sport"
            value={sportFilter}
            onChange={(event) => { setSportFilter(event.target.value); setPage(1); }}
          >
            <option value="">همه رشته‌ها</option>
            {sports.map((sport) => (
              <option key={sport.id} value={sport.id}>{sport.name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="adm-court-status">وضعیت</label>
          <select
            id="adm-court-status"
            value={statusFilter}
            onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
          >
            <option value="">همه</option>
            <option value="true">فعال</option>
            <option value="false">غیرفعال</option>
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {rows.length === 0 ? (
          <div className="empty-state">
            <p className="muted">زمینی با این فیلترها پیدا نشد.</p>
          </div>
        ) : (
          <>
            <div className="adm-table-wrap adm-desktop">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>زمین</th>
                    <th>باشگاه / شهر</th>
                    <th>رشته / نوع</th>
                    <th>نرخ ساعتی</th>
                    <th>وضعیت</th>
                    <th>رزرو آینده</th>
                    <th>اقدامات</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td><strong>{row.name}</strong></td>
                      <td>{row.clubName} <span className="muted small">— {row.cityName}</span></td>
                      <td>{row.sportName} <span className="muted small">· {row.isIndoor ? "سرپوشیده" : "روباز"}</span></td>
                      <td className="adm-num">{formatPrice(row.hourlyRate)}</td>
                      <td>
                        <span className={`badge ${row.isActive ? "badge-success" : "badge-danger"}`}>
                          {row.isActive ? "فعال" : "غیرفعال"}
                        </span>
                      </td>
                      <td className="adm-num">{formatCount(row.upcomingBookings)}</td>
                      <td>{renderActions(row)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="adm-card-list adm-mobile">
              {rows.map((row) => (
                <li key={row.id} className="adm-card">
                  <div className="adm-card-head">
                    <strong>{row.name}</strong>
                    <span className={`badge ${row.isActive ? "badge-success" : "badge-danger"}`}>
                      {row.isActive ? "فعال" : "غیرفعال"}
                    </span>
                  </div>
                  <dl className="adm-card-meta">
                    <div><dt>باشگاه</dt><dd>{row.clubName} — {row.cityName}</dd></div>
                    <div><dt>رشته / نوع</dt><dd>{row.sportName} · {row.isIndoor ? "سرپوشیده" : "روباز"}</dd></div>
                    <div><dt>نرخ ساعتی</dt><dd className="adm-num">{formatPrice(row.hourlyRate)}</dd></div>
                    <div><dt>رزرو آینده</dt><dd className="adm-num">{formatCount(row.upcomingBookings)}</dd></div>
                  </dl>
                  {renderActions(row)}
                </li>
              ))}
            </ul>
          </>
        )}
      </QueryState>

      {data && data.total > PAGE_SIZE ? (
        <Pager page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />
      ) : null}

      {editor ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setEditor(null)}>
          <div
            className="adm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="court-editor-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="adm-modal-head">
              <h2 id="court-editor-title" className="h4">{editor.id === null ? "افزودن زمین" : "ویرایش زمین"}</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)} disabled={saving}>
                بستن
              </button>
            </div>
            <form className="form-stack" onSubmit={save} noValidate>
              {formError ? <div className="adm-form-error" role="alert">{formError}</div> : null}
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="adm-editor-club">باشگاه</label>
                  {editor.id === null ? (
                    <select
                      id="adm-editor-club"
                      required
                      value={editor.clubId}
                      onChange={(event) => setEditor({ ...editor, clubId: event.target.value })}
                    >
                      <option value="">انتخاب باشگاه</option>
                      {approvedClubs.map((club) => (
                        <option key={club.id} value={club.id}>{club.name} — {club.cityName}</option>
                      ))}
                    </select>
                  ) : (
                    <input id="adm-editor-club" value={editor.clubName} disabled />
                  )}
                </div>
                <div className="field">
                  <label htmlFor="adm-editor-name">نام زمین</label>
                  <input
                    id="adm-editor-name"
                    required
                    maxLength={200}
                    value={editor.name}
                    onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-editor-sport">رشته ورزشی</label>
                  <select
                    id="adm-editor-sport"
                    required
                    value={editor.sportId}
                    onChange={(event) => setEditor({ ...editor, sportId: event.target.value })}
                  >
                    {editorSportMissing ? (
                      <option value={editor.sportId}>{editor.sportName || "رشته فعلی"}</option>
                    ) : null}
                    {activeSports.map((sport) => (
                      <option key={sport.id} value={sport.id}>{sport.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="adm-editor-type">نوع زمین</label>
                  <select
                    id="adm-editor-type"
                    value={editor.isIndoor ? "indoor" : "outdoor"}
                    onChange={(event) => setEditor({ ...editor, isIndoor: event.target.value === "indoor" })}
                  >
                    <option value="outdoor">روباز</option>
                    <option value="indoor">سرپوشیده</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="adm-editor-rate">قیمت هر ساعت</label>
                  <TomanInput
                    id="adm-editor-rate"
                    value={editor.hourlyRate}
                    onChange={(value) => setEditor({ ...editor, hourlyRate: value })}
                    min={1}
                  />
                </div>
                <div className="field">
                  <label htmlFor="adm-editor-min">حداقل پیش‌پرداخت</label>
                  <TomanInput
                    id="adm-editor-min"
                    value={editor.minimumBookingPayment}
                    onChange={(value) => setEditor({ ...editor, minimumBookingPayment: value })}
                    min={0}
                  />
                </div>
                <div className="field form-span-full">
                  <label htmlFor="adm-editor-description">توضیحات (اختیاری)</label>
                  <textarea
                    id="adm-editor-description"
                    rows={2}
                    value={editor.description}
                    onChange={(event) => setEditor({ ...editor, description: event.target.value })}
                  />
                </div>
                <div className="field form-span-full">
                  <label htmlFor="adm-editor-features">امکانات (اختیاری)</label>
                  <input
                    id="adm-editor-features"
                    value={editor.features}
                    placeholder="سقف دار، نورپردازی، چمن مصنوعی"
                    onChange={(event) => setEditor({ ...editor, features: event.target.value })}
                  />
                </div>
              </div>
              <div className="adm-modal-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "در حال ذخیره…" : "ذخیره زمین"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)} disabled={saving}>
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
