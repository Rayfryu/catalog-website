import type { ProductPackage } from '@/src/types/database';

/**
 * Format angka menjadi format Rupiah tanpa spasi, contoh: Rp25.000
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const formatted = new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(safe);
  return `Rp${formatted}`;
}

/**
 * Ambil harga terendah dari daftar paket produk.
 */
export function getLowestPrice(packages: ProductPackage[]): number | null {
  if (!packages.length) return null;
  return packages.reduce((min, pkg) => (pkg.price < min ? pkg.price : min), packages[0].price);
}

/**
 * Urutkan paket berdasarkan sort_order lalu harga terendah.
 */
export function sortPackages(packages: ProductPackage[]): ProductPackage[] {
  return [...packages].sort((a, b) => {
    if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
    if (a.price !== b.price) return a.price - b.price;
    return a.type.localeCompare(b.type, 'id');
  });
}

/**
 * Ubah teks menjadi slug URL yang aman dan konsisten.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Normalisasi nomor WhatsApp ke format digit saja (contoh: 6281234567890).
 */
export function normalizeWhatsappNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  return digits;
}

export function isValidWhatsappNumber(input: string): boolean {
  return /^62[0-9]{7,15}$/.test(input);
}

/**
 * Susun tautan wa.me yang aman dengan pesan otomatis pemesanan.
 */
export function buildWhatsappOrderUrl(params: {
  phone: string;
  productName: string;
  packageType: string;
  duration: string;
  price: number;
}): string {
  const normalized = normalizeWhatsappNumber(params.phone);
  const message = [
    'Halo, saya ingin memesan aplikasi berikut:',
    '',
    `Produk: ${params.productName}`,
    `Paket: ${params.packageType}`,
    `Durasi: ${params.duration}`,
    `Harga: ${formatRupiah(params.price)}`,
    '',
    'Apakah tersedia? Terima kasih.',
  ].join('\n');

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Susun tautan wa.me untuk menanyakan ketersediaan / restock produk.
 */
export function buildWhatsappInquiryUrl(params: {
  phone: string;
  productName: string;
}): string {
  const normalized = normalizeWhatsappNumber(params.phone);
  const message = [
    'Halo, saya ingin menanyakan ketersediaan produk berikut:',
    '',
    `Produk: ${params.productName}`,
    '',
    'Kapan kira-kira tersedia kembali? Terima kasih.',
  ].join('\n');

  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

/**
 * Validasi URL gambar agar hanya mengizinkan skema http(s).
 */
export function getSafeImageUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validasi tautan CTA promo: hanya mengizinkan path internal ('/...') yang bukan '//'
 * atau URL eksternal berskema http(s).
 */
export function getSafePromoHref(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Susun tautan wa.me untuk menanyakan atau mengklaim promo.
 */
export function buildPromoWhatsappUrl(params: {
  phone: string;
  title: string;
  promoCode?: string;
}): string {
  const normalized = normalizeWhatsappNumber(params.phone);
  const lines = ['Halo, saya tertarik dengan promo berikut:', '', `Promo: ${params.title}`];
  if (params.promoCode && params.promoCode.trim()) {
    lines.push(`Kode: ${params.promoCode.trim()}`);
  }
  lines.push('', 'Bagaimana cara menggunakannya? Terima kasih.');
  return `https://wa.me/${normalized}?text=${encodeURIComponent(lines.join('\n'))}`;
}

/**
 * Format tanggal ISO (YYYY-MM-DD) menjadi format singkat Indonesia, contoh: 31 Des 2026
 */
export function formatShortDateId(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Ambil maksimal 2 huruf inisial dari nama produk untuk tampilan fallback logo.
 */
export function getProductInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

