import { supabase } from './supabase';
import * as offlineDb from '@/database/offlineDb';
import * as Network from 'expo-network';
import type { Product } from '@/types';

/** Fetch a product by barcode. Tries network first, falls back to SQLite cache offline. */
export async function getProductByBarcode(barcode: string): Promise<Product | null> {
  const netState = await Network.getNetworkStateAsync();

  if (netState.isConnected) {
    const { data, error } = await supabase
      .from('products')
      .select('*, category:categories(*)')
      .eq('barcode', barcode)
      .maybeSingle();

    if (!error && data) {
      offlineDb.cacheProduct(data as Product);
      return data as Product;
    }
    if (error) {
      console.warn('[products] network lookup failed, falling back to cache', error.message);
    }
  }

  return offlineDb.getCachedProductByBarcode(barcode);
}

export async function getProductById(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*)')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.warn('[products] getProductById error', error.message);
    return null;
  }
  if (data) offlineDb.cacheProduct(data as Product);
  return data as Product | null;
}

export interface CreateProductInput {
  barcode?: string | null;
  name: string;
  name_ar?: string;
  name_fr?: string;
  brand?: string;
  category_id?: string | null;
  image_url?: string | null;
  unit?: string;
  unit_size?: number | null;
  description?: string | null;
}

export async function createProduct(input: CreateProductInput, userId: string): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .insert({ ...input, created_by: userId })
    .select('*, category:categories(*)')
    .single();

  if (error) throw new Error(error.message);
  offlineDb.cacheProduct(data as Product);
  return data as Product;
}

/** Full text + fuzzy search across product name/brand (Arabic, French, English). */
export async function searchProducts(query: string): Promise<Product[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const netState = await Network.getNetworkStateAsync();
  if (!netState.isConnected) {
    return offlineDb.searchCachedProducts(trimmed);
  }

  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*)')
    .or(
      `name.ilike.%${trimmed}%,name_ar.ilike.%${trimmed}%,name_fr.ilike.%${trimmed}%,brand.ilike.%${trimmed}%`
    )
    .limit(30);

  if (error) {
    console.warn('[products] search error, falling back to cache', error.message);
    return offlineDb.searchCachedProducts(trimmed);
  }

  data?.forEach((p) => offlineDb.cacheProduct(p as Product));
  return (data as Product[]) ?? [];
}

export async function listProductsByCategory(categoryId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*, category:categories(*)')
    .eq('category_id', categoryId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.warn('[products] listByCategory error', error.message);
    return [];
  }
  return (data as Product[]) ?? [];
}

export async function listCategories() {
  const { data, error } = await supabase.from('categories').select('*').order('name_ar');
  if (error) {
    console.warn('[categories] list error', error.message);
    return [];
  }
  return data ?? [];
}
