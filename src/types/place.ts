export interface Place {
  id: string;
  guideId: string;
  name: string;
  address: string | null;
  notes: string | null;
  rating: number | null;
  category: string | null;
  sortOrder: number;
  latitude: number;
  longitude: number;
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
