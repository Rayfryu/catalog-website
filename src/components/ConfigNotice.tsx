import { Database } from 'lucide-react';

interface ConfigNoticeProps {
  compact?: boolean;
}

export function ConfigNotice({ compact = false }: ConfigNoticeProps) {
  return (
    <div
      className={`rounded-lg border border-border bg-surface p-6 text-ink ${
        compact ? 'max-w-md w-full' : 'mx-auto my-8 max-w-xl'
      }`}
    >
      <div className="mb-3 flex items-center gap-2.5 text-ink">
        <Database className="h-5 w-5 text-ink-secondary shrink-0" aria-hidden="true" />
        <h2 className="text-base font-semibold">Koneksi Supabase belum dikonfigurasi</h2>
      </div>
      <p className="mb-4 text-sm leading-relaxed text-ink-secondary">
        Aplikasi ini mengambil data langsung dari Supabase tanpa data contoh lokal. Tambahkan
        environment variable berikut di file <code className="rounded bg-surface-subtle px-1.5 py-0.5 text-xs text-ink">.env</code> lalu mulai ulang aplikasi:
      </p>
      <div className="rounded-md border border-border bg-surface-subtle p-3 text-xs leading-relaxed text-ink font-mono break-all">
        <div>VITE_SUPABASE_URL=&quot;https://project-id.supabase.co&quot;</div>
        <div>VITE_SUPABASE_ANON_KEY=&quot;anon-key-anda&quot;</div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-muted">
        Jalankan juga skema database dari file <code className="rounded bg-surface-subtle px-1 py-0.5 text-ink">supabase/schema.sql</code> di SQL Editor Supabase Anda.
      </p>
    </div>
  );
}
