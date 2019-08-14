"""Interfaz de línea de comandos para astro-session-doctor / Command-line interface for astro-session-doctor."""

import os
import subprocess
from typing import Optional
import typer
from rich.console import Console

from ..engine.session_builder import SessionBuilder
from ..engine.analyzer import Analyzer
from ..demo.synthetic import SyntheticSessionGenerator

app = typer.Typer(
    help="Astro Session Doctor — Diagnóstico de sesiones de captura astronómica / Diagnose astronomical acquisition sessions"
)
console = Console()

_CLI_TEXT = {
    "es": {
        "analyzing": "Analizando sesión en [bold cyan]{path}[/bold cyan]...",
        "found_frames": "Se encontraron [green]{total}[/green] tomas ([green]{lights}[/green] lights).",
        "summary_hdr": "\n[bold]Resumen de la sesión:[/bold]",
        "median_fwhm": "FWHM promedio: [yellow]{val:.2f} px[/yellow]",
        "findings_hdr": "\n[bold red]Hallazgos:[/bold red]",
        "affected_frames": "Tomas afectadas: {count}",
        "evidence_hdr": "Evidencia:",
        "causes_hdr": "Causas posibles:",
        "no_issues": "\n[bold green]No se detectaron problemas importantes.[/bold green]",
        "launching_gui": "Iniciando interfaz gráfica...",
        "running_demo": "Ejecutando sesión sintética de demostración...",
        "analyzing_demo": "\n[bold]Analizando sesión de demostración...[/bold]",
        "demo_complete": "\n[green]Análisis completo.[/green] Se encontraron {total} tomas.",
        "sev": {"CRITICAL": "CRÍTICO", "MAJOR": "MAYOR", "MODERATE": "MODERADO", "MINOR": "MENOR"},
    },
    "en": {
        "analyzing": "Analyzing session at [bold cyan]{path}[/bold cyan]...",
        "found_frames": "Found [green]{total}[/green] frames ([green]{lights}[/green] lights).",
        "summary_hdr": "\n[bold]Session Summary:[/bold]",
        "median_fwhm": "Median FWHM: [yellow]{val:.2f} px[/yellow]",
        "findings_hdr": "\n[bold red]Findings:[/bold red]",
        "affected_frames": "Affected frames: {count}",
        "evidence_hdr": "Evidence:",
        "causes_hdr": "Possible Causes:",
        "no_issues": "\n[bold green]No major issues found.[/bold green]",
        "launching_gui": "Launching GUI...",
        "running_demo": "Running flagship demo...",
        "analyzing_demo": "\n[bold]Analyzing Demo Session...[/bold]",
        "demo_complete": "\n[green]Analysis Complete![/green] Found {total} frames.",
        "sev": {"CRITICAL": "CRITICAL", "MAJOR": "MAJOR", "MODERATE": "MODERATE", "MINOR": "MINOR"},
    },
}


def _norm_lang(lang: str) -> str:
    return "en" if str(lang).lower() == "en" else "es"


def _print_findings(findings, lang: str) -> None:
    txt = _CLI_TEXT[lang]
    if findings:
        console.print(txt["findings_hdr"])
        for f in findings:
            sev_disp = txt["sev"].get(f.severity, f.severity)
            console.print(f"\n[bold]{f.title}[/bold] - [yellow]{sev_disp}[/yellow] ({f.time_range})")
            console.print(txt["affected_frames"].format(count=f.affected_frames))
            console.print(txt["evidence_hdr"])
            for e in f.evidence:
                console.print(f"  - {e}")
            console.print(txt["causes_hdr"])
            for c in f.possible_causes:
                console.print(f"  - {c}")
    else:
        console.print(txt["no_issues"])


@app.command()
def analyze(
    session_dir: str = typer.Argument(
        ...,
        help="Ruta al directorio de la sesión / Path to the acquisition session directory",
    ),
    lang: str = typer.Option(
        "es",
        "--lang",
        "-l",
        help="Idioma de salida (es|en) / Output language (es|en)",
    ),
):
    """Analiza un directorio de sesión de captura / Analyze an acquisition session directory."""
    code = _norm_lang(lang)
    txt = _CLI_TEXT[code]

    console.print(txt["analyzing"].format(path=session_dir))
    builder = SessionBuilder(session_dir, lang=code)
    session = builder.build()

    light_count = sum(1 for f in session.frames if f.frame_type == "light")
    console.print(txt["found_frames"].format(total=len(session.frames), lights=light_count))

    console.print(txt["summary_hdr"])
    if light_count > 0:
        fwhms = [f.metrics.fwhm_px for f in session.frames if f.frame_type == "light" and f.metrics and f.metrics.fwhm_px]
        if fwhms:
            median_fwhm = sum(fwhms) / len(fwhms)
            console.print(txt["median_fwhm"].format(val=median_fwhm))

    analyzer = Analyzer(session, lang=code)
    findings = analyzer.analyze()
    _print_findings(findings, code)


@app.command()
def gui(
    session_dir: Optional[str] = typer.Argument(
        None,
        help="Directorio inicial de sesión (opcional) / Initial session directory (optional)",
    ),
    lang: str = typer.Option(
        "es",
        "--lang",
        "-l",
        help="Idioma inicial de la interfaz (es|en) / Initial UI language (es|en)",
    ),
):
    """Inicia la interfaz interactiva de línea temporal / Launch the interactive timeline GUI."""
    code = _norm_lang(lang)
    txt = _CLI_TEXT[code]

    console.print(txt["launching_gui"])
    gui_script = os.path.join(os.path.dirname(__file__), "..", "gui", "app.py")
    cmd = ["streamlit", "run", gui_script]
    env = os.environ.copy()
    env["ASD_LANG"] = code
    if session_dir:
        env["ASD_SESSION_DIR"] = session_dir
    subprocess.run(cmd, env=env)


@app.command()
def demo(
    lang: str = typer.Option(
        "es",
        "--lang",
        "-l",
        help="Idioma de salida (es|en) / Output language (es|en)",
    ),
):
    """Ejecuta el análisis de la sesión sintética de demostración / Run the flagship demo session analysis."""
    code = _norm_lang(lang)
    txt = _CLI_TEXT[code]

    console.print(txt["running_demo"])
    demo_dir = "demo_session"
    gen = SyntheticSessionGenerator(demo_dir, lang=code)
    gen.generate()

    console.print(txt["analyzing_demo"])
    builder = SessionBuilder(demo_dir, lang=code)
    session = builder.build()

    console.print(txt["demo_complete"].format(total=len(session.frames)))

    analyzer = Analyzer(session, lang=code)
    findings = analyzer.analyze()
    _print_findings(findings, code)


if __name__ == "__main__":
    app()
