import { supabase } from './supabase';

export interface AdminStats {
  totalUsers: number;
  totalProducts: number;
  totalPrices: number;
  pendingPrices: number;
  pendingReports: number;
  totalStores: number;
}

async function countRows(table: string, filters?: Record<string, string>): Promise<number> {
  let query = supabase.from(table).select('*', { count: 'exact', head: true });
  if (filters) {
    for (const [key, value] of Object.entries(filters)) {
      query = query.eq(key, value);
    }
  }
  const { count, error } = await query;
  if (error) {
    console.warn(`[admin] countRows(${table}) error`, error.message);
    return 0;
  }
  return count ?? 0;
}

export async function getAdminStats(): Promise<AdminStats> {
  const [totalUsers, totalProducts, totalPrices, pendingPrices, pendingReports, totalStores] = await Promise.all([
    countRows('profiles'),
    countRows('products'),
    countRows('prices'),
    countRows('prices', { status: 'pending' }),
    countRows('reports', { status: 'open' }),
    countRows('stores'),
  ]);

  return { totalUsers, totalProducts, totalPrices, pendingPrices, pendingReports, totalStores };
}
