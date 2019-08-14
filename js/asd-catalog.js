/**
 * astro-session-doctor — Catálogo de sesiones sintéticas de referencia / Synthetic Reference Sessions Catalog v1.1.0
 * Seis conjuntos de datos sintéticos deterministas que ilustran modos de falla habituales en captura.
 * Six deterministic synthetic datasets illustrating common acquisition failure modes.
 * Dominio público / Public Domain — CC0 1.0 Universal
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ASDCatalog = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createGaussian(seed) {
    const rand = createRng(seed);
    return function (mean, std) {
      let u1 = 0;
      let u2 = 0;
      while (u1 === 0) u1 = rand();
      while (u2 === 0) u2 = rand();
      return mean + std * Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    };
  }

  function utcTimestamp(dateStr, startHour, offsetMin) {
    const totalMin = startHour * 60 + offsetMin;
    const dayOverflow = Math.floor(totalMin / 1440);
    const remMin = totalMin % 1440;
    const hh = String(Math.floor(remMin / 60)).padStart(2, '0');
    const mm = String(remMin % 60).padStart(2, '0');
    if (dayOverflow === 0) {
      return `${dateStr}T${hh}:${mm}:00Z`;
    }
    const base = new Date(`${dateStr}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + dayOverflow);
    const nextDate = base.toISOString().slice(0, 10);
    return `${nextDate}T${hh}:${mm}:00Z`;
  }

  function buildSessions() {
    const sessions = [];

    // 1. NGC 6960 — Thermal Focus Drift
    (function () {
      const randn = createGaussian(6960);
      const numFrames = 45;
      const baseFwhm = 2.05;
      const baseTemp = 14.8;
      const scale = 1.38;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((baseTemp - i * 0.088 + randn(0, 0.04)).toFixed(2));
        const drift = i > 8 ? (i - 8) * 0.058 : 0;
        const fwhm = Number((baseFwhm + drift + randn(0, 0.07)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.12 + randn(0, 0.03)).toFixed(2));
        const ecc = Number(Math.max(0.12, Math.min(0.35, 0.22 + randn(0, 0.025))).toFixed(2));
        const bg = Math.round(520 + randn(0, 14));
        const stars = Math.round(185 - drift * 12 + randn(0, 4));
        const raRms = Number(Math.max(0.25, 0.45 + randn(0, 0.04)).toFixed(2));
        const decRms = Number(Math.max(0.22, 0.42 + randn(0, 0.04)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 5,
          timestamp: utcTimestamp('2022-09-14', 21, i * 5),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: bg,
          stars_detected: Math.max(80, stars),
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 140; j++) {
        guidingSamples.push({
          ra_err: Number(randn(0, 0.42).toFixed(3)),
          dec_err: Number(randn(0, 0.39).toFixed(3))
        });
      }

      sessions.push({
        id: 'ngc-6960',
        name: 'NGC 6960 — Deriva térmica de enfoque (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'NGC 6960 (Caldwell 34)',
        telescope: 'TS-Optics Photoline 102mm f/7 FPL53 + 0.79x Reducer',
        camera: 'ZWO ASI2600MM Pro (APS-C)',
        focalLength_mm: 563,
        pixelScale_arcsec: scale,
        filter: 'OIII (3 nm)',
        exposure_sec: 300,
        intendedPathology: 'Caso sintético: la temperatura ambiental desciende ~3.9 °C durante 3.7 h sin reenfocar mientras el RMS de guiado y la excentricidad permanecen estables.',
        i18n: {
          es: {
            name: 'NGC 6960 — Deriva térmica de enfoque (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'NGC 6960 (Caldwell 34)',
            filter: 'OIII (3 nm)',
            intendedPathology: 'Caso sintético: la temperatura ambiental desciende ~3.9 °C durante 3.7 h sin reenfocar mientras el RMS de guiado y la excentricidad permanecen estables.'
          },
          en: {
            name: 'NGC 6960 — Thermal Focus Drift (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'NGC 6960 (Caldwell 34)',
            filter: 'OIII (3 nm)',
            intendedPathology: 'Synthetic case: ambient temperature drops ~3.9 °C over 3.7 h without refocusing while guiding RMS and eccentricity remain stable.'
          }
        },
        guiding_stats: { ra_rms: 0.45, dec_rms: 0.42, total_rms: 0.62 },
        quadrant_metrics: {
          center: { fwhm: 3.12, ecc: 0.22 },
          top_left: { fwhm: 3.25, ecc: 0.25 },
          top_right: { fwhm: 3.28, ecc: 0.24 },
          bottom_left: { fwhm: 3.22, ecc: 0.23 },
          bottom_right: { fwhm: 3.29, ecc: 0.25 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    // 2. M51 — Declination Backlash & Tracking Instability
    (function () {
      const randn = createGaussian(5194);
      const numFrames = 40;
      const baseFwhm = 2.20;
      const scale = 0.92;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((12.5 - i * 0.02 + randn(0, 0.03)).toFixed(2));
        const decOsc = 0.85 * Math.sin((i / 7) * 2 * Math.PI) + 0.4;
        const decRms = Number(Math.max(0.35, 0.75 + Math.max(0, decOsc) + randn(0, 0.07)).toFixed(2));
        const raRms = Number(Math.max(0.30, 0.48 + randn(0, 0.05)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        const isBadTracking = decRms > 1.2;
        const ecc = Number(Math.min(0.72, 0.34 + (isBadTracking ? 0.28 : 0.08) + randn(0, 0.035)).toFixed(2));
        const fwhm = Number((baseFwhm + (isBadTracking ? 0.75 : 0.15) + randn(0, 0.06)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.15).toFixed(2));
        const bg = Math.round(480 + randn(0, 12));
        const stars = Math.round(210 + randn(0, 7));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 4,
          timestamp: utcTimestamp('2022-05-18', 22, i * 4),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: bg,
          stars_detected: stars,
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 150; j++) {
        guidingSamples.push({
          ra_err: Number(randn(0, 0.46).toFixed(3)),
          dec_err: Number(randn(0, 1.45).toFixed(3))
        });
      }

      sessions.push({
        id: 'm51',
        name: 'M51 — Juego en Dec e inestabilidad de seguimiento (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'M51 / NGC 5194',
        telescope: 'Sky-Watcher Esprit 120ED APO Triplet',
        camera: 'QHY268M (IMX571)',
        focalLength_mm: 840,
        pixelScale_arcsec: scale,
        filter: 'Luminancia',
        exposure_sec: 240,
        intendedPathology: 'Caso sintético: excursiones periódicas en Declinación (RMS Dec 1.48") acompañadas de excentricidad estelar elevada (mediana e ~ 0.56) con temperatura ambiental estable.',
        i18n: {
          es: {
            name: 'M51 — Juego en Dec e inestabilidad de seguimiento (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'M51 / NGC 5194',
            filter: 'Luminancia',
            intendedPathology: 'Caso sintético: excursiones periódicas en Declinación (RMS Dec 1.48") acompañadas de excentricidad estelar elevada (mediana e ~ 0.56) con temperatura ambiental estable.'
          },
          en: {
            name: 'M51 — Dec Backlash & Tracking Instability (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'M51 / NGC 5194',
            filter: 'Luminance',
            intendedPathology: 'Synthetic case: periodic Declination excursions (Dec RMS 1.48") paired with elevated stellar eccentricity (median e ~ 0.56) and stable ambient temperature.'
          }
        },
        guiding_stats: { ra_rms: 0.48, dec_rms: 1.48, total_rms: 1.56 },
        quadrant_metrics: {
          center: { fwhm: 2.85, ecc: 0.55 },
          top_left: { fwhm: 2.92, ecc: 0.58 },
          top_right: { fwhm: 2.90, ecc: 0.56 },
          bottom_left: { fwhm: 2.88, ecc: 0.57 },
          bottom_right: { fwhm: 2.95, ecc: 0.59 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    // 3. IC 405 — Sensor Tilt & Field Flatness Asymmetry
    (function () {
      const randn = createGaussian(4050);
      const numFrames = 35;
      const baseFwhm = 2.15;
      const scale = 1.29;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((8.2 - i * 0.03 + randn(0, 0.03)).toFixed(2));
        const fwhm = Number((baseFwhm + randn(0, 0.06)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.13).toFixed(2));
        const ecc = Number(Math.max(0.18, 0.28 + randn(0, 0.03)).toFixed(2));
        const bg = Math.round(590 + randn(0, 10));
        const stars = Math.round(240 + randn(0, 7));
        const raRms = Number(Math.max(0.28, 0.42 + randn(0, 0.04)).toFixed(2));
        const decRms = Number(Math.max(0.25, 0.39 + randn(0, 0.04)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 5,
          timestamp: utcTimestamp('2022-11-05', 23, i * 5),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: bg,
          stars_detected: stars,
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 130; j++) {
        guidingSamples.push({
          ra_err: Number(randn(0, 0.41).toFixed(3)),
          dec_err: Number(randn(0, 0.38).toFixed(3))
        });
      }

      sessions.push({
        id: 'ic-405',
        name: 'IC 405 — Gradiente de FWHM en esquinas / Tilt del sensor (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'IC 405 (Sh2-229)',
        telescope: 'Askar FRA600 f/5.6 Quintuplet Petzval',
        camera: 'ZWO ASI6200MC Pro (Full Frame)',
        focalLength_mm: 600,
        pixelScale_arcsec: scale,
        filter: 'Doble banda Ha/OIII',
        exposure_sec: 300,
        intendedPathology: 'Caso sintético: guiado y FWHM temporal estables, pero asimetría diagonal persistente de FWHM en esquinas (Centro 2.15", Sup.-Izq. 2.22", Inf.-Der. 4.25").',
        i18n: {
          es: {
            name: 'IC 405 — Gradiente de FWHM en esquinas / Tilt del sensor (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'IC 405 (Sh2-229)',
            filter: 'Doble banda Ha/OIII',
            intendedPathology: 'Caso sintético: guiado y FWHM temporal estables, pero asimetría diagonal persistente de FWHM en esquinas (Centro 2.15", Sup.-Izq. 2.22", Inf.-Der. 4.25").'
          },
          en: {
            name: 'IC 405 — Corner FWHM Gradient / Sensor Tilt (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'IC 405 (Sh2-229)',
            filter: 'Dual-band Ha/OIII',
            intendedPathology: 'Synthetic case: stable guiding and temporal FWHM, but persistent diagonal corner FWHM asymmetry (Center 2.15", Top-Left 2.22", Bottom-Right 4.25").'
          }
        },
        guiding_stats: { ra_rms: 0.42, dec_rms: 0.39, total_rms: 0.57 },
        quadrant_metrics: {
          center: { fwhm: 2.15, ecc: 0.16, angle_deg: 0 },
          top_left: { fwhm: 2.22, ecc: 0.21, angle_deg: 45 },
          top_right: { fwhm: 2.78, ecc: 0.33, angle_deg: 135 },
          bottom_left: { fwhm: 2.85, ecc: 0.35, angle_deg: 225 },
          bottom_right: { fwhm: 4.25, ecc: 0.56, angle_deg: 315 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    // 4. B33 — Transient Wind Buffeting & Cable Snag Spikes
    (function () {
      const randn = createGaussian(3304);
      const numFrames = 40;
      const baseFwhm = 2.10;
      const scale = 0.55;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((5.1 - i * 0.02 + randn(0, 0.03)).toFixed(2));
        const isGust = i >= 17 && i <= 23;
        const gustFactor = isGust ? 1.8 + Math.sin(i) * 0.7 : 0;

        const raRms = Number(Math.max(0.32, 0.45 + (isGust ? gustFactor * 1.1 : 0) + randn(0, 0.05)).toFixed(2));
        const decRms = Number(Math.max(0.28, 0.41 + (isGust ? gustFactor * 0.9 : 0) + randn(0, 0.05)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        const ecc = Number(Math.min(0.78, 0.22 + (isGust ? 0.44 : 0) + randn(0, 0.035)).toFixed(2));
        const fwhm = Number((baseFwhm + (isGust ? 1.55 : 0.05) + randn(0, 0.06)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.14).toFixed(2));
        const bg = Math.round(510 + randn(0, 14));
        const stars = Math.round(260 - (isGust ? 70 : 0) + randn(0, 7));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 5,
          timestamp: utcTimestamp('2022-12-10', 22, i * 5),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: bg,
          stars_detected: stars,
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 140; j++) {
        const isSpike = j > 50 && j < 75;
        const sd = isSpike ? 2.1 : 0.44;
        guidingSamples.push({
          ra_err: Number(randn(0, sd).toFixed(3)),
          dec_err: Number(randn(0, sd * 0.9).toFixed(3))
        });
      }

      sessions.push({
        id: 'b33',
        name: 'B33 — Picos transitorios por viento / enganche de cable (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'Barnard 33 / IC 434',
        telescope: 'Celestron EdgeHD 8" + 0.7x Reducer',
        camera: 'ZWO ASI533MM Pro',
        focalLength_mm: 1422,
        pixelScale_arcsec: scale,
        filter: 'Ha (7 nm)',
        exposure_sec: 300,
        intendedPathology: 'Caso sintético: grupo aislado de 7 tomas movidas (#18–#24) con picos simultáneos de RMS y excentricidad en medio de un guiado por lo demás estable.',
        i18n: {
          es: {
            name: 'B33 — Picos transitorios por viento / enganche de cable (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'Barnard 33 / IC 434',
            filter: 'Ha (7 nm)',
            intendedPathology: 'Caso sintético: grupo aislado de 7 tomas movidas (#18–#24) con picos simultáneos de RMS y excentricidad en medio de un guiado por lo demás estable.'
          },
          en: {
            name: 'B33 — Transient Wind / Cable Snag Spikes (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'Barnard 33 / IC 434',
            filter: 'Ha (7 nm)',
            intendedPathology: 'Synthetic case: isolated cluster of 7 trailed subframes (#18–#24) with simultaneous RMS and eccentricity spikes amidst otherwise stable guiding.'
          }
        },
        guiding_stats: { ra_rms: 0.88, dec_rms: 0.79, total_rms: 1.18 },
        quadrant_metrics: {
          center: { fwhm: 2.35, ecc: 0.29 },
          top_left: { fwhm: 2.42, ecc: 0.32 },
          top_right: { fwhm: 2.40, ecc: 0.31 },
          bottom_left: { fwhm: 2.38, ecc: 0.30 },
          bottom_right: { fwhm: 2.45, ecc: 0.33 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    // 5. M31 — Cirrus Cloud Attenuation & Sky Background Surge
    (function () {
      const randn = createGaussian(2240);
      const numFrames = 50;
      const baseFwhm = 2.25;
      const scale = 2.11;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((11.0 - i * 0.03 + randn(0, 0.03)).toFixed(2));
        const isCloudy = i >= 20 && i <= 34;
        const isMoon = i >= 35;

        let bg = 450;
        let stars = 320;
        if (isCloudy) {
          bg = 1100 + randn(0, 75);
          stars = 110 + randn(0, 18);
        } else if (isMoon) {
          bg = 850 + (i - 35) * 45 + randn(0, 18);
          stars = 230 + randn(0, 14);
        } else {
          bg = 450 + randn(0, 14);
          stars = 320 + randn(0, 12);
        }

        const fwhm = Number((baseFwhm + (isCloudy ? 0.75 : 0.05) + randn(0, 0.06)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.14).toFixed(2));
        const ecc = Number(Math.max(0.15, 0.25 + randn(0, 0.025)).toFixed(2));
        const raRms = Number(Math.max(0.30, 0.44 + randn(0, 0.04)).toFixed(2));
        const decRms = Number(Math.max(0.28, 0.40 + randn(0, 0.04)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 3,
          timestamp: utcTimestamp('2022-10-18', 21, i * 3),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: Math.round(bg),
          stars_detected: Math.max(40, Math.round(stars)),
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 130; j++) {
        guidingSamples.push({
          ra_err: Number(randn(0, 0.43).toFixed(3)),
          dec_err: Number(randn(0, 0.41).toFixed(3))
        });
      }

      sessions.push({
        id: 'm31',
        name: 'M31 — Atenuación por nubes y alza de fondo de cielo (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'M31 / NGC 224',
        telescope: 'William Optics Zenithstar 73 III APO',
        camera: 'Canon EOS Ra (Full Frame)',
        focalLength_mm: 430,
        pixelScale_arcsec: scale,
        filter: 'RGB banda ancha',
        exposure_sec: 180,
        intendedPathology: 'Caso sintético: el conteo de estrellas cae ~65% entre las tomas #21–#35 mientras el fondo de cielo en ADU se dispara, seguido de una rampa creciente de fondo desde la toma #36.',
        i18n: {
          es: {
            name: 'M31 — Atenuación por nubes y alza de fondo de cielo (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'M31 / NGC 224',
            filter: 'RGB banda ancha',
            intendedPathology: 'Caso sintético: el conteo de estrellas cae ~65% entre las tomas #21–#35 mientras el fondo de cielo en ADU se dispara, seguido de una rampa creciente de fondo desde la toma #36.'
          },
          en: {
            name: 'M31 — Cloud Attenuation & Sky Background Surge (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'M31 / NGC 224',
            filter: 'Broadband RGB',
            intendedPathology: 'Synthetic case: star counts fall by ~65% during frames #21–#35 while sky background ADU surges, followed by a steady background ramp from frame #36 onward.'
          }
        },
        guiding_stats: { ra_rms: 0.44, dec_rms: 0.40, total_rms: 0.59 },
        quadrant_metrics: {
          center: { fwhm: 2.45, ecc: 0.22 },
          top_left: { fwhm: 2.50, ecc: 0.24 },
          top_right: { fwhm: 2.48, ecc: 0.23 },
          bottom_left: { fwhm: 2.52, ecc: 0.25 },
          bottom_right: { fwhm: 2.49, ecc: 0.24 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    // 6. NGC 253 — Nominal Reference Session
    (function () {
      const randn = createGaussian(2530);
      const numFrames = 48;
      const baseFwhm = 1.72;
      const baseTemp = 9.5;
      const scale = 0.30;
      const frames = [];
      const guidingSamples = [];

      for (let i = 0; i < numFrames; i++) {
        const temp = Number((baseTemp - i * 0.02 + randn(0, 0.02)).toFixed(2));
        const fwhm = Number((baseFwhm + randn(0, 0.05)).toFixed(2));
        const fwhm_px = Number((fwhm / scale).toFixed(2));
        const hfd_px = Number((fwhm_px * 1.12).toFixed(2));
        const ecc = Number(Math.max(0.10, 0.18 + randn(0, 0.02)).toFixed(2));
        const bg = Math.round(410 + randn(0, 8));
        const stars = Math.round(390 + randn(0, 10));
        const raRms = Number(Math.max(0.18, 0.28 + randn(0, 0.025)).toFixed(2));
        const decRms = Number(Math.max(0.16, 0.26 + randn(0, 0.025)).toFixed(2));
        const totRms = Number(Math.sqrt(raRms * raRms + decRms * decRms).toFixed(2));

        frames.push({
          frame_number: i + 1,
          time_offset_min: i * 5,
          timestamp: utcTimestamp('2022-10-25', 22, i * 5),
          fwhm_arcsec: fwhm,
          fwhm_px: fwhm_px,
          hfd_px: hfd_px,
          eccentricity: ecc,
          temperature: temp,
          background_median: bg,
          stars_detected: stars,
          guide_rms_ra: raRms,
          guide_rms_dec: decRms,
          guide_rms_total: totRms
        });
      }

      for (let j = 0; j < 150; j++) {
        guidingSamples.push({
          ra_err: Number(randn(0, 0.28).toFixed(3)),
          dec_err: Number(randn(0, 0.26).toFixed(3))
        });
      }

      sessions.push({
        id: 'ngc-253',
        name: 'NGC 253 — Sesión nominal de referencia (Sintética)',
        provenance: 'Conjunto sintético de referencia',
        target: 'NGC 253 (Galaxia del Escultor)',
        telescope: 'PlaneWave CDK14 f/7.2',
        camera: 'Moravian C3-61000 PRO (IMX455)',
        focalLength_mm: 2563,
        pixelScale_arcsec: scale,
        filter: 'Luminancia',
        exposure_sec: 300,
        intendedPathology: 'Línea base sintética nominal: FWHM estable (~1.72"), RMS de guiado por debajo de 0.4", planitud de campo uniforme en las 5 zonas y fondo de cielo constante.',
        i18n: {
          es: {
            name: 'NGC 253 — Sesión nominal de referencia (Sintética)',
            provenance: 'Conjunto sintético de referencia',
            target: 'NGC 253 (Galaxia del Escultor)',
            filter: 'Luminancia',
            intendedPathology: 'Línea base sintética nominal: FWHM estable (~1.72"), RMS de guiado por debajo de 0.4", planitud de campo uniforme en las 5 zonas y fondo de cielo constante.'
          },
          en: {
            name: 'NGC 253 — Nominal Reference Session (Synthetic)',
            provenance: 'Synthetic reference dataset',
            target: 'NGC 253 (Sculptor Galaxy)',
            filter: 'Luminance',
            intendedPathology: 'Synthetic nominal baseline: stable FWHM (~1.72"), sub-0.4" guiding RMS, uniform 5-zone field flatness, and constant sky background.'
          }
        },
        guiding_stats: { ra_rms: 0.28, dec_rms: 0.26, total_rms: 0.38 },
        quadrant_metrics: {
          center: { fwhm: 1.72, ecc: 0.16 },
          top_left: { fwhm: 1.76, ecc: 0.18 },
          top_right: { fwhm: 1.75, ecc: 0.17 },
          bottom_left: { fwhm: 1.74, ecc: 0.18 },
          bottom_right: { fwhm: 1.77, ecc: 0.19 }
        },
        frames: frames,
        guiding_samples: guidingSamples
      });
    })();

    return sessions;
  }

  const CATALOG = buildSessions();

  function getSessionById(id) {
    return CATALOG.find(function (s) { return s.id === id; }) || CATALOG[0];
  }

  function getAllSessions() {
    return CATALOG;
  }

  function getLocalizedField(session, field, lang) {
    if (!session) return null;
    const code = lang === 'en' ? 'en' : 'es';
    if (session.i18n && session.i18n[code] && session.i18n[code][field] !== undefined) {
      return session.i18n[code][field];
    }
    return session[field];
  }

  return {
    CATALOG: CATALOG,
    getSessionById: getSessionById,
    getAllSessions: getAllSessions,
    getLocalizedField: getLocalizedField
  };
});
