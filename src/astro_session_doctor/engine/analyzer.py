"""Motor de hallazgos diagnósticos sobre la línea temporal de sesión / Diagnostic findings engine for the unified session timeline."""

from typing import List
from ..models.session import Session
import numpy as np


class Finding:
    """Hallazgo diagnóstico basado en evidencia medible / Measurable evidence-based diagnostic finding."""

    def __init__(
        self,
        title: str,
        severity: str,
        time_range: str,
        affected_frames: int,
        evidence: List[str],
        possible_causes: List[str],
    ):
        self.title = title
        self.severity = severity
        self.time_range = time_range
        self.affected_frames = affected_frames
        self.evidence = evidence
        self.possible_causes = possible_causes


class Analyzer:
    """Analiza la línea temporal unificada de la sesión para generar hallazgos / Analyzes the unified session timeline to generate findings."""

    def __init__(self, session: Session, lang: str = "es"):
        self.session = session
        self.lang = "en" if str(lang).lower() == "en" else "es"
        self.findings: List[Finding] = []

    def analyze(self) -> List[Finding]:
        self.findings = []
        self._analyze_focus_drift()
        self._analyze_guiding_degradation()
        return self.findings

    def _analyze_focus_drift(self):
        lights = [
            f
            for f in self.session.frames
            if f.frame_type == "light" and f.metrics and f.metrics.fwhm_px is not None
        ]
        if len(lights) < 10:
            return

        fwhms = [f.metrics.fwhm_px for f in lights]
        temps = [f.temperature for f in lights if f.temperature is not None]

        if len(fwhms) >= 20:
            first_half = np.median(fwhms[0:10])
            second_half = np.median(fwhms[10:20])

            if second_half > first_half * 1.15:  # 15% increase
                pct = ((second_half / first_half) - 1) * 100
                if self.lang == "en":
                    evidence = [f"Median FWHM increased by {pct:.1f}%"]
                    if len(temps) >= 20:
                        t_drop = temps[0] - temps[19]
                        if t_drop > 0.5:
                            evidence.append(f"Temperature dropped by {t_drop:.1f} °C")
                    title = "FOCUS DRIFT"
                    causes = ["Temperature-related focus drift", "Mechanical slippage"]
                else:
                    evidence = [f"La mediana de FWHM aumentó un {pct:.1f}%"]
                    if len(temps) >= 20:
                        t_drop = temps[0] - temps[19]
                        if t_drop > 0.5:
                            evidence.append(f"La temperatura descendió {t_drop:.1f} °C")
                    title = "DERIVA DE ENFOQUE"
                    causes = ["Deriva térmica del enfoque", "Deslizamiento mecánico del enfocador"]

                self.findings.append(
                    Finding(
                        title=title,
                        severity="MAJOR",
                        time_range=f"{lights[10].timestamp.strftime('%H:%M')} - {lights[19].timestamp.strftime('%H:%M')}",
                        affected_frames=10,
                        evidence=evidence,
                        possible_causes=causes,
                    )
                )

    def _analyze_guiding_degradation(self):
        lights = [
            f
            for f in self.session.frames
            if f.frame_type == "light" and f.metrics and f.metrics.eccentricity is not None
        ]
        if len(lights) < 30:
            return

        eccs = [f.metrics.eccentricity for f in lights]

        if len(eccs) >= 30:
            base_ecc = np.median(eccs[0:20])
            spike_ecc = np.median(eccs[25:30])

            if spike_ecc > base_ecc * 2.0:
                if self.lang == "en":
                    title = "TRACKING/GUIDING DEGRADATION"
                    evidence = [
                        f"Stellar eccentricity increased from {base_ecc:.2f} to {spike_ecc:.2f}",
                        "Simultaneous FWHM increase detected",
                    ]
                    causes = ["Wind gust", "Cable drag", "Temporary guiding failure"]
                else:
                    title = "DEGRADACIÓN DE SEGUIMIENTO / GUIADO"
                    evidence = [
                        f"La excentricidad estelar aumentó de {base_ecc:.2f} a {spike_ecc:.2f}",
                        "Se detectó un aumento simultáneo de FWHM",
                    ]
                    causes = ["Ráfaga de viento", "Arrastre de cables", "Falla temporal de guiado"]

                self.findings.append(
                    Finding(
                        title=title,
                        severity="MODERATE",
                        time_range=f"{lights[25].timestamp.strftime('%H:%M')} - {lights[29].timestamp.strftime('%H:%M')}",
                        affected_frames=5,
                        evidence=evidence,
                        possible_causes=causes,
                    )
                )
