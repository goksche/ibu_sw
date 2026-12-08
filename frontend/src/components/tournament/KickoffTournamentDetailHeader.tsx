import type { ReactNode } from 'react';
import { Badge, Button, Select, Tabs, TabsContent, TabsList, TabsTrigger } from '../ui';
import { Tournament } from '../../types';
import { cn } from '@/lib/utils';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';
import { ArrowLeft, Copy, PencilSimple, Star, Television, Trash } from 'phosphor-react';

export type TournamentDetailTab =
  | 'overview'
  | 'participants'
  | 'groups'
  | 'group_matches'
  | 'tables'
  | 'ko';

interface HeaderTab {
  value: TournamentDetailTab;
  label: string;
  visible: boolean;
}

interface KickoffTournamentDetailHeaderProps {
  tournament: Tournament;
  locationName?: string | null;
  activeTab: TournamentDetailTab;
  onTabChange: (tab: TournamentDetailTab) => void;
  canEdit: boolean;
  groupPhaseEnabled: boolean;
  showGroupMatchesTab: boolean;
  showTablesTab: boolean;
  koPhaseEnabled: boolean;
  statusUpdating: boolean;
  statusError?: string | null;
  onStatusChange: (value: string) => void;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggleTemplate: () => void;
  onDelete: () => void;
  onOpenTicker: () => void;
  onBack: () => void;
  children: ReactNode;
}

function getStatusLabel(status: Tournament['status']): string {
  switch (status) {
    case 'running':
      return 'Laufend';
    case 'completed':
      return 'Abgeschlossen';
    default:
      return 'Geplant';
  }
}

function getModeLabel(mode: Tournament['mode']): string {
  switch (mode) {
    case 'round_robin':
      return 'Liga';
    case 'knockout':
      return 'KO-Phase';
    default:
      return 'Kombiniert';
  }
}

function getStatusBadgeVariant(status: Tournament['status']): 'success' | 'warning' | 'info' {
  switch (status) {
    case 'running':
      return 'warning';
    case 'completed':
      return 'success';
    default:
      return 'info';
  }
}

export default function KickoffTournamentDetailHeader({
  tournament,
  locationName,
  activeTab,
  onTabChange,
  canEdit,
  groupPhaseEnabled,
  showGroupMatchesTab,
  showTablesTab,
  koPhaseEnabled,
  statusUpdating,
  statusError,
  onStatusChange,
  onEdit,
  onDuplicate,
  onToggleTemplate,
  onDelete,
  onOpenTicker,
  onBack,
  children,
}: KickoffTournamentDetailHeaderProps) {
  const isKickoff = useIsKickoffLayout();

  const tabs: HeaderTab[] = [
    { value: 'overview', label: 'Übersicht', visible: true },
    { value: 'participants', label: 'Teilnehmer', visible: true },
    { value: 'groups', label: 'Gruppen', visible: groupPhaseEnabled },
    { value: 'group_matches', label: 'Gruppenspiele', visible: showGroupMatchesTab },
    { value: 'tables', label: 'Tabellen', visible: showTablesTab },
    { value: 'ko', label: 'KO-Phase', visible: koPhaseEnabled },
  ];

  return (
    <Tabs value={activeTab} onValueChange={(v) => onTabChange(v as TournamentDetailTab)}>
      <div className={cn(isKickoff ? 'kickoff-detail-shell' : 'p-8 max-w-[1600px] mx-auto bg-background min-h-screen')}>
        <div className={cn(isKickoff ? 'kickoff-detail-header' : 'flex justify-between mb-8 items-center gap-4 flex-wrap')}>
          <div className="min-w-0">
            <div className={cn('flex items-center gap-3 flex-wrap', isKickoff && 'mb-3')}>
              <Badge
                variant={getStatusBadgeVariant(tournament.status)}
                className={cn(isKickoff && 'kickoff-detail-status')}
              >
                {getStatusLabel(tournament.status)}
              </Badge>
              {canEdit && tournament.status !== 'completed' && (
                <div className={cn(isKickoff ? 'kickoff-detail-status-select' : 'inline-block min-w-[140px]')}>
                  <Select
                    label=""
                    value={tournament.status}
                    onChange={(e) => onStatusChange(e.target.value)}
                    disabled={statusUpdating}
                    error={statusError || undefined}
                    className={cn(isKickoff && 'kickoff-detail-select')}
                    options={[
                      { value: 'planned', label: 'Geplant' },
                      { value: 'running', label: 'Laufend' },
                      { value: 'completed', label: 'Abgeschlossen' },
                    ]}
                  />
                </div>
              )}
            </div>

            <h1 className={cn('m-0 text-foreground', isKickoff ? 'fs-hd fs-h1 kickoff-detail-title' : '')}>
              {tournament.name}
            </h1>

            <div
              className={cn(
                'flex gap-4 mt-2 items-center flex-wrap text-sm text-muted-foreground',
                isKickoff && 'kickoff-detail-meta'
              )}
            >
              <span>{tournament.start_date}</span>
              <span>{getModeLabel(tournament.mode)}</span>
              {locationName ? <span>{locationName}</span> : null}
            </div>
          </div>

          <div className={cn('flex gap-2 flex-wrap', isKickoff && 'kickoff-detail-actions')}>
            {canEdit && (
              <>
              {isKickoff ? (
                <>
                  <button type="button" className="kickoff-detail-btn kickoff-detail-btn-primary" onClick={onEdit}>
                    <PencilSimple size={18} weight="bold" />
                    <span>Bearbeiten</span>
                  </button>
                  <button type="button" className="kickoff-detail-btn kickoff-detail-btn-secondary" onClick={onDuplicate}>
                    <Copy size={18} weight="bold" />
                    <span>Duplizieren</span>
                  </button>
                  <button type="button" className="kickoff-detail-btn kickoff-detail-btn-secondary" onClick={onToggleTemplate}>
                    <Star size={18} weight={tournament.is_template ? 'fill' : 'regular'} />
                    <span>{tournament.is_template ? 'Vorlage entfernen' : 'Als Vorlage speichern'}</span>
                  </button>
                  <button type="button" className="kickoff-detail-btn kickoff-detail-btn-danger" onClick={onDelete}>
                    <Trash size={18} weight="bold" />
                    <span>Löschen</span>
                  </button>
                </>
              ) : (
                <>
                  <Button variant="primary" onClick={onEdit}>
                    <PencilSimple size={20} className="mr-2 align-middle" />
                    Bearbeiten
                  </Button>
                  <Button variant="info" onClick={onDuplicate}>
                    <Copy size={20} className="mr-2 align-middle" />
                    Duplizieren
                  </Button>
                  <Button variant={tournament.is_template ? 'success' : 'warning'} onClick={onToggleTemplate}>
                    <Star size={20} weight={tournament.is_template ? 'fill' : 'regular'} className="mr-2 align-middle" />
                    {tournament.is_template ? 'Vorlage entfernen' : 'Als Vorlage speichern'}
                  </Button>
                  <Button variant="danger" onClick={onDelete}>
                    <Trash size={20} className="mr-2 align-middle" />
                    Löschen
                  </Button>
                </>
              )}
              </>
            )}

          {isKickoff ? (
            <>
              <button type="button" className="kickoff-detail-btn kickoff-detail-btn-secondary" onClick={onOpenTicker}>
                <Television size={18} weight="bold" />
                <span>Live Ticker</span>
              </button>
              <button type="button" className="kickoff-detail-btn kickoff-detail-btn-secondary" onClick={onBack}>
                <ArrowLeft size={18} weight="bold" />
                <span>Zurück</span>
              </button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={onOpenTicker}>
                <Television size={20} className="mr-2 align-middle" />
                Live Ticker
              </Button>
              <Button variant="secondary" onClick={onBack}>
                <ArrowLeft size={20} className="mr-2 align-middle" />
                Zurück
              </Button>
            </>
          )}
          </div>
        </div>

        <TabsList
          className={cn(
            'w-full justify-start flex-wrap',
            isKickoff
              ? 'kickoff-detail-tabs'
              : 'flex gap-2 border-b-2 border-border mb-8 rounded-none bg-transparent p-0 h-auto'
          )}
        >
          {tabs.filter((tab) => tab.visible).map((tab) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              className={cn(
                isKickoff
                  ? 'kickoff-detail-tab'
                  : 'rounded-none border-b-2 border-transparent -mb-0.5 data-[state=active]:border-primary data-[state=active]:text-primary data-[state=active]:font-bold bg-transparent px-6 py-3 shadow-none'
              )}
            >
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-0">
          {activeTab === 'overview' ? children : null}
        </TabsContent>
        <TabsContent value="participants" className="mt-0">
          {activeTab === 'participants' ? children : null}
        </TabsContent>
        <TabsContent value="groups" className="mt-0">
          {activeTab === 'groups' ? children : null}
        </TabsContent>
        <TabsContent value="group_matches" className="mt-0">
          {activeTab === 'group_matches' ? children : null}
        </TabsContent>
        <TabsContent value="tables" className="mt-0">
          {activeTab === 'tables' ? children : null}
        </TabsContent>
        <TabsContent value="ko" className="mt-0">
          {activeTab === 'ko' ? children : null}
        </TabsContent>
      </div>
    </Tabs>
  );
}
