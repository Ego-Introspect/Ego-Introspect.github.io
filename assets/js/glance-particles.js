/* Ego-Introspect — Silky Particle & Volumetric Renderer for the Glance Orbit
 *
 * Preserves the original EgoIntrospect base geometry in 560 × 400 space:
 *   - Central concentric multi-ring iris centered at (280, 200)
 *   - 4 curved radial streams connecting the 4 stat callouts
 *     (Top 180h, Left 60, Right 14, Bottom 3) into the orbital field
 *   - Left-orchid (#d65cff / #b97cff) -> center-indigo (#7c6cff) ->
 *     right-cyan (#21c1ff / #5cc8ff) color identity
 *
 * Silky transitions:
 *   1. Continuous radial luminance & color falloff: pinpoint starlight center
 *      -> ice-cyan -> periwinkle-indigo -> bi-tonal orchid/cyan -> outer mist,
 *      bridged by a 3,200-grain continuous radial nebula layer + directional
 *      crescent shading around each ring (no stark white hoops or dark gaps).
 *   2. Seamless tangential spiral merge for the 4 incoming streams: instead of
 *      hitting the ring at 90° with a hard dot, each stream bends smoothly into
 *      the ring's tangent (plus a delicate counter-tangent silk delta wisp),
 *      asymptotically matching ring radius while fanning and cross-fading into
 *      the circulating orbital grains.
 */
(function () {
  "use strict";

  const { sin, cos, PI, min, max, exp, floor, round, pow, atan2 } = Math;
  const clamp = (t) => max(0, min(1, t));
  const smooth = (t) => {
    const c = clamp(t);
    return c * c * (3 - 2 * c);
  };
  const mix = (a, b, t) => a + (b - a) * t;

  // Base 560 × 400 coordinate space + 8% uniform bleed on all 4 sides
  const BASE_W = 560;
  const BASE_H = 400;
  const BLEED = 0.08;
  const PAD_X = BASE_W * BLEED; // 44.8
  const PAD_Y = BASE_H * BLEED; // 32.0
  const FULL_W = BASE_W * (1 + BLEED * 2); // 649.6
  const FULL_H = BASE_H * (1 + BLEED * 2); // 464.0

  const CX = 280;
  const CY = 200;

  // 6 tone buckets for smooth radial + left/right color transitions
  const PALETTE = [
    "#bc82fa", // 0: soft orchid-violet (left/top outer rings & streams)
    "#8b84f7", // 1: velvety periwinkle-indigo (mid-outer transition)
    "#5ac6f8", // 2: luminous ice-cyan (right/bottom outer rings & streams)
    "#8fd8ff", // 3: soft sky-cyan (inner-mid iris transition)
    "#d4ebff", // 4: pale moonlit ice-silver (inner iris threads)
    "#fff6ea", // 5: warm pinpoint starlight (fovea center & sparse glints)
  ];

  // 7 concentric rings (4 inner/mid + 3 outer halo) with progressive spacing,
  // monotonic radial brightness decay, and feathered aura spread.
  const RINGS = [
    { r: 18.0,  count: 460,  spread: 2.6, speed:  0.105, lobes: 3, amp: 0.20, alpha: 0.63, depth:  0.80 },
    { r: 35.5,  count: 680,  spread: 3.3, speed: -0.078, lobes: 4, amp: 0.23, alpha: 0.56, depth:  0.55 },
    { r: 55.5,  count: 880,  spread: 3.9, speed:  0.056, lobes: 5, amp: 0.26, alpha: 0.49, depth:  0.28 },
    { r: 77.5,  count: 1060, spread: 4.4, speed: -0.039, lobes: 6, amp: 0.29, alpha: 0.42, depth:  0.00 },
    { r: 102.5, count: 820,  spread: 5.2, speed:  0.026, lobes: 7, amp: 0.34, alpha: 0.30, depth: -0.26 },
    { r: 129.5, count: 660,  spread: 6.1, speed: -0.018, lobes: 8, amp: 0.38, alpha: 0.20, depth: -0.50 },
    { r: 157.5, count: 500,  spread: 7.0, speed:  0.012, lobes: 9, amp: 0.42, alpha: 0.12, depth: -0.72 },
  ];

  // 4 incoming streams: each follows its original outer approach path toward the
  // ring perimeter (r ≈ 92), then bends smoothly clockwise into a tangential
  // spiral wrap along its own quadrant of rings 5–6 (plus a soft counter-wisp
  // delta) — zero 90° T-junctions, zero hard dots, zero stream crossovers.
  const STREAMS = [
    {
      // 0: Top — 180h recordings (-101° -> -87° entry -> wraps clockwise to -36°)
      tone: 0,
      start: [252, 58],
      targetR: 75,
      entryAngle: -1.52,
      swirlSpan: 0.90,
      swirlDir: 1,
      focus: [282, 108],
    },
    {
      // 1: Left — 60 participants (-174° -> -168° smooth approach -> wraps clockwise to -118°)
      tone: 0,
      start: [56, 178],
      targetR: 76,
      entryAngle: -2.94,
      swirlSpan: 0.86,
      swirlDir: 1,
      focus: [164, 182],
    },
    {
      // 2: Right — 14 scenarios (-5.6° -> -1° horizontal approach -> wraps clockwise to +40°)
      tone: 2,
      start: [504, 178],
      targetR: 76,
      entryAngle: -0.02,
      swirlSpan: 0.74,
      swirlDir: 1,
      focus: [396, 196],
    },
    {
      // 3: Bottom — 3 internal-state dimensions (+44.5° -> +52° entry -> wraps clockwise to +102°)
      tone: 2,
      start: [408, 326],
      targetR: 75,
      entryAngle: 0.91,
      swirlSpan: 0.88,
      swirlDir: 1,
      focus: [344, 274],
    },
  ];

  // Evaluate smooth C² stream trajectory: outer approach stays clean and faithful
  // to the original layout, then bends smoothly into a tangential orbital wrap
  // with dr/du -> 0 as u -> 1.
  function evalStreamPoint(st, u, branchDir, targetRShift) {
    const sx = st.start[0] - CX;
    const sy = st.start[1] - CY;
    const startR = Math.hypot(sx, sy);
    let startAng = atan2(sy, sx);

    while (startAng - st.entryAngle > PI) startAng -= 2 * PI;
    while (startAng - st.entryAngle < -PI) startAng += 2 * PI;

    const endR = st.targetR + targetRShift;
    const easeR = 1 - pow(1 - u, 2.5);
    const r = mix(startR, endR, easeR);

    // Outer approach aligns cleanly to entryAngle first; tangential wrap engages
    // smoothly as the stream enters r < 115 (u > 0.34).
    const approach = smooth(u / 0.48);
    const wrap = pow(clamp((u - 0.32) / 0.68), 1.75);
    const ang =
      mix(startAng, st.entryAngle, approach) +
      branchDir * st.swirlSpan * wrap;

    return [CX + cos(ang) * r, CY + sin(ang) * r, ang, r];
  }

  function makeBreeze() {
    const seed = Math.random() * 100000;
    function sample(i) {
      const n = sin((seed + i) * 12.9898) * 43758.5453;
      return 2 * (n - floor(n)) - 1;
    }
    return function (t, channel) {
      const step = floor(t);
      const idx = step * 8 + channel;
      return mix(sample(idx), sample(idx + 8), smooth(t - step));
    };
  }

  // 1:4 offscreen volumetric density scattering buffer — rich velvety indigo/orchid/cyan
  // mist with restrained central warmth so inner rings never wash out to chalk white.
  function makeBloom() {
    const image = document.createElement("canvas");
    const cell = 4;
    const w = (image.width = round(FULL_W / cell));
    const h = (image.height = round(FULL_H / cell));
    const ctx = image.getContext("2d");
    const pixels = ctx.createImageData(w, h);
    const density = new Float32Array(w * h);
    const scratch = new Float32Array(w * h);
    const halo = new Float32Array(w * h);
    const fade = new Float32Array(w * h);
    const sideTint = new Float32Array(w * h);
    const centerMask = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const vy = y * cell - PAD_Y;
      for (let x = 0; x < w; x++) {
        const vx = x * cell - PAD_X;
        const idx = y * w + x;
        fade[idx] = smooth(min(x, w - 1 - x) / 16) * smooth(min(y, h - 1 - y) / 13);
        sideTint[idx] = smooth(((vx - CX) + (vy - CY) * 0.22) / 185 + 0.5);
        const dist = Math.hypot(vx - CX, vy - CY);
        centerMask[idx] = exp(-(dist * dist) / (34 * 34));
      }
    }

    function add(vx, vy, amount) {
      const gx = (vx + PAD_X) / cell - 0.5;
      const gy = (vy + PAD_Y) / cell - 0.5;
      if (gx < 0 || gx >= w - 1 || gy < 0 || gy >= h - 1) return;
      const col = floor(gx);
      const row = floor(gy);
      const i = row * w + col;
      const u = gx - col;
      const v = gy - row;
      density[i] += amount * (1 - u) * (1 - v);
      density[i + 1] += amount * u * (1 - v);
      density[i + w] += amount * (1 - u) * v;
      density[i + w + 1] += amount * u * v;
    }

    function blur(field, r) {
      const divisor = 1 / (2 * r + 1);
      for (let row = 0; row < w * h; row += w) {
        let sum = 0;
        for (let x = -r; x < w; x++) {
          if (x + r < w) sum += field[row + x + r];
          if (x > r) sum -= field[row + x - r - 1];
          if (x >= 0) scratch[row + x] = sum * divisor;
        }
      }
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let y = -r; y < h; y++) {
          if (y + r < h) sum += scratch[(y + r) * w + x];
          if (y > r) sum -= scratch[(y - r - 1) * w + x];
          if (y >= 0) field[y * w + x] = sum * divisor;
        }
      }
    }

    function render() {
      blur(density, 4);
      blur(density, 4);
      halo.set(density);
      blur(halo, 10);
      blur(halo, 10);

      const data = pixels.data;
      for (let i = 0; i < density.length; i++) {
        const core = density[i] / (1.05 + density[i]);
        const air = halo[i] / (0.38 + halo[i]);
        const s = sideTint[i];
        const cMask = centerMask[i];

        // Outer/mid nebula: orchid-indigo on left -> deep periwinkle -> ice-cyan on right
        const airR = mix(150, 56, s);
        const airG = mix(90, 168, s);
        const airB = mix(238, 244, s);

        // Inner highlights stay rich sky-indigo on rings, warming to bright starlight only near center
        const hiR = mix(mix(196, 150, s), 250, cMask);
        const hiG = mix(mix(178, 224, s), 246, cMask);
        const hiB = 255;

        const warmth = clamp(core * (0.58 + 0.42 * cMask));
        const k = i * 4;
        data[k]     = mix(airR, hiR, warmth);
        data[k + 1] = mix(airG, hiG, warmth);
        data[k + 2] = mix(airB, hiB, warmth);
        data[k + 3] = fade[i] * (core * 78 + air * 52);
      }
      ctx.putImageData(pixels, 0, 0);
      return image;
    }

    return {
      clear: () => density.fill(0),
      add,
      render,
    };
  }

  // Smooth continuous tone picker as a function of radius r and polar angle ang
  function pickRadialTone(r, ang, rand) {
    const sideBias = 0.5 + 0.5 * cos(ang - 0.15); // 1 on right (cyan), 0 on left (orchid)
    const u = rand();

    if (r < 6.5) {
      return u < 0.72 ? 5 : 4;
    }
    // Smooth normalized radius t ∈ [0..1] across r ∈ [6.5 .. 125]
    const t = clamp((r - 6.5) / 118);

    // Probability weights smoothly cross-fade across radial zones
    const wStar = 0.34 * pow(1 - t, 3.4) + 0.04;
    const wIce  = 0.46 * pow(1 - t, 1.9);
    const wSky  = 0.38 * exp(-pow((t - 0.24) / 0.22, 2));

    if (u < wStar) return 5;
    if (u < wStar + wIce) return 4;
    if (u < wStar + wIce + wSky) return 3;

    // Outer & mid colorful iris tones: blend smoothly between periwinkle (1), orchid (0), cyan (2)
    const indigoShare = 0.42 * exp(-pow((t - 0.46) / 0.32, 2)) + 0.16;
    if (rand() < indigoShare) return 1;
    return rand() < sideBias * 0.84 + 0.08 ? 2 : 0;
  }

  function buildParticles() {
    let seed = 9137;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const gauss = () => rand() + rand() + rand() - 1.5;

    // Particle populations:
    //   0 = pinpoint central fovea (~360)
    //   1 = 10 concentric rings (~7,380)
    //   2 = continuous radial gradient bridge mist (~3,200 — fills inter-ring valleys!)
    //   3 = precessing tilted elliptical stream (~680)
    //   4 = 4 tangentially-merging incoming streams (~1,520 = 380 × 4)
    const FOVEA_N = 360;
    const RINGS_N = RINGS.reduce((acc, r) => acc + r.count, 0);
    const BRIDGE_N = 3200;
    const ELLIPSE_N = 680;
    const STREAM_N = 1520;
    const TOTAL = FOVEA_N + RINGS_N + BRIDGE_N + ELLIPSE_N + STREAM_N;

    const kind = new Uint8Array(TOTAL);
    const meta = new Uint8Array(TOTAL);
    const tone = new Uint8Array(TOTAL);
    const p0 = new Float32Array(TOTAL);
    const p1 = new Float32Array(TOTAL);
    const p2 = new Float32Array(TOTAL);
    const p3 = new Float32Array(TOTAL);
    const size = new Float32Array(TOTAL);
    const depth = new Float32Array(TOTAL);

    let idx = 0;

    // 0. Pinpoint luminous fovea (tight center hot-spot fading smoothly into ring 1)
    for (let i = 0; i < FOVEA_N; i++, idx++) {
      kind[idx] = 0;
      const ang = rand() * 2 * PI;
      const rad = pow(rand(), 1.85) * 11.5;
      p0[idx] = ang;
      p1[idx] = rad;
      p2[idx] = rand() * 2 * PI;
      p3[idx] = rand();
      depth[idx] = 0.95;
      size[idx] = rad < 3.2 ? 0.95 + rand() * 1.25 : 0.68 + rand() * 1.05;
      tone[idx] = pickRadialTone(rad, ang, rand);
    }

    // 1. 10 Concentric Orbital Rings (soft feathered profiles + continuous radial tones)
    for (let rIdx = 0; rIdx < RINGS.length; rIdx++) {
      const ring = RINGS[rIdx];
      for (let i = 0; i < ring.count; i++, idx++) {
        kind[idx] = 1;
        meta[idx] = rIdx;
        const tight = i % 4 === 0; // 25% fine crisp thread, 75% wide silky aura
        const ang = rand() * 2 * PI;
        const dr = gauss() * ring.spread * (tight ? 0.3 : 1.12);
        const effR = max(2, ring.r + dr);
        p0[idx] = ang;
        p1[idx] = dr;
        p2[idx] = rand() * 2 * PI;
        p3[idx] = rand();
        depth[idx] = ring.depth + (p3[idx] - 0.5) * 0.16;
        size[idx] = (0.68 + rand() * 1.18) * (tight ? 1.04 : 0.84) * (rIdx >= 4 ? 0.88 : 1);
        tone[idx] = pickRadialTone(effR, ang, rand);
      }
    }

    // 2. Continuous Radial Gradient Bridge Mist (eliminates dark trenches between rings!)
    for (let i = 0; i < BRIDGE_N; i++, idx++) {
      kind[idx] = 2;
      const ang = rand() * 2 * PI;
      // Smooth continuous density from r = 5 out to r = 172 (denser near inner/mid iris)
      const u = rand();
      const rad = 5 + pow(u, 1.28) * 168;
      p0[idx] = ang;
      p1[idx] = rad;
      p2[idx] = rand() * 2 * PI;
      p3[idx] = rand();
      depth[idx] = mix(0.82, -0.75, clamp(rad / 165));
      size[idx] = 0.62 + rand() * 1.06;
      tone[idx] = pickRadialTone(rad, ang, rand);
    }

    // 3. Subtle Precessing Tilted Elliptical Stream
    for (let i = 0; i < ELLIPSE_N; i++, idx++) {
      kind[idx] = 3;
      const tight = i % 4 === 0;
      const ang = rand() * 2 * PI;
      p0[idx] = ang;
      p1[idx] = gauss() * (tight ? 1.1 : 4.8);
      p2[idx] = rand() * 2 * PI;
      p3[idx] = rand();
      depth[idx] = 0.16 * sin(ang);
      size[idx] = (0.68 + rand() * 1.12) * (tight ? 1.02 : 0.82);
      tone[idx] = pickRadialTone(92 + p1[i], ang, rand);
    }

    // 4. 4 Silky Tangential-Merge Streams (no hard junction dots!)
    const perStream = STREAM_N / 4;
    for (let c = 0; c < 4; c++) {
      const baseTone = STREAMS[c].tone;
      for (let i = 0; i < perStream; i++, idx++) {
        kind[idx] = 4;
        // 78% curve along primary natural tangent, 22% form a delicate counter-tangent
        // delta wisp as they enter the ring band so the junction fans smoothly both ways!
        const counterWisp = i % 9 < 2 ? 1 : 0;
        meta[idx] = (c << 1) | counterWisp;
        p0[idx] = rand(); // u0 along stream [0..1]
        const tight = !counterWisp && i % 3 === 0;
        p1[idx] = gauss() * (tight ? 0.9 : 3.6); // lateral spread seed
        p2[idx] = rand() * 2 * PI;
        p3[idx] = rand(); // also maps to target ring radius offset [-12..+12]
        depth[idx] = -0.06 + p0[idx] * 0.18;
        size[idx] = (0.68 + rand() * 1.12) * (tight ? 1.02 : 0.84);

        const u = rand();
        if (u < 0.12) tone[idx] = 5;
        else if (u < 0.34) tone[idx] = 4;
        else if (u < 0.50) tone[idx] = 1;
        else tone[idx] = baseTone;
      }
    }

    const groups = Array.from({ length: 6 }, () => []);
    for (let i = 0; i < TOTAL; i++) groups[tone[i]].push(i);

    return { TOTAL, kind, meta, p0, p1, p2, p3, size, depth, groups };
  }

  function setupGlanceParticles() {
    const orbitWrap = document.querySelector('.glance__orbit[data-orbit-mode="particles"]');
    const canvas = orbitWrap ? orbitWrap.querySelector("[data-glance-canvas]") : null;
    if (!orbitWrap || !canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const section = orbitWrap.closest("[data-features]") || orbitWrap;
    const slide0 = orbitWrap.closest('[data-slide="0"]');
    const statEls = Array.from(orbitWrap.querySelectorAll("[data-stat-anchor]"));

    const field = buildParticles();
    const bloom = makeBloom();
    const breeze = makeBreeze();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

    const ringPhaseOffset = RINGS.map((_, idx) => idx * 1.37 + 0.4);
    const ringLightTwist = RINGS.map((_, idx) => idx * 0.48 - 0.65);

    let width = 0;
    let height = 0;
    let inView = false;
    let slideActive = true;
    let frame = 0;
    let last = 0;
    let clock = 0;

    let mx = 0;
    let my = 0;
    let px = 0;
    let py = 0;

    let hoveredStat = -1;
    const statBoost = new Float32Array(4);

    statEls.forEach((el) => {
      const idx = Number(el.getAttribute("data-stat-anchor"));
      if (Number.isNaN(idx) || idx < 0 || idx > 3) return;
      el.addEventListener("mouseenter", () => {
        hoveredStat = idx;
        wake();
      });
      el.addEventListener("mouseleave", () => {
        if (hoveredStat === idx) hoveredStat = -1;
      });
    });

    function measure() {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      if (width < 2 || height < 2) return;
      const ratio = min(2, window.devicePixelRatio || 1);
      const w = round(width * ratio);
      const h = round(height * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
    }

    function isActiveNow() {
      return inView && slideActive && !document.hidden;
    }

    function wake() {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (isActiveNow()) {
        frame = requestAnimationFrame(paint);
      }
    }

    function paint(now) {
      frame = 0;
      if (width < 2 || height < 2) measure();
      if (width < 2 || height < 2) return;

      const still = reduced.matches;
      const dt = last ? min(0.1, max(0, (now - last) / 1000)) : 0.016;
      last = now;
      if (!still) clock += dt;
      const time = still ? 0 : clock;

      const ease = 1 - exp(-dt * 3.4);
      px = still ? 0 : mix(px, mx, ease);
      py = still ? 0 : mix(py, my, ease);

      const boostEase = 1 - exp(-dt * 5.5);
      for (let s = 0; s < 4; s++) {
        statBoost[s] = mix(statBoost[s], hoveredStat === s ? 1 : 0, boostEase);
      }

      const breath = still ? 0 : 0.022 * sin(time * 0.58) + 0.016 * breeze(time * 0.2, 0);
      const gust = still ? 0 : breeze(time * 0.18, 1);
      const swellShift = still ? 0 : 0.85 * breeze(time * 0.15, 2);

      // Soft travelling light focus
      const lightAng = time * 0.32 - 0.55;
      let focusX = CX + 64 * cos(lightAng) + (still ? 0 : 22 * breeze(time * 0.2, 3)) + px * 0.6;
      let focusY = CY + 46 * sin(lightAng) + (still ? 0 : 16 * breeze(time * 0.2, 4)) + py * 0.6;
      if (hoveredStat >= 0) {
        const fc = STREAMS[hoveredStat].focus;
        focusX = mix(focusX, fc[0], 0.55 * statBoost[hoveredStat]);
        focusY = mix(focusY, fc[1], 0.55 * statBoost[hoveredStat]);
      }

      const spreadX = 124;
      const spreadY = 104;
      const intensity = smooth((width - 120) / 220) * (0.94 + 0.06 * gust);

      const ellTilt = -0.42 + 0.08 * sin(time * 0.2) + px * 0.004;
      const ellCos = cos(ellTilt);
      const ellSin = sin(ellTilt);
      const ellRy = 58 + 6.5 * sin(time * 0.25) + py * 0.25;

      const scaleX = width / FULL_W;
      const scaleY = height / FULL_H;
      const scale = min(scaleX, scaleY);
      const offX = (width - FULL_W * scale) * 0.5 + PAD_X * scale;
      const offY = (height - FULL_H * scale) * 0.5 + PAD_Y * scale;
      const sizeScale = max(0.68, scale);

      ctx.clearRect(0, 0, width, height);
      bloom.clear();

      const { kind, meta, p0, p1, p2, p3, size, depth, groups } = field;

      for (let g = 0; g < 6; g++) {
        ctx.fillStyle = PALETTE[g];
        const groupBaseAlpha = [0.58, 0.54, 0.60, 0.62, 0.66, 0.84][g];
        const list = groups[g];

        for (let n = 0; n < list.length; n++) {
          const i = list[n];
          const k = kind[i];
          const ph = p2[i];
          const f = p3[i];
          const ripple = time * (0.32 + f * 0.22) + ph;

          let vx = 0;
          let vy = 0;
          let alpha = groupBaseAlpha;
          let extraShine = 0;

          if (k === 0) {
            // Pinpoint luminous fovea fading smoothly outward
            const ang = p0[i] + time * (0.16 + 0.1 * f);
            const pulse = 1 + 0.06 * sin(time * 1.25 + ph * 0.4);
            const rad = p1[i] * pulse;
            vx = CX + cos(ang) * rad;
            vy = CY + sin(ang) * rad;
            const coreFalloff = exp(-(rad * rad) / (7.8 * 7.8));
            alpha *= (0.32 + 0.72 * coreFalloff) * (0.82 + 0.18 * sin(ripple));
            extraShine = 0.36 * coreFalloff;
          } else if (k === 1) {
            // 10 concentric rings — smooth radial decay + directional crescent gradient
            const rIdx = meta[i];
            const ring = RINGS[rIdx];
            const ang = p0[i] + time * ring.speed * (0.92 + 0.16 * f);

            // Directional crescent shading around circumference (like original cr1..cr10 gradients)
            const crescent =
              0.44 + 0.56 * (0.5 + 0.5 * cos(ang - ringLightTwist[rIdx] - time * 0.14));

            // Gentle arc density modulation
            const clumping =
              1 -
              ring.amp *
                (0.5 - 0.5 * cos(ring.lobes * ang + ringPhaseOffset[rIdx] + sin(ang * 2 + rIdx))) *
                (0.75 + 0.25 * sin(time * 0.26 + rIdx));

            const radialWave =
              1.1 * sin(3 * ang - time * 0.48 + rIdx * 0.8) +
              0.8 * cos(5 * ang + time * 0.34 + swellShift);
            const rad = ring.r * (1 + breath) + p1[i] + radialWave * (0.32 + 0.07 * rIdx);
            vx = CX + cos(ang) * rad;
            vy = CY + sin(ang) * rad;

            // Gaussian cross-sectional softness so edges of each ring feather into the mist
            const crossFade = exp(-(p1[i] * p1[i]) / (2.4 * ring.spread * ring.spread));
            alpha *= ring.alpha * crescent * clumping * (0.55 + 0.45 * crossFade) * (0.76 + 0.24 * sin(ripple * 0.75));
          } else if (k === 2) {
            // Continuous radial gradient bridge mist (fills valleys between rings!)
            const baseR = p1[i];
            const omega = (0.075 / (1 + baseR * 0.028)) * (i % 2 ? 1 : -1);
            const ang = p0[i] + time * omega;
            const rad = baseR * (1 + breath * 0.8) + 2.6 * sin(time * 0.28 + ph);
            vx = CX + cos(ang) * rad + 1.8 * cos(ripple * 0.55);
            vy = CY + sin(ang) * rad + 1.8 * sin(ripple * 0.55);
            // Smooth monotonic radial falloff from r=5 -> r=172
            const radialCurve = exp(-pow(rad / 82, 1.48)) * smooth((176 - rad) / 36);
            const dirShade = 0.55 + 0.45 * cos(ang - time * 0.12 - rad * 0.012);
            alpha *= 0.44 * radialCurve * dirShade * (0.68 + 0.32 * sin(ripple));
          } else if (k === 3) {
            // Precessing tilted elliptical orbit
            const ang = p0[i] + time * 0.17;
            const ca = cos(ang);
            const sa = sin(ang);
            const rx = 122 + p1[i];
            const ry = ellRy + p1[i] * 0.62;
            const u = rx * ca;
            const v = ry * sa + 4 * sin(2 * ang - time * 0.38);
            vx = CX + ellCos * u - ellSin * v;
            vy = CY + ellSin * u + ellCos * v;
            alpha *= 0.36 * (0.68 + 0.32 * sa) * (0.74 + 0.26 * sin(ripple));
          } else {
            // 4 incoming streams curving tangentially & fanning into the orbital ring band
            const m = meta[i];
            const cIdx = m >> 1;
            const counterWisp = m & 1;
            const st = STREAMS[cIdx];
            const boost = statBoost[cIdx];

            const speed = 0.072 + 0.036 * f + 0.052 * boost;
            const u = (p0[i] + time * speed) % 1;

            // Counter-wisp branches off only in the inner merge zone (u > 0.35),
            // creating a soft Y-delta fan that blends both ways along the ring!
            const branchDir = counterWisp ? -st.swirlDir * 0.58 : st.swirlDir;
            const targetRShift = (f - 0.5) * 22; // spreads smoothly across r ∈ [66..89] (rings 5 & 6)

            const pt = evalStreamPoint(st, u, branchDir, targetRShift);
            const ptNext = evalStreamPoint(st, min(1, u + 0.02), branchDir, targetRShift);
            const tdx = ptNext[0] - pt[0];
            const tdy = ptNext[1] - pt[1];
            const tLen = Math.hypot(tdx, tdy) || 1;
            const nx = -tdy / tLen;
            const ny = tdx / tLen;

            // Lateral width stays slender in mid-flight, then fans open softly as it merges into the ring
            const mergeFan = 0.55 + 1.45 * pow(u, 2.1);
            const undulate = sin(u * 7.0 - time * 1.45 + ph * 0.4) * (0.8 + 1.2 * sin(PI * u));
            const offset = p1[i] * mergeFan + undulate;

            vx = pt[0] + nx * offset;
            vy = pt[1] + ny * offset;

            // Silky envelope: emerges softly near the icon, peaks along the mid bridge,
            // and dissolves gradually over the 60° tangential wrap into the ring!
            const fadeIn = smooth(u / 0.20);
            const fadeIntoRing = pow(cos(0.5 * PI * clamp((u - 0.36) / 0.64)), 1.35);
            const wispMask = counterWisp ? smooth((u - 0.32) / 0.24) * 0.68 : 1;

            alpha *=
              (0.54 + 0.34 * boost) *
              fadeIn *
              fadeIntoRing *
              wispMask *
              (0.75 + 0.25 * sin(ripple));
            extraShine = (0.1 + 0.32 * boost) * fadeIn * fadeIntoRing;
          }

          // Multi-depth 3D lens parallax on pointer move
          const dp = depth[i];
          vx += px * dp;
          vy += py * dp;

          const edge =
            smooth((vx + PAD_X) / 34) *
            smooth((BASE_W + PAD_X - vx) / 34) *
            smooth((vy + PAD_Y) / 28) *
            smooth((BASE_H + PAD_Y - vy) / 28);
          alpha *= edge;
          if (alpha < 0.015) continue;

          // Travelling specular light swell
          const dxL = (vx - focusX) / spreadX;
          const dyL = (vy - focusY) / spreadY;
          const dist2 = dxL * dxL + dyL * dyL;
          const wave = 0.58 + 0.29 * cos(time * 0.56 - vx * 0.028 + vy * 0.02) + 0.13 * sin(time * 0.38 + vy * 0.048);
          const lit = (intensity * wave) / (1 + dist2 * dist2);
          const shine = lit * (0.55 + 0.45 * cos(ripple)) + extraShine;

          bloom.add(vx, vy, alpha * (0.18 + shine * 0.82));
          ctx.globalAlpha = min(1, alpha * (1 + shine * 0.78));
          const d = size[i] * sizeScale * (1 + shine * 0.34);
          const tx = offX + vx * scale;
          const ty = offY + vy * scale;
          ctx.fillRect(tx - d * 0.5, ty - d * 0.5, d, d);
        }
      }

      if (intensity > 0.01) {
        ctx.globalCompositeOperation = "destination-over";
        ctx.globalAlpha = min(1, intensity);
        ctx.drawImage(
          bloom.render(),
          offX - PAD_X * scale,
          offY - PAD_Y * scale,
          FULL_W * scale,
          FULL_H * scale
        );
        ctx.globalCompositeOperation = "source-over";
      }

      if (!still && isActiveNow()) {
        frame = requestAnimationFrame(paint);
      }
    }

    document.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType !== "mouse" || reduced.matches || !isActiveNow()) return;
        const rect = orbitWrap.getBoundingClientRect();
        if (rect.width < 10 || rect.height < 10) return;
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        if (Math.abs(x) > 0.72 || Math.abs(y) > 0.72) {
          mx = 0;
          my = 0;
        } else {
          mx = x * 14;
          my = y * 10;
        }
      },
      { passive: true }
    );

    document.documentElement.addEventListener("pointerleave", () => {
      mx = 0;
      my = 0;
    });

    document.addEventListener("visibilitychange", wake);
    if (typeof reduced.addEventListener === "function") {
      reduced.addEventListener("change", wake);
    }

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => {
        measure();
        if (reduced.matches && isActiveNow()) paint(performance.now());
        else wake();
      });
      ro.observe(canvas);
    } else {
      window.addEventListener("resize", () => {
        measure();
        wake();
      });
    }

    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
          });
          if (inView && reduced.matches) {
            measure();
            paint(performance.now());
          } else {
            wake();
          }
        },
        { threshold: 0.04 }
      );
      io.observe(section);
    } else {
      inView = true;
    }

    if (slide0 && typeof MutationObserver !== "undefined") {
      slideActive = slide0.classList.contains("slide--active");
      const mo = new MutationObserver(() => {
        const nowActive = slide0.classList.contains("slide--active");
        if (nowActive !== slideActive) {
          slideActive = nowActive;
          wake();
        }
      });
      mo.observe(slide0, { attributes: true, attributeFilter: ["class"] });
    }

    measure();
    paint(performance.now());
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", setupGlanceParticles);
  } else {
    setupGlanceParticles();
  }
})();
