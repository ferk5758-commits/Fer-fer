export type UserRole = 'user' | 'moderator' | 'admin';
export type PriceStatus = 'pending' | 'approved' | 'rejected';
export type ReportEntityType = 'price' | 'product' | 'store' | 'user';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';
export type NotificationType =
  | 'price_drop'
  | 'price_approved'
  | 'price_rejected'
  | 'system'
  | 'nearby_deal';
export type AppLanguage = 'ar' | 'fr' | 'en';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  role: UserRole;
  reputation_score: number;
  is_banned: boolean;
  language: AppLanguage;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  name_ar: string;
  name_fr: string;
  name_en: string;
  icon: string;
  parent_id: string | null;
  created_at: string;
}

export interface Product {
  id: string;
  barcode: string | null;
  name: string;
  name_ar: string | null;
  name_fr: string | null;
  brand: string | null;
  category_id: string | null;
  image_url: string | null;
  unit: string;
  unit_size: number | null;
  description: string | null;
  created_by: string | null;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  // joined fields (optional, populated by client queries)
  category?: Category;
  lowest_price?: PriceWithStore;
}

export interface Store {
  id: string;
  name: string;
  chain: string | null;
  address: string | null;
  city: string | null;
  governorate: string | null;
  latitude: number;
  longitude: number;
  phone: string | null;
  opening_hours: Record<string, string> | null;
  created_by: string | null;
  is_verified: boolean;
  created_at: string;
  distance_km?: number;
}

export interface Price {
  id: string;
  product_id: string;
  store_id: string;
  price: number;
  currency: string;
  submitted_by: string | null;
  status: PriceStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  photo_url: string | null;
  upvotes: number;
  downvotes: number;
  created_at: string;
}

export interface PriceWithStore extends Price {
  store?: Store;
}

export interface PriceWithProduct extends Price {
  product?: Product;
  submitter?: Pick<Profile, 'id' | 'full_name' | 'avatar_url'>;
}

export interface PriceHistoryEntry {
  id: string;
  product_id: string;
  store_id: string;
  price: number;
  currency: string;
  recorded_at: string;
}

export interface Favorite {
  id: string;
  user_id: string;
  product_id: string;
  target_price: number | null;
  created_at: string;
  product?: Product;
}

export interface Report {
  id: string;
  reported_by: string | null;
  entity_type: ReportEntityType;
  entity_id: string;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolved_by: string | null;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: NotificationType;
  data: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}
