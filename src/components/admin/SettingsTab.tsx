import { useEffect, useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import { isValidWhatsappNumber, normalizeWhatsappNumber } from '@/src/lib/format';
import { updateWhatsappNumberAdmin } from '@/src/services/admin';

interface SettingsTabProps {
  whatsappNumber: string;
  onSaved: (nextNumber: string) => void;
}

export function SettingsTab({ whatsappNumber, onSaved }: SettingsTabProps) {
  const [inputNumber, setInputNumber] = useState(whatsappNumber);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setInputNumber(whatsappNumber);
  }, [whatsappNumber]);

  const normalizedPreview = normalizeWhatsappNumber(inputNumber);
  const previewValid = isValidWhatsappNumber(normalizedPreview);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);

    if (!previewValid) {
      setError('Nomor WhatsApp harus diawali 62 dan berisi 9–17 digit angka.');
      return;
    }

    setSaving(true);
    try {
      const saved = await updateWhatsappNumberAdmin(inputNumber);
      setInputNumber(saved);
      onSaved(saved);
      setNotice('Nomor WhatsApp berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl">
      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-border bg-surface p-5 sm:p-6"
      >
        <div>
          <h2 className="text-base font-semibold text-ink">Nomor WhatsApp Toko</h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Semua tombol &ldquo;Order via WhatsApp&rdquo; pada halaman produk akan mengarah ke
            nomor ini.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            className="rounded-md border border-accent/25 bg-accent-soft px-3.5 py-2.5 text-sm text-accent"
          >
            {notice}
          </div>
        )}

        <div>
          <label htmlFor="wa-number" className="mb-1.5 block text-xs font-medium text-ink">
            Nomor WhatsApp (format internasional 62xxx)
          </label>
          <input
            id="wa-number"
            type="text"
            inputMode="numeric"
            value={inputNumber}
            onChange={(e) => setInputNumber(e.target.value)}
            placeholder="6281234567890"
            className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base font-mono text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
          />
          <p className="mt-1.5 text-xs text-ink-muted">
            Contoh: 6281234567890. Awalan 0 akan otomatis diubah ke 62.
          </p>
        </div>

        {previewValid && (
          <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface-subtle px-3.5 py-3 text-xs">
            <span className="truncate font-mono text-ink-secondary">
              https://wa.me/{normalizedPreview}
            </span>
            <a
              href={`https://wa.me/${normalizedPreview}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[32px] items-center gap-1 font-medium text-accent hover:underline whitespace-nowrap shrink-0"
            >
              Uji tautan
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            disabled={saving}
            className="h-11 w-full rounded-md bg-accent px-5 text-sm font-medium text-white transition-colors hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50 sm:h-10 sm:w-auto"
          >
            {saving ? 'Menyimpan...' : 'Simpan nomor'}
          </button>
        </div>
      </form>
    </div>
  );
}
