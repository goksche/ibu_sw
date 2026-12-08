// Tournament Matches Content (for Tab) — Kickoff K6 restyle when layout=kickoff (group view)
import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { groupService, GroupWithParticipants } from '../../services/groupService';
import { matchService, GroupMatch, KnockoutMatch } from '../../services/matchService';
import { participantService } from '../../services/participantService';
import { tableService } from '../../services/tableService';
import { tournamentService } from '../../services/tournamentService';
import { locationService } from '../../services/locationService';
import { Tournament, Participant } from '../../types';
import { cn } from '@/lib/utils';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';
import { Button } from '../ui';
import KOBracket from './KOBracket';

interface TournamentMatchesContentProps {
  tournamentId: number;
  tournament: Tournament;
  view?: 'group' | 'ko' | 'both';
}

function CheckIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l5 5L19 7" stroke="currentColor" strokeWidth="4" strokeLinecap="square" />
    </svg>
  );
}

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  );
}

function TrashIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 7h14M10 7V5h4v2M8 7l1 12h6l1-12" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}

function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
    </svg>
  );
}

export default function TournamentMatchesContent({ tournamentId, tournament, view = 'both' }: TournamentMatchesContentProps) {
  const { canEdit } = useAuth();
  const isKickoff = useIsKickoffLayout();
  const [groups, setGroups] = useState<GroupWithParticipants[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const [groupMatches, setGroupMatches] = useState<GroupMatch[]>([]);
  const [koMatches, setKoMatches] = useState<KnockoutMatch[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingMatch, setEditingMatch] = useState<number | null>(null);
  const [scoreForm, setScoreForm] = useState({ score1: '', score2: '' });
  const [matchType, setMatchType] = useState<'group' | 'ko'>(() => {
    if (view === 'group') return 'group';
    if (view === 'ko') return 'ko';
    return tournament.has_group_phase ? 'group' : 'ko';
  });
  const [koViewMode, setKoViewMode] = useState<'table' | 'bracket'>('bracket');
  const [decisionMatchesLoading, setDecisionMatchesLoading] = useState(false);
  const [manualPairs, setManualPairs] = useState<Array<{ player1_id: number | null; player2_id: number | null }>>([]);
  const [manualError, setManualError] = useState<string | null>(null);
  const [manualSaving, setManualSaving] = useState(false);
  const [qualifiedParticipants, setQualifiedParticipants] = useState<{ id: number; first_name: string; last_name: string }[]>([]);
  const [qualifiedLoading, setQualifiedLoading] = useState(false);
  const [spielfeldIdToName, setSpielfeldIdToName] = useState<Record<number, string>>({});

  useEffect(() => {
    loadData();
  }, [tournamentId]);

  useEffect(() => {
    if (!tournament.location_id) {
      setSpielfeldIdToName({});
      return;
    }
    const loadLocations = async () => {
      try {
        const locations = await locationService.getAll();
        const loc = locations.find(l => l.id === tournament.location_id);
        if (loc?.spielfelder) {
          const map: Record<number, string> = {};
          loc.spielfelder.forEach(s => { map[s.id] = s.name; });
          setSpielfeldIdToName(map);
        } else {
          setSpielfeldIdToName({});
        }
      } catch {
        setSpielfeldIdToName({});
      }
    };
    loadLocations();
  }, [tournament.location_id]);

  const loadData = async () => {
    try {
      // Load tournament participants (needed for KO view)
      if (view !== 'group') {
        try {
          const participantsData = await participantService.getTournamentParticipants(tournamentId);
          setParticipants(participantsData);
        } catch (err) {
          const participantsData = await participantService.getAll();
          setParticipants(participantsData);
        }
      }

      if (view !== 'ko' && tournament.has_group_phase) {
        const groupsData = await groupService.getGroups(tournamentId);
        
        const fullGroups = await Promise.all(
          groupsData.map(async (g) => await groupService.getGroup(g.id))
        );
        setGroups(fullGroups);
        
        if (fullGroups.length > 0 && !selectedGroupId) {
          setSelectedGroupId(fullGroups[0].id);
        }
      }
      
      if (view !== 'group' && tournament.has_ko_phase) {
        const koData = await matchService.getKnockoutMatches(tournamentId);
        setKoMatches(koData);
      }
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Refresh KO matches only (for use after draw)
  const refreshKoMatches = async () => {
    if (tournament.has_ko_phase) {
      try {
        const koData = await matchService.getKnockoutMatches(tournamentId);
        setKoMatches(koData);
      } catch (err) {
        console.error('Failed to refresh KO matches:', err);
      }
    }
  };

  const spielfelderList = tournament.location_id
    ? Object.entries(spielfeldIdToName).map(([id, name]) => ({ id: Number(id), name }))
    : [];

  const handleKoMatchSpielfeldChange = async (matchId: number, spielfeldId: number | null) => {
    try {
      await matchService.updateKnockoutMatch(matchId, { spielfeld_id: spielfeldId });
      setKoMatches((prev) =>
        prev.map((m) => (m.id === matchId ? { ...m, spielfeld_id: spielfeldId } : m))
      );
    } catch (err) {
      console.error('Failed to update KO match spielfeld:', err);
      alert('Fehler beim Speichern des Spielfelds');
    }
  };

  const getBracketSize = (count: number) => {
    if (count <= 4) return 4;
    if (count <= 8) return 8;
    if (count <= 16) return 16;
    if (count <= 32) return 32;
    return 2 ** Math.ceil(Math.log2(count));
  };

  useEffect(() => {
    if (view === 'group') {
      setMatchType('group');
      return;
    }
    if (view === 'ko') {
      setMatchType('ko');
      return;
    }
    if (!tournament.has_group_phase && tournament.has_ko_phase) {
      setMatchType('ko');
    }
  }, [view, tournament.has_group_phase, tournament.has_ko_phase]);

  const isManualKo = (tournament.mode === 'knockout' || tournament.mode === 'combined') && tournament.ko_draw_method === 'manual';
  const r1ParticipantSource = tournament.mode === 'combined' && isManualKo ? qualifiedParticipants : participants;
  const r1ParticipantIds = r1ParticipantSource.map(p => p.id);

  useEffect(() => {
    if (view === 'group') return;
    if (!isManualKo || koMatches.length > 0) return;
    const count = r1ParticipantIds.length;
    if (count < 2) return;
    const bracketSize = getBracketSize(count);
    const requiredPairs = bracketSize / 2;
    setManualPairs(prev => {
      if (prev.length === requiredPairs) return prev;
      return Array.from({ length: requiredPairs }, () => ({ player1_id: null, player2_id: null }));
    });
  }, [r1ParticipantIds.length, isManualKo, koMatches.length]);

  useEffect(() => {
    if (view === 'group') return;
    if (!tournament.has_ko_phase || tournament.mode !== 'combined' || tournament.ko_draw_method !== 'manual') {
      setQualifiedParticipants([]);
      return;
    }
    let cancelled = false;
    setQualifiedLoading(true);
    tournamentService.getQualifiedParticipants(tournamentId)
      .then(data => {
        if (!cancelled) setQualifiedParticipants(data.participants || []);
      })
      .catch(() => { if (!cancelled) setQualifiedParticipants([]); })
      .finally(() => { if (!cancelled) setQualifiedLoading(false); });
    return () => { cancelled = true; };
  }, [tournamentId, tournament.has_ko_phase, tournament.mode, tournament.ko_draw_method]);

  useEffect(() => {
    if (selectedGroupId && matchType === 'group') {
      loadGroupMatches();
    }
  }, [selectedGroupId, matchType]);

  const loadGroupMatches = async () => {
    if (!selectedGroupId) return;
    
    try {
      const matchesData = await matchService.getGroupMatches(tournamentId, selectedGroupId);
      setGroupMatches(matchesData);
    } catch (err) {
      console.error('Failed to load matches:', err);
    }
  };

  const canEnterKoResult = (match: KnockoutMatch): boolean => {
    if (match.player1_id == null && match.player2_id == null) return false;
    if (match.round === 1) return true;
    if (match.round === 99 || match.round >= 2000) return true;
    if (match.round < 1) return false;
    const pred1 = koMatches.find((m) => m.round === match.round - 1 && m.match_no === 2 * match.match_no - 1);
    const pred2 = koMatches.find((m) => m.round === match.round - 1 && m.match_no === 2 * match.match_no);
    if (!pred1 || !pred2) return false;
    const complete = (p: KnockoutMatch) => {
      if (p.player1_id == null && p.player2_id == null) return false;
      if (p.player1_id == null || p.player2_id == null) return true;
      return p.score1 != null && p.score2 != null && p.score1 !== p.score2;
    };
    return complete(pred1) && complete(pred2);
  };

    const handleEdit = (match: GroupMatch | KnockoutMatch) => {
    const isKoMatch = 'round' in match && !('group_id' in match);
    const hasNoResult = match.score1 == null || match.score2 == null;
    if (isKoMatch && hasNoResult && !canEnterKoResult(match)) {
      alert('Ergebnis kann erst eingetragen werden, wenn die Runde ausgelost ist und die Vorrunde abgeschlossen ist.');
      return;
    }
    setEditingMatch(match.id);
    setScoreForm({
      score1: match.score1?.toString() || '',
      score2: match.score2?.toString() || '',
    });
  };

  const handleMatchEditClick = (matchId: number) => {
    const match = koMatches.find(m => m.id === matchId);
    if (match) {
      handleEdit(match);
    }
  };

  const handleSave = async (matchId: number) => {
    try {
      if (matchType === 'group') {
        await matchService.updateGroupMatch(matchId, {
          score1: scoreForm.score1 ? parseInt(scoreForm.score1) : undefined,
          score2: scoreForm.score2 ? parseInt(scoreForm.score2) : undefined,
        });
        // Reload matches to check for decision matches
        await loadGroupMatches();
        // Check if new decision matches were generated (they would appear in the list)
        // The backend automatically generates them after match update
      } else {
        await matchService.updateKnockoutMatch(matchId, {
          score1: scoreForm.score1 ? parseInt(scoreForm.score1) : undefined,
          score2: scoreForm.score2 ? parseInt(scoreForm.score2) : undefined,
        });
        const koData = await matchService.getKnockoutMatches(tournamentId);
        setKoMatches(koData);
      }
      setEditingMatch(null);
      setScoreForm({ score1: '', score2: '' });
    } catch (err) {
      console.error('Failed to save match:', err);
      alert('Fehler beim Speichern des Ergebnisses');
    }
  };

  const handleCancel = () => {
    setEditingMatch(null);
    setScoreForm({ score1: '', score2: '' });
  };

  const handleGenerateDecisionMatches = async () => {
    if (!selectedGroupId) return;
    setDecisionMatchesLoading(true);
    try {
      await tableService.generateDecisionMatches(selectedGroupId);
      await loadGroupMatches();
      alert('Entscheidungsspiele wurden generiert.');
    } catch (err: any) {
      alert(`Fehler beim Generieren: ${err.response?.data?.detail || err.message}`);
    } finally {
      setDecisionMatchesLoading(false);
    }
  };

  const handleDeleteDecisionMatches = async () => {
    if (!selectedGroupId) return;
    if (!confirm('Alle Entscheidungsspiele dieser Gruppe wirklich löschen?')) {
      return;
    }
    setDecisionMatchesLoading(true);
    try {
      await tableService.deleteDecisionMatches(selectedGroupId);
      await loadGroupMatches();
    } catch (err: any) {
      alert(`Fehler beim Löschen: ${err.response?.data?.detail || err.message}`);
    } finally {
      setDecisionMatchesLoading(false);
    }
  };

  const handleGenerateKOBracket = async () => {
    if (!confirm('Möchten Sie wirklich das KO-Bracket generieren? Bestehende KO-Spiele werden dabei gelöscht.')) {
      return;
    }
    try {
      const result = await tournamentService.generateKOBracket(tournamentId);
      alert(`KO-Bracket erfolgreich generiert!\nSpiele: ${result.matches_created}\nErste Runde: Top ${result.first_round_size}\nModus: ${result.mode}`);
      const koData = await matchService.getKnockoutMatches(tournamentId);
      setKoMatches(koData);
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Fehler beim Generieren des KO-Brackets');
    }
  };

  const getParticipantName = (participantId: number | null): string => {
    if (!participantId || !groups.length || !selectedGroupId) return '-';
    const group = groups.find(g => g.id === selectedGroupId);
    if (!group) return '-';
    const participant = group.participants.find(p => p.id === participantId);
    return participant ? `${participant.first_name} ${participant.last_name}` : '-';
  };

  const getParticipantNameById = (participantId: number | null): string => {
    if (!participantId) return '-';
    const participant = participants.find(p => p.id === participantId);
    return participant ? `${participant.first_name} ${participant.last_name}` : `ID ${participantId}`;
  };

  const getKoParticipantLabel = (match: KnockoutMatch, slot: 1 | 2) => {
    const participantId = slot === 1 ? match.player1_id : match.player2_id;
    if (participantId) {
      return getParticipantNameById(participantId);
    }
    if (tournament.ko_distribution === 'predefined_slots' && match.round > 1 && match.round !== 99) {
      const sourceMatchNo = (match.match_no - 1) * 2 + slot;
      return `Sieger Spiel ${sourceMatchNo}`;
    }
    return '-';
  };

  const getWinnersOfRound = (roundNum: number): number[] => {
    const matches = koMatches.filter(m => m.round === roundNum).sort((a, b) => a.match_no - b.match_no);
    const winners: number[] = [];
    for (const m of matches) {
      if (m.player1_id == null && m.player2_id != null) winners.push(m.player2_id);
      else if (m.player2_id == null && m.player1_id != null) winners.push(m.player1_id);
      else if (m.player1_id != null && m.player2_id != null && m.score1 != null && m.score2 != null && m.score1 !== m.score2) {
        winners.push(m.score1 > m.score2 ? m.player1_id : m.player2_id);
      }
    }
    return winners;
  };

  const getLosersOfRound = (roundNum: number): number[] => {
    const matches = koMatches.filter(m => m.round === roundNum).sort((a, b) => a.match_no - b.match_no);
    const losers: number[] = [];
    for (const m of matches) {
      if (m.player1_id != null && m.player2_id != null && m.score1 != null && m.score2 != null && m.score1 !== m.score2) {
        losers.push(m.score1 < m.score2 ? m.player1_id : m.player2_id);
      }
    }
    return losers;
  };

  /** Teilnehmer, die in einer Runde spielen (player1/player2 aller Matches). Fallback wenn noch keine Sieger/Verlierer. */
  const getParticipantsInRound = (roundNum: number): number[] => {
    const matches = koMatches.filter(m => m.round === roundNum).sort((a, b) => a.match_no - b.match_no);
    const seen = new Set<number>();
    const ids: number[] = [];
    for (const m of matches) {
      if (m.player1_id != null && !seen.has(m.player1_id)) {
        seen.add(m.player1_id);
        ids.push(m.player1_id);
      }
      if (m.player2_id != null && !seen.has(m.player2_id)) {
        seen.add(m.player2_id);
        ids.push(m.player2_id);
      }
    }
    return ids;
  };

  const [roundPairingsEdits, setRoundPairingsEdits] = useState<Record<number, Array<{ match_no: number; player1_id: number | null; player2_id: number | null }>>>({});
  const [savingRound, setSavingRound] = useState<number | null>(null);

  useEffect(() => {
    if (!isManualKo || koMatches.length === 0) return;
    const rounds = Array.from(new Set(koMatches.map(m => m.round))).filter(r => r >= 1 || r === 99).sort((a, b) => (a === 99 ? 1 : a) - (b === 99 ? 1 : b));
    setRoundPairingsEdits(prev => {
      const next = { ...prev };
      for (const r of rounds) {
        const matches = koMatches.filter(m => m.round === r).sort((a, b) => a.match_no - b.match_no);
        next[r] = matches.map(m => ({ match_no: m.match_no, player1_id: m.player1_id ?? null, player2_id: m.player2_id ?? null }));
      }
      return next;
    });
  }, [isManualKo, koMatches]);

  const updateRoundPairing = (round: number, matchNo: number, slot: 'player1_id' | 'player2_id', value: number | null) => {
    setRoundPairingsEdits(prev => {
      const list = prev[round] ?? [];
      const next = list.map(p => p.match_no === matchNo ? { ...p, [slot]: value } : p);
      return { ...prev, [round]: next };
    });
  };

  const handleSaveRoundPairings = async (round: number) => {
    const pairs = roundPairingsEdits[round];
    if (!pairs?.length) return;
    setSavingRound(round);
    try {
      await tournamentService.setKoRoundPairings(tournamentId, round, pairs);
      await refreshKoMatches();
    } catch (err: unknown) {
      const msg = err && typeof err === 'object' && 'response' in err && err.response && typeof (err.response as { data?: { detail?: string } }).data?.detail === 'string'
        ? (err.response as { data: { detail: string } }).data.detail
        : 'Fehler beim Speichern der Paarungen.';
      alert(msg);
    } finally {
      setSavingRound(null);
    }
  };

  const updateManualPair = (index: number, slot: 'player1_id' | 'player2_id', value: string) => {
    const parsed = value ? parseInt(value) : null;
    setManualPairs(prev => {
      const next = [...prev];
      next[index] = { ...next[index], [slot]: parsed };
      return next;
    });
  };

  const handleSaveManualPairs = async () => {
    setManualError(null);
    const selectedIds = manualPairs.flatMap(pair => (
      [pair.player1_id, pair.player2_id].filter((id): id is number => id !== null)
    ));
    const uniqueIds = new Set(selectedIds);
    if (uniqueIds.size !== selectedIds.length) {
      setManualError('Teilnehmer dürfen nur einmal zugewiesen werden.');
      return;
    }

    const expectedIds = new Set(r1ParticipantIds);
    for (const id of uniqueIds) {
      if (!expectedIds.has(id)) {
        setManualError('Es wurden ungültige Teilnehmer ausgewählt.');
        return;
      }
    }

    if (uniqueIds.size !== expectedIds.size) {
      setManualError(tournament.mode === 'combined'
        ? 'Bitte alle qualifizierten Teilnehmer genau einmal zuweisen (Rest Bye).'
        : 'Bitte alle Turnier-Teilnehmer genau einmal zuweisen.');
      return;
    }

    setManualSaving(true);
    try {
      const pairsWithMatchNo = manualPairs.map((p, i) => ({ match_no: i + 1, player1_id: p.player1_id, player2_id: p.player2_id }));
      await tournamentService.setKoRoundPairings(tournamentId, 1, pairsWithMatchNo);
      const koData = await matchService.getKnockoutMatches(tournamentId);
      setKoMatches(koData);
      setManualError(null);
    } catch (err: any) {
      setManualError(err.response?.data?.detail || 'Fehler beim Speichern der Paarungen.');
    } finally {
      setManualSaving(false);
    }
  };

  if (loading) return <div className="text-muted-foreground">Wird geladen...</div>;

  const selectedGroup = groups.find(g => g.id === selectedGroupId);
  const regularGroupMatches = groupMatches.filter(m => !m.is_decision_match);
  const decisionGroupMatches = groupMatches.filter(m => m.is_decision_match);
  const canGenerateKo = canEdit && tournament.mode === 'knockout' && tournament.has_ko_phase && !tournament.has_group_phase && !isManualKo;
  const showDecisionCard =
    tournament.tie_breaking_rules?.includes('decision_match') || decisionGroupMatches.length > 0;

  const scoreInputClasses = 'w-[60px] py-1 text-center border border-border rounded-md bg-background text-foreground';

  const fieldLabel = (spielfeldId: number | null | undefined) =>
    spielfeldId ? (spielfeldIdToName[spielfeldId] ?? `#${spielfeldId}`) : '–';

  const renderKickoffScoreCell = (match: GroupMatch) => {
    const hasScore = match.score1 !== null && match.score2 !== null;
    if (editingMatch === match.id) {
      return (
        <div className="kickoff-tab-score-inputs">
          <input
            type="number"
            value={scoreForm.score1}
            onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
            className="kickoff-tab-score-input"
            min="0"
            aria-label="Ergebnis Spieler 1"
          />
          <span>:</span>
          <input
            type="number"
            value={scoreForm.score2}
            onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
            className="kickoff-tab-score-input"
            min="0"
            aria-label="Ergebnis Spieler 2"
          />
        </div>
      );
    }
    return (
      <span className={cn('kickoff-tab-match-score', !hasScore && 'is-empty')}>
        {hasScore ? `${match.score1} : ${match.score2}` : '- : -'}
      </span>
    );
  };

  const renderKickoffActionCell = (match: GroupMatch) => {
    const hasScore = match.score1 !== null && match.score2 !== null;
    if (!canEdit) return <span className="kickoff-tab-match-field">–</span>;
    if (editingMatch === match.id) {
      return (
        <div className="kickoff-tab-match-actions">
          <button
            type="button"
            className="kickoff-tab-score-icon-btn kickoff-tab-score-icon-btn--save"
            onClick={() => handleSave(match.id)}
            aria-label="Ergebnis speichern"
          >
            <CheckIcon />
          </button>
          <button
            type="button"
            className="kickoff-tab-score-icon-btn kickoff-tab-score-icon-btn--cancel"
            onClick={handleCancel}
            aria-label="Eingabe abbrechen"
          >
            <XIcon />
          </button>
        </div>
      );
    }
    return (
      <div className="kickoff-tab-match-actions">
        <button
          type="button"
          className={cn(
            'kickoff-tab-btn kickoff-tab-btn-action',
            hasScore ? 'kickoff-tab-btn-action--edit' : 'kickoff-tab-btn-action--enter'
          )}
          onClick={() => handleEdit(match)}
        >
          {hasScore ? 'Ändern' : 'Eintragen'}
        </button>
      </div>
    );
  };

  const renderKickoffPlayer = (participantId: number | null, scoreSelf: number | null, scoreOther: number | null) => {
    const name = getParticipantName(participantId);
    const isWinner =
      scoreSelf !== null && scoreOther !== null && scoreSelf !== scoreOther && scoreSelf > scoreOther;
    return (
      <span className={cn('kickoff-tab-match-player', isWinner && 'is-winner')}>{name}</span>
    );
  };

  // Kickoff K6: group matches path (view=group or matchType=group)
  if (isKickoff && view !== 'ko' && matchType === 'group') {
    return (
      <div className="kickoff-tab-matches">
        {groups.length === 0 ? (
          <p className="kickoff-tab-drawer-empty">
            Noch keine Gruppen vorhanden. Bitte erstellen Sie zuerst Gruppen im Tab „Gruppen“.
          </p>
        ) : (
          <>
            <div className="kickoff-tab-chips" role="group" aria-label="Gruppen">
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className="kickoff-tab-chip"
                  aria-pressed={selectedGroupId === group.id}
                  onClick={() => setSelectedGroupId(group.id)}
                >
                  {group.name}
                </button>
              ))}
            </div>

            {selectedGroup && (
              <>
                {regularGroupMatches.length === 0 ? (
                  <p className="kickoff-tab-drawer-empty">
                    Noch keine Spiele vorhanden. Bitte generieren Sie die Spiele im Tab „Gruppen“.
                  </p>
                ) : (
                  <section className="kickoff-tab-card kickoff-tab-card--lime kickoff-tab-match-card">
                    <div className="kickoff-tab-match-table">
                      <div className="kickoff-tab-match-head">
                        <span>Runde</span>
                        <span>Spiel</span>
                        <span>Spielfeld</span>
                        <span>Spieler 1</span>
                        <span>Spieler 2</span>
                        <span>Ergebnis</span>
                        <span>Aktion</span>
                      </div>
                      {regularGroupMatches
                        .sort((a, b) => (a.round - b.round) || (a.match_no - b.match_no))
                        .map((match) => (
                          <div
                            key={match.id}
                            className={cn(
                              'kickoff-tab-match-row',
                              editingMatch === match.id && 'is-editing'
                            )}
                          >
                            <span className="kickoff-tab-match-round">{match.round}</span>
                            <span className="kickoff-tab-match-num">{match.match_no}</span>
                            <span className="kickoff-tab-match-field">{fieldLabel(match.spielfeld_id)}</span>
                            {renderKickoffPlayer(match.player1_id, match.score1, match.score2)}
                            {renderKickoffPlayer(match.player2_id, match.score2, match.score1)}
                            {renderKickoffScoreCell(match)}
                            {renderKickoffActionCell(match)}
                          </div>
                        ))}
                    </div>
                  </section>
                )}

                {showDecisionCard && (
                  <section className="kickoff-tab-card kickoff-tab-card--magenta kickoff-tab-decision-card">
                    <div className="kickoff-tab-section-head" style={{ marginBottom: 0 }}>
                      <div>
                        <h3 className="kickoff-tab-decision-title">Entscheidungsspiele</h3>
                        <p className="kickoff-tab-decision-copy">
                          {decisionGroupMatches.length === 0
                            ? 'Noch keine Entscheidungsspiele vorhanden.'
                            : 'Ergebnis der Entscheidungsspiele für Gleichstände.'}
                        </p>
                      </div>
                      {canEdit && (
                        <div className="kickoff-tab-actions">
                          <button
                            type="button"
                            className="kickoff-tab-btn kickoff-tab-btn-outline"
                            onClick={handleGenerateDecisionMatches}
                            disabled={decisionMatchesLoading}
                            aria-label="Entscheidungsspiele erzeugen"
                          >
                            <PlusIcon />
                            Erzeugen
                          </button>
                          <button
                            type="button"
                            className="kickoff-tab-btn kickoff-tab-btn-outline"
                            onClick={handleDeleteDecisionMatches}
                            disabled={decisionMatchesLoading || decisionGroupMatches.length === 0}
                            aria-label="Entscheidungsspiele löschen"
                          >
                            <TrashIcon />
                            Löschen
                          </button>
                        </div>
                      )}
                    </div>
                    {decisionGroupMatches.length > 0 && (
                      <div className="kickoff-tab-decision-list">
                        {decisionGroupMatches
                          .sort((a, b) => (a.round - b.round) || (a.match_no - b.match_no))
                          .map((match) => (
                            <div
                              key={match.id}
                              className="kickoff-tab-decision-row kickoff-tab-decision-row--with-action"
                            >
                              <span className="kickoff-tab-decision-group">
                                {selectedGroup.name}
                              </span>
                              {renderKickoffPlayer(match.player1_id, match.score1, match.score2)}
                              {renderKickoffPlayer(match.player2_id, match.score2, match.score1)}
                              {renderKickoffScoreCell(match)}
                              {renderKickoffActionCell(match)}
                            </div>
                          ))}
                      </div>
                    )}
                  </section>
                )}
              </>
            )}
          </>
        )}
      </div>
    );
  }

  // Kickoff K8: KO phase
  if (isKickoff && (view === 'ko' || matchType === 'ko')) {
    const roundLabel = (round: number, maxRound: number) => {
      if (round === 99) return 'Bronze';
      if (round === maxRound) return 'Finale';
      if (round === maxRound - 1) return 'Halbfinale';
      if (round === maxRound - 2) return 'Viertelfinale';
      if (round === maxRound - 3) return 'Achtelfinale';
      return `Runde ${round}`;
    };
    const roundColor = (round: number, maxRound: number): 'lime' | 'cyan' | 'amber' => {
      if (round === 99) return 'amber';
      if (round === maxRound - 1) return 'cyan';
      return 'lime';
    };
    const matchTitle = (match: KnockoutMatch, maxRound: number) => {
      if (match.round === 99) return 'Bronze';
      if (match.round === maxRound) return 'Finale';
      return `Spiel ${match.match_no}`;
    };
    const mainRounds = Array.from(
      new Set(koMatches.filter((m) => m.round !== 99 && m.round > 0).map((m) => m.round))
    ).sort((a, b) => a - b);
    const maxRound = mainRounds.length ? Math.max(...mainRounds) : 1;
    const bronze = koMatches.find((m) => m.round === 99);
    const editingKo = editingMatch ? koMatches.find((m) => m.id === editingMatch) : null;
    const scoreEqualError =
      editingKo &&
      scoreForm.score1 !== '' &&
      scoreForm.score2 !== '' &&
      Number(scoreForm.score1) === Number(scoreForm.score2)
        ? 'Im KO-Spiel braucht es einen Sieger. Bitte unterschiedliche Werte eingeben.'
        : null;

    const renderKoPlayerName = (match: KnockoutMatch, slot: 1 | 2) => {
      const id = slot === 1 ? match.player1_id : match.player2_id;
      if (id == null) return { text: 'Offen', open: true };
      return { text: getParticipantNameById(id), open: false };
    };

    const renderKoGameCard = (match: KnockoutMatch) => {
      const color = roundColor(match.round, maxRound);
      const hasScore = match.score1 !== null && match.score2 !== null;
      const playable = canEnterKoResult(match) || hasScore;
      const p1 = renderKoPlayerName(match, 1);
      const p2 = renderKoPlayerName(match, 2);
      const p1Winner = hasScore && match.score1 !== match.score2 && (match.score1 as number) > (match.score2 as number);
      const p2Winner = hasScore && match.score1 !== match.score2 && (match.score2 as number) > (match.score1 as number);
      const isFinale = match.round === maxRound && match.round !== 99;
      return (
        <article
          key={match.id}
          className={cn(
            'kickoff-tab-ko-game',
            color === 'cyan' && 'kickoff-tab-ko-game--cyan',
            color === 'amber' && 'kickoff-tab-ko-game--amber'
          )}
        >
          <div className={cn('kickoff-tab-ko-game-band', isFinale && 'kickoff-tab-ko-game-band--finale')}>
            {matchTitle(match, maxRound)}
          </div>
          <div className={cn('kickoff-tab-ko-player-row', p1.open && 'is-open', p1Winner && 'is-winner')}>
            <span>{p1.text}</span>
            <span className="kickoff-tab-ko-player-score">{hasScore && !p1.open ? match.score1 : ''}</span>
          </div>
          <div className={cn('kickoff-tab-ko-player-row', p2.open && 'is-open', p2Winner && 'is-winner')}>
            <span>{p2.text}</span>
            <span className="kickoff-tab-ko-player-score">{hasScore && !p2.open ? match.score2 : ''}</span>
          </div>
          <div className="kickoff-tab-ko-game-actions">
            {canEdit ? (
              <button
                type="button"
                className={cn(
                  'kickoff-tab-btn kickoff-tab-btn-action',
                  !playable
                    ? 'kickoff-tab-btn-action--disabled'
                    : hasScore
                      ? 'kickoff-tab-btn-action--edit'
                      : 'kickoff-tab-btn-action--enter'
                )}
                disabled={!playable}
                onClick={() => handleEdit(match)}
              >
                {!playable ? 'Nicht spielbar' : hasScore ? 'Ändern' : 'Eintragen'}
              </button>
            ) : null}
          </div>
        </article>
      );
    };

    return (
      <div className="kickoff-tab-section">
        <div className="kickoff-tab-section-head">
          <h2 className="kickoff-tab-h2">KO-Phase</h2>
          <div className="kickoff-tab-toggle" role="group" aria-label="KO-Ansicht">
            <button
              type="button"
              className="kickoff-tab-toggle-btn"
              aria-pressed={koViewMode === 'bracket'}
              onClick={() => setKoViewMode('bracket')}
            >
              Turnierbaum
            </button>
            <button
              type="button"
              className="kickoff-tab-toggle-btn"
              aria-pressed={koViewMode === 'table'}
              onClick={() => setKoViewMode('table')}
            >
              Liste
            </button>
          </div>
        </div>

        {canGenerateKo && (
          <button
            type="button"
            className="kickoff-tab-btn kickoff-tab-btn-primary"
            onClick={handleGenerateKOBracket}
          >
            KO-Bracket generieren
          </button>
        )}

        {koMatches.length === 0 ? (
          <p className="kickoff-tab-drawer-empty">Noch keine KO-Spiele vorhanden.</p>
        ) : koViewMode === 'bracket' ? (
          <div className="kickoff-tab-ko-tree-outer">
            <div className="kickoff-tab-ko-tree">
              {mainRounds.map((round) => {
                const color = roundColor(round, maxRound);
                const label = roundLabel(round, maxRound);
                const games = koMatches
                  .filter((m) => m.round === round)
                  .sort((a, b) => a.match_no - b.match_no);
                const finaleCol =
                  round === maxRound
                    ? [...games, ...(bronze ? [bronze] : [])]
                    : games;
                return (
                  <div key={round} className="kickoff-tab-ko-col">
                    <h3
                      className={cn(
                        'kickoff-tab-ko-col-title',
                        color === 'cyan' ? 'kickoff-tab-ko-col-title--cyan' : 'kickoff-tab-ko-col-title--lime'
                      )}
                    >
                      {round === maxRound && bronze ? 'Finale / Bronze' : label}
                    </h3>
                    <div className="kickoff-tab-ko-col-games">
                      {finaleCol.map((m) => renderKoGameCard(m))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="kickoff-tab-ko-list">
            {[...mainRounds].reverse().concat(bronze ? [99] : []).map((round) => {
              const color = roundColor(round, maxRound);
              const games = koMatches
                .filter((m) => m.round === round)
                .sort((a, b) => a.match_no - b.match_no);
              return (
                <section
                  key={round}
                  className={cn(
                    'kickoff-tab-card kickoff-tab-card--corner-20 kickoff-tab-ko-list-card',
                    `kickoff-tab-card--${color}`
                  )}
                >
                  <h3 className="kickoff-tab-ko-list-title">{roundLabel(round, maxRound)}</h3>
                  {games.map((match) => {
                    const hasScore = match.score1 !== null && match.score2 !== null;
                    const playable = canEnterKoResult(match) || hasScore;
                    const p1Winner =
                      hasScore && match.score1 !== match.score2 && (match.score1 as number) > (match.score2 as number);
                    const p2Winner =
                      hasScore && match.score1 !== match.score2 && (match.score2 as number) > (match.score1 as number);
                    return (
                      <div key={match.id} className="kickoff-tab-ko-list-row">
                        <span className="kickoff-tab-ko-list-matchname">{matchTitle(match, maxRound)}</span>
                        <span className={cn('kickoff-tab-match-player', p1Winner && 'is-winner')}>
                          {renderKoPlayerName(match, 1).text}
                        </span>
                        <span className={cn('kickoff-tab-match-score', !hasScore && 'is-empty')}>
                          {hasScore ? `${match.score1} : ${match.score2}` : '- : -'}
                        </span>
                        <span className={cn('kickoff-tab-match-player', p2Winner && 'is-winner')}>
                          {renderKoPlayerName(match, 2).text}
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            className={cn(
                              'kickoff-tab-btn kickoff-tab-btn-action',
                              !playable
                                ? 'kickoff-tab-btn-action--disabled'
                                : hasScore
                                  ? 'kickoff-tab-btn-action--edit'
                                  : 'kickoff-tab-btn-action--enter'
                            )}
                            disabled={!playable}
                            onClick={() => handleEdit(match)}
                          >
                            {!playable ? 'Nicht spielbar' : hasScore ? 'Ändern' : 'Eintragen'}
                          </button>
                        ) : (
                          <span />
                        )}
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>
        )}

        {/* Keep existing manual KO / draw tools available below for functions not in prototype */}
        {isManualKo && canEdit && koMatches.length > 0 && (
          <div className="kickoff-tab-card kickoff-tab-card--cyan kickoff-tab-participants-card">
            <h2 className="kickoff-tab-h2-sm">Manuelle Paarungen</h2>
            <p className="kickoff-tab-participants-hint">
              Bestehende manuelle Auslosung bleibt nutzbar; Steuerung wie bisher.
            </p>
            <KOBracket
              matches={koMatches}
              participants={participants}
              onMatchEdit={handleMatchEditClick}
              editingMatchId={editingMatch}
              drawMode={tournament.ko_distribution}
              tournamentId={tournamentId}
              koDistribution={tournament.ko_distribution}
              koDrawMethod={tournament.ko_draw_method}
              onRefresh={refreshKoMatches}
            />
          </div>
        )}

        {editingKo && (
          <div
            className="kickoff-tab-dialog-scrim"
            role="presentation"
            onClick={handleCancel}
          >
            <div
              className="kickoff-tab-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="kickoff-ko-result-title"
              onClick={(e) => e.stopPropagation()}
            >
              <p className="kickoff-tab-eyebrow">{matchTitle(editingKo, maxRound)}</p>
              <h2 id="kickoff-ko-result-title" className="kickoff-tab-dialog-title">
                Ergebnis eintragen
              </h2>
              <div className="kickoff-tab-dialog-grid">
                <label htmlFor="ko-score-1">{getKoParticipantLabel(editingKo, 1)}</label>
                <input
                  id="ko-score-1"
                  type="number"
                  min="0"
                  value={scoreForm.score1}
                  onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
                />
                <label htmlFor="ko-score-2">{getKoParticipantLabel(editingKo, 2)}</label>
                <input
                  id="ko-score-2"
                  type="number"
                  min="0"
                  value={scoreForm.score2}
                  onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
                />
              </div>
              {scoreEqualError && <p className="kickoff-tab-dialog-error">{scoreEqualError}</p>}
              <div className="kickoff-tab-dialog-actions">
                <button type="button" className="kickoff-tab-btn kickoff-tab-btn-outline" onClick={handleCancel}>
                  Abbrechen
                </button>
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-primary-sm"
                  disabled={!!scoreEqualError}
                  onClick={() => handleSave(editingKo.id)}
                >
                  Speichern
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {/* Phase Selection */}
      {view === 'both' && tournament.has_group_phase && tournament.has_ko_phase && (
        <div className="mb-8">
          <label className="block mb-2 font-bold text-foreground">
            Phase auswählen:
          </label>
          <div className="flex gap-2">
            <Button
              onClick={() => setMatchType('group')}
              variant={matchType === 'group' ? 'info' : 'secondary'}
              className={cn(matchType === 'group' && 'font-bold')}
            >
              Gruppenphase
            </Button>
            <Button
              onClick={() => setMatchType('ko')}
              variant={matchType === 'ko' ? 'danger' : 'secondary'}
              className={cn(matchType === 'ko' && 'font-bold')}
            >
              KO-Phase
            </Button>
          </div>
        </div>
      )}

      {/* Group Phase Matches */}
      {view !== 'ko' && matchType === 'group' && (
        <>
          {groups.length === 0 ? (
            <div className="p-8 text-center bg-card rounded-lg border border-border">
              <p className="text-foreground">Noch keine Gruppen vorhanden.</p>
              <p className="text-sm text-muted-foreground">Bitte erstellen Sie zuerst Gruppen im Tab "Gruppen".</p>
            </div>
          ) : (
            <>
              {/* Group Tabs */}
              <div className="mb-8 flex gap-2 flex-wrap border-b-2 border-border pb-2">
                {groups.map(group => (
                  <Button
                    key={group.id}
                    onClick={() => setSelectedGroupId(group.id)}
                    variant={selectedGroupId === group.id ? 'primary' : 'secondary'}
                    className={cn(
                      'whitespace-nowrap rounded-t-lg',
                      selectedGroupId === group.id && 'font-bold border-b-2 border-b-primary -mb-0.5'
                    )}
                  >
                    {group.name} ({group.participants.length})
                  </Button>
                ))}
              </div>

              {selectedGroup && (
                <>
                  <h3 className="text-foreground">Gruppe: {selectedGroup.name}</h3>
                  <div className="mb-4 text-muted-foreground">
                    {selectedGroup.participants.length} Teilnehmer
                  </div>

                  {regularGroupMatches.length === 0 ? (
                    <div className="p-8 text-center bg-card rounded-lg border border-border">
                      <p className="text-foreground">Noch keine Spiele vorhanden.</p>
                      <p className="text-sm text-muted-foreground">Bitte generieren Sie die Spiele im Tab "Gruppen".</p>
                    </div>
                  ) : (
                    <div className="bg-card border border-border rounded-lg overflow-hidden">
                      <table className="w-full border-collapse">
                        <thead>
                          <tr className="bg-primary text-primary-foreground">
                            <th className="p-3 text-left">Runde</th>
                            <th className="p-3 text-left">Spiel</th>
                            {tournament.location_id && (
                              <th className="p-3 text-left">Spielfeld</th>
                            )}
                            <th className="p-3 text-left">Spieler 1</th>
                            <th className="p-3 text-left">Spieler 2</th>
                            <th className="p-3 text-center">Ergebnis</th>
                            <th className="p-3 text-center">Aktion</th>
                          </tr>
                        </thead>
                        <tbody>
                          {regularGroupMatches
                            .sort((a, b) => (a.round - b.round) || (a.match_no - b.match_no))
                            .map((match) => (
                            <tr key={match.id} className="border-b border-border bg-muted">
                              <td className="p-3 text-foreground">Runde {match.round}</td>
                              <td className="p-3 text-foreground">Spiel {match.match_no}</td>
                              {tournament.location_id && (
                                <td className="p-3 text-muted-foreground text-sm">
                                  {match.spielfeld_id ? (spielfeldIdToName[match.spielfeld_id] ?? `#${match.spielfeld_id}`) : '–'}
                                </td>
                              )}
                              <td className="p-3 text-foreground">{getParticipantName(match.player1_id)}</td>
                              <td className="p-3 text-foreground">{getParticipantName(match.player2_id)}</td>
                              <td className="p-3 text-center">
                                {editingMatch === match.id ? (
                                  <div className="flex gap-2 items-center justify-center">
                                    <input
                                      type="number"
                                      value={scoreForm.score1}
                                      onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
                                      className={scoreInputClasses}
                                      min="0"
                                    />
                                    <span className="text-foreground">:</span>
                                    <input
                                      type="number"
                                      value={scoreForm.score2}
                                      onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
                                      className={scoreInputClasses}
                                      min="0"
                                    />
                                  </div>
                                ) : (
                                  <span className="font-bold text-foreground">
                                    {match.score1 !== null && match.score2 !== null 
                                      ? `${match.score1} : ${match.score2}`
                                      : '- : -'
                                    }
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {canEdit && editingMatch === match.id ? (
                                  <div className="flex gap-2 justify-center">
                                    <Button
                                      onClick={() => handleSave(match.id)}
                                      variant="success"
                                      className="py-1 px-3 text-sm"
                                    >
                                      ✓
                                    </Button>
                                    <Button
                                      onClick={handleCancel}
                                      variant="danger"
                                      className="py-1 px-3 text-sm"
                                    >
                                      ✕
                                    </Button>
                                  </div>
                                ) : canEdit ? (
                                  <Button
                                    onClick={() => handleEdit(match)}
                                    variant="info"
                                    className="py-1 px-3 text-sm"
                                  >
                                    Ergebnis
                                  </Button>
                                ) : (
                                  <span className="text-muted-foreground">-</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {/* Decision Matches */}
                  {(tournament.tie_breaking_rules?.includes('decision_match') || decisionGroupMatches.length > 0) && (
                    <div className="mt-8">
                      <div className="flex justify-between items-center mb-3">
                        <h4 className="m-0 text-foreground">Entscheidungsspiele</h4>
                        {canEdit && (
                          <div className="flex gap-2">
                            <Button
                              onClick={handleGenerateDecisionMatches}
                              variant="info"
                              disabled={decisionMatchesLoading}
                              className="text-sm"
                            >
                              Erzeugen
                            </Button>
                            <Button
                              onClick={handleDeleteDecisionMatches}
                              variant="danger"
                              disabled={decisionMatchesLoading || decisionGroupMatches.length === 0}
                              className="text-sm"
                            >
                              Löschen
                            </Button>
                          </div>
                        )}
                      </div>
                      {decisionGroupMatches.length === 0 ? (
                        <div className="p-4 bg-muted rounded-lg border border-border">
                          <p className="m-0 text-sm text-muted-foreground">
                            Noch keine Entscheidungsspiele vorhanden.
                          </p>
                        </div>
                      ) : (
                        <div className="bg-card border border-border rounded-lg overflow-hidden">
                          <table className="w-full border-collapse">
                            <thead>
                              <tr className="bg-warning text-warning-foreground">
                                <th className="p-3 text-left">Runde</th>
                                <th className="p-3 text-left">Spiel</th>
                                {tournament.location_id && (
                                  <th className="p-3 text-left">Spielfeld</th>
                                )}
                                <th className="p-3 text-left">Spieler 1</th>
                                <th className="p-3 text-left">Spieler 2</th>
                                <th className="p-3 text-center">Ergebnis</th>
                                <th className="p-3 text-center">Aktion</th>
                              </tr>
                            </thead>
                            <tbody>
                              {decisionGroupMatches
                                .sort((a, b) => (a.round - b.round) || (a.match_no - b.match_no))
                                .map((match) => (
                                  <tr key={match.id} className="border-b border-border bg-muted">
                                    <td className="p-3 text-foreground">Runde {match.round}</td>
                                    <td className="p-3 text-foreground">Spiel {match.match_no}</td>
                                    {tournament.location_id && (
                                      <td className="p-3 text-muted-foreground text-sm">
                                        {match.spielfeld_id ? (spielfeldIdToName[match.spielfeld_id] ?? `#${match.spielfeld_id}`) : '–'}
                                      </td>
                                    )}
                                    <td className="p-3 text-foreground">{getParticipantName(match.player1_id)}</td>
                                    <td className="p-3 text-foreground">{getParticipantName(match.player2_id)}</td>
                                    <td className="p-3 text-center">
                                      {editingMatch === match.id ? (
                                        <div className="flex gap-2 items-center justify-center">
                                          <input
                                            type="number"
                                            value={scoreForm.score1}
                                            onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
                                            className={scoreInputClasses}
                                            min="0"
                                          />
                                          <span className="text-foreground">:</span>
                                          <input
                                            type="number"
                                            value={scoreForm.score2}
                                            onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
                                            className={scoreInputClasses}
                                            min="0"
                                          />
                                        </div>
                                      ) : (
                                        <span className="font-bold text-foreground">
                                          {match.score1 !== null && match.score2 !== null 
                                            ? `${match.score1} : ${match.score2}`
                                            : '- : -'
                                          }
                                        </span>
                                      )}
                                    </td>
                                    <td className="p-3 text-center">
                                      {canEdit && editingMatch === match.id ? (
                                        <div className="flex gap-2 justify-center">
                                          <Button
                                            onClick={() => handleSave(match.id)}
                                            variant="success"
                                            className="py-1 px-3 text-sm"
                                          >
                                            ✓
                                          </Button>
                                          <Button
                                            onClick={handleCancel}
                                            variant="danger"
                                            className="py-1 px-3 text-sm"
                                          >
                                            ✕
                                          </Button>
                                        </div>
                                      ) : canEdit ? (
                                        <Button
                                          onClick={() => handleEdit(match)}
                                          variant="info"
                                          className="py-1 px-3 text-sm"
                                        >
                                          Ergebnis
                                        </Button>
                                      ) : (
                                        <span className="text-muted-foreground">-</span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </>
      )}

      {/* KO Phase Matches */}
      {view !== 'group' && matchType === 'ko' && (
        <>
          {/* Regenerate Button (always visible if can edit and has KO phase) */}
          {canEdit && tournament.has_ko_phase && !isManualKo && (
            <div className="mb-6 flex justify-end">
              <Button 
                onClick={handleGenerateKOBracket} 
                variant="warning"
                className="text-sm"
              >
                {koMatches.length > 0 ? '🔄 KO-Bracket neu generieren' : '🏆 KO-Bracket generieren'}
              </Button>
            </div>
          )}
          
          {koMatches.length === 0 ? (
            <div className="p-8 text-center bg-card rounded-lg border border-border">
              <p className="text-foreground">Noch keine KO-Spiele vorhanden.</p>
              {tournament.has_group_phase ? (
                <p className="text-sm text-muted-foreground">Bitte generieren Sie das KO-Bracket hier.</p>
              ) : (
                <p className="text-sm text-muted-foreground">Bitte erstellen Sie das KO-Bracket für dieses Turnier.</p>
              )}
              {canGenerateKo && (
                <div className="mt-4">
                  <Button onClick={handleGenerateKOBracket} variant="danger">
                    🏆 KO-Bracket generieren
                  </Button>
                </div>
              )}
              {isManualKo && (
                <div className="mt-6 text-left bg-muted border border-border rounded-lg p-4">
                  <h4 className="mt-0 text-foreground">Manuelle Paarungen – Runde 1</h4>
                  {tournament.mode === 'combined' && (
                    <p className="text-sm text-muted-foreground mt-1">
                      Nur qualifizierte Teilnehmer. Bitte zuerst Gruppenphase abschließen.
                    </p>
                  )}
                  <p className="text-sm text-muted-foreground mt-1">
                    {tournament.mode === 'combined' ? 'Weisen Sie alle qualifizierten Teilnehmer genau einmal zu (Rest Bye).' : 'Weisen Sie alle Turnier-Teilnehmer genau einmal zu. Leere Slots = Freilos.'}
                  </p>
                  {qualifiedLoading && tournament.mode === 'combined' ? (
                    <p className="text-muted-foreground">Qualifizierte Teilnehmer werden geladen...</p>
                  ) : manualPairs.length === 0 ? (
                    <p className="text-muted-foreground">Teilnehmer werden geladen...</p>
                  ) : r1ParticipantIds.length < 2 && tournament.mode === 'combined' ? (
                    <p className="text-warning">Noch keine qualifizierten Teilnehmer. Bitte Gruppenphase abschließen.</p>
                  ) : (
                    <div className="flex flex-col gap-3 mt-4">
                      {manualPairs.map((pair, index) => {
                        const usedIds = new Set<number>();
                        manualPairs.forEach((p, idx) => {
                          if (idx === index) return;
                          if (p.player1_id) usedIds.add(p.player1_id);
                          if (p.player2_id) usedIds.add(p.player2_id);
                        });
                        const availablePlayer1 = r1ParticipantSource.filter(p => (!usedIds.has(p.id) && p.id !== pair.player2_id) || p.id === pair.player1_id);
                        const availablePlayer2 = r1ParticipantSource.filter(p => (!usedIds.has(p.id) && p.id !== pair.player1_id) || p.id === pair.player2_id);
                        return (
                          <div key={`pair-${index}`} className="flex gap-2 items-center">
                            <span className="min-w-[60px] text-muted-foreground">Spiel {index + 1}</span>
                            <select
                              value={pair.player1_id ?? ''}
                              onChange={(e) => updateManualPair(index, 'player1_id', e.target.value)}
                              className="flex-1 py-2 px-2 border border-border rounded-md bg-background text-foreground"
                            >
                              <option value="">-</option>
                              {availablePlayer1.map((p: { id: number; first_name: string; last_name: string }) => (
                                <option key={p.id} value={p.id}>
                                  {p.first_name} {p.last_name}
                                </option>
                              ))}
                            </select>
                            <span className="text-muted-foreground">vs</span>
                            <select
                              value={pair.player2_id ?? ''}
                              onChange={(e) => updateManualPair(index, 'player2_id', e.target.value)}
                              className="flex-1 py-2 px-2 border border-border rounded-md bg-background text-foreground"
                            >
                              <option value="">-</option>
                              {availablePlayer2.map((p: { id: number; first_name: string; last_name: string }) => (
                                <option key={p.id} value={p.id}>
                                  {p.first_name} {p.last_name}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {manualError && (
                    <div className="mt-4 p-3 bg-destructive/20 border border-destructive rounded-lg text-destructive">
                      {manualError}
                    </div>
                  )}
                  <div className="mt-4 flex justify-end">
                    <Button onClick={handleSaveManualPairs} variant="success" disabled={manualSaving || manualPairs.length === 0}>
                      {manualSaving ? 'Speichere...' : 'Runde 1 speichern'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* View Mode Toggle */}
              <div className="mb-8 flex justify-between items-center">
                <label className="font-bold text-foreground">
                  Ansicht:
                </label>
                <div className="flex gap-2">
                  <Button
                    onClick={() => setKoViewMode('bracket')}
                    variant={koViewMode === 'bracket' ? 'danger' : 'secondary'}
                    className={cn(koViewMode === 'bracket' && 'font-bold')}
                  >
                    Turnierbaum
                  </Button>
                  <Button
                    onClick={() => setKoViewMode('table')}
                    variant={koViewMode === 'table' ? 'danger' : 'secondary'}
                    className={cn(koViewMode === 'table' && 'font-bold')}
                  >
                    Tabelle
                  </Button>
                </div>
              </div>

              {/* Manuelle Paarungen Runde 1, 2, ? und Bronze */}
              {isManualKo && canEdit && (() => {
                const rounds = Array.from(new Set(koMatches.map(m => m.round))).filter(r => r >= 1 || r === 99).sort((a, b) => (a === 99 ? 99 : a) - (b === 99 ? 99 : b));
                const maxMainRound = Math.max(...koMatches.filter(m => m.round !== 99 && m.round >= 1).map(m => m.round), 1);
                const semiRound = maxMainRound >= 2 ? maxMainRound - 1 : 2;
                return (
                  <div className="mb-8 flex flex-col gap-6">
                    {rounds.map(roundNum => {
                      const pairs = roundPairingsEdits[roundNum] ?? [];
                      const winnersOrLosers = roundNum === 1 ? [] : (roundNum === 99 ? getLosersOfRound(semiRound) : getWinnersOfRound(roundNum - 1));
                      const allowedIds = roundNum === 1
                        ? r1ParticipantIds
                        : (winnersOrLosers.length > 0 ? winnersOrLosers : (roundNum === 99 ? getParticipantsInRound(semiRound) : getParticipantsInRound(roundNum - 1)));
                      const usedInRound = new Set<number>();
                      pairs.forEach(p => {
                        if (p.player1_id != null) usedInRound.add(p.player1_id);
                        if (p.player2_id != null) usedInRound.add(p.player2_id);
                      });
                      const roundLabel = roundNum === 99 ? 'Bronze (Platz 3)' : `Runde ${roundNum}`;
                      return (
                        <div key={roundNum} className="p-4 bg-muted border border-border rounded-lg">
                          <h4 className="mt-0 mb-3 text-foreground">{roundLabel}</h4>
                          <p className="text-sm text-muted-foreground mb-4">
                            {roundNum === 1 ? (tournament.mode === 'combined' ? 'Qualifizierte Teilnehmer (Auslosung eintragen)' : 'Teilnehmer (Auslosung eintragen)') : roundNum === 99 ? 'Halbfinal-Verlierer' : `Sieger aus Runde ${roundNum - 1}`}
                          </p>
                          <div className="flex flex-col gap-2">
                            {pairs.map((pair) => {
                              const usedElse = new Set<number>();
                              pairs.forEach(p => {
                                if (p.match_no === pair.match_no) return;
                                if (p.player1_id != null) usedElse.add(p.player1_id);
                                if (p.player2_id != null) usedElse.add(p.player2_id);
                              });
                              const opt1 = allowedIds.filter(id => id !== pair.player2_id && (!usedElse.has(id) || id === pair.player1_id));
                              const opt2 = allowedIds.filter(id => id !== pair.player1_id && (!usedElse.has(id) || id === pair.player2_id));
                              return (
                                <div key={pair.match_no} className="flex gap-2 items-center">
                                  <span className="min-w-[80px] text-muted-foreground">Spiel {pair.match_no}</span>
                                  <select
                                    value={pair.player1_id ?? ''}
                                    onChange={(e) => updateRoundPairing(roundNum, pair.match_no, 'player1_id', e.target.value ? parseInt(e.target.value) : null)}
                                    className="flex-1 py-2 px-2 border border-border rounded-md bg-background text-foreground"
                                  >
                                    <option value="">-</option>
                                    {opt1.map(id => (
                                      <option key={id} value={id}>{getParticipantNameById(id)}</option>
                                    ))}
                                  </select>
                                  <span className="text-muted-foreground">vs</span>
                                  <select
                                    value={pair.player2_id ?? ''}
                                    onChange={(e) => updateRoundPairing(roundNum, pair.match_no, 'player2_id', e.target.value ? parseInt(e.target.value) : null)}
                                    className="flex-1 py-2 px-2 border border-border rounded-md bg-background text-foreground"
                                  >
                                    <option value="">-</option>
                                    {opt2.map(id => (
                                      <option key={id} value={id}>{getParticipantNameById(id)}</option>
                                    ))}
                                  </select>
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-4">
                            <Button onClick={() => handleSaveRoundPairings(roundNum)} variant="success" disabled={savingRound !== null}>
                              {savingRound === roundNum ? 'Speichere...' : `${roundNum === 99 ? 'Bronze' : `Runde ${roundNum}`} speichern`}
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

              {/* Bracket View */}
              {koViewMode === 'bracket' && (
                <div className="relative">
                  {/* Edit Dialog Overlay */}
                  {editingMatch && (
                    <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-[1000]">
                      <div className="bg-card p-8 rounded-lg min-w-[400px] shadow-lg border border-border">
                        <h3 className="mt-0 mb-6 text-foreground">Ergebnis eintragen</h3>
                        {(() => {
                          const match = koMatches.find(m => m.id === editingMatch);
                          if (!match) return null;
                          return (
                            <>
                              <div className="mb-4">
                                <div className="mb-2 font-bold text-foreground">{getParticipantNameById(match.player1_id)}</div>
                                <div className="mb-2 font-bold text-foreground">{getParticipantNameById(match.player2_id)}</div>
                              </div>
                              <div className="flex gap-4 items-center mb-6">
                                <input
                                  type="number"
                                  value={scoreForm.score1}
                                  onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
                                  className="w-20 py-2 text-center border-2 border-border rounded-md text-xl bg-background text-foreground"
                                  min="0"
                                  autoFocus
                                />
                                <span className="text-2xl font-bold text-foreground">:</span>
                                <input
                                  type="number"
                                  value={scoreForm.score2}
                                  onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
                                  className="w-20 py-2 text-center border-2 border-border rounded-md text-xl bg-background text-foreground"
                                  min="0"
                                />
                              </div>
                              {canEdit && (
                                <div className="flex gap-4 justify-end">
                                  <Button
                                    onClick={handleCancel}
                                    variant="secondary"
                                  >
                                    Abbrechen
                                  </Button>
                                  <Button
                                    onClick={() => handleSave(match.id)}
                                    variant="success"
                                  >
                                    Speichern
                                  </Button>
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  <KOBracket
                    matches={koMatches}
                    participants={participants}
                    onMatchEdit={handleMatchEditClick}
                    editingMatchId={editingMatch}
                    drawMode={tournament.ko_distribution}
                    tournamentId={tournamentId}
                    koDistribution={tournament.ko_distribution}
                    koDrawMethod={tournament.ko_draw_method}
                    onRefresh={refreshKoMatches}
                  />
                </div>
              )}

              {/* Table View */}
              {koViewMode === 'table' && (
                <div className="bg-card border border-border rounded-lg overflow-hidden">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-destructive text-foreground">
                        <th className="p-3 text-left">Runde</th>
                        <th className="p-3 text-left">Spiel</th>
                        {tournament.location_id && (
                          <th className="p-3 text-left">Spielfeld</th>
                        )}
                        <th className="p-3 text-left">Spieler 1</th>
                        <th className="p-3 text-left">Spieler 2</th>
                        <th className="p-3 text-center">Ergebnis</th>
                        <th className="p-3 text-center">Aktion</th>
                      </tr>
                    </thead>
                    <tbody>
                      {koMatches
                        .sort((a, b) => (a.round - b.round) || (a.match_no - b.match_no))
                        .map((match) => (
                        <tr key={match.id} className="border-b border-border bg-muted">
                          <td className="p-3 text-foreground">Runde {match.round === 99 ? 'Bronze' : match.round}</td>
                          <td className="p-3 text-foreground">Spiel {match.match_no}</td>
                          {tournament.location_id && (
                            <td className="p-3 text-sm">
                              {canEdit && spielfelderList.length > 0 ? (
                                <select
                                  value={match.spielfeld_id ?? ''}
                                  onChange={(e) => handleKoMatchSpielfeldChange(match.id, e.target.value === '' ? null : Number(e.target.value))}
                                  className="py-1.5 px-2 text-sm border border-border rounded-md bg-muted text-foreground min-w-[120px]"
                                >
                                  <option value="">—</option>
                                  {spielfelderList.map((sf) => (
                                    <option key={sf.id} value={sf.id}>{sf.name}</option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-muted-foreground">
                                  {match.spielfeld_id ? (spielfeldIdToName[match.spielfeld_id] ?? `#${match.spielfeld_id}`) : '–'}
                                </span>
                              )}
                            </td>
                          )}
                          <td className="p-3 text-foreground">{getKoParticipantLabel(match, 1)}</td>
                          <td className="p-3 text-foreground">{getKoParticipantLabel(match, 2)}</td>
                          <td className="p-3 text-center">
                            {editingMatch === match.id ? (
                              <div className="flex gap-2 items-center justify-center">
                                <input
                                  type="number"
                                  value={scoreForm.score1}
                                  onChange={(e) => setScoreForm({ ...scoreForm, score1: e.target.value })}
                                  className={scoreInputClasses}
                                  min="0"
                                />
                                <span className="text-foreground">:</span>
                                <input
                                  type="number"
                                  value={scoreForm.score2}
                                  onChange={(e) => setScoreForm({ ...scoreForm, score2: e.target.value })}
                                  className={scoreInputClasses}
                                  min="0"
                                />
                              </div>
                            ) : (
                              <span className="font-bold text-foreground">
                                {match.score1 !== null && match.score2 !== null 
                                  ? `${match.score1} : ${match.score2}`
                                  : '- : -'
                                }
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            {canEdit && editingMatch === match.id ? (
                              <div className="flex gap-2 justify-center">
                                <Button
                                  onClick={() => handleSave(match.id)}
                                  variant="success"
                                  className="py-1 px-3 text-sm"
                                >
                                  ✓
                                </Button>
                                <Button
                                  onClick={handleCancel}
                                  variant="danger"
                                  className="py-1 px-3 text-sm"
                                >
                                  ✕
                                </Button>
                              </div>
                            ) : canEdit && (canEnterKoResult(match) || (match.score1 !== null && match.score2 !== null)) ? (
                              <div className="flex gap-2 justify-center">
                                {canEnterKoResult(match) && (
                                  <Button
                                    onClick={() => handleEdit(match)}
                                    variant="info"
                                    className="py-1 px-3 text-sm"
                                  >
                                    Ergebnis
                                  </Button>
                                )}
                              </div>
                            ) : canEdit && !canEnterKoResult(match) ? (
                              <span className="text-xs text-muted-foreground">Runde noch nicht ausgelost</span>
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
