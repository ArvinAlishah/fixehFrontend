"use client";

import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { City, Province } from "@/lib/types";

type CityPickerProps = {
  idPrefix: string;
  provinceId: number | null;
  cityId: number | null;
  onProvinceChange: (provinceId: number | null) => void;
  onCityChange: (cityId: number | null) => void;
  provinceEmptyLabel?: string;
  cityEmptyLabel?: string;
  required?: boolean;
};

function parseOptionalId(value: string): number | null {
  return value === "" ? null : Number(value);
}

export function CityPicker({
  idPrefix,
  provinceId,
  cityId,
  onProvinceChange,
  onCityChange,
  provinceEmptyLabel = "انتخاب استان",
  cityEmptyLabel = "انتخاب شهر",
  required = false,
}: CityPickerProps) {
  const { data: provinces, isLoading: isProvincesLoading } = useSWR<Province[]>(
    proxyPath("locations/provinces"),
    apiFetcher,
  );
  const { data: cities, isLoading: isCitiesLoading } = useSWR<City[]>(
    provinceId === null ? null : proxyPath(`locations/provinces/${provinceId}/cities`),
    apiFetcher,
  );

  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-province`}>استان</label>
        <select
          id={`${idPrefix}-province`}
          required={required}
          disabled={isProvincesLoading}
          value={provinceId ?? ""}
          onChange={(event) => onProvinceChange(parseOptionalId(event.target.value))}
        >
          <option value="">{provinceEmptyLabel}</option>
          {provinces?.map((province) => (
            <option key={province.id} value={province.id}>
              {province.name}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor={`${idPrefix}-city`}>شهر</label>
        <select
          id={`${idPrefix}-city`}
          required={required}
          disabled={provinceId === null || isCitiesLoading}
          value={cityId ?? ""}
          onChange={(event) => onCityChange(parseOptionalId(event.target.value))}
        >
          <option value="">{cityEmptyLabel}</option>
          {cities?.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
