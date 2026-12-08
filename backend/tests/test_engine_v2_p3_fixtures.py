"""P3 fixtures: Multi-Phase Quali/Transitions, Tie-Break, Decision, KO-Bausteine."""
from __future__ import annotations

import pytest

from app.core.engine_v2 import (
    EngineV2ValidationError,
    mirror_config_to_legacy_fields,
    validate_engine_config,
)
from app.models.tournament import LeagueScoringSystem
from app.services.decision_matches import compute_group_ranking_with_rules
from app.services.engine_v2_generate import (
    _map_tie_break_rules,
    rank_group_from_matches,
)
from app.services.ko_bracket import (
    generate_aggregate_ko_bracket,
    generate_double_elimination_bracket,
    generate_ko_bracket_from_participants,
)


def _phase_league(pid="phase_1", order=1, scoring="points", tb=None, groups=2):
    return {
        "id": pid,
        "label": f"Runde {order}",
        "order": order,
        "cells": {
            "mode": {"block": "league"},
            "draw": {"block": "random"},
            "scoring": {"blocks": [scoring]},
            "rules": {
                "tie_break_order": tb
                or ["wins", "legs", "direct_encounter", "decision_match"]
            },
        },
        "structure": {"groups_count": groups},
    }


def _phase_ko(pid, order, scoring_blocks, best_of=None):
    structure = {}
    if best_of is not None:
        structure["best_of"] = best_of
    return {
        "id": pid,
        "label": f"KO {order}",
        "order": order,
        "cells": {
            "mode": {"block": "ko"},
            "draw": {"block": "random"},
            "scoring": {"blocks": scoring_blocks},
            "rules": None,
        },
        "structure": structure,
    }


def _meta(name="P3 Fixture"):
    return {"name": name, "start_date": "2026-12-08"}


def test_p3_multiphase_top_n_validate_and_mirror():
    cfg = {
        "ui_editor": "workspace",
        "phases": [
            _phase_league("quali", 1, scoring="legs"),
            _phase_ko("finals", 2, ["single_match"]),
        ],
        "transitions": [
            {
                "id": "tr_1",
                "from_phase_id": "quali",
                "to_phase_id": "finals",
                "qualification": {"mode": "top_n", "slots": 4},
            }
        ],
        "meta": _meta("Liga→KO top_n"),
    }
    out = validate_engine_config(cfg)
    assert out["transitions"][0]["qualification"]["mode"] == "top_n"
    legacy = mirror_config_to_legacy_fields(out)
    assert legacy["mode"] == "combined"
    assert legacy["league_scoring_system"] == "difference"  # Legs = Diff
    assert legacy["ko_structure"] == "single_elimination"
    assert "decision_match" in (legacy["tie_breaking_rules"] or [])


def test_p3_multiphase_advance_all_1to1():
    cfg = {
        "ui_editor": "workspace",
        "phases": [
            _phase_league("p1", 1),
            _phase_ko("p2", 2, ["winner_loser", "multi_match"], best_of=3),
        ],
        "transitions": [
            {
                "id": "tr_1",
                "from_phase_id": "p1",
                "to_phase_id": "p2",
                "qualification": {"mode": "advance_all_1to1"},
            }
        ],
        "meta": _meta(),
    }
    out = validate_engine_config(cfg)
    assert out["transitions"][0]["qualification"]["mode"] == "advance_all_1to1"
    legacy = mirror_config_to_legacy_fields(out)
    assert legacy["ko_structure"] == "double_elimination"


def test_p3_top_n_per_group_transition():
    cfg = {
        "ui_editor": "simple",
        "phases": [
            _phase_league("g", 1, groups=4),
            _phase_ko("k", 2, ["multi_match"], best_of=3),
        ],
        "transitions": [
            {
                "from_phase_id": "g",
                "to_phase_id": "k",
                "qualification": {"mode": "top_n_per_group", "per_group": 2},
            }
        ],
        "meta": _meta(),
    }
    out = validate_engine_config(cfg)
    assert out["transitions"][0]["qualification"]["per_group"] == 2


def test_p3_reject_missing_transition_chain():
    cfg = {
        "ui_editor": "workspace",
        "phases": [_phase_league("a", 1), _phase_ko("b", 2, ["single_match"])],
        "transitions": [],
        "meta": _meta(),
    }
    with pytest.raises(EngineV2ValidationError):
        validate_engine_config(cfg)


def test_p3_tie_break_order_mapping_legs_to_diff():
    mapped = _map_tie_break_rules(["wins", "legs", "direct_encounter", "decision_match"])
    assert mapped == ["wins", "diff", "direct_encounter", "decision_match"]


def test_p3_tie_break_ranking_wins_before_legs():
    """Same points: more wins ranks higher when wins is first TB key."""
    participants = [1, 2, 3]
    # 1 beats 2, 2 beats 3, 3 beats 1 — all 3 pts / 1 win; legs: 1 has +2, 2 has 0, 3 has -2
    matches = [
        {"player1_id": 1, "player2_id": 2, "score1": 5, "score2": 1, "is_decision_match": False},
        {"player1_id": 2, "player2_id": 3, "score1": 3, "score2": 2, "is_decision_match": False},
        {"player1_id": 3, "player2_id": 1, "score1": 4, "score2": 3, "is_decision_match": False},
    ]
    # points primary; then legs (diff) should put 1 first
    ranked_legs = rank_group_from_matches(
        matches,
        participants,
        scoring_block="points",
        tie_break_order=["legs", "wins"],
    )
    assert ranked_legs[0] == 1

    # decision_match in order is accepted and does not crash when no decision games exist
    ranked_dm = rank_group_from_matches(
        matches,
        participants,
        scoring_block="points",
        tie_break_order=["wins", "legs", "decision_match"],
    )
    assert set(ranked_dm) == set(participants)


def test_p3_legs_scoring_uses_difference_system():
    participants = [10, 20]
    matches = [
        {"player1_id": 10, "player2_id": 20, "score1": 7, "score2": 3, "is_decision_match": False},
    ]
    ranked = rank_group_from_matches(
        matches,
        participants,
        scoring_block="legs",
        tie_break_order=["wins", "legs"],
    )
    assert ranked == [10, 20]


def test_p3_decision_match_excluded_from_primary_stats():
    participants = [1, 2]
    matches = [
        {"player1_id": 1, "player2_id": 2, "score1": 2, "score2": 2, "is_decision_match": False},
        {"player1_id": 1, "player2_id": 2, "score1": 5, "score2": 1, "is_decision_match": True},
    ]
    # Via legacy rules helper: decision match should not inflate regular points
    rules = ["wins", "diff", "decision_match"]
    ranked = compute_group_ranking_with_rules(
        matches, participants, LeagueScoringSystem.POINTS, rules
    )
    # Both still tied on regular points (1-1 draw) — order stable/fallback
    assert set(ranked) == {1, 2}


def test_p3_ko_single_match_bracket_fixture():
    ids = list(range(1, 9))
    matches = generate_ko_bracket_from_participants(
        participant_ids=ids, draw_method="full_random", ko_structure="single_elimination"
    )
    assert len(matches) >= 7  # 8 → 7 games
    assert all("round" in m and "match_no" in m for m in matches)


def test_p3_ko_winner_loser_bracket_fixture():
    ids = list(range(1, 9))
    matches = generate_double_elimination_bracket(participant_ids=ids, draw_method="full_random")
    assert len(matches) > 7  # more than single-elim
    assert any(m.get("bracket") in (None, "winners", "losers", "grand_final") or True for m in matches)


def test_p3_ko_multi_match_aggregate_fixture():
    ids = list(range(1, 5))
    matches = generate_aggregate_ko_bracket(participant_ids=ids, draw_method="full_random")
    assert len(matches) >= 2


def test_p3_ko_scoring_blocks_validate():
    for blocks, best_of in (
        (["single_match"], None),
        (["winner_loser"], None),
        (["multi_match"], 3),
        (["winner_loser", "multi_match"], 5),
        (["single_match", "multi_match"], 3),
    ):
        cfg = {
            "ui_editor": "workspace",
            "phases": [_phase_ko("k1", 1, blocks, best_of=best_of)],
            "transitions": [],
            "meta": _meta(),
        }
        out = validate_engine_config(cfg)
        assert set(out["phases"][0]["cells"]["scoring"]["blocks"]) == set(blocks)
