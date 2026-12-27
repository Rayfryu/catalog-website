import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { ConfigNotice } from '@/src/components/ConfigNotice';
import { Footer } from '@/src/components/Footer';
import { Header } from '@/src/components/Header';
import { ProductCard } from '@/src/components/ProductCard';
import { PromoSection } from '@/src/components/PromoSection';
import { getLowestPrice } from '@/src/lib/format';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import {
  fetchActivePromos,
  fetchCategories,
  fetchVisibleProducts,
} from '@/src/services/catalog';
import type { Category, ProductWithRelations, Promo } from '@/src/types/database';

type SortOption = 'newest' | 'cheapest' | 'expensive' | 'name';

const VALID_SORTS: SortOption[] = ['newest', 'cheapest', 'expensive', 'name'];

function parseSort(raw: string | null): SortOption {
  if (raw && VALID_SORTS.includes(raw as SortOption)) {
    return raw as SortOption;
  }
  return 'newest';
}

function CatalogSkeleton() {
  return (
    <div
      aria-label="Memuat daftar produk"
      className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4"
    >
      {Array.from({ length: 8 }).map((_, index) => (
        <div
          key={index}
          className="flex flex-col rounded-lg border border-border bg-surface p-3.5 sm:p-5"
        >
          <div className="mb-3 h-14 w-14 animate-pulse rounded-lg bg-surface-subtle sm:mb-4" />
          <div className="mb-2 h-3 w-16 animate-pulse rounded bg-surface-subtle" />
          <div className="mb-4 h-5 w-3/4 animate-pulse rounded bg-surface-subtle" />
          <div className="mt-auto border-t border-border pt-2.5 sm:pt-3">
            <div className="mb-1.5 h-3 w-14 animate-pulse rounded bg-surface-subtle" />
            <div className="mb-2 h-4 w-24 animate-pulse rounded bg-surface-subtle" />
            <div className="h-3 w-16 animate-pulse rounded bg-surface-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CatalogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  const [products, setProducts] = useState<ProductWithRelations[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);

  const searchQuery = searchParams.get('q') ?? '';
  const selectedCategory = searchParams.get('kategori') ?? 'all';
  const sortBy = parseSort(searchParams.get('urut'));
  const inStockOnly = searchParams.get('tersedia') === '1';

  const updateParams = useCallback(
    (patch: {
      q?: string;
      kategori?: string;
      urut?: SortOption;
      tersedia?: boolean;
    }) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);

          if ('q' in patch) {
            const val = (patch.q ?? '').trimStart();
            if (val) next.set('q', val);
            else next.delete('q');
          }

          if ('kategori' in patch) {
            const val = patch.kategori ?? 'all';
            if (val && val !== 'all') next.set('kategori', val);
            else next.delete('kategori');
          }

          if ('urut' in patch) {
            const val = patch.urut ?? 'newest';
            if (val !== 'newest') next.set('urut', val);
            else next.delete('urut');
          }

          if ('tersedia' in patch) {
            if (patch.tersedia) next.set('tersedia', '1');
            else next.delete('tersedia');
          }

          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const resetAllFilters = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const loadCatalog = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [categoriesData, productsData, promosData] = await Promise.all([
        fetchCategories(),
        fetchVisibleProducts(),
        fetchActivePromos(),
      ]);
      setCategories(categoriesData);
      setProducts(productsData);
      setPromos(promosData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat katalog.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const filtered = products.filter((product) => {
      if (inStockOnly && !product.in_stock) return false;

      const matchesCategory =
        selectedCategory === 'all' || product.categories?.slug === selectedCategory;
      if (!matchesCategory) return false;

      if (!query) return true;
      const inName = product.name.toLowerCase().includes(query);
      const inDesc = product.description.toLowerCase().includes(query);
      const inCategory = (product.categories?.name ?? '').toLowerCase().includes(query);
      return inName || inDesc || inCategory;
    });

    const sorted = [...filtered];
    if (sortBy === 'cheapest') {
      sorted.sort((a, b) => {
        const pa = getLowestPrice(a.packages) ?? Number.POSITIVE_INFINITY;
        const pb = getLowestPrice(b.packages) ?? Number.POSITIVE_INFINITY;
        if (pa !== pb) return pa - pb;
        return a.name.localeCompare(b.name, 'id');
      });
    } else if (sortBy === 'expensive') {
      sorted.sort((a, b) => {
        const pa = getLowestPrice(a.packages) ?? -1;
        const pb = getLowestPrice(b.packages) ?? -1;
        if (pa !== pb) return pb - pa;
        return a.name.localeCompare(b.name, 'id');
      });
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    }

    return sorted;
  }, [products, searchQuery, selectedCategory, sortBy, inStockOnly]);

  const hasActiveFilter =
    selectedCategory !== 'all' ||
    searchQuery.trim().length > 0 ||
    inStockOnly ||
    sortBy !== 'newest';

  const currentCatalogUrl = `${location.pathname}${location.search}`;

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-10 sm:px-6 sm:py-10">
        {!isSupabaseConfigured ? (
          <ConfigNotice />
        ) : (
          <>
            <section className="mb-6 flex flex-col gap-4 sm:mb-8 sm:gap-5">
              <div className="flex flex-col gap-1">
                <h1 className="text-xl font-bold tracking-tight text-ink sm:text-3xl">
                  Katalog Aplikasi
                </h1>
                <p className="text-sm text-ink-secondary">
                  Pilih aplikasi dan paket yang tersedia, lalu pesan langsung melalui WhatsApp.
                </p>
              </div>

              {!loading && !error && promos.length > 0 && <PromoSection promos={promos} />}

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="relative w-full sm:max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(event) => updateParams({ q: event.target.value })}
                    placeholder="Cari nama aplikasi..."
                    aria-label="Cari produk"
                    className="h-11 w-full rounded-md border border-border bg-surface pl-10 pr-11 text-base text-ink placeholder:text-ink-muted transition-colors focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => updateParams({ q: '' })}
                      aria-label="Hapus pencarian"
                      className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-muted hover:bg-surface-subtle hover:text-ink"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={inStockOnly}
                    onClick={() => updateParams({ tersedia: !inStockOnly })}
                    className={`min-h-[42px] flex-1 rounded-md border px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[40px] sm:flex-none sm:text-xs ${
                      inStockOnly
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    Tersedia saja
                  </button>

                  <label className="sr-only" htmlFor="catalog-sort">
                    Urutkan produk
                  </label>
                  <select
                    id="catalog-sort"
                    value={sortBy}
                    onChange={(event) => updateParams({ urut: parseSort(event.target.value) })}
                    className="h-[42px] flex-1 rounded-md border border-border bg-surface px-3 text-base font-medium text-ink focus:border-accent focus:outline-none sm:h-10 sm:flex-none sm:text-xs"
                  >
                    <option value="newest">Terbaru</option>
                    <option value="cheapest">Harga termurah</option>
                    <option value="expensive">Harga tertinggi</option>
                    <option value="name">Nama A–Z</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {categories.length > 0 ? (
                  <div
                    role="tablist"
                    aria-label="Filter kategori"
                    className="no-scrollbar -mx-4 flex snap-x items-center gap-2 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:gap-1.5 sm:overflow-visible sm:px-0 sm:pb-0"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={selectedCategory === 'all'}
                      onClick={() => updateParams({ kategori: 'all' })}
                      className={`min-h-[40px] snap-start rounded-md border px-4 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-0 sm:px-3.5 sm:py-1.5 sm:text-xs ${
                        selectedCategory === 'all'
                          ? 'border-accent bg-accent text-white'
                          : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                      }`}
                    >
                      Semua
                    </button>

                    {categories.map((category) => {
                      const active = selectedCategory === category.slug;
                      return (
                        <button
                          key={category.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => updateParams({ kategori: category.slug })}
                          className={`min-h-[40px] snap-start rounded-md border px-4 py-2 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:min-h-0 sm:px-3.5 sm:py-1.5 sm:text-xs ${
                            active
                              ? 'border-accent bg-accent text-white'
                              : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                          }`}
                        >
                          {category.name}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div />
                )}

                {!loading && !error && (
                  <div className="flex items-center justify-between gap-3 text-xs text-ink-muted sm:justify-end shrink-0">
                    <span className="tabular-nums whitespace-nowrap">
                      Menampilkan {filteredProducts.length} produk
                    </span>
                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="font-medium text-ink-secondary underline underline-offset-2 hover:text-ink whitespace-nowrap"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                )}
              </div>
            </section>

            {loading ? (
              <CatalogSkeleton />
            ) : error ? (
              <div
                role="alert"
                className="rounded-lg border border-border bg-surface px-6 py-10 text-center"
              >
                <p className="mb-1 text-sm font-semibold text-ink">Gagal memuat katalog</p>
                <p className="mb-5 text-sm text-ink-secondary">{error}</p>
                <button
                  type="button"
                  onClick={() => void loadCatalog()}
                  className="min-h-[44px] rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
                >
                  Coba lagi
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
                <p className="mb-1 text-sm font-semibold text-ink">
                  {hasActiveFilter ? 'Produk tidak ditemukan' : 'Belum ada produk'}
                </p>
                <p className="mb-5 text-sm text-ink-secondary">
                  {hasActiveFilter
                    ? 'Coba ubah kata kunci, urutan, atau nonaktifkan filter yang sedang aktif.'
                    : 'Daftar aplikasi akan tampil di sini setelah ditambahkan ke katalog.'}
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[44px] rounded-md border border-border bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle sm:min-h-0 sm:py-2"
                  >
                    Reset filter
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} backTo={currentCatalogUrl} />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
