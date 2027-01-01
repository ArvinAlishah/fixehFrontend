"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import { useToast } from "@/components/toast/toast-provider";
import { IconUploader } from "@/components/admin/icon-uploader";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount } from "@/lib/format";
import type { AdminSportRow } from "@/lib/types";
import { PageHead, QueryState } from "./admin-ui";
import "./phase2-admin.css";

type SportFormState = {
  id: number | null;
  name: string;
  slug: string;
  iconUrl: string;
  displayOrder: string;
  isActive: boolean;
};

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function emptyForm(order: number): SportFormState {
  return { id: null, name: "", slug: "", iconUrl: "", displayOrder: String(order), isActive: true };
}

function rowToForm(row: AdminSportRow): SportFormState {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    iconUrl: row.iconUrl ?? "",
    displayOrder: String(row.displayOrder),
    isActive: row.isActive,
  };
}

function validate(form: SportFormState): string | null {
  const name = form.name.trim();
  const slug = form.slug.trim().toLowerCase();
  const order = Number(form.displayOrder);
  if (name.length < 2) return "نام ورزش را وارد کنید (حداقل ۲ حرف).";
  if (name.length > 100) return "نام ورزش حداکثر ۱۰۰ حرف باشد.";
  if (!SLUG_PATTERN.test(slug)) return "نامک فقط حروف انگلیسی کوچک، عدد و خط تیره باشد (مثل padel).";
  if (slug.length > 60) return "نامک حداکثر ۶۰ حرف باشد.";
  if (!Number.isInteger(order) || order < 0 || order > 1000) return "ترتیب نمایش باید عدد صحیح بین ۰ تا ۱۰۰۰ باشد.";
  if (form.iconUrl.trim().length > 500) return "نشانی آیکون حداکثر ۵۰۰ حرف باشد.";
  return null;
}

function toPayload(form: SportFormState) {
  return {
    name: form.name.trim(),
    slug: form.slug.trim().toLowerCase(),
    iconUrl: form.iconUrl.trim() || null,
    displayOrder: Number(form.displayOrder),
    isActive: form.isActive,
  };
}

export function SportsView({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const { data, error, isLoading, mutate } = useSWR<AdminSportRow[]>(
    proxyPath("admin/sports"),
    apiFetcher,
    { revalidateOnFocus: false },
  );
  const rows = useMemo(
    () => [...(data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id),
    [data],
  );
  const [editor, setEditor] = useState<SportFormState | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminSportRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    if (!editor && !archiveTarget) return;
    document.body.classList.add("fx-sheet-open");
    return () => document.body.classList.remove("fx-sheet-open");
  }, [editor, archiveTarget]);

  function openCreate() {
    setFormError(null);
    setEditor(emptyForm(rows.length ? Math.max(...rows.map((row) => row.displayOrder)) + 1 : 1));
  }

  function openEdit(row: AdminSportRow) {
    setFormError(null);
    setEditor(rowToForm(row));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const invalid = validate(editor);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editor.id === null) {
        await apiMutate("admin/sports", toPayload(editor), "POST");
        toast.success("ورزش جدید ثبت شد.");
      } else {
        await apiMutate(`admin/sports/${editor.id}`, toPayload(editor), "PUT");
        toast.success("تغییرات ورزش ذخیره شد.");
      }
      setEditor(null);
      await mutate();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(row: AdminSportRow) {
    setBusyId(row.id);
    try {
      await apiMutate(
        `admin/sports/${row.id}`,
        {
          name: row.name,
          slug: row.slug,
          iconUrl: row.iconUrl,
          displayOrder: row.displayOrder,
          isActive: !row.isActive,
        },
        "PUT",
      );
      toast.success(row.isActive ? "ورزش غیرفعال شد." : "ورزش فعال شد.");
      await mutate();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  async function move(row: AdminSportRow, direction: -1 | 1) {
    const index = rows.findIndex((item) => item.id === row.id);
    const target = rows[index + direction];
    if (!target) return;
    const nextOrder = [...rows];
    const [moved] = nextOrder.splice(index, 1);
    if (!moved) return;
    nextOrder.splice(index + direction, 0, moved);
    setBusyId(row.id);
    try {
      await apiMutate("admin/sports/reorder", { ids: nextOrder.map((item) => item.id) }, "PUT");
      await mutate();
    } catch (caught) {
      toast.error(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  async function archive() {
    if (!archiveTarget) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiMutate(`admin/sports/${archiveTarget.id}`, undefined, "DELETE");
      toast.success("ورزش بایگانی شد.");
      setArchiveTarget(null);
      await mutate();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  function renderRowActions(row: AdminSportRow) {
    if (!canManage) return <span className="muted small">فقط مشاهده</span>;
    return (
      <div className="adm-actions">
        <button type="button" className="btn btn-ghost" onClick={() => move(row, -1)} disabled={busyId === row.id || rows[0]?.id === row.id}>
          بالا
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => move(row, 1)} disabled={busyId === row.id || rows[rows.length - 1]?.id === row.id}>
          پایین
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => openEdit(row)} disabled={busyId === row.id}>
          ویرایش
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => void toggleActive(row)} disabled={busyId === row.id}>
          {row.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => { setFormError(null); setArchiveTarget(row); }}
          disabled={busyId === row.id}
        >
          بایگانی
        </button>
      </div>
    );
  }

  return (
    <>
      <PageHead
        title="مدیریت ورزش‌ها"
        subtitle="رشته‌های فعال به‌صورت خودکار در تب‌های صفحه‌ی اصلی و انتخابگر «بیشتر» نمایش داده می‌شوند"
        actions={
          canManage ? (
            <button type="button" className="btn btn-primary" onClick={openCreate}>
              افزودن ورزش
            </button>
          ) : null
        }
      />
      {!canManage ? (
        <div className="adm-note" role="status">
          فقط سوپرادمین می‌تواند ورزش‌ها را اضافه، ویرایش، جابه‌جا یا بایگانی کند. شما دسترسی مشاهده دارید.
        </div>
      ) : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {rows.length === 0 ? (
          <div className="empty-state">
            <p className="muted">هنوز ورزشی ثبت نشده است.</p>
          </div>
        ) : (
          <>
            <div className="adm-table-wrap adm-desktop">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ترتیب</th>
                    <th>نام</th>
                    <th>نامک</th>
                    <th>آیکون</th>
                    <th>زمین‌های فعال</th>
                    <th>وضعیت</th>
                    <th>اقدامات</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td className="adm-num">{formatCount(row.displayOrder)}</td>
                      <td><strong>{row.name}</strong></td>
                      <td dir="ltr" className="adm-ltr">{row.slug}</td>
                      <td dir="ltr" className="adm-ltr adm-ellipsis">{row.iconUrl || "—"}</td>
                      <td className="adm-num">{formatCount(row.courtsCount)}</td>
                      <td>
                        <span className={`badge ${row.isActive ? "badge-success" : "badge-danger"}`}>
                          {row.isActive ? "فعال" : "غیرفعال"}
                        </span>
                      </td>
                      <td>{renderRowActions(row)}</td>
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
                    <div><dt>نامک</dt><dd dir="ltr">{row.slug}</dd></div>
                    <div><dt>ترتیب</dt><dd className="adm-num">{formatCount(row.displayOrder)}</dd></div>
                    <div><dt>زمین‌های فعال</dt><dd className="adm-num">{formatCount(row.courtsCount)}</dd></div>
                    {row.iconUrl ? <div><dt>آیکون</dt><dd dir="ltr" className="adm-ellipsis">{row.iconUrl}</dd></div> : null}
                  </dl>
                  {renderRowActions(row)}
                </li>
              ))}
            </ul>
          </>
        )}
      </QueryState>

      {editor ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setEditor(null)}>
          <div
            className="adm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sport-editor-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="adm-modal-head">
              <h2 id="sport-editor-title" className="h4">{editor.id === null ? "افزودن ورزش" : "ویرایش ورزش"}</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)} disabled={saving}>
                بستن
              </button>
            </div>
            <form className="form-stack" onSubmit={save} noValidate>
              {formError ? <div className="adm-form-error" role="alert">{formError}</div> : null}
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="sport-name">نام ورزش</label>
                  <input
                    id="sport-name"
                    required
                    maxLength={100}
                    value={editor.name}
                    onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                    placeholder="پدل"
                  />
                </div>
                <div className="field">
                  <label htmlFor="sport-slug">نامک (slug)</label>
                  <input
                    id="sport-slug"
                    required
                    dir="ltr"
                    maxLength={60}
                    value={editor.slug}
                    onChange={(event) => setEditor({ ...editor, slug: event.target.value })}
                    placeholder="padel"
                  />
                </div>
                <div className="field">
                  <label htmlFor="sport-order">ترتیب نمایش</label>
                  <input
                    id="sport-order"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={1000}
                    value={editor.displayOrder}
                    onChange={(event) => setEditor({ ...editor, displayOrder: event.target.value })}
                  />
                </div>
                <IconUploader
                  id="sport-icon"
                  label="آیکون ورزش (اختیاری)"
                  hint="SVG، PNG یا WebP حداکثر ۵۱۲KB؛ در تم تاریک و روشن بررسی کنید"
                  value={editor.iconUrl || null}
                  onChange={(url) => setEditor({ ...editor, iconUrl: url ?? "" })}
                  disabled={saving}
                />
                <label className="adm-check form-span-full">
                  <input
                    type="checkbox"
                    checked={editor.isActive}
                    onChange={(event) => setEditor({ ...editor, isActive: event.target.checked })}
                  />
                  <span>فعال در صفحه‌ی اصلی</span>
                </label>
              </div>
              <div className="adm-modal-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? "در حال ذخیره…" : "ذخیره"}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditor(null)} disabled={saving}>
                  انصراف
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {archiveTarget ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setArchiveTarget(null)}>
          <div
            className="adm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sport-archive-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="adm-modal-head">
              <h2 id="sport-archive-title" className="h4">بایگانی «{archiveTarget.name}»</h2>
              <button type="button" className="btn btn-ghost" onClick={() => setArchiveTarget(null)} disabled={saving}>
                بستن
              </button>
            </div>
            <p className="muted">
              با بایگانی، این ورزش از صفحه‌ی اصلی حذف می‌شود ولی سوابق آن حفظ می‌شود. اگر زمین فعال دارد یا آخرین ورزش فعال است، بایگانی انجام نمی‌شود.
            </p>
            {archiveTarget.courtsCount > 0 ? (
              <div className="adm-form-error" role="alert">
                این ورزش {formatCount(archiveTarget.courtsCount)} زمین فعال دارد؛ ابتدا زمین‌ها را غیرفعال یا به ورزش دیگری منتقل کن.
              </div>
            ) : null}
            {formError ? <div className="adm-form-error" role="alert">{formError}</div> : null}
            <div className="adm-modal-actions">
              <button type="button" className="btn btn-danger" onClick={() => void archive()} disabled={saving}>
                {saving ? "در حال بایگانی…" : "تأیید بایگانی"}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setArchiveTarget(null)} disabled={saving}>
                انصراف
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
