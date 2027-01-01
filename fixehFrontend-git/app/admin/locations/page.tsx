"use client";

import { useMemo, useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import "@/components/admin/panel/phase2-admin.css";

type LocationItem = {
  id: number;
  name: string;
  provinceId?: number | null;
  provinceName?: string | null;
  isActive?: boolean | null;
  enabled?: boolean | null;
  [key: string]: unknown;
};

type EditorState =
  | { kind: "province"; id: number | null; name: string }
  | { kind: "city"; id: number | null; name: string; provinceId: number | null };

const collator = new Intl.Collator("fa", { sensitivity: "base", numeric: true });

function isActive(item: LocationItem): boolean {
  return item.isActive !== false && item.enabled !== false;
}

function asList(raw: unknown): LocationItem[] {
  if (Array.isArray(raw)) return raw.filter((item): item is LocationItem => Boolean(item) && typeof item === "object" && "id" in item);
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    for (const key of ["items", "provinces", "cities", "data"]) {
      if (Array.isArray(record[key])) return record[key] as LocationItem[];
    }
  }
  return [];
}

export default function AdminLocationsPage() {
  const toast = useToast();
  const provincesSwr = useSWR<unknown>(proxyPath("locations/admin/provinces"), apiFetcher, { revalidateOnFocus: false });
  const citiesSwr = useSWR<unknown>(proxyPath("locations/admin/cities"), apiFetcher, { revalidateOnFocus: false });
  const provinces = useMemo(() => asList(provincesSwr.data).sort((a, b) => collator.compare(a.name, b.name)), [provincesSwr.data]);
  const cities = useMemo(() => asList(citiesSwr.data).sort((a, b) => collator.compare(a.name, b.name)), [citiesSwr.data]);
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const activeProvinceId = provinceId ?? provinces[0]?.id ?? null;
  const selectedProvince = provinces.find((item) => item.id === activeProvinceId) ?? null;
  const visibleCities = useMemo(() => {
    if (activeProvinceId === null) return cities;
    return cities.filter((city) => Number(city.provinceId) === activeProvinceId || city.provinceId === undefined || city.provinceId === null);
  }, [cities, activeProvinceId]);
  const activeProvincesPreview = useMemo(() => provinces.filter(isActive), [provinces]);
  const activeCitiesPreview = useMemo(() => visibleCities.filter(isActive), [visibleCities]);

  async function reload() {
    await Promise.all([provincesSwr.mutate(), citiesSwr.mutate()]);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor) return;
    const name = editor.name.trim();
    if (name.length < 2) {
      setError("نام باید حداقل ۲ حرف باشد.");
      return;
    }
    if (editor.kind === "city" && editor.provinceId === null) {
      setError("برای شهر، استان را انتخاب کنید.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editor.kind === "province") {
        if (editor.id === null) await apiMutate("locations/provinces", { name }, "POST");
        else await apiMutate(`locations/provinces/${editor.id}`, { name }, "PUT");
        toast.success(editor.id === null ? "استان اضافه شد." : "نام استان ویرایش شد.");
      } else {
        const payload = { name, provinceId: editor.provinceId };
        if (editor.id === null) await apiMutate("locations/cities", payload, "POST");
        else await apiMutate(`locations/cities/${editor.id}`, payload, "PUT");
        toast.success(editor.id === null ? "شهر اضافه شد." : "نام شهر ویرایش شد.");
      }
      setEditor(null);
      await reload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(kind: "provinces" | "cities", item: LocationItem) {
    const key = `${kind}-${item.id}`;
    setBusyId(key);
    setError(null);
    try {
      await apiMutate(`locations/${kind}/${item.id}/active`, { isActive: !isActive(item) }, "PATCH");
      toast.success(isActive(item) ? "غیرفعال شد." : "فعال شد.");
      await reload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(kind: "provinces" | "cities", item: LocationItem) {
    if (!window.confirm(`«${item.name}» حذف شود؟`)) return;
    const key = `${kind}-${item.id}`;
    setBusyId(key);
    setError(null);
    try {
      await apiMutate(`locations/${kind}/${item.id}`, undefined, "DELETE");
      toast.success("با موفقیت حذف شد.");
      if (kind === "provinces" && activeProvinceId === item.id) setProvinceId(null);
      await reload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusyId(null);
    }
  }

  const loading = provincesSwr.isLoading || citiesSwr.isLoading;
  const loadError = provincesSwr.error ?? citiesSwr.error;

  return (
    <div className="p2-admin">
      <div className="p2-admin-head">
        <div>
          <h1>استان‌ها و شهرها</h1>
          <p>ترتیب نمایش عمومی بر اساس الفبای فارسی است؛ موارد غیرفعال در فرم‌های انتخاب شهر نمایش داده نمی‌شوند.</p>
        </div>
        <div className="p2-actions">
          <button
            type="button"
            className="p2-btn"
            onClick={() => {
              setError(null);
              setEditor({ kind: "province", id: null, name: "" });
            }}
          >
            افزودن استان
          </button>
          <button
            type="button"
            className="p2-btn p2-btn-ghost"
            disabled={activeProvinceId === null}
            onClick={() => {
              setError(null);
              setEditor({ kind: "city", id: null, name: "", provinceId: activeProvinceId });
            }}
          >
            افزودن شهر
          </button>
        </div>
      </div>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <section className="p2-card">
        <h2>پیش‌نمایش الفبایی عمومی</h2>
        <p className="p2-card-sub">فقط موارد فعال، همان‌گونه که کاربران می‌بینند.</p>
        <div className="p2-chip-row" aria-label="پیش‌نمایش استان‌های فعال">
          {activeProvincesPreview.length ? activeProvincesPreview.map((province) => (
            <span key={province.id} className="p2-chip">{province.name}</span>
          )) : <span className="p2-field-hint">استان فعالی وجود ندارد.</span>}
        </div>
        {selectedProvince ? (
          <>
            <h3>شهرهای فعال {selectedProvince.name}</h3>
            <div className="p2-chip-row" aria-label={`پیش‌نمایش شهرهای فعال ${selectedProvince.name}`}>
              {activeCitiesPreview.length ? activeCitiesPreview.map((city) => (
                <span key={city.id} className="p2-chip">{city.name}</span>
              )) : <span className="p2-field-hint">شهر فعالی برای این استان ثبت نشده است.</span>}
            </div>
          </>
        ) : null}
      </section>

      {loading ? (
        <div className="p2-empty">در حال بارگذاری استان‌ها و شهرها…</div>
      ) : loadError ? (
        <Notice tone="error">
          {errorMessage(loadError)}
          <button type="button" className="p2-btn p2-btn-ghost" onClick={() => void reload()}>تلاش دوباره</button>
        </Notice>
      ) : (
        <div className="p2-grid p2-grid-2">
          <section className="p2-card">
            <div className="p2-admin-head">
              <div>
                <h2>استان‌ها</h2>
                <p className="p2-card-sub">{toPersianDigits(provinces.length)} استان · {toPersianDigits(activeProvincesPreview.length)} فعال</p>
              </div>
            </div>
            {provinces.length === 0 ? (
              <div className="p2-empty">هنوز استانی ثبت نشده است.</div>
            ) : (
              <ul className="p2-list">
                {provinces.map((province) => {
                  const active = isActive(province);
                  const selected = province.id === activeProvinceId;
                  return (
                    <li key={province.id} className="p2-list-item">
                      <button
                        type="button"
                        className="p2-list-item-main"
                        style={{ border: 0, background: "transparent", padding: 0, textAlign: "right", cursor: "pointer", font: "inherit", color: "inherit" }}
                        aria-pressed={selected}
                        onClick={() => setProvinceId(province.id)}
                      >
                        <strong>{province.name} {selected ? <span className="p2-badge" data-tone="active">انتخاب‌شده</span> : null}</strong>
                        <span className="p2-chip-row">
                          <span className="p2-badge" data-tone={active ? "active" : undefined}>{active ? "فعال" : "غیرفعال"}</span>
                          <span className="p2-badge">{toPersianDigits(cities.filter((city) => Number(city.provinceId) === province.id).length)} شهر</span>
                        </span>
                      </button>
                      <div className="p2-actions">
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          disabled={busyId === `provinces-${province.id}`}
                          onClick={() => void toggleActive("provinces", province)}
                        >
                          {active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          onClick={() => {
                            setError(null);
                            setEditor({ kind: "province", id: province.id, name: province.name });
                          }}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-danger"
                          disabled={busyId === `provinces-${province.id}`}
                          onClick={() => void remove("provinces", province)}
                        >
                          حذف
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="p2-card">
            <div className="p2-admin-head">
              <div>
                <h2>شهرها{selectedProvince ? ` — ${selectedProvince.name}` : ""}</h2>
                <p className="p2-card-sub">{toPersianDigits(visibleCities.length)} شهر · {toPersianDigits(activeCitiesPreview.length)} فعال</p>
              </div>
            </div>
            {selectedProvince && !isActive(selectedProvince) ? (
              <div className="adm-note" role="status">این استان غیرفعال است؛ شهرهای آن در انتخابگر عمومی نمایش داده نمی‌شوند.</div>
            ) : null}
            {visibleCities.length === 0 ? (
              <div className="p2-empty">برای این استان هنوز شهری ثبت نشده است.</div>
            ) : (
              <ul className="p2-list">
                {visibleCities.map((city) => {
                  const active = isActive(city);
                  return (
                    <li key={city.id} className="p2-list-item">
                      <div className="p2-list-item-main">
                        <strong>{city.name}</strong>
                        <span>
                          {city.provinceName || provinces.find((province) => province.id === Number(city.provinceId))?.name || "بدون استان"}
                        </span>
                        <span className="p2-badge" data-tone={active ? "active" : undefined}>{active ? "فعال" : "غیرفعال"}</span>
                      </div>
                      <div className="p2-actions">
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          disabled={busyId === `cities-${city.id}`}
                          onClick={() => void toggleActive("cities", city)}
                        >
                          {active ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-ghost"
                          onClick={() => {
                            setError(null);
                            setEditor({
                              kind: "city",
                              id: city.id,
                              name: city.name,
                              provinceId: Number(city.provinceId) || activeProvinceId,
                            });
                          }}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          className="p2-btn p2-btn-danger"
                          disabled={busyId === `cities-${city.id}`}
                          onClick={() => void remove("cities", city)}
                        >
                          حذف
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {editor ? (
        <div className="adm-modal-backdrop" role="presentation" onClick={() => !saving && setEditor(null)}>
          <div className="adm-modal" role="dialog" aria-modal="true" aria-label={editor.kind === "province" ? "استان" : "شهر"} onClick={(event) => event.stopPropagation()}>
            <div className="adm-modal-head">
              <h2 className="h4">
                {editor.kind === "province"
                  ? editor.id === null ? "افزودن استان" : "ویرایش استان"
                  : editor.id === null ? "افزودن شهر" : "ویرایش شهر"}
              </h2>
              <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setEditor(null)} disabled={saving}>بستن</button>
            </div>
            <form className="form-stack" onSubmit={save} noValidate>
              {error ? <div className="adm-form-error">{error}</div> : null}
              <div className="form-grid">
                <div className="p2-field">
                  <label htmlFor="loc-name">نام</label>
                  <input
                    id="loc-name"
                    className="p2-input"
                    required
                    maxLength={100}
                    value={editor.name}
                    onChange={(event) => setEditor({ ...editor, name: event.target.value })}
                  />
                </div>
                {editor.kind === "city" ? (
                  <div className="p2-field">
                    <label htmlFor="loc-province">استان</label>
                    <select
                      id="loc-province"
                      className="p2-select"
                      value={editor.provinceId ?? ""}
                      onChange={(event) => setEditor({ ...editor, provinceId: event.target.value ? Number(event.target.value) : null })}
                    >
                      <option value="">انتخاب استان</option>
                      {provinces.map((province) => (
                        <option key={province.id} value={province.id}>{province.name}</option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
              <div className="adm-modal-actions">
                <button type="button" className="p2-btn p2-btn-ghost" onClick={() => setEditor(null)} disabled={saving}>انصراف</button>
                <button type="submit" className="p2-btn" disabled={saving}>{saving ? "در حال ذخیره…" : "ذخیره"}</button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
