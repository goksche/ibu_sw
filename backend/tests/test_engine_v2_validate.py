"""Unit tests for engine_v2 config validation."""
import pytest

from app.core.engine_v2 import EngineV2ValidationError, mirror_config_to_legacy_fields, validate_engine_config


def _base_league():
    return {
        "ui_editor": "workspace",
        "phases": [
            {
                "id": "phase_1",
                "label": "Runde 1",
                "order": 1,
                "cells": {
                    "mode": {"block": "league"},
                    "draw": {"block": "random"},
                    "scoring": {"blocks": ["points"]},
                    "rules": {"tie_break_order": ["wins", "legs"]},
                },
                "structure": {"groups_count": 2},
            }
        ],
        "transitions": [],
        "meta": {"name": "T", "start_date": "2026-12-06"},
    }


def test_validate_league_ok():
    out = validate_engine_config(_base_league())
    assert out["engine_version"] == 2
    assert out["phases"][0]["cells"]["mode"]["block"] == "league"


def test_validate_ko_winner_loser_multi():
    cfg = _base_league()
    cfg["phases"] = [
        {
            "id": "phase_1",
            "order": 1,
            "cells": {
                "mode": {"block": "ko"},
                "draw": {"block": "random"},
                "scoring": {"blocks": ["winner_loser", "multi_match"]},
                "rules": None,
            },
            "structure": {"best_of": 3},
        }
    ]
    out = validate_engine_config(cfg)
    assert "winner_loser" in out["phases"][0]["cells"]["scoring"]["blocks"]


def test_reject_empty_scoring():
    cfg = _base_league()
    cfg["phases"][0]["cells"]["scoring"]["blocks"] = []
    with pytest.raises(EngineV2ValidationError):
        validate_engine_config(cfg)


def test_multiphase_chain():
    cfg = _base_league()
    cfg["phases"].append(
        {
            "id": "phase_2",
            "order": 2,
            "cells": {
                "mode": {"block": "ko"},
                "draw": {"block": "random"},
                "scoring": {"blocks": ["single_match"]},
                "rules": None,
            },
            "structure": {},
        }
    )
    cfg["transitions"] = [
        {
            "id": "tr_1",
            "from_phase_id": "phase_1",
            "to_phase_id": "phase_2",
            "qualification": {"mode": "top_n", "slots": 4},
        }
    ]
    out = validate_engine_config(cfg)
    assert len(out["transitions"]) == 1
    legacy = mirror_config_to_legacy_fields(out)
    assert legacy["mode"] == "combined"
    assert legacy["ko_structure"] == "single_elimination"
