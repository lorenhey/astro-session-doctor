# astro-session-doctor

[Español](#español) · [English](#english)

---

## Español

Herramienta para analizar sesiones de captura astronómica a partir de archivos FITS y registros de guiado PHD2.

### Características

- Lee encabezados FITS con normalización de alias de palabras clave (`EXPTIME`, `DATE-OBS`, `FILTER`, `CCD-TEMP`, `GAIN`, `OFFSET`, `XBINNING`).
- Mide por toma el fondo de cielo, el conteo de estrellas, la fracción de saturación, el FWHM y la excentricidad mediante ajuste gaussiano 2D (`astropy` y `photutils`).
- Procesa registros de guiado PHD2 y calcula el RMS en AR, Dec y total.
- Detecta deriva de enfoque y degradación de guiado o excentricidad a lo largo de una sesión.
- Incluye un generador de sesiones sintéticas para pruebas, un visor local de línea temporal en Streamlit y una interfaz web estática offline (`index.html`, ES/EN).

### Instalación

Requiere Python 3.10+.

```bash
git clone https://github.com/lorenhey/astro-session-doctor.git
cd astro-session-doctor
pip install -e .[dev]
```

### Uso

```bash
# Analizar un directorio con archivos FITS y registros PHD2 (español por defecto; --lang en para inglés)
asd analyze /path/to/session

# Generar y analizar una sesión sintética en ./demo_session
asd demo

# Iniciar la vista local de línea temporal en Streamlit
asd gui /path/to/session
```

### Pruebas

```bash
pytest tests/ -v
```

### Licencia

El código y la documentación originales de este repositorio están dedicados al dominio público bajo [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) ([LICENSE](LICENSE)). Las dependencias externas listadas en `pyproject.toml` conservan sus respectivas licencias.

---

## English

Tool for analyzing astronomical imaging sessions from FITS frames and PHD2 guide logs.

### Features

- Reads FITS headers with keyword alias normalization (`EXPTIME`, `DATE-OBS`, `FILTER`, `CCD-TEMP`, `GAIN`, `OFFSET`, `XBINNING`).
- Measures per-frame background, star count, saturation fraction, FWHM, and eccentricity via 2D Gaussian fitting (`astropy` and `photutils`).
- Parses PHD2 guide logs and calculates RA, Dec, and total RMS.
- Flags focus drift and guiding/eccentricity degradation across a session.
- Includes a synthetic session generator for testing, a local Streamlit timeline view, and a static offline web audit interface (`index.html`, ES/EN).

### Installation

Requires Python 3.10+.

```bash
git clone https://github.com/lorenhey/astro-session-doctor.git
cd astro-session-doctor
pip install -e .[dev]
```

### Usage

```bash
# Analyze a directory containing FITS files and PHD2 logs (Spanish default; use --lang en for English)
asd analyze /path/to/session

# Generate and analyze a synthetic session in ./demo_session
asd demo

# Launch the local Streamlit timeline view
asd gui /path/to/session
```

### Tests

```bash
pytest tests/ -v
```

### License

Original code and documentation in this repository are dedicated to the public domain under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/) ([LICENSE](LICENSE)). External dependencies listed in `pyproject.toml` retain their respective licenses.
