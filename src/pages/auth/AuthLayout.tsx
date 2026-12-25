import * as React from 'react';
import { Calendar } from 'lucide-react';
import { APP_NAME } from '@/constants';
import { isSupabaseConfigured } from '@/lib/supabase';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6 animate-page-enter">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            <Calendar className="h-3.5 w-3.5" />
            <span>{APP_NAME}</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            {subtitle}
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-200 space-y-1">
            <div className="font-semibold">Supabase Not Configured</div>
            <p>
              Add <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your <code>.env</code>{' '}
              file to enable multi-user authentication and cloud sync.
            </p>
          </div>
        )}

        <div className="rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-sm">
          {children}
        </div>

        <p className="text-center text-[11px] text-[var(--text-secondary)]">
          Your college life, a little more organised.
        </p>
      </div>
    </div>
  );
}
