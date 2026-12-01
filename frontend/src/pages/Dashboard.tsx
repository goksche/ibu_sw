// Dashboard Page — Standard tiles oder Kickoff «Spielfeld»
import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { tournamentService } from '../services/tournamentService';
import { leagueService } from '../services/leagueService';
import { Tournament, League } from '../types';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../components/ui';
import {
  Trophy,
  PlayCircle,
  CheckCircle,
  Calendar,
  ChartLine,
  MapPin,
  Users,
  Plus,
  Broadcast,
  CopySimple,
} from 'phosphor-react';
import { useIsKickoffLayout } from '../hooks/useLayoutPreset';
import { StateBanner } from '../components/kickoff';
import { cn } from '@/lib/utils';

function getLeagueStatus(league: League): string {
  return league.status || 'geplant';
}

function normalizeStatus(status?: string | null): 'planned' | 'running' | 'completed' | 'other' {
  const s = (status || '').toLowerCase();
  if (s === 'geplant' || s === 'planned') return 'planned';
  if (s === 'laufend' || s === 'running') return 'running';
  if (s === 'abgeschlossen' || s === 'completed') return 'completed';
  return 'other';
}

function statusLabel(key: 'planned' | 'running' | 'completed'): string {
  if (key === 'planned') return 'Geplant';
  if (key === 'running') return 'Laufend';
  return 'Abgeschlossen';
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const isKickoff = useIsKickoffLayout();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [loading, setLoading] = useState(true);
  const appVersion = '1.8.3';

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    loadData();
  }, [isAuthenticated, navigate]);

  const loadData = async () => {
    try {
      const [tournamentsData, leaguesData] = await Promise.all([
        tournamentService.getAll(),
        leagueService.getAll(),
      ]);
      setTournaments(tournamentsData);
      setLeagues(leaguesData);
    } catch {
      setTournaments([]);
      setLeagues([]);
    } finally {
      setLoading(false);
    }
  };

  const stats = useMemo(
    () => ({
      total: tournaments.length,
      running: tournaments.filter((t) => normalizeStatus(t.status) === 'running').length,
      completed: tournaments.filter((t) => normalizeStatus(t.status) === 'completed').length,
      planned: tournaments.filter((t) => normalizeStatus(t.status) === 'planned').length,
    }),
    [tournaments]
  );

  const leagueStatuses = leagues.map((l) => getLeagueStatus(l));
  const leagueStats = {
    total: leagues.length,
    running: leagueStatuses.filter((s) => normalizeStatus(s) === 'running').length,
    completed: leagueStatuses.filter((s) => normalizeStatus(s) === 'completed').length,
    planned: leagueStatuses.filter((s) => normalizeStatus(s) === 'planned').length,
  };

  const runningLeagues = leagues.filter((l) => normalizeStatus(getLeagueStatus(l)) === 'running').slice(0, 4);
  const recentTournaments = [...tournaments]
    .sort((a, b) => new Date(b.start_date || 0).getTime() - new Date(a.start_date || 0).getTime())
    .slice(0, 5);

  if (loading) {
    return (
      <div className="p-8">
        <StateBanner kind="loading">Dashboard wird geladen…</StateBanner>
      </div>
    );
  }

  if (isKickoff) {
    const quickStarts = [
      { label: 'Neues Turnier', icon: <Plus size={22} weight="bold" />, link: '/tournaments/create', accent: 'var(--fs-kickoff-lime)' },
      { label: 'Aus Vorlage', icon: <CopySimple size={22} weight="bold" />, link: '/tournaments/create', accent: 'var(--fs-kickoff-cyan)' },
      { label: 'Teilnehmer', icon: <Users size={22} weight="bold" />, link: '/participants', accent: 'var(--fs-kickoff-amber)' },
      { label: 'Live Ticker', icon: <Broadcast size={22} weight="bold" />, link: '/tournaments', accent: 'var(--fs-kickoff-magenta)' },
    ];

    const pipeline = [
      { key: 'planned' as const, count: stats.planned, link: '/tournaments?status=geplant', chip: 'kickoff-chip-planned' },
      { key: 'running' as const, count: stats.running, link: '/tournaments?status=laufend', chip: 'kickoff-chip-running' },
      { key: 'completed' as const, count: stats.completed, link: '/tournaments?status=abgeschlossen', chip: 'kickoff-chip-completed' },
    ];

    return (
      <div className="space-y-8">
        <div>
          <h1 className="kickoff-display m-0 text-foreground">Dashboard</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Spielfeld — FinalStage {appVersion}
          </p>
        </div>

        {/* Schnellstart */}
        <section>
          <h2 className="kickoff-display text-xl text-foreground mb-3">Schnellstart</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {quickStarts.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => navigate(item.link)}
                className="kickoff-card kickoff-btn-skew text-left p-4 border-0 cursor-pointer bg-card text-foreground"
                style={{ ['--kickoff-accent' as string]: item.accent }}
              >
                <div className="mb-3 text-primary">{item.icon}</div>
                <div className="font-semibold text-sm uppercase tracking-wide">{item.label}</div>
              </button>
            ))}
          </div>
        </section>

        {/* Pipeline */}
        <section>
          <h2 className="kickoff-display text-xl text-foreground mb-3">Pipeline</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {pipeline.map((col) => (
              <button
                key={col.key}
                type="button"
                onClick={() => navigate(col.link)}
                className={cn('kickoff-card p-5 text-left border-0 cursor-pointer w-full')}
                data-status={col.key}
              >
                <span className={cn('kickoff-chip mb-3', col.chip)}>{statusLabel(col.key)}</span>
                <div className="text-4xl font-bold text-foreground">{col.count}</div>
                <div className="text-xs text-muted-foreground mt-1 uppercase tracking-wider">Turniere</div>
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Meisterschaften */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="kickoff-display text-xl text-foreground m-0">Meisterschaften</h2>
              <button
                type="button"
                className="text-sm text-info underline-offset-2 hover:underline bg-transparent border-0 cursor-pointer"
                onClick={() => navigate('/leagues')}
              >
                Alle
              </button>
            </div>
            {runningLeagues.length === 0 ? (
              <div className="kickoff-card p-6 text-muted-foreground text-sm">
                Keine laufenden Meisterschaften.
              </div>
            ) : (
              <div className="space-y-3">
                {runningLeagues.map((league) => (
                  <button
                    key={league.id}
                    type="button"
                    onClick={() => navigate(`/leagues/${league.id}`)}
                    className="kickoff-card p-4 w-full text-left border-0 cursor-pointer"
                    data-status="running"
                  >
                    <div className="font-semibold text-foreground">{league.name}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Status: {getLeagueStatus(league)}
                    </div>
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-sm bg-secondary/80 p-2">
                <div className="text-muted-foreground">Geplant</div>
                <div className="text-lg font-bold text-info">{leagueStats.planned}</div>
              </div>
              <div className="rounded-sm bg-secondary/80 p-2">
                <div className="text-muted-foreground">Laufend</div>
                <div className="text-lg font-bold text-warning">{leagueStats.running}</div>
              </div>
              <div className="rounded-sm bg-secondary/80 p-2">
                <div className="text-muted-foreground">Fertig</div>
                <div className="text-lg font-bold text-success">{leagueStats.completed}</div>
              </div>
            </div>
          </section>

          {/* Aktivität + Kennzahlen */}
          <section>
            <h2 className="kickoff-display text-xl text-foreground mb-3">Aktivität</h2>
            <div className="kickoff-card p-4 mb-4" style={{ ['--kickoff-accent' as string]: 'var(--fs-kickoff-cyan)' }}>
              {recentTournaments.length === 0 ? (
                <p className="text-sm text-muted-foreground m-0">Noch keine Turniere.</p>
              ) : (
                <ul className="m-0 p-0 list-none space-y-2">
                  {recentTournaments.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        className="w-full flex items-center justify-between gap-2 bg-transparent border-0 cursor-pointer text-left p-0"
                        onClick={() => navigate(`/tournaments/${t.id}`)}
                      >
                        <span className="text-sm text-foreground truncate">{t.name}</span>
                        {(() => {
                          const st = normalizeStatus(t.status);
                          const chipKey = st === 'other' ? 'planned' : st;
                          return (
                            <span
                              className={cn(
                                'kickoff-chip shrink-0',
                                chipKey === 'planned' && 'kickoff-chip-planned',
                                chipKey === 'running' && 'kickoff-chip-running',
                                chipKey === 'completed' && 'kickoff-chip-completed'
                              )}
                            >
                              {statusLabel(chipKey)}
                            </span>
                          );
                        })()}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <h2 className="kickoff-display text-xl text-foreground mb-3">Kennzahlen</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="kickoff-card p-4" data-status="planned">
                <div className="text-xs text-muted-foreground uppercase">Turniere</div>
                <div className="text-3xl font-bold">{stats.total}</div>
              </div>
              <div className="kickoff-card p-4" data-status="running">
                <div className="text-xs text-muted-foreground uppercase">Meisterschaften</div>
                <div className="text-3xl font-bold">{leagueStats.total}</div>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Turniere gesamt', value: stats.total, icon: <Trophy size={32} weight="fill" className="text-primary" />, link: '/tournaments' },
    { label: 'Laufend', value: stats.running, icon: <PlayCircle size={32} weight="fill" className="text-warning" />, link: '/tournaments?status=laufend' },
    { label: 'Abgeschlossen', value: stats.completed, icon: <CheckCircle size={32} weight="fill" className="text-success" />, link: '/tournaments?status=abgeschlossen' },
    { label: 'Geplant', value: stats.planned, icon: <Calendar size={32} weight="fill" className="text-info" />, link: '/tournaments?status=geplant' },
  ];

  const leagueCards = [
    { label: 'Meisterschaften gesamt', value: leagueStats.total, icon: <ChartLine size={32} weight="fill" className="text-primary" />, link: '/leagues' },
    { label: 'Laufend', value: leagueStats.running, icon: <PlayCircle size={32} weight="fill" className="text-warning" />, link: '/leagues?status=laufend' },
    { label: 'Abgeschlossen', value: leagueStats.completed, icon: <CheckCircle size={32} weight="fill" className="text-success" />, link: '/leagues?status=abgeschlossen' },
    { label: 'Geplant', value: leagueStats.planned, icon: <Calendar size={32} weight="fill" className="text-info" />, link: '/leagues?status=geplant' },
  ];

  const quickLinks = [
    { label: 'Turniere', icon: <Trophy size={28} weight="bold" />, link: '/tournaments' },
    { label: 'Meisterschaften', icon: <ChartLine size={28} weight="bold" />, link: '/leagues' },
    { label: 'Spielorte', icon: <MapPin size={28} weight="bold" />, link: '/locations' },
    { label: 'Teilnehmer', icon: <Users size={28} weight="bold" />, link: '/participants' },
  ];

  return (
    <div>
      <div className="mb-8">
        <h2 className="text-2xl font-semibold text-foreground m-0">Dashboard</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Willkommen bei FinalStage.ch — Version {appVersion}
        </p>
      </div>

      <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
        <Trophy size={22} weight="bold" className="text-primary" />
        Turniere
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((card) => (
          <Card
            key={card.label}
            className="cursor-pointer transition-all duration-200 hover:shadow-lg hover:border-primary hover:-translate-y-0.5"
            onClick={() => navigate(card.link)}
          >
            <CardContent className="flex items-center gap-4 p-6">
              {card.icon}
              <div>
                <div className="text-sm text-muted-foreground mb-1">{card.label}</div>
                <div className="text-3xl font-bold text-foreground">{card.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <h3 className="text-lg font-semibold text-foreground mb-3 flex items-center gap-2">
        <ChartLine size={22} weight="bold" className="text-primary" />
        Meisterschaften
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {leagueCards.map((card) => (
          <Card
            key={card.label}
            className="cursor-pointer transition-all duration-200 hover:shadow-lg hover:border-primary hover:-translate-y-0.5"
            onClick={() => navigate(card.link)}
          >
            <CardContent className="flex items-center gap-4 p-6">
              {card.icon}
              <div>
                <div className="text-sm text-muted-foreground mb-1">{card.label}</div>
                <div className="text-3xl font-bold text-foreground">{card.value}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <h3 className="text-lg font-semibold text-foreground mb-4">Schnellzugriff</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {quickLinks.map((item) => (
          <Card
            key={item.label}
            className="cursor-pointer transition-all duration-200 hover:border-primary hover:-translate-y-0.5 hover:shadow-md text-center"
            onClick={() => navigate(item.link)}
          >
            <CardContent className="p-5">
              <div className="text-primary mb-2">{item.icon}</div>
              <div className="text-sm font-medium text-foreground">{item.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
