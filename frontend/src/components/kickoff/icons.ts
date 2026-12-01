/**
 * Kickoff Icon-Mapping (Spec §9 / Übergabe)
 *
 * Spec verlangt Linien-Icons; Ist = Phosphor. Mapping für spätere Custom-SVG-Serie.
 * Bis Custom-Assets vorliegen: Phosphor-Äquivalente nutzen.
 */

export const KICKOFF_ICON_MAP = {
  dashboard: { phosphor: 'House', customHint: 'house / home line' },
  tournaments: { phosphor: 'Trophy', customHint: 'trophy line' },
  wiki: { phosphor: 'Info', customHint: 'book / info line' },
  leagues: { phosphor: 'ChartLine', customHint: 'ranking / chart line' },
  locations: { phosphor: 'MapPin', customHint: 'pin line' },
  participants: { phosphor: 'Users', customHint: 'users line' },
  statistics: { phosphor: 'ChartBar', customHint: 'bars line' },
  feedback: { phosphor: 'ChatCircle', customHint: 'chat / bug line' },
  profile: { phosphor: 'UserCircle', customHint: 'user line' },
  settings: { phosphor: 'Gear', customHint: 'gear line' },
  usersAdmin: { phosphor: 'UserGear', customHint: 'users-cog line' },
  logs: { phosphor: 'ClipboardText', customHint: 'clipboard line' },
  registrations: { phosphor: 'UserList', customHint: 'user-list line' },
  liveTicker: { phosphor: 'Television', customHint: 'broadcast / tv line' },
  create: { phosphor: 'Plus', customHint: 'plus line' },
  open: { phosphor: 'ArrowSquareOut', customHint: 'external link line' },
  delete: { phosphor: 'Trash', customHint: 'trash line' },
  start: { phosphor: 'Play', customHint: 'play line' },
  search: { phosphor: 'MagnifyingGlass', customHint: 'search line' },
  menu: { phosphor: 'List', customHint: 'menu hamburger line' },
  logout: { phosphor: 'SignOut', customHint: 'logout line' },
} as const;

export type KickoffIconKey = keyof typeof KICKOFF_ICON_MAP;
