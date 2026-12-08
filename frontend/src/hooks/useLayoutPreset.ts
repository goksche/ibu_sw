import { useEffect, useState } from 'react';
import { getCurrentLayoutPreset, LayoutPreset } from '../utils/layout';

/** Follows `document.documentElement.dataset.layout` (Kickoff / Arena / …). */
export function useLayoutPreset(): LayoutPreset {
  const [layout, setLayout] = useState<LayoutPreset>(() => getCurrentLayoutPreset());

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setLayout(getCurrentLayoutPreset());
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(el, { attributes: true, attributeFilter: ['data-layout'] });
    return () => observer.disconnect();
  }, []);

  return layout;
}

export function useIsKickoffLayout(): boolean {
  return useLayoutPreset() === 'kickoff';
}
