export type Paged<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
};

export type Province = { id: number; name: string };
export type City = { id: number; name: string; provinceId: number };

export type Sport = {
  id: number;
  name: string;
  slug: string;
  iconUrl: string | null;
  displayOrder: number;
  courtsCount: number;
};

export type AdminSportRow = {
  id: number;
  name: string;
  slug: string;
  iconUrl: string | null;
  displayOrder: number;
  isActive: boolean;
  courtsCount: number;
};

export type AdminCourtRow = {
  id: number;
  clubId: number;
  clubName: string;
  cityName: string;
  name: string;
  description: string | null;
  features: string[];
  sportId: number;
  sportName: string;
  isIndoor: boolean;
  hourlyRate: number;
  minimumBookingPayment: number;
  isActive: boolean;
  upcomingBookings: number;
};

export type ClubImage = {
  imageUrl: string;
  isMain: boolean;
  displayOrder: number;
};

export type ClubListItem = {
  id: number;
  name: string;
  cityId: number;
  cityName: string;
  coverImageUrl: string | null;
  averageRating: number;
  ratingCount: number;
  courtsCount: number;
};

export type FeaturedClub = {
  id: number;
  name: string;
  cityName: string;
  coverImageUrl: string | null;
  averageRating: number;
  ratingCount: number;
  courtsCount: number;
  minHourlyRate: number | null;
  tags: string[];
  isFeatured: boolean;
};

export type FeaturedCourt = {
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
  sportId: number;
  sportName: string;
  isIndoor: boolean;
};

export type CourtSummary = {
  id: number;
  name: string;
  hourlyRate: number;
  features: string[];
  sportId: number;
  sportName: string;
  isIndoor: boolean;
};

export type ClubDetail = {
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
  status: number;
  images: ClubImage[];
  courts: CourtSummary[];
  tags: string[];
};

export type Review = {
  playerName: string;
  playerAvatarUrl: string | null;
  rating: number;
  comment: string | null;
};

export type CourtDetail = {
  card: FeaturedCourt;
  description: string | null;
  minimumBookingPayment: number;
  images: ClubImage[];
  reviews: Review[];
};

export type HomeOpenMatchCardDto = {
  id: number;
  title: string;
  startAt: string | null;
  endAt?: string | null;
  cityId?: number | null;
  cityName: string | null;
  clubId?: number | null;
  clubName: string | null;
  capacity: number;
  acceptedCount: number;
  freeSpots: number;
  pricePerPlayer: number | null;
  costSplitType?: number | string;
  minSkillLevel?: number | string | null;
  maxSkillLevel?: number | string | null;
  requiredGender?: number | string | null;
  creatorName?: string;
  creatorAvatarUrl?: string | null;
  creatorRating?: number;
  participantAvatars?: string[];
};

export type HomeData = {
  courts: FeaturedCourt[];
  clubs: FeaturedClub[];
  openMatches?: HomeOpenMatchCardDto[];
  tournaments?: unknown[];
};

export type DaySummary = {
  date: string;
  freeSlots: number;
  minPrice: number | null;
};

export type Slot = {
  startTime: string;
  endTime: string;
  price: number;
  available: boolean;
};

export type BookingExtra = {
  name: string;
  quantity: number;
  totalPrice: number;
};

export type Booking = {
  id: number;
  courtId: number;
  courtName: string;
  clubId: number;
  clubName: string;
  startTime: string;
  endTime: string;
  paymentMode: number;
  status: number;
  totalPrice: number;
  minimumRequiredPayment: number;
  paidByBooker: number;
  holdExpiresAt: string;
  confirmedAt: string | null;
  matchId: number | null;
  bookerName: string;
  extras: BookingExtra[];
};

export type PayResult = {
  status: string;
  paidNow: number;
  remainingForGateway: number;
  redirectUrl: string | null;
  paymentId: number | null;
};

export type CancelResult = { refunded: number };

export type LoginResponse = {
  requiresRoleSelection: boolean;
  ticket: string | null;
  accessToken: string | null;
  expiresAt: string | null;
  role: string | null;
  roles: string[];
};

export type RentalOwner = {
  id: number;
  userId: number;
  businessName: string;
  description: string | null;
  contactNumber: string;
  isVerified: boolean;
  clubId: number | null;
  clubName: string | null;
  clubStatus: number | null;
};

export type RentalOwnerDashboard = {
  clubId: number | null;
  clubName: string | null;
  clubStatus: number | null;
  courtsCount: number;
  todayBookings: number;
  next7DaysBookings: number;
  pendingPayments: number;
  monthRevenue: number;
  monthCommission: number;
  monthNet: number;
  averageRating: number;
  ratingCount: number;
  activeMatchesAtClub: number;
  upcomingTournaments: number;
};

export type CourtManage = {
  id: number;
  clubId: number;
  name: string;
  description: string | null;
  hourlyRate: number;
  minimumBookingPayment: number;
  features: string[];
  averageRating: number;
  ratingCount: number;
  images: ClubImage[];
  sportId: number;
  sportName: string;
  isIndoor: boolean;
};

export type AuthClientResponse = {
  requiresRoleSelection: boolean;
  ticket?: string | null;
  role?: string | null;
  roles: string[];
};

// ---------- اسلایدر صفحه‌ی اصلی ----------
export type HomeSlide = {
  id: number;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  linkUrl: string | null;
  buttonText: string | null;
};

export type AdminHomeSlide = {
  id: number;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  linkUrl: string | null;
  buttonText: string | null;
  displayOrder: number;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
};

export type HomeSlideUpsert = {
  title: string;
  subtitle?: string | null;
  imageUrl: string;
  linkUrl?: string | null;
  buttonText?: string | null;
  displayOrder: number;
  isActive: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
};

// ---------- کلید هوش مصنوعی (پنل ادمین) ----------
export type AiScopeInfo = { scope: string; label: string; kind: string; description: string };
export type AiGrantInfo = { scope: string; mode: number };
export type AiKey = {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt: string | null;
  isEffective: boolean;
  isRevoked: boolean;
  scopes: AiGrantInfo[];
};
export type AiKeyCreated = { key: string; info: AiKey };
export type AiApproval = {
  id: number;
  keyId: number;
  keyName: string;
  action: string;
  actionLabel: string;
  targetId: number;
  reason: string;
  status: number;
  createdAt: string;
  expiresAt: string;
  resultMessage: string | null;
};
