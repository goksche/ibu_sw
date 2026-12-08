// Tournament Participants Content (for Tab) — Kickoff K4 restyle when layout=kickoff
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { participantService } from '../../services/participantService';
import { tournamentService } from '../../services/tournamentService';
import { groupService } from '../../services/groupService';
import { Participant, Tournament } from '../../types';
import { getSeedingVisibility, isSeedingUiApplicable } from '../../domain/tournamentSeeding';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';
import { cn } from '@/lib/utils';
import { Button } from '../ui/Button';
import { Card, CardContent } from '../ui/Card';
import { Input } from '../ui/Input';
import { Label } from '../ui/label';

interface TournamentParticipantsContentProps {
  tournamentId: number;
  tournament: Tournament;
  tournamentRevision?: string;
}

function PlusIcon({ size = 20, stroke = 3.2 }: { size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth={stroke} strokeLinecap="square" />
    </svg>
  );
}

function XIcon({ size = 20, stroke = 2.6 }: { size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth={stroke} strokeLinecap="square" />
    </svg>
  );
}

function SearchIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="#9AA3B8" strokeWidth="2" />
      <path d="M16 16l4 4" stroke="#9AA3B8" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}

function CheckIcon({ size = 18, stroke = 4 }: { size?: number; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5l5 5L19 7" stroke="currentColor" strokeWidth={stroke} strokeLinecap="square" />
    </svg>
  );
}

export default function TournamentParticipantsContent({
  tournamentId,
  tournament,
  tournamentRevision,
}: TournamentParticipantsContentProps) {
  const { t } = useTranslation();
  const { canEdit } = useAuth();
  const isKickoff = useIsKickoffLayout();
  const tournamentPropRef = useRef(tournament);
  tournamentPropRef.current = tournament;
  const [resolvedTournament, setResolvedTournament] = useState<Tournament | null>(null);
  const [allParticipants, setAllParticipants] = useState<Participant[]>([]);
  const [tournamentParticipants, setTournamentParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [selectedParticipantIds, setSelectedParticipantIds] = useState<number[]>([]);
  const [adding, setAdding] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantSortBy, setParticipantSortBy] = useState<'first_name' | 'last_name'>('last_name');
  const [seededParticipantIds, setSeededParticipantIds] = useState<number[]>([]);
  const [savingSeeds, setSavingSeeds] = useState(false);
  const [groupsExist, setGroupsExist] = useState(false);
  const [manualFormData, setManualFormData] = useState({
    first_name: '',
    last_name: '',
    club: '',
    scolia_id: '',
    email: '',
    nickname: '',
  });
  const drawerTitleId = 'kickoff-add-participants-title';

  const loadData = useCallback(async () => {
    try {
      let fresh: Tournament;
      try {
        fresh = await tournamentService.getById(tournamentId);
      } catch (e) {
        console.error('TournamentParticipantsContent: getById failed, fallback to parent state', e);
        fresh = tournamentPropRef.current;
      }
      setResolvedTournament(fresh);

      const [allParticipantsData, tournamentParticipantsData, groupsList] = await Promise.all([
        participantService.getAll(),
        participantService.getTournamentParticipants(tournamentId),
        groupService.getGroups(tournamentId).catch(() => []),
      ]);
      setAllParticipants(allParticipantsData);
      setTournamentParticipants(tournamentParticipantsData);
      setGroupsExist(Array.isArray(groupsList) && groupsList.length > 0);

      if (isSeedingUiApplicable(fresh)) {
        try {
          const seededState = await tournamentService.getSeededParticipants(tournamentId);
          setSeededParticipantIds(seededState.seeded_participant_ids || []);
        } catch (err) {
          console.error('Failed to load seeded participants:', err);
          setSeededParticipantIds([]);
        }
      } else {
        setSeededParticipantIds([]);
      }
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, [tournamentId]);

  useEffect(() => {
    setLoading(true);
    loadData();
  }, [loadData, tournamentRevision]);

  useEffect(() => {
    if (!isKickoff || !showAddForm) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddForm(false);
        setSelectedParticipantIds([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isKickoff, showAddForm]);

  const handleToggleParticipant = (participantId: number) => {
    setSelectedParticipantIds((prev) =>
      prev.includes(participantId) ? prev.filter((id) => id !== participantId) : [...prev, participantId]
    );
  };

  const handleAddParticipants = async () => {
    if (selectedParticipantIds.length === 0) {
      alert(t('tournament.participants.selectAtLeastOne'));
      return;
    }
    setAdding(true);
    try {
      const result = await participantService.addTournamentParticipants(tournamentId, selectedParticipantIds);
      alert(t('tournament.participants.addedResult', { added: result.added, skipped: result.skipped }));
      setShowAddForm(false);
      setSelectedParticipantIds([]);
      loadData();
    } catch (err: any) {
      console.error('Failed to add participants:', err);
      alert(err.response?.data?.detail || t('tournament.participants.addError'));
    } finally {
      setAdding(false);
    }
  };

  const availableParticipants = allParticipants.filter(
    (p) => !tournamentParticipants.some((tp) => tp.id === p.id)
  );
  const searchLower = participantSearch.trim().toLowerCase();
  const filteredAvailable = searchLower
    ? availableParticipants.filter(
        (p) =>
          (p.first_name || '').toLowerCase().includes(searchLower) ||
          (p.last_name || '').toLowerCase().includes(searchLower) ||
          (p.club || '').toLowerCase().includes(searchLower) ||
          (p.nickname || '').toLowerCase().includes(searchLower)
      )
    : availableParticipants;
  const sortedAvailableParticipants = [...filteredAvailable].sort((a, b) => {
    if (participantSortBy === 'last_name') {
      const lastCompare = (a.last_name || '').localeCompare(b.last_name || '', 'de', { sensitivity: 'base' });
      if (lastCompare !== 0) return lastCompare;
      return (a.first_name || '').localeCompare(b.first_name || '', 'de', { sensitivity: 'base' });
    }
    const firstCompare = (a.first_name || '').localeCompare(b.first_name || '', 'de', { sensitivity: 'base' });
    if (firstCompare !== 0) return firstCompare;
    return (a.last_name || '').localeCompare(b.last_name || '', 'de', { sensitivity: 'base' });
  });

  const handleSelectAllAvailable = () => {
    setSelectedParticipantIds(sortedAvailableParticipants.map((participant) => participant.id));
  };

  const handleClearSelected = () => {
    setSelectedParticipantIds([]);
  };

  const handleRemoveParticipant = async (participantId: number) => {
    if (!confirm(t('tournament.participants.removeConfirm'))) return;
    try {
      await participantService.removeTournamentParticipant(tournamentId, participantId);
      loadData();
    } catch (err: any) {
      console.error('Failed to remove participant:', err);
      alert(t('tournament.participants.removeError'));
    }
  };

  const handleToggleSeed = (participantId: number) => {
    if (!canEdit || groupsExist) return;
    setSeededParticipantIds((prev) =>
      prev.includes(participantId) ? prev.filter((x) => x !== participantId) : [...prev, participantId]
    );
  };

  const handleSaveSeeds = async () => {
    if (!canEdit || groupsExist) return;
    const tid = (resolvedTournament ?? tournament).id;
    setSavingSeeds(true);
    try {
      await tournamentService.setSeededParticipants(tid, seededParticipantIds);
      alert(t('tournament.participants.seedingSaveSuccess'));
      await loadData();
    } catch (err: unknown) {
      const errObj = err as { response?: { data?: { detail?: string } } };
      alert(errObj.response?.data?.detail || t('tournament.participants.seedingSaveError'));
    } finally {
      setSavingSeeds(false);
    }
  };

  const handleManualFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setManualFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddManualParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFormData.first_name.trim()) {
      alert('Bitte geben Sie mindestens den Vornamen ein.');
      return;
    }
    setAdding(true);
    try {
      await participantService.addManualTournamentParticipant(tournamentId, {
        first_name: manualFormData.first_name.trim(),
        last_name: manualFormData.last_name.trim(),
        club: manualFormData.club.trim() || undefined,
        scolia_id: manualFormData.scolia_id.trim() || undefined,
        email: manualFormData.email.trim() || undefined,
        nickname: manualFormData.nickname.trim() || undefined,
      });
      setShowManualForm(false);
      setManualFormData({
        first_name: '',
        last_name: '',
        club: '',
        scolia_id: '',
        email: '',
        nickname: '',
      });
      loadData();
      alert('Teilnehmer erfolgreich hinzugefügt!');
    } catch (err: any) {
      console.error('Failed to add manual participant:', err);
      alert(err.response?.data?.detail || t('tournament.participants.addError'));
    } finally {
      setAdding(false);
    }
  };

  const displayName = (p: Participant, sortBy: 'first_name' | 'last_name') => {
    if (sortBy === 'last_name') {
      const last = (p.last_name || '').trim();
      const first = (p.first_name || '').trim();
      if (last && first) return `${last}, ${first}`;
      return `${first} ${last}`.trim();
    }
    return `${p.first_name || ''} ${p.last_name || ''}`.trim();
  };

  const seedColumns = useMemo(() => {
    const mid = Math.ceil(tournamentParticipants.length / 2);
    return [tournamentParticipants.slice(0, mid), tournamentParticipants.slice(mid)];
  }, [tournamentParticipants]);

  if (loading) return <div className="text-foreground">{t('common.loading')}</div>;

  const tForUi = resolvedTournament ?? tournament;
  const seedingVisibility = getSeedingVisibility(tForUi);
  const seedingApplies = isSeedingUiApplicable(tForUi);
  const labelDistribution = (gd: string) => {
    const n = String(gd ?? '').trim().toLowerCase();
    if (n === 'random') return t('common.groupDistribution.randomLabel');
    if (n === 'seeded') return t('common.groupDistribution.seededLabel');
    if (n === 'manual') return t('common.groupDistribution.manualLabel');
    return gd || '—';
  };

  if (isKickoff) {
    return (
      <div className="kickoff-tab-participants">
        <section className="kickoff-tab-card kickoff-tab-card--lime kickoff-tab-participants-card">
          <div className="kickoff-tab-participants-card-head">
            <div>
              <p className="kickoff-tab-eyebrow">{t('tournament.participants.title')}</p>
              <h2 className="kickoff-tab-h2-sm">
                {t('tournament.participants.count', { count: tournamentParticipants.length })}
              </h2>
            </div>
            {canEdit && (
              <div className="kickoff-tab-actions">
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-primary"
                  onClick={() => {
                    setShowManualForm(false);
                    setShowAddForm(true);
                  }}
                >
                  <PlusIcon />
                  Teilnehmer hinzufügen
                </button>
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-secondary"
                  onClick={() => {
                    setShowAddForm(false);
                    setShowManualForm(true);
                  }}
                >
                  Manuell eintragen
                </button>
              </div>
            )}
          </div>

          {tournamentParticipants.length === 0 ? (
            <p className="kickoff-tab-drawer-empty">{t('tournament.participants.noParticipants')}</p>
          ) : (
            <ul className="kickoff-tab-participant-grid">
              {tournamentParticipants.map((participant, index) => {
                const name = `${participant.first_name || ''} ${participant.last_name || ''}`.trim();
                return (
                  <li key={participant.id} className="kickoff-tab-participant-tile">
                    <div className="kickoff-tab-plaque kickoff-tab-plaque--participant">{index + 1}</div>
                    <div className="kickoff-tab-participant-meta">
                      <span className="kickoff-tab-participant-name">{name}</span>
                      {participant.club ? (
                        <span className="kickoff-tab-participant-club">{participant.club}</span>
                      ) : null}
                    </div>
                    {canEdit && (
                      <button
                        type="button"
                        className="kickoff-tab-icon-btn kickoff-tab-icon-btn--danger"
                        aria-label={`${name} entfernen`}
                        onClick={() => handleRemoveParticipant(participant.id)}
                      >
                        <XIcon />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {seedingVisibility.kind === 'blocked' && seedingVisibility.reason === 'need_two_groups' && (
          <p className="kickoff-tab-drawer-empty">
            {t('tournament.participants.seedingBlockedNeedTwoGroups', {
              count: seedingVisibility.groupsCount,
            })}
          </p>
        )}
        {seedingVisibility.kind === 'hidden' && seedingVisibility.reason === 'not_seeded_distribution' && (
          <p className="kickoff-tab-drawer-empty">
            {t('tournament.participants.seedingHiddenReasonDistribution', {
              distribution: labelDistribution(seedingVisibility.distribution),
            })}
          </p>
        )}

        {seedingApplies && (
          <section className="kickoff-tab-card kickoff-tab-card--cyan kickoff-tab-participants-card">
            <div className="kickoff-tab-participants-card-head">
              <div>
                <h2 className="kickoff-tab-h2-sm">{t('tournament.participants.seedingTitle')}</h2>
                <p className="kickoff-tab-participants-hint">
                  {seededParticipantIds.length} Spieler gesetzt. Gesetzte Spieler werden auf verschiedene Gruppen
                  verteilt.
                  {groupsExist ? ` ${t('tournament.participants.seedingGroupsLocked')}` : ''}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-cyan"
                  onClick={handleSaveSeeds}
                  disabled={savingSeeds || groupsExist}
                >
                  {savingSeeds ? t('tournament.participants.seedingSaving') : t('tournament.participants.seedingSave')}
                </button>
              )}
            </div>

            {tournamentParticipants.length === 0 ? (
              <p className="kickoff-tab-drawer-empty">{t('tournament.participants.seedingNoParticipants')}</p>
            ) : (
              <div className="kickoff-tab-seed-grid">
                {seedColumns.map((col, colIdx) =>
                  col.length === 0 && colIdx > 0 ? null : (
                    <div key={`seed-col-${colIdx}`}>
                      <div className="kickoff-tab-seed-col-head">
                        <span>Nr.</span>
                        <span>Name</span>
                        <span>{t('tournament.participants.seedingColumn')}</span>
                      </div>
                      {col.map((participant, rowIdx) => {
                        const absoluteIndex = colIdx === 0 ? rowIdx : seedColumns[0].length + rowIdx;
                        const checked = seededParticipantIds.includes(participant.id);
                        const name = `${participant.first_name || ''} ${participant.last_name || ''}`.trim();
                        return (
                          <div key={participant.id} className="kickoff-tab-seed-row">
                            <span className="kickoff-tab-seed-nr">{absoluteIndex + 1}</span>
                            <span className="kickoff-tab-seed-name">{name}</span>
                            <button
                              type="button"
                              className="kickoff-tab-seed-check"
                              role="checkbox"
                              aria-checked={checked}
                              aria-label={`${name} gesetzt`}
                              disabled={!canEdit || groupsExist}
                              onClick={() => handleToggleSeed(participant.id)}
                            >
                              {checked ? <CheckIcon /> : null}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
            )}
          </section>
        )}

        {showManualForm && (
          <section className="kickoff-tab-card kickoff-tab-card--amber kickoff-tab-participants-card">
            <h2 className="kickoff-tab-h2-sm">Teilnehmer manuell eintragen</h2>
            <form onSubmit={handleAddManualParticipant} className="kickoff-tab-new-group-form" style={{ borderLeft: 0 }}>
              <div>
                <p className="kickoff-tab-label">{t('participants.firstName')}</p>
                <input
                  className="kickoff-tab-input"
                  name="first_name"
                  value={manualFormData.first_name}
                  onChange={handleManualFormChange}
                  required
                />
              </div>
              <div>
                <p className="kickoff-tab-label">{t('participants.lastName')}</p>
                <input
                  className="kickoff-tab-input"
                  name="last_name"
                  value={manualFormData.last_name}
                  onChange={handleManualFormChange}
                />
              </div>
              <div>
                <p className="kickoff-tab-label">{t('participants.club')}</p>
                <input
                  className="kickoff-tab-input"
                  name="club"
                  value={manualFormData.club}
                  onChange={handleManualFormChange}
                />
              </div>
              <button type="submit" className="kickoff-tab-btn kickoff-tab-btn-primary-sm" disabled={adding}>
                {adding ? t('tournament.participants.adding') : 'Speichern'}
              </button>
              <button
                type="button"
                className="kickoff-tab-btn kickoff-tab-btn-outline"
                onClick={() => setShowManualForm(false)}
                disabled={adding}
              >
                {t('common.cancel')}
              </button>
            </form>
          </section>
        )}

        {showAddForm && (
          <>
            <div
              className="kickoff-tab-drawer-scrim"
              onClick={() => {
                setShowAddForm(false);
                setSelectedParticipantIds([]);
              }}
            />
            <aside
              className="kickoff-tab-drawer"
              role="dialog"
              aria-modal="true"
              aria-labelledby={drawerTitleId}
            >
              <h2 id={drawerTitleId} className="kickoff-tab-drawer-title">
                {t('tournament.participants.addTitle')}
              </h2>
              <div className="kickoff-tab-search">
                <SearchIcon />
                <input
                  type="text"
                  placeholder={t('tournament.participants.searchPlaceholder')}
                  value={participantSearch}
                  onChange={(e) => setParticipantSearch(e.target.value)}
                />
              </div>
              <div className="kickoff-tab-drawer-tools">
                <span className="kickoff-tab-label">{t('tournament.participants.sortBy')}</span>
                <select
                  value={participantSortBy}
                  onChange={(e) => setParticipantSortBy(e.target.value as 'first_name' | 'last_name')}
                >
                  <option value="last_name">{t('tournament.participants.sortLastName')}</option>
                  <option value="first_name">{t('tournament.participants.sortFirstName')}</option>
                </select>
                <button type="button" className="kickoff-tab-drawer-tool-btn" onClick={handleSelectAllAvailable}>
                  {t('tournament.participants.selectAll')}
                </button>
                <button type="button" className="kickoff-tab-drawer-tool-btn" onClick={handleClearSelected}>
                  Auswahl aufheben
                </button>
              </div>
              <div className="kickoff-tab-drawer-list">
                {sortedAvailableParticipants.length === 0 ? (
                  <p className="kickoff-tab-drawer-empty">Keine weiteren Teilnehmer gefunden.</p>
                ) : (
                  sortedAvailableParticipants.map((participant) => {
                    const selected = selectedParticipantIds.includes(participant.id);
                    return (
                      <button
                        key={participant.id}
                        type="button"
                        className="kickoff-tab-drawer-row"
                        aria-pressed={selected}
                        onClick={() => handleToggleParticipant(participant.id)}
                      >
                        <span className="kickoff-tab-drawer-check">
                          {selected ? <CheckIcon size={16} stroke={3} /> : null}
                        </span>
                        <span className="kickoff-tab-participant-meta">
                          <span className="kickoff-tab-participant-name">
                            {displayName(participant, participantSortBy)}
                          </span>
                          {participant.club ? (
                            <span className="kickoff-tab-participant-club">{participant.club}</span>
                          ) : null}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
              <div className="kickoff-tab-drawer-foot">
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-outline"
                  onClick={() => {
                    setShowAddForm(false);
                    setSelectedParticipantIds([]);
                  }}
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-primary-sm"
                  disabled={adding || selectedParticipantIds.length === 0}
                  onClick={handleAddParticipants}
                >
                  {adding
                    ? t('tournament.participants.adding')
                    : `Ausgewählte hinzufügen (${selectedParticipantIds.length})`}
                </button>
              </div>
            </aside>
          </>
        )}
      </div>
    );
  }

  // Non-Kickoff fallback (existing structure)
  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-foreground">
          {t('tournament.participants.count', { count: tournamentParticipants.length })}
        </h2>
        {canEdit && !showAddForm && !showManualForm && (
          <div className="flex gap-2">
            <Button variant="success" onClick={() => setShowAddForm(true)}>
              + Aus Liste hinzufügen
            </Button>
            <Button variant="info" onClick={() => setShowManualForm(true)}>
              + Manuell eintragen
            </Button>
          </div>
        )}
      </div>

      {seedingVisibility.kind === 'blocked' && seedingVisibility.reason === 'need_two_groups' && (
        <Card className="mb-6 border-amber-500/50 bg-amber-950/20 dark:bg-amber-950/30">
          <CardContent className="pt-6 text-sm text-foreground">
            {t('tournament.participants.seedingBlockedNeedTwoGroups', {
              count: seedingVisibility.groupsCount,
            })}
          </CardContent>
        </Card>
      )}
      {seedingVisibility.kind === 'hidden' && seedingVisibility.reason === 'not_seeded_distribution' && (
        <Card className="mb-6 border-border bg-muted/50">
          <CardContent className="pt-6 text-sm text-foreground">
            {t('tournament.participants.seedingHiddenReasonDistribution', {
              distribution: labelDistribution(seedingVisibility.distribution),
            })}
          </CardContent>
        </Card>
      )}

      {showAddForm && (
        <Card className="mb-8">
          <CardContent className="pt-6">
            <h3 className="text-foreground mt-0 font-semibold">{t('tournament.participants.addTitle')}</h3>
            {availableParticipants.length === 0 ? (
              <p className="text-muted-foreground">{t('tournament.participants.allRegistered')}</p>
            ) : (
              <>
                <p className="mb-4 text-muted-foreground">
                  {t('tournament.participants.selectPrompt', { count: selectedParticipantIds.length })}
                </p>
                <div className="mb-4">
                  <Input
                    type="text"
                    placeholder={t('tournament.participants.searchPlaceholder')}
                    value={participantSearch}
                    onChange={(e) => setParticipantSearch(e.target.value)}
                    className="mb-2"
                  />
                  <div className="flex gap-2 items-center flex-wrap">
                    <span className="text-sm text-muted-foreground">{t('tournament.participants.sortBy')}</span>
                    <Button
                      variant={participantSortBy === 'last_name' ? 'primary' : 'secondary'}
                      onClick={() => setParticipantSortBy('last_name')}
                      className="py-1.5 px-2.5 text-sm"
                    >
                      {t('tournament.participants.sortLastName')}
                    </Button>
                    <Button
                      variant={participantSortBy === 'first_name' ? 'primary' : 'secondary'}
                      onClick={() => setParticipantSortBy('first_name')}
                      className="py-1.5 px-2.5 text-sm"
                    >
                      {t('tournament.participants.sortFirstName')}
                    </Button>
                  </div>
                </div>
                <div className="flex gap-3 mb-3">
                  <Button
                    variant="info"
                    onClick={handleSelectAllAvailable}
                    disabled={availableParticipants.length === 0}
                    className="py-1.5 px-3 text-sm"
                  >
                    {t('tournament.participants.selectAll')}
                  </Button>
                  <Button
                    variant="danger"
                    onClick={handleClearSelected}
                    disabled={selectedParticipantIds.length === 0}
                    className="py-1.5 px-3 text-sm"
                  >
                    {t('tournament.participants.clearAll')}
                  </Button>
                </div>
                <div className="max-h-[300px] overflow-y-auto bg-muted border border-border p-4">
                  {sortedAvailableParticipants.map((participant) => (
                    <label
                      key={participant.id}
                      className={cn(
                        'flex items-center p-3 cursor-pointer border-b border-border last:border-b-0 text-foreground',
                        'hover:bg-accent/50'
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={selectedParticipantIds.includes(participant.id)}
                        onChange={() => handleToggleParticipant(participant.id)}
                        className="mr-3 cursor-pointer w-4 h-4"
                      />
                      <span>
                        <strong>
                          {participant.first_name} {participant.last_name}
                        </strong>
                        {participant.club && (
                          <span className="text-muted-foreground ml-2">({participant.club})</span>
                        )}
                      </span>
                    </label>
                  ))}
                </div>
                <div className="flex gap-4 mt-4">
                  <Button
                    variant="primary"
                    onClick={handleAddParticipants}
                    disabled={adding || selectedParticipantIds.length === 0}
                  >
                    {adding ? t('tournament.participants.adding') : t('tournament.participants.addSelected')}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setShowAddForm(false);
                      setSelectedParticipantIds([]);
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {showManualForm && (
        <Card className="mb-8 border-warning">
          <CardContent className="pt-6">
            <h3 className="text-foreground mt-0 font-semibold">Teilnehmer manuell eintragen</h3>
            <form onSubmit={handleAddManualParticipant}>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="block mb-2 font-bold text-foreground">{t('participants.firstName')}</Label>
                  <Input
                    type="text"
                    name="first_name"
                    value={manualFormData.first_name}
                    onChange={handleManualFormChange}
                    required
                    className="w-full"
                  />
                </div>
                <div>
                  <Label className="block mb-2 font-bold text-foreground">{t('participants.lastName')}</Label>
                  <Input
                    type="text"
                    name="last_name"
                    value={manualFormData.last_name}
                    onChange={handleManualFormChange}
                    className="w-full"
                  />
                </div>
              </div>
              <div className="flex gap-4 mt-4">
                <Button type="submit" variant="info" disabled={adding}>
                  {adding ? t('tournament.participants.adding') : t('tournament.participants.addTitle')}
                </Button>
                <Button type="button" variant="secondary" onClick={() => setShowManualForm(false)} disabled={adding}>
                  {t('common.cancel')}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {seedingApplies && (
        <Card className="mb-8 border border-border bg-card">
          <CardContent className="pt-6">
            <h3 className="m-0 text-lg font-semibold text-foreground">{t('tournament.participants.seedingTitle')}</h3>
            <p className="mt-2 mb-0 text-sm text-muted-foreground">{t('tournament.participants.seedingHint')}</p>
            {tournamentParticipants.length > 0 && canEdit && (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {groupsExist && (
                  <p className="m-0 text-sm text-amber-600 dark:text-amber-500">
                    {t('tournament.participants.seedingGroupsLocked')}
                  </p>
                )}
                <Button
                  type="button"
                  onClick={handleSaveSeeds}
                  disabled={savingSeeds || groupsExist}
                  className={cn((savingSeeds || groupsExist) && 'opacity-60 cursor-not-allowed')}
                >
                  {savingSeeds ? t('tournament.participants.seedingSaving') : t('tournament.participants.seedingSave')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tournamentParticipants.length === 0 ? (
        <p className="text-muted-foreground">{t('tournament.participants.noParticipants')}</p>
      ) : (
        <div className="bg-card border border-border overflow-hidden">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b-2 border-border bg-muted">
                {seedingApplies && (
                  <th className="p-3 text-left text-foreground font-semibold w-[100px]">
                    {t('tournament.participants.seedingColumn')}
                  </th>
                )}
                <th className="p-3 text-left text-foreground font-semibold">{t('common.name')}</th>
                <th className="p-3 text-left text-foreground font-semibold">{t('participants.club')}</th>
                <th className="p-3 text-left text-foreground font-semibold">{t('participants.scoliaId')}</th>
                <th className="p-3 text-right text-foreground font-semibold">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {tournamentParticipants.map((participant) => (
                <tr key={participant.id} className="border-b border-border bg-card">
                  {seedingApplies && (
                    <td className="p-3 align-middle">
                      <input
                        type="checkbox"
                        checked={seededParticipantIds.includes(participant.id)}
                        disabled={!canEdit || groupsExist}
                        onChange={() => handleToggleSeed(participant.id)}
                        className="h-4 w-4 cursor-pointer disabled:cursor-not-allowed"
                      />
                    </td>
                  )}
                  <td className="p-3 font-bold text-foreground">
                    {participant.first_name} {participant.last_name}
                  </td>
                  <td className="p-3 text-muted-foreground">{participant.club || '-'}</td>
                  <td className="p-3 text-muted-foreground">{participant.scolia_id || '-'}</td>
                  <td className="p-3 text-right">
                    {canEdit && (
                      <Button
                        variant="danger"
                        onClick={() => handleRemoveParticipant(participant.id)}
                        size="sm"
                        className="px-3 py-1 text-sm"
                      >
                        {t('common.remove')}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
