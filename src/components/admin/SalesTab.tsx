import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';
import { getLocalTodayIso, SaleFormModal } from '@/src/components/admin/SaleFormModal';
import { formatRupiah } from '@/src/lib/format';
import { deleteSaleAdmin, fetchSalesAdmin } from '@/src/services/admin';
import type { ProductWithRelations, SaleRecord } from '@/src/types/database';

type PeriodFilter = 'today' | '7d' | 'month' | 'all' | 'custom';

interface SalesTabProps {
  products: ProductWithRelations[];
}

function formatDateId(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function getDaysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMonthStartIso(): string {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function SalesTab({ products }: SalesTabProps) {
  const todayIso = getLocalTodayIso();
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [period, setPeriod] = useState<PeriodFilter>('today');
  const [customDate, setCustomDate] = useState(todayIso);
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<SaleRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SaleRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSales = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSalesAdmin();
      setSales(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan penjualan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  const periodSales = useMemo(() => {
    const start7d = getDaysAgoIso(6);
    const monthStart = getMonthStartIso();

    return sales.filter((sale) => {
      if (period === 'today') return sale.sale_date === todayIso;
      if (period === '7d') return sale.sale_date >= start7d && sale.sale_date <= todayIso;
      if (period === 'month') return sale.sale_date >= monthStart && sale.sale_date <= todayIso;
      if (period === 'custom') return sale.sale_date === customDate;
      return true;
    });
  }, [sales, period, customDate, todayIso]);

  const filteredSales = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return periodSales;
    return periodSales.filter((sale) => {
      return (
        sale.product_name.toLowerCase().includes(query) ||
        sale.package_label.toLowerCase().includes(query) ||
        sale.buyer_contact.toLowerCase().includes(query) ||
        sale.payment_method.toLowerCase().includes(query) ||
        sale.notes.toLowerCase().includes(query)
      );
    });
  }, [periodSales, searchQuery]);

  const summary = useMemo(() => {
    let totalUnits = 0;
    let totalRevenue = 0;
    const byProduct = new Map<string, { name: string; units: number; revenue: number }>();

    for (const sale of filteredSales) {
      totalUnits += sale.quantity;
      totalRevenue += sale.total_price;
      const key = sale.product_name.toLowerCase();
      const current = byProduct.get(key) ?? {
        name: sale.product_name,
        units: 0,
        revenue: 0,
      };
      current.units += sale.quantity;
      current.revenue += sale.total_price;
      byProduct.set(key, current);
    }

    const breakdown = [...byProduct.values()].sort((a, b) => {
      if (b.units !== a.units) return b.units - a.units;
      return b.revenue - a.revenue;
    });

    return {
      transactions: filteredSales.length,
      totalUnits,
      totalRevenue,
      topProduct: breakdown[0] ?? null,
      breakdown,
    };
  }, [filteredSales]);

  const handleSaved = (saved: SaleRecord, isEdit: boolean) => {
    setModalOpen(false);
    setEditingSale(null);
    setSales((prev) => {
      const next = isEdit ? prev.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...prev];
      return next.sort((a, b) => {
        if (b.sale_date !== a.sale_date) return b.sale_date.localeCompare(a.sale_date);
        return b.created_at.localeCompare(a.created_at);
      });
    });
    setNotice(isEdit ? 'Laporan penjualan diperbarui.' : 'Penjualan baru berhasil dicatat.');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      await deleteSaleAdmin(pendingDelete.id);
      setSales((prev) => prev.filter((item) => item.id !== pendingDelete.id));
      setNotice('Catatan penjualan dihapus.');
      setPendingDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus catatan penjualan.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredSales.length === 0) return;

    const headers = [
      'Tanggal',
      'Produk',
      'Paket',
      'Jumlah',
      'Harga Satuan',
      'Total',
      'Pembayaran',
      'Pembeli',
      'Catatan',
    ];
    const rows = filteredSales.map((sale) => [
      sale.sale_date,
      sale.product_name,
      sale.package_label,
      sale.quantity,
      sale.unit_price,
      sale.total_price,
      sale.payment_method,
      sale.buyer_contact,
      sale.notes,
    ]);

    const csv = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\n');

    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const suffix = period === 'custom' ? customDate : period;
    link.download = `laporan-penjualan-${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const defaultModalDate = period === 'custom' ? customDate : todayIso;

  return (
    <div className="space-y-5">
      {/* Filter periode + aksi utama */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {(
            [
              { id: 'today', label: 'Hari ini' },
              { id: '7d', label: '7 hari' },
              { id: 'month', label: 'Bulan ini' },
              { id: 'all', label: 'Semua' },
              { id: 'custom', label: 'Pilih tanggal' },
            ] as const
          ).map((item) => {
            const active = period === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`min-h-[40px] rounded-md border px-3.5 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 sm:min-h-[34px] sm:px-3 sm:text-xs ${
                  active
                    ? 'border-accent bg-accent text-white'
                    : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingSale(null);
            setNotice(null);
            setModalOpen(true);
          }}
          className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99] whitespace-nowrap shrink-0 sm:h-10"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Catat penjualan
        </button>
      </div>

      {period === 'custom' && (
        <div className="max-w-xs">
          <label htmlFor="sales-custom-date" className="mb-1.5 block text-xs font-medium text-ink">
            Tanggal laporan
          </label>
          <input
            id="sales-custom-date"
            type="date"
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
          />
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-danger/30 bg-danger-soft px-4 py-3 text-sm text-danger"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadSales()}
              className="self-start text-xs font-semibold underline sm:self-auto shrink-0"
            >
              Muat ulang
            </button>
          </div>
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
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div
                key={index}
                className="h-20 animate-pulse rounded-lg border border-border bg-surface"
              />
            ))}
          </div>
          <div className="h-24 animate-pulse rounded-lg border border-border bg-surface" />
        </div>
      ) : (
        <>
          {/* Ringkasan penjualan */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs text-ink-muted">Produk terjual</div>
              <div className="mt-1 text-xl font-bold text-ink tabular-nums sm:text-2xl">
                {summary.totalUnits} <span className="text-xs font-medium text-ink-muted">unit</span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs text-ink-muted">Total omzet</div>
              <div className="mt-1 truncate text-xl font-bold text-ink tabular-nums sm:text-2xl">
                {formatRupiah(summary.totalRevenue)}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs text-ink-muted">Transaksi</div>
              <div className="mt-1 text-xl font-bold text-ink tabular-nums sm:text-2xl">
                {summary.transactions}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4">
              <div className="text-xs text-ink-muted">Terlaris</div>
              <div className="mt-1 truncate text-sm font-semibold text-ink sm:text-base">
                {summary.topProduct ? summary.topProduct.name : '-'}
              </div>
              {summary.topProduct && (
                <div className="text-xs text-ink-muted tabular-nums">
                  {summary.topProduct.units} unit terjual
                </div>
              )}
            </div>
          </div>

          {/* Rekap per produk */}
          {summary.breakdown.length > 0 && (
            <section className="rounded-lg border border-border bg-surface p-4 sm:p-5">
              <h3 className="mb-3 text-sm font-semibold text-ink">Rekap per produk</h3>
              <ul className="divide-y divide-border">
                {summary.breakdown.slice(0, 8).map((item) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="truncate font-medium text-ink block">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-4 shrink-0 tabular-nums">
                      <span className="text-xs text-ink-secondary">{item.units} unit</span>
                      <span className="min-w-[84px] text-right font-semibold text-ink">
                        {formatRupiah(item.revenue)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Pencarian & ekspor CSV */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari produk, pembeli, metode..."
                className="h-11 w-full rounded-md border border-border bg-surface pl-9 pr-3 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              />
            </div>

            {filteredSales.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-3.5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle whitespace-nowrap shrink-0 sm:h-10 sm:text-xs"
              >
                <Download className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                Unduh CSV
              </button>
            )}
          </div>

          {/* Daftar transaksi */}
          {filteredSales.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface px-6 py-12 text-center">
              <p className="mb-1 text-sm font-semibold text-ink">
                {searchQuery.trim()
                  ? 'Transaksi tidak ditemukan'
                  : 'Belum ada laporan penjualan pada periode ini'}
              </p>
              <p className="mb-5 text-sm text-ink-secondary">
                {searchQuery.trim()
                  ? 'Coba kata kunci atau periode lain.'
                  : 'Catat transaksi pertama untuk mulai melihat rekap penjualan dan omzet.'}
              </p>
              {!searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSale(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-accent-hover sm:min-h-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Catat penjualan
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Kartu mobile */}
              <div className="space-y-3 md:hidden">
                {filteredSales.map((sale) => (
                  <div
                    key={sale.id}
                    className="rounded-lg border border-border bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-ink-muted">{formatDateId(sale.sale_date)}</div>
                        <div className="mt-0.5 truncate text-sm font-semibold text-ink">
                          {sale.product_name}
                        </div>
                        {sale.package_label && (
                          <div className="truncate text-xs text-ink-secondary">
                            {sale.package_label}
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-bold text-ink tabular-nums">
                          {formatRupiah(sale.total_price)}
                        </div>
                        <div className="text-xs text-ink-muted tabular-nums">
                          {sale.quantity} × {formatRupiah(sale.unit_price)}
                        </div>
                      </div>
                    </div>

                    {(sale.payment_method || sale.buyer_contact || sale.notes) && (
                      <div className="mt-2.5 space-y-1 border-t border-border pt-2.5 text-xs text-ink-secondary">
                        {(sale.payment_method || sale.buyer_contact) && (
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {sale.payment_method && <span>{sale.payment_method}</span>}
                            {sale.payment_method && sale.buyer_contact && (
                              <span aria-hidden="true">·</span>
                            )}
                            {sale.buyer_contact && <span>{sale.buyer_contact}</span>}
                          </div>
                        )}
                        {sale.notes && <p className="text-ink-muted">{sale.notes}</p>}
                      </div>
                    )}

                    <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-border pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSale(sale);
                          setNotice(null);
                          setModalOpen(true);
                        }}
                        aria-label={`Edit penjualan ${sale.product_name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-md border border-border bg-surface text-ink-secondary active:bg-surface-subtle"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(sale)}
                        aria-label={`Hapus penjualan ${sale.product_name}`}
                        className="flex h-10 w-10 items-center justify-center rounded-md border border-danger/25 bg-surface text-danger active:bg-danger-soft"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabel desktop */}
              <div className="hidden overflow-x-auto rounded-lg border border-border bg-surface md:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium text-ink-muted">
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Produk</th>
                      <th className="px-4 py-3 text-right">Qty</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Pembayaran</th>
                      <th className="px-4 py-3">Pembeli</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-surface-subtle/40">
                        <td className="px-4 py-3 whitespace-nowrap text-xs text-ink-secondary">
                          {formatDateId(sale.sale_date)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-ink">{sale.product_name}</div>
                          {(sale.package_label || sale.notes) && (
                            <div className="max-w-[260px] truncate text-xs text-ink-muted">
                              {sale.package_label}
                              {sale.package_label && sale.notes ? ' · ' : ''}
                              {sale.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-ink-secondary">
                          {sale.quantity}
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                          {formatRupiah(sale.total_price)}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {sale.payment_method || '-'}
                        </td>
                        <td className="px-4 py-3 text-xs text-ink-secondary">
                          {sale.buyer_contact || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingSale(sale);
                                setNotice(null);
                                setModalOpen(true);
                              }}
                              aria-label={`Edit penjualan ${sale.product_name}`}
                              className="rounded-md p-1.5 text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingDelete(sale)}
                              aria-label={`Hapus penjualan ${sale.product_name}`}
                              className="rounded-md p-1.5 text-danger transition-colors hover:bg-danger-soft"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      <SaleFormModal
        open={modalOpen}
        sale={editingSale}
        products={products}
        defaultDate={defaultModalDate}
        onClose={() => {
          setModalOpen(false);
          setEditingSale(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Hapus catatan penjualan?"
        description={
          pendingDelete
            ? `Transaksi "${pendingDelete.product_name}" (${formatRupiah(pendingDelete.total_price)}) pada ${formatDateId(pendingDelete.sale_date)} akan dihapus permanen.`
            : ''
        }
        confirmLabel="Hapus transaksi"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
