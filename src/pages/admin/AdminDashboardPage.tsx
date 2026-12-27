import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ExternalLink, LogOut, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CategoriesTab } from '@/src/components/admin/CategoriesTab';
import { ProductFormModal } from '@/src/components/admin/ProductFormModal';
import { PromosTab } from '@/src/components/admin/PromosTab';
import { RequireAdmin } from '@/src/components/admin/RequireAdmin';
import { SalesTab } from '@/src/components/admin/SalesTab';
import { SettingsTab } from '@/src/components/admin/SettingsTab';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { ProductLogo } from '@/src/components/ProductLogo';
import { STORE_CONFIG } from '@/src/config/store';
import { formatRupiah, getLowestPrice } from '@/src/lib/format';
import {
  deleteProductAdmin,
  fetchAllProductsAdmin,
  signOutAdmin,
  toggleProductFieldAdmin,
} from '@/src/services/admin';
import { fetchCategories, fetchWhatsappNumber } from '@/src/services/catalog';
import type { Category, ProductWithRelations } from '@/src/types/database';

type DashboardTab = 'products' | 'promos' | 'sales' | 'categories' | 'settings';

function DashboardContent({ adminEmail }: { adminEmail: string | null }) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<DashboardTab>('products');
  const [products, setProducts] = useState<ProductWithRelations[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [whatsappNumber, setWhatsappNumber] = useState<string>(STORE_CONFIG.defaultWhatsappNumber);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductWithRelations | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProductWithRelations | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [productsData, categoriesData, waNumber] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchCategories(),
        fetchWhatsappNumber(),
      ]);
      setProducts(productsData);
      setCategories(categoriesData);
      setWhatsappNumber(waNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshProducts = useCallback(async () => {
    const productsData = await fetchAllProductsAdmin();
    setProducts(productsData);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(query) ||
        product.slug.toLowerCase().includes(query) ||
        (product.categories?.name ?? '').toLowerCase().includes(query)
    );
  }, [products, searchQuery]);

  const handleToggle = async (
    product: ProductWithRelations,
    field: 'is_visible' | 'in_stock'
  ) => {
    const key = `${product.id}-${field}`;
    const nextValue = !product[field];
    setTogglingKey(key);
    setError(null);
    setNotice(null);

    try {
      await toggleProductFieldAdmin(product.id, field, nextValue);
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, [field]: nextValue } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status produk.');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setNotice(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (product: ProductWithRelations) => {
    setEditingProduct(product);
    setNotice(null);
    setModalOpen(true);
  };

  const handleProductSaved = (saved: ProductWithRelations, isEdit: boolean) => {
    setModalOpen(false);
    setEditingProduct(null);
    setProducts((prev) => {
      if (isEdit) {
        return prev.map((item) => (item.id === saved.id ? saved : item));
      }
      return [saved, ...prev];
    });
    setNotice(isEdit ? 'Perubahan produk berhasil disimpan.' : 'Produk baru berhasil ditambahkan.');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteProductAdmin(pendingDelete.id, pendingDelete.logo_path);
      setProducts((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      setNotice('Produk berhasil dihapus.');
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus produk.');
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await signOutAdmin();
      navigate(`/${STORE_CONFIG.adminPath}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal keluar dari akun.');
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-20 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <span className="text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0">
              {STORE_CONFIG.name}
            </span>
            <span aria-hidden="true" className="text-ink-muted">
              /
            </span>
            <span className="truncate text-sm font-medium text-ink-secondary">Admin</span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {adminEmail && (
              <span className="hidden max-w-[200px] truncate text-xs text-ink-muted md:inline">
                {adminEmail}
              </span>
            )}
            <Link
              to="/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Lihat katalog"
              className="inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-md border border-border bg-surface text-xs font-medium text-ink transition-colors hover:bg-surface-subtle sm:h-9 sm:w-auto sm:px-3 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Lihat katalog</span>
            </Link>
            <button
              type="button"
              disabled={loggingOut}
              onClick={() => void handleLogout()}
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50 sm:h-9 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-4 py-5 pb-10 sm:px-6 sm:py-8">
        <div
          role="tablist"
          aria-label="Navigasi dashboard"
          className="no-scrollbar -mx-4 mb-5 flex items-center overflow-x-auto border-b border-border px-4 sm:mx-0 sm:mb-6 sm:gap-1 sm:overflow-visible sm:px-0"
        >
          {(
            [
              { id: 'products', label: 'Produk' },
              { id: 'promos', label: 'Promo' },
              { id: 'sales', label: 'Penjualan' },
              { id: 'categories', label: 'Kategori' },
              { id: 'settings', label: 'Pengaturan' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveTab(tab.id);
                  setError(null);
                  setNotice(null);
                }}
                className={`-mb-px min-h-[44px] flex-1 border-b-2 px-3 py-2.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 sm:flex-none sm:px-4 sm:text-sm ${
                  active
                    ? 'border-accent text-ink'
                    : 'border-transparent text-ink-secondary hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-lg border border-border bg-surface"
              />
            ))}
          </div>
        ) : error && products.length === 0 && activeTab === 'products' ? (
          <div
            role="alert"
            className="rounded-lg border border-border bg-surface px-6 py-10 text-center"
          >
            <p className="mb-1 text-sm font-semibold text-ink">Gagal memuat dashboard</p>
            <p className="mb-5 text-sm text-ink-secondary">{error}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
            >
              Coba lagi
            </button>
          </div>
        ) : activeTab === 'products' ? (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari produk..."
                  className="h-11 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99] whitespace-nowrap shrink-0 sm:h-10"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tambah produk
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
              >
                {error}
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-md border border-accent/25 bg-accent-soft px-4 py-3 text-sm text-accent"
              >
                {notice}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
                <p className="mb-1 text-sm font-semibold text-ink">
                  {searchQuery.trim() ? 'Produk tidak ditemukan' : 'Belum ada produk'}
                </p>
                <p className="mb-5 text-sm text-ink-secondary">
                  {searchQuery.trim()
                    ? 'Coba kata kunci lain.'
                    : 'Mulai dengan menambahkan aplikasi pertama Anda ke katalog.'}
                </p>
                {!searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={handleOpenAdd}
                    className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Tambah produk
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Tampilan kartu mobile tanpa scroll horizontal */}
                <div className="space-y-3 md:hidden">
                  {filteredProducts.map((product) => {
                    const lowestPrice = getLowestPrice(product.packages);
                    const busyVisible = togglingKey === `${product.id}-is_visible`;
                    const busyStock = togglingKey === `${product.id}-in_stock`;

                    return (
                      <div
                        key={product.id}
                        className="rounded-lg border border-border bg-surface p-4"
                      >
                        <div className="flex items-start gap-3">
                          <ProductLogo
                            name={product.name}
                            logoUrl={product.logo_url}
                            size="md"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-ink">
                              {product.name}
                            </div>
                            <div className="mt-0.5 text-xs text-ink-muted">
                              {product.categories?.name || 'Lainnya'} · {product.packages.length} paket
                            </div>
                            <div className="mt-1.5 text-sm font-semibold text-ink tabular-nums">
                              {lowestPrice !== null ? `Mulai ${formatRupiah(lowestPrice)}` : 'Belum ada harga'}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-border pt-3">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyVisible}
                              onClick={() => void handleToggle(product, 'is_visible')}
                              className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                product.is_visible
                                  ? 'border-accent/30 bg-accent-soft text-accent'
                                  : 'border-border bg-surface-subtle text-ink-secondary'
                              }`}
                            >
                              {product.is_visible ? 'Tampil' : 'Sembunyi'}
                            </button>
                            <button
                              type="button"
                              disabled={busyStock}
                              onClick={() => void handleToggle(product, 'in_stock')}
                              className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                product.in_stock
                                  ? 'border-accent/30 bg-accent-soft text-accent'
                                  : 'border-border bg-surface-subtle text-ink-secondary'
                              }`}
                            >
                              {product.in_stock ? 'Tersedia' : 'Habis'}
                            </button>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(product)}
                              aria-label={`Edit ${product.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary active:bg-surface-subtle"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(product)}
                              aria-label={`Hapus ${product.name}`}
                              className="flex h-10 w-10 items-center justify-center rounded-md border border-danger/25 bg-surface text-danger active:bg-danger-soft"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Tabel desktop */}
                <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-xs font-medium text-ink-muted">
                        <th className="px-4 py-3">Produk</th>
                        <th className="px-4 py-3">Kategori</th>
                        <th className="px-4 py-3 text-right">Mulai dari</th>
                        <th className="px-4 py-3">Tampil</th>
                        <th className="px-4 py-3">Stok</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredProducts.map((product) => {
                        const lowestPrice = getLowestPrice(product.packages);
                        const busyVisible = togglingKey === `${product.id}-is_visible`;
                        const busyStock = togglingKey === `${product.id}-in_stock`;

                        return (
                          <tr key={product.id} className="hover:bg-surface-subtle/40">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                <ProductLogo
                                  name={product.name}
                                  logoUrl={product.logo_url}
                                  size="sm"
                                />
                                <div className="min-w-0">
                                  <div className="truncate font-medium text-ink">{product.name}</div>
                                  <div className="text-xs text-ink-muted tabular-nums">
                                    {product.packages.length} paket
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-ink-secondary">
                              {product.categories?.name || 'Lainnya'}
                            </td>
                            <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">
                              {lowestPrice !== null ? formatRupiah(lowestPrice) : '-'}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                disabled={busyVisible}
                                onClick={() => void handleToggle(product, 'is_visible')}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                  product.is_visible
                                    ? 'border-accent/30 bg-accent-soft text-accent'
                                    : 'border-border bg-surface-subtle text-ink-secondary hover:text-ink'
                                }`}
                              >
                                {product.is_visible ? 'Tampil' : 'Sembunyi'}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                disabled={busyStock}
                                onClick={() => void handleToggle(product, 'in_stock')}
                                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                                  product.in_stock
                                    ? 'border-accent/30 bg-accent-soft text-accent'
                                    : 'border-border bg-surface-subtle text-ink-secondary hover:text-ink'
                                }`}
                              >
                                {product.in_stock ? 'Tersedia' : 'Habis'}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEdit(product)}
                                  aria-label={`Edit ${product.name}`}
                                  className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPendingDelete(product)}
                                  aria-label={`Hapus ${product.name}`}
                                  className="rounded-md p-1.5 text-danger transition-colors hover:bg-danger-soft"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        ) : activeTab === 'promos' ? (
          <PromosTab
            products={products}
            categories={categories}
            whatsappNumber={whatsappNumber}
          />
        ) : activeTab === 'sales' ? (
          <SalesTab products={products} />
        ) : activeTab === 'categories' ? (
          <CategoriesTab
            categories={categories}
            products={products}
            onCategoriesChange={setCategories}
            onProductsRefresh={refreshProducts}
          />
        ) : (
          <SettingsTab whatsappNumber={whatsappNumber} onSaved={setWhatsappNumber} />
        )}
      </main>

      <ProductFormModal
        open={modalOpen}
        product={editingProduct}
        categories={categories}
        onClose={() => {
          setModalOpen(false);
          setEditingProduct(null);
        }}
        onSaved={handleProductSaved}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus produk?"
        description={
          pendingDelete
            ? `Produk "${pendingDelete.name}" beserta seluruh paketnya akan dihapus permanen.`
            : ''
        }
        confirmLabel="Hapus produk"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

export function AdminDashboardPage() {
  return <RequireAdmin>{(email) => <DashboardContent adminEmail={email} />}</RequireAdmin>;
}
