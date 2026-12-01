// K23 Styleguide — Kickoff-Komponenten (nur sinnvoll unter data-layout=kickoff)
import { useState } from 'react';
import { Button, Input, Select, Card, CardContent } from '@/components/ui';
import {
  FilterPills,
  StateBanner,
  KickoffPageHeader,
  KickoffCard,
  KICKOFF_ICON_MAP,
} from '@/components/kickoff';
import { useIsKickoffLayout } from '@/hooks/useLayoutPreset';

export default function KickoffStyleguide() {
  const isKickoff = useIsKickoffLayout();
  const [mode, setMode] = useState('all');
  const [name, setName] = useState('');

  return (
    <div className="space-y-8 pb-12">
      <KickoffPageHeader
        title="Komponenten"
        subtitle={
          isKickoff
            ? 'K23 Styleguide — Kickoff Tokens & Primitives'
            : 'Hinweis: Layout «Kickoff» in Einstellungen wählen für vollständigen Look'
        }
      />

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Buttons</h2>
        <div className="flex flex-wrap gap-3 items-center">
          <Button variant="primary" className="kickoff-btn-skew">
            Primär
          </Button>
          <Button variant="secondary" className="kickoff-btn-skew">
            Sekundär
          </Button>
          <Button variant="danger" className="kickoff-btn-skew">
            Gefahr
          </Button>
          <Button variant="primary" className="kickoff-btn-skew kickoff-btn-sm min-h-[38px] h-[38px]">
            Klein
          </Button>
          <Button variant="primary" className="kickoff-btn-skew" disabled>
            Deaktiviert
          </Button>
        </div>
      </section>

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Formulare</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
          <Input
            label="Turniername"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name…"
          />
          <Select
            label="Modus"
            value="combined"
            onChange={() => undefined}
            options={[
              { value: 'round_robin', label: 'Liga' },
              { value: 'knockout', label: 'KO' },
              { value: 'combined', label: 'Kombi' },
            ]}
          />
          <Input label="Fehlerbeispiel" error="Pflichtfeld fehlt" />
        </div>
      </section>

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Filter-Pills</h2>
        <FilterPills
          value={mode}
          onChange={setMode}
          options={[
            { value: 'all', label: 'Alle' },
            { value: 'round_robin', label: 'Liga' },
            { value: 'knockout', label: 'KO' },
            { value: 'combined', label: 'Kombi' },
          ]}
        />
      </section>

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Karten & Status</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <KickoffCard status="planned">
            <div className="text-xs uppercase text-[var(--fs-info)] font-bold">Geplant</div>
            <div className="font-bold mt-1">Beispiel-Turnier</div>
          </KickoffCard>
          <KickoffCard status="running">
            <div className="text-xs uppercase text-[var(--fs-warn)] font-bold">Laufend</div>
            <div className="font-bold mt-1">Abendliga</div>
          </KickoffCard>
          <KickoffCard status="completed">
            <div className="text-xs uppercase text-primary font-bold">Abgeschlossen</div>
            <div className="font-bold mt-1">Finale</div>
          </KickoffCard>
        </div>
      </section>

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Zustände</h2>
        <div className="space-y-3 max-w-2xl">
          <StateBanner kind="empty" action={<Button variant="primary" size="sm" className="kickoff-btn-skew kickoff-btn-sm min-h-[38px] h-[38px]">Anlegen</Button>}>
            Leer — noch keine Einträge.
          </StateBanner>
          <StateBanner kind="loading">Laden …</StateBanner>
          <StateBanner kind="error">Fehler — Speichern fehlgeschlagen</StateBanner>
          <StateBanner kind="success">Erfolg — gespeichert</StateBanner>
        </div>
      </section>

      <section>
        <h2 className="kickoff-display text-xl text-foreground mb-3">Icon-Mapping (Phosphor → Custom)</h2>
        <Card>
          <CardContent className="p-4 overflow-x-auto">
            <table className="kickoff-table w-full text-sm">
              <thead>
                <tr>
                  <th>Bereich</th>
                  <th>Phosphor (Ist)</th>
                  <th>Custom (Soll)</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(KICKOFF_ICON_MAP).map(([key, val]) => (
                  <tr key={key}>
                    <td>{key}</td>
                    <td>{val.phosphor}</td>
                    <td className="text-muted-foreground">{val.customHint}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
