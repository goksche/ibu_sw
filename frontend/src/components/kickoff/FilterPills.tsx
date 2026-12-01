import { cn } from '@/lib/utils';

export interface FilterPillOption<T extends string = string> {
  value: T;
  label: string;
}

interface FilterPillsProps<T extends string = string> {
  options: FilterPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
}

/** K23 Filter-Pills — schräg, aria-pressed, Kickoff-Look via CSS. */
export default function FilterPills<T extends string = string>({
  options,
  value,
  onChange,
  ariaLabel = 'Filter',
  className,
}: FilterPillsProps<T>) {
  return (
    <div
      className={cn('kickoff-filter-pills flex flex-wrap gap-2', className)}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((opt) => {
        const pressed = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(opt.value)}
            className={cn(
              'kickoff-filter-pill min-h-9 px-3.5 text-xs font-bold uppercase tracking-wide border-2 cursor-pointer',
              pressed
                ? 'border-[var(--fs-info)] bg-[var(--fs-info)] text-[#0A0C12]'
                : 'border-[var(--fs-info)]/55 bg-secondary/40 text-foreground hover:border-[var(--fs-info)]'
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
