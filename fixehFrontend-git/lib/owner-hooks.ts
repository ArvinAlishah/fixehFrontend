import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { ClubDetail, CourtManage, RentalOwner, RentalOwnerDashboard } from "@/lib/types";

export const ownerKeys = {
  dashboard: proxyPath("rental-owner/dashboard"),
  profile: proxyPath("rental-owner/me"),
  club: (clubId: number) => proxyPath(`clubs/${clubId}`),
  courts: (clubId: number) => proxyPath(`clubs/${clubId}/courts`),
};

export function useOwnerDashboard() {
  return useSWR<RentalOwnerDashboard>(ownerKeys.dashboard, apiFetcher);
}

export function useOwnerProfile() {
  return useSWR<RentalOwner>(ownerKeys.profile, apiFetcher);
}

export function useManagedClub(clubId: number | null) {
  return useSWR<ClubDetail>(clubId === null ? null : ownerKeys.club(clubId), apiFetcher);
}

export function useClubCourts(clubId: number | null) {
  return useSWR<CourtManage[]>(clubId === null ? null : ownerKeys.courts(clubId), apiFetcher);
}
