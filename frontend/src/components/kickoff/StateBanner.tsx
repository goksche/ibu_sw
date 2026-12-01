import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type KickoffStateKind = 'empty' | 'loading' | 'error' | 'success';

interface StateBannerProps {
  kind: KickoffStateKind;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}

/** K23 Zustände: Leer / Laden / Fehler / Erfolg */
export default function StateBanner({ kind, children, className, action }: StateBannerProps) {
  const role = kind === 'error' ? 'alert' : 'status';
  return (
    <div
      role={role}
      className={cn(
        'kickoff-state-banner p-4 text-sm',
        kind === 'empty' && 'kickoff-state-empty border-2 border-dashed border-border text-muted-foreground',
        kind === 'loading' && 'kickoff-state-loading bg-[var(--fs-surface-3)] text-muted-foreground',
        kind === 'error' && 'kickoff-state-error bg-[rgba(255,46,136,0.18)] border-l-4 border-destructive',
        kind === 'success' && 'kickoff-state-success bg-[rgba(198,255,0,0.14)] border-l-4 border-primary text-foreground',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>{children}</div>
        {action}
      </div>
      {kind === 'loading' && (
        <div className="mt-3 space-y-2" aria-hidden>
          <div className="h-3 w-full max-w-md rounded-sm bg-white/10 animate-pulse" />
          <div className="h-3 w-2/3 max-w-sm rounded-sm bg-white/10 animate-pulse" />
        </div>
      )}
    </div>
  );
}
