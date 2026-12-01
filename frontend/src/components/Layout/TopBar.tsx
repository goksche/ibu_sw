// TopBar Component - Top navigation bar with logout
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { List, SignOut } from 'phosphor-react';
import { cn } from '@/lib/utils';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';

interface TopBarProps {
  sidebarCollapsed: boolean;
  /** Kickoff &lt;900px: opens navigation drawer */
  onMenuClick?: () => void;
  showDrawerMenu?: boolean;
}

export default function TopBar({ sidebarCollapsed, onMenuClick, showDrawerMenu }: TopBarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isKickoff = useIsKickoffLayout();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (isKickoff) {
    return (
      <header
        className={cn(
          'fs-top topbar-shell sticky top-0 z-[1000] transition-[margin-left] duration-300 ease-in-out',
          showDrawerMenu
            ? 'ml-0'
            : sidebarCollapsed
              ? 'ml-[var(--sidebar-collapsed-width)]'
              : 'ml-[var(--sidebar-width)]'
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          {showDrawerMenu && (
            <button
              type="button"
              aria-label="Menü öffnen"
              onClick={onMenuClick}
              className="fs-mini shrink-0"
            >
              <List size={22} weight="bold" />
            </button>
          )}
          <span className="text-[15px] text-[var(--fs-text-2)] truncate">
            {user ? (
              <>
                Angemeldet als <strong className="text-foreground font-semibold">{user.username}</strong>
              </>
            ) : (
              ''
            )}
          </span>
        </div>
        <button type="button" onClick={handleLogout} className="fs-mini shrink-0">
          <SignOut size={18} />
          Logout
        </button>
      </header>
    );
  }

  return (
    <header
      className={cn(
        'topbar-shell sticky top-0 h-[var(--topbar-height)] bg-card border-b border-border flex items-center justify-between px-6 z-[1000] transition-[margin-left] duration-300 ease-in-out',
        sidebarCollapsed ? 'ml-[var(--sidebar-collapsed-width)]' : 'ml-[var(--sidebar-width)]'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="text-sm text-muted-foreground font-medium truncate">
          {user ? `Angemeldet als ${user.username}` : ''}
        </span>
      </div>
      <button
        onClick={handleLogout}
        className="flex items-center gap-2 px-3 py-1.5 bg-transparent border border-border text-muted-foreground rounded-md text-sm transition-colors hover:border-destructive hover:text-destructive"
      >
        <SignOut size={18} />
        <span>Logout</span>
      </button>
    </header>
  );
}
