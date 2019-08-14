"""Modelos de datos para sesiones, equipamiento y métricas de tomas / Data models for sessions, equipment, and frame metrics."""

from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime


class Equipment(BaseModel):
    """Configuración del tren óptico y cámara / Optical train and camera configuration."""

    camera: Optional[str] = None
    telescope: Optional[str] = None
    focal_length_mm: Optional[float] = None
    pixel_size_um: Optional[float] = None


class FrameMetrics(BaseModel):
    """Métricas fotométricas y de PSF por toma / Per-frame PSF and background metrics."""

    fwhm_px: Optional[float] = None
    fwhm_arcsec: Optional[float] = None
    hfr_px: Optional[float] = None
    eccentricity: Optional[float] = None
    stars_detected: Optional[int] = None
    background_median: Optional[float] = None
    background_sigma: Optional[float] = None
    saturation_fraction: Optional[float] = None


class Frame(BaseModel):
    """Metadatos y métricas de una toma FITS / Metadata and metrics for a single FITS frame."""

    path: str
    frame_type: str  # light, dark, flat, bias
    filter_name: Optional[str] = None
    exposure_time: float
    timestamp: datetime
    temperature: Optional[float] = None
    gain: Optional[float] = None
    offset: Optional[float] = None
    binning: Optional[int] = None
    metrics: Optional[FrameMetrics] = None


class Session(BaseModel):
    """Modelo consolidado de sesión de captura / Consolidated acquisition session model."""

    session_id: str
    equipment: Equipment
    frames: List[Frame] = []
    # guiding, focus, events will be added here
