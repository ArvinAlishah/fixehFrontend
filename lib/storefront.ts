import type { Product } from "./store";
import type { ClubImage, Review } from "./types";

export type StorefrontClub = {
  id: number;
  name: string;
  description: string | null;
  establishmentYear: number;
  cityId: number;
  cityName: string;
  address: string | null;
  phoneNumber: string | null;
  latitude: number | null;
  longitude: number | null;
  averageRating: number;
  ratingCount: number;
  ownerBusinessName: string | null;
  status: number;
  images: ClubImage[];
  tags: string[];
};

export type StorefrontCourt = {
  id: number;
  name: string;
  clubId: number;
  clubName: string;
  cityName: string;
  imageUrl: string | null;
  hourlyRate: number;
  averageRating: number;
  ratingCount: number;
  features: string[];
  isFeatured: boolean;
  sportId?: number;
  sportName?: string;
  isIndoor?: boolean;
};

export type StorefrontTournament = {
  id: number;
  clubId: number;
  clubName: string;
  cityName: string;
  title: string;
  bannerUrl: string | null;
  format: number;
  status: number;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  entryFee: number;
  prizeDescription: string | null;
  teamsCount: number;
  maxTeams: number;
};

export type StorefrontOpenMatch = {
  id: number;
  title: string;
  startAt: string | null;
  endAt: string | null;
  cityName: string | null;
  clubName: string | null;
  capacity: number;
  acceptedCount: number;
  freeSpots: number;
  pricePerPlayer: number | null;
  creatorName: string;
  creatorAvatarUrl: string | null;
  creatorRating: number;
  participantAvatars: string[];
};

export type ClubStorefront = {
  club: StorefrontClub;
  courts: StorefrontCourt[];
  tournaments: StorefrontTournament[];
  openMatches: StorefrontOpenMatch[];
  reviews: Review[];
  products: Product[];
};
