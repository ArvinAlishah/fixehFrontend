"use client";

import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type FormEvent } from "react";

type Coordinates = { latitude: number; longitude: number };
type SearchResult = { lat: string; lon: string; display_name: string };

type ClubLocationPickerProps = {
  latitude: string;
  longitude: string;
  address: string;
  initialPlace?: string;
  onCoordinatesChange: (latitude: string, longitude: string) => void;
  onAddressChange: (address: string) => void;
};

const DEFAULT_CENTER: Coordinates = { latitude: 35.6892, longitude: 51.3890 };
const TILE_SIZE = 256;
const MIN_ZOOM = 5;
const MAX_ZOOM = 18;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function project({ latitude, longitude }: Coordinates, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const lat = clamp(latitude, -85.05112878, 85.05112878) * Math.PI / 180;
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + Math.sin(lat)) / (1 - Math.sin(lat))) / (4 * Math.PI)) * scale,
  };
}

function unproject(x: number, y: number, zoom: number): Coordinates {
  const scale = TILE_SIZE * 2 ** zoom;
  const longitude = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const latitude = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return { latitude, longitude };
}

function formatCoordinate(value: number) {
  return value.toFixed(6);
}

export function ClubLocationPicker({
  latitude,
  longitude,
  address,
  initialPlace,
  onCoordinatesChange,
  onAddressChange,
}: ClubLocationPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number; moved: boolean } | null>(null);
  const initialLat = Number(latitude);
  const initialLon = Number(longitude);
  const hasInitial = latitude !== "" && longitude !== "" && Number.isFinite(initialLat) && Number.isFinite(initialLon);
  const [center, setCenter] = useState<Coordinates>(() => hasInitial ? { latitude: initialLat, longitude: initialLon } : DEFAULT_CENTER);
  const [zoom, setZoom] = useState(15);
  const [hasSelection, setHasSelection] = useState(hasInitial);
  const [search, setSearch] = useState(address || initialPlace || "");
  const [isSearching, setIsSearching] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);

  const tileLayout = useMemo(() => {
    const world = project(center, zoom);
    const tileX = Math.floor(world.x / TILE_SIZE);
    const tileY = Math.floor(world.y / TILE_SIZE);
    const offsetX = world.x - tileX * TILE_SIZE;
    const offsetY = world.y - tileY * TILE_SIZE;
    const count = 2 ** zoom;
    const tiles: { key: string; x: number; y: number; left: number; top: number }[] = [];
    for (let row = -2; row <= 2; row += 1) {
      for (let col = -2; col <= 2; col += 1) {
        const rawX = tileX + col;
        const rawY = tileY + row;
        if (rawY < 0 || rawY >= count) continue;
        const wrappedX = ((rawX % count) + count) % count;
        tiles.push({
          key: `${zoom}/${wrappedX}/${rawY}`,
          x: wrappedX,
          y: rawY,
          left: col * TILE_SIZE - offsetX,
          top: row * TILE_SIZE - offsetY,
        });
      }
    }
    return tiles;
  }, [center, zoom]);

  function updateCenter(next: Coordinates, selected = true) {
    const safe = {
      latitude: clamp(next.latitude, -85.05112878, 85.05112878),
      longitude: clamp(next.longitude, -180, 180),
    };
    setCenter(safe);
    if (selected) {
      setHasSelection(true);
      onCoordinatesChange(formatCoordinate(safe.latitude), formatCoordinate(safe.longitude));
    }
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) < 1) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    const world = project(center, zoom);
    updateCenter(unproject(world.x - dx, world.y - dy, zoom));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  async function searchPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    if (!query) return;
    setIsSearching(true);
    setFeedback(null);
    setSearchResults([]);
    try {
      const params = new URLSearchParams({ format: "jsonv2", limit: "5", countrycodes: "ir", "accept-language": "fa", q: query });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("سرویس جستجوی آدرس پاسخ نداد.");
      const results = await response.json() as SearchResult[];
      setSearchResults(results);
      if (results.length === 0) setFeedback("مکانی پیدا نشد. نام شهر یا آدرس را دقیق‌تر وارد کن.");
      else if (results.length === 1) chooseResult(results[0]);
      else setFeedback("مکان درست را از فهرست نتایج انتخاب کن.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "جستجوی آدرس انجام نشد.");
    } finally {
      setIsSearching(false);
    }
  }

  function chooseResult(result: SearchResult) {
    const lat = Number(result.lat);
    const lon = Number(result.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    updateCenter({ latitude: lat, longitude: lon });
    onAddressChange(result.display_name);
    setSearch(result.display_name);
    setSearchResults([]);
    setFeedback("موقعیت روی نقشه انتخاب شد. نشانگر را برای تنظیم دقیق جابه‌جا کن.");
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setFeedback("مرورگر شما امکان دریافت موقعیت فعلی را ندارد.");
      return;
    }
    setIsLocating(true);
    setFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateCenter({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setZoom(17);
        setIsLocating(false);
        setFeedback("موقعیت فعلی دریافت شد. نشانگر را بررسی و تأیید کن.");
      },
      () => {
        setIsLocating(false);
        setFeedback("دسترسی به موقعیت مکانی داده نشد. می‌توانی آدرس را جستجو یا نقشه را جابه‌جا کنی.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  async function confirmLocation() {
    if (!hasSelection) {
      updateCenter(center);
    }
    setIsConfirming(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({ format: "jsonv2", lat: String(center.latitude), lon: String(center.longitude), zoom: "18", addressdetails: "1", "accept-language": "fa" });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!response.ok) throw new Error("آدرس این نقطه از نقشه دریافت نشد.");
      const result = await response.json() as { display_name?: string };
      if (result.display_name) onAddressChange(result.display_name);
      setFeedback(result.display_name ? "موقعیت باشگاه تأیید شد." : "موقعیت ثبت شد؛ آدرس را در صورت نیاز تکمیل کن.");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "دریافت آدرس انجام نشد.");
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <section className="club-location-picker" aria-labelledby="club-location-title">
      <div className="club-location-heading">
        <div>
          <h3 id="club-location-title">موقعیت دقیق باشگاه روی نقشه</h3>
          <p>آدرس را جستجو کن یا نقشه را حرکت بده تا نشانگر دقیقاً روی ورودی باشگاه قرار بگیرد.</p>
        </div>
        {hasSelection ? <span className="club-location-selected">موقعیت انتخاب شده</span> : <span className="club-location-unselected">انتخاب موقعیت الزامی است</span>}
      </div>

      <form className="club-location-search" onSubmit={searchPlace}>
        <label className="sr-only" htmlFor="club-location-search-input">جستجوی شهر یا آدرس</label>
        <input
          id="club-location-search-input"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="جستجوی شهر، خیابان یا مکان…"
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary" disabled={isSearching || !search.trim()}>
          {isSearching ? "در حال جستجو…" : "جستجو روی نقشه"}
        </button>
      </form>

      {searchResults.length > 0 ? (
        <div className="club-location-results" role="listbox" aria-label="نتایج جستجوی مکان">
          {searchResults.map((result, index) => (
            <button key={`${result.lat}-${result.lon}-${index}`} type="button" role="option" onClick={() => chooseResult(result)}>
              <span aria-hidden="true">⌖</span>
              <span>{result.display_name}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className="club-location-map-toolbar">
        <span>نقشه را با کشیدن حرکت بده</span>
        <div>
          <button type="button" onClick={() => setZoom((value) => Math.min(MAX_ZOOM, value + 1))} aria-label="بزرگ‌نمایی نقشه">+</button>
          <button type="button" onClick={() => setZoom((value) => Math.max(MIN_ZOOM, value - 1))} aria-label="کوچک‌نمایی نقشه">−</button>
        </div>
      </div>

      <div
        ref={mapRef}
        className={`club-location-map${dragRef.current ? " is-dragging" : ""}`}
        role="application"
        aria-label="نقشه انتخاب موقعیت باشگاه؛ نقشه را با ماوس یا انگشت حرکت دهید"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className="club-location-tiles" aria-hidden="true">
          {tileLayout.map((tile) => (
            // OpenStreetMap tiles are displayed directly; production traffic should use a provider plan with suitable SLA.
            <img
              key={tile.key}
              src={`https://tile.openstreetmap.org/${zoom}/${tile.x}/${tile.y}.png`}
              alt=""
              draggable={false}
              style={{ left: `calc(50% + ${tile.left}px)`, top: `calc(50% + ${tile.top}px)` }}
            />
          ))}
        </div>
        <div className="club-location-pin" aria-hidden="true">
          <span />
        </div>
        <div className="club-location-center-label">{hasSelection ? "محل باشگاه" : "مرکز انتخاب"}</div>
        <div className="club-location-attribution">
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
        </div>
      </div>

      <div className="club-location-coordinates" dir="ltr">
        <span>{hasSelection ? `${formatCoordinate(center.latitude)}, ${formatCoordinate(center.longitude)}` : "موقعیت هنوز انتخاب نشده"}</span>
        <button type="button" className="btn btn-ghost" onClick={useCurrentLocation} disabled={isLocating}>
          {isLocating ? "در حال دریافت موقعیت…" : "◎ موقعیت فعلی من"}
        </button>
      </div>

      <label className="field club-location-address">
        <span>آدرس قابل نمایش</span>
        <input value={address} onChange={(event) => onAddressChange(event.target.value)} placeholder="پس از تأیید موقعیت، آدرس اینجا نمایش داده می‌شود." maxLength={500} />
      </label>

      {feedback ? <p className="club-location-feedback" role="status">{feedback}</p> : null}
      <div className="club-location-confirm-row">
        <button type="button" className="btn btn-primary" onClick={() => void confirmLocation()} disabled={isConfirming || !hasSelection}>
          {isConfirming ? "در حال تأیید…" : "تأیید همین موقعیت"}
        </button>
        <p>موقعیت و نشانی برای نمایش باشگاه روی نقشه و جستجوی باشگاه‌های نزدیک ذخیره می‌شود.</p>
      </div>
    </section>
  );
}
