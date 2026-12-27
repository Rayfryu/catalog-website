import { Link } from 'react-router-dom';
import { STORE_CONFIG } from '@/src/config/store';

export function Header() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-surface">
      <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-6 px-4 sm:h-16 sm:px-6">
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-lg"
        >
          {STORE_CONFIG.name}
        </Link>
        <p className="hidden text-xs text-ink-muted whitespace-nowrap shrink-0 sm:block">
          Katalog aplikasi premium
        </p>
      </div>
    </header>
  );
}
