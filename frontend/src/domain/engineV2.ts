/** Turnierengine v2 — Config-Typen + Defaults (Contract). */

export type UiEditor = 'simple' | 'workspace';
export type ModeBlock = 'league' | 'ko';
export type DrawBlock = 'random' | 'seeded_random' | 'manual';
export type LeagueScoringBlock = 'points' | 'legs';
export type KoScoringBlock = 'single_match' | 'winner_loser' | 'multi_match';
export type TieBreakKey = 'wins' | 'legs' | 'direct_encounter' | 'decision_match';
export type QualiMode = 'top_n' | 'top_n_per_group' | 'advance_all_1to1';

export interface EnginePhase {
  id: string;
  label: string;
  order: number;
  cells: {
    mode: { block: ModeBlock };
    draw: { block: DrawBlock };
    scoring: { blocks: string[] };
    rules: { tie_break_order: TieBreakKey[] } | null;
  };
  structure: Record<string, unknown>;
}

export interface EngineTransition {
  id: string;
  from_phase_id: string;
  to_phase_id: string;
  qualification: {
    mode: QualiMode;
    slots?: number;
    per_group?: number;
    eliminate_others?: boolean;
  };
}

export interface EngineConfigRoot {
  engine_version: 2;
  schema_version: string;
  ui_editor: UiEditor;
  phases: EnginePhase[];
  transitions: EngineTransition[];
  meta: {
    name: string;
    description?: string | null;
    start_date: string;
    end_date?: string | null;
    location_id?: number | null;
    visibility?: 'public' | 'shared' | 'private';
  };
}

export const MODE_BLOCKS: { id: ModeBlock; label: string }[] = [
  { id: 'league', label: 'Liga' },
  { id: 'ko', label: 'KO' },
];

export const DRAW_BLOCKS: { id: DrawBlock; label: string }[] = [
  { id: 'random', label: 'Zufall' },
  { id: 'seeded_random', label: 'Zufall (Seeded)' },
  { id: 'manual', label: 'Manuell' },
];

export const LEAGUE_SCORING: { id: LeagueScoringBlock; label: string }[] = [
  { id: 'points', label: 'Punkte' },
  { id: 'legs', label: 'Legs (Diff)' },
];

export const KO_SCORING: { id: KoScoringBlock; label: string }[] = [
  { id: 'single_match', label: 'Einzelspiel' },
  { id: 'winner_loser', label: 'Winner/Loser' },
  { id: 'multi_match', label: 'Mehrspiel' },
];

export const TIE_BREAK_OPTIONS: { id: TieBreakKey; label: string }[] = [
  { id: 'wins', label: 'Siege' },
  { id: 'legs', label: 'Legs' },
  { id: 'direct_encounter', label: 'Direktbegegnung' },
  { id: 'decision_match', label: 'Entscheidungsspiel' },
];

export function defaultLeaguePhase(order = 1): EnginePhase {
  return {
    id: `phase_${order}`,
    label: `Runde ${order}`,
    order,
    cells: {
      mode: { block: 'league' },
      draw: { block: 'random' },
      scoring: { blocks: ['points'] },
      rules: { tie_break_order: ['wins', 'legs', 'direct_encounter', 'decision_match'] },
    },
    structure: { groups_count: 2, seeded_participant_ids: [], league_points_win: 3, league_points_draw: 1, league_points_loss: 0 },
  };
}

export function defaultKoPhase(order = 2): EnginePhase {
  return {
    id: `phase_${order}`,
    label: `Runde ${order}`,
    order,
    cells: {
      mode: { block: 'ko' },
      draw: { block: 'random' },
      scoring: { blocks: ['single_match'] },
      rules: null,
    },
    structure: { seeded_participant_ids: [], best_of: 3 },
  };
}

export function buildDefaultConfig(): EngineConfigRoot {
  const today = new Date().toISOString().slice(0, 10);
  return {
    engine_version: 2,
    schema_version: '2.0.0-draft',
    ui_editor: 'workspace',
    phases: [defaultLeaguePhase(1)],
    transitions: [],
    meta: {
      name: '',
      description: '',
      start_date: today,
      end_date: null,
      visibility: 'public',
    },
  };
}

export function syncTransitions(phases: EnginePhase[]): EngineTransition[] {
  const sorted = [...phases].sort((a, b) => a.order - b.order);
  const transitions: EngineTransition[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    transitions.push({
      id: `tr_${i + 1}`,
      from_phase_id: sorted[i].id,
      to_phase_id: sorted[i + 1].id,
      qualification: { mode: 'top_n', slots: 8, eliminate_others: true },
    });
  }
  return transitions;
}
