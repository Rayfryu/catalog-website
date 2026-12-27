import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload, X } from 'lucide-react';
import { ProductLogo } from '@/src/components/ProductLogo';
import { formatRupiah, slugify } from '@/src/lib/format';
import { deleteProductLogo, saveProductAdmin, uploadProductLogo } from '@/src/services/admin';
import type { Category, PackageDraft, ProductWithRelations } from '@/src/types/database';

interface ProductFormModalProps {
  open: boolean;
  product: ProductWithRelations | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (saved: ProductWithRelations, isEdit: boolean) => void;
}

function makeClientKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createEmptyPackage(): PackageDraft {
  return {
    clientKey: makeClientKey(),
    type: '',
    duration: '',
    price: '',
  };
}

export function ProductFormModal({
  open,
  product,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEdit = Boolean(product);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadedDuringSessionRef = useRef<string[]>([]);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [categoryId, setCategoryId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [terms, setTerms] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [inStock, setInStock] = useState(true);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [packages, setPackages] = useState<PackageDraft[]>([createEmptyPackage()]);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    uploadedDuringSessionRef.current = [];
    setFormError(null);

    if (product) {
      setName(product.name);
      setSlug(product.slug);
      setSlugEditedManually(true);
      setCategoryId(product.category_id ?? '');
      setDescription(product.description);
      setTerms(product.terms);
      setIsVisible(product.is_visible);
      setInStock(product.in_stock);
      setLogoUrl(product.logo_url);
      setLogoPath(product.logo_path);
      setPackages(
        product.packages.length > 0
          ? product.packages.map((pkg) => ({
              id: pkg.id,
              clientKey: pkg.id,
              type: pkg.type,
              duration: pkg.duration,
              price: String(pkg.price),
            }))
          : [createEmptyPackage()]
      );
    } else {
      setName('');
      setSlug('');
      setSlugEditedManually(false);
      setCategoryId(categories[0]?.id ?? '');
      setDescription('');
      setTerms('');
      setIsVisible(true);
      setInStock(true);
      setLogoUrl(null);
      setLogoPath(null);
      setPackages([createEmptyPackage()]);
    }
  }, [open, product, categories]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving && !uploadingLogo) {
        void handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, saving, uploadingLogo]);

  const handleCancel = async () => {
    const unusedPaths = uploadedDuringSessionRef.current.slice();
    uploadedDuringSessionRef.current = [];
    for (const path of unusedPaths) {
      try {
        await deleteProductLogo(path);
      } catch {
        // Ignore cleanup failures when canceling modal.
      }
    }
    onClose();
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugEditedManually) {
      setSlug(slugify(value));
    }
  };

  const handleLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFormError(null);
    setUploadingLogo(true);
    try {
      const uploaded = await uploadProductLogo(file);
      uploadedDuringSessionRef.current.push(uploaded.path);
      setLogoUrl(uploaded.publicUrl);
      setLogoPath(uploaded.path);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengunggah logo.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = () => {
    setLogoUrl(null);
    setLogoPath(null);
  };

  const updatePackageRow = (clientKey: string, field: 'type' | 'duration' | 'price', value: string) => {
    setPackages((prev) =>
      prev.map((row) => (row.clientKey === clientKey ? { ...row, [field]: value } : row))
    );
  };

  const movePackageRow = (index: number, direction: -1 | 1) => {
    setPackages((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const removePackageRow = (clientKey: string) => {
    setPackages((prev) => prev.filter((row) => row.clientKey !== clientKey));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const normalizedSlug = slugify(slug || name);

    if (!trimmedName) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (!normalizedSlug) {
      setFormError('Slug produk wajib diisi (huruf kecil, angka, dan tanda hubung).');
      return;
    }

    const parsedPackages = packages
      .map((pkg, index) => ({
        id: pkg.id,
        type: pkg.type.trim(),
        duration: pkg.duration.trim(),
        priceRaw: pkg.price.replace(/[^\d]/g, ''),
        sort_order: index,
      }))
      .filter((pkg) => pkg.type || pkg.duration || pkg.priceRaw);

    for (const pkg of parsedPackages) {
      if (!pkg.type || !pkg.duration || !pkg.priceRaw) {
        setFormError('Setiap baris paket harus memiliki tipe, durasi, dan harga yang lengkap.');
        return;
      }
      const numericPrice = Number(pkg.priceRaw);
      if (!Number.isFinite(numericPrice) || numericPrice < 0) {
        setFormError('Harga paket harus berupa angka valid.');
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await saveProductAdmin(
        {
          name: trimmedName,
          slug: normalizedSlug,
          category_id: categoryId || null,
          description,
          terms,
          is_visible: isVisible,
          in_stock: inStock,
          logo_url: logoUrl,
          logo_path: logoPath,
          packages: parsedPackages.map((pkg) => ({
            id: pkg.id,
            type: pkg.type,
            duration: pkg.duration,
            price: Number(pkg.priceRaw),
            sort_order: pkg.sort_order,
          })),
        },
        product?.id
      );

      // Hapus file logo lama atau file upload sementara yang tidak terpilih.
      const pathsToClean = new Set<string>(
        uploadedDuringSessionRef.current.filter((p) => p !== logoPath)
      );
      if (product?.logo_path && product.logo_path !== logoPath) {
        pathsToClean.add(product.logo_path);
      }
      uploadedDuringSessionRef.current = [];

      for (const path of pathsToClean) {
        try {
          await deleteProductLogo(path);
        } catch {
          // Non-fatal cleanup.
        }
      }

      onSaved(saved, isEdit);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6"
    >
      <div className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border bg-surface sm:max-h-[90dvh] sm:rounded-lg sm:border-b">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <h2 id="product-modal-title" className="text-base font-semibold text-ink">
            {isEdit ? 'Edit Produk' : 'Tambah Produk'}
          </h2>
          <button
            type="button"
            onClick={() => void handleCancel()}
            disabled={saving || uploadingLogo}
            aria-label="Tutup form produk"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6">
            {formError && (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {formError}
              </div>
            )}

            {/* Upload logo */}
            <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
              <ProductLogo name={name || 'Logo'} logoUrl={logoUrl} size="lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="text-sm font-medium text-ink">Logo produk</div>
                <p className="text-xs text-ink-muted">
                  PNG, JPG, atau WebP. Maksimal 2 MB.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoFileChange}
                    className="sr-only"
                  />
                  <button
                    type="button"
                    disabled={uploadingLogo || saving}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50 sm:min-h-[34px]"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingLogo ? 'Mengunggah...' : logoUrl ? 'Ganti logo' : 'Unggah logo'}
                  </button>
                  {logoUrl && (
                    <button
                      type="button"
                      disabled={uploadingLogo || saving}
                      onClick={handleRemoveLogo}
                      className="min-h-[40px] rounded-md px-3 text-xs font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50 sm:min-h-[34px]"
                    >
                      Hapus logo
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prod-name" className="mb-1.5 block text-xs font-medium text-ink">
                  Nama produk
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="Contoh: Spotify Premium"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:px-3 sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="prod-slug" className="mb-1.5 block text-xs font-medium text-ink">
                  Slug URL
                </label>
                <input
                  id="prod-slug"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugEditedManually(true);
                    setSlug(e.target.value);
                  }}
                  onBlur={() => setSlug((current) => slugify(current))}
                  placeholder="spotify-premium"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base font-mono text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:px-3 sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prod-category" className="mb-1.5 block text-xs font-medium text-ink">
                Kategori
              </label>
              <select
                id="prod-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              >
                <option value="">Tanpa kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-desc" className="mb-1.5 block text-xs font-medium text-ink">
                Deskripsi
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Jelaskan fitur utama aplikasi dan jenis akun yang ditawarkan."
                className="w-full rounded-md border border-border bg-surface px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-3 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="prod-terms" className="mb-1.5 block text-xs font-medium text-ink">
                Ketentuan dan Garansi
              </label>
              <textarea
                id="prod-terms"
                rows={3}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                placeholder="Contoh: Garansi penuh sesuai durasi, proses aktif 5-15 menit, dilarang mengubah kata sandi akun sharing."
                className="w-full rounded-md border border-border bg-surface px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:px-3 sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-border pt-4">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-ink select-none sm:min-h-0">
                <input
                  type="checkbox"
                  checked={isVisible}
                  onChange={(e) => setIsVisible(e.target.checked)}
                  className="h-5 w-5 rounded border-border-strong accent-accent sm:h-4 sm:w-4"
                />
                <span>Tampilkan di katalog</span>
              </label>

              <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-ink select-none sm:min-h-0">
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="h-5 w-5 rounded border-border-strong accent-accent sm:h-4 sm:w-4"
                />
                <span>Stok tersedia</span>
              </label>
            </div>

            {/* Kelola paket */}
            <div className="border-t border-border pt-5">
              <div className="mb-3 flex items-start justify-between gap-3 sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Pilihan Paket</h3>
                  <p className="text-xs text-ink-muted">
                    Atur tipe (mis. Sharing/Private), durasi, dan harga.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPackages((prev) => [...prev, createEmptyPackage()])}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle whitespace-nowrap shrink-0 sm:min-h-[34px]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Tambah paket
                </button>
              </div>

              {packages.length === 0 ? (
                <p className="rounded-md border border-border bg-surface-subtle px-4 py-4 text-center text-xs text-ink-muted">
                  Belum ada paket. Klik &ldquo;Tambah paket&rdquo; untuk menambahkan harga.
                </p>
              ) : (
                <div className="space-y-3">
                  {packages.map((pkg, index) => {
                    const numericPreview = Number(pkg.price.replace(/[^\d]/g, ''));
                    return (
                      <div
                        key={pkg.clientKey}
                        className="grid grid-cols-1 gap-2.5 rounded-md border border-border bg-surface-subtle/50 p-3 sm:grid-cols-12 sm:items-end"
                      >
                        <div className="sm:col-span-4">
                          <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                            Tipe paket
                          </label>
                          <input
                            type="text"
                            value={pkg.type}
                            onChange={(e) => updatePackageRow(pkg.clientKey, 'type', e.target.value)}
                            placeholder="Sharing / Private"
                            className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-9 sm:px-2.5 sm:text-sm"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:contents">
                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-[11px] font-medium text-ink-secondary">
                              Durasi
                            </label>
                            <input
                              type="text"
                              value={pkg.duration}
                              onChange={(e) =>
                                updatePackageRow(pkg.clientKey, 'duration', e.target.value)
                              }
                              placeholder="1 Bulan"
                              className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-9 sm:px-2.5 sm:text-sm"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <label className="mb-1 block text-[11px] font-medium text-ink-secondary truncate">
                              Harga (Rp){' '}
                              {pkg.price && Number.isFinite(numericPreview) && numericPreview > 0 && (
                                <span className="text-ink-muted tabular-nums">
                                  ({formatRupiah(numericPreview)})
                                </span>
                              )}
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={pkg.price}
                              onChange={(e) =>
                                updatePackageRow(
                                  pkg.clientKey,
                                  'price',
                                  e.target.value.replace(/[^\d]/g, '')
                                )
                              }
                              placeholder="25000"
                              className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-9 sm:px-2.5 sm:text-sm"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-1 pt-0.5 sm:col-span-2 sm:pt-0">
                          <button
                            type="button"
                            onClick={() => movePackageRow(index, -1)}
                            disabled={index === 0}
                            aria-label="Pindah paket ke atas"
                            className="flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30 sm:h-8 sm:w-8"
                          >
                            <ArrowUp className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePackageRow(index, 1)}
                            disabled={index === packages.length - 1}
                            aria-label="Pindah paket ke bawah"
                            className="flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:opacity-30 sm:h-8 sm:w-8"
                          >
                            <ArrowDown className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removePackageRow(pkg.clientKey)}
                            aria-label="Hapus baris paket"
                            className="flex h-10 w-10 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger-soft sm:h-8 sm:w-8"
                          >
                            <Trash2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 border-t border-border bg-surface px-4 pt-3 pb-safe sm:justify-end sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={() => void handleCancel()}
              disabled={saving || uploadingLogo}
              className="h-11 flex-1 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50 sm:h-10 sm:flex-none"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="h-11 flex-1 rounded-md bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 sm:h-10 sm:flex-none"
            >
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan produk'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
