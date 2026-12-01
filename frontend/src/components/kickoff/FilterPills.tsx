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

/** K23 Filter-Pills — Maße aus kickoff-reference.css (.fs-pill, 48 px, Active Lime) */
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
            className="fs-pill"
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
