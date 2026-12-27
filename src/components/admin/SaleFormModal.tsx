import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { formatRupiah } from '@/src/lib/format';
import { createSaleAdmin, updateSaleAdmin } from '@/src/services/admin';
import type { ProductWithRelations, SaleRecord } from '@/src/types/database';

interface SaleFormModalProps {
  open: boolean;
  sale: SaleRecord | null;
  products: ProductWithRelations[];
  defaultDate: string;
  onClose: () => void;
  onSaved: (saved: SaleRecord, isEdit: boolean) => void;
}

const PAYMENT_OPTIONS = ['QRIS', 'Transfer Bank', 'DANA', 'GoPay', 'OVO', 'Tunai'];
const MANUAL_PRODUCT_VALUE = '__manual__';

export function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function SaleFormModal({
  open,
  sale,
  products,
  defaultDate,
  onClose,
  onSaved,
}: SaleFormModalProps) {
  const isEdit = Boolean(sale);

  const [saleDate, setSaleDate] = useState(defaultDate);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [productName, setProductName] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [packageLabel, setPackageLabel] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);

    if (sale) {
      setSaleDate(sale.sale_date);
      setSelectedProductId(
        sale.product_id && products.some((p) => p.id === sale.product_id)
          ? sale.product_id
          : MANUAL_PRODUCT_VALUE
      );
      setProductName(sale.product_name);
      setSelectedPackageId('');
      setPackageLabel(sale.package_label);
      setQuantity(String(sale.quantity));
      setUnitPrice(String(sale.unit_price));
      setBuyerContact(sale.buyer_contact);
      setPaymentMethod(sale.payment_method);
      setNotes(sale.notes);
    } else {
      setSaleDate(defaultDate || getLocalTodayIso());
      const firstProduct = products[0];
      if (firstProduct) {
        setSelectedProductId(firstProduct.id);
        setProductName(firstProduct.name);
        const firstPkg = firstProduct.packages[0];
        if (firstPkg) {
          setSelectedPackageId(firstPkg.id);
          setPackageLabel(`${firstPkg.type} · ${firstPkg.duration}`);
          setUnitPrice(String(firstPkg.price));
        } else {
          setSelectedPackageId('');
          setPackageLabel('');
          setUnitPrice('');
        }
      } else {
        setSelectedProductId(MANUAL_PRODUCT_VALUE);
        setProductName('');
        setSelectedPackageId('');
        setPackageLabel('');
        setUnitPrice('');
      }
      setQuantity('1');
      setBuyerContact('');
      setPaymentMethod('');
      setNotes('');
    }
  }, [open, sale, products, defaultDate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  const selectedProduct =
    selectedProductId && selectedProductId !== MANUAL_PRODUCT_VALUE
      ? products.find((item) => item.id === selectedProductId) ?? null
      : null;

  const handleProductChange = (value: string) => {
    setSelectedProductId(value);
    if (value === MANUAL_PRODUCT_VALUE) {
      setSelectedPackageId('');
      return;
    }
    const found = products.find((item) => item.id === value);
    if (!found) return;
    setProductName(found.name);
    const firstPkg = found.packages[0];
    if (firstPkg) {
      setSelectedPackageId(firstPkg.id);
      setPackageLabel(`${firstPkg.type} · ${firstPkg.duration}`);
      setUnitPrice(String(firstPkg.price));
    } else {
      setSelectedPackageId('');
      setPackageLabel('');
      setUnitPrice('');
    }
  };

  const handlePackageChange = (pkgId: string) => {
    setSelectedPackageId(pkgId);
    const foundPkg = selectedProduct?.packages.find((pkg) => pkg.id === pkgId);
    if (!foundPkg) return;
    setPackageLabel(`${foundPkg.type} · ${foundPkg.duration}`);
    setUnitPrice(String(foundPkg.price));
  };

  const numericQty = Math.max(0, Number.parseInt(quantity.replace(/[^\d]/g, ''), 10) || 0);
  const numericUnitPrice = Math.max(0, Number.parseInt(unitPrice.replace(/[^\d]/g, ''), 10) || 0);
  const computedTotal = numericQty * numericUnitPrice;

  const adjustQty = (delta: number) => {
    const next = Math.max(1, (numericQty || 1) + delta);
    setQuantity(String(next));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    if (!saleDate) {
      setFormError('Tanggal penjualan wajib diisi.');
      return;
    }
    if (!productName.trim()) {
      setFormError('Nama produk wajib diisi.');
      return;
    }
    if (numericQty < 1) {
      setFormError('Jumlah terjual minimal 1.');
      return;
    }
    if (unitPrice.replace(/[^\d]/g, '') === '' || numericUnitPrice < 0) {
      setFormError('Harga satuan wajib berupa angka valid.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        sale_date: saleDate,
        product_id: selectedProduct ? selectedProduct.id : null,
        product_name: productName.trim(),
        package_label: packageLabel.trim(),
        quantity: numericQty,
        unit_price: numericUnitPrice,
        buyer_contact: buyerContact.trim(),
        payment_method: paymentMethod.trim(),
        notes: notes.trim(),
      };

      const saved = isEdit && sale
        ? await updateSaleAdmin(sale.id, payload)
        : await createSaleAdmin(payload);

      onSaved(saved, isEdit);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan laporan penjualan.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6"
    >
      <div className="flex max-h-[94dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-border bg-surface sm:max-h-[90dvh] sm:rounded-lg sm:border-b">
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <h2 id="sale-modal-title" className="text-base font-semibold text-ink">
            {isEdit ? 'Edit Penjualan' : 'Catat Penjualan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup form penjualan"
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-50"
          >
            <X className="h-5 w-5 sm:h-4 sm:w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {formError && (
              <div
                role="alert"
                className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
              >
                {formError}
              </div>
            )}

            <div>
              <label htmlFor="sale-date" className="mb-1.5 block text-xs font-medium text-ink">
                Tanggal transaksi
              </label>
              <input
                id="sale-date"
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="sale-product" className="mb-1.5 block text-xs font-medium text-ink">
                Produk
              </label>
              <select
                id="sale-product"
                value={selectedProductId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              >
                {products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
                <option value={MANUAL_PRODUCT_VALUE}>Produk lain (input manual)</option>
              </select>
            </div>

            {selectedProductId === MANUAL_PRODUCT_VALUE && (
              <div>
                <label
                  htmlFor="sale-product-name"
                  className="mb-1.5 block text-xs font-medium text-ink"
                >
                  Nama produk manual
                </label>
                <input
                  id="sale-product-name"
                  type="text"
                  required
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Contoh: Canva Pro"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
            )}

            {selectedProduct && selectedProduct.packages.length > 0 && (
              <div>
                <label htmlFor="sale-pkg-pick" className="mb-1.5 block text-xs font-medium text-ink">
                  Pilih paket dari katalog
                </label>
                <select
                  id="sale-pkg-pick"
                  value={selectedPackageId}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="h-11 w-full rounded-md border border-border bg-surface px-3 text-base text-ink focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                >
                  <option value="">Kustom / ubah manual</option>
                  {selectedProduct.packages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.type} · {pkg.duration} ({formatRupiah(pkg.price)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="sale-pkg-label" className="mb-1.5 block text-xs font-medium text-ink">
                Keterangan paket (opsional)
              </label>
              <input
                id="sale-pkg-label"
                type="text"
                value={packageLabel}
                onChange={(e) => setPackageLabel(e.target.value)}
                placeholder="Contoh: Private · 1 Bulan"
                className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="sale-qty" className="mb-1.5 block text-xs font-medium text-ink">
                  Jumlah terjual
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => adjustQty(-1)}
                    aria-label="Kurangi jumlah"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-subtle sm:h-10 sm:w-10"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    id="sale-qty"
                    type="text"
                    inputMode="numeric"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value.replace(/[^\d]/g, ''))}
                    className="h-11 w-full rounded-md border border-border bg-surface px-3 text-center text-base font-semibold text-ink tabular-nums focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => adjustQty(1)}
                    aria-label="Tambah jumlah"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-ink hover:bg-surface-subtle sm:h-10 sm:w-10"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="sale-price" className="mb-1.5 block text-xs font-medium text-ink">
                  Harga satuan (Rp){' '}
                  {numericUnitPrice > 0 && (
                    <span className="text-ink-muted tabular-nums">
                      ({formatRupiah(numericUnitPrice)})
                    </span>
                  )}
                </label>
                <input
                  id="sale-price"
                  type="text"
                  inputMode="numeric"
                  required
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value.replace(/[^\d]/g, ''))}
                  placeholder="25000"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink tabular-nums placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-md border border-border bg-surface-subtle px-4 py-3">
              <span className="text-xs font-medium text-ink-secondary">Total penjualan</span>
              <span className="text-base font-bold text-ink tabular-nums">
                {formatRupiah(computedTotal)}
              </span>
            </div>

            <div className="space-y-3 border-t border-border pt-4">
              <div>
                <label htmlFor="sale-payment" className="mb-1.5 block text-xs font-medium text-ink">
                  Metode pembayaran (opsional)
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {PAYMENT_OPTIONS.map((method) => {
                    const active = paymentMethod === method;
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(active ? '' : method)}
                        className={`min-h-[34px] rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? 'border-accent bg-accent text-white'
                            : 'border-border bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                        }`}
                      >
                        {method}
                      </button>
                    );
                  })}
                </div>
                <input
                  id="sale-payment"
                  type="text"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  placeholder="Atau ketik metode lain"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="sale-buyer" className="mb-1.5 block text-xs font-medium text-ink">
                  Nama / kontak pembeli (opsional)
                </label>
                <input
                  id="sale-buyer"
                  type="text"
                  value={buyerContact}
                  onChange={(e) => setBuyerContact(e.target.value)}
                  placeholder="Contoh: Budi / 62812xxx"
                  className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
                />
              </div>

              <div>
                <label htmlFor="sale-notes" className="mb-1.5 block text-xs font-medium text-ink">
                  Catatan (opsional)
                </label>
                <textarea
                  id="sale-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan tambahan transaksi, mis. perpanjangan atau diskon."
                  className="w-full rounded-md border border-border bg-surface px-3.5 py-2.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:text-sm"
                />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5 border-t border-border bg-surface px-4 pt-3 pb-safe sm:justify-end sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="h-11 flex-1 rounded-md border border-border bg-surface px-4 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50 sm:h-10 sm:flex-none"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 flex-1 rounded-md bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-50 sm:h-10 sm:flex-none"
            >
              {saving ? 'Menyimpan...' : isEdit ? 'Simpan perubahan' : 'Simpan laporan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
