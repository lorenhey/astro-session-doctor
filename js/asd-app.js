/**
 * astro-session-doctor — Client Audit Controller v2.0.0
 * Manages System/Light/Dark theme toggle, session loading, interactive plots,
 * subframe quality filtering, and JSON/CSV/text report exports.
 * Public Domain — CC0 1.0 Universal
 */

(function () {
  'use strict';

  let currentSession = null;
  let currentReport = null;
  let timelineMeta = null;
  let skyMeta = null;
  let hoverFrameIndex = null;

  const THEME_STORAGE_KEY = 'asd-theme';

  document.addEventListener('DOMContentLoaded', function () {
    initThemeControl();
    initApp();
  });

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
      select.innerHTML = '';
      window.ASDCatalog.getAllSessions().forEach(function (s) {
        const opt = document.createElement('option');
        opt.value = s.id;
        opt.textContent = s.name;
        select.appendChild(opt);
      });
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
    setStatus('Loaded synthetic reference session: ' + currentSession.target, false);
    updateUI();
  }

  function setStatus(message, isError) {
    const el = document.getElementById('statusMessage');
    if (!el) return;
    el.textContent = message || '';
    el.classList.toggle('is-error', Boolean(isError));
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
    if (typeof val !== 'number' || !Number.isFinite(val)) return 'UNKNOWN';
    return val.toFixed(digits) + (suffix || '');
  }

  function fmtOrDash(val, digits) {
    if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
    return val.toFixed(digits);
  }

  function textOrUnknown(val) {
    if (val === undefined || val === null || val === '') return 'UNKNOWN';
    return String(val);
  }

  /* ------------------------------------------------------------------
   * UI Render Pipeline
   * ------------------------------------------------------------------ */
  function updateUI() {
    if (!currentSession || !window.ASDEngine) return;
    currentReport = window.ASDEngine.diagnoseSession(currentSession);

    renderHeader();
    renderMetadataTable();
    renderFindings();
    renderGuidingTable();
    renderTiltTable();
    renderStatsTable();
    renderSubframesTable();
    renderAllCharts();
    updateReadouts(null);
  }

  function renderHeader() {
    const titleEl = document.getElementById('sessionTitle');
    if (titleEl) titleEl.textContent = textOrUnknown(currentSession.target);

    const tagEl = document.getElementById('verdictTag');
    if (tagEl && currentReport) {
      tagEl.textContent = '[' + currentReport.verdictLabel + ']';
      tagEl.className = 'verdict-tag sev-' + currentReport.verdictLevel;
    }

    const provEl = document.getElementById('sessionProvenance');
    if (provEl) {
      provEl.textContent = 'Source: ' + textOrUnknown(currentSession.provenance || currentSession.name);
    }

    const quickEl = document.getElementById('sessionQuickSummary');
    if (quickEl && currentReport) {
      const c = currentReport.counts;
      const fCount = currentSession.frames ? currentSession.frames.length : 0;
      const gCount = currentSession.guiding_samples ? currentSession.guiding_samples.length : 0;
      quickEl.textContent = fCount + ' subframes, ' + gCount + ' guide samples | Findings: ' +
        c.critical + ' critical, ' + c.major + ' major, ' + c.moderate + ' minor/moderate';
    }

    const scenEl = document.getElementById('sessionScenario');
    if (scenEl) {
      scenEl.textContent = currentSession.intendedPathology || '';
    }
  }

  function renderMetadataTable() {
    const tbody = document.getElementById('metadataBody');
    if (!tbody) return;
    const s = currentSession;
    const fCount = Array.isArray(s.frames) ? s.frames.length : 0;
    const exposureStr = (typeof s.exposure_sec === 'number' && Number.isFinite(s.exposure_sec))
      ? (s.exposure_sec + ' s' + (fCount > 0 ? ' (' + ((s.exposure_sec * fCount) / 3600).toFixed(2) + ' h total)' : ''))
      : 'UNKNOWN';

    const focalStr = (typeof s.focalLength_mm === 'number' && Number.isFinite(s.focalLength_mm))
      ? (s.focalLength_mm + ' mm')
      : 'UNKNOWN';

    const scaleStr = (typeof s.pixelScale_arcsec === 'number' && Number.isFinite(s.pixelScale_arcsec))
      ? (s.pixelScale_arcsec.toFixed(2) + ' "/px')
      : 'UNKNOWN';

    const tempStats = currentReport && currentReport.stats ? currentReport.stats.temperature : null;
    const tempStr = tempStats && tempStats.count > 0
      ? (tempStats.median.toFixed(1) + ' \u00B0C (range ' + tempStats.min.toFixed(1) + ' to ' + tempStats.max.toFixed(1) + ' \u00B0C)')
      : 'UNKNOWN';

    const fwhmStats = currentReport && currentReport.stats ? currentReport.stats.fwhm : null;
    const fwhmStr = fwhmStats && fwhmStats.count > 0
      ? (fwhmStats.median.toFixed(2) + '" median (\u00B1' + fwhmStats.std.toFixed(2) + '" std)')
      : 'UNKNOWN';

    const rows = [
      ['Target', textOrUnknown(s.target), 'Optics', textOrUnknown(s.telescope)],
      ['Sensor', textOrUnknown(s.camera), 'Filter', textOrUnknown(s.filter)],
      ['Focal Length', focalStr, 'Plate Scale', scaleStr],
      ['Exposure', exposureStr, 'Subframes', String(fCount)],
      ['Median FWHM', fwhmStr, 'Ambient Temp', tempStr]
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
        '<span class="finding-sev sev-nominal">[NOMINAL]</span>' +
        '<span class="finding-title">No cross-evidence degradation detected</span>' +
        '</div>' +
        '<p class="finding-impact">Measured FWHM, stellar eccentricity, guiding RMS, corner symmetry, and sky counts remained within nominal thresholds across the loaded dataset.</p>' +
        '</article>';
    } else {
      container.innerHTML = findings.map(function (f) {
        const sevKey = f.severity === 'CRITICAL' ? 'critical'
          : (f.severity === 'MAJOR' ? 'major' : 'moderate');
        return '<article class="finding-entry">' +
          '<div class="finding-head">' +
          '<span class="finding-sev sev-' + sevKey + '">[' + esc(f.severity) + ']</span>' +
          '<span class="finding-title">' + esc(f.title) + '</span>' +
          '<span class="finding-cat">(' + esc(f.category) + ')</span>' +
          '</div>' +
          '<p class="finding-impact">' + esc(f.impact) + '</p>' +
          '<ul class="finding-evidence">' +
          f.evidence.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') +
          '</ul>' +
          '<p class="finding-remedy"><strong>Check / Action:</strong> ' + esc(f.remedy) + '</p>' +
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
      tbody.innerHTML = '<tr><td colspan="5" class="mono">UNKNOWN — no guiding summary in loaded file</td></tr>';
      return;
    }

    const ratio = (typeof gs.ra_rms === 'number' && typeof gs.dec_rms === 'number' && gs.dec_rms > 0)
      ? (gs.ra_rms / gs.dec_rms).toFixed(2)
      : 'UNKNOWN';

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
      tbody.innerHTML = '<tr><td colspan="4" class="mono">UNKNOWN — no 5-zone focal plane measurements in loaded file</td></tr>';
      return;
    }

    const cFwhm = q.center.fwhm;
    const entries = [
      ['Center', q.center],
      ['Top-Left', q.top_left],
      ['Top-Right', q.top_right],
      ['Bottom-Left', q.bottom_left],
      ['Bottom-Right', q.bottom_right]
    ];

    tbody.innerHTML = entries.map(function (entry) {
      const name = entry[0];
      const m = entry[1];
      if (!m || typeof m.fwhm !== 'number') {
        return '<tr><td>' + esc(name) + '</td><td class="num">UNKNOWN</td><td class="num">UNKNOWN</td><td class="num">UNKNOWN</td></tr>';
      }
      const deltaPct = cFwhm > 0 ? ((m.fwhm - cFwhm) / cFwhm) * 100 : 0;
      const deltaStr = name === 'Center' ? 'ref' : ((deltaPct >= 0 ? '+' : '') + deltaPct.toFixed(1) + '%');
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
      ['FWHM (arcsec)', st.fwhm, 2],
      ['Stellar Eccentricity', st.eccentricity, 2],
      ['Ambient Temperature (\u00B0C)', st.temperature, 2],
      ['Sky Background (ADU)', st.background, 0],
      ['Detected Star Count', st.stars, 0],
      ['Total Guiding RMS (arcsec)', st.guiding, 2]
    ];

    tbody.innerHTML = rows.map(function (item) {
      const label = item[0];
      const obj = item[1];
      const d = item[2];
      if (!obj || obj.count === 0) {
        return '<tr><td>' + esc(label) + '</td><td class="num" colspan="6">UNKNOWN (0 samples)</td></tr>';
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
      tbody.innerHTML = '<tr><td colspan="10" class="mono">UNKNOWN — no subframe records in loaded file</td></tr>';
      if (summaryEl) summaryEl.textContent = '0 subframes loaded.';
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
      const ts = f.timestamp ? String(f.timestamp).replace('T', ' ').replace('Z', '') : 'UNKNOWN';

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
        '<td><span class="' + (keep ? 'decision-keep' : 'decision-reject') + '">' + (keep ? 'KEEP' : 'REJECT') + '</span></td>' +
        '</tr>'
      );
    });

    tbody.innerHTML = rowsHtml.length > 0
      ? rowsHtml.join('')
      : '<tr><td colspan="10" class="mono">All subframes rejected by current thresholds.</td></tr>';

    if (summaryEl) {
      const rejected = frames.length - keptCount;
      const keptPct = ((keptCount / frames.length) * 100).toFixed(1);
      const rejPct = ((rejected / frames.length) * 100).toFixed(1);
      summaryEl.textContent = 'Kept: ' + keptCount + ' / ' + frames.length + ' (' + keptPct + '%)  |  Rejected: ' + rejected + ' (' + rejPct + '%)';
    }
  }

  /* ------------------------------------------------------------------
   * Charts & Pointer Crosshair Inspection
   * ------------------------------------------------------------------ */
  function renderAllCharts() {
    if (!currentSession || !window.ASDPlotter) return;

    const timelineCanvas = document.getElementById('canvasTimeline');
    if (timelineCanvas) {
      timelineMeta = window.ASDPlotter.drawTimeline(timelineCanvas, currentSession, { hoverIndex: hoverFrameIndex });
    }

    const guidingCanvas = document.getElementById('canvasGuiding');
    if (guidingCanvas) {
      window.ASDPlotter.drawGuidingScatter(guidingCanvas, currentSession);
    }

    const tiltCanvas = document.getElementById('canvasTilt');
    if (tiltCanvas) {
      window.ASDPlotter.drawTiltVectorField(tiltCanvas, currentSession);
    }

    const skyCanvas = document.getElementById('canvasSky');
    if (skyCanvas) {
      skyMeta = window.ASDPlotter.drawSkyTransparency(skyCanvas, currentSession, { hoverIndex: hoverFrameIndex });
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
      if (tEl) tEl.textContent = frames.length > 0
        ? 'Move pointer across plot to inspect individual subframes.'
        : 'No subframe timeline available in loaded file.';
      if (sEl) sEl.textContent = frames.length > 0
        ? 'Move pointer across plot to inspect background ADU and star counts.'
        : 'No sky transparency series available in loaded file.';
      return;
    }

    const f = frames[idx];
    const ts = f.timestamp ? String(f.timestamp).replace('T', ' ').replace('Z', ' UTC') : 'UNKNOWN';
    if (tEl) {
      tEl.textContent = 'Frame #' + f.frame_number + ' | ' + ts +
        ' | FWHM: ' + fmt(f.fwhm_arcsec, 2, '"') +
        ' | HFD: ' + fmt(f.hfd_px, 2, ' px') +
        ' | Ecc: ' + fmt(f.eccentricity, 2, '') +
        ' | Temp: ' + fmt(f.temperature, 2, ' \u00B0C') +
        ' | RMS: ' + fmt(f.guide_rms_total, 2, '"');
    }
    if (sEl) {
      sEl.textContent = 'Frame #' + f.frame_number + ' | ' + ts +
        ' | Sky BG: ' + fmt(f.background_median, 0, ' ADU') +
        ' | Stars: ' + fmt(f.stars_detected, 0, '') +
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
        generator: 'astro-session-doctor v2.0.0'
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
    setStatus('Exported ' + filename, false);
  }

  function copySummaryToClipboard() {
    if (!currentSession || !currentReport) return;
    const r = currentReport;
    const lines = [
      'astro-session-doctor v2.0.0 — Session Audit Summary',
      'Target: ' + textOrUnknown(currentSession.target),
      'Source: ' + textOrUnknown(currentSession.provenance || currentSession.name),
      'Status: ' + r.verdictLabel,
      'Subframes: ' + (currentSession.frames ? currentSession.frames.length : 0),
      'Findings (' + r.findings.length + '):'
    ];
    if (r.findings.length === 0) {
      lines.push('- [NOMINAL] No cross-evidence pathologies detected.');
    } else {
      r.findings.forEach(function (f) {
        lines.push('- [' + f.severity + '] ' + f.title);
        f.evidence.forEach(function (e) { lines.push('    * ' + e); });
        lines.push('    Action: ' + f.remedy);
      });
    }
    const text = lines.join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setStatus('Plain-text audit summary copied to clipboard.', false);
      }).catch(function () {
        setStatus('Clipboard write blocked by browser permissions.', true);
      });
    } else {
      setStatus('Clipboard API not available in this browser context.', true);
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
            throw new Error('JSON must contain a frames or guiding_samples array.');
          }
          sess.provenance = sess.provenance || ('Local JSON file: ' + file.name);
          currentSession = sess;
          hoverFrameIndex = null;
          clearFilters();
          setStatus('Loaded JSON: ' + file.name + ' (' + (sess.frames ? sess.frames.length : 0) + ' frames)', false);
          updateUI();
        } else if (lower.endsWith('.csv')) {
          currentSession = window.ASDEngine.parseCsvSession(text, file.name);
          hoverFrameIndex = null;
          clearFilters();
          setStatus('Loaded CSV: ' + file.name + ' (' + currentSession.frames.length + ' frames)', false);
          updateUI();
        } else if (lower.endsWith('.txt')) {
          currentSession = window.ASDEngine.parsePhd2Log(text, file.name);
          hoverFrameIndex = null;
          clearFilters();
          setStatus('Loaded PHD2 log: ' + file.name + ' (' + currentSession.guiding_samples.length + ' guide samples)', false);
          updateUI();
        } else {
          setStatus('Unsupported extension. Expected .json, .csv, or PHD2 .txt.', true);
        }
      } catch (err) {
        setStatus('Parse error: ' + err.message, true);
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
