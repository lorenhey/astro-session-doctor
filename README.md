# astro-session-doctor

Cross-evidence audit and diagnostic tool for astronomical acquisition sessions.

`astro-session-doctor` correlates subframe PSF metrics (FWHM, HFD, eccentricity), ambient temperature drift, PHD2 guiding logs, 5-zone focal-plane measurements, and sky background/star counts over a unified session timeline so that image degradation is explained from multiple independent signals rather than a single threshold.

- Static web audit tool (GitHub Pages): <https://lorenhey.github.io/astro-session-doctor/>
- License: Public Domain — [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) ([LICENSE](LICENSE))

---

## Static Web Interface

The repository publishes a zero-dependency client-side HTML/CSS/JavaScript audit sheet to GitHub Pages (`index.html`, `css/style.css`, `js/asd-engine.js`, `js/asd-catalog.js`, `js/asd-plotter.js`, `js/asd-app.js`):

- **No backend and no external CDNs**: runs locally in the browser with vanilla JavaScript and Canvas 2D plots.
- **Classic Light / Dark / System theme**: defaults to OS `System` preference, with classic white/black Light and black/white Dark palettes synchronized across both DOM and Canvas figures.
- **Cross-evidence diagnostic findings**: derives session status directly from cross-checked findings rather than isolated thresholds; absent input fields are reported explicitly as `UNKNOWN`.
- **Interactive plots with subframe inspection**:
  - **PSF & Thermal Timeline**: subframe FWHM (arcsec) vs. ambient temperature (°C) with guiding/eccentricity outlier markers and pointer crosshair telemetry readout.
  - **PHD2 Guiding Distribution**: RA vs. Dec scatter with 1σ and 2σ error ellipses and axis-ratio summary table.
  - **5-Zone Focal Plane Map**: Center, TL, TR, BL, and BR FWHM and eccentricity asymmetry map and table.
  - **Sky Background & Star Count**: relative transparency indicator comparing sky median ADU against detected star counts.
- **Subframe Quality Filter**: filter subframes by max FWHM, max eccentricity, and max guiding RMS, inspect survival counts, and export either all subframes or only kept subframes as CSV, JSON, or plain-text summary.
- **Local file loading**: accepts `astro-session-doctor` `.json` exports, subframe telemetry `.csv` files, and PHD2 GuideLog `.txt` files directly in the browser.

### Included Synthetic Reference Sessions

The web interface ships six deterministic synthetic datasets to test and illustrate distinct cross-evidence signatures:

1. **NGC 6960** — monotonic FWHM growth with ambient cooling and steady guiding (compatible with thermal focus drift).
2. **M51** — periodic Declination RMS excursions accompanied by elevated stellar eccentricity (compatible with Dec backlash / tracking instability).
3. **IC 405** — stable temporal FWHM and guiding with persistent opposing-corner FWHM asymmetry (compatible with sensor tilt / optical misalignment).
4. **B33** — isolated cluster of trailed subframes (#18–#24) with simultaneous guiding and eccentricity spikes (compatible with wind gusts or cable snag).
5. **M31** — sharp star-count drop paired with sky background ADU surge (compatible with cloud attenuation and rising sky brightness).
6. **NGC 253** — nominal baseline session with no triggered findings.

---

## Cross-Evidence Diagnostic Criteria

| Observed Pattern | Corroborating Signals | Diagnostic Interpretation |
| :--- | :--- | :--- |
| Monotonic FWHM growth (> 20%, positive linear slope) | Ambient temperature drop ≥ 0.8 °C; steady guiding RMS and round stars | Compatible with thermal focus drift |
| Elevated eccentricity (`e > 0.45`) or Total RMS > 1.3" | Dec RMS ≫ RA RMS (or RA ≫ Dec) across sequence | Compatible with Dec backlash, cable drag, or periodic drive error |
| Isolated trailing spikes (`≤ 25%` of frames) | Transient eccentricity > median + 2σ or RMS > median + 2.5σ | Compatible with wind gusts or transient cable snag |
| Persistent diagonal corner FWHM asymmetry (> 18%) | Off-axis corner elongation asymmetric relative to frame center | Compatible with sensor tilt or optical misalignment |
| Star-count drop (> 45%) or sky background rise (> 80%) | Concurrent drop in detected stars and jump in sky median ADU | Compatible with cloud attenuation or rising sky background (relative proxy) |

---

## Metric Definitions

- **Gaussian FWHM**: `FWHM = 2 * sqrt(2 * ln(2)) * sigma ≈ 2.35482 * sigma`
- **Stellar Eccentricity**: `e = sqrt(1 - (b / a)^2) = sqrt(1 - (sigma_min / sigma_max)^2)`
- **Total Guiding RMS**: `RMS_total = sqrt(RMS_RA^2 + RMS_Dec^2)`
- **Critical Focus Zone (CFZ)**: `CFZ = ±4.88 * lambda * f_ratio^2` (in µm, λ/4 wavefront criterion)

---

## Python Package & Local CLI

For analyzing directories of real `.fits` light frames and PHD2 logs locally using `astropy` and `photutils`:

```bash
git clone https://github.com/lorenhey/astro-session-doctor.git
cd astro-session-doctor
pip install -e .[dev]
```

### Commands

```bash
# Audit a directory containing FITS frames and PHD2 guide logs
asd analyze /path/to/session_folder

# Generate and analyze a synthetic local FITS + PHD2 test session
asd demo

# Launch the local Streamlit timeline viewer
asd gui /path/to/session_folder
```

### Tests

```bash
pytest tests/ -v
```

---

## License & Public Domain Dedication

All original work in this repository — Python source code (`src/`), test suite (`tests/`), static web interface (`index.html`, `css/`, `js/`), synthetic data generators, workflows, and documentation — is dedicated to the **Public Domain under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/)**. See the full legal text in [LICENSE](LICENSE).

External Python runtime and development packages installed via `pip` (declared in `pyproject.toml`, such as `astropy`, `photutils`, `numpy`, `scipy`, `pandas`, `pydantic`, `typer`, `rich`, `streamlit`, `plotly`, and `pytest`) are third-party works and retain their respective upstream licenses. The static web interface contains no embedded or CDN-loaded third-party libraries.
