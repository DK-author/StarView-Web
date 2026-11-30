"""Определения каналов и их единиц."""

from __future__ import annotations

CHANNEL_INFO: dict[str, dict[str, str]] = {
    "Height": {"label": "Height", "unit": "nm"},
    "Height Sensor": {"label": "Height Sensor", "unit": "nm"},
    "Peak Force Error": {"label": "Peak Force Error", "unit": "nN"},
    "DMTModulus": {"label": "DMT Modulus", "unit": "MPa"},
    "LogDMTModulus": {"label": "Log DMT Modulus", "unit": "log(MPa)"},
    "Adhesion": {"label": "Adhesion", "unit": "nN"},
    "Deformation": {"label": "Deformation", "unit": "nm"},
    "Dissipation": {"label": "Dissipation", "unit": "eV"},
}


def channel_label(channel: str) -> str:
    return CHANNEL_INFO.get(channel, {}).get("label", channel)


def channel_unit(channel: str) -> str:
    return CHANNEL_INFO.get(channel, {}).get("unit", "")