import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface KickoffPageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

/** Display-H1 Barlow Condensed Italic 800, 38–54px unter Kickoff. */
export default function KickoffPageHeader({
  title,
  subtitle,
  actions,
  className,
}: KickoffPageHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-3 mb-6', className)}>
      <div className="min-w-0">
        <h1 className="kickoff-display m-0 text-foreground">{title}</h1>
        {subtitle && (
          <div className="mt-2 text-sm text-muted-foreground">{subtitle}</div>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap gap-2 min-w-0 w-full sm:w-auto sm:max-w-[min(100%,36rem)] justify-start sm:justify-end">
          {actions}
        </div>
      )}
    </div>
  );
}
