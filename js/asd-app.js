/**
 * astro-session-doctor — Controlador de auditoría en cliente / Client Audit Controller v1.1.0
 * Gestiona selector de idioma ES/EN, tema Sistema/Claro/Oscuro, carga de sesiones,
 * gráficos interactivos, filtro de calidad de tomas y exportación JSON/CSV/texto.
 * Manages ES/EN language switch, System/Light/Dark theme toggle, session loading,
 * interactive plots, subframe quality filtering, and JSON/CSV/text report exports.
 * Dominio público / Public Domain — CC0 1.0 Universal
 */

(function () {
  'use strict';

  let currentSession = null;
  let currentReport = null;
  let timelineMeta = null;
  let skyMeta = null;
  let hoverFrameIndex = null;
  let currentLang = 'es';
  let lastStatus = null;

  const THEME_STORAGE_KEY = 'asd-theme';
  const LANG_STORAGE_KEY = 'asd-lang';

  const I18N = {
    es: {
      pageTitle: 'astro-session-doctor — Auditoría de sesiones de captura astronómica',
      'site.meta': 'v1.1.0 · Auditoría y control de sesión',
      'site.desc': 'Correlación por evidencia cruzada de PSF, guiado, deriva térmica, planitud de campo y transparencia del cielo.',
      'ctrl.theme': 'Tema',
      'theme.system': 'Sistema',
      'theme.light': 'Claro',
      'theme.dark': 'Oscuro',
      'ctrl.sessionInput': 'Entrada de sesión',
      'ctrl.refSessions': 'Sesiones sintéticas de referencia',
      'ctrl.loadLocal': 'Cargar archivo local',
      'ctrl.loadHint': 'Arrastre o seleccione <code>.json</code>, <code>.csv</code> o <code>.txt</code> de PHD2',
      'nav.heading': 'Contenido',
      'nav.metadata': 'Metadatos y tren óptico',
      'nav.findings': 'Hallazgos diagnósticos',
      'nav.timeline': 'Línea temporal PSF y térmica',
      'nav.guidingField': 'Guiado y mapa de campo',
      'nav.sky': 'Cielo y transparencia',
      'nav.subframes': 'Estadísticas y filtro de tomas',
      'nav.definitions': 'Definiciones de métricas y CLI',
      'ctrl.export': 'Exportar',
      'btn.exportJson': 'Exportar JSON',
      'btn.exportCsv': 'Exportar CSV',
      'btn.copySummary': 'Copiar informe de texto',
      'sec.metadata': '1. Metadatos de sesión y tren óptico',
      'sec.findings': '2. Hallazgos diagnósticos por evidencia cruzada',
      'sec.findingsNote': 'Los umbrales de una sola métrica nunca se consideran prueba de una causa única. Cada hallazgo contrasta la evolución de la PSF con la temperatura, el RMS de guiado, la excentricidad estelar, la simetría en esquinas y el conteo de cielo.',
      'sec.checksTitle': 'Verificaciones recomendadas para la próxima sesión',
      'sec.timeline': '3. Línea temporal de PSF y temperatura',
      'plot.timelineName': 'FWHM por toma (arcseg) vs. temperatura ambiental (°C)',
      'plot.keyFwhm': 'FWHM (″)',
      'plot.keyTemp': 'Temp (°C)',
      'plot.keyOutlier': 'Exc > 0.50 o RMS > 1.4″',
      'sec.guidingField': '4. Distribución de guiado y mapa de campo en 5 zonas',
      'plot.guidingName': 'Error de seguimiento PHD2 (AR vs. Dec)',
      'plot.key1Sigma': 'Elipse 1σ',
      'plot.key2Sigma': 'Elipse 2σ',
      'th.raRms': 'RMS AR (″)',
      'th.decRms': 'RMS Dec (″)',
      'th.totalRms': 'RMS total (″)',
      'th.raDecRatio': 'Relación AR/Dec',
      'th.samples': 'Muestras',
      'plot.tiltName': 'PSF y tilt del plano focal en 5 zonas',
      'th.zone': 'Zona',
      'th.deltaCenter': 'Δ vs. centro',
      'th.eccentricity': 'Excentricidad',
      'sec.sky': '5. Fondo de cielo y conteo de estrellas detectadas',
      'plot.skyName': 'Indicador de transparencia relativa: mediana de cielo (ADU) vs. conteo de estrellas',
      'plot.keySky': 'Mediana de cielo (ADU)',
      'plot.keyStars': 'Estrellas detectadas',
      'sec.subframes': '6. Estadísticas agregadas y filtro de calidad de tomas',
      'sec.distSummary': 'Resumen de distribución de la sesión',
      'th.metric': 'Métrica',
      'th.mean': 'Media',
      'th.median': 'Mediana',
      'th.std': 'Desv. est.',
      'th.min': 'Mín.',
      'th.max': 'Máx.',
      'th.iqr': 'RIC',
      'cull.legend': 'Umbrales de descarte de tomas',
      'cull.maxFwhm': 'FWHM máx. (″)',
      'cull.maxEcc': 'Excentricidad máx.',
      'cull.maxRms': 'RMS guiado máx. (″)',
      'cull.none': 'ninguno',
      'cull.showRejected': 'Mostrar filas descartadas',
      'cull.reset': 'Restablecer',
      'cull.exportKept': 'Exportar CSV aceptadas',
      'th.timestamp': 'Marca temporal (UTC)',
      'th.eccShort': 'Exc',
      'th.bgAdu': 'Fondo (ADU)',
      'th.stars': 'Estrellas',
      'th.decision': 'Decisión',
      'sec.definitions': '7. Definiciones de métricas y CLI local en Python',
      'def.fwhmTitle': 'Función de dispersión puntual (PSF) gaussiana y FWHM',
      'def.fwhmDesc': 'Anchura a media altura (Full Width at Half Maximum) derivada de la desviación estándar gaussiana 2D <var>&sigma;</var>. El FWHM medido en imagen combina seeing atmosférico, óptica, error de enfoque, seguimiento y muestreo del píxel; no se equipara directamente al seeing atmosférico.',
      'def.eccTitle': 'Excentricidad estelar',
      'def.eccDesc': 'Medida de elongación de la PSF a partir de la relación de semiejes (<var>a</var> semieje mayor, <var>b</var> semieje menor). Valores <var>e</var> &lt; 0.35 suelen verse circulares; <var>e</var> &gt; 0.45 indica elongación medible por guiado, deriva por viento o aberración fuera de eje.',
      'def.rmsTitle': 'RMS total de guiado',
      'def.rmsDesc': 'Suma en cuadratura de los errores de guiado en Ascensión Recta y Declinación provenientes de registros PHD2. La degradación de guiado se evalúa respecto de la escala de placa (típicamente apuntando a RMS<sub>total</sub> &le; 0.5 &times; escala) y se contrasta con la excentricidad estelar.',
      'def.cfzTitle': 'Zona crítica de enfoque (CFZ)',
      'def.cfzDesc': 'Tolerancia aproximada de desenfoque axial para un error de frente de onda de &lambda;/4 (relación de Strehl &approx; 0.80) a longitud de onda <var>&lambda;</var> y relación focal <var>f</var><sub>#</sub>.',
      'sec.cliTitle': 'Paquete Python local y CLI',
      'sec.cliNote': 'Para directorios de archivos FITS en bruto, detección estelar con Astropy/Photutils y correlación local de registros PHD2 sin subir archivos a ningún servidor, ejecute la CLI de Python de forma local:',
      'cli.snippet': 'git clone https://github.com/lorenhey/astro-session-doctor.git\ncd astro-session-doctor\npip install -e .[dev]\n\n# Auditar un directorio real con tomas FITS y registros PHD2 (ES por defecto; --lang en para inglés)\nasd analyze /path/to/session_folder\n\n# Generar y analizar una sesión sintética local FITS + PHD2\nasd demo\n\n# Iniciar el visor local de línea temporal en Streamlit\nasd gui /path/to/session_folder\n\n# Ejecutar las pruebas unitarias automatizadas\npytest tests/ -v',
      'footer.repo': 'Repositorio en GitHub',
      'footer.license': 'El código fuente original, las pruebas, la documentación y esta herramienta web estática están dedicados al <strong>Dominio Público &mdash; <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0 1.0 Universal</a></strong> (<a href="LICENSE">LICENSE</a>). Las dependencias externas de Python listadas en <code>pyproject.toml</code> conservan sus respectivas licencias.',
      'aria.sidebar': 'Controles e índice de la sesión',
      'aria.themeGroup': 'Tema de color',
      'aria.upload': 'Cargar archivo local JSON, CSV o registro PHD2',
      'aria.nav': 'Secciones del informe de auditoría',
      'aria.metaTable': 'Metadatos de la sesión',
      'aria.timelineCanvas': 'Línea temporal de FWHM y temperatura ambiental',
      'aria.guidingCanvas': 'Dispersión de guiado PHD2 en AR versus Dec',
      'aria.guidingTable': 'Resumen de guiado',
      'aria.tiltCanvas': 'Mapa de PSF en cinco zonas del plano focal',
      'aria.tiltTable': 'Mediciones del plano focal en cinco zonas',
      'aria.skyCanvas': 'Mediana del fondo de cielo versus conteo de estrellas detectadas',
      'aria.statsTable': 'Estadísticas agregadas de la sesión',
      'aria.subframesTable': 'Tabla de telemetría por toma',
      unknown: 'DESCONOCIDO',
      sourcePrefix: 'Origen: ',
      subframesWord: 'tomas',
      guideSamplesWord: 'muestras de guiado',
      findingsWord: 'Hallazgos',
      criticalWord: 'críticos',
      majorWord: 'mayores',
      minorModWord: 'menores/moderados',
      metaTarget: 'Objeto',
      metaOptics: 'Óptica',
      metaSensor: 'Sensor',
      metaFilter: 'Filtro',
      metaFocal: 'Distancia focal',
      metaScale: 'Escala de placa',
      metaExposure: 'Exposición',
      metaSubframes: 'Tomas',
      metaMedianFwhm: 'FWHM mediano',
      metaAmbientTemp: 'Temp. ambiental',
      totalHoursSuffix: ' h totales',
      rangeWord: 'rango',
      toWord: 'a',
      medianWord: 'mediana',
      stdWord: 'desv. est.',
      nominalTag: '[NOMINAL]',
      nominalTitle: 'No se detectó degradación por evidencia cruzada',
      nominalImpact: 'El FWHM medido, la excentricidad estelar, el RMS de guiado, la simetría en esquinas y el conteo de cielo permanecieron dentro de umbrales nominales en el conjunto cargado.',
      checkAction: 'Verificación / Acción:',
      noGuidingSummary: 'DESCONOCIDO — no hay resumen de guiado en el archivo cargado',
      noTiltSummary: 'DESCONOCIDO — no hay mediciones de plano focal en 5 zonas en el archivo cargado',
      zoneCenter: 'Centro',
      zoneTL: 'Superior izquierda',
      zoneTR: 'Superior derecha',
      zoneBL: 'Inferior izquierda',
      zoneBR: 'Inferior derecha',
      refLabel: 'ref',
      statFwhm: 'FWHM (arcseg)',
      statEcc: 'Excentricidad estelar',
      statTemp: 'Temperatura ambiental (°C)',
      statBg: 'Fondo de cielo (ADU)',
      statStars: 'Conteo de estrellas detectadas',
      statGuide: 'RMS total de guiado (arcseg)',
      zeroSamples: 'DESCONOCIDO (0 muestras)',
      noSubframes: 'DESCONOCIDO — no hay registros de tomas en el archivo cargado',
      zeroSubframesLoaded: '0 tomas cargadas.',
      allRejected: 'Todas las tomas fueron descartadas por los umbrales actuales.',
      decisionKeep: 'CONSERVAR',
      decisionReject: 'DESCARTAR',
      keptLabel: 'Conservadas',
      rejectedLabel: 'Descartadas',
      timelineHint: 'Mueva el puntero sobre el gráfico para inspeccionar tomas individuales.',
      timelineEmpty: 'No hay línea temporal de tomas disponible en el archivo cargado.',
      skyHint: 'Mueva el puntero sobre el gráfico para inspeccionar el fondo en ADU y el conteo de estrellas.',
      skyEmpty: 'No hay serie de transparencia del cielo disponible en el archivo cargado.',
      framePrefix: 'Toma #',
      readoutEcc: 'Exc',
      readoutSkyBg: 'Cielo',
      readoutStars: 'Estrellas',
      reportHeader: 'astro-session-doctor v1.1.0 — Resumen de auditoría de sesión',
      reportTarget: 'Objeto: ',
      reportSource: 'Origen: ',
      reportStatus: 'Estado: ',
      reportSubframes: 'Tomas: ',
      reportFindings: 'Hallazgos',
      reportNominalLine: '- [NOMINAL] No se detectaron patologías por evidencia cruzada.',
      reportActionPrefix: '    Acción: ',
      statusLoadedRef: 'Sesión sintética de referencia cargada: ',
      statusExported: 'Exportado ',
      statusCopied: 'Resumen de auditoría en texto plano copiado al portapapeles.',
      statusClipBlocked: 'La escritura en el portapapeles fue bloqueada por los permisos del navegador.',
      statusClipUnavailable: 'API de portapapeles no disponible en este contexto del navegador.',
      statusLoadedJson: 'JSON cargado: ',
      statusLoadedCsv: 'CSV cargado: ',
      statusLoadedPhd2: 'Registro PHD2 cargado: ',
      statusUnsupportedExt: 'Extensión no soportada. Se esperaba .json, .csv o .txt de PHD2.',
      statusParseError: 'Error de lectura: ',
      errJsonSchema: 'El JSON debe contener un arreglo frames o guiding_samples.',
      localJsonProv: 'Archivo JSON local: '
    },
    en: {
      pageTitle: 'astro-session-doctor — Astronomical Acquisition Session Audit',
      'site.meta': 'v1.1.0 · Session Audit & QA',
      'site.desc': 'Cross-evidence correlation of PSF, guiding, thermal drift, field flatness, and sky transparency.',
      'ctrl.theme': 'Theme',
      'theme.system': 'System',
      'theme.light': 'Light',
      'theme.dark': 'Dark',
      'ctrl.sessionInput': 'Session Input',
      'ctrl.refSessions': 'Synthetic reference sessions',
      'ctrl.loadLocal': 'Load local file',
      'ctrl.loadHint': 'Drop or select <code>.json</code>, <code>.csv</code>, or PHD2 <code>.txt</code>',
      'nav.heading': 'Contents',
      'nav.metadata': 'Metadata & Optical Train',
      'nav.findings': 'Diagnostic Findings',
      'nav.timeline': 'PSF & Thermal Timeline',
      'nav.guidingField': 'Guiding & Field Map',
      'nav.sky': 'Sky & Transparency',
      'nav.subframes': 'Statistics & Subframe Filter',
      'nav.definitions': 'Metric Definitions & CLI',
      'ctrl.export': 'Export',
      'btn.exportJson': 'Export JSON',
      'btn.exportCsv': 'Export CSV',
      'btn.copySummary': 'Copy Text Report',
      'sec.metadata': '1. Session Metadata & Optical Train',
      'sec.findings': '2. Cross-Evidence Diagnostic Findings',
      'sec.findingsNote': 'Single-metric thresholds are never treated as proof of a single cause. Each finding cross-checks PSF evolution against temperature, guiding RMS, stellar eccentricity, corner symmetry, and sky counts.',
      'sec.checksTitle': 'Recommended Next-Session Checks',
      'sec.timeline': '3. PSF & Thermal Timeline',
      'plot.timelineName': 'Subframe FWHM (arcsec) vs. Ambient Temperature (°C)',
      'plot.keyFwhm': 'FWHM (″)',
      'plot.keyTemp': 'Temp (°C)',
      'plot.keyOutlier': 'Ecc > 0.50 or RMS > 1.4″',
      'sec.guidingField': '4. Guiding Distribution & 5-Zone Field Map',
      'plot.guidingName': 'PHD2 Tracking Error (RA vs. Dec)',
      'plot.key1Sigma': '1σ ellipse',
      'plot.key2Sigma': '2σ ellipse',
      'th.raRms': 'RA RMS (″)',
      'th.decRms': 'Dec RMS (″)',
      'th.totalRms': 'Total RMS (″)',
      'th.raDecRatio': 'RA/Dec Ratio',
      'th.samples': 'Samples',
      'plot.tiltName': '5-Zone Focal Plane PSF & Tilt',
      'th.zone': 'Zone',
      'th.deltaCenter': 'Δ vs. Center',
      'th.eccentricity': 'Eccentricity',
      'sec.sky': '5. Sky Background & Detected Star Count',
      'plot.skyName': 'Relative Transparency Proxy: Sky Median (ADU) vs. Star Count',
      'plot.keySky': 'Sky median (ADU)',
      'plot.keyStars': 'Detected stars',
      'sec.subframes': '6. Aggregate Statistics & Subframe Quality Filter',
      'sec.distSummary': 'Session Distribution Summary',
      'th.metric': 'Metric',
      'th.mean': 'Mean',
      'th.median': 'Median',
      'th.std': 'Std',
      'th.min': 'Min',
      'th.max': 'Max',
      'th.iqr': 'IQR',
      'cull.legend': 'Subframe Cull Thresholds',
      'cull.maxFwhm': 'Max FWHM (″)',
      'cull.maxEcc': 'Max Eccentricity',
      'cull.maxRms': 'Max Guide RMS (″)',
      'cull.none': 'none',
      'cull.showRejected': 'Show rejected rows',
      'cull.reset': 'Reset',
      'cull.exportKept': 'Export Kept CSV',
      'th.timestamp': 'Timestamp (UTC)',
      'th.eccShort': 'Ecc',
      'th.bgAdu': 'BG (ADU)',
      'th.stars': 'Stars',
      'th.decision': 'Decision',
      'sec.definitions': '7. Metric Definitions & Local Python CLI',
      'def.fwhmTitle': 'Gaussian Point Spread Function & FWHM',
      'def.fwhmDesc': 'Full Width at Half Maximum derived from the 2D Gaussian standard deviation <var>&sigma;</var>. Measured image FWHM combines atmospheric seeing, optics, focus error, tracking, and pixel sampling; it is not equated directly to atmospheric seeing.',
      'def.eccTitle': 'Stellar Eccentricity',
      'def.eccDesc': 'Axis-ratio measure of PSF elongation (<var>a</var> semi-major, <var>b</var> semi-minor). Values <var>e</var> &lt; 0.35 are typically visually round; <var>e</var> &gt; 0.45 indicates measurable guiding elongation, wind drift, or off-axis aberration.',
      'def.rmsTitle': 'Total Guiding RMS',
      'def.rmsDesc': 'Quadrature sum of Right Ascension and Declination guide errors from PHD2 logs. Guiding degradation is evaluated relative to image plate scale (typically targeting RMS<sub>total</sub> &le; 0.5 &times; scale) and cross-checked with stellar eccentricity.',
      'def.cfzTitle': 'Critical Focus Zone (CFZ)',
      'def.cfzDesc': 'Approximate axial defocus tolerance for a &lambda;/4 wavefront error (Strehl ratio &approx; 0.80) at wavelength <var>&lambda;</var> and focal ratio <var>f</var><sub>#</sub>.',
      'sec.cliTitle': 'Local Python Package & CLI',
      'sec.cliNote': 'For raw FITS directories, ASTROPY/PHOTUTILS star detection, and local PHD2 log correlation without uploading files anywhere, run the Python CLI locally:',
      'cli.snippet': 'git clone https://github.com/lorenhey/astro-session-doctor.git\ncd astro-session-doctor\npip install -e .[dev]\n\n# Audit a real directory of FITS lights and PHD2 guide logs (Spanish default; --lang en for English)\nasd analyze /path/to/session_folder\n\n# Generate and analyze a local synthetic FITS + PHD2 test session\nasd demo\n\n# Launch the local Streamlit timeline viewer\nasd gui /path/to/session_folder\n\n# Run automated unit tests\npytest tests/ -v',
      'footer.repo': 'GitHub Repository',
      'footer.license': 'Original source code, tests, documentation, and this static web tool are dedicated to the <strong>Public Domain &mdash; <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0 1.0 Universal</a></strong> (<a href="LICENSE">LICENSE</a>). External Python dependencies listed in <code>pyproject.toml</code> retain their respective upstream licenses.',
      'aria.sidebar': 'Session controls and index',
      'aria.themeGroup': 'Color theme',
      'aria.upload': 'Load local JSON, CSV, or PHD2 GuideLog file',
      'aria.nav': 'Audit report sections',
      'aria.metaTable': 'Session metadata',
      'aria.timelineCanvas': 'FWHM and ambient temperature timeline',
      'aria.guidingCanvas': 'PHD2 RA versus Dec guiding scatter',
      'aria.guidingTable': 'Guiding summary',
      'aria.tiltCanvas': 'Five-zone sensor focal plane PSF map',
      'aria.tiltTable': 'Five-zone focal plane measurements',
      'aria.skyCanvas': 'Sky background median versus detected star count',
      'aria.statsTable': 'Session aggregate statistics',
      'aria.subframesTable': 'Subframe telemetry table',
      unknown: 'UNKNOWN',
      sourcePrefix: 'Source: ',
      subframesWord: 'subframes',
      guideSamplesWord: 'guide samples',
      findingsWord: 'Findings',
      criticalWord: 'critical',
      majorWord: 'major',
      minorModWord: 'minor/moderate',
      metaTarget: 'Target',
      metaOptics: 'Optics',
      metaSensor: 'Sensor',
      metaFilter: 'Filter',
      metaFocal: 'Focal Length',
      metaScale: 'Plate Scale',
      metaExposure: 'Exposure',
      metaSubframes: 'Subframes',
      metaMedianFwhm: 'Median FWHM',
      metaAmbientTemp: 'Ambient Temp',
      totalHoursSuffix: ' h total',
      rangeWord: 'range',
      toWord: 'to',
      medianWord: 'median',
      stdWord: 'std',
      nominalTag: '[NOMINAL]',
      nominalTitle: 'No cross-evidence degradation detected',
      nominalImpact: 'Measured FWHM, stellar eccentricity, guiding RMS, corner symmetry, and sky counts remained within nominal thresholds across the loaded dataset.',
      checkAction: 'Check / Action:',
      noGuidingSummary: 'UNKNOWN — no guiding summary in loaded file',
      noTiltSummary: 'UNKNOWN — no 5-zone focal plane measurements in loaded file',
      zoneCenter: 'Center',
      zoneTL: 'Top-Left',
      zoneTR: 'Top-Right',
      zoneBL: 'Bottom-Left',
      zoneBR: 'Bottom-Right',
      refLabel: 'ref',
      statFwhm: 'FWHM (arcsec)',
      statEcc: 'Stellar Eccentricity',
      statTemp: 'Ambient Temperature (°C)',
      statBg: 'Sky Background (ADU)',
      statStars: 'Detected Star Count',
      statGuide: 'Total Guiding RMS (arcsec)',
      zeroSamples: 'UNKNOWN (0 samples)',
      noSubframes: 'UNKNOWN — no subframe records in loaded file',
      zeroSubframesLoaded: '0 subframes loaded.',
      allRejected: 'All subframes rejected by current thresholds.',
      decisionKeep: 'KEEP',
      decisionReject: 'REJECT',
      keptLabel: 'Kept',
      rejectedLabel: 'Rejected',
      timelineHint: 'Move pointer across plot to inspect individual subframes.',
      timelineEmpty: 'No subframe timeline available in loaded file.',
      skyHint: 'Move pointer across plot to inspect background ADU and star counts.',
      skyEmpty: 'No sky transparency series available in loaded file.',
      framePrefix: 'Frame #',
      readoutEcc: 'Ecc',
      readoutSkyBg: 'Sky BG',
      readoutStars: 'Stars',
      reportHeader: 'astro-session-doctor v1.1.0 — Session Audit Summary',
      reportTarget: 'Target: ',
      reportSource: 'Source: ',
      reportStatus: 'Status: ',
      reportSubframes: 'Subframes: ',
      reportFindings: 'Findings',
      reportNominalLine: '- [NOMINAL] No cross-evidence pathologies detected.',
      reportActionPrefix: '    Action: ',
      statusLoadedRef: 'Loaded synthetic reference session: ',
      statusExported: 'Exported ',
      statusCopied: 'Plain-text audit summary copied to clipboard.',
      statusClipBlocked: 'Clipboard write blocked by browser permissions.',
      statusClipUnavailable: 'Clipboard API not available in this browser context.',
      statusLoadedJson: 'Loaded JSON: ',
      statusLoadedCsv: 'Loaded CSV: ',
      statusLoadedPhd2: 'Loaded PHD2 log: ',
      statusUnsupportedExt: 'Unsupported extension. Expected .json, .csv, or PHD2 .txt.',
      statusParseError: 'Parse error: ',
      errJsonSchema: 'JSON must contain a frames or guiding_samples array.',
      localJsonProv: 'Local JSON file: '
    }
  };

  function t(key) {
    const dict = currentLang === 'en' ? I18N.en : I18N.es;
    return dict[key] !== undefined ? dict[key] : (I18N.es[key] !== undefined ? I18N.es[key] : key);
  }

  function locField(session, field) {
    if (!session) return null;
    if (window.ASDCatalog && window.ASDCatalog.getLocalizedField) {
      return window.ASDCatalog.getLocalizedField(session, field, currentLang);
    }
    const code = currentLang === 'en' ? 'en' : 'es';
    if (session.i18n && session.i18n[code] && session.i18n[code][field] !== undefined) {
      return session.i18n[code][field];
    }
    return session[field];
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLangControl();
    initThemeControl();
    initApp();
  });

  /* ------------------------------------------------------------------
   * Language Management (ES / EN — default: ES)
   * ------------------------------------------------------------------ */
  function getStoredLang() {
    try {
      const val = localStorage.getItem(LANG_STORAGE_KEY);
      if (val === 'es' || val === 'en') return val;
    } catch (e) {
      // Storage unavailable
    }
    return 'es';
  }

  function applyStaticTranslations() {
    document.title = t('pageTitle');

    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.dataset.i18n);
    });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      el.innerHTML = t(el.dataset.i18nHtml);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.dataset.i18nAria));
    });
  }

  function populateSessionSelect() {
    const select = document.getElementById('sessionSelect');
    if (!select || !window.ASDCatalog) return;
    const prevValue = select.value;
    select.innerHTML = '';
    window.ASDCatalog.getAllSessions().forEach(function (s) {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = locField(s, 'name') || s.name;
      select.appendChild(opt);
    });
    if (prevValue) {
      select.value = prevValue;
    }
  }

  function applyLang(lang, persist) {
    currentLang = lang === 'en' ? 'en' : 'es';
    document.documentElement.lang = currentLang;
    document.documentElement.dataset.lang = currentLang;

    if (persist) {
      try {
        localStorage.setItem(LANG_STORAGE_KEY, currentLang);
      } catch (e) {
        // Ignore storage errors
      }
    }

    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.langBtn === currentLang));
    });

    applyStaticTranslations();
    populateSessionSelect();
    refreshStatus();
    if (currentSession) {
      updateUI();
    }
  }

  function initLangControl() {
    currentLang = getStoredLang();
    document.documentElement.lang = currentLang;
    document.documentElement.dataset.lang = currentLang;

    document.querySelectorAll('[data-lang-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.langBtn === currentLang));
      btn.addEventListener('click', function () {
        applyLang(btn.dataset.langBtn, true);
      });
    });

    applyStaticTranslations();
  }

  /* ------------------------------------------------------------------
   * Theme Management (System / Light / Dark — default: System)
   * ------------------------------------------------------------------ */
  function getStoredThemePref() {
    try {
      const val = localStorage.getItem(THEME_STORAGE_KEY);
      if (val === 'system' || val === 'light' || val === 'dark') return val;
    } catch (e) {
      // Storage unavailable
    }
    return 'system';
  }

  function resolveTheme(pref) {
    if (pref === 'light' || pref === 'dark') return pref;
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  }

  function applyTheme(pref, persist) {
    const validPref = (pref === 'light' || pref === 'dark') ? pref : 'system';
    const resolved = resolveTheme(validPref);
    document.documentElement.dataset.themePref = validPref;
    document.documentElement.dataset.theme = resolved;

    if (persist) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, validPref);
      } catch (e) {
        // Ignore storage errors
      }
    }

    document.querySelectorAll('[data-theme-btn]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.themeBtn === validPref));
    });

    renderAllCharts();
  }

  function initThemeControl() {
    const initialPref = getStoredThemePref();
    applyTheme(initialPref, false);

    document.querySelectorAll('[data-theme-btn]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyTheme(btn.dataset.themeBtn, true);
      });
    });

    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onMediaChange = function () {
        if ((document.documentElement.dataset.themePref || 'system') === 'system') {
          applyTheme('system', false);
        }
      };
      if (mq.addEventListener) {
        mq.addEventListener('change', onMediaChange);
      } else if (mq.addListener) {
        mq.addListener(onMediaChange);
      }
    }
  }

  /* ------------------------------------------------------------------
   * Main Application Wiring
   * ------------------------------------------------------------------ */
  function initApp() {
    const select = document.getElementById('sessionSelect');
    if (select && window.ASDCatalog) {
      populateSessionSelect();
      select.addEventListener('change', function (e) {
        loadSessionById(e.target.value);
      });
    }

    initFileDrop();
    initPlotHover();
    initCullControls();

    const btnExportJson = document.getElementById('btnExportJson');
    if (btnExportJson) {
      btnExportJson.addEventListener('click', function () {
        handleExport('json', currentSession, false);
      });
    }

    const btnExportCsv = document.getElementById('btnExportCsv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', function () {
        handleExport('csv', currentSession, false);
      });
    }

    const btnCopySummary = document.getElementById('btnCopySummary');
    if (btnCopySummary) {
      btnCopySummary.addEventListener('click', copySummaryToClipboard);
    }

    if (window.ASDCatalog) {
      loadSessionById('ngc-6960');
    }

    window.addEventListener('resize', debounce(function () {
      renderAllCharts();
    }, 150));
  }

  function loadSessionById(id) {
    if (!window.ASDCatalog) return;
    currentSession = window.ASDCatalog.getSessionById(id);
    hoverFrameIndex = null;
    clearFilters();
    setStatusFromFn(function () {
      return t('statusLoadedRef') + textOrUnknown(locField(currentSession, 'target'));
    }, false);
    updateUI();
  }

  function setStatus(message, isError) {
    lastStatus = { fn: function () { return message || ''; }, isError: Boolean(isError) };
    refreshStatus();
  }

  function setStatusFromFn(fn, isError) {
    lastStatus = { fn: fn, isError: Boolean(isError) };
    refreshStatus();
  }

  function refreshStatus() {
    const el = document.getElementById('statusMessage');
    if (!el || !lastStatus) return;
    el.textContent = lastStatus.fn();
    el.classList.toggle('is-error', lastStatus.isError);
  }

  /* ------------------------------------------------------------------
   * Formatting & Escaping Helpers
   * ------------------------------------------------------------------ */
  function esc(val) {
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmt(val, digits, suffix) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return t('unknown');
    return val.toFixed(digits) + (suffix || '');
  }

  function fmtOrDash(val, digits) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
    return val.toFixed(digits);
  }

  function textOrUnknown(val) {
    if (val === undefined || val === null || val === '') return t('unknown');
    return String(val);
  }

  /* ------------------------------------------------------------------
   * UI Render Pipeline
   * ------------------------------------------------------------------ */
  function updateUI() {
    if (!currentSession || !window.ASDEngine) return;
    currentReport = window.ASDEngine.diagnoseSession(currentSession, currentLang);

    renderHeader();
    renderMetadataTable();
    renderFindings();
    renderGuidingTable();
    renderTiltTable();
    renderStatsTable();
    renderSubframesTable();
    renderAllCharts();
    updateReadouts(hoverFrameIndex);
  }

  function renderHeader() {
    const titleEl = document.getElementById('sessionTitle');
    if (titleEl) titleEl.textContent = textOrUnknown(locField(currentSession, 'target'));

    const tagEl = document.getElementById('verdictTag');
    if (tagEl && currentReport) {
      tagEl.textContent = '[' + currentReport.verdictLabel + ']';
      tagEl.className = 'verdict-tag sev-' + currentReport.verdictLevel;
    }

    const provEl = document.getElementById('sessionProvenance');
    if (provEl) {
      const prov = locField(currentSession, 'provenance') || locField(currentSession, 'name');
      provEl.textContent = t('sourcePrefix') + textOrUnknown(prov);
    }

    const quickEl = document.getElementById('sessionQuickSummary');
    if (quickEl && currentReport) {
      const c = currentReport.counts;
      const fCount = currentSession.frames ? currentSession.frames.length : 0;
      const gCount = currentSession.guiding_samples ? currentSession.guiding_samples.length : 0;
      quickEl.textContent = fCount + ' ' + t('subframesWord') + ', ' + gCount + ' ' + t('guideSamplesWord') +
        ' | ' + t('findingsWord') + ': ' +
        c.critical + ' ' + t('criticalWord') + ', ' + c.major + ' ' + t('majorWord') + ', ' + c.moderate + ' ' + t('minorModWord');
    }

    const scenEl = document.getElementById('sessionScenario');
    if (scenEl) {
      scenEl.textContent = locField(currentSession, 'intendedPathology') || '';
    }
  }

  function renderMetadataTable() {
    const tbody = document.getElementById('metadataBody');
    if (!tbody) return;
    const s = currentSession;
    const fCount = Array.isArray(s.frames) ? s.frames.length : 0;
    const exposureStr = (typeof s.exposure_sec === 'number' && Number.isFinite(s.exposure_sec))
      ? (s.exposure_sec + ' s' + (fCount > 0 ? ' (' + ((s.exposure_sec * fCount) / 3600).toFixed(2) + t('totalHoursSuffix') + ')' : ''))
      : t('unknown');

    const focalStr = (typeof s.focalLength_mm === 'number' && Number.isFinite(s.focalLength_mm))
      ? (s.focalLength_mm + ' mm')
      : t('unknown');

    const scaleStr = (typeof s.pixelScale_arcsec === 'number' && Number.isFinite(s.pixelScale_arcsec))
      ? (s.pixelScale_arcsec.toFixed(2) + ' "/px')
      : t('unknown');

    const tempStats = currentReport && currentReport.stats ? currentReport.stats.temperature : null;
    const tempStr = tempStats && tempStats.count > 0
      ? (tempStats.median.toFixed(1) + ' \u00B0C (' + t('rangeWord') + ' ' + tempStats.min.toFixed(1) + ' ' + t('toWord') + ' ' + tempStats.max.toFixed(1) + ' \u00B0C)')
      : t('unknown');

    const fwhmStats = currentReport && currentReport.stats ? currentReport.stats.fwhm : null;
    const fwhmStr = fwhmStats && fwhmStats.count > 0
      ? (fwhmStats.median.toFixed(2) + '" ' + t('medianWord') + ' (\u00B1' + fwhmStats.std.toFixed(2) + '" ' + t('stdWord') + ')')
      : t('unknown');

    const rows = [
      [t('metaTarget'), textOrUnknown(locField(s, 'target')), t('metaOptics'), textOrUnknown(locField(s, 'telescope'))],
      [t('metaSensor'), textOrUnknown(s.camera), t('metaFilter'), textOrUnknown(locField(s, 'filter'))],
      [t('metaFocal'), focalStr, t('metaScale'), scaleStr],
      [t('metaExposure'), exposureStr, t('metaSubframes'), String(fCount)],
      [t('metaMedianFwhm'), fwhmStr, t('metaAmbientTemp'), tempStr]
    ];

    tbody.innerHTML = rows.map(function (r) {
      return '<tr>' +
        '<th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td>' +
        '<th>' + esc(r[2]) + '</th><td>' + esc(r[3]) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderFindings() {
    const container = document.getElementById('findingsList');
    const presContainer = document.getElementById('prescriptionsList');
    if (!container || !currentReport) return;

    const findings = currentReport.findings || [];
    if (findings.length === 0) {
      container.innerHTML =
        '<article class="finding-entry">' +
        '<div class="finding-head">' +
        '<span class="finding-sev sev-nominal">' + esc(t('nominalTag')) + '</span>' +
        '<span class="finding-title">' + esc(t('nominalTitle')) + '</span>' +
        '</div>' +
        '<p class="finding-impact">' + esc(t('nominalImpact')) + '</p>' +
        '</article>';
    } else {
      container.innerHTML = findings.map(function (f) {
        const sevKey = f.severity === 'CRITICAL' ? 'critical'
          : (f.severity === 'MAJOR' ? 'major' : 'moderate');
        const sevDisp = f.severityLabel || f.severity;
        return '<article class="finding-entry">' +
          '<div class="finding-head">' +
          '<span class="finding-sev sev-' + sevKey + '">[' + esc(sevDisp) + ']</span>' +
          '<span class="finding-title">' + esc(f.title) + '</span>' +
          '<span class="finding-cat">(' + esc(f.category) + ')</span>' +
          '</div>' +
          '<p class="finding-impact">' + esc(f.impact) + '</p>' +
          '<ul class="finding-evidence">' +
          f.evidence.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') +
          '</ul>' +
          '<p class="finding-remedy"><strong>' + esc(t('checkAction')) + '</strong> ' + esc(f.remedy) + '</p>' +
          '</article>';
      }).join('');
    }

    if (presContainer) {
      const list = currentReport.prescriptions || [];
      presContainer.innerHTML = list.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('');
    }
  }

  function renderGuidingTable() {
    const tbody = document.getElementById('guidingSummaryBody');
    if (!tbody) return;
    const gs = currentSession.guiding_stats || null;
    const sampleCount = Array.isArray(currentSession.guiding_samples) ? currentSession.guiding_samples.length : 0;

    if (!gs) {
      tbody.innerHTML = '<tr><td colspan="5" class="mono">' + esc(t('noGuidingSummary')) + '</td></tr>';
      return;
    }

    const ratio = (typeof gs.ra_rms === 'number' && typeof gs.dec_rms === 'number' && gs.dec_rms > 0)
      ? (gs.ra_rms / gs.dec_rms).toFixed(2)
      : t('unknown');

    tbody.innerHTML = '<tr>' +
      '<td class="num">' + esc(fmt(gs.ra_rms, 2, '"')) + '</td>' +
      '<td class="num">' + esc(fmt(gs.dec_rms, 2, '"')) + '</td>' +
      '<td class="num">' + esc(fmt(gs.total_rms, 2, '"')) + '</td>' +
      '<td class="num">' + esc(ratio) + '</td>' +
      '<td class="num">' + esc(String(sampleCount)) + '</td>' +
      '</tr>';
  }

  function renderTiltTable() {
    const tbody = document.getElementById('tiltSummaryBody');
    if (!tbody) return;
    const q = currentSession.quadrant_metrics || null;

    if (!q || !q.center) {
      tbody.innerHTML = '<tr><td colspan="4" class="mono">' + esc(t('noTiltSummary')) + '</td></tr>';
      return;
    }

    const cFwhm = q.center.fwhm;
    const entries = [
      [t('zoneCenter'), q.center, true],
      [t('zoneTL'), q.top_left, false],
      [t('zoneTR'), q.top_right, false],
      [t('zoneBL'), q.bottom_left, false],
      [t('zoneBR'), q.bottom_right, false]
    ];

    tbody.innerHTML = entries.map(function (entry) {
      const name = entry[0];
      const m = entry[1];
      const isCenter = entry[2];
      if (!m || typeof m.fwhm !== 'number') {
        return '<tr><td>' + esc(name) + '</td><td class="num">' + esc(t('unknown')) + '</td><td class="num">' + esc(t('unknown')) + '</td><td class="num">' + esc(t('unknown')) + '</td></tr>';
      }
      const deltaPct = cFwhm > 0 ? ((m.fwhm - cFwhm) / cFwhm) * 100 : 0;
      const deltaStr = isCenter ? t('refLabel') : ((deltaPct >= 0 ? '+' : '') + deltaPct.toFixed(1) + '%');
      return '<tr>' +
        '<td>' + esc(name) + '</td>' +
        '<td class="num">' + esc(m.fwhm.toFixed(2)) + '</td>' +
        '<td class="num">' + esc(deltaStr) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(m.ecc, 2)) + '</td>' +
        '</tr>';
    }).join('');
  }

  function renderStatsTable() {
    const tbody = document.getElementById('statsBody');
    if (!tbody || !currentReport) return;
    const st = currentReport.stats;

    const rows = [
      [t('statFwhm'), st.fwhm, 2],
      [t('statEcc'), st.eccentricity, 2],
      [t('statTemp'), st.temperature, 2],
      [t('statBg'), st.background, 0],
      [t('statStars'), st.stars, 0],
      [t('statGuide'), st.guiding, 2]
    ];

    tbody.innerHTML = rows.map(function (item) {
      const label = item[0];
      const obj = item[1];
      const d = item[2];
      if (!obj || obj.count === 0) {
        return '<tr><td>' + esc(label) + '</td><td class="num" colspan="6">' + esc(t('zeroSamples')) + '</td></tr>';
      }
      return '<tr>' +
        '<td>' + esc(label) + '</td>' +
        '<td class="num">' + esc(obj.mean.toFixed(d)) + '</td>' +
        '<td class="num">' + esc(obj.median.toFixed(d)) + '</td>' +
        '<td class="num">' + esc(obj.std.toFixed(d)) + '</td>' +
        '<td class="num">' + esc(obj.min.toFixed(d)) + '</td>' +
        '<td class="num">' + esc(obj.max.toFixed(d)) + '</td>' +
        '<td class="num">' + esc(obj.iqr.toFixed(d)) + '</td>' +
        '</tr>';
    }).join('');
  }

  /* ------------------------------------------------------------------
   * Subframe Quality Filter & Table
   * ------------------------------------------------------------------ */
  function initCullControls() {
    ['filterFwhm', 'filterEcc', 'filterRms', 'filterShowRejected'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', renderSubframesTable);
      if (el) el.addEventListener('change', renderSubframesTable);
    });

    const resetBtn = document.getElementById('btnResetFilters');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        clearFilters();
        renderSubframesTable();
      });
    }

    const exportKeptBtn = document.getElementById('btnExportKeptCsv');
    if (exportKeptBtn) {
      exportKeptBtn.addEventListener('click', function () {
        handleExport('csv', currentSession, true);
      });
    }
  }

  function clearFilters() {
    ['filterFwhm', 'filterEcc', 'filterRms'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const showRej = document.getElementById('filterShowRejected');
    if (showRej) showRej.checked = true;
  }

  function getActiveThresholds() {
    function readNum(id) {
      const el = document.getElementById(id);
      if (!el || el.value.trim() === '') return null;
      const v = parseFloat(el.value);
      return Number.isFinite(v) ? v : null;
    }
    const showRejEl = document.getElementById('filterShowRejected');
    return {
      maxFwhm: readNum('filterFwhm'),
      maxEcc: readNum('filterEcc'),
      maxRms: readNum('filterRms'),
      showRejected: showRejEl ? showRejEl.checked : true
    };
  }

  function evaluateFramePass(frame, thresholds) {
    const fwhm = typeof frame.fwhm_arcsec === 'number' ? frame.fwhm_arcsec : frame.fwhm_px;
    if (thresholds.maxFwhm !== null && typeof fwhm === 'number' && fwhm > thresholds.maxFwhm) return false;
    if (thresholds.maxEcc !== null && typeof frame.eccentricity === 'number' && frame.eccentricity > thresholds.maxEcc) return false;
    if (thresholds.maxRms !== null && typeof frame.guide_rms_total === 'number' && frame.guide_rms_total > thresholds.maxRms) return false;
    return true;
  }

  function renderSubframesTable() {
    const tbody = document.getElementById('subframesBody');
    const summaryEl = document.getElementById('cullSummary');
    if (!tbody || !currentSession) return;

    const frames = Array.isArray(currentSession.frames) ? currentSession.frames : [];
    if (frames.length === 0) {
      tbody.innerHTML = '<tr><td colspan="10" class="mono">' + esc(t('noSubframes')) + '</td></tr>';
      if (summaryEl) summaryEl.textContent = t('zeroSubframesLoaded');
      return;
    }

    const thresholds = getActiveThresholds();
    let keptCount = 0;
    const rowsHtml = [];

    frames.forEach(function (f) {
      const keep = evaluateFramePass(f, thresholds);
      if (keep) keptCount++;
      if (!keep && !thresholds.showRejected) return;

      const fwhmVal = typeof f.fwhm_arcsec === 'number' ? f.fwhm_arcsec : f.fwhm_px;
      const ts = f.timestamp ? String(f.timestamp).replace('T', ' ').replace('Z', '') : t('unknown');

      rowsHtml.push(
        '<tr class="' + (keep ? '' : 'row-rejected') + '">' +
        '<td class="num">' + esc(String(f.frame_number)) + '</td>' +
        '<td class="mono">' + esc(ts) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(fwhmVal, 2)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.hfd_px, 2)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.eccentricity, 2)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.temperature, 2)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.background_median, 0)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.stars_detected, 0)) + '</td>' +
        '<td class="num">' + esc(fmtOrDash(f.guide_rms_total, 2)) + '</td>' +
        '<td><span class="' + (keep ? 'decision-keep' : 'decision-reject') + '">' + esc(keep ? t('decisionKeep') : t('decisionReject')) + '</span></td>' +
        '</tr>'
      );
    });

    tbody.innerHTML = rowsHtml.length > 0
      ? rowsHtml.join('')
      : '<tr><td colspan="10" class="mono">' + esc(t('allRejected')) + '</td></tr>';

    if (summaryEl) {
      const rejected = frames.length - keptCount;
      const keptPct = ((keptCount / frames.length) * 100).toFixed(1);
      const rejPct = ((rejected / frames.length) * 100).toFixed(1);
      summaryEl.textContent = t('keptLabel') + ': ' + keptCount + ' / ' + frames.length + ' (' + keptPct + '%)  |  ' +
        t('rejectedLabel') + ': ' + rejected + ' (' + rejPct + '%)';
    }
  }

  /* ------------------------------------------------------------------
   * Charts & Pointer Crosshair Inspection
   * ------------------------------------------------------------------ */
  function renderAllCharts() {
    if (!currentSession || !window.ASDPlotter) return;

    const timelineCanvas = document.getElementById('canvasTimeline');
    if (timelineCanvas) {
      timelineMeta = window.ASDPlotter.drawTimeline(timelineCanvas, currentSession, { hoverIndex: hoverFrameIndex, lang: currentLang });
    }

    const guidingCanvas = document.getElementById('canvasGuiding');
    if (guidingCanvas) {
      window.ASDPlotter.drawGuidingScatter(guidingCanvas, currentSession, { lang: currentLang });
    }

    const tiltCanvas = document.getElementById('canvasTilt');
    if (tiltCanvas) {
      window.ASDPlotter.drawTiltVectorField(tiltCanvas, currentSession, { lang: currentLang });
    }

    const skyCanvas = document.getElementById('canvasSky');
    if (skyCanvas) {
      skyMeta = window.ASDPlotter.drawSkyTransparency(skyCanvas, currentSession, { hoverIndex: hoverFrameIndex, lang: currentLang });
    }
  }

  function initPlotHover() {
    function bindCanvas(canvasId, getMeta) {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return;
      canvas.addEventListener('mousemove', function (e) {
        const meta = getMeta();
        if (!meta || meta.n < 1) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (x < meta.padding.left || x > meta.padding.left + meta.chartW) {
          if (hoverFrameIndex !== null) {
            hoverFrameIndex = null;
            renderAllCharts();
            updateReadouts(null);
          }
          return;
        }
        const ratio = (x - meta.padding.left) / meta.chartW;
        const idx = Math.max(0, Math.min(meta.n - 1, Math.round(ratio * (meta.n - 1))));
        if (idx !== hoverFrameIndex) {
          hoverFrameIndex = idx;
          renderAllCharts();
          updateReadouts(idx);
        }
      });

      canvas.addEventListener('mouseleave', function () {
        if (hoverFrameIndex !== null) {
          hoverFrameIndex = null;
          renderAllCharts();
          updateReadouts(null);
        }
      });
    }

    bindCanvas('canvasTimeline', function () { return timelineMeta; });
    bindCanvas('canvasSky', function () { return skyMeta; });
  }

  function updateReadouts(idx) {
    const tEl = document.getElementById('timelineReadout');
    const sEl = document.getElementById('skyReadout');
    const frames = currentSession && Array.isArray(currentSession.frames) ? currentSession.frames : [];

    if (idx === null || idx < 0 || idx >= frames.length) {
      if (tEl) tEl.textContent = frames.length > 0 ? t('timelineHint') : t('timelineEmpty');
      if (sEl) sEl.textContent = frames.length > 0 ? t('skyHint') : t('skyEmpty');
      return;
    }

    const f = frames[idx];
    const ts = f.timestamp ? String(f.timestamp).replace('T', ' ').replace('Z', ' UTC') : t('unknown');
    if (tEl) {
      tEl.textContent = t('framePrefix') + f.frame_number + ' | ' + ts +
        ' | FWHM: ' + fmt(f.fwhm_arcsec, 2, '"') +
        ' | HFD: ' + fmt(f.hfd_px, 2, ' px') +
        ' | ' + t('readoutEcc') + ': ' + fmt(f.eccentricity, 2, '') +
        ' | Temp: ' + fmt(f.temperature, 2, ' \u00B0C') +
        ' | RMS: ' + fmt(f.guide_rms_total, 2, '"');
    }
    if (sEl) {
      sEl.textContent = t('framePrefix') + f.frame_number + ' | ' + ts +
        ' | ' + t('readoutSkyBg') + ': ' + fmt(f.background_median, 0, ' ADU') +
        ' | ' + t('readoutStars') + ': ' + fmt(f.stars_detected, 0, '') +
        ' | FWHM: ' + fmt(f.fwhm_arcsec, 2, '"');
    }
  }

  /* ------------------------------------------------------------------
   * Export & Clipboard
   * ------------------------------------------------------------------ */
  function handleExport(format, session, keptOnly) {
    if (!session) return;
    let content = '';
    let mime = 'application/json;charset=utf-8';
    const baseName = 'asd_' + String(session.id || 'session').replace(/[^a-z0-9_-]/gi, '_');
    let filename = baseName + (keptOnly ? '_kept' : '');

    if (format === 'json') {
      filename += '.json';
      content = JSON.stringify({
        session: session,
        audit_report: currentReport,
        generator: 'astro-session-doctor v1.1.0'
      }, null, 2);
    } else {
      filename += '.csv';
      mime = 'text/csv;charset=utf-8';
      const thresholds = getActiveThresholds();
      const sourceFrames = Array.isArray(session.frames) ? session.frames : [];
      const rowsToExport = keptOnly
        ? sourceFrames.filter(function (f) { return evaluateFramePass(f, thresholds); })
        : sourceFrames;

      const headers = ['frame_number', 'timestamp', 'fwhm_arcsec', 'fwhm_px', 'hfd_px', 'eccentricity', 'temperature', 'background_median', 'stars_detected', 'guide_rms_total'];
      const lines = [headers.join(',')].concat(rowsToExport.map(function (f) {
        return headers.map(function (h) {
          return f[h] === undefined || f[h] === null ? '' : String(f[h]);
        }).join(',');
      }));
      content = lines.join('\n');
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setStatusFromFn(function () { return t('statusExported') + filename; }, false);
  }

  function copySummaryToClipboard() {
    if (!currentSession || !currentReport) return;
    const r = currentReport;
    const prov = locField(currentSession, 'provenance') || locField(currentSession, 'name');
    const lines = [
      t('reportHeader'),
      t('reportTarget') + textOrUnknown(locField(currentSession, 'target')),
      t('reportSource') + textOrUnknown(prov),
      t('reportStatus') + r.verdictLabel,
      t('reportSubframes') + (currentSession.frames ? currentSession.frames.length : 0),
      t('reportFindings') + ' (' + r.findings.length + '):'
    ];
    if (r.findings.length === 0) {
      lines.push(t('reportNominalLine'));
    } else {
      r.findings.forEach(function (f) {
        lines.push('- [' + (f.severityLabel || f.severity) + '] ' + f.title);
        f.evidence.forEach(function (e) { lines.push('    * ' + e); });
        lines.push(t('reportActionPrefix') + f.remedy);
      });
    }
    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setStatusFromFn(function () { return t('statusCopied'); }, false);
      }).catch(function () {
        setStatusFromFn(function () { return t('statusClipBlocked'); }, true);
      });
    } else {
      setStatusFromFn(function () { return t('statusClipUnavailable'); }, true);
    }
  }

  /* ------------------------------------------------------------------
   * Local File Ingestion (.json, .csv, PHD2 .txt)
   * ------------------------------------------------------------------ */
  function initFileDrop() {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    if (!dropZone || !fileInput) return;

    dropZone.addEventListener('click', function () { fileInput.click(); });
    dropZone.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    ['dragenter', 'dragover'].forEach(function (evt) {
      dropZone.addEventListener(evt, function (e) {
        e.preventDefault();
        dropZone.classList.add('dragover');
      });
    });

    ['dragleave', 'drop'].forEach(function (evt) {
      dropZone.addEventListener(evt, function (e) {
        e.preventDefault();
        dropZone.classList.remove('dragover');
      });
    });

    dropZone.addEventListener('drop', function (e) {
      const files = e.dataTransfer && e.dataTransfer.files;
      if (files && files.length > 0) handleFile(files[0]);
    });

    fileInput.addEventListener('change', function (e) {
      if (e.target.files && e.target.files.length > 0) {
        handleFile(e.target.files[0]);
        e.target.value = '';
      }
    });
  }

  function handleFile(file) {
    const reader = new FileReader();
    reader.onload = function (e) {
      try {
        const text = String(e.target.result || '');
        const lower = file.name.toLowerCase();

        if (lower.endsWith('.json')) {
          const parsed = JSON.parse(text);
          const sess = parsed.session || parsed;
          if (!sess || (!Array.isArray(sess.frames) && !Array.isArray(sess.guiding_samples))) {
            throw new Error(t('errJsonSchema'));
          }
          if (!sess.provenance) {
            sess.provenance = t('localJsonProv') + file.name;
            sess.i18n = sess.i18n || { es: {}, en: {} };
            sess.i18n.es = Object.assign({ provenance: 'Archivo JSON local: ' + file.name }, sess.i18n.es || {});
            sess.i18n.en = Object.assign({ provenance: 'Local JSON file: ' + file.name }, sess.i18n.en || {});
          }
          currentSession = sess;
          hoverFrameIndex = null;
          clearFilters();
          const fCount = sess.frames ? sess.frames.length : 0;
          setStatusFromFn(function () {
            return t('statusLoadedJson') + file.name + ' (' + fCount + ' ' + t('subframesWord') + ')';
          }, false);
          updateUI();
        } else if (lower.endsWith('.csv')) {
          currentSession = window.ASDEngine.parseCsvSession(text, file.name, currentLang);
          hoverFrameIndex = null;
          clearFilters();
          const fCount = currentSession.frames.length;
          setStatusFromFn(function () {
            return t('statusLoadedCsv') + file.name + ' (' + fCount + ' ' + t('subframesWord') + ')';
          }, false);
          updateUI();
        } else if (lower.endsWith('.txt')) {
          currentSession = window.ASDEngine.parsePhd2Log(text, file.name, currentLang);
          hoverFrameIndex = null;
          clearFilters();
          const gCount = currentSession.guiding_samples.length;
          setStatusFromFn(function () {
            return t('statusLoadedPhd2') + file.name + ' (' + gCount + ' ' + t('guideSamplesWord') + ')';
          }, false);
          updateUI();
        } else {
          setStatusFromFn(function () { return t('statusUnsupportedExt'); }, true);
        }
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        setStatusFromFn(function () { return t('statusParseError') + msg; }, true);
      }
    };
    reader.readAsText(file);
  }

  function debounce(fn, ms) {
    let timer = null;
    return function () {
      const args = arguments;
      const self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }
})();
