import { STORE_CONFIG } from '@/src/config/store';
import { getSupabase } from '@/src/lib/supabase';
import { isValidWhatsappNumber, normalizeWhatsappNumber, sortPackages } from '@/src/lib/format';
import type {
  Category,
  ProductFormValues,
  ProductWithRelations,
  Promo,
  PromoFormValues,
  SaleFormValues,
  SaleRecord,
} from '@/src/types/database';

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * Verifikasi apakah user saat ini sudah login DAN terdaftar di tabel admins.
 */
export async function verifyCurrentAdmin(): Promise<{ isAdmin: boolean; email: string | null }> {
  const supabase = getSupabase();
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();

  if (sessionError || !sessionData.session?.user) {
    return { isAdmin: false, email: null };
  }

  const user = sessionData.session.user;
  const { data: adminRow, error: adminError } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (adminError || !adminRow) {
    return { isAdmin: false, email: user.email ?? null };
  }

  return { isAdmin: true, email: user.email ?? null };
}

export async function signInAdmin(email: string, password: string): Promise<void> {
  const supabase = getSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password,
  });

  if (error || !data.user) {
    throw new Error('Email atau kata sandi tidak sesuai.');
  }

  const { data: adminRow, error: adminError } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', data.user.id)
    .maybeSingle();

  if (adminError) {
    await supabase.auth.signOut();
    throw new Error(
      `Gagal memverifikasi akses admin (${adminError.message}). Pastikan supabase/schema.sql sudah dijalankan.`
    );
  }

  if (!adminRow) {
    await supabase.auth.signOut();
    throw new Error(
      `Akun ${data.user.email ?? 'ini'} belum terdaftar di tabel public.admins. Daftarkan user_id akun ini lewat SQL Editor Supabase.`
    );
  }
}

export async function signOutAdmin(): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new Error(error.message || 'Gagal keluar dari akun.');
  }
}

export async function fetchAllProductsAdmin(): Promise<ProductWithRelations[]> {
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
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(error.message || 'Gagal memuat daftar produk.');
  }

  return ((data ?? []) as unknown as ProductWithRelations[]).map((product) => ({
    ...product,
    packages: sortPackages(product.packages ?? []),
  }));
}

export async function uploadProductLogo(
  file: File
): Promise<{ publicUrl: string; path: string }> {
  if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
    throw new Error('Format logo harus PNG, JPG, atau WebP.');
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    throw new Error('Ukuran logo maksimal 2 MB.');
  }

  const extensionMap: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  const ext = extensionMap[file.type] || 'png';
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `logos/${uniqueId}.${ext}`;

  const supabase = getSupabase();
  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.logoBucket)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Gagal mengunggah logo produk.');
  }

  const { data: urlData } = supabase.storage.from(STORE_CONFIG.logoBucket).getPublicUrl(path);
  return {
    publicUrl: urlData.publicUrl,
    path,
  };
}

export async function deleteProductLogo(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const supabase = getSupabase();
  await supabase.storage.from(STORE_CONFIG.logoBucket).remove([path]);
}

function mapSupabaseMutationError(message: string, fallback: string): string {
  if (message.includes('duplicate key') || message.includes('unique')) {
    return 'Slug sudah digunakan. Gunakan slug yang berbeda.';
  }
  if (message.includes('row-level security') || message.includes('permission denied')) {
    return 'Akses ditolak. Pastikan akun Anda terdaftar sebagai admin.';
  }
  return message || fallback;
}

export async function saveProductAdmin(
  values: ProductFormValues,
  existingProductId?: string
): Promise<ProductWithRelations> {
  const supabase = getSupabase();

  const payload = {
    name: values.name.trim(),
    slug: values.slug.trim(),
    category_id: values.category_id || null,
    description: values.description.trim(),
    terms: values.terms.trim(),
    is_visible: values.is_visible,
    in_stock: values.in_stock,
    logo_url: values.logo_url,
    logo_path: values.logo_path,
  };

  let productId = existingProductId;

  if (productId) {
    const { error } = await supabase.from('products').update(payload).eq('id', productId);
    if (error) {
      throw new Error(mapSupabaseMutationError(error.message, 'Gagal memperbarui produk.'));
    }
  } else {
    const { data, error } = await supabase
      .from('products')
      .insert(payload)
      .select('id')
      .single();
    if (error || !data) {
      throw new Error(
        mapSupabaseMutationError(error?.message ?? '', 'Gagal menambahkan produk baru.')
      );
    }
    productId = data.id;
  }

  // Sinkronisasi paket produk: hapus paket yang tidak lagi ada, update yang lama, insert yang baru.
  const { data: currentPackages, error: fetchPkgError } = await supabase
    .from('packages')
    .select('id')
    .eq('product_id', productId);

  if (fetchPkgError) {
    throw new Error(fetchPkgError.message || 'Gagal menyinkronkan paket produk.');
  }

  const incomingIds = new Set(
    values.packages.map((pkg) => pkg.id).filter((id): id is string => Boolean(id))
  );
  const toDeleteIds = (currentPackages ?? [])
    .map((row) => row.id as string)
    .filter((id) => !incomingIds.has(id));

  if (toDeleteIds.length > 0) {
    const { error: deletePkgError } = await supabase
      .from('packages')
      .delete()
      .in('id', toDeleteIds);
    if (deletePkgError) {
      throw new Error(deletePkgError.message || 'Gagal menghapus paket lama.');
    }
  }

  const toUpdate = values.packages.filter((pkg) => Boolean(pkg.id));
  const toInsert = values.packages.filter((pkg) => !pkg.id);

  for (const pkg of toUpdate) {
    const { error: updatePkgError } = await supabase
      .from('packages')
      .update({
        type: pkg.type.trim(),
        duration: pkg.duration.trim(),
        price: Math.max(0, Math.round(pkg.price)),
        sort_order: pkg.sort_order,
      })
      .eq('id', pkg.id!)
      .eq('product_id', productId);

    if (updatePkgError) {
      throw new Error(updatePkgError.message || 'Gagal memperbarui paket produk.');
    }
  }

  if (toInsert.length > 0) {
    const { error: insertPkgError } = await supabase.from('packages').insert(
      toInsert.map((pkg) => ({
        product_id: productId,
        type: pkg.type.trim(),
        duration: pkg.duration.trim(),
        price: Math.max(0, Math.round(pkg.price)),
        sort_order: pkg.sort_order,
      }))
    );

    if (insertPkgError) {
      throw new Error(insertPkgError.message || 'Gagal menambahkan paket produk.');
    }
  }

  const { data: fullProduct, error: reloadError } = await supabase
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
    .eq('id', productId)
    .single();

  if (reloadError || !fullProduct) {
    throw new Error(reloadError?.message || 'Produk tersimpan namun gagal dimuat ulang.');
  }

  const typed = fullProduct as unknown as ProductWithRelations;
  return {
    ...typed,
    packages: sortPackages(typed.packages ?? []),
  };
}

export async function toggleProductFieldAdmin(
  productId: string,
  field: 'is_visible' | 'in_stock',
  value: boolean
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('products')
    .update({ [field]: value })
    .eq('id', productId);

  if (error) {
    throw new Error(mapSupabaseMutationError(error.message, 'Gagal memperbarui status produk.'));
  }
}

export async function deleteProductAdmin(
  productId: string,
  logoPath?: string | null
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('products').delete().eq('id', productId);
  if (error) {
    throw new Error(mapSupabaseMutationError(error.message, 'Gagal menghapus produk.'));
  }
  if (logoPath) {
    await deleteProductLogo(logoPath);
  }
}

export async function createCategoryAdmin(params: {
  name: string;
  slug: string;
  sort_order: number;
}): Promise<Category> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: params.name.trim(),
      slug: params.slug.trim(),
      sort_order: params.sort_order,
    })
    .select('id, name, slug, sort_order, created_at')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseMutationError(error?.message ?? '', 'Gagal menambahkan kategori.'));
  }
  return data as Category;
}

export async function updateCategoryAdmin(
  id: string,
  params: { name: string; slug: string; sort_order: number }
): Promise<Category> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('categories')
    .update({
      name: params.name.trim(),
      slug: params.slug.trim(),
      sort_order: params.sort_order,
    })
    .eq('id', id)
    .select('id, name, slug, sort_order, created_at')
    .single();

  if (error || !data) {
    throw new Error(mapSupabaseMutationError(error?.message ?? '', 'Gagal memperbarui kategori.'));
  }
  return data as Category;
}

export async function deleteCategoryAdmin(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) {
    throw new Error(mapSupabaseMutationError(error.message, 'Gagal menghapus kategori.'));
  }
}

export async function updateWhatsappNumberAdmin(rawNumber: string): Promise<string> {
  const normalized = normalizeWhatsappNumber(rawNumber);
  if (!isValidWhatsappNumber(normalized)) {
    throw new Error('Format nomor WhatsApp harus diawali 62 dan berisi 9–17 digit angka.');
  }

  const supabase = getSupabase();
  const { error } = await supabase.from('settings').upsert(
    {
      id: 1,
      whatsapp_number: normalized,
    },
    { onConflict: 'id' }
  );

  if (error) {
    throw new Error(
      mapSupabaseMutationError(error.message, 'Gagal menyimpan nomor WhatsApp.')
    );
  }

  return normalized;
}

const SALES_COLUMNS =
  'id, sale_date, product_id, product_name, package_label, quantity, unit_price, total_price, buyer_contact, payment_method, notes, created_at, updated_at';

function mapSalesError(message: string, fallback: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('relation') && lower.includes('sales')) {
    return 'Tabel public.sales belum ada di Supabase. Jalankan bagian tabel sales dari supabase/schema.sql di SQL Editor.';
  }
  if (lower.includes('schema cache') && lower.includes('sales')) {
    return 'Tabel public.sales belum ada di Supabase. Jalankan bagian tabel sales dari supabase/schema.sql di SQL Editor.';
  }
  return mapSupabaseMutationError(message, fallback);
}

export async function fetchSalesAdmin(): Promise<SaleRecord[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('sales')
    .select(SALES_COLUMNS)
    .order('sale_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(mapSalesError(error.message, 'Gagal memuat laporan penjualan.'));
  }

  return (data ?? []) as SaleRecord[];
}

export async function createSaleAdmin(values: SaleFormValues): Promise<SaleRecord> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('sales')
    .insert({
      sale_date: values.sale_date,
      product_id: values.product_id || null,
      product_name: values.product_name.trim(),
      package_label: values.package_label.trim(),
      quantity: Math.max(1, Math.round(values.quantity)),
      unit_price: Math.max(0, Math.round(values.unit_price)),
      buyer_contact: values.buyer_contact.trim(),
      payment_method: values.payment_method.trim(),
      notes: values.notes.trim(),
    })
    .select(SALES_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(mapSalesError(error?.message ?? '', 'Gagal mencatat penjualan.'));
  }

  return data as SaleRecord;
}

export async function updateSaleAdmin(id: string, values: SaleFormValues): Promise<SaleRecord> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('sales')
    .update({
      sale_date: values.sale_date,
      product_id: values.product_id || null,
      product_name: values.product_name.trim(),
      package_label: values.package_label.trim(),
      quantity: Math.max(1, Math.round(values.quantity)),
      unit_price: Math.max(0, Math.round(values.unit_price)),
      buyer_contact: values.buyer_contact.trim(),
      payment_method: values.payment_method.trim(),
      notes: values.notes.trim(),
    })
    .eq('id', id)
    .select(SALES_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(mapSalesError(error?.message ?? '', 'Gagal memperbarui catatan penjualan.'));
  }

  return data as SaleRecord;
}

export async function deleteSaleAdmin(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('sales').delete().eq('id', id);
  if (error) {
    throw new Error(mapSalesError(error.message, 'Gagal menghapus catatan penjualan.'));
  }
}

const PROMO_COLUMNS =
  'id, title, subtitle, highlight_label, promo_code, cta_label, cta_url, image_url, image_path, is_active, sort_order, valid_until, created_at, updated_at';

function mapPromosError(message: string, fallback: string): string {
  const lower = message.toLowerCase();
  if (
    (lower.includes('relation') || lower.includes('schema cache')) &&
    lower.includes('promos')
  ) {
    return 'Tabel public.promos belum ada di Supabase. Jalankan bagian 8 (TABEL PROMO) dari supabase/schema.sql di SQL Editor.';
  }
  return mapSupabaseMutationError(message, fallback);
}

export async function uploadPromoImage(
  file: File
): Promise<{ publicUrl: string; path: string }> {
  if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
    throw new Error('Format gambar promo harus PNG, JPG, atau WebP.');
  }
  if (file.size > MAX_LOGO_SIZE_BYTES) {
    throw new Error('Ukuran gambar promo maksimal 2 MB.');
  }

  const extensionMap: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
  };
  const ext = extensionMap[file.type] || 'png';
  const uniqueId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `promos/${uniqueId}.${ext}`;

  const supabase = getSupabase();
  const { error: uploadError } = await supabase.storage
    .from(STORE_CONFIG.logoBucket)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Gagal mengunggah gambar promo.');
  }

  const { data: urlData } = supabase.storage.from(STORE_CONFIG.logoBucket).getPublicUrl(path);
  return {
    publicUrl: urlData.publicUrl,
    path,
  };
}

export async function fetchAllPromosAdmin(): Promise<Promo[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('promos')
    .select(PROMO_COLUMNS)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(mapPromosError(error.message, 'Gagal memuat daftar promo.'));
  }

  return (data ?? []) as Promo[];
}

export async function savePromoAdmin(
  values: PromoFormValues,
  existingPromoId?: string
): Promise<Promo> {
  const supabase = getSupabase();
  const payload = {
    title: values.title.trim(),
    subtitle: values.subtitle.trim(),
    highlight_label: values.highlight_label.trim(),
    promo_code: values.promo_code.trim(),
    cta_label: values.cta_label.trim() || 'Lihat promo',
    cta_url: values.cta_url.trim(),
    image_url: values.image_url,
    image_path: values.image_path,
    is_active: values.is_active,
    sort_order: Number.isFinite(values.sort_order) ? Math.round(values.sort_order) : 0,
    valid_until: values.valid_until || null,
  };

  if (existingPromoId) {
    const { data, error } = await supabase
      .from('promos')
      .update(payload)
      .eq('id', existingPromoId)
      .select(PROMO_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(mapPromosError(error?.message ?? '', 'Gagal memperbarui promo.'));
    }
    return data as Promo;
  }

  const { data, error } = await supabase
    .from('promos')
    .insert(payload)
    .select(PROMO_COLUMNS)
    .single();

  if (error || !data) {
    throw new Error(mapPromosError(error?.message ?? '', 'Gagal menambahkan promo baru.'));
  }
  return data as Promo;
}

export async function togglePromoActiveAdmin(promoId: string, isActive: boolean): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase
    .from('promos')
    .update({ is_active: isActive })
    .eq('id', promoId);

  if (error) {
    throw new Error(mapPromosError(error.message, 'Gagal mengubah status promo.'));
  }
}

export async function deletePromoAdmin(
  promoId: string,
  imagePath?: string | null
): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('promos').delete().eq('id', promoId);
  if (error) {
    throw new Error(mapPromosError(error.message, 'Gagal menghapus promo.'));
  }
  if (imagePath) {
    await deleteProductLogo(imagePath);
  }
}
