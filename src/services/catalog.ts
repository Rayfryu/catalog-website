import { STORE_CONFIG } from '@/src/config/store';
import { getSupabase } from '@/src/lib/supabase';
import { sortPackages } from '@/src/lib/format';
import type { Category, ProductWithRelations, Promo } from '@/src/types/database';

export async function fetchCategories(): Promise<Category[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, sort_order, created_at')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });

  if (error) {
    throw new Error(error.message || 'Gagal memuat kategori.');
  }
  return (data ?? []) as Category[];
}

export async function fetchVisibleProducts(): Promise<ProductWithRelations[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(
      `
        id,
        category_id,
        name,
        slug,
        description,
        terms,
        logo_url,
        logo_path,
        is_visible,
        in_stock,
        created_at,
        updated_at,
        categories ( id, name, slug ),
        packages ( id, product_id, type, duration, price, sort_order, created_at )
      `
    )
    .eq('is_visible', true)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Gagal memuat katalog produk.');
  }

  return ((data ?? []) as unknown as ProductWithRelations[]).map((product) => ({
    ...product,
    packages: sortPackages(product.packages ?? []),
  }));
}

export async function fetchProductBySlug(slug: string): Promise<ProductWithRelations | null> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(
      `
        id,
        category_id,
        name,
        slug,
        description,
        terms,
        logo_url,
        logo_path,
        is_visible,
        in_stock,
        created_at,
        updated_at,
        categories ( id, name, slug ),
        packages ( id, product_id, type, duration, price, sort_order, created_at )
      `
    )
    .eq('slug', slug)
    .eq('is_visible', true)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || 'Gagal memuat detail produk.');
  }

  if (!data) return null;

  const product = data as unknown as ProductWithRelations;
  return {
    ...product,
    packages: sortPackages(product.packages ?? []),
  };
}

export async function fetchWhatsappNumber(): Promise<string> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('settings')
    .select('whatsapp_number')
    .eq('id', 1)
    .maybeSingle();

  if (error || !data?.whatsapp_number) {
    return STORE_CONFIG.defaultWhatsappNumber;
  }

  return data.whatsapp_number;
}

export async function fetchRelatedProducts(
  categoryId: string | null,
  excludeProductId: string,
  limit = 4
): Promise<ProductWithRelations[]> {
  if (!categoryId) return [];
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('products')
    .select(
      `
        id,
        category_id,
        name,
        slug,
        description,
        terms,
        logo_url,
        logo_path,
        is_visible,
        in_stock,
        created_at,
        updated_at,
        categories ( id, name, slug ),
        packages ( id, product_id, type, duration, price, sort_order, created_at )
      `
    )
    .eq('is_visible', true)
    .eq('category_id', categoryId)
    .neq('id', excludeProductId)
    .order('in_stock', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    return [];
  }

  return ((data ?? []) as unknown as ProductWithRelations[]).map((product) => ({
    ...product,
    packages: sortPackages(product.packages ?? []),
  }));
}

function getTodayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Ambil daftar promo aktif yang belum melewati tanggal berlaku.
 * Jika tabel public.promos belum dijalankan di Supabase, kembalikan array kosong agar katalog tetap berjalan.
 */
export async function fetchActivePromos(): Promise<Promo[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('promos')
    .select(
      'id, title, subtitle, highlight_label, promo_code, cta_label, cta_url, image_url, image_path, is_active, sort_order, valid_until, created_at, updated_at'
    )
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    return [];
  }

  const today = getTodayLocalIso();
  return ((data ?? []) as Promo[]).filter(
    (promo) => promo.is_active && (!promo.valid_until || promo.valid_until >= today)
  );
}
