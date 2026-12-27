import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Check, MessageCircle } from 'lucide-react';
import { ConfigNotice } from '@/src/components/ConfigNotice';
import { Footer } from '@/src/components/Footer';
import { Header } from '@/src/components/Header';
import { ProductCard } from '@/src/components/ProductCard';
import { ProductLogo } from '@/src/components/ProductLogo';
import { STORE_CONFIG } from '@/src/config/store';
import {
  buildWhatsappInquiryUrl,
  buildWhatsappOrderUrl,
  formatRupiah,
} from '@/src/lib/format';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import {
  fetchProductBySlug,
  fetchRelatedProducts,
  fetchWhatsappNumber,
} from '@/src/services/catalog';
import type { ProductPackage, ProductWithRelations } from '@/src/types/database';

function DetailSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-7">
        <div className="flex items-center gap-4">
          <div className="h-20 w-20 animate-pulse rounded-lg bg-surface-subtle" />
          <div className="flex-1 space-y-2">
            <div className="h-3 w-20 animate-pulse rounded bg-surface-subtle" />
            <div className="h-7 w-56 animate-pulse rounded bg-surface-subtle" />
            <div className="h-4 w-24 animate-pulse rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="space-y-2 border-t border-border pt-6">
          <div className="h-4 w-28 animate-pulse rounded bg-surface-subtle" />
          <div className="h-4 w-full animate-pulse rounded bg-surface-subtle" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-surface-subtle" />
        </div>
      </div>
      <div className="lg:col-span-5">
        <div className="space-y-4 rounded-lg border border-border bg-surface p-6">
          <div className="h-5 w-32 animate-pulse rounded bg-surface-subtle" />
          <div className="h-16 w-full animate-pulse rounded-md bg-surface-subtle" />
          <div className="h-16 w-full animate-pulse rounded-md bg-surface-subtle" />
          <div className="h-11 w-full animate-pulse rounded-md bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

function getSafeBackTo(state: unknown): string {
  if (state && typeof state === 'object' && 'backTo' in state) {
    const candidate = (state as { backTo?: unknown }).backTo;
    if (typeof candidate === 'string' && (candidate === '/' || candidate.startsWith('/?'))) {
      return candidate;
    }
  }
  return '/';
}

export function ProductDetailPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const location = useLocation();
  const backTo = getSafeBackTo(location.state);

  const [product, setProduct] = useState<ProductWithRelations | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<ProductWithRelations[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState<string>(STORE_CONFIG.defaultWhatsappNumber);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!isSupabaseConfigured || !slug) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setSelectedPackageId(null);
    setRelatedProducts([]);
    try {
      const [productData, waNumber] = await Promise.all([
        fetchProductBySlug(slug),
        fetchWhatsappNumber(),
      ]);
      setProduct(productData);
      setWhatsappNumber(waNumber);
      if (productData?.category_id) {
        const related = await fetchRelatedProducts(productData.category_id, productData.id, 4);
        setRelatedProducts(related);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail produk.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadDetail();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [loadDetail]);

  const selectedPackage: ProductPackage | null =
    product?.packages.find((pkg) => pkg.id === selectedPackageId) ?? null;

  const isOutOfStock = Boolean(product && !product.in_stock);
  const canOrder = Boolean(product?.in_stock && selectedPackage);
  const whatsappUrl =
    product && selectedPackage
      ? buildWhatsappOrderUrl({
          phone: whatsappNumber,
          productName: product.name,
          packageType: selectedPackage.type,
          duration: selectedPackage.duration,
          price: selectedPackage.price,
        })
      : '';
  const inquiryUrl = product
    ? buildWhatsappInquiryUrl({
        phone: whatsappNumber,
        productName: product.name,
      })
    : '';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header />

      <main
        className={`mx-auto w-full max-w-6xl flex-1 px-4 py-4 sm:px-6 sm:py-10 ${
          product ? 'pb-28 lg:pb-12' : 'pb-10'
        }`}
      >
        <Link
          to={backTo}
          className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:mb-6 sm:min-h-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Kembali ke katalog
        </Link>

        {!isSupabaseConfigured ? (
          <ConfigNotice />
        ) : loading ? (
          <DetailSkeleton />
        ) : error ? (
          <div
            role="alert"
            className="rounded-lg border border-border bg-surface px-6 py-10 text-center"
          >
            <p className="mb-1 text-sm font-semibold text-ink">Gagal memuat produk</p>
            <p className="mb-5 text-sm text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={() => void loadDetail()}
              className="min-h-[44px] rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Coba lagi
            </button>
          </div>
        ) : !product ? (
          <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
            <p className="mb-1 text-sm font-semibold text-ink">Produk tidak ditemukan</p>
            <p className="mb-5 text-sm text-ink-secondary">
              Produk mungkin sudah tidak tersedia atau disembunyikan dari katalog.
            </p>
            <Link
              to={backTo}
              className="inline-flex min-h-[44px] items-center rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Lihat katalog
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
              <div className="space-y-6 lg:col-span-7 lg:space-y-8">
                <div className="flex items-start gap-4 sm:gap-5">
                  <ProductLogo name={product.name} logoUrl={product.logo_url} size="lg" />
                  <div className="min-w-0 flex-1 pt-0.5">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                      <span>{product.categories?.name || 'Lainnya'}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          product.in_stock
                            ? 'font-medium text-accent'
                            : 'font-medium text-ink-muted'
                        }
                      >
                        {product.in_stock ? 'Tersedia' : 'Stok habis'}
                      </span>
                    </div>
                    <h1 className="text-xl font-bold tracking-tight text-ink sm:text-3xl">
                      {product.name}
                    </h1>
                  </div>
                </div>

                <section className="border-t border-border pt-5 lg:pt-6">
                  <h2 className="mb-2 text-sm font-semibold text-ink">Deskripsi</h2>
                  {product.description ? (
                    <p className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                      {product.description}
                    </p>
                  ) : (
                    <p className="text-sm text-ink-muted">Belum ada deskripsi untuk produk ini.</p>
                  )}
                </section>

                {product.terms && (
                  <section className="border-t border-border pt-5 lg:pt-6">
                    <h2 className="mb-2 text-sm font-semibold text-ink">Ketentuan dan Garansi</h2>
                    <p className="max-w-[68ch] whitespace-pre-line text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
                      {product.terms}
                    </p>
                  </section>
                )}
              </div>

              <aside className="rounded-lg border border-border bg-surface p-4 sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
                <div className="mb-3.5 sm:mb-4">
                  <h2 className="text-base font-semibold text-ink">Pilih Paket</h2>
                  <p className="mt-1 text-xs text-ink-secondary">
                    {product.in_stock
                      ? 'Pilih salah satu paket untuk mengaktifkan tombol pemesanan.'
                      : 'Stok sedang habis. Anda bisa menanyakan jadwal restock ke admin.'}
                  </p>
                </div>

                {product.packages.length === 0 ? (
                  <div className="rounded-md border border-border bg-surface-subtle px-4 py-5 text-center text-sm text-ink-secondary lg:mb-5">
                    Belum ada paket tersedia untuk produk ini.
                  </div>
                ) : (
                  <div
                    role="radiogroup"
                    aria-label="Pilihan paket"
                    className="flex flex-col gap-2.5 lg:mb-5"
                  >
                    {product.packages.map((pkg) => {
                      const isSelected = selectedPackageId === pkg.id;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={!product.in_stock}
                          onClick={() => setSelectedPackageId(pkg.id)}
                          className={`flex min-h-[60px] w-full items-center justify-between gap-4 rounded-md border px-4 py-3.5 text-left transition-colors active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60 ${
                            isSelected
                              ? 'border-accent bg-accent-soft'
                              : 'border-border bg-surface hover:border-border-strong'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              aria-hidden="true"
                              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors sm:h-4 sm:w-4 ${
                                isSelected
                                  ? 'border-accent bg-accent text-white'
                                  : 'border-border-strong bg-surface'
                              }`}
                            >
                              {isSelected && (
                                <Check className="h-3 w-3 sm:h-2.5 sm:w-2.5" strokeWidth={3} />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-sm font-semibold text-ink">
                                {pkg.type}
                              </div>
                              <div className="text-xs text-ink-secondary">{pkg.duration}</div>
                            </div>
                          </div>
                          <span className="shrink-0 text-sm font-semibold text-ink tabular-nums">
                            {formatRupiah(pkg.price)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedPackage && (
                  <div className="hidden items-center justify-between gap-2 border-t border-border pt-4 text-sm lg:mb-4 lg:flex">
                    <span className="truncate text-ink-secondary">
                      {selectedPackage.type} · {selectedPackage.duration}
                    </span>
                    <span className="shrink-0 font-semibold text-ink tabular-nums">
                      {formatRupiah(selectedPackage.price)}
                    </span>
                  </div>
                )}

                {isOutOfStock ? (
                  <a
                    href={inquiryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden h-11 w-full items-center justify-center gap-2 rounded-md border border-accent bg-surface px-5 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:inline-flex"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Tanya ketersediaan
                  </a>
                ) : canOrder ? (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hidden h-11 w-full items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent lg:inline-flex"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Order via WhatsApp
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="hidden h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-md bg-surface-subtle px-5 text-sm font-semibold text-ink-muted lg:inline-flex"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Order via WhatsApp
                  </button>
                )}

                {!selectedPackage && product.in_stock && product.packages.length > 0 && (
                  <p className="mt-2.5 hidden text-center text-xs text-ink-muted lg:block">
                    Pilih paket di atas terlebih dahulu.
                  </p>
                )}
              </aside>
            </div>

            {relatedProducts.length > 0 && (
              <section className="mt-10 border-t border-border pt-8 sm:mt-14 sm:pt-10">
                <div className="mb-4 flex items-center justify-between gap-4 sm:mb-5">
                  <h2 className="text-base font-semibold text-ink sm:text-lg">
                    Aplikasi lain di {product.categories?.name || 'kategori ini'}
                  </h2>
                  {product.categories?.slug && (
                    <Link
                      to={`/?kategori=${encodeURIComponent(product.categories.slug)}`}
                      className="text-xs font-medium text-accent hover:underline whitespace-nowrap shrink-0"
                    >
                      Lihat semua
                    </Link>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                  {relatedProducts.map((item) => (
                    <ProductCard key={item.id} product={item} backTo={backTo} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {product && !loading && !error && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface px-4 pt-2.5 pb-safe lg:hidden">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <div className="min-w-0 flex-1">
              {isOutOfStock ? (
                <div className="text-xs leading-snug text-ink-muted">
                  Stok sedang habis
                </div>
              ) : selectedPackage ? (
                <>
                  <div className="truncate text-xs text-ink-secondary">
                    {selectedPackage.type} · {selectedPackage.duration}
                  </div>
                  <div className="text-sm font-bold text-ink tabular-nums">
                    {formatRupiah(selectedPackage.price)}
                  </div>
                </>
              ) : (
                <div className="text-xs leading-snug text-ink-muted">
                  Pilih paket untuk memesan
                </div>
              )}
            </div>

            {isOutOfStock ? (
              <a
                href={inquiryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md border border-accent bg-surface px-5 text-sm font-semibold text-accent transition-colors hover:bg-accent-soft active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Tanya ketersediaan
              </a>
            ) : canOrder ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-md bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.98]"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Order via WhatsApp
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex h-12 shrink-0 cursor-not-allowed items-center justify-center gap-2 rounded-md bg-surface-subtle px-5 text-sm font-semibold text-ink-muted"
              >
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Order via WhatsApp
              </button>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
