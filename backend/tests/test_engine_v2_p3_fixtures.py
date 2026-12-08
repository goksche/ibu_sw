"""P3 fixtures: Multi-Phase Quali/Transitions, Tie-Break, Decision, KO-Bausteine."""
from __future__ import annotations

import pytest

from app.core.engine_v2 import (
    EngineV2ValidationError,
    mirror_config_to_legacy_fields,
    validate_engine_config,
)
from app.services.engine_v2_ranking import _map_tie_break_rules, rank_group_from_matches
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
    assert legacy["league_scoring_system"] == "difference"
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
    matches = [
        {"player1_id": 1, "player2_id": 2, "score1": 2, "score2": 1, "is_decision_match": False},
        {"player1_id": 2, "player2_id": 3, "score1": 5, "score2": 0, "is_decision_match": False},
        {"player1_id": 3, "player2_id": 1, "score1": 1, "score2": 0, "is_decision_match": False},
    ]
    participants = [1, 2, 3]
    by_legs = rank_group_from_matches(
        matches, participants, scoring_block="points", tie_break_order=["legs", "wins"]
    )
    assert by_legs[0] == 2

    matches_w = [
        {"player1_id": 1, "player2_id": 2, "score1": 1, "score2": 0, "is_decision_match": False},
        {"player1_id": 1, "player2_id": 3, "score1": 1, "score2": 0, "is_decision_match": False},
        {"player1_id": 2, "player2_id": 3, "score1": 1, "score2": 0, "is_decision_match": False},
    ]
    ranked_wins = rank_group_from_matches(
        matches_w,
        [1, 2, 3],
        scoring_block="points",
        tie_break_order=["wins", "legs"],
        point_awards={"win": 0, "draw": 0, "loss": 0},
    )
    assert ranked_wins == [1, 2, 3]


def test_p3_legs_scoring_uses_difference_system():
    participants = [10, 20]
    matches = [
        {"player1_id": 10, "player2_id": 20, "score1": 1, "score2": 0, "is_decision_match": False},
        {"player1_id": 10, "player2_id": 20, "score1": 1, "score2": 0, "is_decision_match": False},
        {"player1_id": 20, "player2_id": 10, "score1": 10, "score2": 0, "is_decision_match": False},
    ]
    by_points = rank_group_from_matches(
        matches, participants, scoring_block="points", tie_break_order=["wins"]
    )
    assert by_points[0] == 10
    by_legs = rank_group_from_matches(
        matches, participants, scoring_block="legs", tie_break_order=["wins"]
    )
    assert by_legs[0] == 20
    assert by_legs != by_points


def test_p3_decision_match_ranks_over_id_fallback():
    participants = [1, 2]
    regular = [
        {"player1_id": 1, "player2_id": 2, "score1": 2, "score2": 2, "is_decision_match": False},
    ]
    without_dm = rank_group_from_matches(
        regular, participants, scoring_block="points", tie_break_order=["wins", "decision_match"]
    )
    assert without_dm[0] == 1
    with_dm = rank_group_from_matches(
        regular
        + [{"player1_id": 1, "player2_id": 2, "score1": 1, "score2": 5, "is_decision_match": True}],
        participants,
        scoring_block="points",
        tie_break_order=["wins", "decision_match"],
    )
    assert with_dm[0] == 2


def test_p3_decision_excluded_from_direct_encounter():
    participants = [1, 2]
    regular = [
        {"player1_id": 1, "player2_id": 2, "score1": 1, "score2": 0, "is_decision_match": False},
    ]
    with_dm = regular + [
        {"player1_id": 1, "player2_id": 2, "score1": 0, "score2": 9, "is_decision_match": True},
    ]
    a = rank_group_from_matches(
        regular, participants, scoring_block="points", tie_break_order=["direct_encounter"]
    )
    b = rank_group_from_matches(
        with_dm, participants, scoring_block="points", tie_break_order=["direct_encounter"]
    )
    assert a == b == [1, 2]


def test_p3_removed_player_matches_filtered():
    participants = [1, 2]
    matches = [
        {"player1_id": 1, "player2_id": 2, "score1": 1, "score2": 0, "is_decision_match": False},
        {"player1_id": 1, "player2_id": 99, "score1": 5, "score2": 0, "is_decision_match": False},
    ]
    ranked = rank_group_from_matches(
        matches, participants, scoring_block="points", tie_break_order=["wins"]
    )
    assert ranked[0] == 1


def test_p3_custom_point_awards():
    participants = [1, 2]
    matches = [
        {"player1_id": 1, "player2_id": 2, "score1": 0, "score2": 0, "is_decision_match": False},
        {"player1_id": 2, "player2_id": 1, "score1": 1, "score2": 0, "is_decision_match": False},
    ]
    ranked = rank_group_from_matches(
        matches,
        participants,
        scoring_block="points",
        tie_break_order=["wins"],
        point_awards={"win": 1, "draw": 5, "loss": 0},
    )
    # 1: draw5 + loss0 = 5; 2: draw5 + win1 = 6
    assert ranked[0] == 2


def test_p3_ko_single_match_bracket_fixture():
    ids = list(range(1, 9))
    matches = generate_ko_bracket_from_participants(
        participant_ids=ids, draw_method="full_random", ko_structure="single_elimination"
    )
    assert len(matches) >= 7
    assert all("round" in m and "match_no" in m for m in matches)


def test_p3_ko_winner_loser_bracket_fixture():
    ids = list(range(1, 9))
    matches = generate_double_elimination_bracket(participant_ids=ids, draw_method="full_random")
    assert len(matches) > 7
    types = {m.get("bracket_type") for m in matches}
    assert "winners" in types
    assert "losers" in types or "losers1" in types
    assert all(m.get("bracket_type") for m in matches)


def test_p3_ko_multi_match_aggregate_fixture():
    ids = list(range(1, 5))
    matches = generate_aggregate_ko_bracket(participant_ids=ids, draw_method="full_random")
    assert len(matches) == 6
    assert all(m.get("bracket_type") == "aggregate" for m in matches)
    assert len({m.get("round") for m in matches}) >= 2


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
