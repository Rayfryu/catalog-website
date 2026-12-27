import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfigNotice } from '@/src/components/ConfigNotice';
import { STORE_CONFIG } from '@/src/config/store';
import { isSupabaseConfigured } from '@/src/lib/supabase';
import { signInAdmin, verifyCurrentAdmin } from '@/src/services/admin';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checkingSession, setCheckingSession] = useState(isSupabaseConfigured);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;
    const check = async () => {
      try {
        const result = await verifyCurrentAdmin();
        if (active && result.isAdmin) {
          navigate(`/${STORE_CONFIG.adminPath}/dashboard`, { replace: true });
          return;
        }
      } catch {
        // Stay on login form.
      }
      if (active) setCheckingSession(false);
    };

    void check();
    return () => {
      active = false;
    };
  }, [navigate]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await signInAdmin(email, password);
      navigate(`/${STORE_CONFIG.adminPath}/dashboard`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke dashboard.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <ConfigNotice compact />
      </div>
    );
  }

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <p className="text-sm text-ink-secondary">Memeriksa sesi...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-border bg-surface p-6 sm:p-7">
        <div className="mb-6">
          <p className="mb-1 text-xs font-medium text-ink-muted">{STORE_CONFIG.name}</p>
          <h1 className="text-xl font-bold tracking-tight text-ink">Masuk Admin</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Gunakan akun admin terdaftar untuk mengelola katalog.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-md border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-xs font-medium text-ink">
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@domain.com"
              className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
            />
          </div>

          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-xs font-medium text-ink">
              Kata sandi
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="h-11 w-full rounded-md border border-border bg-surface px-3.5 text-base text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none sm:h-10 sm:text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-md bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover active:scale-[0.99] disabled:opacity-50"
          >
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      </div>
    </div>
  );
}
