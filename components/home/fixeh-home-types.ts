export type HomeSportKey = string;

export type HomeCityOption = {
  id: string;
  name: string;
  backendId: number | null;
};

export type HomeSportTab = {
  key: HomeSportKey;
  label: string;
  count: number;
  sportId: number | null;
  iconUrl: string | null;
};

export type HomeCourtCard = {
  id: string;
  courtId: number;
  clubId: number;
  sportKey: HomeSportKey;
  sportId: number | null;
  sportName: string;
  name: string;
  clubName: string;
  clubHref: string;
  cityName: string;
  isIndoor: boolean;
  rating: number;
  pricePerHour: number;
  features: string[];
  href: string;
  imageUrl: string | null;
};

export type HomeOpenMatchCard = {
  id: string;
  dayOffset: number | null;
  dayLabel: string;
  dateKey: string | null;
  time24: string | null;
  clubName: string;
  cityName: string;
  levelLabel: string;
  sharePerPlayer: number;
  filled: number;
  capacity: number;
  remaining: number;
  playerInitials: string[];
  href: string;
};

export type HomeClubCard = {
  id: string;
  name: string;
  cityName: string;
  amenity: string;
  href: string;
  imageUrl: string | null;
};

export type HomeTournamentCard = {
  id: string;
  title: string;
  clubName: string;
  cityName: string;
  startLabel: string;
  entryFee: number;
  statusLabel: string;
  href: string;
  imageUrl: string | null;
};

export type FixehHomeData = {
  courts: HomeCourtCard[];
  openMatches: HomeOpenMatchCard[];
  clubs: HomeClubCard[];
  cities: HomeCityOption[];
  sportTabs: HomeSportTab[];
  tournaments: HomeTournamentCard[];
};
