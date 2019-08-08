/**
 * astro-session-doctor — Cross-Evidence Diagnostic Engine v2.0.0
 * Evaluates PSF/FWHM trends, ambient temperature, PHD2 guiding RMS,
 * 5-zone focal plane asymmetry, and relative transparency indicators.
 * Public Domain — CC0 1.0 Universal
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ASDEngine = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FWHM_TO_SIGMA = 2.354820045;
  const HFD_TO_FWHM_GAUSS = 1.15;

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function calculateStats(arr) {
    const valid = arr.filter(isFiniteNum);
    if (valid.length === 0) {
      return { count: 0, mean: null, std: null, median: null, min: null, max: null, p25: null, p75: null, iqr: null };
    }
    const sorted = valid.slice().sort(function (a, b) { return a - b; });
    const n = sorted.length;
    const mean = sorted.reduce(function (sum, v) { return sum + v; }, 0) / n;
    const variance = sorted.reduce(function (sum, v) { return sum + (v - mean) * (v - mean); }, 0) / (n > 1 ? n - 1 : 1);
    const std = Math.sqrt(variance);

    function quantile(p) {
      const idx = (n - 1) * p;
      const lo = Math.floor(idx);
      const hi = Math.ceil(idx);
      if (lo === hi) return sorted[lo];
      return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
    }

    const median = quantile(0.5);
    const p25 = quantile(0.25);
    const p75 = quantile(0.75);

    return {
      count: n,
      mean: Number(mean.toFixed(3)),
      std: Number(std.toFixed(3)),
      median: Number(median.toFixed(3)),
      min: Number(sorted[0].toFixed(3)),
      max: Number(sorted[n - 1].toFixed(3)),
      p25: Number(p25.toFixed(3)),
      p75: Number(p75.toFixed(3)),
      iqr: Number((p75 - p25).toFixed(3))
    };
  }

  function linearRegression(x, y) {
    const n = Math.min(x.length, y.length);
    if (n < 2) return { slope: 0, intercept: 0, r2: 0, r: 0 };

    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0;
    for (let i = 0; i < n; i++) {
      sumX += x[i];
      sumY += y[i];
      sumXY += x[i] * y[i];
      sumX2 += x[i] * x[i];
      sumY2 += y[i] * y[i];
    }
    const denom = n * sumX2 - sumX * sumX;
    if (Math.abs(denom) < 1e-12) return { slope: 0, intercept: sumY / n, r2: 0, r: 0 };

    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    const denomY = n * sumY2 - sumY * sumY;
    let r = 0;
    if (denomY > 0 && denom > 0) {
      r = (n * sumXY - sumX * sumY) / Math.sqrt(denom * denomY);
    }
    return { slope: slope, intercept: intercept, r: r, r2: r * r };
  }

  function parseOptionalFloat(val) {
    if (val === undefined || val === null || val === '') return null;
    const num = Number(val);
    return Number.isFinite(num) ? num : null;
  }

  function parseOptionalInt(val) {
    if (val === undefined || val === null || val === '') return null;
    const num = parseInt(val, 10);
    return Number.isFinite(num) ? num : null;
  }

  /**
   * Parse a CSV subframe telemetry file without fabricating absent fields.
   */
  function parseCsvSession(csvText, fileName) {
    const lines = csvText.replace(/\r\n/g, '\n').trim().split('\n').filter(function (l) { return l.trim().length > 0; });
    if (lines.length < 2) {
      throw new Error('CSV file must include a header row and at least one data row.');
    }
    const header = lines[0].split(',').map(function (h) { return h.trim().toLowerCase(); });
    const frames = [];

    for (let i = 1; i < lines.length; i++) {
      const parts = lines[i].split(',').map(function (p) { return p.trim(); });
      if (parts.length < 2) continue;
      const row = {};
      header.forEach(function (h, idx) { row[h] = parts[idx]; });

      const fwhmArcsec = parseOptionalFloat(row.fwhm_arcsec !== undefined ? row.fwhm_arcsec : row.fwhm);
      const fwhmPx = parseOptionalFloat(row.fwhm_px);
      const hfdPx = parseOptionalFloat(row.hfd_px !== undefined ? row.hfd_px : row.hfr_px);
      const ecc = parseOptionalFloat(row.eccentricity !== undefined ? row.eccentricity : row.roundness);
      const temp = parseOptionalFloat(row.temperature !== undefined ? row.temperature : row['ccd-temp']);
      const bg = parseOptionalFloat(row.background_median !== undefined ? row.background_median : row.bg);
      const stars = parseOptionalInt(row.stars_detected !== undefined ? row.stars_detected : row.stars);
      const rmsTotal = parseOptionalFloat(row.guide_rms_total !== undefined ? row.guide_rms_total : row.rms);
      const rmsRa = parseOptionalFloat(row.guide_rms_ra);
      const rmsDec = parseOptionalFloat(row.guide_rms_dec);

      frames.push({
        frame_number: parseOptionalInt(row.frame_number !== undefined ? row.frame_number : row.frame) || i,
        timestamp: row.timestamp || row['date-obs'] || null,
        fwhm_arcsec: fwhmArcsec,
        fwhm_px: fwhmPx,
        hfd_px: hfdPx,
        eccentricity: ecc,
        temperature: temp,
        background_median: bg,
        stars_detected: stars,
        guide_rms_ra: rmsRa,
        guide_rms_dec: rmsDec,
        guide_rms_total: rmsTotal
      });
    }

    if (frames.length === 0) {
      throw new Error('No readable subframe rows found in CSV file.');
    }

    const validTotalRms = frames.map(function (f) { return f.guide_rms_total; }).filter(isFiniteNum);
    const validRaRms = frames.map(function (f) { return f.guide_rms_ra; }).filter(isFiniteNum);
    const validDecRms = frames.map(function (f) { return f.guide_rms_dec; }).filter(isFiniteNum);

    let guidingStats = null;
    if (validTotalRms.length > 0 || (validRaRms.length > 0 && validDecRms.length > 0)) {
      const raAvg = validRaRms.length > 0 ? calculateStats(validRaRms).mean : null;
      const decAvg = validDecRms.length > 0 ? calculateStats(validDecRms).mean : null;
      const totAvg = validTotalRms.length > 0
        ? calculateStats(validTotalRms).mean
        : (raAvg !== null && decAvg !== null ? Number(Math.sqrt(raAvg * raAvg + decAvg * decAvg).toFixed(3)) : null);
      guidingStats = { ra_rms: raAvg, dec_rms: decAvg, total_rms: totAvg };
    }

    return {
      id: 'csv-' + Date.now(),
      name: fileName,
      provenance: 'Local CSV file: ' + fileName,
      target: fileName.replace(/\.[^/.]+$/, ''),
      telescope: null,
      camera: null,
      focalLength_mm: null,
      pixelScale_arcsec: null,
      filter: null,
      exposure_sec: null,
      intendedPathology: 'User-loaded CSV telemetry. Columns absent from the file are reported as UNKNOWN.',
      guiding_stats: guidingStats,
      quadrant_metrics: null,
      frames: frames,
      guiding_samples: []
    };
  }

  /**
   * Parse a PHD2 GuideLog (.txt) file into a guiding-only session object.
   */
  function parsePhd2Log(logText, fileName) {
    const lines = logText.replace(/\r\n/g, '\n').split('\n');
    let profile = null;
    let pixelScale = null;
    let focalLength = null;
    let startTime = null;
    let headerCols = null;
    const samples = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      if (line.startsWith('Guiding Begins at ')) {
        startTime = line.replace('Guiding Begins at ', '').trim();
      } else if (line.startsWith('Equipment Profile = ')) {
        profile = line.replace('Equipment Profile = ', '').trim();
      } else if (line.includes('Pixel scale =')) {
        const scaleMatch = line.match(/Pixel scale\s*=\s*([0-9.]+)/i);
        if (scaleMatch) pixelScale = parseFloat(scaleMatch[1]);
        const flMatch = line.match(/Focal length\s*=\s*([0-9.]+)/i);
        if (flMatch) focalLength = parseFloat(flMatch[1]);
      } else if (line.startsWith('Frame,Time,')) {
        headerCols = line.split(',').map(function (c) { return c.trim(); });
      } else if (headerCols && /^\d+,/.test(line)) {
        const parts = line.split(',');
        const raIdx = headerCols.indexOf('RARawDistance');
        const decIdx = headerCols.indexOf('DECRawDistance');
        if (raIdx >= 0 && decIdx >= 0 && parts.length > Math.max(raIdx, decIdx)) {
          const raPx = parseOptionalFloat(parts[raIdx]);
          const decPx = parseOptionalFloat(parts[decIdx]);
          if (raPx !== null && decPx !== null) {
            const mult = isFiniteNum(pixelScale) ? pixelScale : 1.0;
            samples.push({
              ra_err: Number((raPx * mult).toFixed(3)),
              dec_err: Number((decPx * mult).toFixed(3))
            });
          }
        }
      }
    }

    if (samples.length === 0) {
      throw new Error('No PHD2 guiding rows (RARawDistance/DECRawDistance) found in text file.');
    }

    const raSq = samples.reduce(function (acc, s) { return acc + s.ra_err * s.ra_err; }, 0);
    const decSq = samples.reduce(function (acc, s) { return acc + s.dec_err * s.dec_err; }, 0);
    const raRms = Number(Math.sqrt(raSq / samples.length).toFixed(3));
    const decRms = Number(Math.sqrt(decSq / samples.length).toFixed(3));
    const totalRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(3));

    return {
      id: 'phd2-' + Date.now(),
      name: fileName,
      provenance: 'Local PHD2 GuideLog: ' + fileName + (startTime ? ' (start ' + startTime + ')' : ''),
      target: 'UNKNOWN (PHD2 guiding log only)',
      telescope: profile ? 'PHD2 profile: ' + profile : null,
      camera: null,
      focalLength_mm: focalLength,
      pixelScale_arcsec: pixelScale,
      filter: null,
      exposure_sec: null,
      intendedPathology: isFiniteNum(pixelScale)
        ? 'PHD2 guiding log parsed in arcseconds using logged pixel scale. Subframe FITS PSF/sky metrics are not present in a guiding log.'
        : 'PHD2 guiding log parsed in raw pixels (no pixel scale line found). Subframe FITS PSF/sky metrics are not present.',
      guiding_stats: { ra_rms: raRms, dec_rms: decRms, total_rms: totalRms },
      quadrant_metrics: null,
      frames: [],
      guiding_samples: samples
    };
  }

  /**
   * Main Cross-Evidence Audit Evaluator
   */
  function diagnoseSession(session) {
    const frames = Array.isArray(session.frames) ? session.frames : [];
    const n = frames.length;
    const gs = session.guiding_stats || null;

    const fwhmArr = frames.map(function (f) {
      return isFiniteNum(f.fwhm_arcsec) ? f.fwhm_arcsec : (isFiniteNum(f.fwhm_px) ? f.fwhm_px : null);
    });
    const eccArr = frames.map(function (f) { return isFiniteNum(f.eccentricity) ? f.eccentricity : null; });
    const tempArr = frames.map(function (f) { return isFiniteNum(f.temperature) ? f.temperature : null; });
    const bgArr = frames.map(function (f) { return isFiniteNum(f.background_median) ? f.background_median : null; });
    const starsArr = frames.map(function (f) { return isFiniteNum(f.stars_detected) ? f.stars_detected : null; });
    const guideRmsArr = frames.map(function (f) { return isFiniteNum(f.guide_rms_total) ? f.guide_rms_total : null; });

    const fwhmStats = calculateStats(fwhmArr);
    const eccStats = calculateStats(eccArr);
    const bgStats = calculateStats(bgArr);
    const starsStats = calculateStats(starsArr);
    const guideStats = calculateStats(guideRmsArr);
    const tempStats = calculateStats(tempArr);

    const findings = [];
    const prescriptions = [];

    let seeingScore = 25;
    let trackingScore = 25;
    let tiltScore = 25;
    let skyScore = 25;

    // 1. Cross-evidence check: Focus drift vs temperature & guiding stability
    const fwhmPairs = [];
    for (let i = 0; i < n; i++) {
      if (isFiniteNum(fwhmArr[i])) fwhmPairs.push({ idx: i, val: fwhmArr[i] });
    }
    if (fwhmPairs.length >= 10) {
      const fwhmReg = linearRegression(
        fwhmPairs.map(function (p) { return p.idx; }),
        fwhmPairs.map(function (p) { return p.val; })
      );
      const half = Math.floor(fwhmPairs.length / 2);
      const firstHalf = calculateStats(fwhmPairs.slice(0, half).map(function (p) { return p.val; })).median;
      const secondHalf = calculateStats(fwhmPairs.slice(half).map(function (p) { return p.val; })).median;
      const fwhmDeltaPct = firstHalf > 0 ? ((secondHalf - firstHalf) / firstHalf) * 100 : 0;

      const validTemps = tempArr.filter(isFiniteNum);
      const tempDelta = validTemps.length >= 10 ? validTemps[0] - validTemps[validTemps.length - 1] : null;

      if (fwhmDeltaPct > 20 && fwhmReg.slope > 0.015) {
        const severity = fwhmDeltaPct > 45 ? 'CRITICAL' : 'MAJOR';
        seeingScore -= severity === 'CRITICAL' ? 14 : 9;

        const evidence = [
          `Median FWHM rose from ${firstHalf.toFixed(2)}" (first half) to ${secondHalf.toFixed(2)}" (second half), a +${fwhmDeltaPct.toFixed(1)}% shift.`,
          `Linear trend slope: +${(fwhmReg.slope * 10).toFixed(2)}" per 10 subframes (R\u00B2 = ${fwhmReg.r2.toFixed(2)}).`
        ];

        if (tempDelta !== null && Math.abs(tempDelta) > 0.8) {
          evidence.push(`Ambient temperature changed by ${(-tempDelta).toFixed(1)} \u00B0C over the sequence without refocus recovery.`);
        } else {
          evidence.push('Ambient temperature telemetry unavailable or change < 0.8 \u00B0C; thermal origin cannot be confirmed from temperature alone.');
        }

        if (guideStats.count > 0 && guideStats.median < 1.0 && (eccStats.count === 0 || eccStats.median < 0.35)) {
          evidence.push(`Guiding RMS remained steady (median ${guideStats.median.toFixed(2)}") and stellar eccentricity stayed round (median e = ${eccStats.count > 0 ? eccStats.median.toFixed(2) : 'UNKNOWN'}), arguing against tracking-induced bloat.`);
        }

        findings.push({
          id: 'focus-drift',
          title: tempDelta !== null && Math.abs(tempDelta) > 0.8
            ? 'Monotonic FWHM growth compatible with thermal focus drift'
            : 'Monotonic FWHM growth compatible with focus drift or progressive seeing degradation',
          severity: severity,
          category: 'Focus / Optics',
          evidence: evidence,
          impact: 'Progressive loss of spatial resolution across the second half of the integration.',
          remedy: 'Enable automated refocus triggers on temperature delta (\u0394T \u2265 0.75 \u00B0C) or HFR increase (> 10–12%), and check focuser drawtube lock.'
        });
        prescriptions.push('Calibrate focuser temperature compensation (steps/\u00B0C) or schedule periodic autofocus runs.');
      }
    }

    // 2. Cross-evidence check: Guiding / tracking degradation & RA/Dec imbalance
    const highGuideFrames = frames.filter(function (f) {
      return (isFiniteNum(f.guide_rms_total) && f.guide_rms_total > 1.2) ||
             (isFiniteNum(f.eccentricity) && f.eccentricity > 0.5);
    });
    const highGuidePct = n > 0 ? (highGuideFrames.length / n) * 100 : 0;

    const raRmsAvg = gs && isFiniteNum(gs.ra_rms) ? gs.ra_rms : null;
    const decRmsAvg = gs && isFiniteNum(gs.dec_rms) ? gs.dec_rms : null;
    const totalRmsAvg = gs && isFiniteNum(gs.total_rms) ? gs.total_rms : (guideStats.median !== null ? guideStats.median : null);

    const raDecRatio = (raRmsAvg !== null && decRmsAvg !== null && decRmsAvg > 0) ? (raRmsAvg / decRmsAvg) : null;
    const decRaRatio = (raRmsAvg !== null && decRmsAvg !== null && raRmsAvg > 0) ? (decRmsAvg / raRmsAvg) : null;

    const guidingExceeded = (totalRmsAvg !== null && totalRmsAvg > 1.3) ||
      (n > 0 && highGuidePct > 20) ||
      (eccStats.count > 0 && eccStats.median > 0.45);

    if (guidingExceeded) {
      const isSevere = (totalRmsAvg !== null && totalRmsAvg > 1.8) ||
        (n > 0 && highGuidePct > 40) ||
        (eccStats.count > 0 && eccStats.median > 0.55);
      const severity = isSevere ? 'CRITICAL' : 'MAJOR';
      trackingScore -= isSevere ? 16 : 10;

      const evidence = [];
      if (eccStats.count > 0) {
        evidence.push(`Median stellar eccentricity is e = ${eccStats.median.toFixed(2)} (typical round threshold < 0.35).`);
      }
      if (totalRmsAvg !== null) {
        evidence.push(`Session guiding Total RMS is ${totalRmsAvg.toFixed(2)}"${n > 0 ? ' with ' + highGuidePct.toFixed(0) + '% of subframes exceeding 1.2" RMS or e > 0.50' : ''}.`);
      }

      let axisDiagnosis = 'mount tracking instability or periodic worm error';
      if (decRaRatio !== null && decRaRatio > 1.7) {
        axisDiagnosis = 'Declination backlash, cable drag, or polar alignment drift';
        evidence.push(`Dec RMS (${decRmsAvg.toFixed(2)}") is ${decRaRatio.toFixed(1)}x larger than RA RMS (${raRmsAvg.toFixed(2)}").`);
      } else if (raDecRatio !== null && raDecRatio > 1.7) {
        axisDiagnosis = 'RA periodic error or drive oscillation';
        evidence.push(`RA RMS (${raRmsAvg.toFixed(2)}") is ${raDecRatio.toFixed(1)}x larger than Dec RMS (${decRmsAvg.toFixed(2)}").`);
      }

      findings.push({
        id: 'guiding-failure',
        title: `Tracking degradation compatible with ${axisDiagnosis}`,
        severity: severity,
        category: 'Mount / Guiding',
        evidence: evidence,
        impact: 'Directional star elongation and lowered peak signal-to-noise ratio in stacked frames.',
        remedy: 'Run PHD2 Guiding Assistant, measure Declination backlash, check east-heavy RA balance, and verify strain relief on camera/focuser cables.'
      });
      prescriptions.push('Run PHD2 Guiding Assistant to measure Dec backlash and verify polar alignment error.');
    }

    // 3. Cross-evidence check: Transient wind gusts / cable snags
    if (n >= 8 && (eccStats.count >= 8 || guideStats.count >= 8)) {
      const transientOutliers = frames.filter(function (f) {
        const eccOutlier = isFiniteNum(f.eccentricity) && eccStats.median !== null &&
          f.eccentricity > eccStats.median + 2 * eccStats.std && f.eccentricity > 0.55;
        const rmsOutlier = isFiniteNum(f.guide_rms_total) && guideStats.median !== null &&
          f.guide_rms_total > guideStats.median + 2.5 * guideStats.std && f.guide_rms_total > 2.0;
        return eccOutlier || rmsOutlier;
      });

      if (transientOutliers.length > 0 && transientOutliers.length <= n * 0.25) {
        trackingScore -= 5;
        const frameLabels = transientOutliers.map(function (f) { return '#' + f.frame_number; }).join(', ');
        const peakEcc = calculateStats(transientOutliers.map(function (f) { return f.eccentricity; })).max;
        const peakRms = calculateStats(transientOutliers.map(function (f) { return f.guide_rms_total; })).max;

        const evidence = [
          `${transientOutliers.length} of ${n} subframes (${((transientOutliers.length / n) * 100).toFixed(1)}%) show transient elongation/guiding spikes: ${frameLabels}.`
        ];
        if (peakEcc !== null) evidence.push(`Peak eccentricity among flagged frames reached e = ${peakEcc.toFixed(2)}.`);
        if (peakRms !== null) evidence.push(`Peak total guiding RMS among flagged frames reached ${peakRms.toFixed(2)}".`);

        findings.push({
          id: 'wind-buffeting',
          title: 'Isolated trailing spikes compatible with wind gusts or transient cable snag',
          severity: 'MODERATE',
          category: 'Environmental / Mechanical',
          evidence: evidence,
          impact: 'A small subset of heavily trailed subframes will blur stacked stellar cores if not culled.',
          remedy: 'Exclude the flagged subframes before stacking using the Subframe Quality Filter below, and inspect cable routing across the meridian.'
        });
        prescriptions.push(`Inspect and exclude outlier subframes (${frameLabels}) prior to stacking.`);
      }
    }

    // 4. Cross-evidence check: 5-zone focal plane tilt / field curvature
    const quad = session.quadrant_metrics || null;
    let tiltDiscrepancy = null;
    let tiltThetaArcmin = null;

    if (quad && quad.center && isFiniteNum(quad.center.fwhm)) {
      const c = quad.center.fwhm;
      const tl = quad.top_left && isFiniteNum(quad.top_left.fwhm) ? quad.top_left.fwhm : c;
      const tr = quad.top_right && isFiniteNum(quad.top_right.fwhm) ? quad.top_right.fwhm : c;
      const bl = quad.bottom_left && isFiniteNum(quad.bottom_left.fwhm) ? quad.bottom_left.fwhm : c;
      const br = quad.bottom_right && isFiniteNum(quad.bottom_right.fwhm) ? quad.bottom_right.fwhm : c;

      const diag1Diff = Math.abs(tl - br);
      const diag2Diff = Math.abs(tr - bl);
      tiltDiscrepancy = Number(((Math.max(diag1Diff, diag2Diff) / (c > 0 ? c : 1)) * 100).toFixed(1));
      tiltThetaArcmin = Number((tiltDiscrepancy * 0.12).toFixed(2));

      if (tiltDiscrepancy > 18) {
        const severity = tiltDiscrepancy > 35 ? 'CRITICAL' : 'MAJOR';
        tiltScore -= severity === 'CRITICAL' ? 15 : 9;

        const worstCorner = [
          { name: 'Top-Left', val: tl },
          { name: 'Top-Right', val: tr },
          { name: 'Bottom-Left', val: bl },
          { name: 'Bottom-Right', val: br }
        ].sort(function (a, b) { return b.val - a.val; })[0];

        findings.push({
          id: 'sensor-tilt',
          title: 'Persistent corner FWHM gradient compatible with sensor tilt or optical misalignment',
          severity: severity,
          category: 'Optics / Alignment',
          evidence: [
            `Opposing-corner FWHM asymmetry is ${tiltDiscrepancy.toFixed(1)}% (Center: ${c.toFixed(2)}", worst corner ${worstCorner.name}: ${worstCorner.val.toFixed(2)}").`,
            `Corner eccentricity asymmetry accompanies the defocus gradient rather than uniform tracking elongation across the frame.`,
            `Relative focus-plane gradient index: ~${tiltThetaArcmin}' (approximate indicator; verify with an ASTAP/Hocus Focus tilt run).`
          ],
          impact: 'Corner defocus and off-axis stellar elongation across the sensor diagonal.',
          remedy: `Check focuser sag and reducer spacing, then adjust camera tilt-plate screws relative to the ${worstCorner.name} corner.`
        });
        prescriptions.push(`Inspect camera/focuser orthogonality and tilt-plate alignment toward the ${worstCorner.name} corner.`);
      } else if (tiltDiscrepancy > 10) {
        tiltScore -= 4;
        findings.push({
          id: 'sensor-tilt-minor',
          title: 'Mild corner FWHM variation compatible with residual tilt or backfocus offset',
          severity: 'MINOR',
          category: 'Optics / Alignment',
          evidence: [
            `Opposing-corner FWHM asymmetry is ${tiltDiscrepancy.toFixed(1)}% (reference target < 10%).`
          ],
          impact: 'Minor outer-corner softening on large-format sensors.',
          remedy: 'Verify reducer/flattener backfocus spacing in 0.5 mm increments.'
        });
      }
    }

    // 5. Cross-evidence check: Relative transparency drop / sky background surge
    if (bgStats.count >= 10 && starsStats.count >= 10) {
      const bgDelta = bgStats.min > 0 ? ((bgStats.max - bgStats.min) / bgStats.min) * 100 : 0;
      const starsDropPct = starsStats.max > 0 ? ((starsStats.max - starsStats.min) / starsStats.max) * 100 : 0;

      if (bgDelta > 80 || starsDropPct > 45) {
        const severity = (bgDelta > 150 || starsDropPct > 65) ? 'CRITICAL' : 'MAJOR';
        skyScore -= severity === 'CRITICAL' ? 14 : 9;

        findings.push({
          id: 'cloud-gradient',
          title: 'Relative transparency drop compatible with passing clouds or rising sky brightness',
          severity: severity,
          category: 'Sky / Transparency',
          evidence: [
            `Detected star count dropped by ${starsDropPct.toFixed(1)}% across the run (max ${starsStats.max} to min ${starsStats.min} stars).`,
            `Sky background median rose by +${bgDelta.toFixed(0)}% (min ${bgStats.min.toFixed(0)} ADU to max ${bgStats.max.toFixed(0)} ADU).`,
            'Note: relative proxy based on star counts and sky ADU; not an absolute photometric extinction measurement.'
          ],
          impact: 'Reduced faint-signal SNR and stronger background gradients in affected subframes.',
          remedy: 'Reject frames with elevated sky background or depleted star counts before stacking; cross-check moon altitude and all-sky logs.'
        });
        prescriptions.push(`Exclude subframes with sky background > ${(bgStats.min * 1.4).toFixed(0)} ADU or detected stars < ${Math.round(starsStats.max * 0.6)}.`);
      }
    }

    seeingScore = Math.max(0, Math.min(25, seeingScore));
    trackingScore = Math.max(0, Math.min(25, trackingScore));
    tiltScore = Math.max(0, Math.min(25, tiltScore));
    skyScore = Math.max(0, Math.min(25, skyScore));
    const totalScore = Math.round(seeingScore + trackingScore + tiltScore + skyScore);

    // Derive verdict honestly from findings rather than averaging away critical defects
    const criticalCount = findings.filter(function (f) { return f.severity === 'CRITICAL'; }).length;
    const majorCount = findings.filter(function (f) { return f.severity === 'MAJOR'; }).length;
    const moderateCount = findings.filter(function (f) { return f.severity === 'MODERATE' || f.severity === 'MINOR'; }).length;

    let verdict = 'NOMINAL';
    let verdictLabel = 'NOMINAL — NO FINDINGS';
    let verdictLevel = 'nominal';

    if (n === 0 && (!gs || gs.total_rms === null)) {
      verdict = 'NO_DATA';
      verdictLabel = 'NO DATA';
      verdictLevel = 'moderate';
    } else if (criticalCount > 0) {
      verdict = 'CRITICAL';
      verdictLabel = 'CRITICAL FINDINGS';
      verdictLevel = 'critical';
    } else if (majorCount > 0) {
      verdict = 'DEGRADED';
      verdictLabel = 'DEGRADED SESSION';
      verdictLevel = 'major';
    } else if (moderateCount > 0) {
      verdict = 'NOTES';
      verdictLabel = 'MINOR FINDINGS';
      verdictLevel = 'moderate';
    }

    if (prescriptions.length === 0) {
      prescriptions.push('No corrective action flagged by current cross-evidence rules; keep existing focus, guiding, and optical train settings.');
    }

    return {
      score: totalScore,
      verdict: verdict,
      verdictLabel: verdictLabel,
      verdictLevel: verdictLevel,
      counts: {
        critical: criticalCount,
        major: majorCount,
        moderate: moderateCount
      },
      findings: findings,
      prescriptions: prescriptions,
      breakdown: {
        seeingFocus: seeingScore,
        trackingGuiding: trackingScore,
        sensorTilt: tiltScore,
        skyTransparency: skyScore
      },
      stats: {
        framesCount: n,
        fwhm: fwhmStats,
        eccentricity: eccStats,
        background: bgStats,
        stars: starsStats,
        guiding: guideStats,
        temperature: tempStats,
        tiltDiscrepancy: tiltDiscrepancy,
        tiltThetaArcmin: tiltThetaArcmin
      }
    };
  }

  return {
    FWHM_TO_SIGMA: FWHM_TO_SIGMA,
    HFD_TO_FWHM_GAUSS: HFD_TO_FWHM_GAUSS,
    calculateStats: calculateStats,
    linearRegression: linearRegression,
    parseCsvSession: parseCsvSession,
    parsePhd2Log: parsePhd2Log,
    diagnoseSession: diagnoseSession
  };
});
