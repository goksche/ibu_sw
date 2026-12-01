import { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Status = 'planned' | 'running' | 'completed' | 'none';

interface KickoffCardProps extends HTMLAttributes<HTMLDivElement> {
  status?: Status;
  children: ReactNode;
}

/** Karte #141824, optional 4px Status-Kopfrand + clip unten rechts. */
export default function KickoffCard({
  status = 'none',
  children,
  className,
  ...rest
}: KickoffCardProps) {
  return (
    <div
      className={cn('kickoff-card p-4', className)}
      data-status={status === 'none' ? undefined : status}
      {...rest}
    >
      {children}
    </div>
  );
}
