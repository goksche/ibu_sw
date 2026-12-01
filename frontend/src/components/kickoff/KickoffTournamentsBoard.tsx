import { useState } from 'react';
import { Tournament } from '@/types';
import { cn } from '@/lib/utils';
import { MagnifyingGlass, Trash } from 'phosphor-react';
import { StrokeArrowLeft, StrokeArrowRight } from './StrokeArrow';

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
  if (mode === 'knockout') return 'KO-Phase';
  if (mode === 'combined') return 'Kombiniert';
  return mode || '—';
}

/** ISO / Date → Schweizer TT.MM.JJJJ */
function formatSwissDate(raw?: string | null): string | null {
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  try {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      return `${dd}.${mm}.${d.getFullYear()}`;
    }
  } catch {
    /* ignore */
  }
  return raw;
}

function participantCount(t: Tournament): number | null {
  const anyT = t as Tournament & {
    participant_count?: number;
    players_count?: number;
    num_participants?: number;
    participants?: unknown[];
  };
  if (typeof anyT.participant_count === 'number') return anyT.participant_count;
  if (typeof anyT.players_count === 'number') return anyT.players_count;
  if (typeof anyT.num_participants === 'number') return anyT.num_participants;
  if (Array.isArray(anyT.participants)) return anyT.participants.length;
  return null;
}

function readinessHint(t: Tournament, col: BoardColumn): string | null {
  if (col === 'completed') {
    const winner = (t as Tournament & { winner_name?: string }).winner_name;
    return winner ? `Sieger: ${winner}` : null;
  }
  if (col === 'running') {
    if (t.has_ko_phase) return 'KO-Phase aktiv';
    if (t.has_group_phase) return 'Gruppenphase aktiv';
    return 'Laufend';
  }
  const bits = [t.name ? 1 : 0, t.mode ? 1 : 0, t.start_date ? 1 : 0, t.location_id ? 1 : 0];
  const ready = bits.reduce((a, b) => a + b, 0);
  return `${ready} von 4 Schritten bereit`;
}

const COLUMNS: BoardColumn[] = ['planned', 'running', 'completed'];
const COMPLETED_PREVIEW = 4;

const MODE_OPTIONS = [
  { value: 'all', label: 'Alle Modi' },
  { value: 'round_robin', label: 'Liga' },
  { value: 'knockout', label: 'KO-Phase' },
  { value: 'combined', label: 'Kombiniert' },
] as const;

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

/** K2 Board — Prototyp v2 + Runde-2-Nachtrag */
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
  const [showAllCompleted, setShowAllCompleted] = useState(false);

  const filtered = tournaments.filter((t) => {
    const matchesSearch = !searchTerm || t.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesMode = modeFilter === 'all' || t.mode === modeFilter;
    return matchesSearch && matchesMode;
  });

  const byColumn = (col: BoardColumn) =>
    filtered.filter((t) => normalizeStatus(t.status) === col);

  return (
    <div className="kickoff-board-page flex flex-col gap-6 fs-content">
      <div className="fs-pagehead">
        <div className="min-w-0">
          <p className="fs-lb m-0 text-[18px]">Board · Status per Klick ändern</p>
          <h1 className="fs-hd fs-h1 text-foreground mt-1">Turniere</h1>
        </div>
        {canEdit && (
          <button type="button" className="fs-btn-p fs-btn-lg" onClick={onCreate}>
            + Neues Turnier
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Modus filtern">
          {MODE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="fs-pill"
              aria-pressed={modeFilter === opt.value}
              onClick={() => onModeFilter(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="fs-search flex-1 min-w-[min(100%,220px)]">
          <MagnifyingGlass size={18} className="text-[var(--muted-foreground)] shrink-0" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => onSearchTerm(e.target.value)}
            placeholder="Turnier oder Spielort suchen…"
            aria-label="Turniere suchen"
          />
        </div>
      </div>

      {tournaments.length === 0 ? (
        <div className="fs-card text-center" role="status">
          <p className="text-[var(--muted-foreground)] mb-4">Noch keine Turniere vorhanden.</p>
          {canEdit && (
            <button type="button" className="fs-btn-p" onClick={onCreate}>
              Erstes Turnier erstellen
            </button>
          )}
        </div>
      ) : (
        <div className="fs-board">
          {COLUMNS.map((col) => {
            const allItems = byColumn(col);
            const hidden =
              col === 'completed' && !showAllCompleted && allItems.length > COMPLETED_PREVIEW
                ? allItems.length - COMPLETED_PREVIEW
                : 0;
            const items =
              col === 'completed' && !showAllCompleted
                ? allItems.slice(0, COMPLETED_PREVIEW)
                : allItems;
            const colVar =
              col === 'planned' ? '#19E3FF' : col === 'running' ? '#FFB800' : '#C6FF00';

            return (
              <section
                key={col}
                className="fs-col"
                style={{ ['--col' as string]: colVar }}
                aria-label={columnLabel(col)}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="fs-hd fs-col-title m-0">{columnLabel(col)}</h2>
                  <span className="fs-col-count fs-hd">{allItems.length}</span>
                </div>

                {items.length === 0 ? (
                  <p className="m-0 py-6 text-center text-sm text-[var(--muted-foreground)] border border-dashed border-[var(--border)]">
                    Leer
                  </p>
                ) : (
                  items.map((tournament) => {
                    const statusKey = normalizeStatus(tournament.status);
                    const colKey = statusKey === 'other' ? col : statusKey;
                    const dateStr = formatSwissDate(tournament.start_date);
                    const loc =
                      tournament.location_id && locationNames[tournament.location_id]
                        ? locationNames[tournament.location_id]
                        : null;
                    const count = participantCount(tournament);
                    const note = readinessHint(tournament, colKey);

                    return (
                      <article
                        key={tournament.id}
                        className={cn(
                          'fs-card',
                          colKey === 'planned' && 'fs-card--planned',
                          colKey === 'running' && 'fs-card--running',
                          colKey === 'completed' && 'fs-card--done'
                        )}
                      >
                        <button
                          type="button"
                          className="bg-transparent border-0 p-0 text-left cursor-pointer w-full"
                          onClick={() => onOpen(tournament.id)}
                        >
                          <h3 className="fs-hd fs-h3-card text-foreground">{tournament.name}</h3>
                          <div className="fs-card-meta mt-2">
                            <span>
                              {[dateStr, loc].filter(Boolean).join(' · ') || '—'}
                            </span>
                            <span>
                              {modeLabel(tournament.mode)}
                              {count != null ? ` · ${count} Teilnehmer` : ''}
                            </span>
                          </div>
                          {note && (
                            <div
                              className="fs-card-note mt-2"
                              style={{ color: colVar }}
                            >
                              {note}
                            </div>
                          )}
                        </button>

                        <div className="flex flex-wrap items-center gap-2 mt-1">
                          <button
                            type="button"
                            className="fs-mini"
                            onClick={() => onOpen(tournament.id)}
                          >
                            Öffnen
                          </button>

                          {canEdit && colKey === 'planned' && (
                            <button
                              type="button"
                              className="fs-mini fs-mini--status"
                              disabled={statusMovingId === tournament.id}
                              onClick={() => onMoveStatus(tournament, 'running')}
                            >
                              Starten <StrokeArrowRight />
                            </button>
                          )}
                          {canEdit && colKey === 'running' && (
                            <>
                              <button
                                type="button"
                                className="fs-mini fs-mini--status"
                                disabled={statusMovingId === tournament.id}
                                onClick={() => onMoveStatus(tournament, 'completed')}
                              >
                                Abschliessen <StrokeArrowRight />
                              </button>
                              <button
                                type="button"
                                className="fs-mini"
                                disabled={statusMovingId === tournament.id}
                                onClick={() => onMoveStatus(tournament, 'planned')}
                              >
                                <StrokeArrowLeft /> Geplant
                              </button>
                            </>
                          )}
                          {canEdit && colKey === 'completed' && (
                            <button
                              type="button"
                              className="fs-mini"
                              disabled={statusMovingId === tournament.id}
                              onClick={() => onMoveStatus(tournament, 'running')}
                            >
                              <StrokeArrowLeft /> Wieder öffnen
                            </button>
                          )}

                          {canEdit && (
                            <button
                              type="button"
                              className="fs-mini fs-mini--danger"
                              aria-label="Löschen"
                              onClick={() =>
                                onDelete(tournament.id, tournament.name, tournament.status)
                              }
                            >
                              <Trash size={18} weight="bold" />
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}

                {hidden > 0 && (
                  <button
                    type="button"
                    className="fs-mini w-full"
                    onClick={() => setShowAllCompleted(true)}
                  >
                    Weitere {hidden} anzeigen
                  </button>
                )}
                {col === 'completed' && showAllCompleted && allItems.length > COMPLETED_PREVIEW && (
                  <button
                    type="button"
                    className="fs-mini w-full"
                    onClick={() => setShowAllCompleted(false)}
                  >
                    Weniger anzeigen
                  </button>
                )}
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
