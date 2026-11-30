import { Tournament } from '@/types';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { ArrowSquareOut, Plus, Trash, MagnifyingGlass } from 'phosphor-react';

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

function modeLabel(mode?: string): string {
  if (mode === 'round_robin') return 'Liga';
  if (mode === 'knockout') return 'KO';
  if (mode === 'combined') return 'Kombi';
  return mode || '—';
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
    <div>
      <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
        <div>
          <h1 className="kickoff-display m-0 text-[clamp(2rem,4vw,3rem)] text-foreground">Turniere</h1>
          <p className="mt-1 text-sm text-muted-foreground">Board — Status per Klick verschieben</p>
        </div>
        {canEdit && (
          <Button variant="primary" className="kickoff-btn-skew" onClick={onCreate}>
            <Plus size={20} weight="bold" className="mr-2 align-middle" />
            Neues Turnier
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 mb-6 items-center">
        <div className="flex-1 min-w-[220px] relative">
          <MagnifyingGlass
            size={20}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearchTerm(e.target.value)}
            placeholder="Suche…"
            className="w-full pl-10 pr-3 rounded-md border border-input bg-background text-foreground"
            aria-label="Turniere suchen"
          />
        </div>
        <select
          value={modeFilter}
          onChange={(e) => onModeFilter(e.target.value)}
          className="rounded-md border border-input bg-background text-foreground px-3"
          aria-label="Modus filtern"
        >
          <option value="all">Alle Modi</option>
          <option value="round_robin">Liga</option>
          <option value="knockout">KO</option>
          <option value="combined">Kombi</option>
        </select>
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {COLUMNS.map((col) => {
            const items = byColumn(col);
            return (
              <section
                key={col}
                className={cn(
                  'kickoff-board-col rounded-sm p-3',
                  col === 'planned' && 'kickoff-board-col-planned',
                  col === 'running' && 'kickoff-board-col-running',
                  col === 'completed' && 'kickoff-board-col-completed'
                )}
                aria-label={columnLabel(col)}
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <span
                    className={cn(
                      'kickoff-chip',
                      col === 'planned' && 'kickoff-chip-planned',
                      col === 'running' && 'kickoff-chip-running',
                      col === 'completed' && 'kickoff-chip-completed'
                    )}
                  >
                    {columnLabel(col)}
                  </span>
                  <span className="text-sm text-muted-foreground font-semibold">{items.length}</span>
                </div>

                <div className="space-y-3 min-h-[200px]">
                  {items.length === 0 ? (
                    <p className="text-xs text-muted-foreground px-1 py-6 text-center">Leer</p>
                  ) : (
                    items.map((tournament) => {
                      const statusKey = normalizeStatus(tournament.status);
                      return (
                        <article
                          key={tournament.id}
                          className="kickoff-card p-3"
                          data-status={statusKey === 'other' ? col : statusKey}
                        >
                          <button
                            type="button"
                            className="w-full text-left bg-transparent border-0 p-0 cursor-pointer"
                            onClick={() => onOpen(tournament.id)}
                          >
                            <h3 className="m-0 text-base font-bold text-foreground leading-tight">
                              {tournament.name}
                            </h3>
                            <div className="mt-2 text-xs text-muted-foreground space-y-0.5">
                              <div>{tournament.start_date || '—'}</div>
                              {tournament.location_id && locationNames[tournament.location_id] && (
                                <div>{locationNames[tournament.location_id]}</div>
                              )}
                              <div>Modus: {modeLabel(tournament.mode)}</div>
                            </div>
                          </button>

                          {canEdit && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {COLUMNS.filter((c) => c !== statusKey).map((target) => (
                                <button
                                  key={target}
                                  type="button"
                                  disabled={statusMovingId === tournament.id}
                                  className="text-[0.65rem] uppercase tracking-wide px-2 py-1 border border-border bg-secondary text-foreground cursor-pointer disabled:opacity-40"
                                  onClick={() => onMoveStatus(tournament, target)}
                                  title={`Status → ${columnLabel(target)}`}
                                >
                                  → {columnLabel(target)}
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="mt-3 flex gap-2">
                            <Button
                              variant="primary"
                              size="sm"
                              className="flex-1 kickoff-btn-skew min-h-[38px] h-[38px]"
                              onClick={() => onOpen(tournament.id)}
                            >
                              <ArrowSquareOut size={16} className="mr-1" />
                              Öffnen
                            </Button>
                            {canEdit && (
                              <Button
                                variant="danger"
                                size="icon"
                                className="h-[38px] w-[38px] shrink-0"
                                onClick={() =>
                                  onDelete(tournament.id, tournament.name, tournament.status)
                                }
                              >
                                <Trash size={16} />
                              </Button>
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
