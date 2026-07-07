import { supabase } from './supabase';
import * as offlineDb from '@/database/offlineDb';
import type { Favorite } from '@/types';

export async function getFavorites(userId: string): Promise<Favorite[]> {
  const { data, error } = await supabase
    .from('favorites')
    .select('*, product:products(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[favorites] fetch error, using cache', error.message);
    return offlineDb.getCachedFavorites();
  }

  offlineDb.cacheFavorites(data as Favorite[]);
  return (data as Favorite[]) ?? [];
}

export async function isFavorite(userId: string, productId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('favorites')
    .select('id')
    .eq('user_id', userId)
    .eq('product_id', productId)
    .maybeSingle();
  if (error) return false;
  return !!data;
}

export async function addFavorite(userId: string, productId: string, targetPrice?: number): Promise<void> {
  const { error } = await supabase
    .from('favorites')
    .insert({ user_id: userId, product_id: productId, target_price: targetPrice ?? null });
  if (error) throw new Error(error.message);
}

export async function removeFavorite(userId: string, productId: string): Promise<void> {
  const { error } = await supabase
    .from('favorites')
    .delete()
    .eq('user_id', userId)
    .eq('product_id', productId);
  if (error) throw new Error(error.message);
}

export async function updateFavoriteTargetPrice(
  userId: string,
  productId: string,
  targetPrice: number | null
): Promise<void> {
  const { error } = await supabase
    .from('favorites')
    .update({ target_price: targetPrice })
    .eq('user_id', userId)
    .eq('product_id', productId);
  if (error) throw new Error(error.message);
}
