// Tournament Groups Content (for Tab) — Kickoff K5 restyle when layout=kickoff
import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { tournamentService } from '../../services/tournamentService';
import { locationService } from '../../services/locationService';
import { participantService } from '../../services/participantService';
import { groupService, GroupWithParticipants } from '../../services/groupService';
import { Tournament, Participant } from '../../types';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';
import { Button } from '../ui/Button';
import { Card, CardContent } from '../ui/Card';
import { Input } from '../ui/Input';
import { Label } from '../ui/label';

interface TournamentGroupsContentProps {
  tournamentId: number;
  tournament: Tournament;
}

const CARD_COLORS = ['lime', 'cyan', 'amber', 'magenta'] as const;

function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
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

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" />
    </svg>
  );
}

export default function TournamentGroupsContent({ tournamentId, tournament }: TournamentGroupsContentProps) {
  const { canEdit } = useAuth();
  const isKickoff = useIsKickoffLayout();
  const [groups, setGroups] = useState<GroupWithParticipants[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showAddParticipantForm, setShowAddParticipantForm] = useState<number | null>(null);

  const [formData, setFormData] = useState({ name: '' });
  const [selectedParticipantId, setSelectedParticipantId] = useState<string>('');
  const [generating, setGenerating] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [_generateResult, setGenerateResult] = useState<{
    message: string;
    groups_processed?: number;
    matches_created?: number;
    groups_created?: number;
    participants_assigned?: number;
    distribution_method?: string;
  } | null>(null);
  const [spielfeldIdToName, setSpielfeldIdToName] = useState<Record<number, string>>({});
  const [groupMatchCounts, setGroupMatchCounts] = useState<Record<number, number>>({});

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
        const loc = locations.find((l) => l.id === tournament.location_id);
        if (loc?.spielfelder) {
          const map: Record<number, string> = {};
          loc.spielfelder.forEach((s) => {
            map[s.id] = s.name;
          });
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
    setLoading(true);
    try {
      let groupsData: GroupWithParticipants[] = [];
      try {
        const baseGroups = await groupService.getGroups(tournamentId);
        try {
          groupsData = await Promise.all(baseGroups.map(async (g) => await groupService.getGroup(g.id)));
        } catch (err) {
          console.error('Failed to load group details:', err);
          groupsData = baseGroups as unknown as GroupWithParticipants[];
        }
      } catch (err) {
        console.error('Failed to load groups:', err);
        groupsData = [];
      }
      setGroups(groupsData);

      try {
        const participantsData = await participantService.getAll();
        setParticipants(participantsData);
      } catch (err) {
        console.error('Failed to load participants:', err);
        setParticipants([]);
      }

      try {
        const { matchService } = await import('../../services/matchService');
        const matches = await matchService.getGroupMatches(tournamentId);
        const counts: Record<number, number> = {};
        (matches || []).forEach((m) => {
          if (m.group_id && !m.is_decision_match) {
            counts[m.group_id] = (counts[m.group_id] || 0) + 1;
          }
        });
        setGroupMatchCounts(counts);
      } catch {
        setGroupMatchCounts({});
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await groupService.createGroup({ tournament_id: tournamentId, name: formData.name });
      setShowCreateForm(false);
      setFormData({ name: '' });
      loadData();
    } catch (err) {
      console.error('Failed to create group:', err);
      alert('Fehler beim Erstellen der Gruppe');
    }
  };

  const handleAddParticipant = async (groupId: number) => {
    if (!selectedParticipantId) return;
    try {
      await groupService.addParticipant(groupId, { participant_id: parseInt(selectedParticipantId) });
      setShowAddParticipantForm(null);
      setSelectedParticipantId('');
      loadData();
    } catch (err) {
      console.error('Failed to add participant:', err);
      alert('Fehler beim Hinzufügen des Teilnehmers');
    }
  };

  const handleRemoveParticipant = async (groupId: number, participantId: number) => {
    if (!confirm('Möchten Sie diesen Teilnehmer aus der Gruppe entfernen?')) return;
    try {
      await groupService.removeParticipant(groupId, participantId);
      loadData();
    } catch (err) {
      console.error('Failed to remove participant:', err);
      alert('Fehler beim Entfernen des Teilnehmers');
    }
  };

  const handleDeleteGroup = async (groupId: number) => {
    if (!confirm('Möchten Sie diese Gruppe wirklich löschen?')) return;
    try {
      await groupService.deleteGroup(groupId);
      loadData();
    } catch (err) {
      console.error('Failed to delete group:', err);
      alert('Fehler beim Löschen der Gruppe');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleGenerateGroups = async () => {
    if (
      !confirm(
        'Möchten Sie wirklich die Gruppen neu generieren? Bestehende Gruppen und Spiele werden dabei gelöscht.'
      )
    ) {
      return;
    }
    setGenerating(true);
    setGenerateResult(null);
    try {
      const result = await tournamentService.generateGroups(tournamentId);
      setGenerateResult(result);
      alert(
        `Gruppen erfolgreich generiert!\nGruppen: ${result.groups_created}\nTeilnehmer: ${result.participants_assigned}\nMethode: ${result.distribution_method}`
      );
      loadData();
    } catch (err: any) {
      console.error('Failed to generate groups:', err);
      alert(err.response?.data?.detail || 'Fehler beim Generieren der Gruppen');
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateRoundRobin = async () => {
    if (
      !confirm(
        'Möchten Sie wirklich alle Spiele für dieses Turnier generieren? Bestehende Spiele werden dabei überschrieben.'
      )
    ) {
      return;
    }
    setGenerating(true);
    setGenerateResult(null);
    try {
      const result = await tournamentService.generateRoundRobin(tournamentId);
      setGenerateResult(result);
      alert(
        `Round Robin erfolgreich generiert!\nGruppen: ${result.groups_processed}\nSpiele: ${result.matches_created}`
      );
      loadData();
    } catch (err: any) {
      console.error('Failed to generate round robin:', err);
      alert(err.response?.data?.detail || 'Fehler beim Generieren der Spiele');
    } finally {
      setGenerating(false);
    }
  };

  const spielfelderList = tournament.location_id
    ? Object.entries(spielfeldIdToName).map(([id, name]) => ({ id: Number(id), name }))
    : [];

  const groupPhaseEnabled =
    tournament.has_group_phase || tournament.mode === 'round_robin' || tournament.mode === 'combined';

  const assignedParticipantIds = new Set<number>();
  groups.forEach((group) => {
    group.participants?.forEach((participant) => {
      assignedParticipantIds.add(participant.id);
    });
  });

  const availableParticipants = participants.filter((participant) => !assignedParticipantIds.has(participant.id));
  const seededIds = new Set(tournament.seeded_participant_ids || []);

  const handleGroupSpielfeldChange = async (groupId: number, spielfeldId: number | null) => {
    try {
      await groupService.updateGroup(groupId, { spielfeld_id: spielfeldId });
      loadData();
    } catch (err) {
      console.error('Failed to update group spielfeld:', err);
      alert('Fehler beim Speichern des Spielfelds');
    }
  };

  if (loading) return <div className="text-muted-foreground">Wird geladen...</div>;

  if (isKickoff) {
    return (
      <div className="kickoff-tab-section">
        {!groupPhaseEnabled && (
          <p className="kickoff-tab-drawer-empty">Dieses Turnier hat keine Gruppenphase konfiguriert.</p>
        )}

        <div className="kickoff-tab-section-head">
          <div>
            <p className="kickoff-tab-eyebrow">Gruppenverwaltung</p>
            <h2 className="kickoff-tab-h2">Gruppen ({groups.length})</h2>
          </div>
          {canEdit && groupPhaseEnabled && (
            <div className="kickoff-tab-actions">
              {!showCreateForm && (
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-secondary"
                  onClick={() => setShowCreateForm(true)}
                >
                  <PlusIcon />
                  Neue Gruppe
                </button>
              )}
              <button
                type="button"
                className="kickoff-tab-btn kickoff-tab-btn-secondary"
                onClick={handleGenerateGroups}
                disabled={generating}
              >
                {generating ? 'Generiere…' : 'Gruppen generieren'}
              </button>
              {groups.length > 0 && (
                <button
                  type="button"
                  className="kickoff-tab-btn kickoff-tab-btn-primary"
                  style={{ padding: '0 30px' }}
                  onClick={handleGenerateRoundRobin}
                  disabled={generating}
                >
                  {generating ? 'Generiere…' : 'Spielplan generieren'}
                </button>
              )}
            </div>
          )}
        </div>

        {showCreateForm && (
          <form className="kickoff-tab-new-group-form" onSubmit={handleSubmit}>
            <div>
              <p className="kickoff-tab-label">Gruppenname</p>
              <input
                className="kickoff-tab-input"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                placeholder="z.B. Gruppe A"
              />
            </div>
            <button
              type="submit"
              className="kickoff-tab-btn kickoff-tab-btn-primary-sm"
              disabled={!formData.name.trim()}
            >
              Speichern
            </button>
            <button
              type="button"
              className="kickoff-tab-btn kickoff-tab-btn-outline"
              onClick={() => {
                setShowCreateForm(false);
                setFormData({ name: '' });
              }}
            >
              Abbrechen
            </button>
          </form>
        )}

        {groups.length === 0 ? (
          <p className="kickoff-tab-drawer-empty">Noch keine Gruppen vorhanden.</p>
        ) : (
          <div className="kickoff-tab-groups-grid">
            {groups.map((group, index) => {
              const color = CARD_COLORS[index % CARD_COLORS.length];
              const matchCount = groupMatchCounts[group.id] ?? 0;
              return (
                <section
                  key={group.id}
                  className={`kickoff-tab-card kickoff-tab-card--${color} kickoff-tab-group-card`}
                >
                  <div className="kickoff-tab-group-title-row">
                    <h3 className="kickoff-tab-group-title">{group.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="kickoff-tab-group-badge">{matchCount} Spiele</span>
                      {canEdit && (
                        <button
                          type="button"
                          className="kickoff-tab-icon-btn kickoff-tab-icon-btn--sm kickoff-tab-icon-btn--danger"
                          aria-label={`${group.name} löschen`}
                          onClick={() => handleDeleteGroup(group.id)}
                        >
                          <TrashIcon />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="kickoff-tab-group-members-head">
                    <p className="kickoff-tab-group-members-label">
                      Teilnehmer ({group.participants?.length || 0})
                    </p>
                    {canEdit && showAddParticipantForm !== group.id && (
                      <button
                        type="button"
                        className="kickoff-tab-btn kickoff-tab-btn-outline-sm"
                        onClick={() => setShowAddParticipantForm(group.id)}
                      >
                        + Teilnehmer hinzufügen
                      </button>
                    )}
                  </div>

                  {(!group.participants || group.participants.length === 0) &&
                  showAddParticipantForm !== group.id ? (
                    <p className="kickoff-tab-drawer-empty">Keine Teilnehmer</p>
                  ) : (
                    <ul className="kickoff-tab-group-members">
                      {(group.participants || []).map((participant, pIdx) => {
                        const name = `${participant.first_name || ''} ${participant.last_name || ''}`.trim();
                        return (
                          <li key={participant.id} className="kickoff-tab-group-member">
                            <div className="kickoff-tab-plaque kickoff-tab-plaque--group">{pIdx + 1}</div>
                            <span className="kickoff-tab-group-member-name">{name}</span>
                            {seededIds.has(participant.id) && (
                              <span className="kickoff-tab-seeded-mark">Gesetzt</span>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                className="kickoff-tab-icon-btn kickoff-tab-icon-btn--sm kickoff-tab-icon-btn--danger"
                                aria-label={`${name} entfernen`}
                                onClick={() => handleRemoveParticipant(group.id, participant.id)}
                              >
                                <XIcon />
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {showAddParticipantForm === group.id && (
                    <div className="kickoff-tab-new-group-form" style={{ width: '100%' }}>
                      <select
                        className="kickoff-tab-select"
                        value={selectedParticipantId}
                        onChange={(e) => setSelectedParticipantId(e.target.value)}
                        style={{ minWidth: 200, flex: 1 }}
                      >
                        <option value="">Teilnehmer auswählen...</option>
                        {availableParticipants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="kickoff-tab-btn kickoff-tab-btn-primary-sm"
                        disabled={!selectedParticipantId}
                        onClick={() => handleAddParticipant(group.id)}
                      >
                        Speichern
                      </button>
                      <button
                        type="button"
                        className="kickoff-tab-btn kickoff-tab-btn-outline"
                        onClick={() => {
                          setShowAddParticipantForm(null);
                          setSelectedParticipantId('');
                        }}
                      >
                        Abbrechen
                      </button>
                    </div>
                  )}

                  {tournament.spielfeld_assignment_mode === 'group_fixed' && (
                    <div className="kickoff-tab-group-foot">
                      <span className="kickoff-tab-label">Spielfeld</span>
                      {spielfelderList.length > 0 ? (
                        <select
                          className="kickoff-tab-select"
                          value={group.spielfeld_id ?? ''}
                          onChange={(e) =>
                            handleGroupSpielfeldChange(
                              group.id,
                              e.target.value === '' ? null : Number(e.target.value)
                            )
                          }
                        >
                          <option value="">Kein Spielfeld</option>
                          {spielfelderList.map((sf) => (
                            <option key={sf.id} value={sf.id}>
                              {sf.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="kickoff-tab-drawer-empty">Keine Spielfelder</span>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      {!groupPhaseEnabled && (
        <div className="p-4 bg-warning/20 border border-warning mb-8 text-warning">
          ⚠️ Dieses Turnier hat keine Gruppenphase konfiguriert.
        </div>
      )}

      {showCreateForm && (
        <Card className="mb-8">
          <CardContent className="p-6">
            <h3 className="text-foreground mt-0 font-semibold">Neue Gruppe erstellen</h3>
            <form onSubmit={handleSubmit}>
              <div className="mb-4">
                <Label className="block mb-2 font-bold text-foreground">Gruppennamen *</Label>
                <Input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  placeholder="z.B. Gruppe A"
                  className="w-full"
                />
              </div>
              <div className="flex gap-4">
                <Button type="submit" variant="primary">
                  Erstellen
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setShowCreateForm(false);
                    setFormData({ name: '' });
                  }}
                  variant="secondary"
                >
                  Abbrechen
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-between items-center mb-8">
        <h2 className="text-foreground">Gruppen ({groups.length})</h2>
        {canEdit && (
          <div className="flex gap-2 flex-wrap">
            {!showCreateForm && groupPhaseEnabled && (
              <Button onClick={handleGenerateGroups} disabled={generating} variant="warning">
                {generating ? '⏳ Generiere...' : '🎲 Gruppen generieren'}
              </Button>
            )}
            {!showCreateForm && groupPhaseEnabled && groups.length > 0 && (
              <Button onClick={handleGenerateRoundRobin} disabled={generating} variant="info">
                {generating ? '⏳ Generiere...' : '⚽ Spielplan generieren'}
              </Button>
            )}
            {!showCreateForm && groupPhaseEnabled && (
              <Button onClick={() => setShowCreateForm(true)} variant="success">
                + Neue Gruppe
              </Button>
            )}
          </div>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="text-muted-foreground">Noch keine Gruppen vorhanden.</p>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(400px,1fr))] gap-6">
          {groups.map((group) => (
            <Card key={group.id} className="overflow-hidden">
              <div className="bg-primary text-primary-foreground p-4 font-bold flex justify-between items-center">
                <span>{group.name}</span>
                {canEdit && (
                  <Button
                    onClick={() => handleDeleteGroup(group.id)}
                    variant="danger"
                    size="sm"
                    className="px-2 py-1 text-sm"
                  >
                    Löschen
                  </Button>
                )}
              </div>
              <CardContent className="p-4">
                {tournament.spielfeld_assignment_mode === 'group_fixed' && (
                  <div className="mb-4">
                    <Label className="block mb-1.5 text-sm text-muted-foreground">Spielfeld (Gruppe)</Label>
                    {spielfelderList.length > 0 ? (
                      <select
                        value={group.spielfeld_id ?? ''}
                        onChange={(e) =>
                          handleGroupSpielfeldChange(
                            group.id,
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        className="flex h-10 w-full border border-input bg-muted px-3 py-2 text-sm text-foreground"
                      >
                        <option value="">– Kein Spielfeld –</option>
                        {spielfelderList.map((sf) => (
                          <option key={sf.id} value={sf.id}>
                            {sf.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="text-muted-foreground text-sm">
                        Keine Spielfelder verfügbar (Location fehlt oder hat keine Spielfelder)
                      </div>
                    )}
                  </div>
                )}
                <h3 className="mb-2 text-sm text-muted-foreground">
                  Teilnehmer ({group.participants.length})
                </h3>
                {group.participants.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Keine Teilnehmer</p>
                ) : (
                  <ul className="list-none p-0 m-0 mb-4">
                    {group.participants.map((participant) => (
                      <li
                        key={participant.id}
                        className="flex justify-between items-center p-2 bg-muted mb-2 border border-border"
                      >
                        <span className="text-foreground">
                          {participant.first_name} {participant.last_name}
                        </span>
                        <Button
                          onClick={() => handleRemoveParticipant(group.id, participant.id)}
                          variant="danger"
                          size="sm"
                          className="px-2 py-1 text-xs"
                        >
                          ✕
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
                {showAddParticipantForm === group.id ? (
                  <div className="p-3 bg-warning/20 border border-warning">
                    <select
                      value={selectedParticipantId}
                      onChange={(e) => setSelectedParticipantId(e.target.value)}
                      className="flex h-10 w-full border border-input bg-muted px-3 py-2 text-sm text-foreground mb-2"
                    >
                      <option value="">Teilnehmer auswählen...</option>
                      {availableParticipants.length === 0 ? (
                        <option value="" disabled>
                          Keine verfügbaren Teilnehmer
                        </option>
                      ) : (
                        availableParticipants.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.first_name} {p.last_name}
                          </option>
                        ))
                      )}
                    </select>
                    <div className="flex gap-2">
                      <Button
                        onClick={() => handleAddParticipant(group.id)}
                        disabled={!selectedParticipantId}
                        variant="success"
                        className="flex-1 p-2"
                      >
                        Hinzufügen
                      </Button>
                      <Button
                        onClick={() => {
                          setShowAddParticipantForm(null);
                          setSelectedParticipantId('');
                        }}
                        variant="secondary"
                        className="flex-1 p-2"
                      >
                        Abbrechen
                      </Button>
                    </div>
                  </div>
                ) : canEdit ? (
                  <Button
                    onClick={() => setShowAddParticipantForm(group.id)}
                    variant="info"
                    className="w-full p-2 text-sm"
                  >
                    + Teilnehmer hinzufügen
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
