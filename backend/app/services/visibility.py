"""Visibility/access helpers — Offline-MVP Stub (+ optional Shares wenn Modelle existieren)."""
from __future__ import annotations

from fastapi import HTTPException, status
from sqlalchemy.orm import Session, Query

from app.models.tournament import Tournament
from app.models.league import League
from app.models.user import User, UserRole


def _is_elevated(user: User) -> bool:
    return user.role in {UserRole.POWER_ADMIN, UserRole.ADMIN}


def get_accessible_tournament(db: Session, tournament_id: int, current_user: User) -> Tournament:
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")
    # Offline-MVP: Creator, Admin oder public/engine ohne strikte ACL
    visibility = getattr(tournament, "visibility", "public") or "public"
    if _is_elevated(current_user) or tournament.creator_id == current_user.id or visibility == "public":
        return tournament
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")


def get_visible_tournaments_query(db: Session, current_user: User) -> Query:
    q = db.query(Tournament)
    if _is_elevated(current_user):
        return q
    # Nutzer sieht eigene + als public markierte (Feld optional)
    if hasattr(Tournament, "visibility"):
        from sqlalchemy import or_

        return q.filter(
            or_(
                Tournament.creator_id == current_user.id,
                Tournament.visibility == "public",
                Tournament.visibility.is_(None),
            )
        )
    return q.filter(
        (Tournament.creator_id == current_user.id) | (Tournament.creator_id.is_(None))
    )


def get_accessible_league(db: Session, league_id: int, current_user: User) -> League:
    league = db.query(League).filter(League.id == league_id).first()
    if not league:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Liga nicht gefunden")
    if _is_elevated(current_user) or getattr(league, "creator_id", None) == current_user.id:
        return league
    raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Liga nicht gefunden")


def get_visible_leagues_query(db: Session, current_user: User) -> Query:
    q = db.query(League)
    if _is_elevated(current_user):
        return q
    if hasattr(League, "creator_id"):
        return q.filter((League.creator_id == current_user.id) | (League.creator_id.is_(None)))
    return q
