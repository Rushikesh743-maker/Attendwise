import * as React from 'react';
import { cn } from '@/utils/cn';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'emerald' | 'amber' | 'red' | 'blue' | 'slate';
}

export function Badge({
  className,
  variant = 'default',
  ...props
}: BadgeProps) {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    default:
      'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
    emerald:
      'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25',
    amber:
      'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
    red: 'bg-rose-500/12 text-rose-600 dark:text-rose-400 border-rose-500/25',
    blue: 'bg-sky-500/12 text-sky-600 dark:text-sky-400 border-sky-500/25',
    slate:
      'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
