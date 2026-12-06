/**
 * Turnierengine v2 — Workspace (Default) + Simple Toggle
 * Kickoff-ähnliche Tokens lokal (ohne Kickoff-Branch).
 */
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'phosphor-react';
import api from '../services/api';
import {
  DRAW_BLOCKS,
  EngineConfigRoot,
  EnginePhase,
  KO_SCORING,
  LEAGUE_SCORING,
  MODE_BLOCKS,
  TIE_BREAK_OPTIONS,
  TieBreakKey,
  buildDefaultConfig,
  defaultKoPhase,
  defaultLeaguePhase,
  syncTransitions,
} from '../domain/engineV2';
import { formatApiErrorMessage } from '../utils/apiErrors';

const ROW_LABELS = [
  { key: 'mode', label: 'Modus' },
  { key: 'draw', label: 'Auslosung' },
  { key: 'scoring', label: 'Wertung' },
  { key: 'rules', label: 'Regeln' },
] as const;

export default function EngineTournamentCreate() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<EngineConfigRoot>(buildDefaultConfig);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [palette, setPalette] = useState<string | null>(null);

  const editor = config.ui_editor;
  const phases = useMemo(
    () => [...config.phases].sort((a, b) => a.order - b.order),
    [config.phases],
  );

  const setEditor = (ui_editor: 'workspace' | 'simple') =>
    setConfig((c) => ({ ...c, ui_editor }));

  const updateMeta = (patch: Partial<EngineConfigRoot['meta']>) =>
    setConfig((c) => ({ ...c, meta: { ...c.meta, ...patch } }));

  const replacePhases = (next: EnginePhase[]) => {
    const renumbered = next.map((p, i) => ({
      ...p,
      order: i + 1,
      label: p.label?.startsWith('Runde') ? `Runde ${i + 1}` : p.label,
    }));
    setConfig((c) => ({
      ...c,
      phases: renumbered,
      transitions: syncTransitions(renumbered),
    }));
  };

  const addPhase = (mode: 'league' | 'ko') => {
    const order = phases.length + 1;
    const phase = mode === 'league' ? defaultLeaguePhase(order) : defaultKoPhase(order);
    phase.id = `phase_${Date.now()}`;
    replacePhases([...phases, phase]);
  };

  const removePhase = (id: string) => {
    if (phases.length <= 1) return;
    replacePhases(phases.filter((p) => p.id !== id));
  };

  const patchPhase = (id: string, fn: (p: EnginePhase) => EnginePhase) => {
    replacePhases(phases.map((p) => (p.id === id ? fn(p) : p)));
  };

  const applyBlock = (phaseId: string, row: string, blockId: string) => {
    patchPhase(phaseId, (p) => {
      const cells = { ...p.cells };
      const structure = { ...p.structure };
      if (row === 'mode') {
        const mode = blockId as 'league' | 'ko';
        cells.mode = { block: mode };
        if (mode === 'league') {
          cells.scoring = { blocks: ['points'] };
          cells.rules = { tie_break_order: ['wins', 'legs', 'direct_encounter', 'decision_match'] };
          structure.groups_count = Number(structure.groups_count) || 2;
        } else {
          cells.scoring = { blocks: ['single_match'] };
          cells.rules = null;
          structure.best_of = Number(structure.best_of) || 3;
        }
      } else if (row === 'draw') {
        cells.draw = { block: blockId as EnginePhase['cells']['draw']['block'] };
      } else if (row === 'scoring') {
        const mode = cells.mode.block;
        if (mode === 'league') {
          cells.scoring = { blocks: [blockId] };
        } else {
          // Toggle multi_match combo with single/winner_loser
          let blocks = [...(cells.scoring.blocks || [])];
          if (blockId === 'multi_match') {
            if (blocks.includes('multi_match')) {
              blocks = blocks.filter((b) => b !== 'multi_match');
            } else {
              blocks.push('multi_match');
            }
            if (blocks.filter((b) => b !== 'multi_match').length === 0) {
              blocks = ['multi_match'];
            }
          } else {
            const hasMulti = blocks.includes('multi_match');
            blocks = hasMulti ? [blockId, 'multi_match'] : [blockId];
          }
          cells.scoring = { blocks };
        }
      }
      return { ...p, cells, structure };
    });
    setPalette(null);
  };

  const toggleTieBreak = (phaseId: string, key: TieBreakKey) => {
    patchPhase(phaseId, (p) => {
      if (p.cells.mode.block !== 'league') return p;
      const order = [...(p.cells.rules?.tie_break_order || [])];
      const idx = order.indexOf(key);
      if (idx >= 0) {
        if (order.length <= 1) return p;
        order.splice(idx, 1);
      } else {
        order.push(key);
      }
      return { ...p, cells: { ...p.cells, rules: { tie_break_order: order } } };
    });
  };

  const cellLabel = (phase: EnginePhase, row: string) => {
    if (row === 'mode') return MODE_BLOCKS.find((b) => b.id === phase.cells.mode.block)?.label;
    if (row === 'draw') return DRAW_BLOCKS.find((b) => b.id === phase.cells.draw.block)?.label;
    if (row === 'scoring') {
      return phase.cells.scoring.blocks
        .map((id) => [...LEAGUE_SCORING, ...KO_SCORING].find((b) => b.id === id)?.label || id)
        .join(' + ');
    }
    if (row === 'rules') {
      if (phase.cells.mode.block !== 'league') return '—';
      return (phase.cells.rules?.tie_break_order || [])
        .map((k) => TIE_BREAK_OPTIONS.find((t) => t.id === k)?.label || k)
        .join(' → ');
    }
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!config.meta.name.trim()) {
      setError('Name ist erforderlich');
      return;
    }
    setLoading(true);
    try {
      const payload = {
        engine_config: {
          ...config,
          transitions: syncTransitions(config.phases),
        },
      };
      const res = await api.post('/tournaments/v2', payload);
      navigate(`/tournaments/${res.data.id}`);
    } catch (err) {
      setError(formatApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const paletteFor = (phase: EnginePhase, row: string) => {
    if (row === 'mode') return MODE_BLOCKS;
    if (row === 'draw') return DRAW_BLOCKS;
    if (row === 'scoring') {
      return phase.cells.mode.block === 'league' ? LEAGUE_SCORING : KO_SCORING;
    }
    return [];
  };

  return (
    <div className="engine-v2 min-h-screen" style={{ background: 'var(--ev2-bg, #0A0C12)', color: 'var(--ev2-fg, #F2F5FA)' }}>
      <style>{`
        .engine-v2 { --ev2-bg:#0A0C12; --ev2-card:#141824; --ev2-border:#3A4157; --ev2-lime:#C6FF00; --ev2-cyan:#19E3FF; --ev2-muted:#9AA3B8; }
        .engine-v2 .ev2-card { background: var(--ev2-card); border: 1px solid var(--ev2-border); border-radius: 4px; }
        .engine-v2 .ev2-btn { height: 48px; padding: 0 1.25rem; font-family: 'Barlow Condensed', Impact, sans-serif; font-weight: 800; font-style: italic; text-transform: uppercase; letter-spacing: 0.04em; clip-path: polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px)); }
        .engine-v2 .ev2-btn-primary { background: var(--ev2-lime); color: #0A0C12; }
        .engine-v2 .ev2-btn-ghost { background: #1E2433; color: var(--ev2-fg); border: 2px solid var(--ev2-border); }
        .engine-v2 .ev2-input { height: 48px; width: 100%; background: #0A0C12; border: 2px solid var(--ev2-border); color: inherit; padding: 0 12px; border-radius: 4px; }
        .engine-v2 .ev2-input:focus { outline: none; border-color: var(--ev2-lime); box-shadow: 0 0 0 3px rgba(25,227,255,0.35); }
        .engine-v2 .ev2-grid th, .engine-v2 .ev2-grid td { border: 1px solid var(--ev2-border); padding: 10px; vertical-align: top; }
        .engine-v2 .ev2-chip { display: inline-block; padding: 6px 10px; margin: 2px; background: #1E2433; border: 1px solid var(--ev2-cyan); cursor: pointer; font-size: 13px; }
        .engine-v2 .ev2-chip.active { background: rgba(198,255,0,0.15); border-color: var(--ev2-lime); }
        .engine-v2 .ev2-cell { min-height: 52px; cursor: pointer; background: #1E2433; }
        .engine-v2 .ev2-cell:hover { outline: 1px solid var(--ev2-cyan); }
      `}</style>

      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <button type="button" className="ev2-btn ev2-btn-ghost inline-flex items-center gap-2" onClick={() => navigate('/tournaments')}>
            <ArrowLeft size={18} /> Zurück
          </button>
          <h1 className="text-2xl font-black uppercase italic tracking-wide" style={{ fontFamily: "'Barlow Condensed', Impact, sans-serif" }}>
            Neues Turnier · Engine v2
          </h1>
          <div className="flex gap-2">
            <button type="button" className={`ev2-btn ${editor === 'workspace' ? 'ev2-btn-primary' : 'ev2-btn-ghost'}`} onClick={() => setEditor('workspace')}>
              Workspace
            </button>
            <button type="button" className={`ev2-btn ${editor === 'simple' ? 'ev2-btn-primary' : 'ev2-btn-ghost'}`} onClick={() => setEditor('simple')}>
              Einfach
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="ev2-card p-4 grid gap-3 md:grid-cols-2">
            <label className="block text-sm text-[var(--ev2-muted)]">
              Name
              <input className="ev2-input mt-1" value={config.meta.name} onChange={(e) => updateMeta({ name: e.target.value })} required />
            </label>
            <label className="block text-sm text-[var(--ev2-muted)]">
              Startdatum
              <input type="date" className="ev2-input mt-1" value={config.meta.start_date} onChange={(e) => updateMeta({ start_date: e.target.value })} required />
            </label>
            <label className="block text-sm text-[var(--ev2-muted)] md:col-span-2">
              Beschreibung
              <input className="ev2-input mt-1" value={config.meta.description || ''} onChange={(e) => updateMeta({ description: e.target.value })} />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" className="ev2-btn ev2-btn-ghost" onClick={() => addPhase('league')}>+ Liga-Phase</button>
            <button type="button" className="ev2-btn ev2-btn-ghost" onClick={() => addPhase('ko')}>+ KO-Phase</button>
          </div>

          {editor === 'workspace' ? (
            <div className="ev2-card overflow-x-auto p-2">
              <table className="ev2-grid w-full text-sm">
                <thead>
                  <tr>
                    <th className="w-28 text-left text-[var(--ev2-muted)]">Modul</th>
                    {phases.map((p) => (
                      <th key={p.id} className="text-left">
                        <div className="flex items-center justify-between gap-2">
                          <span>{p.label}</span>
                          <button type="button" className="text-xs text-[var(--ev2-muted)]" onClick={() => removePhase(p.id)} disabled={phases.length <= 1}>
                            ✕
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ROW_LABELS.map((row) => (
                    <tr key={row.key}>
                      <td className="font-semibold text-[var(--ev2-cyan)]">{row.label}</td>
                      {phases.map((p) => {
                        const key = `${p.id}:${row.key}`;
                        const open = palette === key;
                        return (
                          <td key={key}>
                            {row.key === 'rules' && p.cells.mode.block === 'league' ? (
                              <div className="flex flex-wrap gap-1">
                                {TIE_BREAK_OPTIONS.map((opt) => {
                                  const active = p.cells.rules?.tie_break_order?.includes(opt.id);
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      className={`ev2-chip ${active ? 'active' : ''}`}
                                      onClick={() => toggleTieBreak(p.id, opt.id)}
                                    >
                                      {opt.label}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <>
                                <button type="button" className="ev2-cell w-full text-left px-2 py-2" onClick={() => setPalette(open ? null : key)}>
                                  {cellLabel(p, row.key)}
                                </button>
                                {open && (
                                  <div className="mt-2 flex flex-wrap gap-1">
                                    {paletteFor(p, row.key).map((b) => (
                                      <button key={b.id} type="button" className="ev2-chip" onClick={() => applyBlock(p.id, row.key, b.id)}>
                                        {b.label}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                            {row.key === 'mode' && p.cells.mode.block === 'league' && (
                              <label className="mt-2 block text-xs text-[var(--ev2-muted)]">
                                Gruppen
                                <input
                                  type="number"
                                  min={1}
                                  className="ev2-input mt-1"
                                  value={Number(p.structure.groups_count) || 1}
                                  onChange={(e) =>
                                    patchPhase(p.id, (ph) => ({
                                      ...ph,
                                      structure: { ...ph.structure, groups_count: Number(e.target.value) || 1 },
                                    }))
                                  }
                                />
                              </label>
                            )}
                            {row.key === 'scoring' && p.cells.scoring.blocks.includes('multi_match') && (
                              <label className="mt-2 block text-xs text-[var(--ev2-muted)]">
                                Best of
                                <input
                                  type="number"
                                  min={1}
                                  step={2}
                                  className="ev2-input mt-1"
                                  value={Number(p.structure.best_of) || 3}
                                  onChange={(e) =>
                                    patchPhase(p.id, (ph) => ({
                                      ...ph,
                                      structure: { ...ph.structure, best_of: Number(e.target.value) || 3 },
                                    }))
                                  }
                                />
                              </label>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {config.transitions.length > 0 && (
                <div className="mt-4 space-y-2 p-2 text-sm">
                  <div className="font-semibold text-[var(--ev2-cyan)]">Übergänge (Kette)</div>
                  {config.transitions.map((tr, idx) => (
                    <div key={tr.id} className="flex flex-wrap items-center gap-2">
                      <span>
                        {tr.from_phase_id} → {tr.to_phase_id}
                      </span>
                      <select
                        className="ev2-input max-w-xs"
                        value={tr.qualification.mode}
                        onChange={(e) => {
                          const mode = e.target.value as EngineConfigRoot['transitions'][0]['qualification']['mode'];
                          setConfig((c) => ({
                            ...c,
                            transitions: c.transitions.map((t, i) =>
                              i === idx ? { ...t, qualification: { ...t.qualification, mode } } : t,
                            ),
                          }));
                        }}
                      >
                        <option value="top_n">Top N</option>
                        <option value="top_n_per_group">Top N je Gruppe</option>
                        <option value="advance_all_1to1">1:1 alle weiter</option>
                      </select>
                      {tr.qualification.mode === 'top_n' && (
                        <input
                          type="number"
                          min={1}
                          className="ev2-input max-w-[100px]"
                          value={tr.qualification.slots || 8}
                          onChange={(e) =>
                            setConfig((c) => ({
                              ...c,
                              transitions: c.transitions.map((t, i) =>
                                i === idx
                                  ? { ...t, qualification: { ...t.qualification, slots: Number(e.target.value) || 1 } }
                                  : t,
                              ),
                            }))
                          }
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {phases.map((p) => (
                <div key={p.id} className="ev2-card p-4 space-y-3">
                  <div className="flex justify-between">
                    <h3 className="font-bold uppercase italic">{p.label}</h3>
                    <button type="button" onClick={() => removePhase(p.id)} disabled={phases.length <= 1}>
                      Entfernen
                    </button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    <label className="text-sm">
                      Modus
                      <select className="ev2-input mt-1" value={p.cells.mode.block} onChange={(e) => applyBlock(p.id, 'mode', e.target.value)}>
                        {MODE_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>{b.label}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-sm">
                      Auslosung
                      <select className="ev2-input mt-1" value={p.cells.draw.block} onChange={(e) => applyBlock(p.id, 'draw', e.target.value)}>
                        {DRAW_BLOCKS.map((b) => (
                          <option key={b.id} value={b.id}>{b.label}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <div className="text-sm text-[var(--ev2-muted)]">Wertung: {cellLabel(p, 'scoring')}</div>
                  <div className="flex flex-wrap gap-1">
                    {paletteFor(p, 'scoring').map((b) => (
                      <button key={b.id} type="button" className={`ev2-chip ${p.cells.scoring.blocks.includes(b.id) ? 'active' : ''}`} onClick={() => applyBlock(p.id, 'scoring', b.id)}>
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div role="alert" className="rounded border border-[#FF2E88] bg-[#FF2E88]/20 p-3 text-sm">
              {error}
            </div>
          )}

          <button type="submit" className="ev2-btn ev2-btn-primary" disabled={loading}>
            {loading ? 'Speichern…' : 'Turnier anlegen'}
          </button>
        </form>
      </div>
    </div>
  );
}
