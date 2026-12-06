"""Pydantic schemas for Turnierengine v2."""
from __future__ import annotations

from datetime import date
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class EngineConfigMeta(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    location_id: Optional[int] = None
    visibility: Literal["public", "shared", "private"] = "public"


class EngineTournamentCreate(BaseModel):
    """Create tournament with engine_config (v2)."""
    engine_config: Dict[str, Any]
    meta: Optional[EngineConfigMeta] = None  # optional; may live inside engine_config.meta


class EngineConfigUpdate(BaseModel):
    engine_config: Dict[str, Any]
    force: bool = False


class EngineValidateRequest(BaseModel):
    engine_config: Dict[str, Any]


class EngineValidateResponse(BaseModel):
    valid: bool
    errors: List[str] = Field(default_factory=list)
    normalized: Optional[Dict[str, Any]] = None
