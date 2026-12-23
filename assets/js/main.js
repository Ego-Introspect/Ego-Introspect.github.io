/* Ego-Introspect — homepage scrollytelling
 *
 * Behavior:
 *   - Hero is pinned for ~2 viewports of scroll.
 *   - During pin, a scrubbed timeline runs 3 stages:
 *       Stage 1 (0.00 – 0.22): foreground cards fade in
 *       Stage 2 (0.22 – 0.65): mid + background cards float in from top/right/far
 *       Stage 3 (0.65 – 0.95): annotation text on every card fades in
 *   - After pin releases, every [data-snap] section snaps to the viewport.
 */
(function () {
  setupFeature2Wave();
  setupFeature3Scenarios();
  setupBenchmarkLeaderboard();

  if (typeof window.gsap === "undefined" || typeof window.ScrollTrigger === "undefined") {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  const hero = document.querySelector("[data-hero]");
  if (!hero) return;

  // 1. Render cards from manifest, then build the scrubbed timeline.
  if (window.HERO_CARDS && Array.isArray(window.HERO_CARDS.cards)) {
    renderCards(hero, window.HERO_CARDS.cards);
  }
  buildHeroTimeline(hero);
  setupHeroVideoLifecycle(hero);

  // 2. Section 02 — pinned horizontal feature carousel.
  buildFeaturesCarousel();

  // 3. Snap between sections after the hero.
  setupSectionSnap();

  // 4. Slide 1 (Feature 01) — dynamically align flow-arrow curves so each
  //    dashed line ends at the actual vertical center of its corresponding
  //    obs-item / meaning-card. Runs on load + resize + after media settles.
  setupFeature1Arrows();

  // Recompute positions after fonts/images settle.
  window.addEventListener("load", () => ScrollTrigger.refresh());

  // ─────────────────────────────────────────────────────────────────────────

  function renderCards(hero, cards) {
    const layer = hero.querySelector("[data-cards-layer]");
    if (!layer) return;

    cards.forEach((c) => {
      const el = document.createElement("div");
      el.className = `card card--${c.layer || "mid"}`;
      el.dataset.layer = c.layer || "mid";
      el.dataset.entry = c.entry || "fade";
      if (c.initialVisible) el.dataset.initial = "visible";

      el.style.left = `${c.position.x}%`;
      el.style.top = `${c.position.y}%`;
      el.style.width = `${c.size.w}vw`;
      el.style.height = `${c.size.h}vw`;

      // Adaptive media gap: 3% of the card's own width. A 22vw card gets
      // ~0.66vw (~10px on a 1440-wide screen), a 10vw card gets ~0.3vw (~4px).
      // Tune by editing the multiplier (0.03) below.
      el.style.setProperty("--media-gap", `${c.size.w * 0.03}vw`);

      // Media: image takes priority for poster; <video> when a video src is set;
      // otherwise no media element — the card itself renders as a glass placeholder.
      // Real media is wrapped in .card__media-wrap so we can paint a frosted
      // halo (::after) along its inner edges.
      let mediaHtml = "";
      if (c.video) {
        const poster = c.image ? ` poster="${c.image}"` : "";
        mediaHtml = `<div class="card__media-wrap"><video class="card__media" autoplay muted loop playsinline preload="metadata"${poster}><source src="${c.video}" type="video/mp4" /></video></div>`;
      } else if (c.image) {
        mediaHtml = `<div class="card__media-wrap"><img class="card__media" src="${c.image}" alt="" loading="lazy" decoding="async" /></div>`;
      } else {
        el.classList.add("card--placeholder");
      }

      const tagHtml = c.scene
        ? `<div class="card__tag">${renderIcon(c)}<span>${escapeHtml(c.scene)}</span></div>`
        : "";
      const annoHtml = c.annotation
        ? `<div class="card__annotation">${escapeHtml(c.annotation)}</div>`
        : "";

      el.innerHTML = `${mediaHtml}${tagHtml}${annoHtml}`;
      layer.appendChild(el);
    });
  }

  function buildHeroTimeline(hero) {
    const fgEntering = hero.querySelectorAll(
      '.card--foreground:not([data-initial="visible"])'
    );
    const floatIn = hero.querySelectorAll(
      '.card--mid:not([data-initial="visible"]), .card--background:not([data-initial="visible"])'
    );
    const enteringCards = hero.querySelectorAll(
      '.card:not([data-initial="visible"])'
    );
    const annotations = hero.querySelectorAll(".card__annotation");

    // ── Initial state for entering cards (before scroll progress > 0) ──
    enteringCards.forEach((el) => {
      const entry = el.dataset.entry || "fade";
      const init = { autoAlpha: 0 };
      if (entry === "top") init.yPercent = -160;
      else if (entry === "right") init.xPercent = 160;
      else if (entry === "left") init.xPercent = -160;
      else if (entry === "far") init.scale = 0.35;
      gsap.set(el, init);
    });

    // All annotations start hidden — they reveal in Stage 3.
    gsap.set(annotations, { autoAlpha: 0, y: 8 });

    const tl = gsap.timeline({
      scrollTrigger: {
        id: "hero-pin",
        trigger: hero,
        start: "top top",
        end: "+=140%", // pin distance — full scroll budget for reveal + buffer
        pin: true,
        scrub: 0.25,
        anticipatePin: 1,
      },
    });

    // Timeline layout (relative time units):
    //   Stage 1 (fg fade in):       0.00 – 0.23      (snappy)
    //   Stage 2 (mid/bg float in):  0.13 – 0.38      (tight stagger)
    //   Stage 3 (annotations in):   0.34 – 0.57      (tight stagger)
    //   Buffer  (no visible change): 0.57 – 1.17     (hold final state)
    // The buffer occupies roughly half the pin distance so the user can keep
    // scrolling for a while after everything appears — without it, a fast
    // wheel flick would whip past the annotations before they're readable.

    // ── Stage 1: foreground cards fade in ───────────────────────────────
    if (fgEntering.length) {
      tl.to(
        fgEntering,
        {
          autoAlpha: 1,
          duration: 0.10,
          stagger: 0.025,
          ease: "none",
        },
        0
      );
    }

    // ── Stage 2: mid + bg cards float in from various directions ────────
    floatIn.forEach((el, i) => {
      const entry = el.dataset.entry || "fade";
      const target = { autoAlpha: 1, duration: 0.13, ease: "none" };
      if (entry === "top") target.yPercent = 0;
      else if (entry === "right") target.xPercent = 0;
      else if (entry === "left") target.xPercent = 0;
      else if (entry === "far") target.scale = 1;
      tl.to(el, target, 0.13 + i * 0.012);
    });

    // ── Stage 3: annotations appear on every card ──────────────────────
    if (annotations.length) {
      tl.to(
        annotations,
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.10,
          stagger: 0.006,
          ease: "none",
        },
        0.34
      );
    }

    // ── Buffer: extend the timeline past Stage 3 so the pin holds the
    // final state. The tween targets a dummy object so nothing visible
    // changes — it just claims scroll real-estate. Tune `duration` to make
    // the hold longer (more reading time) or shorter (faster unpin).
    const heroHold = { _: 0 };
    tl.to(heroHold, { _: 1, duration: 0.6, ease: "none" });
  }

  /**
   * Pause all 6 hero foreground videos whenever #hero is scrolled off-screen,
   * resuming them only while #hero intersects the viewport.
   */
  function setupHeroVideoLifecycle(hero) {
    const videos = Array.from(hero.querySelectorAll("video"));
    if (!videos.length || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          videos.forEach((v) => {
            if (entry.isIntersecting) {
              const p = v.play();
              if (p && typeof p.catch === "function") p.catch(() => {});
            } else {
              v.pause();
            }
          });
        });
      },
      { threshold: 0.02 }
    );
    io.observe(hero);
  }

  /**
   * Section 02 — feature carousel.
   *
   * Controls:
   *   - Prev / next buttons advance one slide at a time (wrap around).
   *   - Dot indicators jump to a specific slide.
   *   - Auto-cycle: while the section is in view, advance every
   *     AUTO_INTERVAL ms. Pauses on any user interaction for
   *     AUTO_PAUSE_AFTER_USER ms before resuming.
   *
   * The horizontal slide is a plain CSS transition on .features__track
   * (driven by setting track.style.transform). No ScrollTrigger / pin —
   * the section behaves as a regular 100vh snap target vertically.
   */
  function buildFeaturesCarousel() {
    const section = document.querySelector("[data-features]");
    if (!section) return;
    const track = section.querySelector("[data-features-track]");
    const slides = track ? Array.from(track.children) : [];
    const prevBtn = section.querySelector("[data-features-prev]");
    const nextBtn = section.querySelector("[data-features-next]");
    const dots = Array.from(section.querySelectorAll("[data-dot]"));
    if (!track || slides.length < 2) return;

    // Tune timings here.
    const AUTO_INTERVAL = 60000;        // ms between auto advances
    const AUTO_PAUSE_AFTER_USER = 60000; // ms paused after a click

    let activeIndex = 0;
    let autoTimer = null;
    let resumeTimer = null;
    let inView = false;
    const slideVideos = slides.map((s) => Array.from(s.querySelectorAll("video")));

    function syncSlideVideos() {
      slideVideos.forEach((vids, idx) => {
        const shouldPlay = inView && idx === activeIndex;
        vids.forEach((v) => {
          if (shouldPlay) {
            v.playbackRate = 2;
            const p = v.play();
            if (p && typeof p.catch === "function") p.catch(() => {});
          } else {
            v.pause();
          }
        });
      });
    }

    function applyState() {
      // Step measured from the DOM each time so it survives resize.
      const step = slides[1].offsetLeft - slides[0].offsetLeft;
      track.style.transform = `translate3d(${-activeIndex * step}px, 0, 0)`;
      slides.forEach((s, i) =>
        s.classList.toggle("slide--active", i === activeIndex)
      );
      dots.forEach((d, i) =>
        d.classList.toggle("dot--active", i === activeIndex)
      );
      syncSlideVideos();
    }

    function goTo(i) {
      const n = slides.length;
      activeIndex = ((i % n) + n) % n;
      applyState();
    }
    function next() { goTo(activeIndex + 1); }
    function prev() { goTo(activeIndex - 1); }

    function startAuto() {
      stopAuto();
      if (!inView) return;
      autoTimer = setInterval(next, AUTO_INTERVAL);
    }
    function stopAuto() {
      if (autoTimer) {
        clearInterval(autoTimer);
        autoTimer = null;
      }
    }
    function pauseThenResume() {
      stopAuto();
      if (resumeTimer) clearTimeout(resumeTimer);
      resumeTimer = setTimeout(() => {
        resumeTimer = null;
        if (inView) startAuto();
      }, AUTO_PAUSE_AFTER_USER);
    }

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        prev();
        pauseThenResume();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        next();
        pauseThenResume();
      });
    }
    dots.forEach((d, i) =>
      d.addEventListener("click", () => {
        goTo(i);
        pauseThenResume();
      })
    );

    // Auto-cycle & video playback only while the section is in view.
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const nowInView =
            entry.isIntersecting && entry.intersectionRatio >= 0.2;
          if (nowInView === inView) return;
          inView = nowInView;
          syncSlideVideos();
          if (inView && !resumeTimer) startAuto();
          else if (!inView) stopAuto();
        });
      },
      { threshold: [0, 0.2, 0.5] }
    );
    observer.observe(section);

    // One-shot entrance for the orbit visual on slide 0. Fires a bit earlier
    // (25% visible) than the auto-cycle observer so the stat nodes finish
    // staggering in by the time the user has fully scrolled into view.
    const orbitEl = section.querySelector(".glance__orbit");
    if (orbitEl) {
      const orbitObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {
              orbitEl.classList.add("is-visible");
              orbitObserver.disconnect();
            }
          });
        },
        { threshold: 0.25 }
      );
      orbitObserver.observe(section);
    }

    // Initial render + keep correct on resize (step depends on viewport width).
    requestAnimationFrame(applyState);
    window.addEventListener("resize", applyState);
  }

  /**
   * Pairwise snap between adjacent [data-snap] sections.
   *
   * One ScrollTrigger per pair (a, b) with start = a.top@top and
   * end = b.top@top. GSAP computes those positions correctly even when
   * a or b is pinned (it uses the trigger's true document position, not
   * the live getBoundingClientRect that would read 0 during a pin).
   *
   * `snapTo` only snaps when scroll progress is within ~4% of either
   * endpoint — so the snap fires when entering/leaving the pair but does
   * NOT yank the user mid-pin (mid-carousel, mid-hero-animation, etc.).
   */
  /**
   * Slide 1 (Feature 01) — dynamic flow-arrow alignment.
   *
   * One overlay SVG sits absolutely positioned over .feature1__columns. Its
   * viewBox is reset on every update to the wrap's pixel dimensions, so all
   * path coordinates are in pixels and match real on-screen positions.
   *
   * For each of the 7 curves we anchor:
   *   • LEFT  (×4): obs-item's right-center → moment frame's left-center
   *   • RIGHT (×3): moment frame's right-center → meaning-card's left-center
   * A short horizontal offset is added at each endpoint so the curve doesn't
   * literally touch the element — it visually "emerges" from the edge.
   */
  function setupFeature2Wave() {
    const data = window.FEATURE2_P33;
    const root = document.querySelector("[data-p33-timeline]");
    if (!data || !root) return;

    // 1. Video filmstrip (8 synchronized frames across 10315s–11708s)
    const strip = root.querySelector("[data-p33-filmstrip]");
    if (strip && Array.isArray(data.frames)) {
      strip.innerHTML = data.frames
        .map(
          (f) =>
            `<div class="filmstrip__frame">` +
            `<img src="${escapeHtml(f.src)}" alt="${escapeHtml(f.alt || "")}" decoding="async" />` +
            `<span class="filmstrip__time">${escapeHtml(f.time)}</span>` +
            `</div>`
        )
        .join("");
    }

    // 2. Real audio amplitude envelope
    const audioSvg = root.querySelector("[data-p33-audio] g");
    if (audioSvg && Array.isArray(data.audio)) {
      const arr = data.audio;
      const W = 600;
      const step = W / arr.length;
      let bars = "";
      for (let i = 0; i < arr.length; i++) {
        const h = Math.max(2.2, arr[i] * 34);
        const y = 20 - h / 2;
        const x = i * step;
        bars += `<rect x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(step * 0.58).toFixed(2)}" height="${h.toFixed(2)}" rx="0.7"/>`;
      }
      audioSvg.innerHTML = bars;
    }

    // Helper to build SVG path from array mapped to [yTop..yBot]
    function buildPath(values, minV, maxV, W, yTop, yBot) {
      const n = values.length;
      if (!n) return "";
      const span = maxV - minV || 1;
      let d = "";
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * W;
        const t = Math.max(0, Math.min(1, (values[i] - minV) / span));
        const y = yBot - t * (yBot - yTop);
        d += (i === 0 ? "M" : "L") + x.toFixed(2) + "," + y.toFixed(2);
      }
      return d;
    }

    // 3. Gaze (Azimuth & Elevation in degrees)
    const gazeSvg = root.querySelector("[data-p33-gaze]");
    if (gazeSvg && data.gaze) {
      const pAz = buildPath(data.gaze.azimuthDeg, -32, 32, 600, 5, 45);
      const pEl = buildPath(data.gaze.elevationDeg, -32, 32, 600, 5, 45);
      gazeSvg.innerHTML =
        `<line x1="0" y1="25" x2="600" y2="25" stroke="rgba(180,190,240,0.08)" stroke-width="1" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pAz}" fill="none" stroke="#62e3ff" stroke-width="1.35" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pEl}" fill="none" stroke="#c39bff" stroke-width="1.35" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }

    // 4. Motion IMU (3-axis acceleration ax, ay, az in m/s^2)
    const imuSvg = root.querySelector("[data-p33-imu]");
    if (imuSvg && data.imu) {
      const pX = buildPath(data.imu.ax, -10.5, 10.5, 600, 4, 46);
      const pY = buildPath(data.imu.ay, -10.5, 10.5, 600, 4, 46);
      const pZ = buildPath(data.imu.az, -10.5, 10.5, 600, 4, 46);
      imuSvg.innerHTML =
        `<path d="${pX}" fill="none" stroke="#ff8aa3" stroke-width="1.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pY}" fill="none" stroke="#7be0a8" stroke-width="1.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pZ}" fill="none" stroke="#e8c76b" stroke-width="1.2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }

    // 5a. Physio top lane: Apple Watch HR + Physiological Strap HR on shared [70..105] bpm axis
    const hrSvg = root.querySelector("[data-p33-hr]");
    if (hrSvg && data.physio) {
      const pWatch = buildPath(data.physio.watchHrBpm, 70, 105, 600, 5, 39);
      const pStrap = buildPath(data.physio.strapHrBpm, 70, 105, 600, 5, 39);
      hrSvg.innerHTML =
        `<path d="${pStrap}" fill="none" stroke="#ffd47a" stroke-width="1.45" stroke-linejoin="round" stroke-opacity="0.92" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pWatch}" fill="none" stroke="#ff7ab8" stroke-width="1.55" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }

    // 5b. Physio bottom lane: EDA (with soft area fill) + Skin Temperature
    const edaTempSvg = root.querySelector("[data-p33-eda-temp]");
    if (edaTempSvg && data.physio) {
      const pEda = buildPath(data.physio.edaUs, 0.0, 0.068, 600, 6, 40);
      const pTemp = buildPath(data.physio.skinTempC, 27.8, 28.9, 600, 7, 39);
      const pEdaArea = pEda ? `${pEda}L600,44L0,44Z` : "";
      edaTempSvg.innerHTML =
        `<defs><linearGradient id="p33EdaFill" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0%" stop-color="#7ad7ff" stop-opacity="0.26"/>` +
        `<stop offset="100%" stop-color="#7ad7ff" stop-opacity="0.0"/>` +
        `</linearGradient></defs>` +
        (pEdaArea ? `<path d="${pEdaArea}" fill="url(#p33EdaFill)"/>` : "") +
        `<path d="${pEda}" fill="none" stroke="#7ad7ff" stroke-width="1.35" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
        `<path d="${pTemp}" fill="none" stroke="#ff9e5e" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    }

    // 6. Annotation segments + discrete moment pins + interactive draggable scrubber
    const annobar = root.querySelector("[data-p33-annobar]");
    const annotations = Array.isArray(data.annotations) ? data.annotations : [];
    const markers = Array.isArray(data.markers) ? data.markers : [];

    if (annobar) {
      const segsHtml = annotations
        .map((a, idx) => {
          const left = (a.startU * 100).toFixed(2);
          const width = ((a.endU - a.startU) * 100).toFixed(2);
          const cls = `annobar__seg annobar__seg--${escapeHtml(a.kind || "felt")}`;
          return (
            `<span class="${cls}" data-seg-idx="${idx}" style="left:${left}%;width:${width}%" title="${escapeHtml(a.detail || a.label)}">` +
            `<span>${escapeHtml(a.label)}</span>` +
            `</span>`
          );
        })
        .join("");

      const pinsHtml = markers
        .map((m, idx) => {
          const left = (m.u * 100).toFixed(2);
          return `<span class="annobar__pin" data-pin-idx="${idx}" style="left:${left}%" title="${escapeHtml((m.tag ? m.tag + " — " : "") + m.quote)}"></span>`;
        })
        .join("");

      annobar.innerHTML = segsHtml + pinsHtml;
    }

    const markerEl = root.querySelector("[data-p33-marker]");
    const calloutEl = root.querySelector("[data-p33-callout]");
    const calloutTagEl = root.querySelector("[data-p33-callout-tag]");
    const calloutQuoteEl = root.querySelector("[data-p33-callout-quote]");
    const frameEls = Array.from(root.querySelectorAll(".filmstrip__frame"));
    const segEls = Array.from(root.querySelectorAll(".annobar__seg"));
    const pinEls = Array.from(root.querySelectorAll(".annobar__pin"));
    const refViz = root.querySelector(".track__viz");
    const durationSec = Number(data.durationSec) || 1393;

    function formatRelTime(u) {
      const sec = Math.max(0, Math.round(u * durationSec));
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      return `${mm}:${ss}`;
    }

    function sampleAt(arr, u) {
      if (!Array.isArray(arr) || !arr.length) return null;
      const idx = Math.max(0, Math.min(arr.length - 1, Math.round(u * (arr.length - 1))));
      return arr[idx];
    }

    function resolveAnnotationAt(u) {
      // 1) Prioritize nearby discrete in-situ marker pin (within ±2.2% of timeline)
      let bestPinIdx = -1;
      let bestDist = 0.022;
      for (let i = 0; i < markers.length; i++) {
        const d = Math.abs(markers[i].u - u);
        if (d <= bestDist) {
          bestDist = d;
          bestPinIdx = i;
        }
      }
      if (bestPinIdx !== -1) {
        const m = markers[bestPinIdx];
        return {
          tag: m.tag || formatRelTime(u),
          quote: m.quote,
          pinIdx: bestPinIdx,
        };
      }

      // 2) Check interval annotation segment containing u
      for (let i = 0; i < annotations.length; i++) {
        const a = annotations[i];
        if (u >= a.startU && u <= a.endU) {
          return {
            tag: `${a.tag || "Annotated"} · ${formatRelTime(u)}`,
            quote: a.quote || a.label,
            pinIdx: -1,
          };
        }
      }

      // 3) Unmarked daily-routine gap: show live synchronized HR & Skin Temp at u
      const hr = data.physio ? sampleAt(data.physio.watchHrBpm, u) : null;
      const temp = data.physio ? sampleAt(data.physio.skinTempC, u) : null;
      const stats =
        hr !== null && temp !== null
          ? `Watch ${Math.round(hr)} bpm · ${temp.toFixed(1)} °C`
          : "Unmarked routine";
      return {
        tag: `Unmarked · ${formatRelTime(u)}`,
        quote: `Calm routine between events (${stats})`,
        pinIdx: -1,
      };
    }

    function clampCalloutWithinTrack(u) {
      if (!calloutEl || !refViz) return;
      const trackW = refViz.clientWidth;
      const calloutW = calloutEl.offsetWidth;
      if (!trackW || !calloutW) return;
      const anchorX = u * trackW;
      let shiftPx = -calloutW / 2;
      if (anchorX + shiftPx < 0) {
        shiftPx = -anchorX;
      } else if (anchorX + shiftPx + calloutW > trackW) {
        shiftPx = trackW - calloutW - anchorX;
      }
      calloutEl.style.setProperty("--callout-shift", `${shiftPx.toFixed(1)}px`);
    }

    let currentU = markers.length > 1 ? markers[1].u : 0.1837;

    function setScrubberU(rawU, allowSnap) {
      let u = Math.max(0, Math.min(1, rawU));

      // Gentle magnetic snap onto discrete pins when dragging close (±0.9%)
      if (allowSnap) {
        for (let i = 0; i < markers.length; i++) {
          if (Math.abs(markers[i].u - u) < 0.009) {
            u = markers[i].u;
            break;
          }
        }
      }

      currentU = u;
      root.style.setProperty("--marker-u", u.toFixed(4));
      if (markerEl) {
        markerEl.setAttribute("aria-valuenow", String(Math.round(u * 100)));
      }

      const info = resolveAnnotationAt(u);
      if (calloutTagEl) calloutTagEl.textContent = info.tag;
      if (calloutQuoteEl) calloutQuoteEl.textContent = info.quote;

      // Highlight corresponding video frame & active annotation segment/pin
      const activeFrameIdx = Math.min(frameEls.length - 1, Math.floor(u * frameEls.length));
      frameEls.forEach((el, idx) => el.classList.toggle("is-active", idx === activeFrameIdx));
      segEls.forEach((el, idx) => {
        const a = annotations[idx];
        el.classList.toggle("is-active", Boolean(a && u >= a.startU && u <= a.endU));
      });
      pinEls.forEach((el, idx) => el.classList.toggle("is-active", idx === info.pinIdx));

      clampCalloutWithinTrack(u);
    }

    function clientXToU(clientX) {
      if (!refViz) return currentU;
      const rect = refViz.getBoundingClientRect();
      if (!rect.width) return currentU;
      return (clientX - rect.left) / rect.width;
    }

    let isDragging = false;

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.stopPropagation();
      // Clicking directly on an event pin jumps cleanly without magnetic offset
      const pinTarget = e.target && e.target.closest ? e.target.closest("[data-pin-idx]") : null;
      isDragging = true;
      root.classList.add("is-scrubbing");
      if (pinTarget) {
        const idx = Number(pinTarget.getAttribute("data-pin-idx"));
        if (!Number.isNaN(idx) && markers[idx]) {
          setScrubberU(markers[idx].u, false);
        }
      } else if (!e.target.closest || !e.target.closest("[data-p33-marker]")) {
        setScrubberU(clientXToU(e.clientX), true);
      }
      if (markerEl && markerEl.focus) markerEl.focus({ preventScroll: true });
    }

    function onPointerMove(e) {
      if (!isDragging) return;
      e.preventDefault();
      setScrubberU(clientXToU(e.clientX), true);
    }

    function onPointerUp() {
      if (!isDragging) return;
      isDragging = false;
      root.classList.remove("is-scrubbing");
    }

    if (markerEl) {
      markerEl.addEventListener("pointerdown", onPointerDown);
      markerEl.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setScrubberU(currentU - 0.02, false);
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          setScrubberU(currentU + 0.02, false);
        }
      });
    }

    root.querySelectorAll(".track__viz").forEach((viz) => {
      viz.addEventListener("pointerdown", onPointerDown);
    });

    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("resize", () => clampCalloutWithinTrack(currentU));
    window.addEventListener("load", () => clampCalloutWithinTrack(currentU));

    setScrubberU(currentU, false);
  }

  /**
   * Slide 3 (Feature 03) — "Captured in User-Chosen Daily Scenarios"
   * Left: chronological participant chains (P01–P04).
   * Right: expandable semantic cluster showing how a chosen scene appears across participants.
   */
  function setupFeature3Scenarios() {
    const cfg = window.FEATURE3_SCENARIOS;
    const root = document.querySelector("[data-feature3]");
    if (!cfg || !root) return;

    const stageEl = root.querySelector("[data-f3-stage]");
    const pillsEl = root.querySelector("[data-f3-pills]");
    const matrixEl = root.querySelector("[data-f3-matrix]");
    const rightTitleEl = root.querySelector("[data-f3-right-title]");
    const badgeEl = root.querySelector("[data-f3-badge]");
    const closeBtn = root.querySelector("[data-f3-close]");
    const hullSvg = root.querySelector("[data-f3-hull]");
    const clusterCardsEl = root.querySelector("[data-f3-cluster-cards]");
    const captionEl = root.querySelector("[data-f3-caption]");

    const sceneMap = {};
    (cfg.scenes || []).forEach((s) => {
      sceneMap[s.id] = s;
    });

    // 1. Render filter pills ("All" + shared multi-participant scenes)
    if (pillsEl) {
      const allBtn = `<button class="f3-pill" type="button" data-f3-pill="All">All</button>`;
      const sceneBtns = (cfg.scenes || [])
        .filter((s) => s.inFilterBar !== false)
        .map(
          (s) =>
            `<button class="f3-pill" type="button" data-f3-pill="${escapeHtml(s.id)}" title="${escapeHtml(s.official || s.label)}" style="--pill-accent:${escapeHtml(s.accent)}">${escapeHtml(s.label)}</button>`
        )
        .join("");
      pillsEl.innerHTML = allBtn + sceneBtns;
    }

    // 2. Render participant chronological activity chains
    const arrowSvg =
      `<span class="f3-arrow" aria-hidden="true">` +
      `<svg viewBox="0 0 28 12" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">` +
      `<line x1="2" y1="6" x2="21" y2="6" stroke-dasharray="2.5 3" />` +
      `<polyline points="19 2.5 24 6 19 9.5" />` +
      `</svg>` +
      `</span>`;

    if (matrixEl && Array.isArray(cfg.participants)) {
      matrixEl.style.setProperty("--f3-rows", String(cfg.participants.length));
      matrixEl.innerHTML = cfg.participants
        .map((p) => {
          const cardsHtml = (p.segments || [])
            .map((seg, idx) => {
              const sInfo = sceneMap[seg.scene] || { accent: "#2ee6b8", glow: "rgba(46,230,184,0.22)", label: seg.scene };
              const fullTitle = `${p.id} · ${sInfo.official || sInfo.label} (${seg.sub || ""})`;
              const card =
                `<button class="f3-card" type="button" data-f3-card data-pid="${escapeHtml(p.id)}" data-scene="${escapeHtml(seg.scene)}" ` +
                `title="${escapeHtml(fullTitle)}" ` +
                `style="--card-accent:${escapeHtml(sInfo.accent)};--card-glow:${escapeHtml(sInfo.glow)}" ` +
                `aria-label="${escapeHtml(fullTitle)}">` +
                `<span class="f3-card__corner f3-card__corner--tl" aria-hidden="true"></span>` +
                `<span class="f3-card__corner f3-card__corner--tr" aria-hidden="true"></span>` +
                `<span class="f3-card__corner f3-card__corner--bl" aria-hidden="true"></span>` +
                `<span class="f3-card__corner f3-card__corner--br" aria-hidden="true"></span>` +
                `<span class="f3-card__inner">` +
                `<span class="f3-card__media"><img src="${escapeHtml(seg.image)}" alt="${escapeHtml(seg.sub || seg.scene)}" decoding="async" /></span>` +
                `<span class="f3-card__bar"><i class="f3-dot" style="--dot:${escapeHtml(sInfo.accent)}"></i><span>${escapeHtml(sInfo.label)}</span></span>` +
                `</span>` +
                `</button>`;
              return (idx > 0 ? arrowSvg : "") + card;
            })
            .join("");
          return `<div class="f3-row"><span class="f3-row__pid">${escapeHtml(p.id)}</span>${cardsHtml}</div>`;
        })
        .join("");
    }

    const pillEls = Array.from(root.querySelectorAll("[data-f3-pill]"));
    const cardEls = Array.from(root.querySelectorAll("[data-f3-card]"));

    function renderOrganicHull(count, accent) {
      if (!hullSvg) return;
      // Organic amoeba-like semantic cluster contours wrapping 3-card, 2-card, or 1-card layouts
      let outerPath, innerPath;
      if (count >= 3) {
        outerPath = "M 54 18 C 138 -4, 245 14, 266 78 C 282 126, 354 132, 348 206 C 342 276, 276 286, 258 328 C 236 376, 86 382, 42 344 C -2 306, 28 232, 34 182 C 40 132, -12 36, 54 18 Z";
        innerPath = "M 72 36 C 142 18, 226 34, 244 88 C 258 130, 326 142, 320 204 C 314 262, 258 272, 240 308 C 220 350, 98 356, 60 324 C 24 292, 52 228, 56 182 C 60 136, 16 52, 72 36 Z";
      } else if (count === 2) {
        outerPath = "M 58 42 C 156 16, 246 42, 268 112 C 288 174, 348 188, 338 264 C 328 338, 206 364, 126 338 C 52 314, 78 242, 54 184 C 30 126, -14 62, 58 42 Z";
        innerPath = "M 78 62 C 156 42, 228 64, 246 122 C 262 172, 318 192, 310 252 C 302 312, 202 334, 136 312 C 74 292, 96 232, 76 182 C 56 132, 18 78, 78 62 Z";
      } else {
        outerPath = "M 64 78 C 148 48, 262 56, 308 118 C 350 174, 334 256, 280 296 C 224 338, 102 336, 54 286 C 10 240, 8 100, 64 78 Z";
        innerPath = "M 82 98 C 152 72, 248 78, 286 132 C 322 180, 308 246, 262 280 C 214 314, 114 312, 74 270 C 36 230, 34 116, 82 98 Z";
      }

      hullSvg.innerHTML =
        `<path d="${outerPath}" fill="none" stroke="${escapeHtml(accent)}" stroke-opacity="0.32" stroke-width="1.2" vector-effect="non-scaling-stroke" />` +
        `<path d="${innerPath}" fill="${escapeHtml(accent)}" fill-opacity="0.04" stroke="${escapeHtml(accent)}" stroke-opacity="0.16" stroke-width="1" stroke-dasharray="4 5" vector-effect="non-scaling-stroke" />`;
    }

    let activeScene = cfg.defaultScene || null;

    function selectScene(sceneId) {
      // Clicking the already-active scene card/pill keeps or toggles; "All" / null collapses
      activeScene = sceneId && sceneId !== "All" ? sceneId : null;

      pillEls.forEach((btn) => {
        const id = btn.getAttribute("data-f3-pill");
        btn.classList.toggle("is-active", activeScene ? id === activeScene : id === "All");
      });

      if (!activeScene) {
        if (stageEl) stageEl.classList.add("is-collapsed");
        if (matrixEl) matrixEl.classList.remove("has-selection");
        cardEls.forEach((el) => el.classList.remove("is-matched", "is-peer-hover"));
        if (captionEl) {
          captionEl.innerHTML = "Recorded segments in sequence &middot; Click any scene card to expand its shared cluster";
        }
        return;
      }

      const sInfo = sceneMap[activeScene] || { label: activeScene, official: activeScene, accent: "#2ee6b8", glow: "rgba(46,230,184,0.22)" };
      root.style.setProperty("--scene-accent", sInfo.accent);
      root.style.setProperty("--scene-glow", sInfo.glow);

      if (stageEl) stageEl.classList.remove("is-collapsed");
      if (matrixEl) matrixEl.classList.add("has-selection");
      if (captionEl) {
        captionEl.innerHTML = "Recorded segments in sequence &middot; Gaps omitted";
      }

      cardEls.forEach((el) => {
        el.classList.toggle("is-matched", el.getAttribute("data-scene") === activeScene);
        el.classList.remove("is-peer-hover");
      });

      // Gather matching segments across participants
      const matches = [];
      (cfg.participants || []).forEach((p) => {
        (p.segments || []).forEach((seg) => {
          if (seg.scene === activeScene) {
            matches.push({ pid: p.id, sub: seg.sub || sInfo.label, image: seg.image });
          }
        });
      });

      if (rightTitleEl) {
        rightTitleEl.textContent =
          matches.length > 1 ? `${sInfo.label} across participants` : `${sInfo.label} (${matches[0] ? matches[0].pid : ""})`;
      }
      if (badgeEl) {
        badgeEl.textContent = sInfo.official || sInfo.label;
        badgeEl.title = sInfo.official || sInfo.label;
      }

      const slotPrefix = matches.length >= 3 ? "3" : matches.length === 2 ? "2" : "1";
      renderOrganicHull(matches.length, sInfo.accent);

      if (clusterCardsEl) {
        clusterCardsEl.innerHTML = matches
          .slice(0, 3)
          .map(
            (m, idx) =>
              `<div class="f3-ccard" data-ccard-pid="${escapeHtml(m.pid)}" data-slot="${slotPrefix}-${idx}" style="--delay:${idx * 55}ms">` +
              `<img src="${escapeHtml(m.image)}" alt="${escapeHtml(m.pid)} ${escapeHtml(m.sub)}" decoding="async" />` +
              `<span class="f3-ccard__pid">${escapeHtml(m.pid)}</span>` +
              `<span class="f3-ccard__sub"><i class="f3-dot" style="--dot:${escapeHtml(sInfo.accent)}"></i>${escapeHtml(m.sub)}</span>` +
              `</div>`
          )
          .join("");

        // Two-way hover highlight between cluster cards and left participant chain cards
        clusterCardsEl.querySelectorAll("[data-ccard-pid]").forEach((cc) => {
          const pid = cc.getAttribute("data-ccard-pid");
          cc.addEventListener("mouseenter", () => {
            cardEls.forEach((c) => {
              if (c.getAttribute("data-pid") === pid && c.getAttribute("data-scene") === activeScene) {
                c.classList.add("is-peer-hover");
              }
            });
          });
          cc.addEventListener("mouseleave", () => {
            cardEls.forEach((c) => c.classList.remove("is-peer-hover"));
          });
        });
      }
    }

    // Wire clicks on pills, routine cards, and close button
    pillEls.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-f3-pill");
        if (id && id === activeScene) {
          selectScene(null);
        } else {
          selectScene(id);
        }
      });
    });

    cardEls.forEach((card) => {
      card.addEventListener("click", () => {
        const sc = card.getAttribute("data-scene");
        selectScene(sc);
      });
      card.addEventListener("mouseenter", () => {
        if (!activeScene || card.getAttribute("data-scene") !== activeScene || !clusterCardsEl) return;
        const pid = card.getAttribute("data-pid");
        clusterCardsEl.querySelectorAll("[data-ccard-pid]").forEach((cc) => {
          cc.classList.toggle("is-peer-hover", cc.getAttribute("data-ccard-pid") === pid);
        });
      });
      card.addEventListener("mouseleave", () => {
        if (!clusterCardsEl) return;
        clusterCardsEl.querySelectorAll("[data-ccard-pid]").forEach((cc) => cc.classList.remove("is-peer-hover"));
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", () => selectScene(null));
    }

    selectScene(activeScene);
  }

  /**
   * Benchmark Leaderboard —
   *   1. Clicking any of the 3 domain boards selects that domain and renders
   *      its benchmark task types & sample QA cards below (default: affective).
   *   2. Cross-column hover highlight for comparing the same model's ranking
   *      across Affective / Interactive / Memory domains.
   *   3. One-shot GPU-composited scaleX bar entrance when scrolled into view.
   */
  function setupBenchmarkLeaderboard() {
    const section = document.querySelector("[data-benchmark]");
    if (!section) return;

    const grid = section.querySelector(".lb-grid");
    const rows = Array.from(section.querySelectorAll("[data-lb-model]"));
    const cards = Array.from(section.querySelectorAll("[data-lb-domain]"));
    const showcase = section.querySelector("[data-lb-showcase]");
    const showcaseTitle = section.querySelector("[data-lb-showcase-title]");
    const showcaseSummary = section.querySelector("[data-lb-showcase-summary]");
    const taxonomyEl = section.querySelector("[data-lb-taxonomy]");
    const detailEl = section.querySelector("[data-lb-detail]");
    const manifest = window.BENCHMARK_TASKS;

    if (grid && rows.length) {
      rows.forEach((row) => {
        const model = row.getAttribute("data-lb-model");
        row.addEventListener("mouseenter", () => {
          grid.classList.add("has-hover");
          rows.forEach((r) =>
            r.classList.toggle("is-hovered", r.getAttribute("data-lb-model") === model)
          );
        });
        row.addEventListener("mouseleave", () => {
          grid.classList.remove("has-hover");
          rows.forEach((r) => r.classList.remove("is-hovered"));
        });
      });
    }

    if (manifest && manifest.domains && cards.length && showcase && taxonomyEl && detailEl) {
      let activeDomain = manifest.defaultDomain || "affective";
      let activeTaskId = null;

      function renderDetail(task, animate) {
        if (!task) return;
        activeTaskId = task.id;

        Array.from(taxonomyEl.querySelectorAll("[data-task-id]")).forEach((btn) => {
          const isMatch = btn.getAttribute("data-task-id") === task.id;
          btn.classList.toggle("is-active", isMatch);
          btn.setAttribute("aria-selected", isMatch ? "true" : "false");
        });

        const modsHtml = (task.modalities || [])
          .map((m) => `<span class="lb-mod-pill">${escapeHtml(m)}</span>`)
          .join("");

        const bboxHtml = task.bbox
          ? `<span class="lb-task__bbox" style="left:${escapeHtml(task.bbox.x)};top:${escapeHtml(task.bbox.y)};width:${escapeHtml(task.bbox.w)};height:${escapeHtml(task.bbox.h)}"></span>`
          : "";

        const optsListCls =
          (task.options || []).length <= 2
            ? "lb-task__opts lb-task__opts--binary"
            : "lb-task__opts";

        const optsHtml = (task.options || [])
          .map((opt) => {
            const cls = opt.correct
              ? "lb-task__opt lb-task__opt--correct"
              : "lb-task__opt";
            const check = opt.correct
              ? `<span class="lb-task__opt-check" aria-label="Ground truth">✓</span>`
              : "";
            const keySuffix = opt.key.length <= 2 && /^[A-Z0-9]$/.test(opt.key) ? "." : "";
            return (
              `<li class="${cls}" title="${escapeHtml(opt.key + keySuffix + " " + opt.text)}">` +
              `<span class="lb-task__opt-key">${escapeHtml(opt.key + keySuffix)}</span>` +
              `<span class="lb-task__opt-text">${escapeHtml(opt.text)}</span>` +
              check +
              `</li>`
            );
          })
          .join("");

        detailEl.innerHTML =
          `<div class="lb-detail__head">` +
          `<div class="lb-detail__title-row">` +
          `<span class="lb-detail__code">${escapeHtml(task.code)}</span>` +
          `<h4 class="lb-detail__name">${escapeHtml(task.fullName)}</h4>` +
          `</div>` +
          `<div class="lb-detail__mods">${modsHtml}</div>` +
          `</div>` +
          `<p class="lb-detail__desc">${escapeHtml(task.desc)}</p>` +
          `<div class="lb-detail__body">` +
          `<div class="lb-task__thumb-wrap">` +
          `<img class="lb-task__thumb" src="${escapeHtml(task.thumb)}" alt="${escapeHtml(task.scene || "")}" loading="lazy" decoding="async" />` +
          bboxHtml +
          `<span class="lb-task__scene">${escapeHtml(task.scene || "")}</span>` +
          `</div>` +
          `<div class="lb-task__qa">` +
          `<p class="lb-task__q"><span class="lb-task__q-tag">Q</span>${escapeHtml(task.question)}</p>` +
          `<ul class="${optsListCls}">${optsHtml}</ul>` +
          `</div>` +
          `</div>`;

        if (animate) {
          detailEl.classList.remove("is-switching");
          void detailEl.offsetWidth;
          detailEl.classList.add("is-switching");
        }
      }

      function selectDomain(domainId, animate) {
        const dom = manifest.domains[domainId];
        if (!dom) return;
        activeDomain = domainId;

        cards.forEach((card) => {
          const isMatch = card.getAttribute("data-lb-domain") === domainId;
          card.classList.toggle("is-selected", isMatch);
          card.setAttribute("aria-pressed", isMatch ? "true" : "false");
        });

        showcase.style.setProperty("--dom-accent", dom.accent);
        showcase.style.setProperty("--active-col", String(dom.colIndex || 0));

        const tasks = dom.tasks || [];
        if (showcaseTitle) {
          showcaseTitle.textContent = `${dom.title} — ${dom.badgeText || tasks.length + " Question Types"}`;
        }
        if (showcaseSummary) {
          showcaseSummary.textContent = dom.summary || "";
        }

        // Group question types under their parent Task (e.g. Task 1.1 / Task 1.2)
        const groups = [];
        const groupMap = new Map();
        tasks.forEach((t) => {
          const gName = t.group || dom.title;
          if (!groupMap.has(gName)) {
            const bucket = { label: gName, items: [] };
            groupMap.set(gName, bucket);
            groups.push(bucket);
          }
          groupMap.get(gName).items.push(t);
        });

        taxonomyEl.innerHTML = groups
          .map((g) => {
            const btns = g.items
              .map(
                (t) =>
                  `<button type="button" class="lb-ttab" role="tab" data-task-id="${escapeHtml(t.id)}" aria-selected="false">` +
                  `<span class="lb-ttab__row">` +
                  `<span class="lb-ttab__code">${escapeHtml(t.code)}</span>` +
                  `<span class="lb-ttab__count">${escapeHtml(t.count)}</span>` +
                  `</span>` +
                  `<span class="lb-ttab__format">${escapeHtml(t.format)}</span>` +
                  `</button>`
              )
              .join("");
            return (
              `<div class="lb-tgroup">` +
              `<div class="lb-tgroup__label">${escapeHtml(g.label)}</div>` +
              `<div class="lb-tgroup__items">${btns}</div>` +
              `</div>`
            );
          })
          .join("");

        Array.from(taxonomyEl.querySelectorAll("[data-task-id]")).forEach((btn) => {
          btn.addEventListener("click", () => {
            const tid = btn.getAttribute("data-task-id");
            if (tid && tid !== activeTaskId) {
              const found = tasks.find((x) => x.id === tid);
              if (found) renderDetail(found, true);
            }
          });
        });

        if (tasks.length) {
          renderDetail(tasks[0], animate);
        }
      }

      cards.forEach((card) => {
        const domainId = card.getAttribute("data-lb-domain");
        card.addEventListener("click", () => {
          if (domainId && domainId !== activeDomain) {
            selectDomain(domainId, true);
          }
        });
        card.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (domainId && domainId !== activeDomain) {
              selectDomain(domainId, true);
            }
          }
        });
      });

      selectDomain(activeDomain, false);
    }

    if (typeof IntersectionObserver !== "undefined") {
      section.classList.add("is-armed");
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              section.classList.add("is-visible");
              io.disconnect();
            }
          });
        },
        { threshold: 0.18 }
      );
      io.observe(section);
    }
  }

  function setupFeature1Arrows() {
    const wrap = document.querySelector(".feature1__columns");
    if (!wrap) return;

    function update() {
      const svg = wrap.querySelector(".feature1__flow-svg");
      if (!svg) return;
      const wrapRect = wrap.getBoundingClientRect();
      if (wrapRect.width === 0 || wrapRect.height === 0) return;

      svg.setAttribute("viewBox", `0 0 ${wrapRect.width} ${wrapRect.height}`);

      const moment = wrap.querySelector(".moment-frame");
      if (!moment) return;
      const mRect = moment.getBoundingClientRect();
      const momentLeftX  = mRect.left  - wrapRect.left;
      const momentRightX = mRect.right - wrapRect.left;
      const momentCenterY = mRect.top + mRect.height / 2 - wrapRect.top;

      const GAP = 8; // small visual gap between element edge and curve endpoint

      // LEFT: 4 obs items → moment left-center
      const leftPaths = wrap.querySelectorAll(".flow-arrows--left path");
      const items = wrap.querySelectorAll(".obs-item");
      items.forEach((item, i) => {
        if (i >= leftPaths.length) return;
        const r = item.getBoundingClientRect();
        const startX = (r.right - wrapRect.left) + GAP;
        const startY = r.top + r.height / 2 - wrapRect.top;
        const endX   = momentLeftX - GAP;
        const endY   = momentCenterY;

        // Cubic Bezier — keep both endpoints' tangents horizontal so the
        // curve leaves the item to the right and arrives at the moment
        // frame from the left, sweeping gracefully in between.
        const span = endX - startX;
        const cp1X = startX + span * 0.45;
        const cp1Y = startY;
        const cp2X = startX + span * 0.55;
        const cp2Y = endY;
        leftPaths[i].setAttribute(
          "d",
          `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`
        );
      });

      // RIGHT: moment right-center → 3 meaning cards
      const rightPaths = wrap.querySelectorAll(".flow-arrows--right path");
      const cards = wrap.querySelectorAll(".meaning-card");
      cards.forEach((card, i) => {
        if (i >= rightPaths.length) return;
        const r = card.getBoundingClientRect();
        const startX = momentRightX + GAP;
        const startY = momentCenterY;
        const endX   = (r.left - wrapRect.left) - GAP;
        const endY   = r.top + r.height / 2 - wrapRect.top;

        const span = endX - startX;
        const cp1X = startX + span * 0.45;
        const cp1Y = startY;
        const cp2X = startX + span * 0.55;
        const cp2Y = endY;
        rightPaths[i].setAttribute(
          "d",
          `M ${startX.toFixed(1)} ${startY.toFixed(1)} C ${cp1X.toFixed(1)} ${cp1Y.toFixed(1)}, ${cp2X.toFixed(1)} ${cp2Y.toFixed(1)}, ${endX.toFixed(1)} ${endY.toFixed(1)}`
        );
      });
    }

    function schedule() { requestAnimationFrame(update); }
    schedule();
    window.addEventListener("load", schedule);
    window.addEventListener("resize", schedule);
  }

  function setupSectionSnap() {
    const snapSections = Array.from(document.querySelectorAll("[data-snap]"));
    if (snapSections.length < 2) return;

    // Snap cleanly across each section-to-section boundary:
    //   start: "top bottom" (the exact moment section `b` begins entering from
    //          the bottom — for #features, this is the exact pixel #hero unpins!)
    //   end:   "top top"    (the moment section `b` locks flush at viewport top)
    // This leaves pinned scrub zones (like #hero's 0..140vh pin) and tall
    // sections' internal scroll completely free of mid-scroll yanking, while
    // eliminating any half-screen dead zone between sections.
    for (let i = 1; i < snapSections.length; i++) {
      const b = snapSections[i];

      ScrollTrigger.create({
        id: `page-snap-${i}`,
        trigger: b,
        start: "top bottom",
        end: "top top",
        snap: {
          snapTo: [0, 1],
          directional: true,
          inertia: false,
          delay: 0.16,
          duration: { min: 0.24, max: 0.46 },
          ease: "power2.out",
        },
      });
    }
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Helpers

  /**
   * Resolve and render the scene-tag icon for a card.
   * Lookup order: card.icon → card.scene.toLowerCase() → "default".
   * Returns an empty string if no registry is loaded.
   */
  function renderIcon(card) {
    const registry = window.HERO_ICONS;
    if (!registry) return "";
    const key =
      (card.icon && String(card.icon).toLowerCase()) ||
      (card.scene && String(card.scene).toLowerCase()) ||
      "default";
    const inner = registry[key] || registry.default || "";
    if (!inner) return "";
    return (
      `<svg class="card__tag-icon" viewBox="0 0 16 16" fill="none" ` +
      `stroke="currentColor" stroke-width="1.5" stroke-linecap="round" ` +
      `stroke-linejoin="round" aria-hidden="true">${inner}</svg>`
    );
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }
})();
