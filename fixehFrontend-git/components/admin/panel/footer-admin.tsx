"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { IconUploader } from "@/components/admin/icon-uploader";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import type { FooterData, FooterRecord } from "@/lib/footer";
import { PageHead, QueryState } from "./admin-ui";
import "./phase2-admin.css";

type TabKey = "pillars" | "columns" | "settings" | "socials" | "seo";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "pillars", label: "ستون‌های معرفی" },
  { key: "columns", label: "ستون‌های پیوند" },
  { key: "settings", label: "تماس و کپی‌رایت" },
  { key: "socials", label: "شبکه‌های اجتماعی" },
  { key: "seo", label: "پیوندهای سئو" },
];

const SETTINGS_LABELS: Record<string, string> = {
  contactPhone: "تلفن پشتیبانی",
  phone: "تلفن پشتیبانی",
  phoneNumber: "تلفن پشتیبانی",
  supportPhone: "تلفن پشتیبانی",
  contactEmail: "ایمیل پشتیبانی",
  email: "ایمیل پشتیبانی",
  supportEmail: "ایمیل پشتیبانی",
  contactAddress: "نشانی",
  address: "نشانی",
  supportAddress: "نشانی",
  copyright: "متن کپی‌رایت",
  copyrightText: "متن کپی‌رایت",
  copyRight: "متن کپی‌رایت",
  description: "توضیح کوتاه برند",
  footerDescription: "توضیح کوتاه برند",
  tagline: "شعار برند",
  workingHours: "ساعات پاسخ‌گویی",
  supportHours: "ساعات پاسخ‌گویی",
};

type PillarForm = {
  id: number | null;
  title: string;
  description: string;
  iconUrl: string;
  displayOrder: string;
  isActive: boolean;
};

type ColumnForm = {
  id: number | null;
  title: string;
  displayOrder: string;
  isActive: boolean;
};

type LinkForm = {
  id: number | null;
  columnId: number | null;
  title: string;
  url: string;
  displayOrder: string;
  isActive: boolean;
  openInNewTab: boolean;
};

type SocialForm = {
  id: number | null;
  label: string;
  platform: string;
  url: string;
  iconUrl: string;
  displayOrder: string;
  isActive: boolean;
};

type SeoForm = {
  id: number | null;
  title: string;
  url: string;
  displayOrder: string;
  isActive: boolean;
};

function rowId(row: FooterRecord): number | null {
  return typeof row.id === "number" ? row.id : Number.isFinite(Number(row.id)) ? Number(row.id) : null;
}

function rowText(row: FooterRecord, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (typeof value === "string") return value;
  }
  return "";
}

function rowOrder(row: FooterRecord): number {
  return typeof row.displayOrder === "number" ? row.displayOrder : Number(row.displayOrder) || 0;
}

function rowActive(row: FooterRecord): boolean {
  return row.isActive !== false && row.enabled !== false;
}

function sortRows(rows: FooterRecord[] | null | undefined): FooterRecord[] {
  return [...(rows ?? [])].sort((a, b) => rowOrder(a) - rowOrder(b) || (rowId(a) ?? 0) - (rowId(b) ?? 0));
}

function modalOpenClass(open: boolean) {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add("fx-sheet-open");
    return () => document.body.classList.remove("fx-sheet-open");
  }, [open]);
}

function EditorModal({
  title,
  children,
  onClose,
  saving,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  saving: boolean;
}) {
  return (
    <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && onClose()}>
      <div className="adm-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="adm-modal-head">
          <h2 className="h4">{title}</h2>
          <button type="button" className="p2-btn p2-btn-ghost" onClick={onClose} disabled={saving}>
            بستن
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function FooterAdmin({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const { data, error, isLoading, mutate } = useSWR<FooterData>(proxyPath("admin/footer"), apiFetcher, {
    revalidateOnFocus: false,
  });
  const [tab, setTab] = useState<TabKey>("pillars");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [pillarForm, setPillarForm] = useState<PillarForm | null>(null);
  const [columnForm, setColumnForm] = useState<ColumnForm | null>(null);
  const [linkForm, setLinkForm] = useState<LinkForm | null>(null);
  const [socialForm, setSocialForm] = useState<SocialForm | null>(null);
  const [seoForm, setSeoForm] = useState<SeoForm | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<Record<string, string | boolean>>({});
  const [settingsDirty, setSettingsDirty] = useState(false);

  const pillars = useMemo(() => sortRows(data?.pillars), [data]);
  const columns = useMemo(() => sortRows(data?.columns), [data]);
  const socials = useMemo(() => sortRows(data?.socialLinks), [data]);
  const seoLinks = useMemo(() => sortRows(data?.seoLinks), [data]);
  const settings = data?.settings ?? {};

  const anyModalOpen = Boolean(pillarForm || columnForm || linkForm || socialForm || seoForm);
  modalOpenClass(anyModalOpen);

  useEffect(() => {
    if (tab !== "settings" || settingsDirty) return;
    const next: Record<string, string | boolean> = {};
    for (const [key, value] of Object.entries(settings)) {
      if (key === "id" || key === "createdAt" || key === "updatedAt") continue;
      if (typeof value === "string" || typeof value === "number") next[key] = String(value);
      else if (typeof value === "boolean") next[key] = value;
    }
    const aliases: Array<[string, string]> = [
      ["contactPhone", "phone"],
      ["contactEmail", "email"],
      ["contactAddress", "address"],
      ["copyright", "copyrightText"],
    ];
    for (const [canonical, fallback] of aliases) {
      const existing = Object.keys(next).find((key) => key.toLowerCase() === canonical.toLowerCase() || key.toLowerCase() === fallback.toLowerCase());
      if (!existing) next[canonical] = "";
    }
    setSettingsDraft(next);
  }, [settings, tab, settingsDirty]);

  function openTab(next: TabKey) {
    setFormError(null);
    setSettingsDirty(false);
    setTab(next);
  }

  function nextOrder(rows: FooterRecord[]): string {
    return String(rows.reduce((max, row) => Math.max(max, rowOrder(row)), 0) + 1);
  }

  async function runAction(action: () => Promise<void>, success: string) {
    if (!canManage) return;
    setSaving(true);
    setFormError(null);
    try {
      await action();
      toast.success(success);
      await mutate();
    } catch (caught) {
      setFormError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function saveSettings(event: FormEvent) {
    event.preventDefault();
    const payload: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(settings)) {
      if (key === "id" || key === "createdAt" || key === "updatedAt") continue;
      payload[key] = value;
    }
    for (const [key, value] of Object.entries(settingsDraft)) {
      payload[key] = typeof value === "boolean" ? value : value.trim();
    }
    await runAction(async () => {
      await apiMutate("admin/footer/settings", payload, "PUT");
      setSettingsDirty(false);
    }, "تنظیمات پابرگ ذخیره شد.");
  }

  async function savePillar(event: FormEvent) {
    event.preventDefault();
    if (!pillarForm) return;
    const title = pillarForm.title.trim();
    if (title.length < 2) return setFormError("عنوان ستون را وارد کنید.");
    const payload = {
      title,
      description: pillarForm.description.trim() || null,
      iconUrl: pillarForm.iconUrl.trim() || null,
      displayOrder: Number(pillarForm.displayOrder) || 0,
      isActive: pillarForm.isActive,
    };
    const form = pillarForm;
    await runAction(async () => {
      if (form.id === null) await apiMutate("admin/footer/pillars", payload, "POST");
      else await apiMutate(`admin/footer/pillars/${form.id}`, payload, "PUT");
      setPillarForm(null);
    }, form.id === null ? "ستون معرفی اضافه شد." : "ستون معرفی ویرایش شد.");
  }

  async function saveColumn(event: FormEvent) {
    event.preventDefault();
    if (!columnForm) return;
    const title = columnForm.title.trim();
    if (title.length < 2) return setFormError("عنوان ستون پیوند را وارد کنید.");
    const payload = {
      title,
      displayOrder: Number(columnForm.displayOrder) || 0,
      isActive: columnForm.isActive,
    };
    const form = columnForm;
    await runAction(async () => {
      if (form.id === null) await apiMutate("admin/footer/columns", payload, "POST");
      else await apiMutate(`admin/footer/columns/${form.id}`, payload, "PUT");
      setColumnForm(null);
    }, form.id === null ? "ستون پیوند اضافه شد." : "ستون پیوند ویرایش شد.");
  }

  async function saveLink(event: FormEvent) {
    event.preventDefault();
    if (!linkForm) return;
    const title = linkForm.title.trim();
    const url = linkForm.url.trim();
    if (title.length < 2) return setFormError("عنوان پیوند را وارد کنید.");
    if (!url) return setFormError("نشانی پیوند را وارد کنید.");
    const payload = {
      title,
      url,
      columnId: linkForm.columnId,
      displayOrder: Number(linkForm.displayOrder) || 0,
      isActive: linkForm.isActive,
      openInNewTab: linkForm.openInNewTab,
    };
    const form = linkForm;
    await runAction(async () => {
      if (form.id === null) {
        if (form.columnId === null) throw new Error("ستون پیوند مشخص نیست.");
        await apiMutate(`admin/footer/columns/${form.columnId}/links`, payload, "POST");
      } else {
        await apiMutate(`admin/footer/links/${form.id}`, payload, "PUT");
      }
      setLinkForm(null);
    }, form.id === null ? "پیوند اضافه شد." : "پیوند ویرایش شد.");
  }

  async function saveSocial(event: FormEvent) {
    event.preventDefault();
    if (!socialForm) return;
    const label = socialForm.label.trim() || socialForm.platform.trim();
    const url = socialForm.url.trim();
    if (!label) return setFormError("نام شبکه اجتماعی را وارد کنید.");
    if (!url) return setFormError("نشانی شبکه اجتماعی را وارد کنید.");
    const payload = {
      label,
      title: label,
      platform: socialForm.platform.trim() || label,
      url,
      iconUrl: socialForm.iconUrl.trim() || null,
      displayOrder: Number(socialForm.displayOrder) || 0,
      isActive: socialForm.isActive,
    };
    const form = socialForm;
    await runAction(async () => {
      if (form.id === null) await apiMutate("admin/footer/social-links", payload, "POST");
      else await apiMutate(`admin/footer/social-links/${form.id}`, payload, "PUT");
      setSocialForm(null);
    }, form.id === null ? "شبکه اجتماعی اضافه شد." : "شبکه اجتماعی ویرایش شد.");
  }

  async function saveSeo(event: FormEvent) {
    event.preventDefault();
    if (!seoForm) return;
    const title = seoForm.title.trim();
    const url = seoForm.url.trim();
    if (title.length < 2) return setFormError("عنوان پیوند سئو را وارد کنید.");
    if (!url) return setFormError("نشانی پیوند سئو را وارد کنید.");
    const payload = {
      title,
      url,
      displayOrder: Number(seoForm.displayOrder) || 0,
      isActive: seoForm.isActive,
    };
    const form = seoForm;
    await runAction(async () => {
      if (form.id === null) await apiMutate("admin/footer/seo-links", payload, "POST");
      else await apiMutate(`admin/footer/seo-links/${form.id}`, payload, "PUT");
      setSeoForm(null);
    }, form.id === null ? "پیوند سئو اضافه شد." : "پیوند سئو ویرایش شد.");
  }

  async function removeRow(path: string, refresh: () => void, message: string) {
    if (!window.confirm(message)) return;
    await runAction(async () => {
      await apiMutate(path, undefined, "DELETE");
    }, "با موفقیت حذف شد.");
    refresh();
  }

  const readOnlyNote = !canManage ? (
    <div className="adm-note" role="status">فقط سوپرادمین اجازه ویرایش پابرگ را دارد. شما در حالت مشاهده هستید.</div>
  ) : null;

  return (
    <div className="p2-admin">
      <PageHead
        title="مدیریت پابرگ (Footer CMS)"
        subtitle="ستون‌های معرفی، ستون‌های پیوند، اطلاعات تماس، شبکه‌های اجتماعی و پیوندهای سئو را بدون تغییر کد مدیریت کنید"
        actions={
          <button type="button" className="p2-btn p2-btn-ghost" onClick={() => void mutate()}>
            بازخوانی
          </button>
        }
      />
      {readOnlyNote}

      <div className="p2-tabs" role="tablist" aria-label="بخش‌های پابرگ">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            className="p2-tab"
            aria-selected={tab === item.key}
            aria-controls={`footer-panel-${item.key}`}
            id={`footer-tab-${item.key}`}
            onClick={() => openTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {formError ? <Notice tone="error">{formError}</Notice> : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div role="tabpanel" id={`footer-panel-${tab}`} aria-labelledby={`footer-tab-${tab}`}>
          {tab === "pillars" ? (
            <section className="p2-card">
              <div className="p2-admin-head">
                <div>
                  <h2>ستون‌های معرفی</h2>
                  <p className="p2-card-sub">حداکثر سه ستون معرفی در بخش بالای پابرگ نمایش داده می‌شود.</p>
                </div>
                {canManage ? (
                  <button
                    type="button"
                    className="p2-btn"
                    onClick={() => {
                      setFormError(null);
                      setPillarForm({ id: null, title: "", description: "", iconUrl: "", displayOrder: nextOrder(pillars), isActive: true });
                    }}
                  >
                    افزودن ستون معرفی
                  </button>
                ) : null}
              </div>
              {pillars.length === 0 ? (
                <div className="p2-empty">هنوز ستون معرفی ثبت نشده است.</div>
              ) : (
                <ul className="p2-list">
                  {pillars.map((pillar) => {
                    const id = rowId(pillar);
                    return (
                      <li key={String(pillar.id ?? pillar.title)} className="p2-list-item">
                        <div className="p2-list-item-main">
                          <strong>{rowText(pillar, ["title", "label"]) || "بدون عنوان"}</strong>
                          <span>{rowText(pillar, ["description"]) || "بدون توضیح"}</span>
                          <span className="p2-chip-row">
                            <span className="p2-chip">ترتیب {rowOrder(pillar)}</span>
                            <span className="p2-chip" data-active={String(rowActive(pillar))}>{rowActive(pillar) ? "فعال" : "غیرفعال"}</span>
                          </span>
                        </div>
                        {canManage && id !== null ? (
                          <div className="p2-actions">
                            <button
                              type="button"
                              className="p2-btn p2-btn-ghost"
                              onClick={() => setPillarForm({
                                id,
                                title: rowText(pillar, ["title", "label"]),
                                description: rowText(pillar, ["description"]),
                                iconUrl: rowText(pillar, ["iconUrl", "icon"]),
                                displayOrder: String(rowOrder(pillar)),
                                isActive: rowActive(pillar),
                              })}
                            >
                              ویرایش
                            </button>
                            <button
                              type="button"
                              className="p2-btn p2-btn-danger"
                              disabled={saving}
                              onClick={() => void removeRow(`admin/footer/pillars/${id}`, () => setPillarForm(null), "این ستون معرفی حذف شود؟")}
                            >
                              حذف
                            </button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {tab === "columns" ? (
            <section className="p2-card">
              <div className="p2-admin-head">
                <div>
                  <h2>ستون‌های پیوند و زیرپیوندها</h2>
                  <p className="p2-card-sub">چهار ستون اصلی پابرگ را با پیوندهایشان مدیریت کنید.</p>
                </div>
                {canManage ? (
                  <button
                    type="button"
                    className="p2-btn"
                    onClick={() => {
                      setFormError(null);
                      setColumnForm({ id: null, title: "", displayOrder: nextOrder(columns), isActive: true });
                    }}
                  >
                    افزودن ستون
                  </button>
                ) : null}
              </div>
              {columns.length === 0 ? (
                <div className="p2-empty">هنوز ستون پیوندی ثبت نشده است.</div>
              ) : (
                <ul className="p2-list">
                  {columns.map((column) => {
                    const columnId = rowId(column);
                    const links = sortRows(Array.isArray(column.links) ? column.links : []);
                    return (
                      <li key={String(column.id ?? column.title)} className="p2-card">
                        <div className="p2-admin-head">
                          <div>
                            <h3>{rowText(column, ["title", "label"]) || "بدون عنوان"}</h3>
                            <p className="p2-card-sub">ترتیب {rowOrder(column)} · {rowActive(column) ? "فعال" : "غیرفعال"} · {links.length} پیوند</p>
                          </div>
                          {canManage && columnId !== null ? (
                            <div className="p2-actions">
                              <button
                                type="button"
                                className="p2-btn p2-btn-ghost"
                                onClick={() => {
                                  setFormError(null);
                                  setLinkForm({
                                    id: null,
                                    columnId,
                                    title: "",
                                    url: "",
                                    displayOrder: String(links.length + 1),
                                    isActive: true,
                                    openInNewTab: false,
                                  });
                                }}
                              >
                                افزودن پیوند
                              </button>
                              <button
                                type="button"
                                className="p2-btn p2-btn-ghost"
                                onClick={() => setColumnForm({
                                  id: columnId,
                                  title: rowText(column, ["title", "label"]),
                                  displayOrder: String(rowOrder(column)),
                                  isActive: rowActive(column),
                                })}
                              >
                                ویرایش ستون
                              </button>
                              <button
                                type="button"
                                className="p2-btn p2-btn-danger"
                                disabled={saving}
                                onClick={() => void removeRow(
                                  `admin/footer/columns/${columnId}`,
                                  () => setLinkForm(null),
                                  "این ستون و پیوندهایش حذف شود؟",
                                )}
                              >
                                حذف ستون
                              </button>
                            </div>
                          ) : null}
                        </div>
                        {links.length === 0 ? (
                          <div className="p2-empty">برای این ستون هنوز پیوندی ثبت نشده است.</div>
                        ) : (
                          <ul className="p2-list">
                            {links.map((link) => {
                              const linkId = rowId(link);
                              return (
                                <li key={String(link.id ?? link.title)} className="p2-list-item">
                                  <div className="p2-list-item-main">
                                    <strong>{rowText(link, ["title", "label"]) || "بدون عنوان"}</strong>
                                    <code>{rowText(link, ["url", "href"])}</code>
                                    <span className="p2-chip-row">
                                      <span className="p2-chip">ترتیب {rowOrder(link)}</span>
                                      <span className="p2-chip" data-active={String(rowActive(link))}>{rowActive(link) ? "فعال" : "غیرفعال"}</span>
                                    </span>
                                  </div>
                                  {canManage && linkId !== null ? (
                                    <div className="p2-actions">
                                      <button
                                        type="button"
                                        className="p2-btn p2-btn-ghost"
                                        onClick={() => setLinkForm({
                                          id: linkId,
                                          columnId,
                                          title: rowText(link, ["title", "label"]),
                                          url: rowText(link, ["url", "href"]),
                                          displayOrder: String(rowOrder(link)),
                                          isActive: rowActive(link),
                                          openInNewTab: link.openInNewTab === true,
                                        })}
                                      >
                                        ویرایش
                                      </button>
                                      <button
                                        type="button"
                                        className="p2-btn p2-btn-danger"
                                        disabled={saving}
                                        onClick={() => void removeRow(`admin/footer/links/${linkId}`, () => setLinkForm(null), "این پیوند حذف شود؟")}
                                      >
                                        حذف
                                      </button>
                                    </div>
                                  ) : null}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {tab === "settings" ? (
            <form className="p2-card" onSubmit={saveSettings}>
              <div>
                <h2>تماس و کپی‌رایت</h2>
                <p className="p2-card-sub">این اطلاعات در بخش برند و پایین پابرگ همه‌ی صفحه‌ها نمایش داده می‌شود.</p>
              </div>
              <div className="p2-grid p2-grid-2">
                {Object.entries(settingsDraft).map(([key, value]) => {
                  const label = SETTINGS_LABELS[key] ?? SETTINGS_LABELS[key.toLowerCase()] ?? key;
                  if (typeof value === "boolean") {
                    return (
                      <label key={key} className="p2-checkbox">
                        <input
                          type="checkbox"
                          checked={value}
                          disabled={!canManage || saving}
                          onChange={(event) => {
                            setSettingsDirty(true);
                            setSettingsDraft((draft) => ({ ...draft, [key]: event.target.checked }));
                          }}
                        />
                        <span>{label}</span>
                      </label>
                    );
                  }
                  const multiline = /copyright|description|address|tagline/i.test(key);
                  return (
                    <div key={key} className="p2-field">
                      <div className="p2-field-label">
                        <label htmlFor={`footer-setting-${key}`}>{label}</label>
                        <span dir="ltr">{key}</span>
                      </div>
                      {multiline ? (
                        <textarea
                          id={`footer-setting-${key}`}
                          className="p2-textarea"
                          value={value}
                          disabled={!canManage || saving}
                          onChange={(event) => {
                            setSettingsDirty(true);
                            setSettingsDraft((draft) => ({ ...draft, [key]: event.target.value }));
                          }}
                        />
                      ) : (
                        <input
                          id={`footer-setting-${key}`}
                          className="p2-input"
                          value={value}
                          disabled={!canManage || saving}
                          dir={/phone|email/i.test(key) ? "ltr" : undefined}
                          onChange={(event) => {
                            setSettingsDirty(true);
                            setSettingsDraft((draft) => ({ ...draft, [key]: event.target.value }));
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
              {canManage ? (
                <div className="p2-actions">
                  <button type="submit" className="p2-btn" disabled={saving}>
                    {saving ? "در حال ذخیره…" : "ذخیره تنظیمات"}
                  </button>
                </div>
              ) : null}
            </form>
          ) : null}

          {tab === "socials" ? (
            <section className="p2-card">
              <div className="p2-admin-head">
                <div>
                  <h2>شبکه‌های اجتماعی</h2>
                  <p className="p2-card-sub">آیکون آپلودی در تم تاریک و روشن پابرگ نمایش داده می‌شود.</p>
                </div>
                {canManage ? (
                  <button
                    type="button"
                    className="p2-btn"
                    onClick={() => {
                      setFormError(null);
                      setSocialForm({
                        id: null,
                        label: "",
                        platform: "",
                        url: "",
                        iconUrl: "",
                        displayOrder: nextOrder(socials),
                        isActive: true,
                      });
                    }}
                  >
                    افزودن شبکه اجتماعی
                  </button>
                ) : null}
              </div>
              {socials.length === 0 ? (
                <div className="p2-empty">هنوز شبکه اجتماعی ثبت نشده است.</div>
              ) : (
                <ul className="p2-list">
                  {socials.map((social) => {
                    const id = rowId(social);
                    return (
                      <li key={String(social.id ?? social.label)} className="p2-list-item">
                        <div className="p2-list-item-main">
                          <strong>{rowText(social, ["label", "title", "platform"]) || "بدون نام"}</strong>
                          <code>{rowText(social, ["url", "href"])}</code>
                          <span className="p2-chip-row">
                            <span className="p2-chip">ترتیب {rowOrder(social)}</span>
                            <span className="p2-chip" data-active={String(rowActive(social))}>{rowActive(social) ? "فعال" : "غیرفعال"}</span>
                          </span>
                        </div>
                        {canManage && id !== null ? (
                          <div className="p2-actions">
                            <button
                              type="button"
                              className="p2-btn p2-btn-ghost"
                              onClick={() => setSocialForm({
                                id,
                                label: rowText(social, ["label", "title"]) || rowText(social, ["platform"]),
                                platform: rowText(social, ["platform"]),
                                url: rowText(social, ["url", "href"]),
                                iconUrl: rowText(social, ["iconUrl", "icon"]),
                                displayOrder: String(rowOrder(social)),
                                isActive: rowActive(social),
                              })}
                            >
                              ویرایش
                            </button>
                            <button
                              type="button"
                              className="p2-btn p2-btn-danger"
                              disabled={saving}
                              onClick={() => void removeRow(`admin/footer/social-links/${id}`, () => setSocialForm(null), "این شبکه اجتماعی حذف شود؟")}
                            >
                              حذف
                            </button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}

          {tab === "seo" ? (
            <section className="p2-card">
              <div className="p2-admin-head">
                <div>
                  <h2>پیوندهای سئو</h2>
                  <p className="p2-card-sub">بیش از چهار پیوند، به‌صورت بخش «بیشتر / کمتر» در پابرگ نمایش داده می‌شود.</p>
                </div>
                {canManage ? (
                  <button
                    type="button"
                    className="p2-btn"
                    onClick={() => {
                      setFormError(null);
                      setSeoForm({ id: null, title: "", url: "", displayOrder: nextOrder(seoLinks), isActive: true });
                    }}
                  >
                    افزودن پیوند سئو
                  </button>
                ) : null}
              </div>
              {seoLinks.length === 0 ? (
                <div className="p2-empty">هنوز پیوند سئویی ثبت نشده است.</div>
              ) : (
                <ul className="p2-list">
                  {seoLinks.map((link) => {
                    const id = rowId(link);
                    return (
                      <li key={String(link.id ?? link.title)} className="p2-list-item">
                        <div className="p2-list-item-main">
                          <strong>{rowText(link, ["title", "label"]) || "بدون عنوان"}</strong>
                          <code>{rowText(link, ["url", "href"])}</code>
                          <span className="p2-chip-row">
                            <span className="p2-chip">ترتیب {rowOrder(link)}</span>
                            <span className="p2-chip" data-active={String(rowActive(link))}>{rowActive(link) ? "فعال" : "غیرفعال"}</span>
                          </span>
                        </div>
                        {canManage && id !== null ? (
                          <div className="p2-actions">
                            <button
                              type="button"
                              className="p2-btn p2-btn-ghost"
                              onClick={() => setSeoForm({
                                id,
                                title: rowText(link, ["title", "label"]),
                                url: rowText(link, ["url", "href"]),
                                displayOrder: String(rowOrder(link)),
                                isActive: rowActive(link),
                              })}
                            >
                              ویرایش
                            </button>
                            <button
                              type="button"
                              className="p2-btn p2-btn-danger"
                              disabled={saving}
                              onClick={() => void removeRow(`admin/footer/seo-links/${id}`, () => setSeoForm(null), "این پیوند سئو حذف شود؟")}
                            >
                              حذف
                            </button>
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}
        </div>
      </QueryState>

      {pillarForm ? (
        <EditorModal title={pillarForm.id === null ? "افزودن ستون معرفی" : "ویرایش ستون معرفی"} onClose={() => setPillarForm(null)} saving={saving}>
          <form className="form-stack" onSubmit={savePillar} noValidate>
            {formError ? <div className="adm-form-error">{formError}</div> : null}
            <div className="form-grid">
              <div className="p2-field">
                <label htmlFor="pillar-title">عنوان</label>
                <input id="pillar-title" className="p2-input" required maxLength={80} value={pillarForm.title} onChange={(event) => setPillarForm({ ...pillarForm, title: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="pillar-order">ترتیب نمایش</label>
                <input id="pillar-order" className="p2-input" type="number" min={0} max={1000} value={pillarForm.displayOrder} onChange={(event) => setPillarForm({ ...pillarForm, displayOrder: event.target.value })} />
              </div>
              <div className="p2-field form-span-full">
                <label htmlFor="pillar-description">توضیح</label>
                <textarea id="pillar-description" className="p2-textarea" maxLength={240} value={pillarForm.description} onChange={(event) => setPillarForm({ ...pillarForm, description: event.target.value })} />
              </div>
              <div className="form-span-full">
                <IconUploader
                  id="pillar-icon"
                  label="آیکون ستون معرفی"
                  value={pillarForm.iconUrl || null}
                  onChange={(url) => setPillarForm({ ...pillarForm, iconUrl: url ?? "" })}
                  disabled={saving}
                />
              </div>
              <label className="p2-checkbox form-span-full">
                <input type="checkbox" checked={pillarForm.isActive} onChange={(event) => setPillarForm({ ...pillarForm, isActive: event.target.checked })} />
                <span>نمایش این ستون در پابرگ</span>
              </label>
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setPillarForm(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
            </div>
          </form>
        </EditorModal>
      ) : null}

      {columnForm ? (
        <EditorModal title={columnForm.id === null ? "افزودن ستون پیوند" : "ویرایش ستون پیوند"} onClose={() => setColumnForm(null)} saving={saving}>
          <form className="form-stack" onSubmit={saveColumn} noValidate>
            {formError ? <div className="adm-form-error">{formError}</div> : null}
            <div className="form-grid">
              <div className="p2-field">
                <label htmlFor="column-title">عنوان ستون</label>
                <input id="column-title" className="p2-input" required maxLength={80} value={columnForm.title} onChange={(event) => setColumnForm({ ...columnForm, title: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="column-order">ترتیب نمایش</label>
                <input id="column-order" className="p2-input" type="number" min={0} max={1000} value={columnForm.displayOrder} onChange={(event) => setColumnForm({ ...columnForm, displayOrder: event.target.value })} />
              </div>
              <label className="p2-checkbox form-span-full">
                <input type="checkbox" checked={columnForm.isActive} onChange={(event) => setColumnForm({ ...columnForm, isActive: event.target.checked })} />
                <span>نمایش این ستون در پابرگ</span>
              </label>
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setColumnForm(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
            </div>
          </form>
        </EditorModal>
      ) : null}

      {linkForm ? (
        <EditorModal title={linkForm.id === null ? "افزودن پیوند" : "ویرایش پیوند"} onClose={() => setLinkForm(null)} saving={saving}>
          <form className="form-stack" onSubmit={saveLink} noValidate>
            {formError ? <div className="adm-form-error">{formError}</div> : null}
            <div className="form-grid">
              <div className="p2-field">
                <label htmlFor="link-title">عنوان پیوند</label>
                <input id="link-title" className="p2-input" required maxLength={80} value={linkForm.title} onChange={(event) => setLinkForm({ ...linkForm, title: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="link-url">نشانی (URL)</label>
                <input id="link-url" className="p2-input" required dir="ltr" value={linkForm.url} placeholder="/clubs" onChange={(event) => setLinkForm({ ...linkForm, url: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="link-order">ترتیب نمایش</label>
                <input id="link-order" className="p2-input" type="number" min={0} max={1000} value={linkForm.displayOrder} onChange={(event) => setLinkForm({ ...linkForm, displayOrder: event.target.value })} />
              </div>
              <label className="p2-checkbox">
                <input type="checkbox" checked={linkForm.openInNewTab} onChange={(event) => setLinkForm({ ...linkForm, openInNewTab: event.target.checked })} />
                <span>بازشدن در تب جدید</span>
              </label>
              <label className="p2-checkbox form-span-full">
                <input type="checkbox" checked={linkForm.isActive} onChange={(event) => setLinkForm({ ...linkForm, isActive: event.target.checked })} />
                <span>نمایش این پیوند در پابرگ</span>
              </label>
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setLinkForm(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
            </div>
          </form>
        </EditorModal>
      ) : null}

      {socialForm ? (
        <EditorModal title={socialForm.id === null ? "افزودن شبکه اجتماعی" : "ویرایش شبکه اجتماعی"} onClose={() => setSocialForm(null)} saving={saving}>
          <form className="form-stack" onSubmit={saveSocial} noValidate>
            {formError ? <div className="adm-form-error">{formError}</div> : null}
            <div className="form-grid">
              <div className="p2-field">
                <label htmlFor="social-label">نام نمایشی</label>
                <input id="social-label" className="p2-input" required maxLength={60} value={socialForm.label} onChange={(event) => setSocialForm({ ...socialForm, label: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="social-platform">پلتفرم</label>
                <input id="social-platform" className="p2-input" dir="ltr" maxLength={60} value={socialForm.platform} placeholder="instagram" onChange={(event) => setSocialForm({ ...socialForm, platform: event.target.value })} />
              </div>
              <div className="p2-field form-span-full">
                <label htmlFor="social-url">نشانی صفحه</label>
                <input id="social-url" className="p2-input" required dir="ltr" value={socialForm.url} placeholder="https://instagram.com/..." onChange={(event) => setSocialForm({ ...socialForm, url: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="social-order">ترتیب نمایش</label>
                <input id="social-order" className="p2-input" type="number" min={0} max={1000} value={socialForm.displayOrder} onChange={(event) => setSocialForm({ ...socialForm, displayOrder: event.target.value })} />
              </div>
              <label className="p2-checkbox">
                <input type="checkbox" checked={socialForm.isActive} onChange={(event) => setSocialForm({ ...socialForm, isActive: event.target.checked })} />
                <span>نمایش در پابرگ</span>
              </label>
              <div className="form-span-full">
                <IconUploader
                  id="social-icon"
                  label="آیکون شبکه اجتماعی"
                  value={socialForm.iconUrl || null}
                  onChange={(url) => setSocialForm({ ...socialForm, iconUrl: url ?? "" })}
                  disabled={saving}
                />
              </div>
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setSocialForm(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
            </div>
          </form>
        </EditorModal>
      ) : null}

      {seoForm ? (
        <EditorModal title={seoForm.id === null ? "افزودن پیوند سئو" : "ویرایش پیوند سئو"} onClose={() => setSeoForm(null)} saving={saving}>
          <form className="form-stack" onSubmit={saveSeo} noValidate>
            {formError ? <div className="adm-form-error">{formError}</div> : null}
            <div className="form-grid">
              <div className="p2-field">
                <label htmlFor="seo-title">عنوان</label>
                <input id="seo-title" className="p2-input" required maxLength={80} value={seoForm.title} onChange={(event) => setSeoForm({ ...seoForm, title: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="seo-url">نشانی (URL)</label>
                <input id="seo-url" className="p2-input" required dir="ltr" value={seoForm.url} placeholder="/clubs" onChange={(event) => setSeoForm({ ...seoForm, url: event.target.value })} />
              </div>
              <div className="p2-field">
                <label htmlFor="seo-order">ترتیب نمایش</label>
                <input id="seo-order" className="p2-input" type="number" min={0} max={1000} value={seoForm.displayOrder} onChange={(event) => setSeoForm({ ...seoForm, displayOrder: event.target.value })} />
              </div>
              <label className="p2-checkbox">
                <input type="checkbox" checked={seoForm.isActive} onChange={(event) => setSeoForm({ ...seoForm, isActive: event.target.checked })} />
                <span>نمایش در پابرگ</span>
              </label>
            </div>
            <div className="adm-modal-actions">
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setSeoForm(null)} disabled={saving}>انصراف</button>
              <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
            </div>
          </form>
        </EditorModal>
      ) : null}
    </div>
  );
}
