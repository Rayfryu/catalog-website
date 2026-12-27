import { STORE_CONFIG } from '@/src/config/store';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <span className="font-medium text-ink-secondary">{STORE_CONFIG.name}</span>
        <span>&copy; {year} {STORE_CONFIG.name}. Pemesanan diproses melalui WhatsApp.</span>
      </div>
    </footer>
  );
}
