"""Engine-v2 qualification ranking (strict configured tie-break rules)."""
from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

from app.models.tournament import LeagueScoringSystem
from app.services.decision_matches import _direct_encounter_groups, _split_group_by_key


def map_tie_break_rules(tie_break_order: Optional[List[str]]) -> List[str]:
    """Map engine-v2 tie_break keys (legs) onto ranking rule keys (diff)."""
    mapped: List[str] = []
    for key in tie_break_order or []:
        if key == "legs":
            mapped.append("diff")
        else:
            mapped.append(key)
    return mapped


# Back-compat alias used by tests
_map_tie_break_rules = map_tie_break_rules


def filter_matches_to_members(
    matches: List[Dict[str, Any]], member_ids: List[int]
) -> List[Dict[str, Any]]:
    members = set(member_ids)
    out: List[Dict[str, Any]] = []
    for m in matches:
        p1, p2 = m.get("player1_id"), m.get("player2_id")
        if (
            p1 in members
            and p2 in members
            and m.get("score1") is not None
            and m.get("score2") is not None
        ):
            out.append(m)
    return out


def compute_member_stats(
    matches: List[Dict[str, Any]],
    participant_ids: List[int],
    *,
    points_win: int = 3,
    points_draw: int = 1,
    points_loss: int = 0,
) -> Dict[int, Dict[str, int]]:
    """Stats from regular (non-decision) matches only; configurable point awards."""
    stats = {
        pid: {"points": 0, "wins": 0, "diff": 0, "goals_for": 0, "goals_against": 0}
        for pid in participant_ids
    }
    for m in matches:
        if m.get("is_decision_match"):
            continue
        p1, p2 = m["player1_id"], m["player2_id"]
        s1, s2 = int(m["score1"]), int(m["score2"])
        stats[p1]["goals_for"] += s1
        stats[p1]["goals_against"] += s2
        stats[p2]["goals_for"] += s2
        stats[p2]["goals_against"] += s1
        if s1 > s2:
            stats[p1]["wins"] += 1
            stats[p1]["points"] += points_win
            stats[p2]["points"] += points_loss
        elif s2 > s1:
            stats[p2]["wins"] += 1
            stats[p2]["points"] += points_win
            stats[p1]["points"] += points_loss
        else:
            stats[p1]["points"] += points_draw
            stats[p2]["points"] += points_draw
    for pid in participant_ids:
        stats[pid]["diff"] = stats[pid]["goals_for"] - stats[pid]["goals_against"]
    return stats


def decision_winners_map(decision_matches: List[Dict[str, Any]]) -> Dict[Tuple[int, int], int]:
    results: Dict[Tuple[int, int], int] = {}
    for dm in decision_matches:
        p1, p2 = dm.get("player1_id"), dm.get("player2_id")
        s1, s2 = dm.get("score1"), dm.get("score2")
        if p1 is None or p2 is None or s1 is None or s2 is None or s1 == s2:
            continue
        winner = p1 if s1 > s2 else p2
        results[(min(p1, p2), max(p1, p2))] = winner
    return results


def apply_decision_match_rule(
    tied: List[int], decision_results: Dict[Tuple[int, int], int]
) -> List[List[int]]:
    if len(tied) <= 1:
        return [tied]
    order = list(tied)
    changed = True
    while changed:
        changed = False
        for i in range(len(order)):
            for j in range(i + 1, len(order)):
                a, b = order[i], order[j]
                winner = decision_results.get((min(a, b), max(a, b)))
                if winner is None:
                    continue
                if winner == b:
                    order[i], order[j] = order[j], order[i]
                    changed = True
    return [[pid] for pid in order]


def rank_group_from_matches(
    matches: List[Dict[str, Any]],
    participant_ids: List[int],
    scoring_block: str = "points",
    tie_break_order: Optional[List[str]] = None,
    point_awards: Optional[Dict[str, int]] = None,
) -> List[int]:
    """
    Engine-v2 ranking for qualification.
    - Only current members; orphaned opponents filtered out
    - Decision matches excluded from primary stats and direct_encounter
    - decision_match rule uses played decision results
    - No unconfigured statistical fallback (remaining ties: stable by id)
    """
    members = list(participant_ids)
    filtered = filter_matches_to_members(matches, members)
    regular = [m for m in filtered if not m.get("is_decision_match")]
    decisions = [m for m in filtered if m.get("is_decision_match")]
    awards = point_awards or {}
    stats = compute_member_stats(
        regular,
        members,
        points_win=int(awards.get("win", 3)),
        points_draw=int(awards.get("draw", 1)),
        points_loss=int(awards.get("loss", 0)),
    )
    rules = map_tie_break_rules(tie_break_order or ["wins", "legs", "direct_encounter"])
    scoring = (
        LeagueScoringSystem.DIFFERENCE
        if scoring_block == "legs"
        else LeagueScoringSystem.POINTS
    )
    decision_results = decision_winners_map(decisions)

    buckets: Dict[int, List[int]] = {}
    for pid in members:
        primary = (
            stats[pid]["diff"]
            if scoring == LeagueScoringSystem.DIFFERENCE
            else stats[pid]["points"]
        )
        buckets.setdefault(primary, []).append(pid)

    ordered: List[int] = []
    for primary in sorted(buckets.keys(), reverse=True):
        groups: List[List[int]] = [buckets[primary]]
        for rule in rules:
            next_groups: List[List[int]] = []
            for g in groups:
                if len(g) <= 1:
                    next_groups.append(g)
                    continue
                if rule == "wins":
                    next_groups.extend(
                        _split_group_by_key(g, {pid: (stats[pid]["wins"],) for pid in g})
                    )
                elif rule == "diff":
                    next_groups.extend(
                        _split_group_by_key(g, {pid: (stats[pid]["diff"],) for pid in g})
                    )
                elif rule == "direct_encounter":
                    next_groups.extend(_direct_encounter_groups(g, regular, scoring))
                elif rule == "decision_match":
                    next_groups.extend(apply_decision_match_rule(g, decision_results))
                else:
                    next_groups.append(g)
            groups = next_groups
        for g in groups:
            ordered.extend(sorted(g) if len(g) > 1 else g)
    return ordered
