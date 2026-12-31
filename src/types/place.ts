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

export interface GuidePlace extends Place {
  photoPath: string | null;
}

export interface GuideSummary {
  id: string;
  title: string;
  description: string | null;
  slug: string;
  coverPhotoUrl: string | null;
  isPublic: boolean;
}
