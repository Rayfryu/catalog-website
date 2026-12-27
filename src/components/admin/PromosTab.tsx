import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { PromoFormModal } from '@/src/components/admin/PromoFormModal';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { formatShortDateId, getSafeImageUrl } from '@/src/lib/format';
import {
  deletePromoAdmin,
  fetchAllPromosAdmin,
  togglePromoActiveAdmin,
} from '@/src/services/admin';
import type { Category, ProductWithRelations, Promo } from '@/src/types/database';

interface PromosTabProps {
  products: ProductWithRelations[];
  categories: Category[];
  whatsappNumber: string;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PromosTab({ products, categories, whatsappNumber }: PromosTabProps) {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Promo | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Promo | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAllPromosAdmin();
      setPromos(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar promo.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const handleOpenAdd = () => {
    setEditingPromo(null);
    setNotice(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (promo: Promo) => {
    setEditingPromo(promo);
    setNotice(null);
    setModalOpen(true);
  };

  const handleSaved = (saved: Promo, isEdit: boolean) => {
    setModalOpen(false);
    setEditingPromo(null);
    setPromos((prev) => {
      const next = isEdit
        ? prev.map((item) => (item.id === saved.id ? saved : item))
        : [saved, ...prev];
      return [...next].sort((a, b) => {
        if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
        return b.created_at.localeCompare(a.created_at);
      });
    });
    setNotice(isEdit ? 'Perubahan promo berhasil disimpan.' : 'Card promo berhasil ditambahkan.');
  };

  const handleToggleActive = async (promo: Promo) => {
    const nextValue = !promo.is_active;
    setTogglingId(promo.id);
    setError(null);
    setNotice(null);
    try {
      await togglePromoActiveAdmin(promo.id, nextValue);
      setPromos((prev) =>
        prev.map((item) => (item.id === promo.id ? { ...item, is_active: nextValue } : item))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status promo.');
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deletePromoAdmin(pendingDelete.id, pendingDelete.image_path);
      setPromos((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      setNotice('Card promo berhasil dihapus.');
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus promo.');
    } finally {
      setDeleting(false);
    }
  };

  const todayIso = getTodayIso();

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold text-ink">Card Promo</h2>
          <p className="text-sm text-ink-secondary">
            Promo yang aktif dan belum kedaluwarsa akan tampil di bagian atas katalog pembeli.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99] whitespace-nowrap shrink-0 sm:h-10"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Tambah promo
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

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-20 animate-pulse rounded-lg border border-border bg-surface"
            />
          ))}
        </div>
      ) : promos.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface px-6 py-14 text-center">
          <p className="mb-1 text-sm font-semibold text-ink">Belum ada card promo</p>
          <p className="mb-5 text-sm text-ink-secondary">
            Buat card promo untuk menampilkan penawaran spesial, kode diskon, atau paket hemat.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah promo
          </button>
        </div>
      ) : (
        <>
          {/* Tampilan kartu mobile */}
          <div className="space-y-3 md:hidden">
            {promos.map((promo) => {
              const safeImage = getSafeImageUrl(promo.image_url);
              const isExpired = Boolean(promo.valid_until && promo.valid_until < todayIso);
              const validLabel = formatShortDateId(promo.valid_until);
              const busy = togglingId === promo.id;

              return (
                <div key={promo.id} className="rounded-lg border border-border bg-surface p-4">
                  <div className="flex items-start gap-3">
                    {safeImage && (
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-md border border-border bg-surface-subtle">
                        <img
                          src={safeImage}
                          alt={promo.title}
                          className="h-full w-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      {promo.highlight_label.trim() && (
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-accent">
                          {promo.highlight_label.trim()}
                        </p>
                      )}
                      <div className="truncate text-sm font-semibold text-ink">{promo.title}</div>
                      <div className="mt-0.5 text-xs text-ink-muted">
                        {promo.promo_code.trim() ? `Kode: ${promo.promo_code.trim()} · ` : ''}
                        {validLabel ? `s.d. ${validLabel}` : 'Tanpa batas waktu'}
                      </div>
                      {isExpired && (
                        <div className="mt-1 text-xs font-medium text-danger">Kedaluwarsa</div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggleActive(promo)}
                      className={`min-h-[38px] rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                        promo.is_active
                          ? 'border-accent/30 bg-accent-soft text-accent'
                          : 'border-border bg-surface-subtle text-ink-secondary'
                      }`}
                    >
                      {promo.is_active ? 'Aktif' : 'Nonaktif'}
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(promo)}
                        aria-label={`Edit ${promo.title}`}
                        className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary active:bg-surface-subtle"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(promo)}
                        aria-label={`Hapus ${promo.title}`}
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
                  <th className="px-4 py-3">Promo</th>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Berlaku sampai</th>
                  <th className="px-4 py-3 text-right">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {promos.map((promo) => {
                  const safeImage = getSafeImageUrl(promo.image_url);
                  const isExpired = Boolean(promo.valid_until && promo.valid_until < todayIso);
                  const validLabel = formatShortDateId(promo.valid_until);
                  const busy = togglingId === promo.id;

                  return (
                    <tr key={promo.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {safeImage && (
                            <div className="h-10 w-16 shrink-0 overflow-hidden rounded border border-border bg-surface-subtle">
                              <img
                                src={safeImage}
                                alt={promo.title}
                                className="h-full w-full object-cover"
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink">{promo.title}</div>
                            <div className="truncate text-xs text-ink-muted">
                              {promo.highlight_label.trim() || promo.subtitle.trim() || '-'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-medium tracking-wide text-ink-secondary">
                        {promo.promo_code.trim() || '-'}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {validLabel ? (
                          <span className={isExpired ? 'text-danger' : undefined}>
                            {validLabel}
                            {isExpired ? ' (kedaluwarsa)' : ''}
                          </span>
                        ) : (
                          'Selamanya'
                        )}
                      </td>
                      <td className="px-4 py-3 text-right text-ink-secondary tabular-nums">
                        {promo.sort_order}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleActive(promo)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:opacity-50 ${
                            promo.is_active
                              ? 'border-accent/30 bg-accent-soft text-accent'
                              : 'border-border bg-surface-subtle text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {promo.is_active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(promo)}
                            aria-label={`Edit ${promo.title}`}
                            className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(promo)}
                            aria-label={`Hapus ${promo.title}`}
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

      <PromoFormModal
        open={modalOpen}
        promo={editingPromo}
        products={products}
        categories={categories}
        whatsappNumber={whatsappNumber}
        onClose={() => {
          setModalOpen(false);
          setEditingPromo(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus card promo?"
        description={
          pendingDelete
            ? `Promo "${pendingDelete.title}" akan dihapus permanen dari katalog.`
            : ''
        }
        confirmLabel="Hapus promo"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
