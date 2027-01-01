"use client";

import { useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import { PageHead, QueryState } from "./admin-ui";
import "./phase2-admin.css";

type AdminSlot = {
  id?: number;
  startTime?: string;
  endTime?: string;
  label?: string | null;
  time?: string | null;
  isActive?: boolean | null;
  [key: string]: unknown;
};

type AdminGroup = {
  id: number;
  title?: string;
  name?: string | null;
  displayOrder?: number | null;
  isActive?: boolean | null;
  slots?: AdminSlot[] | null;
  startHour?: number | null;
  endHour?: number | null;
  [key: string]: unknown;
};

type GroupForm = { id: number | null; title: string; displayOrder: string; isActive: boolean };
type SlotForm = { id: number | null; groupId: number; startTime: string; endTime: string; label: string; isActive: boolean };
type BulkForm = { groupId: number; startHour: string; endHour: string };

function groupTitle(group: AdminGroup): string {
  return group.title ?? group.name ?? "بازه ساعت";
}

function groupActive(group: AdminGroup): boolean {
  return group.isActive !== false;
}

function slotTime(slot: AdminSlot): string {
  const raw = slot.startTime ?? slot.time ?? "";
  const match = /^(\d{1,2}):(\d{2})/.exec(String(raw));
  if (match) return `${match[1].padStart(2, "0")}:${match[2]}`;
  return String(raw);
}

function slotLabel(slot: AdminSlot): string {
  if (slot.label) return slot.label;
  const start = slotTime(slot);
  const endRaw = slot.endTime ?? "";
  const endMatch = /^(\d{1,2}):(\d{2})/.exec(String(endRaw));
  const end = endMatch ? `${endMatch[1].padStart(2, "0")}:${endMatch[2]}` : "";
  return end ? `${toPersianDigits(start)} تا ${toPersianDigits(end)}` : toPersianDigits(start);
}

function normalizeTimeInput(value: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(value);
  if (match) return `${match[1].padStart(2, "0")}:${match[2]}`;
  return value;
}

function HourPreview({ start, end }: { start: string; end: string }) {
  const startHour = Number(start);
  const endHour = Number(end);
  if (!Number.isInteger(startHour) || !Number.isInteger(endHour) || startHour < 0 || endHour > 24 || startHour >= endHour) {
    return <p className="p2-field-hint">ساعت شروع باید عدد صحیح ۰ تا ۲۳ و ساعت پایان عدد صحیح ۱ تا ۲۴ و بزرگ‌تر از شروع باشد.</p>;
  }
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  return (
    <div className="p2-chip-row" aria-label="پیش‌نمایش ساعت‌های تولیدشده">
      {hours.map((hour) => (
        <span key={hour} className="p2-chip">
          {toPersianDigits(`${String(hour).padStart(2, "0")}:00`)}
        </span>
      ))}
    </div>
  );
}

export function TimeSlotsAdmin({ canManage }: { canManage: boolean }) {
  const toast = useToast();
  const { data, error, isLoading, mutate } = useSWR<AdminGroup[]>(proxyPath("admin/time-slot-groups"), apiFetcher, {
    revalidateOnFocus: false,
  });
  const rows = useMemo(
    () => [...(data ?? [])].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.id - b.id),
    [data],
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState<GroupForm | null>(null);
  const [slotForm, setSlotForm] = useState<SlotForm | null>(null);
  const [bulkForm, setBulkForm] = useState<BulkForm | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  async function saveGroup(event: FormEvent) {
    event.preventDefault();
    if (!groupForm) return;
    const title = groupForm.title.trim();
    if (title.length < 2) return setFormError("عنوان گروه زمانی را وارد کنید.");
    const payload = {
      title,
      displayOrder: Number(groupForm.displayOrder) || 0,
      isActive: groupForm.isActive,
    };
    const form = groupForm;
    await runAction(async () => {
      if (form.id === null) await apiMutate("admin/time-slot-groups", payload, "POST");
      else await apiMutate(`admin/time-slot-groups/${form.id}`, payload, "PUT");
      setGroupForm(null);
    }, form.id === null ? "گروه زمانی اضافه شد." : "گروه زمانی ویرایش شد.");
  }

  async function saveSlot(event: FormEvent) {
    event.preventDefault();
    if (!slotForm) return;
    const startTime = normalizeTimeInput(slotForm.startTime.trim());
    const endTime = normalizeTimeInput(slotForm.endTime.trim());
    if (!/^\d{2}:\d{2}$/.test(startTime)) return setFormError("ساعت شروع را به شکل ۰۸:۰۰ وارد کنید.");
    if (!/^\d{2}:\d{2}$/.test(endTime)) return setFormError("ساعت پایان را به شکل ۰۹:۰۰ وارد کنید.");
    if (startTime >= endTime) return setFormError("ساعت پایان باید بعد از ساعت شروع باشد.");
    const payload = {
      startTime,
      endTime,
      label: slotForm.label.trim() || null,
      isActive: slotForm.isActive,
    };
    const form = slotForm;
    await runAction(async () => {
      if (form.id === null) {
        await apiMutate(`admin/time-slot-groups/${form.groupId}/slots`, payload, "POST");
      } else {
        await apiMutate(`admin/time-slot-groups/slots/${form.id}`, payload, "PUT");
      }
      setSlotForm(null);
    }, form.id === null ? "بازه زمانی اضافه شد." : "بازه زمانی ویرایش شد.");
  }

  async function generateBulk(event: FormEvent) {
    event.preventDefault();
    if (!bulkForm) return;
    const startHour = Number(bulkForm.startHour);
    const endHour = Number(bulkForm.endHour);
    if (!Number.isInteger(startHour) || startHour < 0 || startHour > 23) return setFormError("ساعت شروع باید عدد صحیح بین ۰ تا ۲۳ باشد.");
    if (!Number.isInteger(endHour) || endHour < 1 || endHour > 24) return setFormError("ساعت پایان باید عدد صحیح بین ۱ تا ۲۴ باشد.");
    if (startHour >= endHour) return setFormError("ساعت پایان باید بزرگ‌تر از ساعت شروع باشد.");
    const form = bulkForm;
    await runAction(async () => {
      await apiMutate(`admin/time-slot-groups/${form.groupId}/bulk-generate`, { startHour, endHour }, "POST");
      setBulkForm(null);
    }, `${toPersianDigits(endHour - startHour)} بازه یک‌ساعته ایجاد شد.`);
  }

  async function removeGroup(group: AdminGroup) {
    if (!window.confirm(`گروه «${groupTitle(group)}» و همه بازه‌های آن حذف شود؟`)) return;
    setBusyId(`group-${group.id}`);
    try {
      await runAction(async () => {
        await apiMutate(`admin/time-slot-groups/${group.id}`, undefined, "DELETE");
      }, "گروه زمانی حذف شد.");
    } finally {
      setBusyId(null);
    }
  }

  async function removeSlot(groupId: number, slot: AdminSlot) {
    if (typeof slot.id !== "number") return;
    if (!window.confirm("این بازه زمانی حذف شود؟")) return;
    setBusyId(`slot-${slot.id}`);
    try {
      await runAction(async () => {
        await apiMutate(`admin/time-slot-groups/slots/${slot.id}`, undefined, "DELETE");
      }, "بازه زمانی حذف شد.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="p2-admin">
      <PageHead
        title="مدیریت گروه‌های زمانی"
        subtitle="بازه‌های ساعتی صفحه اصلی و انتخابگر ساعت را مدیریت کنید؛ اگر خالی باشد، پیش‌فرض‌های داخلی نمایش داده می‌شود"
        actions={
          canManage ? (
            <button
              type="button"
              className="p2-btn"
              onClick={() => {
                setFormError(null);
                setGroupForm({
                  id: null,
                  title: "",
                  displayOrder: String(rows.length ? Math.max(...rows.map((row) => row.displayOrder ?? 0)) + 1 : 1),
                  isActive: true,
                });
              }}
            >
              افزودن گروه زمانی
            </button>
          ) : null
        }
      />
      {!canManage ? <div className="adm-note" role="status">فقط سوپرادمین اجازه ویرایش گروه‌های زمانی را دارد.</div> : null}
      {formError ? <Notice tone="error">{formError}</Notice> : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {rows.length === 0 ? (
          <div className="p2-empty">هنوز گروه زمانی ثبت نشده است. صفحه اصلی از پیش‌فرض‌های ۶ تا ۲۳ استفاده می‌کند.</div>
        ) : (
          <div className="p2-list">
            {rows.map((group) => {
              const slots = [...(Array.isArray(group.slots) ? group.slots : [])].sort((a, b) => slotTime(a).localeCompare(slotTime(b)));
              return (
                <section key={group.id} className="p2-card">
                  <div className="p2-admin-head">
                    <div>
                      <h2>{groupTitle(group)}</h2>
                      <p className="p2-card-sub">
                        ترتیب {toPersianDigits(group.displayOrder ?? 0)} · {groupActive(group) ? "فعال" : "غیرفعال"} · {toPersianDigits(slots.length)} بازه
                      </p>
                    </div>
                    {canManage ? (
                      <div className="p2-actions">
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          onClick={() => {
                            setFormError(null);
                            setSlotForm({ id: null, groupId: group.id, startTime: "08:00", endTime: "09:00", label: "", isActive: true });
                          }}
                        >
                          افزودن بازه
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          onClick={() => {
                            setFormError(null);
                            setBulkForm({ groupId: group.id, startHour: "8", endHour: "12" });
                          }}
                        >
                          تولید گروهی
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          onClick={() => {
                            setFormError(null);
                            setGroupForm({
                              id: group.id,
                              title: groupTitle(group),
                              displayOrder: String(group.displayOrder ?? 0),
                              isActive: groupActive(group),
                            });
                          }}
                        >
                          ویرایش گروه
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-danger"
                          disabled={busyId === `group-${group.id}` || saving}
                          onClick={() => void removeGroup(group)}
                        >
                          حذف گروه
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {slots.length === 0 ? (
                    <div className="p2-empty">برای این گروه بازه‌ای ثبت نشده است.</div>
                  ) : (
                    <div className="p2-table-wrap">
                      <table className="p2-table" style={{ minWidth: 480 }}>
                        <thead>
                          <tr>
                            <th>بازه</th>
                            <th>شروع</th>
                            <th>پایان</th>
                            <th>فعال</th>
                            {canManage ? <th>اقدامات</th> : null}
                          </tr>
                        </thead>
                        <tbody>
                          {slots.map((slot, index) => (
                            <tr key={slot.id ?? `${slotTime(slot)}-${index}`}>
                              <td>{slotLabel(slot)}</td>
                              <td dir="ltr" style={{ textAlign: "right" }}>{toPersianDigits(slotTime(slot))}</td>
                              <td dir="ltr" style={{ textAlign: "right" }}>{toPersianDigits(String(slot.endTime ?? "—"))}</td>
                              <td><span className="p2-badge" data-tone={slot.isActive === false ? undefined : "active"}>{slot.isActive === false ? "غیرفعال" : "فعال"}</span></td>
                              {canManage ? (
                                <td>
                                  <div className="p2-actions">
                                    <button
                                      type="button"
                                      className="p2-btn p2-btn-ghost"
                                      onClick={() => {
                                        setFormError(null);
                                        setSlotForm({
                                          id: typeof slot.id === "number" ? slot.id : null,
                                          groupId: group.id,
                                          startTime: slotTime(slot),
                                          endTime: String(slot.endTime ?? ""),
                                          label: slot.label ?? "",
                                          isActive: slot.isActive !== false,
                                        });
                                      }}
                                    >
                                      ویرایش
                                    </button>
                                    {typeof slot.id === "number" ? (
                                      <button
                                        type="button"
                                        className="p2-btn p2-btn-danger"
                                        disabled={busyId === `slot-${slot.id}` || saving}
                                        onClick={() => void removeSlot(group.id, slot)}
                                      >
                                        حذف
                                      </button>
                                    ) : null}
                                  </div>
                                </td>
                              ) : null}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </QueryState>

      {groupForm ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setGroupForm(null)}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-label={groupForm.id === null ? "افزودن گروه زمانی" : "ویرایش گروه زمانی"} onClick={(event) => event.stopPropagation()}>
            <div className="adm-modal-head">
              <h2 className="h4">{groupForm.id === null ? "افزودن گروه زمانی" : "ویرایش گروه زمانی"}</h2>
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setGroupForm(null)} disabled={saving}>بستن</button>
            </div>
            <form className="form-stack" onSubmit={saveGroup} noValidate>
              {formError ? <div className="adm-form-error">{formError}</div> : null}
              <div className="form-grid">
                <div className="p2-field">
                  <label htmlFor="ts-group-title">عنوان گروه</label>
                  <input id="ts-group-title" className="p2-input" required maxLength={80} value={groupForm.title} placeholder="صبح" onChange={(event) => setGroupForm({ ...groupForm, title: event.target.value })} />
                </div>
                <div className="p2-field">
                  <label htmlFor="ts-group-order">ترتیب نمایش</label>
                  <input id="ts-group-order" className="p2-input" type="number" min={0} max={1000} value={groupForm.displayOrder} onChange={(event) => setGroupForm({ ...groupForm, displayOrder: event.target.value })} />
                </div>
                <label className="p2-checkbox form-span-full">
                  <input type="checkbox" checked={groupForm.isActive} onChange={(event) => setGroupForm({ ...groupForm, isActive: event.target.checked })} />
                  <span>نمایش این گروه در انتخابگر ساعت</span>
                </label>
              </div>
              <div className="adm-modal-actions">
                <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setGroupForm(null)} disabled={saving}>انصراف</button>
                <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {slotForm ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setSlotForm(null)}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-label={slotForm.id === null ? "افزودن بازه زمانی" : "ویرایش بازه زمانی"} onClick={(event) => event.stopPropagation()}>
            <div className="adm-modal-head">
              <h2 className="h4">{slotForm.id === null ? "افزودن بازه زمانی" : "ویرایش بازه زمانی"}</h2>
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setSlotForm(null)} disabled={saving}>بستن</button>
            </div>
            <form className="form-stack" onSubmit={saveSlot} noValidate>
              {formError ? <div className="adm-form-error">{formError}</div> : null}
              <div className="form-grid">
                <div className="p2-field">
                  <label htmlFor="ts-slot-start">ساعت شروع</label>
                  <input id="ts-slot-start" className="p2-input" dir="ltr" type="time" required value={slotForm.startTime} onChange={(event) => setSlotForm({ ...slotForm, startTime: event.target.value })} />
                </div>
                <div className="p2-field">
                  <label htmlFor="ts-slot-end">ساعت پایان</label>
                  <input id="ts-slot-end" className="p2-input" dir="ltr" type="time" required value={slotForm.endTime} onChange={(event) => setSlotForm({ ...slotForm, endTime: event.target.value })} />
                </div>
                <div className="p2-field form-span-full">
                  <label htmlFor="ts-slot-label">برچسب نمایشی (اختیاری)</label>
                  <input id="ts-slot-label" className="p2-input" maxLength={80} value={slotForm.label} placeholder="مثلاً ۰۸:۰۰ تا ۰۹:۰۰" onChange={(event) => setSlotForm({ ...slotForm, label: event.target.value })} />
                </div>
                <label className="p2-checkbox form-span-full">
                  <input type="checkbox" checked={slotForm.isActive} onChange={(event) => setSlotForm({ ...slotForm, isActive: event.target.checked })} />
                  <span>فعال در انتخابگر ساعت</span>
                </label>
              </div>
              <div className="adm-modal-actions">
                <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setSlotForm(null)} disabled={saving}>انصراف</button>
                <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {bulkForm ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setBulkForm(null)}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-label="تولید گروهی بازه‌های یک‌ساعته" onClick={(event) => event.stopPropagation()}>
            <div className="adm-modal-head">
              <h2 className="h4">تولید گروهی بازه‌های یک‌ساعته</h2>
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setBulkForm(null)} disabled={saving}>بستن</button>
            </div>
            <form className="form-stack" onSubmit={generateBulk} noValidate>
              {formError ? <div className="adm-form-error">{formError}</div> : null}
              <p className="p2-card-sub">ساعت شروع شامل بازه است و ساعت پایان شامل نمی‌شود؛ مثلاً ۸ تا ۱۲ بازه‌های ۸، ۹، ۱۰ و ۱۱ را می‌سازد.</p>
              <div className="form-grid">
                <div className="p2-field">
                  <label htmlFor="ts-bulk-start">از ساعت</label>
                  <input id="ts-bulk-start" className="p2-input" type="number" min={0} max={23} step={1} required value={bulkForm.startHour} onChange={(event) => setBulkForm({ ...bulkForm, startHour: event.target.value })} />
                </div>
                <div className="p2-field">
                  <label htmlFor="ts-bulk-end">تا ساعت (بدون احتساب)</label>
                  <input id="ts-bulk-end" className="p2-input" type="number" min={1} max={24} step={1} required value={bulkForm.endHour} onChange={(event) => setBulkForm({ ...bulkForm, endHour: event.target.value })} />
                </div>
              </div>
              <HourPreview start={bulkForm.startHour} end={bulkForm.endHour} />
              <div className="adm-modal-actions">
                <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setBulkForm(null)} disabled={saving}>انصراف</button>
                <button type="submit" className="p2-btn" disabled={saving || !canManage}>{saving ? "در حال تولید…" : "تولید بازه‌ها"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
