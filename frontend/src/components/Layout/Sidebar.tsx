// Sidebar Component - Collapsible navigation
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { cn } from '@/lib/utils';
import LanguageSwitcher from '../LanguageSwitcher';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';
import {
  House,
  Trophy,
  ChartLine,
  ChartBar,
  MapPin,
  Users,
  Gear,
  UserGear,
  ClipboardText,
  UserList,
  UserCircle,
  CaretLeft,
  CaretRight,
  Info,
  ChatCircle,
} from 'phosphor-react';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
  powerAdminOnly?: boolean;
}

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
}

export default function Sidebar({ collapsed, onToggle, onNavigate }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { isAdmin, isPowerAdmin } = useAuth();
  const isKickoff = useIsKickoffLayout();

  /* Kickoff-Prototyp: Icons ~16 px (nicht 22), Active-Pill schlank */
  const iconSize = isKickoff ? 16 : 22;
  const iconWeight = (isKickoff ? 'regular' : 'bold') as 'regular' | 'bold';

  const navItems: NavItem[] = [
    { path: '/dashboard', label: t('sidebar.dashboard'), icon: <House size={iconSize} weight={iconWeight} /> },
    { path: '/tournaments', label: t('sidebar.tournaments'), icon: <Trophy size={iconSize} weight={iconWeight} /> },
    { path: '/wiki', label: 'Wiki', icon: <Info size={iconSize} weight={iconWeight} /> },
    { path: '/leagues', label: t('sidebar.leagues'), icon: <ChartLine size={iconSize} weight={iconWeight} /> },
    { path: '/locations', label: t('sidebar.locations'), icon: <MapPin size={iconSize} weight={iconWeight} /> },
    { path: '/participants', label: t('sidebar.participants'), icon: <Users size={iconSize} weight={iconWeight} /> },
    { path: '/statistics', label: t('sidebar.statistics'), icon: <ChartBar size={iconSize} weight={iconWeight} /> },
    { path: '/feedback', label: t('sidebar.feedback'), icon: <ChatCircle size={iconSize} weight={iconWeight} /> },
    { path: '/profile/edit', label: t('sidebar.profile'), icon: <UserCircle size={iconSize} weight={iconWeight} /> },
    { path: '/settings', label: t('sidebar.settings'), icon: <Gear size={iconSize} weight={iconWeight} /> },
    /* Styleguide nur in Dev — nicht in produktiver Navigation */
    ...(isKickoff && import.meta.env.DEV
      ? [{ path: '/styleguide', label: 'Komponenten', icon: <Info size={iconSize} weight={iconWeight} /> } as NavItem]
      : []),
    { path: '/admin/users', label: t('sidebar.users'), icon: <UserGear size={iconSize} weight={iconWeight} />, adminOnly: true },
    { path: '/admin/logs', label: t('sidebar.logs'), icon: <ClipboardText size={iconSize} weight={iconWeight} />, adminOnly: true },
    { path: '/admin/registrations', label: t('sidebar.registrations'), icon: <UserList size={iconSize} weight={iconWeight} />, powerAdminOnly: true },
  ];

  const isActive = (path: string): boolean => {
    if (path === '/dashboard') {
      return location.pathname === '/dashboard';
    }
    if (path === '/tournaments') {
      return location.pathname === '/dashboard' ? false : location.pathname.startsWith('/tournaments');
    }
    return location.pathname.startsWith(path);
  };

  const go = (path: string) => {
    navigate(path);
    onNavigate?.();
  };

  const filteredItems = navItems.filter(item => {
    if (item.powerAdminOnly) return isPowerAdmin;
    if (item.adminOnly) return isAdmin;
    return true;
  });
  const regularItems = filteredItems.filter(item => !item.adminOnly && !item.powerAdminOnly);
  const adminItems = filteredItems.filter(item => item.adminOnly || item.powerAdminOnly);

  // Kickoff-Prototyp: Brand → Navigation; User/Logout in TopBar (.fs-top)
  const brandBlock = (
    <div
      className={cn(
        isKickoff ? 'fs-brand' : 'h-[var(--topbar-height)] px-5',
        'flex items-center border-b border-border cursor-pointer shrink-0 gap-3 overflow-hidden whitespace-nowrap',
        collapsed && !isKickoff && 'px-3',
        collapsed && isKickoff && 'justify-center px-2'
      )}
      onClick={() => go('/dashboard')}
    >
      <div
        className={cn(
          'sidebar-brand-mark flex items-center justify-center font-bold text-primary-foreground',
          isKickoff
            ? 'fs-brand-mark'
            : 'w-9 h-9 min-w-[36px] bg-primary rounded-lg text-sm'
        )}
      >
        FS
      </div>
      {!collapsed && (
        <div className="overflow-hidden">
          <div
            className={cn(
              'text-foreground tracking-wide leading-tight',
              isKickoff ? 'fs-brand-name' : 'text-base font-bold'
            )}
          >
            {t('sidebar.brandName')}
          </div>
          <div className={cn(isKickoff ? 'fs-brand-sub' : 'text-[0.7rem] text-muted-foreground tracking-wide')}>
            {t('sidebar.brandSubtitle')}
          </div>
        </div>
      )}
    </div>
  );

  const navBlock = (
    <nav className={cn('flex-1 overflow-y-auto overflow-x-hidden', isKickoff ? 'fs-nav' : 'p-2')}>
      {regularItems.map((item) => (
        <SidebarNavItem
          key={item.path}
          item={item}
          active={isActive(item.path)}
          collapsed={collapsed}
          isKickoff={isKickoff}
          onClick={() => go(item.path)}
        />
      ))}

      {adminItems.length > 0 && (
        <div className={cn(isKickoff ? 'fs-nav-section' : 'mx-2 my-3 border-t border-border')}>
          {!collapsed && !isKickoff && (
            <div className="text-[0.65rem] text-muted-foreground uppercase tracking-widest px-3 pt-3 pb-1">
              {t('sidebar.admin')}
            </div>
          )}
          {isKickoff && !collapsed && t('sidebar.admin')}
        </div>
      )}

      {adminItems.map((item) => (
        <SidebarNavItem
          key={item.path}
          item={item}
          active={isActive(item.path)}
          collapsed={collapsed}
          isKickoff={isKickoff}
          onClick={() => go(item.path)}
        />
      ))}
    </nav>
  );

  /* Kickoff: User/Logout in .fs-top — hier nur Sprache + Einklappen */
  const userBlock = null;

  return (
    <aside
      className={cn(
        'sidebar-shell fixed top-0 left-0 h-screen border-r border-border flex flex-col transition-[width] duration-300 ease-in-out z-[1100] overflow-hidden',
        isKickoff ? 'fs-aside bg-[var(--fs-surface-0,#0D1018)]' : 'bg-sidebar',
        collapsed ? 'w-[var(--sidebar-collapsed-width)]' : 'w-[var(--sidebar-width)]'
      )}
    >
      {brandBlock}
      {navBlock}
      {userBlock}

      {isKickoff ? (
        <>
          <LanguageSwitcher collapsed={collapsed} />
          <div className="fs-collapse">
            <button
              type="button"
              onClick={onToggle}
              title={collapsed ? t('sidebar.expand') : t('sidebar.collapseTitle')}
            >
              {collapsed ? (
                <CaretRight size={16} weight="bold" />
              ) : (
                <>
                  <span>{t('sidebar.collapse')}</span>
                  <CaretLeft size={16} weight="bold" />
                </>
              )}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="border-t border-border px-1 py-1.5 shrink-0">
            <LanguageSwitcher collapsed={collapsed} />
          </div>
          <div className="border-t border-border p-2 shrink-0">
            <button
              onClick={onToggle}
              title={collapsed ? t('sidebar.expand') : t('sidebar.collapseTitle')}
              className={cn(
                'sidebar-nav-item',
                'w-full flex items-center gap-2 py-2.5 px-3 bg-transparent border-none text-muted-foreground cursor-pointer rounded-md transition-colors text-sm hover:bg-sidebar-hover hover:text-foreground',
                collapsed ? 'justify-center' : 'justify-end'
              )}
            >
              {collapsed ? (
                <CaretRight size={18} weight="bold" />
              ) : (
                <>
                  <span>{t('sidebar.collapse')}</span>
                  <CaretLeft size={18} weight="bold" />
                </>
              )}
            </button>
          </div>
        </>
      )}
    </aside>
  );
}

function SidebarNavItem({
  item,
  active,
  collapsed,
  isKickoff = false,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  isKickoff?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'sidebar-nav-item w-full flex items-center border-none cursor-pointer whitespace-nowrap overflow-hidden',
        isKickoff
          ? cn(
              /* Vorlage: schlanke Pill (~36 px), kleines Icon; linke Kante senkrecht */
              'gap-3 min-h-9 h-9 justify-start text-left',
              'font-[family-name:var(--fs-font-display)] italic text-[18px] tracking-[0.04em] uppercase leading-none',
              collapsed ? 'justify-center px-2' : 'pl-3.5 pr-5',
              active
                ? 'bg-[#C6FF00] text-[#0A0C12] font-extrabold'
                : 'bg-transparent text-[#C9D0E0] font-bold hover:text-foreground'
            )
          : cn(
              'gap-3 rounded-md transition-colors text-sm mb-0.5',
              collapsed ? 'py-2.5 px-0 justify-center' : 'py-2.5 px-3 justify-start',
              active
                ? 'bg-sidebar-active text-primary font-semibold'
                : 'bg-transparent text-muted-foreground font-normal hover:bg-sidebar-hover hover:text-foreground'
            )
      )}
      style={
        isKickoff && active
          ? {
              /* Links senkrecht, rechts schräg — wie Prototyp-Screenshot */
              clipPath: 'polygon(0 0, 100% 0, calc(100% - 12px) 100%, 0 100%)',
            }
          : undefined
      }
    >
      <span className={cn('flex items-center justify-center shrink-0', isKickoff ? 'w-4' : 'min-w-[22px]')}>
        {item.icon}
      </span>
      {!collapsed && <span className="truncate">{item.label}</span>}
    </button>
  );
}
