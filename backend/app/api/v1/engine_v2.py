"""API Turnierengine v2 — Create/Config/Generate."""
from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.engine_v2 import (
    EngineV2ValidationError,
    mirror_config_to_legacy_fields,
    validate_engine_config,
)
from app.core.dependencies import require_user_or_admin
from app.models.tournament import (
    KODrawMethod,
    KOStructure,
    LeagueScoringSystem,
    LeagueVariant,
    Tournament,
    TournamentMode,
    TournamentStatus,
)
from app.schemas.engine_v2 import (
    EngineConfigUpdate,
    EngineTournamentCreate,
    EngineValidateRequest,
    EngineValidateResponse,
)
from app.schemas.tournament import TournamentResponse
from app.services.engine_v2_generate import apply_transition, generate_next, generate_phase

router = APIRouter(prefix="/tournaments", tags=["Engine v2"])


def _enum_or_none(enum_cls, value):
    if value is None:
        return None
    if isinstance(value, enum_cls):
        return value
    return enum_cls(value)


def _build_tournament_from_config(normalized: dict, creator_id: int) -> Tournament:
    meta = normalized.get("meta") or {}
    legacy = mirror_config_to_legacy_fields(normalized)

    name = meta.get("name") or "Neues Turnier"
    start = meta.get("start_date") or date.today().isoformat()
    if isinstance(start, str):
        start_date = date.fromisoformat(start)
    else:
        start_date = start
    end = meta.get("end_date")
    end_date = date.fromisoformat(end) if isinstance(end, str) else end

    mode = _enum_or_none(TournamentMode, legacy.get("mode")) or TournamentMode.ROUND_ROBIN
    scoring = legacy.get("league_scoring_system")
    ko_structure = legacy.get("ko_structure")
    ko_draw = legacy.get("ko_draw_method")

    t = Tournament(
        name=name,
        description=meta.get("description"),
        start_date=start_date,
        end_date=end_date,
        mode=mode,
        status=TournamentStatus.PLANNED,
        has_group_phase=bool(legacy.get("has_group_phase")),
        has_ko_phase=bool(legacy.get("has_ko_phase")),
        groups_count=int(legacy.get("groups_count") or 0),
        participants_per_group=legacy.get("participants_per_group"),
        group_distribution=legacy.get("group_distribution") or "random",
        ko_structure=_enum_or_none(KOStructure, ko_structure),
        ko_draw_method=_enum_or_none(KODrawMethod, ko_draw),
        league_scoring_system=_enum_or_none(LeagueScoringSystem, scoring),
        tie_breaking_rules=legacy.get("tie_breaking_rules"),
        league_variant=LeagueVariant.CLASSIC,
        league_rounds_multiplier=1,
        seeded_participant_ids=legacy.get("seeded_participant_ids") or [],
        location_id=meta.get("location_id"),
        creator_id=creator_id,
        visibility=meta.get("visibility") or "public",
        engine_version=2,
        engine_config=normalized,
        show_matches=True,
        show_tables=True,
    )
    return t


@router.post("/engine-config/validate", response_model=EngineValidateResponse)
async def validate_config(
    body: EngineValidateRequest,
    current_user=Depends(require_user_or_admin),
):
    try:
        normalized = validate_engine_config(body.engine_config)
        return EngineValidateResponse(valid=True, errors=[], normalized=normalized)
    except EngineV2ValidationError as e:
        return EngineValidateResponse(valid=False, errors=e.errors, normalized=None)


@router.post("/v2", response_model=TournamentResponse, status_code=status.HTTP_201_CREATED)
async def create_tournament_v2(
    body: EngineTournamentCreate,
    current_user=Depends(require_user_or_admin),
    db: Session = Depends(get_db),
):
    config = dict(body.engine_config or {})
    if body.meta is not None:
        config["meta"] = body.meta.model_dump(mode="json")
    try:
        normalized = validate_engine_config(config)
    except EngineV2ValidationError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail={"errors": e.errors}) from e

    tournament = _build_tournament_from_config(normalized, current_user.id)
    db.add(tournament)
    db.commit()
    db.refresh(tournament)
    from app.api.v1.tournaments import _tournament_response_with_summary

    return _tournament_response_with_summary(db, tournament)


@router.put("/{tournament_id}/engine-config", response_model=TournamentResponse)
async def update_engine_config(
    tournament_id: int,
    body: EngineConfigUpdate,
    current_user=Depends(require_user_or_admin),
    db: Session = Depends(get_db),
):
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")
    if int(getattr(tournament, "engine_version", 1) or 1) != 2:
        raise HTTPException(status.HTTP_410_GONE, detail="Nur engine_version=2 editierbar")

    from app.models.match import GroupMatch, KnockoutMatch

    has_matches = (
        db.query(GroupMatch).filter(GroupMatch.tournament_id == tournament_id).count()
        + db.query(KnockoutMatch).filter(KnockoutMatch.tournament_id == tournament_id).count()
    ) > 0
    if has_matches and not body.force:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail="Config gesperrt (Matches vorhanden). force=true + Wipe nötig.",
        )

    try:
        normalized = validate_engine_config(body.engine_config)
    except EngineV2ValidationError as e:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail={"errors": e.errors}) from e

    if body.force and has_matches:
        db.query(GroupMatch).filter(GroupMatch.tournament_id == tournament_id).delete()
        db.query(KnockoutMatch).filter(KnockoutMatch.tournament_id == tournament_id).delete()

    legacy = mirror_config_to_legacy_fields(normalized)
    tournament.engine_config = normalized
    tournament.mode = _enum_or_none(TournamentMode, legacy.get("mode")) or tournament.mode
    tournament.has_group_phase = bool(legacy.get("has_group_phase"))
    tournament.has_ko_phase = bool(legacy.get("has_ko_phase"))
    tournament.groups_count = int(legacy.get("groups_count") or 0)
    tournament.group_distribution = legacy.get("group_distribution") or "random"
    tournament.ko_structure = _enum_or_none(KOStructure, legacy.get("ko_structure"))
    tournament.ko_draw_method = _enum_or_none(KODrawMethod, legacy.get("ko_draw_method"))
    tournament.league_scoring_system = _enum_or_none(
        LeagueScoringSystem, legacy.get("league_scoring_system")
    )
    tournament.tie_breaking_rules = legacy.get("tie_breaking_rules")
    meta = normalized.get("meta") or {}
    if meta.get("name"):
        tournament.name = meta["name"]
    db.add(tournament)
    db.commit()
    db.refresh(tournament)
    return tournament


@router.post("/{tournament_id}/phases/{phase_id}/generate")
async def generate_phase_endpoint(
    tournament_id: int,
    phase_id: str,
    current_user=Depends(require_user_or_admin),
    db: Session = Depends(get_db),
):
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")
    return generate_phase(db, tournament, phase_id)


@router.post("/{tournament_id}/transitions/{transition_id}/apply")
async def apply_transition_endpoint(
    tournament_id: int,
    transition_id: str,
    current_user=Depends(require_user_or_admin),
    db: Session = Depends(get_db),
):
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")
    if int(getattr(tournament, "engine_version", 1) or 1) != 2:
        raise HTTPException(status.HTTP_410_GONE, detail="Nur engine_version=2")
    config = tournament.engine_config or {}
    tr = next((t for t in (config.get("transitions") or []) if t.get("id") == transition_id), None)
    if not tr:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Transition nicht gefunden")
    return apply_transition(db, tournament, tr)


@router.post("/{tournament_id}/generate-next")
async def generate_next_endpoint(
    tournament_id: int,
    current_user=Depends(require_user_or_admin),
    db: Session = Depends(get_db),
):
    tournament = db.query(Tournament).filter(Tournament.id == tournament_id).first()
    if not tournament:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="Turnier nicht gefunden")
    return generate_next(db, tournament)
