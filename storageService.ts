import { supabase } from './supabase';
import * as FileSystem from 'expo-file-system';
import { decode } from 'base64-arraybuffer';

const PRICE_PHOTOS_BUCKET = 'price-photos';
const PRODUCT_PHOTOS_BUCKET = 'product-photos';

async function uploadLocalFile(bucket: string, localUri: string, pathPrefix: string): Promise<string> {
  const base64 = await FileSystem.readAsStringAsync(localUri, { encoding: FileSystem.EncodingType.Base64 });
  const ext = localUri.split('.').pop()?.toLowerCase() ?? 'jpg';
  const path = `${pathPrefix}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage.from(bucket).upload(path, decode(base64), {
    contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/** Upload a price-proof photo (photo of the price tag) and return its public URL. */
export async function uploadPricePhoto(localUri: string, userId: string): Promise<string> {
  return uploadLocalFile(PRICE_PHOTOS_BUCKET, localUri, userId);
}

/** Upload a product photo and return its public URL. */
export async function uploadProductPhoto(localUri: string, userId: string): Promise<string> {
  return uploadLocalFile(PRODUCT_PHOTOS_BUCKET, localUri, userId);
}
