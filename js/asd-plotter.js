/**
 * astro-session-doctor — Graficador científico Canvas 2D / Canvas 2D Scientific Plotter v1.1.0
 * Gráficos clásicos en blanco y negro adaptables a temas Claro y Oscuro.
 * Classic black-and-white publication plots adapting to Light and Dark themes.
 * Dominio público / Public Domain — CC0 1.0 Universal
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ASDPlotter = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const PLOT_TEXT = {
    es: {
      emptyTimeline: 'DESCONOCIDO — no hay serie de FWHM por toma en el archivo cargado',
      emptyGuiding: 'DESCONOCIDO — no hay datos de guiado PHD2 cargados',
      emptyTilt: 'DESCONOCIDO — no hay datos de plano focal en 5 zonas',
      emptySky: 'DESCONOCIDO — no hay serie de fondo de cielo ni conteo de estrellas',
      subframeIndex: 'Índice de toma',
      raAxis: '+AR (O)',
      decAxis: '+Dec (N)',
      zoneTL: 'SI',
      zoneTR: 'SD',
      zoneCenter: 'Centro',
      zoneBL: 'II',
      zoneBR: 'ID',
      maxDiagAsym: 'Asimetría diagonal máx. de FWHM: ',
      skyBgAxis: 'Cielo (ADU)',
      starsAxis: 'Estrellas'
    },
    en: {
      emptyTimeline: 'UNKNOWN — no subframe FWHM series in loaded file',
      emptyGuiding: 'UNKNOWN — no PHD2 guiding data loaded',
      emptyTilt: 'UNKNOWN — no 5-zone focal plane data',
      emptySky: 'UNKNOWN — no sky background or star count series',
      subframeIndex: 'Subframe Index',
      raAxis: '+RA (W)',
      decAxis: '+Dec (N)',
      zoneTL: 'TL',
      zoneTR: 'TR',
      zoneCenter: 'Center',
      zoneBL: 'BL',
      zoneBR: 'BR',
      maxDiagAsym: 'Max diagonal FWHM asymmetry: ',
      skyBgAxis: 'Sky BG (ADU)',
      starsAxis: 'Stars'
    }
  };

  function resolveStrings(options) {
    let lang = options && options.lang;
    if (!lang && typeof document !== 'undefined') {
      lang = document.documentElement.dataset.lang || document.documentElement.lang;
    }
    return lang === 'en' ? PLOT_TEXT.en : PLOT_TEXT.es;
  }

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function getPalette() {
    const isDark = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
    if (isDark) {
      return {
        bg: '#000000',
        frame: '#777777',
        grid: '#242424',
        text: '#ffffff',
        muted: '#a8a8a8',
        primary: '#66b2ff',
        secondary: '#cccccc',
        alert: '#ff5555',
        nominal: '#4cd964',
        warn: '#66b2ff',
        barFill: '#333333',
        barStroke: '#777777',
        crosshair: '#888888',
        pointHalo: '#000000',
        ellipseNominalFill: 'rgba(76, 217, 100, 0.22)',
        ellipseWarnFill: 'rgba(102, 178, 255, 0.24)',
        ellipseAlertFill: 'rgba(255, 85, 85, 0.26)',
        scatterNormal: 'rgba(102, 178, 255, 0.72)',
        scatterOutlier: 'rgba(255, 85, 85, 0.85)'
      };
    }
    return {
      bg: '#ffffff',
      frame: '#000000',
      grid: '#e2e2e2',
      text: '#000000',
      muted: '#555555',
      primary: '#004499',
      secondary: '#333333',
      alert: '#c00000',
      nominal: '#006424',
      warn: '#004499',
      barFill: '#d8d8d8',
      barStroke: '#777777',
      crosshair: '#666666',
      pointHalo: '#ffffff',
      ellipseNominalFill: 'rgba(0, 100, 36, 0.14)',
      ellipseWarnFill: 'rgba(0, 68, 153, 0.16)',
      ellipseAlertFill: 'rgba(192, 0, 0, 0.18)',
      scatterNormal: 'rgba(0, 68, 153, 0.65)',
      scatterOutlier: 'rgba(192, 0, 0, 0.82)'
    };
  }

  function setupCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width > 0 ? rect.width : (canvas.width || 640);
    const height = rect.height > 0 ? rect.height : (canvas.height || 320);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    const ctx = canvas.getContext('2d');
    if (ctx.resetTransform) ctx.resetTransform();
    ctx.scale(dpr, dpr);
    return { ctx: ctx, width: width, height: height };
  }

  function drawEmptyState(ctx, width, height, palette, message) {
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(12.5, 12.5, width - 25, height - 25);
    ctx.fillStyle = palette.muted;
    ctx.font = '13px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(message, width / 2, height / 2);
  }

  function drawPlotBox(ctx, x, y, w, h, xSteps, ySteps, palette) {
    ctx.save();
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;

    for (let i = 1; i < ySteps; i++) {
      const gy = Math.round(y + (h / ySteps) * i) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }

    for (let j = 1; j < xSteps; j++) {
      const gx = Math.round(x + (w / xSteps) * j) + 0.5;
      ctx.beginPath();
      ctx.moveTo(gx, y);
      ctx.lineTo(gx, y + h);
      ctx.stroke();
    }

    ctx.strokeStyle = palette.frame;
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
    ctx.restore();
  }

  /**
   * 1. TIMELINE PLOT: FWHM (arcsec) vs. Ambient Temperature (C)
   */
  function drawTimeline(canvas, session, options) {
    if (!canvas || !session) return null;
    const opts = options || {};
    const txt = resolveStrings(opts);
    const palette = getPalette();
    const setup = setupCanvas(canvas);
    const ctx = setup.ctx;
    const width = setup.width;
    const height = setup.height;

    const frames = Array.isArray(session.frames) ? session.frames : [];
    const n = frames.length;
    const fwhmVals = frames.map(function (f) {
      return isFiniteNum(f.fwhm_arcsec) ? f.fwhm_arcsec : (isFiniteNum(f.fwhm_px) ? f.fwhm_px : null);
    });
    const validFwhm = fwhmVals.filter(isFiniteNum);

    if (n === 0 || validFwhm.length === 0) {
      drawEmptyState(ctx, width, height, palette, txt.emptyTimeline);
      return null;
    }

    const tempVals = frames.map(function (f) { return isFiniteNum(f.temperature) ? f.temperature : null; });
    const validTemps = tempVals.filter(isFiniteNum);
    const hasTemp = validTemps.length >= 2;
    const fwhmUnit = frames.some(function (f) { return isFiniteNum(f.fwhm_arcsec); }) ? '"' : ' px';

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const padding = { top: 32, right: hasTemp ? 68 : 22, bottom: 44, left: 64 };
    const chartW = Math.max(80, width - padding.left - padding.right);
    const chartH = Math.max(80, height - padding.top - padding.bottom);

    drawPlotBox(ctx, padding.left, padding.top, chartW, chartH, 6, 4, palette);

    const minFwhm = Math.max(0, Math.floor((Math.min.apply(null, validFwhm) - 0.35) * 2) / 2);
    const maxFwhm = Math.ceil((Math.max.apply(null, validFwhm) + 0.45) * 2) / 2;
    const fwhmSpan = Math.max(0.5, maxFwhm - minFwhm);

    const minTemp = hasTemp ? Math.floor(Math.min.apply(null, validTemps) - 1) : 0;
    const maxTemp = hasTemp ? Math.ceil(Math.max.apply(null, validTemps) + 1) : 1;
    const tempSpan = Math.max(1, maxTemp - minTemp);

    const getX = function (idx) { return padding.left + (n > 1 ? (idx / (n - 1)) * chartW : chartW / 2); };
    const getYFwhm = function (val) { return padding.top + chartH - ((val - minFwhm) / fwhmSpan) * chartH; };
    const getYTemp = function (val) { return padding.top + chartH - ((val - minTemp) / tempSpan) * chartH; };

    if (typeof opts.hoverIndex === 'number' && opts.hoverIndex >= 0 && opts.hoverIndex < n) {
      const hx = Math.round(getX(opts.hoverIndex)) + 0.5;
      ctx.save();
      ctx.strokeStyle = palette.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, padding.top);
      ctx.lineTo(hx, padding.top + chartH);
      ctx.stroke();
      ctx.restore();
    }

    if (hasTemp) {
      ctx.save();
      ctx.strokeStyle = palette.secondary;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        if (!isFiniteNum(tempVals[i])) continue;
        const x = getX(i);
        const y = getYTemp(tempVals[i]);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = palette.primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let fwhmStarted = false;
    for (let i = 0; i < n; i++) {
      if (!isFiniteNum(fwhmVals[i])) continue;
      const x = getX(i);
      const y = getYFwhm(fwhmVals[i]);
      if (!fwhmStarted) {
        ctx.moveTo(x, y);
        fwhmStarted = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < n; i++) {
      if (!isFiniteNum(fwhmVals[i])) continue;
      const f = frames[i];
      const x = getX(i);
      const y = getYFwhm(fwhmVals[i]);
      const isOutlier = (isFiniteNum(f.eccentricity) && f.eccentricity > 0.5) ||
                        (isFiniteNum(f.guide_rms_total) && f.guide_rms_total > 1.4);
      const isHovered = opts.hoverIndex === i;

      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, isHovered ? 5 : (isOutlier ? 4 : 2.6), 0, Math.PI * 2);
      ctx.fillStyle = isOutlier ? palette.alert : palette.primary;
      ctx.fill();
      if (isOutlier || isHovered) {
        ctx.strokeStyle = isHovered ? palette.text : palette.pointHalo;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';

    ctx.fillStyle = palette.text;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let step = 0; step <= 4; step++) {
      const val = minFwhm + (step / 4) * fwhmSpan;
      const y = getYFwhm(val);
      ctx.fillText(val.toFixed(2) + fwhmUnit, padding.left - 8, y);
    }
    ctx.fillStyle = palette.primary;
    ctx.font = 'bold 11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText('FWHM (' + fwhmUnit.trim() + ')', 8, padding.top - 8);

    if (hasTemp) {
      ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let step = 0; step <= 4; step++) {
        const val = minTemp + (step / 4) * tempSpan;
        const y = getYTemp(val);
        ctx.fillText(val.toFixed(1) + '\u00B0C', width - padding.right + 8, y);
      }
      ctx.fillStyle = palette.secondary;
      ctx.font = 'bold 11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText('Temp (\u00B0C)', width - 8, padding.top - 8);
    }

    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks = Math.min(6, Math.max(1, n - 1));
    for (let i = 0; i <= xTicks; i++) {
      const frameIdx = Math.round((i / xTicks) * (n - 1));
      const x = getX(frameIdx);
      const label = '#' + (frames[frameIdx].frame_number || (frameIdx + 1));
      ctx.fillText(label, x, padding.top + chartH + 7);
    }
    ctx.fillStyle = palette.text;
    ctx.fillText(txt.subframeIndex, padding.left + chartW / 2, height - 16);
    ctx.restore();

    return { padding: padding, chartW: chartW, n: n };
  }

  /**
   * 2. GUIDING SCATTER: PHD2 RA vs. Dec Tracking Error
   */
  function drawGuidingScatter(canvas, session, options) {
    if (!canvas || !session) return;
    const txt = resolveStrings(options);
    const palette = getPalette();
    const setup = setupCanvas(canvas);
    const ctx = setup.ctx;
    const width = setup.width;
    const height = setup.height;

    const samples = Array.isArray(session.guiding_samples) ? session.guiding_samples : [];
    const stats = session.guiding_stats || null;
    const hasStats = stats && isFiniteNum(stats.ra_rms) && isFiniteNum(stats.dec_rms);

    if (samples.length === 0 && !hasStats) {
      drawEmptyState(ctx, width, height, palette, txt.emptyGuiding);
      return;
    }

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const pad = 18;
    const cx = width / 2;
    const cy = height / 2;
    const maxRadiusPx = Math.min(width, height) / 2 - pad - 18;
    const maxArcsec = 2.0;
    const scale = maxRadiusPx / maxArcsec;

    ctx.save();
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, width - 1, height - 1);

    const rings = [0.5, 1.0, 1.5, 2.0];
    rings.forEach(function (r, idx) {
      const radius = r * scale;
      ctx.strokeStyle = idx === 1 ? palette.frame : palette.grid;
      ctx.lineWidth = idx === 1 ? 1.2 : 1;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = palette.muted;
      ctx.font = '10px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(r.toFixed(1) + '"', cx + radius * 0.707 + 3, cy - radius * 0.707 - 2);
    });

    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - maxRadiusPx - 6, cy);
    ctx.lineTo(cx + maxRadiusPx + 6, cy);
    ctx.moveTo(cx, cy - maxRadiusPx - 6);
    ctx.lineTo(cx, cy + maxRadiusPx + 6);
    ctx.stroke();

    samples.forEach(function (s) {
      const sx = cx + s.ra_err * scale;
      const sy = cy - s.dec_err * scale;
      if (sx < 4 || sx > width - 4 || sy < 4 || sy > height - 4) return;
      const dist = Math.sqrt(s.ra_err * s.ra_err + s.dec_err * s.dec_err);
      ctx.beginPath();
      ctx.arc(sx, sy, 2.1, 0, Math.PI * 2);
      ctx.fillStyle = dist > 1.2 ? palette.scatterOutlier : palette.scatterNormal;
      ctx.fill();
    });

    if (hasStats) {
      ctx.strokeStyle = palette.nominal;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, stats.ra_rms * scale, stats.dec_rms * scale, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = palette.muted;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, stats.ra_rms * 2 * scale, stats.dec_rms * 2 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = palette.text;
    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(txt.raAxis, width - 8, cy + 5);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(txt.decAxis, cx, 6);
    ctx.restore();
  }

  /**
   * 3. 5-ZONE FOCAL PLANE MAP: Corner PSF & Elongation
   */
  function drawTiltVectorField(canvas, session, options) {
    if (!canvas || !session) return;
    const txt = resolveStrings(options);
    const palette = getPalette();
    const setup = setupCanvas(canvas);
    const ctx = setup.ctx;
    const width = setup.width;
    const height = setup.height;

    const quad = session.quadrant_metrics || null;
    if (!quad || !quad.center || !isFiniteNum(quad.center.fwhm)) {
      drawEmptyState(ctx, width, height, palette, txt.emptyTilt);
      return;
    }

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const padX = 24;
    const padTop = 18;
    const padBottom = 30;
    const boxW = width - padX * 2;
    const boxH = height - padTop - padBottom;

    ctx.save();
    ctx.strokeStyle = palette.frame;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(Math.round(padX) + 0.5, Math.round(padTop) + 0.5, Math.round(boxW), Math.round(boxH));

    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, padTop);
    ctx.lineTo(padX + boxW, padTop + boxH);
    ctx.moveTo(padX + boxW, padTop);
    ctx.lineTo(padX, padTop + boxH);
    ctx.moveTo(padX + boxW / 2, padTop);
    ctx.lineTo(padX + boxW / 2, padTop + boxH);
    ctx.moveTo(padX, padTop + boxH / 2);
    ctx.lineTo(padX + boxW, padTop + boxH / 2);
    ctx.stroke();

    const zones = [
      { name: txt.zoneTL, x: padX + boxW * 0.22, y: padTop + boxH * 0.24, m: quad.top_left, angle: Math.PI / 4 },
      { name: txt.zoneTR, x: padX + boxW * 0.78, y: padTop + boxH * 0.24, m: quad.top_right, angle: -Math.PI / 4 },
      { name: txt.zoneCenter, x: padX + boxW * 0.5, y: padTop + boxH * 0.5, m: quad.center, angle: 0 },
      { name: txt.zoneBL, x: padX + boxW * 0.22, y: padTop + boxH * 0.76, m: quad.bottom_left, angle: -Math.PI / 4 },
      { name: txt.zoneBR, x: padX + boxW * 0.78, y: padTop + boxH * 0.76, m: quad.bottom_right, angle: Math.PI / 4 }
    ];

    const cFwhm = quad.center.fwhm;

    zones.forEach(function (z) {
      const fwhm = z.m && isFiniteNum(z.m.fwhm) ? z.m.fwhm : cFwhm;
      const ecc = z.m && isFiniteNum(z.m.ecc) ? z.m.ecc : 0;
      const deltaRatio = (fwhm - cFwhm) / (cFwhm || 1);

      let fillColor = palette.ellipseNominalFill;
      let strokeColor = palette.nominal;
      if (deltaRatio > 0.45) {
        fillColor = palette.ellipseAlertFill;
        strokeColor = palette.alert;
      } else if (deltaRatio > 0.20) {
        fillColor = palette.ellipseWarnFill;
        strokeColor = palette.warn;
      }

      const major = Math.min(21, 12 * (fwhm / cFwhm));
      const minor = major * Math.sqrt(Math.max(0.12, 1 - ecc * ecc));
      const vertExtent = Math.sqrt(
        Math.pow(major * Math.sin(z.angle), 2) + Math.pow(minor * Math.cos(z.angle), 2)
      );
      const labelOffset = Math.max(17, Math.ceil(vertExtent) + 5);

      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.rotate(z.angle);

      ctx.fillStyle = fillColor;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, major, minor, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (ecc > 0.30) {
        ctx.strokeStyle = palette.text;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-major * 1.2, 0);
        ctx.lineTo(major * 1.2, 0);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = palette.text;
      ctx.font = 'bold 11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(z.name, z.x, z.y - labelOffset);

      ctx.fillStyle = strokeColor;
      ctx.font = '10px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(fwhm.toFixed(2) + '" e=' + ecc.toFixed(2), z.x, z.y + labelOffset);
    });

    const tl = quad.top_left && isFiniteNum(quad.top_left.fwhm) ? quad.top_left.fwhm : cFwhm;
    const br = quad.bottom_right && isFiniteNum(quad.bottom_right.fwhm) ? quad.bottom_right.fwhm : cFwhm;
    const tr = quad.top_right && isFiniteNum(quad.top_right.fwhm) ? quad.top_right.fwhm : cFwhm;
    const bl = quad.bottom_left && isFiniteNum(quad.bottom_left.fwhm) ? quad.bottom_left.fwhm : cFwhm;
    const maxDiagPct = (Math.max(Math.abs(tl - br), Math.abs(tr - bl)) / cFwhm) * 100;

    ctx.fillStyle = palette.muted;
    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(txt.maxDiagAsym + maxDiagPct.toFixed(1) + '%', padX, height - 8);
    ctx.restore();
  }

  /**
   * 4. SKY BACKGROUND MEDIAN vs. DETECTED STAR COUNT
   */
  function drawSkyTransparency(canvas, session, options) {
    if (!canvas || !session) return null;
    const opts = options || {};
    const txt = resolveStrings(opts);
    const palette = getPalette();
    const setup = setupCanvas(canvas);
    const ctx = setup.ctx;
    const width = setup.width;
    const height = setup.height;

    const frames = Array.isArray(session.frames) ? session.frames : [];
    const n = frames.length;
    const bgVals = frames.map(function (f) { return isFiniteNum(f.background_median) ? f.background_median : null; });
    const starVals = frames.map(function (f) { return isFiniteNum(f.stars_detected) ? f.stars_detected : null; });
    const validBg = bgVals.filter(isFiniteNum);
    const validStars = starVals.filter(isFiniteNum);

    if (n === 0 || (validBg.length === 0 && validStars.length === 0)) {
      drawEmptyState(ctx, width, height, palette, txt.emptySky);
      return null;
    }

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    const pad = { top: 32, right: validStars.length > 0 ? 64 : 22, bottom: 44, left: validBg.length > 0 ? 68 : 22 };
    const chartW = Math.max(80, width - pad.left - pad.right);
    const chartH = Math.max(80, height - pad.top - pad.bottom);

    drawPlotBox(ctx, pad.left, pad.top, chartW, chartH, 6, 4, palette);

    const minBg = validBg.length > 0 ? Math.max(0, Math.floor(Math.min.apply(null, validBg) * 0.85)) : 0;
    const maxBg = validBg.length > 0 ? Math.ceil(Math.max.apply(null, validBg) * 1.12) : 1;
    const bgSpan = Math.max(10, maxBg - minBg);

    const minStars = 0;
    const maxStars = validStars.length > 0 ? Math.ceil(Math.max.apply(null, validStars) * 1.15) : 1;
    const starSpan = Math.max(10, maxStars - minStars);

    const getX = function (idx) { return pad.left + (n > 1 ? (idx / (n - 1)) * chartW : chartW / 2); };
    const getYBg = function (val) { return pad.top + chartH - ((val - minBg) / bgSpan) * chartH; };
    const getYStars = function (val) { return pad.top + chartH - ((val - minStars) / starSpan) * chartH; };

    if (validStars.length > 0) {
      const barW = Math.max(2, Math.min(18, (chartW / Math.max(1, n)) * 0.62));
      ctx.save();
      for (let i = 0; i < n; i++) {
        if (!isFiniteNum(starVals[i])) continue;
        const x = getX(i) - barW / 2;
        const y = getYStars(starVals[i]);
        const h = pad.top + chartH - y;
        ctx.fillStyle = opts.hoverIndex === i ? palette.muted : palette.barFill;
        ctx.strokeStyle = palette.barStroke;
        ctx.lineWidth = 1;
        ctx.fillRect(x, y, barW, h);
        ctx.strokeRect(x, y, barW, h);
      }
      ctx.restore();
    }

    if (typeof opts.hoverIndex === 'number' && opts.hoverIndex >= 0 && opts.hoverIndex < n) {
      const hx = Math.round(getX(opts.hoverIndex)) + 0.5;
      ctx.save();
      ctx.strokeStyle = palette.crosshair;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + chartH);
      ctx.stroke();
      ctx.restore();
    }

    if (validBg.length > 0) {
      ctx.save();
      ctx.strokeStyle = palette.primary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < n; i++) {
        if (!isFiniteNum(bgVals[i])) continue;
        const x = getX(i);
        const y = getYBg(bgVals[i]);
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.stroke();

      if (typeof opts.hoverIndex === 'number' && isFiniteNum(bgVals[opts.hoverIndex])) {
        ctx.beginPath();
        ctx.arc(getX(opts.hoverIndex), getYBg(bgVals[opts.hoverIndex]), 4.5, 0, Math.PI * 2);
        ctx.fillStyle = palette.primary;
        ctx.fill();
        ctx.strokeStyle = palette.text;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';

    if (validBg.length > 0) {
      ctx.fillStyle = palette.text;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (let s = 0; s <= 4; s++) {
        const val = minBg + (s / 4) * bgSpan;
        ctx.fillText(String(Math.round(val)), pad.left - 8, getYBg(val));
      }
      ctx.fillStyle = palette.primary;
      ctx.font = 'bold 11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillText(txt.skyBgAxis, 8, pad.top - 8);
    }

    if (validStars.length > 0) {
      ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.fillStyle = palette.muted;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (let s = 0; s <= 4; s++) {
        const val = minStars + (s / 4) * starSpan;
        ctx.fillText(String(Math.round(val)), width - pad.right + 8, getYStars(val));
      }
      ctx.fillStyle = palette.text;
      ctx.font = 'bold 11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(txt.starsAxis, width - 8, pad.top - 8);
    }

    ctx.font = '11px "Liberation Mono", "DejaVu Sans Mono", Consolas, monospace';
    ctx.fillStyle = palette.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const xTicks = Math.min(6, Math.max(1, n - 1));
    for (let i = 0; i <= xTicks; i++) {
      const frameIdx = Math.round((i / xTicks) * (n - 1));
      const label = '#' + (frames[frameIdx].frame_number || (frameIdx + 1));
      ctx.fillText(label, getX(frameIdx), pad.top + chartH + 7);
    }
    ctx.fillStyle = palette.text;
    ctx.fillText(txt.subframeIndex, pad.left + chartW / 2, height - 16);
    ctx.restore();

    return { padding: pad, chartW: chartW, n: n };
  }

  return {
    drawTimeline: drawTimeline,
    drawGuidingScatter: drawGuidingScatter,
    drawTiltVectorField: drawTiltVectorField,
    drawSkyTransparency: drawSkyTransparency
  };
});
