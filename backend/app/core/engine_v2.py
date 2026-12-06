"""Turnierengine v2 — Config-Validierung + Legacy-Spiegel (Contract)."""
from __future__ import annotations

from copy import deepcopy
from typing import Any, Dict, List, Optional, Tuple

SCHEMA_VERSION = "2.0.0-draft"

MODE_BLOCKS = {"league", "ko"}
DRAW_BLOCKS = {"random", "seeded_random", "manual"}
LEAGUE_SCORING = {"points", "legs"}
KO_SCORING = {"single_match", "winner_loser", "multi_match"}
TIE_BREAK_KEYS = {"wins", "legs", "direct_encounter", "decision_match"}
QUALI_MODES = {"top_n", "top_n_per_group", "advance_all_1to1", "custom"}


class EngineV2ValidationError(ValueError):
    def __init__(self, message: str, errors: Optional[List[str]] = None):
        super().__init__(message)
        self.errors = errors or [message]


def _err(errors: List[str], msg: str) -> None:
    errors.append(msg)


def validate_engine_config(config: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and normalize engine_config. Raises EngineV2ValidationError."""
    errors: List[str] = []
    if not isinstance(config, dict):
        raise EngineV2ValidationError("engine_config muss ein Objekt sein")

    out = deepcopy(config)
    out["engine_version"] = 2
    out["schema_version"] = out.get("schema_version") or SCHEMA_VERSION
    ui = out.get("ui_editor") or "workspace"
    if ui not in ("simple", "workspace"):
        _err(errors, "ui_editor muss simple|workspace sein")
    out["ui_editor"] = ui

    phases = out.get("phases")
    if not isinstance(phases, list) or len(phases) < 1:
        _err(errors, "Mindestens eine Phase erforderlich")
        raise EngineV2ValidationError("Ungültige engine_config", errors)

    phase_ids: List[str] = []
    orders: List[int] = []
    for i, phase in enumerate(phases):
        if not isinstance(phase, dict):
            _err(errors, f"Phase[{i}] ungültig")
            continue
        pid = phase.get("id") or f"phase_{i + 1}"
        phase["id"] = pid
        if pid in phase_ids:
            _err(errors, f"Doppelte phase.id: {pid}")
        phase_ids.append(pid)
        order = phase.get("order", i + 1)
        try:
            order = int(order)
        except (TypeError, ValueError):
            _err(errors, f"Phase {pid}: order ungültig")
            order = i + 1
        if order in orders:
            _err(errors, f"Phase {pid}: order {order} doppelt")
        orders.append(order)
        phase["order"] = order
        phase.setdefault("label", f"Runde {order}")

        cells = phase.get("cells") or {}
        mode_cell = cells.get("mode") or {}
        draw_cell = cells.get("draw") or {}
        scoring_cell = cells.get("scoring") or {}
        rules_cell = cells.get("rules")

        mode = mode_cell.get("block")
        if mode not in MODE_BLOCKS:
            _err(errors, f"Phase {pid}: mode.block muss league|ko sein")
        draw = draw_cell.get("block")
        if draw not in DRAW_BLOCKS:
            _err(errors, f"Phase {pid}: draw.block muss random|seeded_random|manual sein")

        blocks = scoring_cell.get("blocks")
        if not isinstance(blocks, list) or len(blocks) < 1:
            _err(errors, f"Phase {pid}: scoring.blocks darf nicht leer sein")
            blocks = []
        else:
            blocks = list(blocks)

        if mode == "league":
            if len(blocks) != 1 or blocks[0] not in LEAGUE_SCORING:
                _err(errors, f"Phase {pid}: Liga-Wertung genau points|legs")
            if not isinstance(rules_cell, dict):
                rules_cell = {"tie_break_order": ["wins", "legs", "direct_encounter"]}
            order_tb = rules_cell.get("tie_break_order") or []
            if not isinstance(order_tb, list) or len(order_tb) < 1:
                _err(errors, f"Phase {pid}: tie_break_order erforderlich")
            else:
                seen = set()
                for key in order_tb:
                    if key not in TIE_BREAK_KEYS:
                        _err(errors, f"Phase {pid}: ungültiger Tie-Break-Key {key}")
                    if key in seen:
                        _err(errors, f"Phase {pid}: doppelter Tie-Break-Key {key}")
                    seen.add(key)
            cells["rules"] = {"tie_break_order": order_tb}
            structure = phase.get("structure") or {}
            gc = structure.get("groups_count")
            try:
                gc_int = int(gc) if gc is not None else 0
            except (TypeError, ValueError):
                gc_int = 0
            if gc_int < 1:
                _err(errors, f"Phase {pid}: groups_count ≥ 1 erforderlich")
            structure["groups_count"] = gc_int
            structure.setdefault("participants_per_group", None)
            structure.setdefault("seeded_participant_ids", [])
            structure.setdefault("league_points_win", 3)
            structure.setdefault("league_points_draw", 1)
            structure.setdefault("league_points_loss", 0)
            phase["structure"] = structure
        elif mode == "ko":
            allowed_sets = [
                {"single_match"},
                {"winner_loser"},
                {"multi_match"},
                {"single_match", "multi_match"},
                {"winner_loser", "multi_match"},
            ]
            block_set = set(blocks)
            if block_set not in allowed_sets or not block_set.issubset(KO_SCORING):
                _err(
                    errors,
                    f"Phase {pid}: KO scoring.blocks ungültig (single_match|winner_loser|multi_match "
                    "+ optional multi_match-Kombi)",
                )
            cells["rules"] = None
            structure = phase.get("structure") or {}
            structure.setdefault("seeded_participant_ids", [])
            if "multi_match" in block_set:
                best_of = structure.get("best_of", 3)
                try:
                    best_of = int(best_of)
                except (TypeError, ValueError):
                    best_of = 3
                if best_of < 1 or best_of % 2 == 0:
                    _err(errors, f"Phase {pid}: best_of muss ungerade ≥ 1 sein")
                structure["best_of"] = best_of
            phase["structure"] = structure

        cells["mode"] = {"block": mode}
        cells["draw"] = {"block": draw}
        cells["scoring"] = {"blocks": blocks}
        phase["cells"] = cells

    phases_sorted = sorted(phases, key=lambda p: p.get("order", 0))
    out["phases"] = phases_sorted

    transitions = out.get("transitions") or []
    if not isinstance(transitions, list):
        _err(errors, "transitions muss Array sein")
        transitions = []

    if len(phases_sorted) >= 2 and len(transitions) < len(phases_sorted) - 1:
        _err(errors, "Mehrphasen: Transitionen für Kette erforderlich")

    id_set = set(phase_ids)
    for i, tr in enumerate(transitions):
        if not isinstance(tr, dict):
            _err(errors, f"Transition[{i}] ungültig")
            continue
        tr.setdefault("id", f"tr_{i + 1}")
        frm = tr.get("from_phase_id")
        to = tr.get("to_phase_id")
        if frm not in id_set or to not in id_set:
            _err(errors, f"Transition {tr.get('id')}: unbekannte Phase")
        if frm == to:
            _err(errors, f"Transition {tr.get('id')}: from==to")
        quali = tr.get("qualification") or {}
        qmode = quali.get("mode")
        if qmode not in QUALI_MODES:
            _err(errors, f"Transition {tr.get('id')}: qualification.mode ungültig")
        if qmode == "custom":
            _err(errors, f"Transition {tr.get('id')}: custom Quali nicht im Offline-MVP")
        if qmode == "top_n":
            slots = quali.get("slots")
            try:
                if int(slots) < 1:
                    raise ValueError()
            except (TypeError, ValueError):
                _err(errors, f"Transition {tr.get('id')}: slots ≥ 1")
        if qmode == "top_n_per_group":
            try:
                if int(quali.get("per_group") or 0) < 1:
                    raise ValueError()
            except (TypeError, ValueError):
                _err(errors, f"Transition {tr.get('id')}: per_group ≥ 1")
        quali.setdefault("eliminate_others", True)
        tr["qualification"] = quali

    # MVP: lineare Kette — jede Phase außer erster genau eine eingehende Transition
    if len(phases_sorted) > 1:
        incoming = {p["id"]: 0 for p in phases_sorted}
        for tr in transitions:
            to = tr.get("to_phase_id")
            if to in incoming:
                incoming[to] += 1
        first_id = phases_sorted[0]["id"]
        for pid, count in incoming.items():
            if pid == first_id:
                if count != 0:
                    _err(errors, "Erste Phase darf keine eingehende Transition haben")
            elif count != 1:
                _err(errors, f"Phase {pid}: genau eine eingehende Transition (Kette), hat {count}")

    out["transitions"] = transitions
    out.setdefault("meta", {})

    if errors:
        raise EngineV2ValidationError("engine_config Validierung fehlgeschlagen", errors)
    return out


def mirror_config_to_legacy_fields(config: Dict[str, Any]) -> Dict[str, Any]:
    """Map first-pass phases onto legacy Tournament columns for existing generators."""
    phases = sorted(config.get("phases") or [], key=lambda p: p.get("order", 0))
    has_league = any((p.get("cells") or {}).get("mode", {}).get("block") == "league" for p in phases)
    has_ko = any((p.get("cells") or {}).get("mode", {}).get("block") == "ko" for p in phases)

    if has_league and has_ko:
        mode = "combined"
    elif has_ko:
        mode = "knockout"
    else:
        mode = "round_robin"

    fields: Dict[str, Any] = {
        "mode": mode,
        "has_group_phase": has_league,
        "has_ko_phase": has_ko,
        "league_variant": "classic",
        "league_rounds_multiplier": 1,
        "groups_count": 0,
        "group_distribution": "random",
        "ko_structure": None,
        "ko_draw_method": None,
        "league_scoring_system": None,
        "tie_breaking_rules": None,
        "seeded_participant_ids": [],
    }

    for phase in phases:
        cells = phase.get("cells") or {}
        mode_b = (cells.get("mode") or {}).get("block")
        draw_b = (cells.get("draw") or {}).get("block")
        scoring_blocks = (cells.get("scoring") or {}).get("blocks") or []
        structure = phase.get("structure") or {}
        rules = cells.get("rules") or {}

        if draw_b == "manual":
            dist = "manual"
            ko_draw = "manual"
        elif draw_b == "seeded_random":
            dist = "seeded"
            ko_draw = "overall_seeding"
        else:
            dist = "random"
            ko_draw = "full_random"

        if mode_b == "league":
            fields["groups_count"] = int(structure.get("groups_count") or 1)
            fields["group_distribution"] = dist
            fields["participants_per_group"] = structure.get("participants_per_group")
            fields["seeded_participant_ids"] = structure.get("seeded_participant_ids") or []
            # legs → difference (Scores = Legs); points → points
            if "legs" in scoring_blocks:
                fields["league_scoring_system"] = "difference"
            else:
                fields["league_scoring_system"] = "points"
            tb = rules.get("tie_break_order") or ["wins", "legs", "direct_encounter"]
            # Map contract 'legs' tie-break to legacy-friendly list (keep 'legs' for v2 tables)
            fields["tie_breaking_rules"] = tb

        if mode_b == "ko":
            fields["ko_draw_method"] = ko_draw
            if "winner_loser" in scoring_blocks:
                fields["ko_structure"] = "double_elimination"
            elif "multi_match" in scoring_blocks and "single_match" not in scoring_blocks and "winner_loser" not in scoring_blocks:
                fields["ko_structure"] = "aggregate_ko"
            else:
                fields["ko_structure"] = "single_elimination"
            if structure.get("start_size"):
                fields["ko_first_round_size"] = structure.get("start_size")
            if structure.get("seeded_participant_ids"):
                fields["seeded_participant_ids"] = structure.get("seeded_participant_ids")

    return fields


def get_phase(config: Dict[str, Any], phase_id: str) -> Optional[Dict[str, Any]]:
    for phase in config.get("phases") or []:
        if phase.get("id") == phase_id:
            return phase
    return None


def next_transition(config: Dict[str, Any], from_phase_id: str) -> Optional[Dict[str, Any]]:
    for tr in config.get("transitions") or []:
        if tr.get("from_phase_id") == from_phase_id:
            return tr
    return None
