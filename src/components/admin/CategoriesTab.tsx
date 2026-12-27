import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Check, X } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { slugify } from '@/src/lib/format';
import {
  createCategoryAdmin,
  deleteCategoryAdmin,
  updateCategoryAdmin,
} from '@/src/services/admin';
import type { Category, ProductWithRelations } from '@/src/types/database';

interface CategoriesTabProps {
  categories: Category[];
  products: ProductWithRelations[];
  onCategoriesChange: (next: Category[]) => void;
  onProductsRefresh: () => Promise<void>;
}

export function CategoriesTab({
  categories,
  products,
  onCategoriesChange,
  onProductsRefresh,
}: CategoriesTabProps) {
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editOrder, setEditOrder] = useState('0');
  const [savingEdit, setSavingEdit] = useState(false);

  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const countByCategory = (categoryId: string): number =>
    products.filter((product) => product.category_id === categoryId).length;

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const trimmed = newName.trim();
    const generatedSlug = slugify(trimmed);
    if (!trimmed || !generatedSlug) {
      setError('Nama kategori wajib diisi.');
      return;
    }

    setCreating(true);
    try {
      const created = await createCategoryAdmin({
        name: trimmed,
        slug: generatedSlug,
        sort_order: categories.length,
      });
      onCategoriesChange([...categories, created]);
      setNewName('');
      setNotice('Kategori berhasil ditambahkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan kategori.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (category: Category) => {
    setError(null);
    setNotice(null);
    setEditingId(category.id);
    setEditName(category.name);
    setEditSlug(category.slug);
    setEditOrder(String(category.sort_order));
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditSlug('');
    setEditOrder('0');
  };

  const handleSaveEdit = async (id: string) => {
    setError(null);
    setNotice(null);
    const trimmedName = editName.trim();
    const normalizedSlug = slugify(editSlug || trimmedName);
    const order = Number.parseInt(editOrder, 10);

    if (!trimmedName || !normalizedSlug) {
      setError('Nama dan slug kategori wajib diisi.');
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await updateCategoryAdmin(id, {
        name: trimmedName,
        slug: normalizedSlug,
        sort_order: Number.isFinite(order) ? order : 0,
      });
      const next = categories
        .map((cat) => (cat.id === id ? updated : cat))
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, 'id'));
      onCategoriesChange(next);
      cancelEdit();
      await onProductsRefresh();
      setNotice('Kategori berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kategori.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteCategoryAdmin(pendingDelete.id);
      onCategoriesChange(categories.filter((cat) => cat.id !== pendingDelete.id));
      await onProductsRefresh();
      setNotice('Kategori berhasil dihapus.');
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-end sm:p-5"
      >
        <div className="flex-1">
          <label htmlFor="new-category" className="mb-1.5 block text-xs font-medium text-ink">
            Tambah kategori baru
          </label>
          <input
            id="new-category"
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Contoh: Streaming, Desain, Produktivitas"
            className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50 whitespace-nowrap shrink-0 sm:h-10"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {creating ? 'Menambahkan...' : 'Tambah'}
        </button>
      </form>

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

      {categories.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface px-6 py-12 text-center">
          <p className="mb-1 text-sm font-semibold text-ink">Belum ada kategori</p>
          <p className="text-sm text-ink-secondary">
            Tambahkan kategori untuk memudahkan pembeli menyaring produk di katalog.
          </p>
        </div>
      ) : (
        <>
          {/* Tampilan kartu mobile tanpa scroll horizontal */}
          <div className="space-y-3 md:hidden">
            {categories.map((category) => {
              const isEditing = editingId === category.id;
              const productCount = countByCategory(category.id);

              return (
                <div
                  key={category.id}
                  className="rounded-lg border border-border bg-surface p-4"
                >
                  {isEditing ? (
                    <div className="space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-ink-secondary">
                          Nama kategori
                        </label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="col-span-2">
                          <label className="mb-1 block text-xs font-medium text-ink-secondary">
                            Slug
                          </label>
                          <input
                            type="text"
                            value={editSlug}
                            onChange={(e) => setEditSlug(e.target.value)}
                            className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base font-mono text-ink focus:border-accent focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-ink-secondary">
                            Urutan
                          </label>
                          <input
                            type="number"
                            value={editOrder}
                            onChange={(e) => setEditOrder(e.target.value)}
                            className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base tabular-nums text-ink focus:border-accent focus:outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={cancelEdit}
                          className="h-11 flex-1 rounded-md border border-border bg-surface text-sm font-medium text-ink disabled:opacity-50"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          disabled={savingEdit}
                          onClick={() => void handleSaveEdit(category.id)}
                          className="h-11 flex-1 rounded-md bg-accent text-sm font-medium text-white disabled:opacity-50"
                        >
                          {savingEdit ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-ink">
                          {category.name}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                          <span className="truncate font-mono">{category.slug}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{productCount} produk</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(category)}
                          aria-label={`Edit kategori ${category.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary active:bg-surface-subtle"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPendingDelete(category)}
                          aria-label={`Hapus kategori ${category.name}`}
                          className="flex h-10 w-10 items-center justify-center rounded-md border border-danger/25 bg-surface text-danger active:bg-danger-soft"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Tabel desktop */}
          <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs font-medium text-ink-muted">
                  <th className="px-4 py-3">Nama</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3 text-right">Urutan</th>
                  <th className="px-4 py-3 text-right">Produk</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {categories.map((category) => {
                  const isEditing = editingId === category.id;
                  const productCount = countByCategory(category.id);

                  return (
                    <tr key={category.id} className="hover:bg-surface-subtle/40">
                      <td className="px-4 py-3 font-medium text-ink">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label="Nama kategori"
                            className="h-9 w-full min-w-[140px] rounded-md border border-border bg-surface px-2.5 text-sm focus:border-accent focus:outline-none"
                          />
                        ) : (
                          category.name
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editSlug}
                            onChange={(e) => setEditSlug(e.target.value)}
                            aria-label="Slug kategori"
                            className="h-9 w-full min-w-[140px] rounded-md border border-border bg-surface px-2.5 font-mono text-xs focus:border-accent focus:outline-none"
                          />
                        ) : (
                          category.slug
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editOrder}
                            onChange={(e) => setEditOrder(e.target.value)}
                            aria-label="Urutan kategori"
                            className="h-9 w-20 rounded-md border border-border bg-surface px-2.5 text-right text-sm tabular-nums focus:border-accent focus:outline-none"
                          />
                        ) : (
                          category.sort_order
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                        {productCount}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={() => void handleSaveEdit(category.id)}
                                aria-label="Simpan kategori"
                                className="rounded-md p-1.5 text-accent transition-colors hover:bg-accent-soft disabled:opacity-50"
                              >
                                <Check className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={savingEdit}
                                onClick={cancelEdit}
                                aria-label="Batal edit kategori"
                                className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(category)}
                                aria-label={`Edit kategori ${category.name}`}
                                className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(category)}
                                aria-label={`Hapus kategori ${category.name}`}
                                className="rounded-md p-1.5 text-danger transition-colors hover:bg-danger-soft"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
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

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus kategori?"
        description={
          pendingDelete
            ? `Kategori "${pendingDelete.name}" akan dihapus. Produk yang menggunakan kategori ini tetap tampil tanpa kategori.`
            : ''
        }
        confirmLabel="Hapus kategori"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
