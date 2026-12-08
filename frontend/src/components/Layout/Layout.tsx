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

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < (isKickoff ? 900 : 768)) {
        setCollapsed(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [isKickoff]);

  const toggleCollapsed = () => {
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

  return (
    <div
      className={cn(
        'min-h-screen text-foreground flex flex-col',
        isKickoff ? 'fs-root kickoff-shell bg-transparent' : 'bg-background',
      )}
    >
      <Sidebar collapsed={collapsed} onToggle={toggleCollapsed} />
      <TopBar sidebarCollapsed={collapsed} />

      <div
        className={cn(
          'kickoff-main fs-content flex-1 flex flex-col transition-[margin-left] duration-300 ease-in-out',
          isKickoff && 'bg-transparent',
          collapsed ? 'ml-[var(--sidebar-collapsed-width)]' : 'ml-[var(--sidebar-width)]',
        )}
        style={{ minHeight: 'calc(100vh - var(--topbar-height))' }}
      >
        <main
          className={cn(
            'flex-1 w-full mx-auto',
            isKickoff ? 'fs-main max-w-none bg-transparent' : 'p-6 max-w-[1400px]',
          )}
        >
          {children}
        </main>
        <Footer />
      </div>
    </div>
  );
}
