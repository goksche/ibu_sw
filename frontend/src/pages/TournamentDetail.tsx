// Tournament Detail Page with Tabs
import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { tournamentService } from '../services/tournamentService';
import { locationService } from '../services/locationService';
import { Tournament } from '../types';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '../components/ui';
import { cn } from '@/lib/utils';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';

// Import tab content components
import TournamentOverview from '../components/tournament/TournamentOverview';
import TournamentParticipantsContent from '../components/tournament/TournamentParticipantsContent';
import TournamentGroupsContent from '../components/tournament/TournamentGroupsContent';
import TournamentMatchesContent from '../components/tournament/TournamentMatchesContent';
import TournamentTables from '../components/tournament/TournamentTables';
import TournamentOverallScheduleContent from '../components/tournament/TournamentOverallScheduleContent';
import KickoffTournamentDetailHeader, {
  TournamentDetailTab,
} from '../components/tournament/KickoffTournamentDetailHeader';

export default function TournamentDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const tournamentId = id ? parseInt(id) : 0;
  const { isAuthenticated, canEdit } = useAuth();
  const isKickoff = useIsKickoffLayout();

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TournamentDetailTab>('overview');
  const [groupMatchesView, setGroupMatchesView] = useState<'group' | 'overall'>('group');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    // Get active tab from URL
    const tabParam = searchParams.get('tab');
    if (tabParam) {
      if (tabParam === 'overall') {
        setActiveTab('group_matches');
        setGroupMatchesView('overall');
      } else if (tabParam === 'matches') {
        setActiveTab('group_matches');
        setGroupMatchesView('group');
      } else if (['overview', 'participants', 'groups', 'group_matches', 'tables', 'ko'].includes(tabParam)) {
        setActiveTab(tabParam as TournamentDetailTab);
      }
    }

    if (tournamentId) {
      loadTournament();
    }
  }, [tournamentId, navigate, searchParams]);

  useEffect(() => {
    if (!tournament?.location_id) {
      setLocationName(null);
      return;
    }
    const load = async () => {
      try {
        const loc = await locationService.getById(tournament.location_id!);
        setLocationName(loc.name);
      } catch {
        setLocationName(null);
      }
    };
    load();
  }, [tournament?.location_id]);

  const loadTournament = async () => {
    try {
      const data = await tournamentService.getById(tournamentId);
      setTournament(data);
    } catch (err) {
      console.error('Failed to load tournament:', err);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleTabChange = (tab: TournamentDetailTab) => {
    setActiveTab(tab);
    // Update URL without navigation
    const newUrl = `/tournaments/${tournamentId}?tab=${tab}`;
    window.history.pushState({}, '', newUrl);
  };

  const handleDeleteClick = () => {
    setShowDeleteDialog(true);
    setDeleteConfirmText('');
    setDeletePassword('');
    setDeleteError(null);
    setDeleting(false);
  };

  const handleDeleteCancel = () => {
    setShowDeleteDialog(false);
    setDeleteConfirmText('');
    setDeletePassword('');
    setDeleteError(null);
  };

  const handleDuplicate = async () => {
    if (!tournament) return;

    try {
      const duplicated = await tournamentService.duplicate(tournament.id);
      navigate(`/tournaments/${duplicated.id}`);
    } catch (err: any) {
      console.error('Failed to duplicate tournament:', err);
      alert('Fehler beim Duplizieren des Turniers');
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    if (!tournament || statusUpdating) return;
    if (newStatus === tournament.status) return;
    setStatusError(null);
    setStatusUpdating(true);
    try {
      const updated = await tournamentService.update(tournament.id, { status: newStatus as 'planned' | 'running' | 'completed' });
      setTournament(updated);
    } catch (err: any) {
      setStatusError(err?.response?.data?.detail || 'Status konnte nicht geändert werden.');
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleToggleTemplate = async () => {
    if (!tournament) return;

    try {
      const updated = await tournamentService.setAsTemplate(tournament.id, !tournament.is_template);
      setTournament(updated);
    } catch (err: any) {
      console.error('Failed to toggle template:', err);
      alert('Fehler beim Speichern als Vorlage');
    }
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmText.trim().toLowerCase() !== 'ja') {
      setDeleteError('Bitte geben Sie "Ja" ein, um das Löschen zu bestätigen');
      return;
    }
    if (tournament?.status === 'completed' && deletePassword.trim() !== '414141') {
      setDeleteError('Passwort erforderlich oder falsch. Bitte Passwort 414141 eingeben.');
      return;
    }

    setDeleting(true);
    setDeleteError(null);

    try {
      await tournamentService.delete(
        tournamentId,
        tournament?.status === 'completed' ? deletePassword.trim() : undefined
      );
      setDeleting(false);
      navigate('/dashboard');
    } catch (err: any) {
      setDeleteError(err.response?.data?.detail || 'Fehler beim Löschen des Turniers');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className={cn(isKickoff ? 'kickoff-detail-shell px-6 py-10' : 'p-8 text-foreground')}>
        Wird geladen...
      </div>
    );
  }
  if (!tournament) return <div className="p-8 text-foreground">Turnier nicht gefunden.</div>;

  const groupPhaseEnabled =
    tournament.has_group_phase || tournament.mode === 'round_robin' || tournament.mode === 'combined';
  const koPhaseEnabled = tournament.has_ko_phase || tournament.mode === 'knockout' || tournament.mode === 'combined';
  const showGroupMatchesTab = groupPhaseEnabled && tournament.show_matches;
  const showTablesTab = groupPhaseEnabled && tournament.show_tables;

  return (
    <>
      <KickoffTournamentDetailHeader
      tournament={tournament}
      locationName={locationName}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      canEdit={canEdit}
      groupPhaseEnabled={groupPhaseEnabled}
      showGroupMatchesTab={showGroupMatchesTab}
      showTablesTab={showTablesTab && tournament.ko_structure !== 'consolation_bracket'}
      koPhaseEnabled={koPhaseEnabled}
      statusUpdating={statusUpdating}
      statusError={statusError}
      onStatusChange={handleStatusChange}
      onEdit={() => navigate(`/tournaments/${tournamentId}/edit`)}
      onDuplicate={handleDuplicate}
      onToggleTemplate={handleToggleTemplate}
      onDelete={handleDeleteClick}
      onOpenTicker={() => window.open(`/tournaments/${tournamentId}/ticker`, '_blank', 'noopener,noreferrer')}
      onBack={() => navigate('/dashboard')}
    >
      {activeTab === 'overview' && <TournamentOverview tournament={tournament} locationName={locationName} />}
      {activeTab === 'participants' && (
        <TournamentParticipantsContent tournamentId={tournamentId} tournament={tournament} />
      )}
      {activeTab === 'groups' && groupPhaseEnabled && (
        <TournamentGroupsContent tournamentId={tournamentId} tournament={tournament} />
      )}
      {activeTab === 'group_matches' && showGroupMatchesTab && (
        <div className={cn(isKickoff && 'kickoff-detail-tab-panel')}>
          {isKickoff ? (
            <div className="kickoff-tab-section">
              <div className="kickoff-tab-section-head">
                <h2 className="kickoff-tab-h2">Gruppenspiele</h2>
                <div className="kickoff-tab-toggle" role="group" aria-label="Spielplan-Ansicht">
                  <button
                    type="button"
                    className="kickoff-tab-toggle-btn"
                    aria-pressed={groupMatchesView === 'group'}
                    onClick={() => setGroupMatchesView('group')}
                  >
                    Spielplan pro Gruppe
                  </button>
                  <button
                    type="button"
                    className="kickoff-tab-toggle-btn"
                    aria-pressed={groupMatchesView === 'overall'}
                    onClick={() => setGroupMatchesView('overall')}
                  >
                    Gesamtspielplan
                  </button>
                </div>
              </div>
              {groupMatchesView === 'group' ? (
                <TournamentMatchesContent tournamentId={tournamentId} tournament={tournament} view="group" />
              ) : (
                <TournamentOverallScheduleContent tournamentId={tournamentId} tournament={tournament} />
              )}
            </div>
          ) : (
            <>
              <div className="flex gap-2 mb-6 flex-wrap">
                <Button
                  variant={groupMatchesView === 'group' ? 'info' : 'secondary'}
                  className={cn(groupMatchesView === 'group' && 'font-bold')}
                  onClick={() => setGroupMatchesView('group')}
                >
                  Spielplan pro Gruppe
                </Button>
                <Button
                  variant={groupMatchesView === 'overall' ? 'info' : 'secondary'}
                  className={cn(groupMatchesView === 'overall' && 'font-bold')}
                  onClick={() => setGroupMatchesView('overall')}
                >
                  Gesamtspielplan
                </Button>
              </div>
              {groupMatchesView === 'group' ? (
                <TournamentMatchesContent tournamentId={tournamentId} tournament={tournament} view="group" />
              ) : (
                <TournamentOverallScheduleContent tournamentId={tournamentId} tournament={tournament} />
              )}
            </>
          )}
        </div>
      )}
      {activeTab === 'tables' && showTablesTab && tournament.ko_structure !== 'consolation_bracket' && (
        <TournamentTables tournamentId={tournamentId} tournament={tournament} />
      )}
      {activeTab === 'ko' && koPhaseEnabled && (
        <TournamentMatchesContent tournamentId={tournamentId} tournament={tournament} view="ko" />
      )}
      </KickoffTournamentDetailHeader>

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteDialog} onOpenChange={(open) => !open && handleDeleteCancel()}>
        <DialogContent className="max-w-[400px] w-[90%]">
          <DialogHeader>
            <DialogTitle className="mt-0 mb-4 text-foreground">Turnier löschen</DialogTitle>
            <DialogDescription className="mb-4 text-muted-foreground">
              Möchten Sie das Turnier "<strong className="text-foreground">{tournament.name}</strong>" wirklich löschen?
              Diese Aktion kann nicht rückgängig gemacht werden.
            </DialogDescription>
          </DialogHeader>
          <p className="mb-2 font-bold text-foreground">Geben Sie "Ja" ein, um zu bestätigen:</p>
          <Input
            type="text"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="Ja"
            disabled={deleting}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && deleteConfirmText.trim().toLowerCase() === 'ja') {
                handleDeleteConfirm();
              }
            }}
          />
          {tournament.status === 'completed' && (
            <>
              <p className="mt-4 mb-2 font-bold text-foreground">Passwort für abgeschlossenes Turnier:</p>
              <Input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Passwort"
                disabled={deleting}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && deleteConfirmText.trim().toLowerCase() === 'ja') {
                    handleDeleteConfirm();
                  }
                }}
              />
            </>
          )}
          {deleteError && (
            <div className="p-3 bg-destructive/10 text-destructive border border-destructive rounded-lg mb-4">
              {deleteError}
            </div>
          )}
          <DialogFooter className="flex gap-2 justify-end">
            <Button
              variant="secondary"
              onClick={handleDeleteCancel}
              disabled={deleting}
            >
              Abbrechen
            </Button>
            <Button
              variant="danger"
              onClick={handleDeleteConfirm}
              disabled={deleting || deleteConfirmText.trim().toLowerCase() !== 'ja'}
            >
              {deleting ? 'Lösche...' : 'Löschen'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
