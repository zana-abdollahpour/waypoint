export interface Place {
  id: string;
  guideId: string;
  name: string;
  address: string | null;
  notes: string | null;
  rating: number | null;
  category: string | null;
  sortOrder: number;
  lat: number;
  lng: number;
}

export interface NearbyPlace extends Place {
  distanceMeters: number;
}

export interface BoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface PhotoRecord {
  id: string;
  caption: string | null;
  sortOrder: number;
}

export interface SignedPhoto extends PhotoRecord {
  url: string;
  expiresAt: number;
}

export interface GuidePlaceRecord extends Place {
  photos: PhotoRecord[];
}

export interface GuidePlace extends Place {
  photos: SignedPhoto[];
}

export interface GuideRecord {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  coverPhotoId: string | null;
  isPublic: boolean;
}

export interface SignedPhotoLink {
  url: string;
  expiresAt: number;
}

export interface GuideSummary {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  coverPhoto: (SignedPhotoLink & { id: string }) | null;
  isPublic: boolean;
}
