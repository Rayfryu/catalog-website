import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Trash2, Upload, X } from 'lucide-react';
import {
  buildPromoWhatsappUrl,
  formatShortDateId,
  getSafeImageUrl,
  getSafePromoHref,
} from '@/src/lib/format';
import { deleteProductLogo, savePromoAdmin, uploadPromoImage } from '@/src/services/admin';
import type { Category, ProductWithRelations, Promo } from '@/src/types/database';

type CtaMode = 'whatsapp' | 'product' | 'category' | 'custom' | 'none';

interface PromoFormModalProps {
  open: boolean;
  promo: Promo | null;
  products: ProductWithRelations[];
  categories: Category[];
  whatsappNumber: string;
  onClose: () => void;
  onSaved: (promo: Promo, isEdit: boolean) => void;
}

function detectCtaMode(
  ctaUrl: string,
  products: ProductWithRelations[],
  categories: Category[]
): { mode: CtaMode; productSlug: string; categorySlug: string; customUrl: string } {
  const trimmed = ctaUrl.trim();
  if (!trimmed) {
    return { mode: 'none', productSlug: '', categorySlug: '', customUrl: '' };
  }
  if (trimmed.startsWith('https://wa.me/')) {
    return { mode: 'whatsapp', productSlug: '', categorySlug: '', customUrl: '' };
  }
  if (trimmed.startsWith('/produk/')) {
    const slug = trimmed.slice('/produk/'.length).split('?')[0];
    if (products.some((p) => p.slug === slug)) {
      return { mode: 'product', productSlug: slug, categorySlug: '', customUrl: '' };
    }
  }
  if (trimmed.startsWith('/?kategori=')) {
    const slug = decodeURIComponent(trimmed.slice('/?kategori='.length));
    if (categories.some((c) => c.slug === slug)) {
      return { mode: 'category', productSlug: '', categorySlug: slug, customUrl: '' };
    }
  }
  return { mode: 'custom', productSlug: '', categorySlug: '', customUrl: trimmed };
}

export function PromoFormModal({
  open,
  promo,
  products,
  categories,
  whatsappNumber,
  onClose,
  onSaved,
}: PromoFormModalProps) {
  const isEdit = Boolean(promo);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadedPathsRef = useRef<string[]>([]);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [highlightLabel, setHighlightLabel] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Klaim via WhatsApp');
  const [ctaMode, setCtaMode] = useState<CtaMode>('whatsapp');
  const [selectedProductSlug, setSelectedProductSlug] = useState('');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imagePath, setImagePath] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    uploadedPathsRef.current = [];
    setError(null);
    setUploading(false);
    setSaving(false);

    if (promo) {
      const detected = detectCtaMode(promo.cta_url, products, categories);
      setTitle(promo.title);
      setSubtitle(promo.subtitle);
      setHighlightLabel(promo.highlight_label);
      setPromoCode(promo.promo_code);
      setCtaLabel(promo.cta_label || 'Lihat promo');
      setCtaMode(detected.mode);
      setSelectedProductSlug(detected.productSlug || products[0]?.slug || '');
      setSelectedCategorySlug(detected.categorySlug || categories[0]?.slug || '');
      setCustomUrl(detected.customUrl);
      setValidUntil(promo.valid_until ?? '');
      setSortOrder(String(promo.sort_order ?? 0));
      setIsActive(promo.is_active);
      setImageUrl(promo.image_url);
      setImagePath(promo.image_path);
    } else {
      setTitle('');
      setSubtitle('');
      setHighlightLabel('');
      setPromoCode('');
      setCtaLabel('Klaim via WhatsApp');
      setCtaMode('whatsapp');
      setSelectedProductSlug(products[0]?.slug ?? '');
      setSelectedCategorySlug(categories[0]?.slug ?? '');
      setCustomUrl('');
      setValidUntil('');
      setSortOrder('0');
      setIsActive(true);
      setImageUrl(null);
      setImagePath(null);
    }
  }, [open, promo, products, categories]);

  if (!open) return null;

  const handleCloseModal = async () => {
    if (saving || uploading) return;
    const toCleanup = uploadedPathsRef.current.filter(Boolean);
    uploadedPathsRef.current = [];
    if (toCleanup.length > 0) {
      await Promise.all(toCleanup.map((p) => deleteProductLogo(p)));
    }
    onClose();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadPromoImage(file);
      uploadedPathsRef.current.push(uploaded.path);
      setImageUrl(uploaded.publicUrl);
      setImagePath(uploaded.path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar promo.');
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = () => {
    setImageUrl(null);
    setImagePath(null);
  };

  const handleModeChange = (nextMode: CtaMode) => {
    setCtaMode(nextMode);
    if (nextMode === 'whatsapp' && (!ctaLabel.trim() || ctaLabel === 'Lihat produk' || ctaLabel === 'Lihat kategori')) {
      setCtaLabel('Klaim via WhatsApp');
    } else if (nextMode === 'product' && (!ctaLabel.trim() || ctaLabel === 'Klaim via WhatsApp' || ctaLabel === 'Lihat kategori')) {
      setCtaLabel('Lihat produk');
    } else if (nextMode === 'category' && (!ctaLabel.trim() || ctaLabel === 'Klaim via WhatsApp' || ctaLabel === 'Lihat produk')) {
      setCtaLabel('Lihat kategori');
    } else if (nextMode === 'custom' && !ctaLabel.trim()) {
      setCtaLabel('Selengkapnya');
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Judul promo wajib diisi.');
      return;
    }

    let resolvedCtaUrl = '';
    if (ctaMode === 'whatsapp') {
      resolvedCtaUrl = buildPromoWhatsappUrl({
        phone: whatsappNumber,
        title: trimmedTitle,
        promoCode: promoCode.trim(),
      });
    } else if (ctaMode === 'product') {
      if (!selectedProductSlug) {
        setError('Pilih produk tujuan atau ubah jenis tombol aksi.');
        return;
      }
      resolvedCtaUrl = `/produk/${selectedProductSlug}`;
    } else if (ctaMode === 'category') {
      if (!selectedCategorySlug) {
        setError('Pilih kategori tujuan atau ubah jenis tombol aksi.');
        return;
      }
      resolvedCtaUrl = `/?kategori=${encodeURIComponent(selectedCategorySlug)}`;
    } else if (ctaMode === 'custom') {
      const safe = getSafePromoHref(customUrl);
      if (!safe) {
        setError('Tautan kustom harus diawali "/" (internal) atau "https://" / "http://".');
        return;
      }
      resolvedCtaUrl = safe;
    }

    const parsedOrder = Number.parseInt(sortOrder, 10);
    const originalPath = promo?.image_path ?? null;

    setSaving(true);
    try {
      const saved = await savePromoAdmin(
        {
          title: trimmedTitle,
          subtitle: subtitle.trim(),
          highlight_label: highlightLabel.trim(),
          promo_code: promoCode.trim(),
          cta_label: ctaLabel.trim() || 'Lihat promo',
          cta_url: resolvedCtaUrl,
          image_url: imageUrl,
          image_path: imagePath,
          is_active: isActive,
          sort_order: Number.isNaN(parsedOrder) ? 0 : parsedOrder,
          valid_until: validUntil || null,
        },
        promo?.id
      );

      // Bersihkan file unggahan sementara yang tidak terpakai dan gambar lama yang sudah diganti/dihapus.
      const pathsToRemove = uploadedPathsRef.current.filter((p) => p !== imagePath);
      if (originalPath && originalPath !== imagePath) {
        pathsToRemove.push(originalPath);
      }
      uploadedPathsRef.current = [];
      if (pathsToRemove.length > 0) {
        await Promise.all(pathsToRemove.map((p) => deleteProductLogo(p)));
      }

      onSaved(saved, isEdit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan promo.');
    } finally {
      setSaving(false);
    }
  };

  const previewSafeImage = getSafeImageUrl(imageUrl);
  const previewValidDate = formatShortDateId(validUntil);
  const previewMeta = [highlightLabel.trim(), previewValidDate ? `s.d. ${previewValidDate}` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-surface sm:max-h-[90vh] sm:max-w-2xl sm:rounded-lg">
        {/* Sticky Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <h2 id="promo-modal-title" className="text-base font-semibold text-ink">
            {isEdit ? 'Edit promo' : 'Tambah card promo'}
          </h2>
          <button
            type="button"
            disabled={saving || uploading}
            onClick={() => void handleCloseModal()}
            aria-label="Tutup modal"
            className="flex h-9 w-9 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
            {error && (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {error}
              </div>
            )}

            {/* Preview ringkas */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-ink-muted">Pratinjau card</span>
              <div className="overflow-hidden rounded-lg border border-border bg-canvas">
                <div className="flex flex-col sm:flex-row">
                  {previewSafeImage && (
                    <div className="aspect-[16/9] w-full shrink-0 overflow-hidden border-b border-border bg-surface-subtle sm:aspect-auto sm:w-36 sm:border-b-0 sm:border-r">
                      <img
                        src={previewSafeImage}
                        alt="Pratinjau gambar promo"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                    {previewMeta && (
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                        {previewMeta}
                      </p>
                    )}
                    <p className="text-sm font-bold text-ink">
                      {title.trim() || 'Judul promo Anda'}
                    </p>
                    {subtitle.trim() && (
                      <p className="line-clamp-2 text-xs text-ink-secondary">{subtitle.trim()}</p>
                    )}
                    {(promoCode.trim() || ctaMode !== 'none') && (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        {promoCode.trim() && (
                          <span className="inline-flex items-center rounded border border-dashed border-border-strong bg-surface px-2 py-1 text-[11px] font-semibold tracking-wider text-ink">
                            {promoCode.trim()}
                          </span>
                        )}
                        {ctaMode !== 'none' && (
                          <span className="inline-flex items-center rounded bg-accent px-2.5 py-1 text-[11px] font-medium text-white">
                            {ctaLabel.trim() || 'Lihat promo'}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Gambar banner opsional */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-ink">
                Gambar banner <span className="font-normal text-ink-muted">(opsional)</span>
              </label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex h-20 w-36 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-subtle">
                  {previewSafeImage ? (
                    <img
                      src={previewSafeImage}
                      alt="Banner promo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploading ? 'Mengunggah...' : previewSafeImage ? 'Ganti gambar' : 'Unggah gambar'}
                  </button>
                  {previewSafeImage && (
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={handleRemoveImage}
                      className="inline-flex h-10 items-center gap-1.5 rounded-md border border-danger/25 bg-surface px-3 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Hapus
                    </button>
                  )}
                  <p className="w-full text-xs text-ink-muted">
                    PNG, JPG, atau WebP maks. 2 MB. Rasio ideal 16:9.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="promo-title" className="block text-sm font-medium text-ink">
                  Judul promo <span className="text-danger">*</span>
                </label>
                <input
                  id="promo-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Diskon 20% Paket Tahunan"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label htmlFor="promo-subtitle" className="block text-sm font-medium text-ink">
                  Deskripsi singkat <span className="font-normal text-ink-muted">(opsional)</span>
                </label>
                <textarea
                  id="promo-subtitle"
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Contoh: Berlaku untuk pembelian paket Private 1 tahun semua aplikasi desain."
                  className="w-full rounded-md border border-border bg-surface px-3 py-2 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="promo-highlight" className="block text-sm font-medium text-ink">
                  Label singkat <span className="font-normal text-ink-muted">(opsional)</span>
                </label>
                <input
                  id="promo-highlight"
                  type="text"
                  value={highlightLabel}
                  onChange={(e) => setHighlightLabel(e.target.value)}
                  placeholder="Contoh: Hemat 20% / Promo Bulan Ini"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="promo-code" className="block text-sm font-medium text-ink">
                  Kode promo <span className="font-normal text-ink-muted">(opsional)</span>
                </label>
                <input
                  id="promo-code"
                  type="text"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="Contoh: HEMAT20"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base font-medium tracking-wider text-ink placeholder:font-normal placeholder:tracking-normal placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
            </div>

            {/* Tujuan tombol aksi */}
            <div className="space-y-3 rounded-lg border border-border bg-canvas p-3.5 sm:p-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="promo-cta-mode" className="block text-sm font-medium text-ink">
                    Tombol aksi mengarah ke
                  </label>
                  <select
                    id="promo-cta-mode"
                    value={ctaMode}
                    onChange={(e) => handleModeChange(e.target.value as CtaMode)}
                    className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  >
                    <option value="whatsapp">Chat WhatsApp (otomatis)</option>
                    <option value="product">Halaman produk tertentu</option>
                    <option value="category">Filter kategori tertentu</option>
                    <option value="custom">Tautan kustom</option>
                    <option value="none">Tanpa tombol aksi</option>
                  </select>
                </div>

                {ctaMode !== 'none' && (
                  <div className="space-y-1.5">
                    <label htmlFor="promo-cta-label" className="block text-sm font-medium text-ink">
                      Teks tombol
                    </label>
                    <input
                      id="promo-cta-label"
                      type="text"
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Contoh: Klaim via WhatsApp"
                      className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                    />
                  </div>
                )}
              </div>

              {ctaMode === 'product' && (
                <div className="space-y-1.5">
                  <label htmlFor="promo-product" className="block text-xs font-medium text-ink-secondary">
                    Pilih produk
                  </label>
                  <select
                    id="promo-product"
                    value={selectedProductSlug}
                    onChange={(e) => setSelectedProductSlug(e.target.value)}
                    className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  >
                    {products.length === 0 && <option value="">Belum ada produk</option>}
                    {products.map((item) => (
                      <option key={item.id} value={item.slug}>
                        {item.name}
                        {!item.is_visible ? ' (tersembunyi)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ctaMode === 'category' && (
                <div className="space-y-1.5">
                  <label htmlFor="promo-category" className="block text-xs font-medium text-ink-secondary">
                    Pilih kategori
                  </label>
                  <select
                    id="promo-category"
                    value={selectedCategorySlug}
                    onChange={(e) => setSelectedCategorySlug(e.target.value)}
                    className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  >
                    {categories.length === 0 && <option value="">Belum ada kategori</option>}
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ctaMode === 'custom' && (
                <div className="space-y-1.5">
                  <label htmlFor="promo-custom-url" className="block text-xs font-medium text-ink-secondary">
                    URL tujuan (diawali / atau https://)
                  </label>
                  <input
                    id="promo-custom-url"
                    type="text"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                    placeholder="Contoh: /produk/canva-pro atau https://..."
                    className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="promo-valid-until" className="block text-sm font-medium text-ink">
                  Berlaku sampai <span className="font-normal text-ink-muted">(opsional)</span>
                </label>
                <input
                  id="promo-valid-until"
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="promo-sort-order" className="block text-sm font-medium text-ink">
                  Urutan tampil
                </label>
                <input
                  id="promo-sort-order"
                  type="number"
                  step={1}
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink tabular-nums focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-accent"
              />
              <span>Tampilkan promo ini di halaman katalog</span>
            </label>
          </div>

          {/* Sticky Footer */}
          <div className="pb-safe flex shrink-0 items-center justify-end gap-2.5 border-t border-border bg-surface px-4 py-3 sm:px-6 sm:py-4">
            <button
              type="button"
              disabled={saving || uploading}
              onClick={() => void handleCloseModal()}
              className="h-11 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50 sm:h-10"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="h-11 rounded-md bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-hover disabled:opacity-50 sm:h-10"
            >
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan promo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
