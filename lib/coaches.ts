export type CoachCard = {
  id: number; name: string; avatarUrl: string | null; specialization: string; experienceYears: number;
  hourlyRate: number; averageRating: number; reviewCount: number; totalStudents: number; cityName: string | null;
};
export type CoachSlot = { id: number; startAt: string; endAt: string };
export type CoachDetail = {
  card: CoachCard; biography: string | null; isStudent: boolean; slots: CoachSlot[];
  reviews: { playerName: string; playerAvatarUrl: string | null; rating: number; comment: string | null }[];
};
export type CoachMe = {
  id: number; experienceYears: number; specialization: string; biography: string | null; hourlyRate: number;
  isVerified: boolean; isActive: boolean; totalStudents: number; averageRating: number; slots: CoachSlot[];
};
export type CoachStudent = { playerProfileId: number; name: string; avatarUrl: string | null; totalPracticeHours: number; enrollmentDate: string };
export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };
