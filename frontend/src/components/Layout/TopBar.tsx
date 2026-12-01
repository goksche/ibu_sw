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

  /* Kickoff Desktop: User/Logout sitzen in der Sidebar — TopBar nur für Drawer-Menü */
  if (isKickoff && !showDrawerMenu) {
    return null;
  }

  return (
    <header
      className={cn(
        'topbar-shell sticky top-0 h-[var(--topbar-height)] bg-card border-b border-border flex items-center justify-between px-6 z-[1000] transition-[margin-left] duration-300 ease-in-out',
        sidebarCollapsed ? 'ml-[var(--sidebar-collapsed-width)]' : 'ml-[var(--sidebar-width)]',
        isKickoff && showDrawerMenu && 'ml-0 px-4'
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        {isKickoff && showDrawerMenu && (
          <button
            type="button"
            aria-label="Menü öffnen"
            onClick={onMenuClick}
            className="flex items-center justify-center w-11 h-11 bg-transparent border border-border text-foreground cursor-pointer shrink-0"
            style={{ clipPath: 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)' }}
          >
            <List size={22} weight="bold" />
          </button>
        )}
        {/* Kickoff: «Angemeldet als» lebt in der Sidebar (Prototyp-Gerüst) */}
        {!isKickoff && (
          <span className="text-sm text-muted-foreground font-medium truncate">
            {user ? `Angemeldet als ${user.username}` : ''}
          </span>
        )}
      </div>

      {/* Non-kickoff: Logout in TopBar. Kickoff: Logout in Sidebar */}
      {!isKickoff && (
        <button
          onClick={handleLogout}
          className="flex items-center gap-2 px-3 py-1.5 bg-transparent border border-border text-muted-foreground rounded-md text-sm transition-colors hover:border-destructive hover:text-destructive"
        >
          <SignOut size={18} />
          <span>Logout</span>
        </button>
      )}
    </header>
  );
}
