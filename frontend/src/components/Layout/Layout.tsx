// Layout Component - Sidebar + TopBar + Main Content
import { ReactNode, useState, useEffect } from 'react';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import Footer from '../Footer';
import { cn } from '@/lib/utils';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';

const SIDEBAR_STORAGE_KEY = 'sidebar-collapsed';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const isKickoff = useIsKickoffLayout();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      return stored === 'true';
    } catch {
      return false;
    }
  });
  const [narrow, setNarrow] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const breakpoint = isKickoff ? 900 : 768;
    const handleResize = () => {
      const isNarrow = window.innerWidth < breakpoint;
      setNarrow(isNarrow);
      if (isNarrow) {
        setCollapsed(true);
        setDrawerOpen(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isKickoff]);

  const toggleCollapsed = () => {
    if (isKickoff && narrow) {
      setDrawerOpen((prev) => !prev);
      return;
    }
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // localStorage not available
      }
      return next;
    });
  };

  const kickoffDrawer = isKickoff && narrow;
  const sidebarCollapsed = kickoffDrawer ? false : collapsed;
  const mainOffsetCollapsed = kickoffDrawer ? true : collapsed;

  return (
    <div
      className={cn(
        'min-h-screen text-foreground flex flex-col',
        isKickoff
          ? 'fs-root kickoff-shell bg-transparent'
          : 'bg-background'
      )}
    >
      {kickoffDrawer && drawerOpen && (
        <button
          type="button"
          aria-label="Navigation schliessen"
          className="fs-scrim fixed inset-0 z-[1090] border-0 cursor-pointer"
          data-open="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <div
        className={cn(
          kickoffDrawer && 'fixed inset-y-0 left-0 z-[1100] transition-transform duration-200 ease-out',
          kickoffDrawer && (drawerOpen ? 'translate-x-0' : '-translate-x-full')
        )}
      >
        <Sidebar
          collapsed={sidebarCollapsed && !kickoffDrawer}
          onToggle={toggleCollapsed}
          onNavigate={() => setDrawerOpen(false)}
        />
      </div>

      <TopBar
        sidebarCollapsed={mainOffsetCollapsed}
        showDrawerMenu={kickoffDrawer}
        onMenuClick={() => setDrawerOpen(true)}
      />

      <div
        className={cn(
          'kickoff-main fs-content flex-1 flex flex-col transition-[margin-left] duration-300 ease-in-out',
          isKickoff && 'bg-transparent',
          kickoffDrawer
            ? 'ml-0'
            : mainOffsetCollapsed
              ? 'ml-[var(--sidebar-collapsed-width)]'
              : 'ml-[var(--sidebar-width)]'
        )}
        style={{ minHeight: 'calc(100vh - var(--topbar-height))' }}
      >
        <main
          className={cn(
            'flex-1 w-full mx-auto bg-transparent',
            isKickoff ? 'fs-main max-w-none' : 'p-6 max-w-[1400px]'
          )}
        >
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
