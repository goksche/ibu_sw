"""DB/API E2E: Decision matches + Transitions (top_n / advance_all_1to1) via Generate."""
from __future__ import annotations

from datetime import date

import pytest

from app.core.engine_v2 import mirror_config_to_legacy_fields, validate_engine_config
from app.models.group import Group, GroupParticipant
from app.models.match import GroupMatch, KnockoutMatch
from app.models.participant import Participant, TournamentParticipant
from app.models.tournament import (
    KODrawMethod,
    KOStructure,
    LeagueScoringSystem,
    LeagueVariant,
    Tournament,
    TournamentMode,
    TournamentStatus,
)
from app.services.engine_v2_generate import generate_next


DECISION_TB = ["wins", "legs", "direct_encounter", "decision_match"]


def _phase_league(pid="quali", order=1, groups=1, tb=None):
    return {
        "id": pid,
        "label": "Quali",
        "order": order,
        "cells": {
            "mode": {"block": "league"},
            "draw": {"block": "random"},
            "scoring": {"blocks": ["points"]},
            "rules": {"tie_break_order": tb or list(DECISION_TB)},
        },
        "structure": {"groups_count": groups},
    }


def _phase_ko(pid, order, scoring_blocks, best_of=None):
    structure = {}
    if best_of is not None:
        structure["best_of"] = best_of
    return {
        "id": pid,
        "label": "Finals",
        "order": order,
        "cells": {
            "mode": {"block": "ko"},
            "draw": {"block": "random"},
            "scoring": {"blocks": scoring_blocks},
            "rules": None,
        },
        "structure": structure,
    }


def _build_tournament(db, *, name: str, config: dict, participant_count: int) -> Tournament:
    normalized = validate_engine_config(config)
    legacy = mirror_config_to_legacy_fields(normalized)
    t = Tournament(
        name=name,
        start_date=date(2026, 12, 8),
        mode=TournamentMode(legacy["mode"]),
        status=TournamentStatus.PLANNED,
        has_group_phase=bool(legacy.get("has_group_phase")),
        has_ko_phase=bool(legacy.get("has_ko_phase")),
        groups_count=int(legacy.get("groups_count") or 0),
        group_distribution=legacy.get("group_distribution") or "random",
        ko_structure=KOStructure(legacy["ko_structure"]) if legacy.get("ko_structure") else None,
        ko_draw_method=KODrawMethod(legacy["ko_draw_method"]) if legacy.get("ko_draw_method") else None,
        league_scoring_system=(
            LeagueScoringSystem(legacy["league_scoring_system"])
            if legacy.get("league_scoring_system")
            else None
        ),
        tie_breaking_rules=legacy.get("tie_breaking_rules"),
        league_variant=LeagueVariant.CLASSIC,
        engine_version=2,
        engine_config=normalized,
        show_matches=True,
        show_tables=True,
        visibility="public",
    )
    db.add(t)
    db.flush()

    participants = []
    for i in range(participant_count):
        p = Participant(
            first_name=f"E2E{i+1}",
            last_name=name[:20],
            nickname=f"{name}-{i+1}",
        )
        db.add(p)
        participants.append(p)
    db.flush()
    for p in participants:
        db.add(TournamentParticipant(tournament_id=t.id, participant_id=p.id))
    db.commit()
    db.refresh(t)
    return t


def _cleanup_tournament(db, tournament_id: int):
    tp_ids = [
        r.participant_id
        for r in db.query(TournamentParticipant)
        .filter(TournamentParticipant.tournament_id == tournament_id)
        .all()
    ]
    db.query(KnockoutMatch).filter(KnockoutMatch.tournament_id == tournament_id).delete(
        synchronize_session=False
    )
    db.query(GroupMatch).filter(GroupMatch.tournament_id == tournament_id).delete(
        synchronize_session=False
    )
    group_ids = [g.id for g in db.query(Group).filter(Group.tournament_id == tournament_id).all()]
    if group_ids:
        db.query(GroupParticipant).filter(GroupParticipant.group_id.in_(group_ids)).delete(
            synchronize_session=False
        )
    db.query(Group).filter(Group.tournament_id == tournament_id).delete(synchronize_session=False)
    db.query(TournamentParticipant).filter(
        TournamentParticipant.tournament_id == tournament_id
    ).delete(synchronize_session=False)
    db.query(Tournament).filter(Tournament.id == tournament_id).delete(synchronize_session=False)
    if tp_ids:
        db.query(Participant).filter(Participant.id.in_(tp_ids)).delete(synchronize_session=False)
    db.commit()


def _complete_group_with_decision_tie(db, tournament: Tournament):
    """
    3 players, 1 group:
    A clear 1st; B/C tied on points/wins/legs/direct_encounter → decision decides 2nd.
    Returns (first_id, decision_winner_id, decision_loser_id, group_id).
    """
    group = db.query(Group).filter(Group.tournament_id == tournament.id).one()
    members = [
        gp.participant_id
        for gp in db.query(GroupParticipant).filter(GroupParticipant.group_id == group.id).all()
    ]
    assert len(members) == 3
    a, b, c = sorted(members)

    matches = (
        db.query(GroupMatch)
        .filter(
            GroupMatch.tournament_id == tournament.id,
            GroupMatch.group_id == group.id,
            GroupMatch.is_decision_match.is_(False),
        )
        .all()
    )
    assert len(matches) == 3

    def _set(m: GroupMatch, winner: int, loser: int, s_w=1, s_l=0):
        if m.player1_id == winner and m.player2_id == loser:
            m.score1, m.score2 = s_w, s_l
        elif m.player1_id == loser and m.player2_id == winner:
            m.score1, m.score2 = s_l, s_w
        else:
            raise AssertionError(f"Match {m.id} is not {winner} vs {loser}")

    for m in matches:
        pair = {m.player1_id, m.player2_id}
        if pair == {a, b}:
            _set(m, a, b)
        elif pair == {a, c}:
            _set(m, a, c)
        elif pair == {b, c}:
            m.score1, m.score2 = 0, 0  # draw → B/C remain tied
        else:
            raise AssertionError(pair)

    # Decision: higher-id (c) beats lower-id (b) so ranking diverges from id fallback.
    max_round = max(m.round for m in matches)
    max_no = max(m.match_no for m in matches)
    dm = GroupMatch(
        tournament_id=tournament.id,
        group_id=group.id,
        round=max_round + 1,
        match_no=max_no + 1,
        player1_id=b,
        player2_id=c,
        score1=0,
        score2=1,
        is_decision_match=True,
    )
    db.add(dm)
    db.commit()
    return a, c, b, group.id


def test_e2e_decision_top_n_generate_next_api(db_session, api_client):
    """Decision result flips 2nd place; top_n+generate-next selects decision winner."""
    cfg = {
        "ui_editor": "workspace",
        "phases": [
            _phase_league("quali", 1, groups=1),
            _phase_ko("finals", 2, ["single_match"]),
        ],
        "transitions": [
            {
                "id": "tr_top_n",
                "from_phase_id": "quali",
                "to_phase_id": "finals",
                "qualification": {"mode": "top_n", "slots": 2},
            }
        ],
        "meta": {"name": "E2E Decision top_n", "start_date": "2026-12-08"},
    }
    t = _build_tournament(db_session, name="e2e_dec_topn", config=cfg, participant_count=3)
    tid = t.id
    try:
        r1 = api_client.post(f"/api/v1/tournaments/{tid}/generate-next")
        assert r1.status_code == 200, r1.text
        body1 = r1.json()
        assert body1.get("phase_id") == "quali"
        assert body1.get("matches_created", 0) >= 3

        db_session.expire_all()
        t = db_session.query(Tournament).filter(Tournament.id == tid).one()
        first, decision_winner, decision_loser, _ = _complete_group_with_decision_tie(db_session, t)

        r2 = api_client.post(f"/api/v1/tournaments/{tid}/generate-next")
        assert r2.status_code == 200, r2.text
        body2 = r2.json()
        assert body2.get("phase_id") == "finals"
        assert body2.get("matches_created", 0) >= 1

        db_session.expire_all()
        t = db_session.query(Tournament).filter(Tournament.id == tid).one()
        runtime = (t.engine_config or {}).get("runtime") or {}
        qualified = runtime.get("qualified_for_finals") or []
        assert qualified == [first, decision_winner]
        assert decision_loser not in qualified
        assert decision_winner in qualified

        ko = db_session.query(KnockoutMatch).filter(KnockoutMatch.tournament_id == tid).all()
        ko_players = {m.player1_id for m in ko} | {m.player2_id for m in ko}
        assert first in ko_players
        assert decision_winner in ko_players
        assert decision_loser not in ko_players
    finally:
        _cleanup_tournament(db_session, tid)


def test_e2e_advance_all_1to1_generate_next_api(db_session, api_client):
    """advance_all_1to1 keeps W/L + multi_match KO blocks and advances everyone."""
    cfg = {
        "ui_editor": "workspace",
        "phases": [
            _phase_league("p1", 1, groups=1),
            _phase_ko("p2", 2, ["winner_loser", "multi_match"], best_of=3),
        ],
        "transitions": [
            {
                "id": "tr_all",
                "from_phase_id": "p1",
                "to_phase_id": "p2",
                "qualification": {"mode": "advance_all_1to1"},
            }
        ],
        "meta": {"name": "E2E advance_all", "start_date": "2026-12-08"},
    }
    t = _build_tournament(db_session, name="e2e_adv_all", config=cfg, participant_count=4)
    tid = t.id
    try:
        r1 = api_client.post(f"/api/v1/tournaments/{tid}/generate-next")
        assert r1.status_code == 200, r1.text
        assert r1.json().get("phase_id") == "p1"

        db_session.expire_all()
        matches = (
            db_session.query(GroupMatch)
            .filter(GroupMatch.tournament_id == tid, GroupMatch.is_decision_match.is_(False))
            .all()
        )
        assert matches
        for m in matches:
            m.score1, m.score2 = 1, 0
        db_session.commit()

        all_ids = sorted(
            r.participant_id
            for r in db_session.query(TournamentParticipant)
            .filter(TournamentParticipant.tournament_id == tid)
            .all()
        )

        r2 = api_client.post(f"/api/v1/tournaments/{tid}/generate-next")
        assert r2.status_code == 200, r2.text
        body2 = r2.json()
        assert body2.get("phase_id") == "p2"
        assert body2.get("kind") == "winner_loser"
        assert body2.get("matches_created", 0) > 0

        db_session.expire_all()
        t = db_session.query(Tournament).filter(Tournament.id == tid).one()
        runtime = (t.engine_config or {}).get("runtime") or {}
        qualified = runtime.get("qualified_for_p2") or []
        assert sorted(qualified) == all_ids

        # Contract: W/L + multi_match remain on KO phase config after generate
        ko_phase = next(p for p in t.engine_config["phases"] if p["id"] == "p2")
        assert set(ko_phase["cells"]["scoring"]["blocks"]) == {"winner_loser", "multi_match"}
    finally:
        _cleanup_tournament(db_session, tid)


def test_e2e_apply_transition_endpoint_uses_decision(db_session, api_client):
    """Explicit /transitions/{id}/apply respects decision_match key from P3 fixtures."""
    cfg = {
        "ui_editor": "workspace",
        "phases": [
            _phase_league("quali", 1, groups=1),
            _phase_ko("finals", 2, ["multi_match"], best_of=3),
        ],
        "transitions": [
            {
                "id": "tr_top_n",
                "from_phase_id": "quali",
                "to_phase_id": "finals",
                "qualification": {"mode": "top_n", "slots": 2},
            }
        ],
        "meta": {"name": "E2E apply transition", "start_date": "2026-12-08"},
    }
    t = _build_tournament(db_session, name="e2e_apply_tr", config=cfg, participant_count=3)
    tid = t.id
    try:
        # Service generate for league (same code path as API) then apply via HTTP.
        gen = generate_next(db_session, t)
        assert gen.get("phase_id") == "quali"
        db_session.expire_all()
        t = db_session.query(Tournament).filter(Tournament.id == tid).one()
        first, decision_winner, decision_loser, _ = _complete_group_with_decision_tie(db_session, t)

        resp = api_client.post(f"/api/v1/tournaments/{tid}/transitions/tr_top_n/apply")
        assert resp.status_code == 200, resp.text
        payload = resp.json()
        assert payload["qualified_count"] == 2
        assert payload["qualified_ids"] == [first, decision_winner]
        assert decision_loser not in payload["qualified_ids"]
        assert "decision_match" in (
            ((t.engine_config["phases"][0].get("cells") or {}).get("rules") or {}).get(
                "tie_break_order"
            )
            or []
        )
    finally:
        _cleanup_tournament(db_session, tid)
