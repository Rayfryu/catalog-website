import { Link } from 'react-router-dom';
import { Footer } from '@/src/components/Footer';
import { Header } from '@/src/components/Header';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header />
      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center px-4 py-20 sm:px-6">
        <div className="max-w-sm text-center">
          <p className="mb-2 text-sm font-semibold text-ink-muted tabular-nums">404</p>
          <h1 className="mb-2 text-xl font-bold tracking-tight text-ink">
            Halaman tidak ditemukan
          </h1>
          <p className="mb-6 text-sm text-ink-secondary">
            Alamat yang Anda buka tidak tersedia di katalog ini.
          </p>
          <Link
            to="/"
            className="inline-flex rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-accent-hover"
          >
            Kembali ke katalog
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
