import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Broadcast, CopySimple, Plus, Users } from 'phosphor-react';
import { League, LeagueStandingEntry, Tournament } from '@/types';
import { leagueService } from '@/services/leagueService';
import { StrokeArrowRight } from './StrokeArrow';
import { cn } from '@/lib/utils';

type Col = 'planned' | 'running' | 'completed';

function normalizeStatus(status?: string | null): Col | 'other' {
  const s = (status || '').toLowerCase();
  if (s === 'geplant' || s === 'planned') return 'planned';
  if (s === 'laufend' || s === 'running') return 'running';
  if (s === 'abgeschlossen' || s === 'completed') return 'completed';
  return 'other';
}

function formatSwissDate(raw?: string | null): string | null {
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return raw;
}

function daysUntil(raw?: string | null): number | null {
  if (!raw) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (!m) return null;
  const start = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  start.setHours(0, 0, 0, 0);
  return Math.round((start.getTime() - today.getTime()) / 86400000);
}

function phaseHint(t: Tournament): { phase: string; progress: number } {
  if (t.has_ko_phase) return { phase: 'KO-Phase', progress: 0.7 };
  if (t.has_group_phase) return { phase: 'Gruppenspiele', progress: 0.4 };
  return { phase: 'Laufend', progress: 0.5 };
}

function PhaseChevron() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 5l7 7-7 7"
        stroke="currentColor"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function rankColor(rank: number): string {
  if (rank === 1) return '#C6FF00';
  if (rank === 2) return '#19E3FF';
  if (rank === 3) return '#FFB800';
  return '#2A3042';
}

interface Props {
  tournaments: Tournament[];
  leagues: League[];
  locationNames: Record<number, string>;
  participantCount: number;
  locationCount: number;
}

export default function KickoffDashboard({
  tournaments,
  leagues,
  locationNames,
  participantCount,
  locationCount,
}: Props) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [standings, setStandings] = useState<LeagueStandingEntry[]>([]);

  const byCol = useMemo(() => {
    const planned = tournaments.filter((x) => normalizeStatus(x.status) === 'planned');
    const running = tournaments.filter((x) => normalizeStatus(x.status) === 'running');
    const completed = tournaments.filter((x) => normalizeStatus(x.status) === 'completed');
    return { planned, running, completed };
  }, [tournaments]);

  const runningLeague = useMemo(
    () => leagues.find((l) => normalizeStatus(l.status) === 'running') || null,
    [leagues]
  );
  const plannedLeague = useMemo(
    () => leagues.find((l) => normalizeStatus(l.status) === 'planned') || null,
    [leagues]
  );
  const completedLeague = useMemo(
    () => leagues.find((l) => normalizeStatus(l.status) === 'completed') || null,
    [leagues]
  );

  useEffect(() => {
    let cancelled = false;
    if (!runningLeague) {
      setStandings([]);
      return;
    }
    leagueService
      .getStandings(runningLeague.id)
      .then((res) => {
        if (!cancelled) setStandings(res.entries.slice(0, 5));
      })
      .catch(() => {
        if (!cancelled) setStandings([]);
      });
    return () => {
      cancelled = true;
    };
  }, [runningLeague]);

  const firstRunningId = byCol.running[0]?.id;
  const liveLink = firstRunningId ? `/tournaments/${firstRunningId}/ticker` : '/tournaments';

  const activity = useMemo(() => {
    return [...tournaments]
      .sort(
        (a, b) =>
          new Date(b.updated_at || b.created_at || 0).getTime() -
          new Date(a.updated_at || a.created_at || 0).getTime()
      )
      .slice(0, 6);
  }, [tournaments]);

  const maxStandingPts = Math.max(1, ...standings.map((s) => s.total_points));

  const scoredTournaments = runningLeague
    ? runningLeague.tournaments.filter((t) => normalizeStatus(t.status) === 'completed').length
    : 0;
  const totalLeagueTournaments = runningLeague?.tournaments.length || runningLeague?.tournament_ids.length || 0;

  const tiles = [
    {
      color: '#C6FF00',
      title: 'Neues Turnier',
      sub: 'Mit Assistent in 5 Schritten',
      icon: <Plus size={24} weight="bold" />,
      link: '/tournaments/create',
    },
    {
      color: '#19E3FF',
      title: 'Aus Vorlage',
      sub: 'Gespeicherte Turniere nutzen',
      icon: <CopySimple size={24} weight="bold" />,
      link: '/tournaments/create',
    },
    {
      color: '#FFB800',
      title: 'Teilnehmer',
      sub: `${participantCount} erfasst`,
      icon: <Users size={24} weight="bold" />,
      link: '/participants',
    },
    {
      color: '#FF2E88',
      title: 'Live Ticker',
      sub: 'Für den Grossbildschirm',
      icon: <Broadcast size={24} weight="bold" />,
      link: liveLink,
    },
  ];

  const renderPhaseRows = (col: Col, items: Tournament[]) => {
    const list = items.slice(0, 3);
    if (list.length === 0) {
      return <p className="text-[14px] text-[#9AA3B8] m-0 py-3">Keine Einträge</p>;
    }
    return list.map((t) => {
      const loc = t.location_id ? locationNames[t.location_id] : null;
      if (col === 'planned') {
        const days = daysUntil(t.start_date);
        return (
          <button
            key={t.id}
            type="button"
            className="fs-phase-row"
            onClick={() => navigate(`/tournaments/${t.id}`)}
          >
            <div className="min-w-0">
              <div className="fs-phase-name truncate">{t.name}</div>
              <div className="fs-phase-meta truncate">
                {[formatSwissDate(t.start_date), loc].filter(Boolean).join(' · ') || '—'}
              </div>
            </div>
            {days != null && (
              <span className="fs-phase-days">
                {days >= 0 ? `${days} Tage` : `${Math.abs(days)} Tage her`}
              </span>
            )}
          </button>
        );
      }
      if (col === 'running') {
        const hint = phaseHint(t);
        return (
          <button
            key={t.id}
            type="button"
            className="fs-phase-row"
            onClick={() => navigate(`/tournaments/${t.id}`)}
          >
            <div className="min-w-0 w-full">
              <div className="fs-phase-name fs-phase-name--running truncate">{t.name}</div>
              <div className="fs-phase-bar" aria-hidden>
                <span style={{ width: `${Math.round(hint.progress * 100)}%` }} />
              </div>
              <div className="fs-phase-progress-line">
                <span>{hint.phase}</span>
                <span>{t.participant_count != null ? `${t.participant_count} Teilnehmer` : '—'}</span>
              </div>
            </div>
          </button>
        );
      }
      return (
        <button
          key={t.id}
          type="button"
          className="fs-phase-row"
          onClick={() => navigate(`/tournaments/${t.id}`)}
        >
          <div className="min-w-0">
            <div className="fs-phase-name truncate">{t.name}</div>
            <div className="fs-phase-meta">{formatSwissDate(t.start_date) || '—'}</div>
          </div>
          {t.winner_name ? <span className="fs-phase-winner">{t.winner_name}</span> : null}
        </button>
      );
    });
  };

  const sideLeagueCard = (
    league: League | null,
    col: Col,
    action: string
  ) => {
    if (!league) return null;
    const color = col === 'planned' ? '#19E3FF' : col === 'running' ? '#FFB800' : '#C6FF00';
    const chip = col === 'planned' ? 'Geplant' : col === 'running' ? 'Laufend' : 'Abgeschlossen';
    const n = league.tournaments?.length || league.tournament_ids?.length || 0;
    return (
      <button
        type="button"
        className="fs-league-side-card fs-card-lg"
        style={{ ['--col' as string]: color }}
        onClick={() => navigate(`/leagues/${league.id}`)}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="fs-chip" style={{ background: color }}>
            {chip}
          </span>
          <span style={{ color }}>
            <StrokeArrowRight />
          </span>
        </div>
        <h3 className="fs-hd m-0" style={{ fontSize: 34, lineHeight: 1.05 }}>
          {league.name}
        </h3>
        <p className="m-0 text-[15px] text-[#C9D0E0]">
          {n} Turniere zugeordnet
          {league.start_date ? ` · Start am ${formatSwissDate(league.start_date)}` : ''}
        </p>
        <span className="text-[14px] font-bold" style={{ color }}>
          {action}
        </span>
      </button>
    );
  };

  return (
    <div className="fs-dash fs-content">
      <header>
        <p className="fs-lb m-0 text-[18px]">Dashboard</p>
        <h1 className="fs-hd fs-h1 m-0 mt-1">
          {(() => {
            const lead = t('dashboard.spielFieldLead', { defaultValue: 'Das' });
            return lead ? <>{lead}{' '}</> : null;
          })()}
          <span style={{ color: '#C6FF00' }}>
            {t('dashboard.spielFieldAccent', { defaultValue: 'Spielfeld' })}
          </span>
        </h1>
      </header>

      {/* Schnellstart */}
      <section className="fs-dash-quick" aria-label="Schnellstart">
        {tiles.map((tile) => (
          <button
            key={tile.title}
            type="button"
            className="fs-tile"
            style={{ ['--tile' as string]: tile.color }}
            onClick={() => navigate(tile.link)}
          >
            <div className="fs-tile-icon">{tile.icon}</div>
            <div>
              <h2 className="fs-tile-title">{tile.title}</h2>
              <p className="fs-tile-sub">{tile.sub}</p>
            </div>
          </button>
        ))}
      </section>

      {/* Turniere nach Phase */}
      <section className="fs-dash-phase" aria-label="Turniere nach Phase">
        {(
          [
            { key: 'planned' as const, color: '#19E3FF', label: 'Geplant', items: byCol.planned },
            { key: 'running' as const, color: '#FFB800', label: 'Laufend', items: byCol.running },
            { key: 'completed' as const, color: '#C6FF00', label: 'Abgeschlossen', items: byCol.completed },
          ] as const
        ).map((col, idx) => (
          <div key={col.key} className="contents">
            {idx > 0 && (
              <div className="fs-dash-phase-arrow" aria-hidden>
                <PhaseChevron />
              </div>
            )}
            <div
              className={cn(
                'fs-card-lg fs-phase-card',
                col.key === 'running' && 'fs-phase-card--running'
              )}
              style={{ ['--col' as string]: col.color }}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <h2 className="fs-hd fs-phase-title m-0">{col.label}</h2>
                <span className="fs-hd fs-phase-count">{col.items.length}</span>
              </div>
              <div>{renderPhaseRows(col.key, col.items)}</div>
              {col.key === 'running' ? (
                <div className="fs-phase-actions">
                  <button
                    type="button"
                    className="fs-btn-p"
                    onClick={() =>
                      navigate(
                        firstRunningId ? `/tournaments/${firstRunningId}` : '/tournaments'
                      )
                    }
                  >
                    Weiter
                  </button>
                  <button type="button" className="fs-btn-s" onClick={() => navigate(liveLink)}>
                    Live
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="fs-phase-link"
                  style={{ ['--col' as string]: col.color }}
                  onClick={() => navigate('/tournaments')}
                >
                  Alle ansehen
                </button>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* Meisterschaften */}
      <section aria-label="Meisterschaften">
        <div className="fs-dash-leagues-head">
          <h2 className="fs-hd">Meisterschaften</h2>
          <button type="button" className="fs-dash-leagues-link" onClick={() => navigate('/leagues')}>
            Alle Meisterschaften
          </button>
        </div>
        <div className="fs-dash-leagues">
          <div>
            {runningLeague ? (
              <div className="fs-card-lg fs-league-main">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="fs-chip" style={{ background: '#FFB800' }}>
                    Laufend
                  </span>
                  <span className="fs-lb text-[14px]">
                    {runningLeague.season_year
                      ? `${runningLeague.season_year} läuft`
                      : 'Saison läuft'}
                  </span>
                </div>
                <h3 className="fs-hd m-0" style={{ fontSize: 38, lineHeight: 1.02 }}>
                  {runningLeague.name}
                </h3>
                <div>
                  <div className="flex justify-between text-[14px] text-[#C9D0E0] mb-2">
                    <span>Wertung</span>
                    <span>
                      {scoredTournaments} von {Math.max(totalLeagueTournaments, scoredTournaments)}{' '}
                      Turnieren gewertet
                    </span>
                  </div>
                  <div className="fs-phase-bar" aria-hidden>
                    <span
                      style={{
                        width: `${
                          totalLeagueTournaments
                            ? Math.round((scoredTournaments / totalLeagueTournaments) * 100)
                            : 0
                        }%`,
                        background: '#FFB800',
                      }}
                    />
                  </div>
                </div>
                <div>
                  {standings.length === 0 ? (
                    <p className="text-[14px] text-[#9AA3B8] m-0">Noch keine Wertung.</p>
                  ) : (
                    standings.map((row) => {
                      const color = rankColor(row.rank);
                      const textColor = row.rank <= 3 ? '#0A0C12' : '#F2F5FA';
                      return (
                        <div key={row.participant_id} className="fs-rank-row">
                          <span
                            className="fs-rank-badge"
                            style={{ background: color, color: textColor }}
                          >
                            {row.rank}
                          </span>
                          <span className="font-bold text-[16px] truncate">
                            {row.first_name} {row.last_name}
                          </span>
                          <div className="fs-rank-bar" aria-hidden>
                            <span
                              style={{
                                width: `${Math.round((row.total_points / maxStandingPts) * 100)}%`,
                                background: color,
                              }}
                            />
                          </div>
                          <span className="fs-rank-pts">{row.total_points}</span>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="flex flex-wrap gap-3 mt-2">
                  <button
                    type="button"
                    className="fs-btn-p"
                    onClick={() => navigate(`/leagues/${runningLeague.id}`)}
                  >
                    Zur Meisterschaft
                  </button>
                  <button
                    type="button"
                    className="fs-btn-s"
                    onClick={() => navigate(`/leagues/${runningLeague.id}`)}
                  >
                    Zugehörige Turniere
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="fs-card-lg fs-league-main"
                style={{ borderTopColor: '#3A4157' }}
              >
                <span className="fs-chip" style={{ background: '#2A3042', color: '#F2F5FA' }}>
                  Keine laufende
                </span>
                <h3 className="fs-hd m-0" style={{ fontSize: 34 }}>
                  Keine laufende Meisterschaft
                </h3>
                <p className="m-0 text-[15px] text-[#9AA3B8]">
                  Lege eine Meisterschaft an oder starte eine geplante.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="fs-btn-p"
                    onClick={() => navigate('/leagues/create')}
                  >
                    Meisterschaft anlegen
                  </button>
                  <button type="button" className="fs-btn-s" onClick={() => navigate('/leagues')}>
                    Alle Meisterschaften
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="fs-league-side">
            {sideLeagueCard(plannedLeague, 'planned', 'Turniere zuordnen und Wertung festlegen')}
            {sideLeagueCard(completedLeague, 'completed', 'Rangliste ansehen')}
            {!plannedLeague && !completedLeague && (
              <div className="fs-card-lg p-6 text-[14px] text-[#9AA3B8]">
                Keine weiteren Meisterschaften.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Aktivität + Kennzahlen */}
      <section className="fs-dash-bottom" aria-label="Aktivität und Kennzahlen">
        <div className="fs-card-lg fs-activity">
          <h2 className="fs-hd">Aktivität</h2>
          {activity.length === 0 ? (
            <p className="text-[14px] text-[#9AA3B8] m-0">Noch keine Aktivität.</p>
          ) : (
            activity.map((t) => {
              const st = normalizeStatus(t.status);
              const col =
                st === 'running' ? '#FFB800' : st === 'completed' ? '#C6FF00' : '#19E3FF';
              const when = formatSwissDate(t.updated_at || t.created_at) || '';
              return (
                <button
                  key={t.id}
                  type="button"
                  className="fs-activity-row"
                  onClick={() => navigate(`/tournaments/${t.id}`)}
                >
                  <span className="fs-activity-dot" style={{ ['--col' as string]: col }} />
                  <span className="fs-activity-text truncate">{t.name}</span>
                  <span className="fs-activity-time">{when}</span>
                </button>
              );
            })
          )}
        </div>
        <div className="fs-kpi-grid" aria-label="Kennzahlen">
          {[
            { label: 'Turniere', value: tournaments.length, color: '#C6FF00' },
            { label: 'Meisterschaften', value: leagues.length, color: '#19E3FF' },
            { label: 'Teilnehmer', value: participantCount, color: '#FFB800' },
            { label: 'Spielorte', value: locationCount, color: '#FF2E88' },
          ].map((kpi) => (
            <div key={kpi.label} className="fs-kpi" style={{ ['--col' as string]: kpi.color }}>
              <p className="fs-kpi-num">{kpi.value}</p>
              <p className="fs-lb fs-kpi-label m-0" style={{ color: '#9AA3B8' }}>
                {kpi.label}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
