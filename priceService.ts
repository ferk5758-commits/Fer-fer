import { supabase } from './supabase';
import * as offlineDb from '@/database/offlineDb';
import * as Network from 'expo-network';
import type { Price, PriceWithStore, PriceHistoryEntry, PriceWithProduct } from '@/types';

/** All APPROVED prices for a product, cheapest first, with store info joined. */
export async function getPricesForProduct(productId: string): Promise<PriceWithStore[]> {
  const netState = await Network.getNetworkStateAsync();

  if (netState.isConnected) {
    const { data, error } = await supabase
      .from('prices')
      .select('*, store:stores(*)')
      .eq('product_id', productId)
      .eq('status', 'approved')
      .order('price', { ascending: true });

    if (!error && data) {
      offlineDb.cachePrices(productId, data as PriceWithStore[]);
      return data as PriceWithStore[];
    }
    console.warn('[prices] network fetch failed, using cache', error?.message);
  }

  return offlineDb.getCachedPrices(productId);
}

export async function getPriceHistory(productId: string, storeId?: string): Promise<PriceHistoryEntry[]> {
  let q = supabase
    .from('price_history')
    .select('*')
    .eq('product_id', productId)
    .order('recorded_at', { ascending: true });

  if (storeId) q = q.eq('store_id', storeId);

  const { data, error } = await q;
  if (error) {
    console.warn('[prices] history fetch error', error.message);
    return [];
  }
  return (data as PriceHistoryEntry[]) ?? [];
}

export interface SubmitPriceInput {
  productId: string;
  storeId: string;
  price: number;
  photoUrl?: string | null;
}

/**
 * Submit a community price. If offline, the submission is queued locally
 * and will sync automatically next time syncPendingSubmissions() runs
 * (call this on app foreground / network reconnect).
 */
export async function submitPrice(input: SubmitPriceInput, userId: string): Promise<Price | null> {
  const netState = await Network.getNetworkStateAsync();

  if (!netState.isConnected) {
    offlineDb.queuePriceSubmission({
      localId: `local_${Date.now()}_${Math.random().toString(36).slice(2)}`,
      productId: input.productId,
      storeId: input.storeId,
      price: input.price,
      photoUrl: input.photoUrl,
    });
    return null; // queued, not yet a server record
  }

  const { data, error } = await supabase
    .from('prices')
    .insert({
      product_id: input.productId,
      store_id: input.storeId,
      price: input.price,
      photo_url: input.photoUrl ?? null,
      submitted_by: userId,
      status: 'pending',
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return data as Price;
}

/** Flush any price submissions made while offline. Safe to call repeatedly. */
export async function syncPendingSubmissions(userId: string): Promise<number> {
  const netState = await Network.getNetworkStateAsync();
  if (!netState.isConnected) return 0;

  const pending = offlineDb.getPendingSubmissions();
  let synced = 0;

  for (const item of pending) {
    const { error } = await supabase.from('prices').insert({
      product_id: item.product_id,
      store_id: item.store_id,
      price: item.price,
      photo_url: item.photo_url,
      submitted_by: userId,
      status: 'pending',
    });

    if (!error) {
      offlineDb.markSubmissionSynced(item.local_id);
      synced += 1;
    } else {
      console.warn('[prices] sync failed for', item.local_id, error.message);
    }
  }

  offlineDb.clearSyncedSubmissions();
  return synced;
}

// ---------------------------------------------------------------------------
// Admin / moderation
// ---------------------------------------------------------------------------
export async function getPendingPrices(): Promise<PriceWithProduct[]> {
  const { data, error } = await supabase
    .from('prices')
    .select('*, product:products(*), submitter:profiles!prices_submitted_by_fkey(id, full_name, avatar_url)')
    .eq('status', 'pending')
    .order('created_at', { ascending: true });

  if (error) {
    console.warn('[admin] getPendingPrices error', error.message);
    return [];
  }
  return (data as unknown as PriceWithProduct[]) ?? [];
}

export async function approvePrice(priceId: string, reviewerId: string): Promise<void> {
  const { error } = await supabase
    .from('prices')
    .update({ status: 'approved', reviewed_by: reviewerId, reviewed_at: new Date().toISOString() })
    .eq('id', priceId);
  if (error) throw new Error(error.message);
}

export async function rejectPrice(priceId: string, reviewerId: string, reason: string): Promise<void> {
  const { error } = await supabase
    .from('prices')
    .update({
      status: 'rejected',
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
      rejection_reason: reason,
    })
    .eq('id', priceId);
  if (error) throw new Error(error.message);
}
