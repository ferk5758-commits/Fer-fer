import * as SQLite from 'expo-sqlite';
import type { Product, PriceWithStore, Favorite } from '@/types';

const db = SQLite.openDatabaseSync('price_scanner_offline.db');

/**
 * Offline-first cache. We mirror a subset of Supabase data locally so that
 * scanning, browsing recently-viewed products, and viewing favorites all
 * work without network access. Writes made offline (e.g. submitting a
 * price) are queued and flushed when connectivity returns.
 */
export function initDatabase(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS cached_products (
      id TEXT PRIMARY KEY,
      barcode TEXT,
      name TEXT NOT NULL,
      name_ar TEXT,
      name_fr TEXT,
      brand TEXT,
      image_url TEXT,
      category_id TEXT,
      unit TEXT,
      raw_json TEXT NOT NULL,
      cached_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cached_products_barcode ON cached_products (barcode);

    CREATE TABLE IF NOT EXISTS cached_prices (
      id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      store_id TEXT NOT NULL,
      price REAL NOT NULL,
      raw_json TEXT NOT NULL,
      cached_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_cached_prices_product ON cached_prices (product_id);

    CREATE TABLE IF NOT EXISTS cached_favorites (
      product_id TEXT PRIMARY KEY,
      raw_json TEXT NOT NULL,
      cached_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recent_scans (
      barcode TEXT PRIMARY KEY,
      product_id TEXT,
      scanned_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pending_price_submissions (
      local_id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      store_id TEXT NOT NULL,
      price REAL NOT NULL,
      photo_url TEXT,
      created_at INTEGER NOT NULL,
      synced INTEGER NOT NULL DEFAULT 0
    );
  `);
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------
export function cacheProduct(product: Product): void {
  db.runSync(
    `INSERT OR REPLACE INTO cached_products
      (id, barcode, name, name_ar, name_fr, brand, image_url, category_id, unit, raw_json, cached_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      product.id,
      product.barcode,
      product.name,
      product.name_ar,
      product.name_fr,
      product.brand,
      product.image_url,
      product.category_id,
      product.unit,
      JSON.stringify(product),
      Date.now(),
    ]
  );
}

export function getCachedProductByBarcode(barcode: string): Product | null {
  const row = db.getFirstSync<{ raw_json: string }>(
    `SELECT raw_json FROM cached_products WHERE barcode = ? LIMIT 1`,
    [barcode]
  );
  return row ? (JSON.parse(row.raw_json) as Product) : null;
}

export function searchCachedProducts(query: string): Product[] {
  const rows = db.getAllSync<{ raw_json: string }>(
    `SELECT raw_json FROM cached_products
     WHERE name LIKE ? OR name_ar LIKE ? OR name_fr LIKE ? OR brand LIKE ?
     ORDER BY cached_at DESC LIMIT 50`,
    [`%${query}%`, `%${query}%`, `%${query}%`, `%${query}%`]
  );
  return rows.map((r) => JSON.parse(r.raw_json) as Product);
}

// ---------------------------------------------------------------------------
// Prices
// ---------------------------------------------------------------------------
export function cachePrices(productId: string, prices: PriceWithStore[]): void {
  const now = Date.now();
  db.withTransactionSync(() => {
    for (const price of prices) {
      db.runSync(
        `INSERT OR REPLACE INTO cached_prices (id, product_id, store_id, price, raw_json, cached_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [price.id, productId, price.store_id, price.price, JSON.stringify(price), now]
      );
    }
  });
}

export function getCachedPrices(productId: string): PriceWithStore[] {
  const rows = db.getAllSync<{ raw_json: string }>(
    `SELECT raw_json FROM cached_prices WHERE product_id = ? ORDER BY price ASC`,
    [productId]
  );
  return rows.map((r) => JSON.parse(r.raw_json) as PriceWithStore);
}

// ---------------------------------------------------------------------------
// Favorites
// ---------------------------------------------------------------------------
export function cacheFavorites(favorites: Favorite[]): void {
  const now = Date.now();
  db.withTransactionSync(() => {
    db.runSync(`DELETE FROM cached_favorites`);
    for (const fav of favorites) {
      db.runSync(
        `INSERT OR REPLACE INTO cached_favorites (product_id, raw_json, cached_at) VALUES (?, ?, ?)`,
        [fav.product_id, JSON.stringify(fav), now]
      );
    }
  });
}

export function getCachedFavorites(): Favorite[] {
  const rows = db.getAllSync<{ raw_json: string }>(
    `SELECT raw_json FROM cached_favorites ORDER BY cached_at DESC`
  );
  return rows.map((r) => JSON.parse(r.raw_json) as Favorite);
}

// ---------------------------------------------------------------------------
// Recent scans
// ---------------------------------------------------------------------------
export function recordScan(barcode: string, productId: string | null): void {
  db.runSync(
    `INSERT OR REPLACE INTO recent_scans (barcode, product_id, scanned_at) VALUES (?, ?, ?)`,
    [barcode, productId, Date.now()]
  );
}

export function getRecentScans(limit = 20): { barcode: string; product_id: string | null; scanned_at: number }[] {
  return db.getAllSync(
    `SELECT barcode, product_id, scanned_at FROM recent_scans ORDER BY scanned_at DESC LIMIT ?`,
    [limit]
  );
}

// ---------------------------------------------------------------------------
// Pending (offline) price submissions queue
// ---------------------------------------------------------------------------
export function queuePriceSubmission(entry: {
  localId: string;
  productId: string;
  storeId: string;
  price: number;
  photoUrl?: string | null;
}): void {
  db.runSync(
    `INSERT INTO pending_price_submissions (local_id, product_id, store_id, price, photo_url, created_at, synced)
     VALUES (?, ?, ?, ?, ?, ?, 0)`,
    [entry.localId, entry.productId, entry.storeId, entry.price, entry.photoUrl ?? null, Date.now()]
  );
}

export function getPendingSubmissions(): {
  local_id: string;
  product_id: string;
  store_id: string;
  price: number;
  photo_url: string | null;
  created_at: number;
}[] {
  return db.getAllSync(`SELECT * FROM pending_price_submissions WHERE synced = 0 ORDER BY created_at ASC`);
}

export function markSubmissionSynced(localId: string): void {
  db.runSync(`UPDATE pending_price_submissions SET synced = 1 WHERE local_id = ?`, [localId]);
}

export function clearSyncedSubmissions(): void {
  db.runSync(`DELETE FROM pending_price_submissions WHERE synced = 1`);
}
