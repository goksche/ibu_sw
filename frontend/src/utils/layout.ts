export const LAYOUT_STORAGE_KEY = 'fs-layout-preset';

export const ALLOWED_LAYOUTS = new Set([
  'standard',
  'neon',
  'neon_yellow',
  'neon_cyan',
  'neon_blue',
  'arena',
  'gsmartsol',
  'kickoff',
]);

export type LayoutPreset =
  | 'standard'
  | 'neon'
  | 'neon_yellow'
  | 'neon_cyan'
  | 'neon_blue'
  | 'arena'
  | 'gsmartsol'
  | 'kickoff';

export const normalizeLayoutPreset = (layout?: string | null): LayoutPreset => {
  if (layout && ALLOWED_LAYOUTS.has(layout)) {
    return layout as LayoutPreset;
  }
  return 'standard';
};

export const getStoredLayoutPreset = (): LayoutPreset => {
  if (typeof window === 'undefined') return 'standard';
  try {
    return normalizeLayoutPreset(localStorage.getItem(LAYOUT_STORAGE_KEY));
  } catch {
    return 'standard';
  }
};

export const getCurrentLayoutPreset = (): LayoutPreset => {
  if (typeof document === 'undefined') return getStoredLayoutPreset();
  return normalizeLayoutPreset(document.documentElement.dataset.layout || getStoredLayoutPreset());
};

export const applyLayoutPreset = (layout?: string | null) => {
  if (typeof document === 'undefined') return;
  const normalized = normalizeLayoutPreset(layout);
  document.documentElement.dataset.layout = normalized;
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, normalized);
  } catch {
    // localStorage may be unavailable
  }
};
