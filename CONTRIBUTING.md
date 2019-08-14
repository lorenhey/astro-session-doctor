# Contribuir a astro-session-doctor / Contributing to astro-session-doctor

[Español](#español) · [English](#english)

---

## Español

Agradecemos las contribuciones. Asegúrese de que el proyecto siga siendo una herramienta de diagnóstico técnico y no un procesador de imágenes ni un simple tablero de métricas.

### Desarrollo

1. Clone el repositorio.
2. Cree un entorno virtual e instale las dependencias de desarrollo: `pip install -e .[dev]`
3. Ejecute las pruebas: `pytest`

### Estilo de código

Use `black` e `isort` para formatear el código. Las verificaciones estáticas son bienvenidas.

### Nuevas reglas de hallazgos (Findings)

Las reglas en `analyzer.py` deben basarse estrictamente en **evidencia medible**. Nunca reporte una causa única a partir de una sola métrica sin contexto.

### Pruebas de falsos positivos

Al agregar nuevas heurísticas, escriba pruebas con sesiones sintéticas que produzcan tanto falsos positivos como negativos para calibrar los umbrales.

---

## English

Contributions are welcome. Please keep the project focused as a technical diagnostic tool rather than an image processor or a plain metrics dashboard.

### Development

1. Clone the repository.
2. Create a virtual environment and install development dependencies: `pip install -e .[dev]`
3. Run the test suite: `pytest`

### Code Style

Use `black` and `isort` to format Python code. Static type checks are welcome.

### New Finding Rules

Rules in `analyzer.py` must be strictly grounded in **measurable evidence**. Never report a single root cause from an isolated metric without cross-checking context.

### False-Positive Testing

When adding new heuristics, write tests using synthetic sessions that produce both false positives and false negatives so thresholds can be properly calibrated.
