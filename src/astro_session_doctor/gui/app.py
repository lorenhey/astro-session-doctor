"""Aplicación Streamlit interactiva de línea temporal / Interactive Streamlit timeline application."""

import os
import streamlit as st
import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
from ..engine.session_builder import SessionBuilder
from ..engine.analyzer import Analyzer

st.set_page_config(
    page_title="Astro Session Doctor — Auditoría de sesiones / Session Audit",
    layout="wide",
)

_UI_TEXT = {
    "es": {
        "title": "Astro Session Doctor",
        "subtitle": "Auditoría y diagnóstico de sesiones de captura astronómica.",
        "lang_label": "Idioma / Language",
        "dir_label": "Directorio de sesión",
        "analyze_btn": "Analizar sesión",
        "dir_not_found": "Directorio no encontrado: {path}",
        "spinner": "Construyendo línea temporal de sesión y analizando tomas...",
        "loaded_ok": "Se cargaron correctamente {count} tomas.",
        "timeline_hdr": "Línea temporal de la sesión",
        "fwhm_title": "Evolución del FWHM en el tiempo",
        "ecc_title": "Excentricidad",
        "bg_title": "Fondo de cielo",
        "x_time": "Hora",
        "y_fwhm": "FWHM (px)",
        "y_ecc": "Excentricidad",
        "y_bg": "Fondo (ADU)",
        "findings_hdr": "Diagnóstico y hallazgos",
        "meta_line": "**Rango horario:** {time_range} | **Tomas afectadas:** {affected}",
        "evidence_hdr": "**Evidencia:**",
        "causes_hdr": "**Causas posibles:**",
        "no_issues": "No se detectaron problemas importantes en esta sesión según las reglas actuales.",
        "no_lights": "No se encontraron tomas light con métricas calculadas.",
        "sev": {"CRITICAL": "CRÍTICO", "MAJOR": "MAYOR", "MODERATE": "MODERADO", "MINOR": "MENOR"},
    },
    "en": {
        "title": "Astro Session Doctor",
        "subtitle": "Autopsy and diagnose astronomical acquisition sessions.",
        "lang_label": "Idioma / Language",
        "dir_label": "Session Directory",
        "analyze_btn": "Analyze Session",
        "dir_not_found": "Directory not found: {path}",
        "spinner": "Building session timeline and analyzing frames...",
        "loaded_ok": "Successfully loaded {count} frames.",
        "timeline_hdr": "Session Timeline",
        "fwhm_title": "FWHM Over Time",
        "ecc_title": "Eccentricity",
        "bg_title": "Background",
        "x_time": "Time",
        "y_fwhm": "FWHM (px)",
        "y_ecc": "Eccentricity",
        "y_bg": "Background (ADU)",
        "findings_hdr": "Diagnosis & Findings",
        "meta_line": "**Time range:** {time_range} | **Affected frames:** {affected}",
        "evidence_hdr": "**Evidence:**",
        "causes_hdr": "**Possible Causes:**",
        "no_issues": "No major issues detected in this session based on current rules.",
        "no_lights": "No light frames with calculated metrics found.",
        "sev": {"CRITICAL": "CRITICAL", "MAJOR": "MAJOR", "MODERATE": "MODERATE", "MINOR": "MINOR"},
    },
}

default_lang_idx = 1 if os.environ.get("ASD_LANG", "es").lower() == "en" else 0
hdr_col, lang_col = st.columns([5, 1])
with lang_col:
    selected_lang = st.radio(
        "ES / EN",
        options=["ES", "EN"],
        index=default_lang_idx,
        horizontal=True,
        label_visibility="collapsed",
    )
lang = "en" if selected_lang == "EN" else "es"
txt = _UI_TEXT[lang]


def load_session(session_dir: str, lang_code: str):
    if not os.path.exists(session_dir):
        st.error(_UI_TEXT[lang_code]["dir_not_found"].format(path=session_dir))
        return None

    with st.spinner(_UI_TEXT[lang_code]["spinner"]):
        builder = SessionBuilder(session_dir, lang=lang_code)
        session = builder.build()
        analyzer = Analyzer(session, lang=lang_code)
        findings = analyzer.analyze()
        return session, findings


with hdr_col:
    st.title(txt["title"])
    st.markdown(txt["subtitle"])

default_dir = os.environ.get("ASD_SESSION_DIR", "demo_session")
session_dir = st.text_input(txt["dir_label"], default_dir)

if st.button(txt["analyze_btn"]):
    result = load_session(session_dir, lang)
    if result:
        session, findings = result
        st.success(txt["loaded_ok"].format(count=len(session.frames)))

        # Prepare timeline dataframe
        data = []
        for f in session.frames:
            if f.frame_type == "light" and f.metrics:
                data.append({
                    "time": f.timestamp,
                    "fwhm_px": f.metrics.fwhm_px,
                    "eccentricity": f.metrics.eccentricity,
                    "background": f.metrics.background_median,
                    "temperature": f.temperature,
                    "filename": os.path.basename(f.path),
                })

        if data:
            df = pd.DataFrame(data)
            df = df.sort_values(by="time")

            st.header(txt["timeline_hdr"])

            # FWHM Plot
            fig_fwhm = px.scatter(
                df,
                x="time",
                y="fwhm_px",
                title=txt["fwhm_title"],
                labels={"time": txt["x_time"], "fwhm_px": txt["y_fwhm"]},
                hover_data=["filename"],
                trendline="lowess",
            )
            st.plotly_chart(fig_fwhm, use_container_width=True)

            # Eccentricity and Background
            col1, col2 = st.columns(2)
            with col1:
                fig_ecc = px.scatter(
                    df,
                    x="time",
                    y="eccentricity",
                    title=txt["ecc_title"],
                    labels={"time": txt["x_time"], "eccentricity": txt["y_ecc"]},
                    hover_data=["filename"],
                )
                st.plotly_chart(fig_ecc, use_container_width=True)
            with col2:
                fig_bg = px.scatter(
                    df,
                    x="time",
                    y="background",
                    title=txt["bg_title"],
                    labels={"time": txt["x_time"], "background": txt["y_bg"]},
                    hover_data=["filename"],
                )
                st.plotly_chart(fig_bg, use_container_width=True)

            # Findings
            st.header(txt["findings_hdr"])
            if findings:
                for f in findings:
                    color = "red" if f.severity == "CRITICAL" else "orange" if f.severity == "MAJOR" else "yellow"
                    sev_disp = txt["sev"].get(f.severity, f.severity)
                    st.markdown(f"### :{color}[{f.title}] ({sev_disp})")
                    st.markdown(txt["meta_line"].format(time_range=f.time_range, affected=f.affected_frames))

                    st.markdown(txt["evidence_hdr"])
                    for e in f.evidence:
                        st.markdown(f"- {e}")

                    st.markdown(txt["causes_hdr"])
                    for c in f.possible_causes:
                        st.markdown(f"- {c}")
                    st.divider()
            else:
                st.info(txt["no_issues"])
        else:
            st.warning(txt["no_lights"])
