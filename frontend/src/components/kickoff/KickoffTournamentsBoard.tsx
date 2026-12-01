import { Tournament } from '@/types';
import { Button } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Plus, Trash, MagnifyingGlass, Play } from 'phosphor-react';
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

/** K2 Board — Layout an Kickoff-Vorlage / Spec (Spaltenköpfe, Karten, Aktionen). */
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
      {/* Vorlage: Titel + CTA · Unterzeile · Suche (breit) + Filter rechts */}
      <header className="kickoff-board-header mb-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="kickoff-display m-0 text-foreground">Turniere</h1>
            <p className="kickoff-board-sub mt-1 mb-0">Board – Status per Klick verschieben</p>
          </div>
          {canEdit && (
            <Button variant="primary" className="kickoff-btn-skew shrink-0" onClick={onCreate}>
              <Plus size={20} weight="bold" className="mr-2 align-middle" />
              Neues Turnier
            </Button>
          )}
        </div>

        <div className="kickoff-board-toolbar mt-4 flex flex-wrap gap-3 items-center">
          <div className="kickoff-board-search flex-1 min-w-[min(100%,280px)] relative">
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
      </header>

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
        <div className="kickoff-board-grid grid grid-cols-1 lg:grid-cols-3 gap-3">
          {COLUMNS.map((col) => {
            const items = byColumn(col);
            return (
              <section
                key={col}
                className={cn(
                  'kickoff-board-col',
                  col === 'planned' && 'kickoff-board-col-planned',
                  col === 'running' && 'kickoff-board-col-running',
                  col === 'completed' && 'kickoff-board-col-completed'
                )}
                aria-label={columnLabel(col)}
              >
                <div
                  className={cn(
                    'kickoff-col-head',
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

                <div className="kickoff-board-col-body">
                  {items.length === 0 ? (
                    <p className="kickoff-board-empty">Leer</p>
                  ) : (
                    items.map((tournament) => {
                      const statusKey = normalizeStatus(tournament.status);
                      const colKey = statusKey === 'other' ? col : statusKey;
                      const moveTargets = COLUMNS.filter((c) => c !== colKey);
                      return (
                        <article
                          key={tournament.id}
                          className="kickoff-card kickoff-board-card"
                          data-status={colKey}
                        >
                          <div className="kickoff-board-card-body">
                            <button
                              type="button"
                              className="kickoff-board-card-hit"
                              onClick={() => onOpen(tournament.id)}
                            >
                              <h3 className="kickoff-board-card-title">{tournament.name}</h3>
                              <div className="kickoff-board-card-meta">
                                {modeLabel(tournament.mode)}
                                {tournament.start_date ? ` · ${tournament.start_date}` : ''}
                                {tournament.location_id && locationNames[tournament.location_id]
                                  ? ` · ${locationNames[tournament.location_id]}`
                                  : ''}
                              </div>
                              <div className="kickoff-board-card-progress">
                                {readinessHint(tournament, colKey)}
                              </div>
                            </button>

                            {canEdit && moveTargets.length > 0 && (
                              <div className="kickoff-board-moves">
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
                          </div>

                          {/* Vorlage: breites Lime-ÖFFNEN · dunkles START · Magenta-Trash */}
                          <div className="kickoff-board-card-actions">
                            <button
                              type="button"
                              className="kickoff-board-open"
                              onClick={() => onOpen(tournament.id)}
                            >
                              Öffnen
                            </button>
                            {canEdit && colKey === 'planned' && (
                              <button
                                type="button"
                                className="kickoff-board-start"
                                onClick={() => onMoveStatus(tournament, 'running')}
                                disabled={statusMovingId === tournament.id}
                              >
                                <Play size={13} weight="fill" />
                                Start
                              </button>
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
