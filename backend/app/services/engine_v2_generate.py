"""Orchestrierung Generierung für Engine v2 — nutzt bestehende Services."""
from __future__ import annotations

import random
from typing import Any, Dict, List, Optional, Tuple

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.engine_v2 import get_phase, next_transition
from app.models.group import Group, GroupParticipant
from app.models.match import GroupMatch, KnockoutMatch
from app.models.participant import TournamentParticipant
from app.models.tournament import LeagueScoringSystem, Tournament
from app.services.decision_matches import compute_group_ranking_with_rules
from app.services.ko_bracket import (
    generate_aggregate_ko_bracket,
    generate_double_elimination_bracket,
    generate_ko_bracket_from_participants,
)
from app.services.round_robin import generate_round_robin_rounds


def _map_tie_break_rules(tie_break_order: Optional[List[str]]) -> List[str]:
    """Map engine-v2 tie_break keys (legs) onto decision_matches rule keys (diff)."""
    mapped: List[str] = []
    for key in tie_break_order or []:
        if key == "legs":
            mapped.append("diff")
        else:
            mapped.append(key)
    return mapped


def rank_group_from_matches(
    matches: List[Dict[str, Any]],
    participant_ids: List[int],
    scoring_block: str = "points",
    tie_break_order: Optional[List[str]] = None,
) -> List[int]:
    """Pure ranking helper for fixtures/tests and qualification standings."""
    scoring = (
        LeagueScoringSystem.DIFFERENCE
        if scoring_block == "legs"
        else LeagueScoringSystem.POINTS
    )
    rules = _map_tie_break_rules(tie_break_order or ["wins", "legs", "direct_encounter"])
    return compute_group_ranking_with_rules(matches, participant_ids, scoring, rules)


def _participant_ids(db: Session, tournament_id: int) -> List[int]:
    rows = (
        db.query(TournamentParticipant)
        .filter(TournamentParticipant.tournament_id == tournament_id)
        .all()
    )
    return [r.participant_id for r in rows]


def _distribute(ids: List[int], num_groups: int, method: str, seeded: Optional[List[int]]) -> List[List[int]]:
    pool = list(ids)
    if method == "seeded" and seeded:
        # Seeded first, then shuffle rest
        seeded_set = [s for s in seeded if s in pool]
        rest = [p for p in pool if p not in seeded_set]
        random.shuffle(rest)
        ordered = seeded_set + rest
    elif method == "manual":
        # Empty groups — UI fills later
        return [[] for _ in range(num_groups)]
    else:
        random.shuffle(pool)
        ordered = pool

    groups: List[List[int]] = [[] for _ in range(num_groups)]
    for i, pid in enumerate(ordered):
        groups[i % num_groups].append(pid)
    return groups


def generate_league_phase(db: Session, tournament: Tournament, phase: Dict[str, Any]) -> Dict[str, Any]:
    cells = phase.get("cells") or {}
    draw = (cells.get("draw") or {}).get("block")
    structure = phase.get("structure") or {}
    num_groups = int(structure.get("groups_count") or 1)
    participant_ids = _participant_ids(db, tournament.id)
    if not participant_ids:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Keine Teilnehmer registriert")

    method = "manual" if draw == "manual" else ("seeded" if draw == "seeded_random" else "random")
    if method == "manual":
        return {
            "message": "Manuelle Auslosung — Gruppen bitte manuell befüllen",
            "draw": draw,
            "groups_created": 0,
            "matches_created": 0,
            "manual": True,
        }

    # Clear existing groups/matches
    db.query(GroupMatch).filter(GroupMatch.tournament_id == tournament.id).delete()
    group_ids = [g.id for g in db.query(Group).filter(Group.tournament_id == tournament.id).all()]
    if group_ids:
        db.query(GroupParticipant).filter(GroupParticipant.group_id.in_(group_ids)).delete(synchronize_session=False)
    db.query(Group).filter(Group.tournament_id == tournament.id).delete()
    db.commit()

    seeded = structure.get("seeded_participant_ids") or tournament.seeded_participant_ids or []
    distributed = _distribute(participant_ids, num_groups, method, seeded)

    created_groups = []
    for idx, members in enumerate(distributed):
        g = Group(tournament_id=tournament.id, name=f"Gruppe {chr(65 + idx)}")
        db.add(g)
        db.flush()
        for pid in members:
            db.add(GroupParticipant(group_id=g.id, participant_id=pid))
        created_groups.append(g)
    db.commit()

    # Round robin
    total_matches = 0
    for g in created_groups:
        member_ids = [
            gp.participant_id
            for gp in db.query(GroupParticipant).filter(GroupParticipant.group_id == g.id).all()
        ]
        if len(member_ids) < 2:
            continue
        rounds = generate_round_robin_rounds(member_ids)
        match_no = 1
        for round_idx, pairs in enumerate(rounds, start=1):
            for p1, p2 in pairs:
                if p1 is None or p2 is None:
                    continue
                db.add(
                    GroupMatch(
                        tournament_id=tournament.id,
                        group_id=g.id,
                        round=round_idx,
                        match_no=match_no,
                        player1_id=p1,
                        player2_id=p2,
                    )
                )
                match_no += 1
                total_matches += 1
    db.commit()

    return {
        "message": "Liga-Phase generiert",
        "phase_id": phase.get("id"),
        "groups_created": len(created_groups),
        "matches_created": total_matches,
        "draw": draw,
    }


def generate_ko_phase(
    db: Session,
    tournament: Tournament,
    phase: Dict[str, Any],
    participant_ids: Optional[List[int]] = None,
) -> Dict[str, Any]:
    cells = phase.get("cells") or {}
    draw = (cells.get("draw") or {}).get("block")
    scoring_blocks = set((cells.get("scoring") or {}).get("blocks") or [])
    structure = phase.get("structure") or {}

    if draw == "manual":
        return {
            "message": "Manuelle KO-Auslosung — Pairings über manuelle API",
            "phase_id": phase.get("id"),
            "manual": True,
            "matches_created": 0,
        }

    ids = participant_ids or _participant_ids(db, tournament.id)
    if len(ids) < 2:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="Mindestens 2 Teilnehmer für KO")

    # Clear KO matches
    db.query(KnockoutMatch).filter(KnockoutMatch.tournament_id == tournament.id).delete()
    db.commit()

    best_of = int(structure.get("best_of") or 3) if "multi_match" in scoring_blocks else 1
    draw_method = "full_random" if draw == "random" else "overall_seeding"

    try:
        if "winner_loser" in scoring_blocks:
            matches = generate_double_elimination_bracket(
                participant_ids=ids,
                draw_method=draw_method,
            )
            kind = "winner_loser"
        elif "multi_match" in scoring_blocks and "single_match" not in scoring_blocks:
            matches = generate_aggregate_ko_bracket(
                participant_ids=ids,
                draw_method=draw_method,
            )
            kind = "multi_match_aggregate"
            best_of = 1  # aggregate already creates home/away legs
        else:
            matches = generate_ko_bracket_from_participants(
                participant_ids=ids,
                draw_method=draw_method,
                ko_structure="single_elimination",
            )
            kind = "single_match" + ("+multi" if best_of > 1 else "")
    except ValueError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    created = _persist_ko_matches(db, tournament.id, matches, best_of=best_of)

    return {
        "message": "KO-Phase generiert",
        "phase_id": phase.get("id"),
        "matches_created": created,
        "kind": kind,
        "best_of": best_of,
        "draw": draw,
    }


def _persist_ko_matches(db: Session, tournament_id: int, match_dicts: List[Dict[str, Any]], best_of: int) -> int:
    """Persist KO match dicts; if best_of>1 duplicate first-round-style as extra legs (same round/match_no)."""
    count = 0
    for m in match_dicts:
        legs = best_of if best_of > 1 else 1
        for _leg in range(1, legs + 1):
            db.add(
                KnockoutMatch(
                    tournament_id=tournament_id,
                    round=m.get("round"),
                    match_no=m.get("match_no"),
                    player1_id=m.get("player1_id"),
                    player2_id=m.get("player2_id"),
                    score1=m.get("score1"),
                    score2=m.get("score2"),
                )
            )
            count += 1
    db.commit()
    return count


def apply_transition(
    db: Session,
    tournament: Tournament,
    transition: Dict[str, Any],
) -> Dict[str, Any]:
    """Select qualifiers from completed league phase for KO."""
    config = tournament.engine_config or {}
    from_id = transition.get("from_phase_id")
    to_id = transition.get("to_phase_id")
    quali = transition.get("qualification") or {}
    mode = quali.get("mode")

    from_phase = get_phase(config, from_id)
    if not from_phase:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="from_phase unbekannt")

    from_mode = ((from_phase.get("cells") or {}).get("mode") or {}).get("block")
    scoring_block, tie_break_order = _phase_scoring_and_tb(from_phase)
    all_ids = _participant_ids(db, tournament.id)

    if mode == "advance_all_1to1":
        selected = list(all_ids)
    elif mode == "top_n_per_group":
        per_group = int(quali.get("per_group") or 1)
        selected = _top_n_per_group(
            db,
            tournament.id,
            per_group,
            scoring_block=scoring_block,
            tie_break_order=tie_break_order,
        )
    elif mode == "top_n":
        slots = int(quali.get("slots") or 0)
        selected = _top_n_overall(
            db,
            tournament.id,
            slots,
            from_mode,
            scoring_block=scoring_block,
            tie_break_order=tie_break_order,
        )
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=f"Quali-Mode {mode} nicht unterstützt")

    # Stash selected IDs on engine_config runtime state
    cfg = dict(config)
    runtime = dict(cfg.get("runtime") or {})
    runtime[f"qualified_for_{to_id}"] = selected
    cfg["runtime"] = runtime
    tournament.engine_config = cfg
    db.add(tournament)
    db.commit()

    return {
        "message": "Transition angewendet",
        "from_phase_id": from_id,
        "to_phase_id": to_id,
        "qualified_count": len(selected),
        "qualified_ids": selected,
    }


def _phase_scoring_and_tb(phase: Optional[Dict[str, Any]]) -> Tuple[str, List[str]]:
    cells = (phase or {}).get("cells") or {}
    scoring_blocks = (cells.get("scoring") or {}).get("blocks") or ["points"]
    scoring_block = "legs" if "legs" in scoring_blocks else "points"
    rules = (cells.get("rules") or {}).get("tie_break_order") or [
        "wins",
        "legs",
        "direct_encounter",
    ]
    return scoring_block, list(rules)


def _group_match_dicts(db: Session, tournament_id: int, group_id: int) -> List[Dict[str, Any]]:
    matches = (
        db.query(GroupMatch)
        .filter(GroupMatch.tournament_id == tournament_id, GroupMatch.group_id == group_id)
        .all()
    )
    return [
        {
            "player1_id": m.player1_id,
            "player2_id": m.player2_id,
            "score1": m.score1,
            "score2": m.score2,
            "is_decision_match": bool(getattr(m, "is_decision_match", False)),
        }
        for m in matches
        if m.score1 is not None and m.score2 is not None
    ]


def _group_standings(
    db: Session,
    tournament_id: int,
    group_id: int,
    scoring_block: str = "points",
    tie_break_order: Optional[List[str]] = None,
) -> List[Tuple[int, int, int]]:
    """Return list of (participant_id, points_or_diff, legs_diff) sorted best first."""
    members = [
        gp.participant_id
        for gp in db.query(GroupParticipant).filter(GroupParticipant.group_id == group_id).all()
    ]
    match_dicts = _group_match_dicts(db, tournament_id, group_id)
    ranked_ids = rank_group_from_matches(
        match_dicts,
        members,
        scoring_block=scoring_block,
        tie_break_order=tie_break_order,
    )

    # Secondary tuple values for callers that still inspect pts/diff
    stats = {pid: {"pts": 0, "gf": 0, "ga": 0} for pid in members}
    for m in match_dicts:
        if m.get("is_decision_match"):
            continue
        p1, p2 = m["player1_id"], m["player2_id"]
        if p1 not in stats or p2 not in stats:
            continue
        s1, s2 = m["score1"], m["score2"]
        stats[p1]["gf"] += s1
        stats[p1]["ga"] += s2
        stats[p2]["gf"] += s2
        stats[p2]["ga"] += s1
        if s1 > s2:
            stats[p1]["pts"] += 3
        elif s2 > s1:
            stats[p2]["pts"] += 3
        else:
            stats[p1]["pts"] += 1
            stats[p2]["pts"] += 1

    ordered = ranked_ids + [pid for pid in members if pid not in ranked_ids]
    return [
        (
            pid,
            stats[pid]["pts"] if scoring_block != "legs" else stats[pid]["gf"] - stats[pid]["ga"],
            stats[pid]["gf"] - stats[pid]["ga"],
        )
        for pid in ordered
    ]


def _top_n_per_group(
    db: Session,
    tournament_id: int,
    per_group: int,
    scoring_block: str = "points",
    tie_break_order: Optional[List[str]] = None,
) -> List[int]:
    selected: List[int] = []
    groups = db.query(Group).filter(Group.tournament_id == tournament_id).order_by(Group.id).all()
    for g in groups:
        ranked = _group_standings(
            db, tournament_id, g.id, scoring_block=scoring_block, tie_break_order=tie_break_order
        )
        selected.extend([pid for pid, _, _ in ranked[:per_group]])
    return selected


def _top_n_overall(
    db: Session,
    tournament_id: int,
    slots: int,
    from_mode: str,
    scoring_block: str = "points",
    tie_break_order: Optional[List[str]] = None,
) -> List[int]:
    if from_mode == "league":
        # Take best from each group in serpentine then fill by standings
        groups = db.query(Group).filter(Group.tournament_id == tournament_id).order_by(Group.id).all()
        buckets: List[List[Tuple[int, int, int]]] = []
        for g in groups:
            buckets.append(
                _group_standings(
                    db,
                    tournament_id,
                    g.id,
                    scoring_block=scoring_block,
                    tie_break_order=tie_break_order,
                )
            )
        selected: List[int] = []
        place = 0
        while len(selected) < slots:
            progressed = False
            for bucket in buckets:
                if place < len(bucket) and len(selected) < slots:
                    selected.append(bucket[place][0])
                    progressed = True
            if not progressed:
                break
            place += 1
        return selected[:slots]
    # KO / fallback: first N participants
    return _participant_ids(db, tournament_id)[:slots]


def generate_phase(db: Session, tournament: Tournament, phase_id: str) -> Dict[str, Any]:
    config = tournament.engine_config or {}
    if int(getattr(tournament, "engine_version", 1) or 1) != 2:
        raise HTTPException(status.HTTP_410_GONE, detail="Nur engine_version=2")
    phase = get_phase(config, phase_id)
    if not phase:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Phase nicht gefunden")

    mode = ((phase.get("cells") or {}).get("mode") or {}).get("block")
    if mode == "league":
        return generate_league_phase(db, tournament, phase)

    # KO: use qualified list if present
    runtime = (config.get("runtime") or {})
    qualified = runtime.get(f"qualified_for_{phase_id}")
    return generate_ko_phase(db, tournament, phase, participant_ids=qualified)


def generate_next(db: Session, tournament: Tournament) -> Dict[str, Any]:
    config = tournament.engine_config or {}
    phases = sorted(config.get("phases") or [], key=lambda p: p.get("order", 0))
    runtime = dict(config.get("runtime") or {})
    done = set(runtime.get("generated_phases") or [])

    for phase in phases:
        pid = phase["id"]
        if pid not in done:
            # If not first, ensure incoming transition applied
            if phase["order"] > 1:
                tr = None
                for t in config.get("transitions") or []:
                    if t.get("to_phase_id") == pid:
                        tr = t
                        break
                if tr and f"qualified_for_{pid}" not in runtime:
                    apply_transition(db, tournament, tr)
                    db.refresh(tournament)
                    config = tournament.engine_config or {}
                    runtime = dict(config.get("runtime") or {})
            result = generate_phase(db, tournament, pid)
            db.refresh(tournament)
            config = dict(tournament.engine_config or {})
            runtime = dict(config.get("runtime") or {})
            done = set(runtime.get("generated_phases") or [])
            done.add(pid)
            runtime["generated_phases"] = list(done)
            config["runtime"] = runtime
            tournament.engine_config = config
            db.add(tournament)
            db.commit()
            return {"step": "generate_phase", **result}

    return {"message": "Alle Phasen generiert", "done": True}
