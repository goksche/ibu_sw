import { Tournament } from '@/types';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { ArrowSquareOut, Plus, Trash, MagnifyingGlass, Play } from 'phosphor-react';
import FilterPills from './FilterPills';

type BoardColumn = 'planned' | 'running' | 'completed';

function normalizeStatus(status?: string | null): BoardColumn | 'other' {
  const s = (status || '').toLowerCase();
  if (s === 'geplant' || s === 'planned') return 'planned';
  if (s === 'laufend' || s === 'running') return 'running';
  if (s === 'abgeschlossen' || s === 'completed') return 'completed';
  return 'other';
}

function toApiStatus(col: BoardColumn): 'planned' | 'running' | 'completed' {
  return col;
}

function columnLabel(col: BoardColumn): string {
  if (col === 'planned') return 'Geplant';
  if (col === 'running') return 'Laufend';
  return 'Abgeschlossen';
}

function moveLabel(from: BoardColumn, to: BoardColumn): string {
  if (from === 'planned' && to === 'running') return '→ Laufend';
  if (from === 'planned' && to === 'completed') return '→ Abgeschlossen';
  if (from === 'running' && to === 'planned') return '← Geplant';
  if (from === 'running' && to === 'completed') return '→ Abgeschlossen';
  if (from === 'completed' && to === 'running') return '← Laufend';
  if (from === 'completed' && to === 'planned') return '← Geplant';
  return `→ ${columnLabel(to)}`;
}

function modeLabel(mode?: string): string {
  if (mode === 'round_robin') return 'Liga';
  if (mode === 'knockout') return 'KO';
  if (mode === 'combined') return 'Kombi';
  return mode || '—';
}

function readinessHint(t: Tournament, col: BoardColumn): string {
  if (col === 'completed') return 'Abgeschlossen';
  if (col === 'running') {
    if (t.has_group_phase && t.has_ko_phase) return 'Gruppen- / KO-Phase aktiv';
    if (t.has_ko_phase) return 'KO-Phase aktiv';
    if (t.has_group_phase) return 'Gruppenphase aktiv';
    return 'Laufend';
  }
  const bits = [t.name ? 1 : 0, t.mode ? 1 : 0, t.start_date ? 1 : 0, t.location_id ? 1 : 0];
  const ready = bits.reduce((a, b) => a + b, 0);
  return `${ready} von 4 Schritten bereit`;
}

const COLUMNS: BoardColumn[] = ['planned', 'running', 'completed'];

interface Props {
  tournaments: Tournament[];
  locationNames: Record<number, string>;
  canEdit: boolean;
  searchTerm: string;
  onSearchTerm: (v: string) => void;
  modeFilter: string;
  onModeFilter: (v: string) => void;
  statusMovingId: number | null;
  onOpen: (id: number) => void;
  onCreate: () => void;
  onDelete: (id: number, name: string, status: string) => void;
  onMoveStatus: (tournament: Tournament, next: BoardColumn) => void;
}

/** K2 Board — Layout an Kickoff-Vorlage (Header, Spaltenköpfe, Kartenaktionen). */
export default function KickoffTournamentsBoard({
  tournaments,
  locationNames,
  canEdit,
  searchTerm,
  onSearchTerm,
  modeFilter,
  onModeFilter,
  statusMovingId,
  onOpen,
  onCreate,
  onDelete,
  onMoveStatus,
}: Props) {
  const filtered = tournaments.filter((t) => {
    const matchesSearch = !searchTerm || t.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMode = modeFilter === 'all' || t.mode === modeFilter;
    return matchesSearch && matchesMode;
  });

  const byColumn = (col: BoardColumn) =>
    filtered.filter((t) => normalizeStatus(t.status) === col);

  return (
    <div className="kickoff-board-page">
      {/* Vorlage: Titel + CTA oben; Unterzeile; Suche + Filter darunter */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
        <div className="min-w-0">
          <h1 className="kickoff-display m-0 text-foreground">Turniere</h1>
          <p className="mt-1 mb-0 text-sm text-muted-foreground">
            Board – Status per Klick verschieben
          </p>
        </div>
        {canEdit && (
          <Button variant="primary" className="kickoff-btn-skew shrink-0" onClick={onCreate}>
            <Plus size={20} weight="bold" className="mr-2 align-middle" />
            Neues Turnier
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 mb-5 items-center mt-4">
        <div className="flex-1 min-w-[min(100%,280px)] relative">
          <MagnifyingGlass
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearchTerm(e.target.value)}
            placeholder="Suche…"
            className="w-full pl-10 pr-3"
            aria-label="Turniere suchen"
          />
        </div>
        <FilterPills
          className="shrink-0"
          ariaLabel="Modus filtern"
          value={modeFilter}
          onChange={onModeFilter}
          options={[
            { value: 'all', label: 'Alle' },
            { value: 'round_robin', label: 'Liga' },
            { value: 'knockout', label: 'KO' },
            { value: 'combined', label: 'Kombi' },
          ]}
        />
      </div>

      {tournaments.length === 0 ? (
        <div className="kickoff-card p-10 text-center" role="status">
          <p className="text-muted-foreground mb-4">Noch keine Turniere vorhanden.</p>
          {canEdit && (
            <Button variant="primary" className="kickoff-btn-skew" onClick={onCreate}>
              Erstes Turnier erstellen
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {COLUMNS.map((col) => {
            const items = byColumn(col);
            return (
              <section
                key={col}
                className={cn(
                  'kickoff-board-col p-2.5',
                  col === 'planned' && 'kickoff-board-col-planned',
                  col === 'running' && 'kickoff-board-col-running',
                  col === 'completed' && 'kickoff-board-col-completed'
                )}
                aria-label={columnLabel(col)}
              >
                <div
                  className={cn(
                    'kickoff-col-head flex items-baseline justify-between gap-2 mb-3 px-0.5',
                    col === 'planned' && 'kickoff-col-head-planned',
                    col === 'running' && 'kickoff-col-head-running',
                    col === 'completed' && 'kickoff-col-head-completed'
                  )}
                >
                  <h2
                    className={cn(
                      'kickoff-col-title',
                      col === 'planned' && 'kickoff-col-title-planned',
                      col === 'running' && 'kickoff-col-title-running',
                      col === 'completed' && 'kickoff-col-title-completed'
                    )}
                  >
                    {columnLabel(col)}
                  </h2>
                  <span className="kickoff-col-count">{items.length}</span>
                </div>

                <div className="space-y-2.5 min-h-[180px]">
                  {items.length === 0 ? (
                    <p className="text-xs text-muted-foreground px-1 py-5 text-center border border-dashed border-border">
                      Leer
                    </p>
                  ) : (
                    items.map((tournament) => {
                      const statusKey = normalizeStatus(tournament.status);
                      const colKey = statusKey === 'other' ? col : statusKey;
                      const moveTargets = COLUMNS.filter((c) => c !== colKey);
                      return (
                        <article
                          key={tournament.id}
                          className="kickoff-card kickoff-board-card p-2.5"
                          data-status={colKey}
                        >
                          <button
                            type="button"
                            className="w-full text-left bg-transparent border-0 p-0 cursor-pointer"
                            onClick={() => onOpen(tournament.id)}
                          >
                            <h3 className="m-0 mt-1 text-[0.95rem] font-bold text-foreground leading-tight">
                              {tournament.name}
                            </h3>
                            <div className="mt-1.5 text-[0.72rem] text-muted-foreground leading-snug">
                              {modeLabel(tournament.mode)}
                              {tournament.start_date ? ` · ${tournament.start_date}` : ''}
                              {tournament.location_id && locationNames[tournament.location_id]
                                ? ` · ${locationNames[tournament.location_id]}`
                                : ''}
                            </div>
                            <div className="mt-2 text-[0.72rem] text-[var(--fs-text-2)] bg-white/[0.04] px-2 py-1">
                              {readinessHint(tournament, colKey)}
                            </div>
                          </button>

                          {canEdit && moveTargets.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1">
                              {moveTargets.map((target) => (
                                <button
                                  key={target}
                                  type="button"
                                  disabled={statusMovingId === tournament.id}
                                  className="kickoff-move-chip"
                                  onClick={() => onMoveStatus(tournament, target)}
                                  title={`Status → ${columnLabel(target)}`}
                                >
                                  {moveLabel(colKey, target)}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="mt-2.5 flex gap-1.5 items-stretch">
                            <Button
                              variant="primary"
                              className="flex-1 kickoff-btn-skew kickoff-btn-sm !min-h-[40px] !h-[40px] !text-[15px]"
                              onClick={() => onOpen(tournament.id)}
                            >
                              <ArrowSquareOut size={15} className="mr-1" />
                              Öffnen
                            </Button>
                            {canEdit && colKey === 'planned' && (
                              <Button
                                variant="primary"
                                className="kickoff-btn-skew kickoff-btn-sm !min-h-[40px] !h-[40px] !px-3 !text-[15px]"
                                onClick={() => onMoveStatus(tournament, 'running')}
                                disabled={statusMovingId === tournament.id}
                              >
                                <Play size={13} className="mr-0.5" weight="fill" />
                                Start
                              </Button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                className="kickoff-trash-btn"
                                aria-label="Löschen"
                                onClick={() =>
                                  onDelete(tournament.id, tournament.name, tournament.status)
                                }
                              >
                                <Trash size={16} weight="bold" />
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type { BoardColumn };
export { toApiStatus, normalizeStatus };
