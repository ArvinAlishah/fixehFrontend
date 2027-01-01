export type ListingCard = {
  id: number;
  title: string;
  price: number;
  isNegotiable: boolean;
  cityName: string;
  mainImageUrl: string | null;
  publishedAt: string | null;
};

export type ListingDetail = {
  id: number;
  title: string;
  description: string | null;
  price: number;
  isNegotiable: boolean;
  cityName: string;
  address: string | null;
  areaSquareMeters: number | null;
  courtsCount: number | null;
  sharePercent: number | null;
  sellerName: string;
  imageUrls: string[];
  publishedAt: string | null;
  expiresAt: string | null;
};
