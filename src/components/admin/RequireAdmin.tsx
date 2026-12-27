import { useEffect, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { ConfigNotice } from '@/src/components/ConfigNotice';
import { STORE_CONFIG } from '@/src/config/store';
import { getSupabase, isSupabaseConfigured } from '@/src/lib/supabase';
import { verifyCurrentAdmin } from '@/src/services/admin';

interface RequireAdminProps {
  children: (adminEmail: string | null) => ReactNode;
}

export function RequireAdmin({ children }: RequireAdminProps) {
  const [status, setStatus] = useState<'loading' | 'authorized' | 'unauthorized'>(
    isSupabaseConfigured ? 'loading' : 'unauthorized'
  );
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    let active = true;

    const check = async () => {
      try {
        const result = await verifyCurrentAdmin();
        if (!active) return;
        if (result.isAdmin) {
          setEmail(result.email);
          setStatus('authorized');
        } else {
          setStatus('unauthorized');
        }
      } catch {
        if (!active) return;
        setStatus('unauthorized');
      }
    };

    void check();

    const supabase = getSupabase();
    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setEmail(null);
        setStatus('unauthorized');
      } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        void check();
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <ConfigNotice compact />
      </div>
    );
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <p className="text-sm text-ink-secondary">Memeriksa akses admin...</p>
      </div>
    );
  }

  if (status === 'unauthorized') {
    return <Navigate to={`/${STORE_CONFIG.adminPath}`} replace />;
  }

  return <>{children(email)}</>;
}
