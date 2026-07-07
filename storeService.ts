import { supabase } from './supabase';
import type { Store } from '@/types';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Fetch all stores and compute distance client-side (fine at Tunisia-country scale on free tier). */
export async function getNearbyStores(
  latitude: number,
  longitude: number,
  radiusKm = 15
): Promise<Store[]> {
  const { data, error } = await supabase.from('stores').select('*');
  if (error) {
    console.warn('[stores] getNearbyStores error', error.message);
    return [];
  }

  const withDistance = (data as Store[]).map((s) => ({
    ...s,
    distance_km: haversineKm(latitude, longitude, s.latitude, s.longitude),
  }));

  return withDistance
    .filter((s) => s.distance_km! <= radiusKm)
    .sort((a, b) => a.distance_km! - b.distance_km!);
}

export async function getStoreById(id: string): Promise<Store | null> {
  const { data, error } = await supabase.from('stores').select('*').eq('id', id).maybeSingle();
  if (error) {
    console.warn('[stores] getStoreById error', error.message);
    return null;
  }
  return data as Store | null;
}

export interface CreateStoreInput {
  name: string;
  chain?: string;
  address?: string;
  city?: string;
  governorate?: string;
  latitude: number;
  longitude: number;
  phone?: string;
}

export async function createStore(input: CreateStoreInput, userId: string): Promise<Store> {
  const { data, error } = await supabase
    .from('stores')
    .insert({ ...input, created_by: userId })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as Store;
}

export async function searchStoresByName(query: string): Promise<Store[]> {
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .or(`name.ilike.%${query}%,chain.ilike.%${query}%,city.ilike.%${query}%`)
    .limit(30);
  if (error) {
    console.warn('[stores] search error', error.message);
    return [];
  }
  return (data as Store[]) ?? [];
}
