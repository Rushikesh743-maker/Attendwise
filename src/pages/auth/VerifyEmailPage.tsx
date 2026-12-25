import * as React from 'react';
import { Link } from 'react-router-dom';
import { MailCheck, RefreshCw } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import { AuthLayout } from './AuthLayout';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function VerifyEmailPage() {
  const { pendingVerificationEmail, resendVerificationEmail } = useAuthStore();
  const [email, setEmail] = React.useState(pendingVerificationEmail ?? '');
  const [loading, setLoading] = React.useState(false);
  const [msg, setMsg] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const handleResend = async () => {
    setMsg(null);
    setError(null);
    if (!email.trim()) {
      setError('Enter your email address to resend verification.');
      return;
    }
    setLoading(true);
    const res = await resendVerificationEmail(email);
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    setMsg('Verification email resent! Check your inbox.');
  };

  return (
    <AuthLayout
      title="Verify your email"
      subtitle="One quick click in your inbox and you're in."
    >
      <div className="space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
          <MailCheck className="h-6 w-6" />
        </div>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          We sent a verification link{email ? ` to ${email}` : ''}. Click the link to activate your account. If the link expired, resend a fresh one below.
        </p>

        {msg && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {msg}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
            {error}
          </div>
        )}

        <Input
          type="email"
          placeholder="you@college.edu"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <Button
          variant="secondary"
          className="w-full"
          onClick={handleResend}
          disabled={loading}
        >
          <RefreshCw className="h-4 w-4" />
          {loading ? 'Sending...' : 'Resend Verification Email'}
        </Button>

        <Link
          to="/login"
          className="block text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline pt-1"
        >
          Back to Sign In
        </Link>
      </div>
    </AuthLayout>
  );
}
