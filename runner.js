/* 抓住圣诞老人 · 3 分钟追捕跑酷
 * 独立模块：由 app.js 在 init() 时调用 window.CatchSantaRunner.init(bridge) 启动。
 * 玩法参考三车道跑酷：左右换道、跳跃、翻滚，可跳上公交/卡车/列车车顶，
 * 一路收集圣诞礼物，跑满 3 分钟后圣诞老人累倒，角色站到他旁边并出现“结束”按钮。
 */
(() => {
  "use strict";

  // ———————————————————————— 基础工具 ————————————————————————
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInQuad = t => { const v = clamp(t, 0, 1); return v * v; };
  const easeInCubic = t => { const v = clamp(t, 0, 1); return v * v * v; };
  const easeOutBack = t => {
    const c1 = 1.70158, c3 = c1 + 1, v = clamp(t, 0, 1) - 1;
    return 1 + c3 * v * v * v + c1 * v * v;
  };
  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;

  function mulberry32(seed) {
    return () => {
      let value = seed += 0x6D2B79F5;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(n) {
    let x = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B);
    x ^= x >>> 13;
    x = Math.imul(x, 0xC2B2AE35);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  }
  function shuffle(list, rnd = Math.random) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function pick(list, rnd = Math.random) { return list[Math.floor(rnd() * list.length)]; }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }

  const colorCache = new Map();
  function toRgb(hex) {
    let value = colorCache.get(hex);
    if (!value) {
      const n = parseInt(hex.slice(1), 16);
      value = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      colorCache.set(hex, value);
    }
    return value;
  }
  function rgbStr(c, a) {
    return a == null
      ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`
      : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
  }
  function mixRgb(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function shade(c, k) {
    // k > 0 提亮，k < 0 压暗
    const target = k >= 0 ? [255, 255, 255] : [8, 14, 30];
    return mixRgb(c, target, Math.abs(k));
  }
  function rr(g, x, y, w, h, r) {
    const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.lineTo(x + w - radius, y);
    g.quadraticCurveTo(x + w, y, x + w, y + radius);
    g.lineTo(x + w, y + h - radius);
    g.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    g.lineTo(x + radius, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - radius);
    g.lineTo(x, y + radius);
    g.quadraticCurveTo(x, y, x + radius, y);
    g.closePath();
  }
  function starPath(g, x, y, r, inner = .45, points = 4, rot = 0) {
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rr2 = i % 2 === 0 ? r : r * inner;
      const a = rot + (i * Math.PI) / points - Math.PI / 2;
      const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
      if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
  }

  // ———————————————————————— 配置 ————————————————————————
  const CFG = {
    RUN_TIME: 180,
    SPRINT_AT: 170,
    CLEAR_AT: 175,
    LEAD: 3.8,
    Z_FAR: 104,
    CAM: 5.6,
    CHAR_H: 1.08,
    GRAVITY: 20,
    JUMP_V: 7.35,
    SLIDE_TIME: .62,
    SLIDE_SCALE: .66,
    HIGH_CLEAR: .78,
    X2_TIME: 12,
    HIT_INVULN: 1.7,
    START_HIT: .6,
    CATCH_PANEL_AT: 3.35,
    ROAD_HALF: 1.56,
  };

  const HEIGHTS = { barrier: .36, cones: .30, crate: .34, giftpile: .34, snowman: .42 };

  const VEHICLES = {
    bus: { length: 8.4, height: .90, speed: 3.2, color: "#f0b334" },
    truck: { length: 6.8, height: .88, speed: 3.6, color: "#df7a3c" },
    taxi: { length: 4.4, height: .60, speed: 5.0, color: "#ffd23f" },
    van: { length: 5.2, height: .76, speed: 4.2, color: "#45a998" },
    train: { length: 9.6, height: .92, speed: 2.8, color: "#c8323e" },
    plow: { length: 6.4, height: .82, speed: 3.4, color: "#d9433f" },
    sleigh: { length: 6.0, height: .80, speed: 4.4, color: "#2f9a6b" },
  };

  // 追逐全程都是“夜晚 + 下雪”，与开场前奏的雪夜木屋、雪夜星空一脉相承；
  // 三个路段都是雪夜，只在雪夜小镇 / 松林 / 极光雪原之间轻微变化。
  const BIOMES = [
    {
      key: "town", at: 0, name: "雪夜 · 木屋小镇", icon: "☾",
      palette: {
        skyTop: "#050f29", skyMid: "#112a5a", skyLow: "#2f5c8d",
        ground: "#c8dbf2", groundFar: "#92b2d7",
        roadA: "#4c5b88", roadB: "#2b355c", curb: "#c6d8ef", edge: "#e6f1ff", line: "#eef6ff",
        farMtn: "#1a3560", nearMtn: "#10264a", cloud: "#6f8fbe",
        snow: 1, stars: .95, aurora: .12, lamp: 1, sunGlow: .55, sunRgb: "#dfeeff", skylineAlpha: 1,
      },
      lowKinds: ["snowman", "barrier", "giftpile", "crate", "cones"],
      highKinds: ["garland", "candy", "banner"],
      tallKinds: ["tower", "tree", "rock", "snowpile"],
      vehicleKinds: ["bus", "taxi", "van", "truck", "sleigh"],
    },
    {
      key: "forest", at: 62, name: "月夜 · 松林雪道", icon: "❄",
      palette: {
        skyTop: "#030d24", skyMid: "#0b254e", skyLow: "#1e4d73",
        ground: "#c2d8f1", groundFar: "#86a8d0",
        roadA: "#465b87", roadB: "#28375f", curb: "#bfd5ee", edge: "#dcecff", line: "#e8f4ff",
        farMtn: "#123058", nearMtn: "#0a2040", cloud: "#5f84b5",
        snow: 1, stars: 1, aurora: .55, lamp: .92, sunGlow: .42, sunRgb: "#dcecff", skylineAlpha: 1,
      },
      lowKinds: ["snowman", "crate", "barrier", "cones"],
      highKinds: ["icicle", "banner", "garland"],
      tallKinds: ["snowpile", "rock", "tree", "tower"],
      vehicleKinds: ["train", "plow", "bus", "truck", "sleigh"],
    },
    {
      key: "aurora", at: 124, name: "极光 · 雪原归途", icon: "✦",
      palette: {
        skyTop: "#040c22", skyMid: "#0a264c", skyLow: "#194668",
        ground: "#c6daf4", groundFar: "#8cadd4",
        roadA: "#405784", roadB: "#25365e", curb: "#c3d8f0", edge: "#d9ecff", line: "#e9f5ff",
        farMtn: "#103458", nearMtn: "#082040", cloud: "#587fae",
        snow: 1, stars: 1, aurora: 1, lamp: 1, sunGlow: .32, sunRgb: "#e0efff", skylineAlpha: 1,
      },
      lowKinds: ["snowman", "giftpile", "cones", "barrier"],
      highKinds: ["icicle", "garland", "candy"],
      tallKinds: ["tower", "tree", "snowpile", "rock"],
      vehicleKinds: ["sleigh", "train", "plow", "bus", "van"],
    },
  ];

  const PALETTE_COLOR_KEYS = [
    "skyTop", "skyMid", "skyLow", "ground", "groundFar", "roadA", "roadB",
    "curb", "edge", "line", "farMtn", "nearMtn", "cloud", "sunRgb",
  ];
  const PALETTE_NUM_KEYS = ["snow", "stars", "aurora", "lamp", "sunGlow"];
  const PALETTES = BIOMES.map(b => {
    const out = {};
    for (const k of PALETTE_COLOR_KEYS) out[k] = toRgb(b.palette[k]);
    for (const k of PALETTE_NUM_KEYS) out[k] = b.palette[k];
    return out;
  });
  for (const b of BIOMES) b.rgb = PALETTES[BIOMES.indexOf(b)];

  function getPalette(time) {
    let idx = 0;
    for (let i = 0; i < BIOMES.length; i++) if (time >= BIOMES[i].at) idx = i;
    if (idx === 0) return { ...PALETTES[0], blendIdx: 0 };
    const t0 = BIOMES[idx].at;
    const k = smoothstep(t0 - 1.1, t0 + 1.9, time);
    if (k >= 1) return { ...PALETTES[idx], blendIdx: idx };
    const a = PALETTES[idx - 1], b = PALETTES[idx], out = { blendIdx: idx };
    for (const key of PALETTE_COLOR_KEYS) out[key] = mixRgb(a[key], b[key], k);
    for (const key of PALETTE_NUM_KEYS) out[key] = lerp(a[key], b[key], k);
    return out;
  }

  function currentBiomeIndex(time) {
    let idx = 0;
    for (let i = 0; i < BIOMES.length; i++) if (time >= BIOMES[i].at) idx = i;
    return idx;
  }

  // ———————————————————————— 模块状态 ————————————————————————
  let bridge = null;
  let els = {};
  let g = null;                    // 2d context
  let rafId = 0;
  let lastNow = 0;
  let running = false;
  let soundHold = false;           // 暂停时音乐是否由本模块暂停

  const view = {
    W: 390, H: 844, dpr: 1, portrait: true, cx: 195,
    horizonY: 249, baseY: 726, laneW: 123, charH: 133,
  };

  const imgs = {
    body: null, legL: null, legR: null, gifts: [], loaded: false,
  };

  const player = {
    lane: 0, targetX: 0, x: 0, y: 0, vy: 0, grounded: true,
    sliding: 0, slideQueued: false, invuln: 0, crashT: 0, squash: 0,
    phase: 0, onRoof: false, roofRef: null, jumpT: 0, runBlend: 0,
  };

  const run = {
    mode: "closed",            // closed | ready | countdown | playing | paused | catch | finish
    prevMode: "playing",
    time: 0,
    countdown: 0,
    traveled: 0,
    speed: 0,
    score: 0,
    gifts: 0,
    giftsLost: 0,
    mult: 1,
    x2: 0,
    spawnTimer: 0,
    nextSpawnIn: 1.2,
    powerTimer: 14,
    lastPattern: "",
    entities: [],
    nextId: 0,
    hitFlash: 0,
    shake: 0,
    slowT: 0,
    combo: 0,
    comboT: 0,
    phaseBoundS: [0, null, null, null],
    biomeIndex: 0,
    introPulse: 0,
    catchT: 0,
    finishShown: 0,
    hudDirty: true,
    bannerT: 0,
    santaAhead: 13,
    sprintShown: false,
    soundPulse: 0,
    attract: false,
    pendingAutoStart: false,
  };

  const fx = [];
  const snowflakes = [];
  let sceneryPhaseCache = 0;

  // ———————————————————————— 角色贴纸 ————————————————————————
  // 跑酷素材等到开场前奏结束后再在后台预载（不和前奏的小家伙贴纸抢带宽），
  // 第一次打开游戏时若还没下完，则等角色和双腿贴纸就绪后再允许开始。
  let imagesRequested = false;
  let startArmed = false;
  function rigReady() {
    if (!imagesRequested) return true;
    return !!(imgs.body && imgs.legL && imgs.legR && imgs.body.complete && imgs.legL.complete && imgs.legR.complete);
  }
  function refreshStartReady() {
    if (!els.startBtn) return;
    const ok = rigReady();
    startArmed = ok;
    els.startBtn.classList.toggle("is-loading", !ok);
    els.startBtn.textContent = ok ? "开始追赶" : "角色准备中…";
    if (ok && run.pendingAutoStart && run.mode === "ready") {
      // 从「圣诞寻踪」推理游戏追出来时：不等开始面板，直接进入倒计时开跑
      run.pendingAutoStart = false;
      startCountdown();
    }
  }
  function loadImages() {
    if (imagesRequested) return;
    imagesRequested = true;
    const done = () => { refreshStartReady(); if (run.mode === "ready" && document.activeElement !== els.startBtn) els.startBtn.focus({ preventScroll: true }); };
    // 角色贴纸优先用约 40KB 的 WebP（原 PNG 留作不支持 WebP 的浏览器自动回退）
    const adaptive = (name) => {
      const img = new Image();
      img.decoding = "async";
      let fellBack = false;
      img.onload = () => { done(); };
      img.onerror = () => {
        if (!fellBack) { fellBack = true; img.src = `assets/run/${name}.png?v=2`; }
        else done();
      };
      img.src = `assets/run/${name}.webp?v=2`;
      return img;
    };
    const make = src => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      return img;
    };
    imgs.body = adaptive("friend-body");
    imgs.legL = adaptive("friend-leg-l");
    imgs.legR = adaptive("friend-leg-r");
    for (let i = 0; i < 4; i++) imgs.gifts.push(make(`assets/run/gift-${i}.png?v=1`));
  }

  // ———————————————————————— DOM 缓存 ————————————————————————
  function cacheEls() {
    const $ = sel => document.querySelector(sel);
    els.root = $("#runnerMode");
    els.canvas = $("#runCanvas");
    els.gifts = $("#runGifts");
    els.giftPill = $("#runGiftPill");
    els.score = $("#runScore");
    els.chaseFill = $("#runChaseFill");
    els.chaseText = $("#runChaseText");
    els.chaseFriend = $("#runChaseFriend");
    els.chaseSanta = $("#runChaseSanta");
    els.x2 = $("#runX2");
    els.x2Bar = $("#runX2Bar");
    els.banner = $("#runBanner");
    els.countdown = $("#runCountdown");
    els.hint = $("#runHint");
    els.start = $("#runStart");
    els.pause = $("#runPause");
    els.finish = $("#runFinish");
    els.startBtn = $("#runStartBtn");
    els.exitBtn = $("#runExitBtn");
    els.pauseBtn = $("#runPauseBtn");
    els.soundBtn = $("#runSoundBtn");
    els.resumeBtn = $("#runResumeBtn");
    els.restartBtn = $("#runRestartBtn");
    els.quitBtn = $("#runQuitBtn");
    els.endBtn = $("#runEndBtn");
    els.againBtn = $("#runAgainBtn");
    els.finishGifts = $("#runFinishGifts");
    els.finishScore = $("#runFinishScore");
    g = els.canvas.getContext("2d");
    cacheSleuthEls();
  }

  // ———————————————————————— 视图尺寸 ————————————————————————
  function resize() {
    const root = els.root;
    const W = Math.max(300, root.clientWidth || window.innerWidth);
    const H = Math.max(300, root.clientHeight || window.innerHeight);
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    view.W = W; view.H = H; view.dpr = dpr;
    els.canvas.width = Math.round(W * dpr);
    els.canvas.height = Math.round(H * dpr);
    const portrait = H >= W * 1.02;
    view.portrait = portrait;
    view.horizonY = H * (portrait ? .298 : .318);
    view.baseY = H * (portrait ? .858 : .846);
    view.cx = W * .5;
    view.laneW = portrait ? W * .315 : clamp(H * .215, 160, W * .21);
    view.charH = view.laneW * CFG.CHAR_H;
  }

  // ———————————————————————— 状态切换 / 生命周期 ————————————————————————
  function setMode(mode) {
    run.mode = mode;
    if (els.root) els.root.dataset.mode = mode;
    updateScreens();
  }

  function updateScreens() {
    const mode = run.mode;
    const showStart = mode === "ready";
    const showPause = mode === "paused";
    const showFinish = mode === "finish";
    els.start.classList.toggle("is-visible", showStart);
    els.start.setAttribute("aria-hidden", showStart ? "false" : "true");
    els.pause.classList.toggle("is-visible", showPause);
    els.pause.setAttribute("aria-hidden", showPause ? "false" : "true");
    els.finish.classList.toggle("is-visible", showFinish);
    els.finish.setAttribute("aria-hidden", showFinish ? "false" : "true");
    const playing = mode === "playing";
    els.root.classList.toggle("is-playing", playing);
    els.root.classList.toggle("is-catch", mode === "catch" || mode === "finish");
    els.root.classList.toggle("is-paused", showPause);
    els.root.classList.toggle("is-ready", showStart);
    els.root.classList.toggle("is-countdown", mode === "countdown");
    if (!playing) clearHeldInputs();
  }

  function open(options = {}) {
    if (run.mode !== "closed") return;
    run.frozen = false;
    run.pendingAutoStart = !!(options && options.autoStart);
    loadImages();
    resize();
    resetToReady();
    refreshStartReady();
    els.canvas.style.display = "block";
    running = true;
    lastNow = performance.now();
    rafId = requestAnimationFrame(frame);
    syncSound();
    window.setTimeout(() => {
      if (run.mode === "ready" && !run.pendingAutoStart) els.startBtn.focus({ preventScroll: true });
    }, 80);
  }

  function close() {
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    run.pendingAutoStart = false;
    run.mode = "closed";
    if (els.root) els.root.dataset.mode = "closed";
    clearHeldInputs();
    fx.length = 0;
    run.entities.length = 0;
    if (run.bannerTimer) { clearTimeout(run.bannerTimer); run.bannerTimer = 0; }
    if (els.banner) els.banner.classList.remove("is-visible");
    if (soundHold) {
      soundHold = false;
      if (bridge && bridge.resumeMusic) bridge.resumeMusic();
    }
  }

  function requestClose(reason = "quit") {
    if (bridge && bridge.onClose) bridge.onClose(reason);
  }

  function syncSound() {
    if (!els.soundBtn || !bridge) return;
    const on = bridge.getSound();
    els.soundBtn.setAttribute("aria-pressed", String(on));
    els.soundBtn.classList.toggle("is-muted", !on);
  }

  function resetPlayer() {
    player.lane = 0; player.targetX = 0; player.x = 0; player.y = 0; player.vy = 0;
    player.grounded = true; player.sliding = 0; player.slideQueued = false;
    player.invuln = 0; player.crashT = 0; player.squash = 0; player.phase = 0;
    player.onRoof = false; player.roofRef = null; player.jumpT = 0; player.runBlend = 0;
  }

  function resetRunState() {
    run.time = 0; run.countdown = 0; run.traveled = 0; run.speed = 0; run.score = 0;
    run.gifts = 0; run.giftsLost = 0; run.mult = 1; run.x2 = 0;
    run.spawnTimer = 0; run.nextSpawnIn = 1.2; run.powerTimer = 13;
    run.lastPattern = ""; run.entities.length = 0; run.nextId = 0;
    run.hitFlash = 0; run.shake = 0; run.slowT = 0; run.combo = 0; run.comboT = 0;
    run.phaseBoundS = [0, null, null, null]; run.biomeIndex = 0;
    run.catchT = 0; run.finishShown = 0; run.sprintShown = false; run.santaAhead = 13;
    fx.length = 0;
    resetPlayer();
  }

  function resetToReady() {
    resetRunState();
    run.attract = true;
    run.speed = 8.5;
    // 开始面板背后的动态预览：几排礼物、车辆与小障碍缓慢驶过，不参与碰撞
    const add = (ent, z) => { ent.z = z; ent.prevZ = z; run.entities.push(ent); };
    const decoGift = (lane, z, y = 0) => {
      const gft = makeGift(lane, lane, y, 0);
      add(gft, z);
    };
    for (let i = 0; i < 6; i++) decoGift(0, 24 + i * 1.5);
    for (let i = 0; i < 5; i++) decoGift(-1, 44 + i * 1.5);
    for (let i = 0; i < 5; i++) decoGift(1, 46 + i * 1.5);
    const v = makeVehicle("bus", 1);
    fillRoofGifts(v, 5);
    add(v, 64);
    const l1 = { id: ++run.nextId, type: "low", kind: "barrier", lane: -1, height: HEIGHTS.barrier, zHalf: .34 };
    add(l1, 52);
    const l2 = { id: ++run.nextId, type: "low", kind: "cones", lane: 0, height: HEIGHTS.cones, zHalf: .34 };
    add(l2, 78);
    const t1 = { id: ++run.nextId, type: "tall", kind: "tree", lane: -1, height: 2.2, zHalf: .42 };
    add(t1, 92);
    const h1 = { id: ++run.nextId, type: "high", kind: "candy", lane: 1, height: .98, clear: CFG.HIGH_CLEAR, zHalf: .22 };
    add(h1, 96);
    setMode("ready");
    updateHud(true);
    setCountdownText("");
    hideBanner();
    run.bannerShown = {};
    els.finishGifts.textContent = "0";
    els.finishScore.textContent = "0";
  }

  function startCountdown() {
    if (run.mode === "closed") return;
    resetRunState();
    run.attract = false;
    run.speed = 0;
    run.countdown = 0;
    run.cdIndex = -1;
    setMode("countdown");
    updateHud(true);
    els.countdown.classList.add("is-visible");
    els.canvas.focus({ preventScroll: true });
    if (soundHold) { soundHold = false; if (bridge) bridge.resumeMusic(); }
  }

  function beginPlaying() {
    setMode("playing");
    run.time = 0;
    run.speed = speedAt(0);
    run.spawnTimer = 0;
    run.nextSpawnIn = 1.35;
    run.powerTimer = 13;
    // 开局就有一串礼物在正前方
    const spd = run.speed;
    for (let i = 0; i < 6; i++) {
      const gft = makeGift(0, 0, 0, i % 4);
      gft.z = .9 * spd + i * 1.45;
      gft.prevZ = gft.z;
      run.entities.push(gft);
    }
    els.countdown.classList.remove("is-visible");
    setCountdownText("");
    run.hudDirty = true;
    showHint();
    if (bridge && bridge.tone) {
      bridge.tone(783.99, 0, .18, .035, "triangle");
      bridge.tone(1046.5, .06, .3, .035, "triangle");
    }
  }

  function pause() {
    if (run.mode !== "playing" && run.mode !== "countdown") return;
    run.prevMode = run.mode;
    setMode("paused");
    if (bridge && bridge.stopMusic) { bridge.stopMusic(); soundHold = true; }
    window.setTimeout(() => {
      if (run.mode === "paused") els.resumeBtn.focus({ preventScroll: true });
    }, 60);
  }

  function resume() {
    if (run.mode !== "paused") return;
    if (soundHold) { soundHold = false; if (bridge && bridge.getSound() && bridge.resumeMusic) bridge.resumeMusic(); }
    if (run.prevMode === "countdown") {
      run.cdIndex = -1;
      setMode("countdown");
      els.canvas.focus({ preventScroll: true });
    } else {
      setMode("playing");
      els.canvas.focus({ preventScroll: true });
    }
  }

  // ———————————————————————— 输入 ————————————————————————
  function clearHeldInputs() { /* 预留：避免触摸粘滞 */ }

  function tryMove(dir) {
    if (run.mode !== "playing" && run.mode !== "countdown") return;
    if (run.mode === "countdown") return;
    const next = clamp(player.lane + dir, -1, 1);
    if (next === player.lane) return;
    player.lane = next;
    player.targetX = next;
    if (bridge && bridge.tone) bridge.tone(520 + dir * 60, 0, .07, .02, "triangle");
    const pr = { x: view.cx + player.x * view.laneW, y: view.baseY - player.y * view.laneW - view.charH * .12 };
    for (let i = 0; i < 4; i++) {
      fx.push({
        kind: "puff", x: pr.x - dir * view.laneW * .25, y: pr.y - view.charH * .55 + Math.random() * view.charH * .4,
        vx: -dir * (40 + Math.random() * 70), vy: -10 + Math.random() * 24, life: .32, max: .32, size: view.charH * (.07 + Math.random() * .05),
      });
    }
  }

  function tryJump() {
    if (run.mode !== "playing") return;
    if (!player.grounded) return;
    if (player.sliding > .1) player.sliding = Math.min(player.sliding, .08);
    player.vy = CFG.JUMP_V;
    player.grounded = false;
    player.onRoof = false;
    player.roofRef = null;
    player.squash = Math.min(player.squash, .05);
    player.jumpT = 0;
    if (bridge && bridge.tone) {
      bridge.tone(392, 0, .09, .03, "triangle");
      bridge.tone(587.33, .045, .12, .03, "triangle");
    }
    const sx = view.cx + player.x * view.laneW;
    for (let i = 0; i < 5; i++) {
      fx.push({
        kind: "puff", x: sx + (Math.random() - .5) * view.laneW * .5, y: view.baseY - player.y * view.laneW - 4,
        vx: (Math.random() - .5) * 110, vy: -20 - Math.random() * 40, life: .34, max: .34, size: view.charH * (.06 + Math.random() * .04),
      });
    }
  }

  function trySlide() {
    if (run.mode !== "playing") return;
    if (player.grounded) {
      startSlide();
    } else {
      player.slideQueued = true;
      player.vy = Math.min(player.vy, -13.5);
    }
  }

  function startSlide() {
    player.sliding = CFG.SLIDE_TIME;
    player.slideQueued = false;
    player.onRoof = false;
    player.jumpT = 0;
    if (bridge && bridge.tone) {
      bridge.tone(246.94, 0, .1, .028, "triangle");
      bridge.tone(164.81, .05, .16, .028, "triangle");
    }
    const sx = view.cx + player.x * view.laneW;
    for (let i = 0; i < 6; i++) {
      fx.push({
        kind: "puff", x: sx + (Math.random() - .5) * view.laneW * .45, y: view.baseY - player.y * view.laneW - 8 - Math.random() * 12,
        vx: (Math.random() - .5) * 140, vy: -15 - Math.random() * 30, life: .36, max: .36, size: view.charH * (.07 + Math.random() * .05),
      });
    }
  }

  function handleKey(event) {
    if (run.mode === "closed") return false;
    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    const isEnter = key === "Enter" || key === " " || key === "Spacebar";
    const inGame = run.mode === "playing" || run.mode === "countdown";

    if (lower === "Escape" || lower === "p") {
      if (run.mode === "playing" || run.mode === "countdown") { event.preventDefault(); pause(); return true; }
      if (run.mode === "paused") { event.preventDefault(); resume(); return true; }
      if (lower === "Escape") {
        if (run.mode === "ready") { event.preventDefault(); requestClose("quit"); return true; }
        if (run.mode === "finish") { event.preventDefault(); requestClose("finished"); return true; }
      }
      return true;
    }
    if (run.mode === "paused") return true;
    if (run.mode === "ready") {
      // 交给按钮本身的键盘操作；这里只拦截方向键防止页面滚动
      if (key.startsWith("Arrow") || key === " ") event.preventDefault();
      return true;
    }
    if (run.mode === "finish") {
      if (key.startsWith("Arrow") || key === " ") event.preventDefault();
      return true;
    }
    if (run.mode === "catch") { event.preventDefault(); return true; }
    if (!inGame) return true;

    if (key === "ArrowLeft" || lower === "a") { event.preventDefault(); if (run.mode === "playing") tryMove(-1); return true; }
    if (key === "ArrowRight" || lower === "d") { event.preventDefault(); if (run.mode === "playing") tryMove(1); return true; }
    if (key === "ArrowUp" || lower === "w" || key === " " || key === "Spacebar") {
      event.preventDefault();
      if (run.mode === "playing") tryJump();
      return true;
    }
    if (key === "ArrowDown" || lower === "s") {
      event.preventDefault();
      if (run.mode === "playing") trySlide();
      return true;
    }
    if (lower === "m") {
      if (bridge && bridge.toggleSound) bridge.toggleSound();
      syncSound();
      return true;
    }
    return true;
  }

  function bindDom() {
    els.root.addEventListener("contextmenu", e => e.preventDefault());

    els.startBtn.addEventListener("click", () => {
      if (run.mode === "ready" && startArmed) startCountdown();
    });
    els.exitBtn.addEventListener("click", () => requestClose("quit"));
    els.pauseBtn.addEventListener("click", () => pause());
    els.soundBtn.addEventListener("click", () => {
      if (bridge && bridge.toggleSound) bridge.toggleSound();
      syncSound();
    });
    els.resumeBtn.addEventListener("click", () => resume());
    els.restartBtn.addEventListener("click", () => { if (run.mode === "paused") startCountdown(); });
    els.quitBtn.addEventListener("click", () => requestClose("quit"));
    els.endBtn.addEventListener("click", () => requestClose("finished"));
    els.againBtn.addEventListener("click", () => { if (run.mode === "finish") startCountdown(); });

    // 滑动 / 点击手势
    let swipe = null;
    const SWIPE_X = 26, SWIPE_Y = 26;
    els.canvas.addEventListener("pointerdown", event => {
      if (run.mode !== "playing") return;
      if (bridge && bridge.ensureAudio) bridge.ensureAudio();
      swipe = { id: event.pointerId, sx: event.clientX, sy: event.clientY, lx: event.clientX, ly: event.clientY, t: performance.now(), used: false, moved: 0 };
      try { els.canvas.setPointerCapture(event.pointerId); } catch { /* ignore */ }
      event.preventDefault();
    });
    els.canvas.addEventListener("pointermove", event => {
      if (!swipe || event.pointerId !== swipe.id || run.mode !== "playing") return;
      if (swipe.used) return; // 一次滑动只触发一次动作，避免一划跨两条道
      const dx = event.clientX - swipe.lx, dy = event.clientY - swipe.ly;
      const adx = Math.abs(dx), ady = Math.abs(dy);
      if (adx < SWIPE_X && ady < SWIPE_Y) return;
      swipe.moved = Math.max(swipe.moved, Math.hypot(event.clientX - swipe.sx, event.clientY - swipe.sy));
      swipe.used = true;
      if (adx >= ady) {
        tryMove(dx > 0 ? 1 : -1);
      } else if (dy < 0) {
        tryJump();
      } else {
        trySlide();
      }
      swipe.lx = event.clientX; swipe.ly = event.clientY;
    });
    const endSwipe = event => {
      if (!swipe || event.pointerId !== swipe.id) return;
      const quick = performance.now() - swipe.t < 260;
      const dist = Math.hypot(event.clientX - swipe.sx, event.clientY - swipe.sy);
      if (!swipe.used && swipe.moved < 12 && quick && dist < 12 && run.mode === "playing" && event.type === "pointerup") {
        tryJump(); // 轻点 = 跳
      }
      swipe = null;
    };
    els.canvas.addEventListener("pointerup", endSwipe);
    els.canvas.addEventListener("pointercancel", endSwipe);

    bindSleuthDom();
    window.addEventListener("resize", () => {
      if (run.mode !== "closed") resize();
      if (sleuth.active) {
        sleuthResize();
        refreshSleuthLayout();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && (run.mode === "playing" || run.mode === "countdown")) pause();
    });
  }

  // ———————————————————————— 投影与轨道 ————————————————————————
  function trackCurve(s) {
    return .52 * Math.sin(s * .0165) + .26 * Math.sin(s * .031 + 1.7);
  }
  function curveAt(z) {
    return trackCurve(run.traveled + z) - trackCurve(run.traveled);
  }
  function proj(z) {
    const zz = Math.max(z, -CFG.CAM * .6);
    const p = CFG.CAM / (CFG.CAM + zz);
    return { p, y: view.horizonY + (view.baseY - view.horizonY) * p };
  }
  function screenOf(worldX, z) {
    const pr = proj(z);
    return {
      x: view.cx + (worldX + curveAt(z)) * view.laneW * pr.p,
      y: pr.y, u: view.laneW * pr.p, p: pr.p,
    };
  }
  function speedAt(t) {
    const k = clamp(t / CFG.RUN_TIME, 0, 1);
    let s = 15 + 8.6 * Math.pow(k, .88);
    if (t > 166) s += smoothstep(166, 180, t) * 1.4;
    return s;
  }
  function sceneryPhaseAt(s) {
    let idx = 0;
    for (let i = 1; i < BIOMES.length; i++) {
      const bound = run.phaseBoundS[i];
      if (bound != null && s >= bound) idx = i;
    }
    return idx;
  }
  function sweptNear(prevZ, z, win) {
    const hi = Math.max(prevZ, z), lo = Math.min(prevZ, z);
    return hi >= -win && lo <= win;
  }

  // ———————————————————————— 实体工厂 ————————————————————————
  function makeGift(lane, x, y, color) {
    return {
      id: ++run.nextId, type: "gift", lane, x, y: y || 0, color: color & 3,
      taken: false, z: 0, prevZ: 0, seed: Math.random() * 10,
    };
  }
  function makePower(lane) {
    return {
      id: ++run.nextId, type: "power", lane, x: lane, y: .58,
      taken: false, z: 0, prevZ: 0, seed: Math.random() * 6,
    };
  }
  function makeVehicle(kind, lane) {
    const conf = VEHICLES[kind];
    return {
      id: ++run.nextId, type: "vehicle", kind, lane,
      speed: conf.speed, length: conf.length, height: conf.height,
      roofGifts: [], z: 0, prevZ: 0, snowy: true, phase: Math.random() * 6,
    };
  }
  function fillRoofGifts(v, count) {
    v.roofGifts.length = 0;
    for (let i = 0; i < count; i++) {
      const t = (i + .75) / (count + .5);
      v.roofGifts.push({ t, color: (v.id + i) % 4, taken: false, ph: i * .9 });
    }
  }

  // ———————————————————————— 障碍与礼物编队 ————————————————————————
  function makeEmitter() {
    const spd = run.speed;
    const list = run.entities;
    const push = (ent, t) => {
      if (ent.type === "vehicle") ent.z = Math.max(3.5, (spd - ent.speed) * (CFG.LEAD + t) + .6);
      else ent.z = spd * (CFG.LEAD + t);
      ent.prevZ = ent.z;
      list.push(ent);
      return ent;
    };
    return {
      gift(lane, t, y = 0, color = Math.floor(Math.random() * 4)) {
        return push(makeGift(lane, lane, y, color), t);
      },
      giftLine(lane, t0, n, spacing = .072, y = 0) {
        for (let i = 0; i < n; i++) this.gift(lane, t0 + i * spacing, y, (i + lane + 8) % 4);
        return t0 + (n - 1) * spacing;
      },
      power(lane, t) { return push(makePower(lane), t); },
      low(lane, t, kind) {
        return push({ id: ++run.nextId, type: "low", kind, lane, height: HEIGHTS[kind] || .34, zHalf: .34, hit: false }, t);
      },
      high(lane, t, kind) {
        return push({ id: ++run.nextId, type: "high", kind, lane, height: .98, clear: CFG.HIGH_CLEAR, zHalf: .22 }, t);
      },
      tall(lane, t, kind) {
        return push({ id: ++run.nextId, type: "tall", kind, lane, height: 2.2, zHalf: .42 }, t);
      },
      vehicle(lane, t, kind) {
        const v = makeVehicle(kind, lane);
        push(v, t);
        fillRoofGifts(v, clamp(Math.round(v.length * .82), 3, 8));
        return v;
      },
      arc(lane, tc) {
        const offs = [-.26, -.13, 0, .13, .26];
        const ys = [.95, 1.26, 1.42, 1.26, .95];
        for (let i = 0; i < offs.length; i++) this.gift(lane, tc + offs[i], ys[i], i % 4);
      },
      slideGifts(lane, tc, n = 4) {
        for (let i = 0; i < n; i++) this.gift(lane, tc + (i - (n - 1) / 2) * .095, 0, (i + 1) % 4);
      },
    };
  }

  function spawnNextPattern() {
    const d = clamp(run.time / CFG.RUN_TIME, 0, 1);
    const biome = BIOMES[run.biomeIndex];
    const m = makeEmitter();
    const rnd = Math.random;
    const L = () => shuffle([-1, 0, 1]);
    const lowKind = () => pick(biome.lowKinds);
    const highKind = () => pick(biome.highKinds);
    const tallKind = () => pick(biome.tallKinds);
    const vehKind = () => pick(biome.vehicleKinds);
    let span = .76, name = "";

    // 最后冲刺：只留礼物，不再出障碍
    if (run.time >= CFG.SPRINT_AT) {
      const [a, b, c] = L();
      m.giftLine(a, .2, 7);
      m.giftLine(b, .86, 7);
      m.giftLine(c, 1.52, 8);
      run.lastPattern = "sprint";
      run.nextSpawnIn = 2.1;
      return;
    }

    // ×2 翻倍道具
    if (run.powerTimer <= 0 && run.time < 164) {
      const [a, b, c] = L();
      m.power(a, .3);
      m.low(b, .34, lowKind());
      m.arc(b, .34);
      m.giftLine(c, .05, 6);
      run.powerTimer = 24 + rnd() * 7;
      run.lastPattern = "power";
      run.nextSpawnIn = .78 + lerp(1.06, .76, d) * (.86 + rnd() * .26);
      return;
    }

    const options = [];
    const add = (n, w) => options.push([n, w * (n === run.lastPattern ? .35 : 1)]);
    add("jump", 2.6);
    add("river", d < .28 ? 2.6 : 1.1);
    if (d > .08) add("doubleLow", 2.1 + d);
    if (d > .10) add("slideGate", 2.2 + d * 1.5);
    if (d > .15) add("tallDodge", 1.8 + d);
    if (d > .04) add("traffic", 2.3 + d * 1.7);
    if (d > .26) add("twinTraffic", 1.8 + d);
    if (d > .34) add("gateTraffic", 1.9 + d);
    if (d > .44) add("convoy", 1.4 + d);
    if (d > .30) add("slalom", 1.6 + d);
    if (d > .52) add("rhythm", 1.3 + d * 1.2);
    let total = 0;
    for (const [, w] of options) total += w;
    if (run.forcePattern) {
      name = run.forcePattern;
      run.forcePattern = "";
    } else {
      let roll = rnd() * total;
      for (const [n, w] of options) { roll -= w; if (roll <= 0) { name = n; break; } }
      if (!name) name = options[0][0];
    }

    switch (name) {
      case "jump": {
        const [a, b, c] = L();
        m.low(a, .34, lowKind());
        m.arc(a, .34);
        m.giftLine(b, .06, 5 + Math.floor(rnd() * 2));
        if (rnd() < .55) m.giftLine(c, .32, 4);
        span = .74;
        break;
      }
      case "river": {
        const group = d < .22 ? 3 : 4;
        const seq = [-1, 0, 1, 0];
        const start = Math.floor(rnd() * 4);
        const count = group * 3;
        for (let i = 0; i < count; i++) {
          const lane = seq[(start + Math.floor(i / group)) % seq.length];
          m.gift(lane, .12 + i * .078, 0, i % 4);
        }
        span = .12 + (count - 1) * .078 + .24;
        break;
      }
      case "doubleLow": {
        const [a, b, c] = L();
        m.low(a, .3, lowKind());
        m.low(b, .3, lowKind());
        m.arc(a, .3);
        m.giftLine(c, .04, 6);
        span = .74;
        break;
      }
      case "slideGate": {
        const [a, b, c] = L();
        const doubleGate = d > .5 && rnd() < .5;
        m.high(a, .3, highKind());
        m.slideGifts(a, .3);
        if (doubleGate) {
          m.high(b, .3, highKind());
          m.slideGifts(b, .3, 3);
        } else if (d > .24) {
          m.low(b, .3, lowKind());
        } else {
          m.giftLine(b, .08, 4);
        }
        m.giftLine(c, .04, 6);
        span = .78;
        break;
      }
      case "tallDodge": {
        const [a, b, c] = L();
        m.tall(a, .3, tallKind());
        if (d > .42 && rnd() < .55) m.tall(b, .3, tallKind());
        else if (rnd() < .65) m.low(b, .3, lowKind());
        m.giftLine(c, .04, 6);
        span = .74;
        break;
      }
      case "traffic": {
        const [a, b, c] = L();
        const v = m.vehicle(a, .34, vehKind());
        if (d > .18 && rnd() < .7) m.low(b, .46, lowKind());
        else m.giftLine(b, .05, 4);
        m.giftLine(c, .04, 6);
        span = .34 + v.length / (run.speed - v.speed) + .06;
        break;
      }
      case "twinTraffic": {
        const [a, b, c] = L();
        const v1 = m.vehicle(a, .34, vehKind());
        const v2 = m.vehicle(b, .34, vehKind());
        m.giftLine(c, .04, 7);
        span = .34 + Math.max(
          v1.length / (run.speed - v1.speed),
          v2.length / (run.speed - v2.speed)
        ) + .05;
        break;
      }
      case "gateTraffic": {
        const [a, b, c] = L();
        const v = m.vehicle(a, .34, vehKind());
        m.high(b, .34, highKind());
        m.slideGifts(b, .34);
        m.giftLine(c, .04, 6);
        span = .34 + v.length / (run.speed - v.speed) + .05;
        break;
      }
      case "convoy": {
        const [a, b, c] = L();
        const pool = biome.vehicleKinds.filter(k => VEHICLES[k].height >= .54 && VEHICLES[k].length >= 6);
        const k1 = pool.length ? pick(pool) : "bus";
        const lower = biome.vehicleKinds.filter(k => k !== k1 && VEHICLES[k].height <= VEHICLES[k1].height + .002 && VEHICLES[k].length >= 5);
        const k2 = lower.length ? pick(lower) : k1;
        const v1 = makeVehicle(k1, a);
        v1.z = (run.speed - v1.speed) * (CFG.LEAD + .32) + .6;
        v1.prevZ = v1.z;
        run.entities.push(v1);
        fillRoofGifts(v1, clamp(Math.round(v1.length * .8), 4, 8));
        const gap = 2.4;
        const v2 = makeVehicle(k2, a);
        v2.speed = v1.speed;
        v2.z = v1.z - v1.length - gap;
        v2.prevZ = v2.z;
        run.entities.push(v2);
        fillRoofGifts(v2, clamp(Math.round(v2.length * .8), 4, 8));
        v1.roofGifts.push({ t: 1.02, color: 2, taken: false, ph: .5 });
        if (rnd() < .55) m.low(b, .34 + .5, lowKind());
        m.giftLine(c, .04, 8);
        span = .32 + (v1.length + gap + v2.length) / (run.speed - v1.speed) + .05;
        break;
      }
      case "slalom": {
        const [a, b, c] = L();
        const t1 = .3, t2 = .3 + .86;
        m.tall(a, t1, tallKind());
        m.low(b, t1, lowKind());
        m.giftLine(c, .06, 4);
        m.tall(c, t2, tallKind());
        m.low(b, t2, lowKind());
        m.arc(b, t2);
        m.giftLine(a, t2 - .12, 5);
        span = t2 + .4;
        break;
      }
      case "rhythm": {
        const [a, b, c] = L();
        const t1 = .3, t2 = .3 + .78;
        m.high(a, t1, highKind());
        m.slideGifts(a, t1);
        m.high(b, t1, highKind());
        m.giftLine(c, .06, 4);
        m.tall(c, t2, tallKind());
        m.low(b, t2, lowKind());
        m.arc(b, t2);
        m.giftLine(a, t2 - .06, 5);
        span = t2 + .42;
        break;
      }
      default: break;
    }

    run.lastPattern = name;
    const baseGap = lerp(1.06, .74, d);
    run.nextSpawnIn = span + baseGap * (.86 + rnd() * .28);
  }

  // ———————————————————————— 模拟循环入口 ————————————————————————
  function stepPlaying(dt) {
    run.time = Math.min(CFG.RUN_TIME, run.time + dt);
    const prevBiome = run.biomeIndex;
    run.biomeIndex = currentBiomeIndex(run.time);
    for (let i = 1; i < BIOMES.length; i++) {
      if (run.phaseBoundS[i] == null && run.time >= BIOMES[i].at) run.phaseBoundS[i] = run.traveled;
    }
    if (run.biomeIndex !== prevBiome && run.time >= BIOMES[run.biomeIndex].at) announceBiome(run.biomeIndex);

    let base = speedAt(run.time);
    if (run.slowT > 0) {
      run.slowT = Math.max(0, run.slowT - dt);
      base *= 1 - .26 * (run.slowT / .9);
    }
    run.speed = base;
    run.traveled += run.speed * dt;
    run.score = Math.floor(run.traveled);
    // 越追越近：远处的圣诞老人随时间慢慢靠近一些，最后冲刺阶段最明显
    {
      const k = clamp(run.time / CFG.RUN_TIME, 0, 1);
      run.santaAhead = lerp(13.6, 8.4, k * k * .85 + k * .15);
    }

    if (run.x2 > 0) {
      run.x2 = Math.max(0, run.x2 - dt);
      run.mult = run.x2 > 0 ? 2 : 1;
    }
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt);
    if (run.hitFlash > 0) run.hitFlash = Math.max(0, run.hitFlash - dt * 2.4);
    if (run.comboT > 0) {
      run.comboT -= dt;
      if (run.comboT <= 0) run.combo = 0;
    }
    if (run.soundPulse > 0) run.soundPulse = Math.max(0, run.soundPulse - dt);

    updateEntities(dt);
    updatePlayer(dt);
    resolveCollisions(dt);
    updateVertical(dt);
    collectPickups(dt);
    updateFx(dt);

    if (!run.sprintShown && run.time >= CFG.SPRINT_AT) {
      run.sprintShown = true;
      showBanner("最后冲刺！", "圣诞老人跑不动了 · 快追上去", "sprint", 2200);
      if (bridge && bridge.tone) {
        bridge.tone(587.33, 0, .18, .035, "triangle");
        bridge.tone(880, .1, .28, .035, "triangle");
      }
    }
    if (run.time >= CFG.CLEAR_AT) clearObstacles();

    run.spawnTimer += dt;
    run.powerTimer = Math.max(0, run.powerTimer - dt);
    let guard = 0;
    while (run.spawnTimer >= run.nextSpawnIn && guard++ < 2 && run.time < 173) {
      run.spawnTimer -= run.nextSpawnIn;
      spawnNextPattern();
    }

    updateHud(false);
    if (run.time >= CFG.RUN_TIME) enterCatch();
  }

  function updateEntities(dt) {
    const speed = run.mode === "ready" ? 8.5 : run.speed;
    const list = run.entities;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      e.prevZ = e.z;
      e.z -= (speed - (e.speed || 0)) * dt;
    }
    let write = 0;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      const tail = e.z + (e.type === "vehicle" ? e.length : 1.2);
      if (tail > -7) list[write++] = e;
    }
    list.length = write;
  }

  function clearObstacles() {
    run.entities = run.entities.filter(e => e.type === "gift" || e.type === "power");
  }

  function updatePlayer(dt) {
    const p = player;
    const k = 1 - Math.exp(-dt * 17);
    p.x += (p.targetX - p.x) * k;
    if (Math.abs(p.x - p.targetX) < .004) p.x = p.targetX;
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.crashT > 0) p.crashT = Math.max(0, p.crashT - dt);
    if (p.squash > 0) p.squash = Math.max(0, p.squash - dt);
    if (p.sliding > 0) p.sliding = Math.max(0, p.sliding - dt);
    if (!p.grounded) p.jumpT += dt;
    const cadence = p.grounded ? (p.sliding > 0 ? 4 : 11.5 + run.speed * .38) : 5;
    p.phase += dt * cadence;
  }

  function floorUnderPlayer() {
    const p = player;
    let best = { y: 0, v: null };
    if (p.invuln > .25) return best;
    for (const v of run.entities) {
      if (v.type !== "vehicle") continue;
      if (Math.abs(p.x - v.lane) > .52) continue;
      if (v.z > .6 || v.z + v.length < -.6) continue;
      if (p.y >= v.height - .09 || p.roofRef === v) {
        if (v.height > best.y) best = { y: v.height, v };
      }
    }
    return best;
  }

  function updateVertical(dt) {
    const p = player;
    const flo = floorUnderPlayer();
    if (p.grounded) {
      if (Math.abs(p.y - flo.y) > .04) {
        if (flo.y < p.y - .04) {
          p.grounded = false;
          p.vy = 0;
          p.onRoof = false;
          p.roofRef = null;
          p.jumpT = 0;
        } else {
          p.y = flo.y;
          p.roofRef = flo.v;
          p.onRoof = !!flo.v;
        }
      } else {
        p.y = flo.y;
        p.roofRef = flo.v;
        p.onRoof = !!flo.v;
      }
    }
    if (!p.grounded) {
      p.vy -= CFG.GRAVITY * dt;
      p.y += p.vy * dt;
      if (p.vy <= 0 && p.y <= flo.y) {
        const hard = p.vy < -5.5;
        p.y = flo.y;
        p.vy = 0;
        p.grounded = true;
        p.onRoof = !!flo.v;
        p.roofRef = flo.v;
        p.squash = hard ? .2 : .14;
        if (p.slideQueued) {
          p.slideQueued = false;
          if (p.sliding <= 0) p.sliding = CFG.SLIDE_TIME;
        }
        const sy = view.baseY - p.y * view.laneW;
        const sx = view.cx + p.x * view.laneW;
        for (let i = 0; i < 5; i++) {
          fx.push({
            kind: "puff", x: sx + (Math.random() - .5) * view.laneW * .55, y: sy - 2,
            vx: (Math.random() - .5) * 130, vy: -12 - Math.random() * 30,
            life: .32, max: .32, size: view.charH * (.055 + Math.random() * .04),
          });
        }
        if (bridge && bridge.tone && !p.crashT) bridge.tone(150, 0, .08, .022, "triangle");
      }
      if (p.y < 0) { p.y = 0; p.vy = 0; p.grounded = true; }
    }
  }

  function resolveCollisions() {
    const p = player;
    if (p.invuln > 0) return;

    // 车辆：只有从侧面 / 车尾撞上才算撞到；跳到车顶高度即可落在车顶
    for (const v of run.entities) {
      if (v.type !== "vehicle") continue;
      const zNear = Math.min(v.prevZ, v.z);
      const zFar = Math.max(v.prevZ, v.z) + v.length;
      if (zNear > .45 || zFar < -.45) continue;
      if (Math.abs(p.x - v.lane) > .54) continue;
      if (p.y >= v.height - .07) continue;
      crash("vehicle", v);
      return;
    }
    for (const o of run.entities) {
      if (o.type === "low" || o.type === "tall") {
        if (!sweptNear(o.prevZ, o.z, o.zHalf + .3)) continue;
        if (Math.abs(p.x - o.lane) > .48) continue;
        if (p.y >= o.height - .07) continue;
        crash(o.type, o);
        return;
      }
      if (o.type === "high") {
        if (!sweptNear(o.prevZ, o.z, o.zHalf + .3)) continue;
        if (Math.abs(p.x - o.lane) > .48) continue;
        const sliding = p.sliding > 0 && p.y < .12;
        if (!sliding) { crash("high", o); return; }
      }
    }
  }

  function canCollectAt(gx, gy) {
    const p = player;
    if (Math.abs(p.x - gx) > .56) return false;
    const gc = gy + .17;
    return gc >= p.y - .35 && gc <= p.y + 1.05;
  }

  function collectPickups(dt) {
    const p = player;
    for (const e of run.entities) {
      if (e.type === "gift") {
        if (e.taken) continue;
        if (!sweptNear(e.prevZ, e.z, .8)) continue;
        if (!canCollectAt(e.lane, e.y)) continue;
        collectGift(e, Math.max(e.z, 0));
      } else if (e.type === "power") {
        if (e.taken) continue;
        if (!sweptNear(e.prevZ, e.z, .9)) continue;
        if (Math.abs(p.x - e.lane) > .58) continue;
        collectPower(e);
      } else if (e.type === "vehicle") {
        if (!e.roofGifts.length) continue;
        const zShift = e.prevZ - e.z;
        for (const rg of e.roofGifts) {
          if (rg.taken) continue;
          const gz = e.z + rg.t * e.length;
          const pgz = gz + zShift;
          if (!sweptNear(pgz, gz, .8)) continue;
          if (!canCollectAt(e.lane, e.height)) continue;
          rg.taken = true;
          const gft = { lane: e.lane, y: e.height };
          collectGift(gft, Math.max(gz, 0), true);
        }
      }
    }
  }

  let hudPulseTimer = 0;
  function bumpGiftPill() {
    if (!els.giftPill) return;
    els.giftPill.classList.remove("is-bump");
    // 强制重排以重启动画（收集频率有限，开销可接受）
    void els.giftPill.offsetWidth;
    els.giftPill.classList.add("is-bump");
    window.clearTimeout(hudPulseTimer);
    hudPulseTimer = window.setTimeout(() => els.giftPill && els.giftPill.classList.remove("is-bump"), 180);
  }

  function addText(x, y, text, color, size) {
    fx.push({ kind: "text", x, y, vx: 0, vy: 0, life: .95, max: .95, text, color: color || "#fff4d0", size: size || 14 });
  }

  function collectGift(gft, worldZ, roof) {
    if (gft.taken) return;
    gft.taken = true;
    const val = run.mult;
    run.gifts += val;
    run.combo = Math.min(run.combo + 1, 9);
    run.comboT = .55;
    const pr = proj(worldZ);
    const sx = view.cx + (gft.lane + curveAt(worldZ)) * view.laneW * pr.p;
    const sy = pr.y - ((gft.y || 0) + .22) * view.laneW * pr.p;
    fx.push({ kind: "ring", x: sx, y: sy, vx: 0, vy: 0, life: .22, max: .22, size: view.laneW * pr.p * .3, color: "#ffe6a0" });
    for (let i = 0; i < 4; i++) {
      fx.push({
        kind: "star", x: sx, y: sy, vx: (Math.random() - .5) * 150, vy: -40 - Math.random() * 110,
        life: .42, max: .42, size: Math.max(5, view.laneW * pr.p * (.12 + Math.random() * .08)),
        color: i % 2 ? "#fff6d8" : "#ffd76a", rot: Math.random() * 6, vr: (Math.random() - .5) * 10, grav: 160,
      });
    }
    if (val > 1) addText(sx, sy - 14, "+2", "#ffe27a", Math.max(13, view.laneW * .12));
    if (bridge && bridge.tone) {
      const step = Math.min(run.combo, 7);
      const f = 880 * Math.pow(2, step / 12);
      bridge.tone(f, 0, .09, .024, "triangle");
      bridge.tone(f * 1.5, .024, .11, .015, "sine");
    }
    bumpGiftPill();
    run.hudDirty = true;
  }

  function collectPower(pw) {
    pw.taken = true;
    run.x2 = CFG.X2_TIME;
    run.mult = 2;
    const sx = view.cx + (pw.lane + curveAt(Math.max(pw.z, 0))) * view.laneW;
    addText(sx, view.baseY - view.charH * .95, "×2 礼物翻倍！", "#ffe27a", Math.max(15, view.laneW * .14));
    for (let i = 0; i < 12; i++) {
      fx.push({
        kind: "star", x: sx, y: view.baseY - view.charH * .55, vx: (Math.random() - .5) * 300, vy: -80 - Math.random() * 220,
        life: .65, max: .65, size: view.laneW * (.12 + Math.random() * .1), color: i % 2 ? "#ffe37c" : "#fff8e2",
        rot: Math.random() * 6, vr: (Math.random() - .5) * 10, grav: 260,
      });
    }
    fx.push({ kind: "ring", x: sx, y: view.baseY - view.charH * .55, vx: 0, vy: 0, life: .45, max: .45, size: view.laneW * .5, color: "#ffe27a" });
    showBanner("×2 礼物翻倍", "12 秒内每份礼物都算两份", "x2", 1700);
    if (bridge && bridge.tone) {
      [659.25, 783.99, 987.77, 1318.51].forEach((f, i) => bridge.tone(f, i * .055, .26, .03, "triangle"));
    }
  }

  function crash(kind, src) {
    const p = player;
    if (p.invuln > 0 || run.mode !== "playing") return;
    const lost = Math.min(20, Math.floor(run.gifts * .08));
    run.gifts = Math.max(0, run.gifts - lost);
    run.giftsLost += lost;
    p.invuln = CFG.HIT_INVULN;
    p.crashT = .56;
    p.sliding = 0;
    p.slideQueued = false;
    if (!p.grounded) p.vy = Math.min(p.vy, 1.5);
    run.slowT = .9;
    run.shake = .45;
    run.hitFlash = 1;
    run.combo = 0;
    run.comboT = 0;
    const sx = view.cx + p.x * view.laneW;
    const sy = view.baseY - p.y * view.laneW - view.charH * .98;
    addText(sx, sy, lost > 0 ? `掉了 ${lost} 份礼物` : "哎呀！小心点", "#ffe1d6", Math.max(14, view.laneW * .12));
    for (let i = 0; i < 9; i++) {
      fx.push({
        kind: "star", x: sx + (Math.random() - .5) * view.charH * .7, y: sy + Math.random() * view.charH * .35,
        vx: (Math.random() - .5) * 280, vy: -70 - Math.random() * 170, life: .55, max: .55,
        size: view.charH * (.07 + Math.random() * .05), color: i % 2 ? "#ffe08a" : "#ffffff",
        rot: Math.random() * 6, vr: (Math.random() - .5) * 12, grav: 420,
      });
    }
    for (let i = 0; i < 8; i++) {
      fx.push({
        kind: "puff", x: sx + (Math.random() - .5) * view.laneW * .6, y: view.baseY - p.y * view.laneW - 4,
        vx: (Math.random() - .5) * 170, vy: -20 - Math.random() * 60, life: .38, max: .38,
        size: view.charH * (.07 + Math.random() * .05),
      });
    }
    if (bridge && bridge.tone) {
      bridge.tone(110, 0, .16, .038, "sawtooth");
      bridge.tone(73.42, .03, .24, .036, "square");
      bridge.tone(196, .02, .1, .022, "triangle");
    }
    bumpGiftPill();
    run.hudDirty = true;
  }

  function updateFx(dt) {
    for (const p of fx) {
      p.life -= dt;
      if (p.kind === "text") continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.grav) p.vy += p.grav * dt;
      if (p.kind === "ring") p.size = (p.size || 10) + 125 * dt;
      if (p.vr) p.rot = (p.rot || 0) + p.vr * dt;
    }
    for (let i = fx.length - 1; i >= 0; i--) if (fx[i].life <= 0) fx.splice(i, 1);
  }

  function updateSnow(dt) {
    const t = run.mode === "catch" || run.mode === "finish" ? 180 : run.time;
    run.snowAmt = getPalette(t).snow;
    run.snowTime = (run.snowTime || 0) + dt;
    for (const f of snowflakes) {
      f.y += f.sp * dt * (.55 + run.snowAmt * .6);
      f.x += (f.drift + Math.sin(run.snowTime * .8 + f.ph) * .018) * dt;
      if (f.y > 1.04) { f.y = -.04; f.x = Math.random(); }
      if (f.x > 1.04) f.x -= 1.08; else if (f.x < -.04) f.x += 1.08;
    }
  }

  // ———————————————————————— 倒计时 / 横幅 / HUD ————————————————————————
  function setCountdownText(text, animate) {
    if (!els.countdown) return;
    els.countdown.textContent = text;
    if (!text) return;
    els.countdown.classList.remove("is-pop");
    if (animate) { void els.countdown.offsetWidth; els.countdown.classList.add("is-pop"); }
  }

  function stepCountdown(dt) {
    if (run.cdIndex < 0) {
      run.cdIndex = 0;
      run.countdown = 0;
      setCountdownText("3", true);
      if (bridge && bridge.tone) bridge.tone(440, 0, .14, .035, "triangle");
    }
    run.countdown += dt;
    const idx = Math.min(3, Math.floor(run.countdown / .5));
    if (idx !== run.cdIndex) {
      run.cdIndex = idx;
      setCountdownText(idx === 3 ? "GO!" : String(3 - idx), true);
      if (bridge && bridge.tone) {
        bridge.tone(idx === 3 ? 880 : 440, 0, idx === 3 ? .3 : .14, .038, "triangle");
      }
    }
    player.phase += dt * 4.5;
    if (run.countdown >= 1.86) {
      // 角色贴纸若还在加载，就在“GO!”处稍等片刻，避免开局看不到主角（最多多等 3 秒）
      if (rigReady() || run.countdown > 4.9) beginPlaying();
    }
  }

  function announceBiome(i) {
    const b = BIOMES[i];
    showBanner(`${b.icon} ${b.name}`, "进入新路段 · 继续追！", "biome", 2100);
    if (bridge && bridge.tone) {
      bridge.tone(523.25, 0, .2, .028, "triangle");
      bridge.tone(783.99, .09, .26, .028, "triangle");
    }
  }

  function showBanner(title, sub, kind, duration = 1800) {
    if (!els.banner) return;
    els.banner.textContent = "";
    const strong = document.createElement("strong");
    strong.textContent = title;
    const span = document.createElement("span");
    span.textContent = sub || "";
    els.banner.append(strong, span);
    els.banner.className = "run-banner is-visible" + (kind ? ` is-${kind}` : "");
    window.clearTimeout(run.bannerTimer);
    run.bannerTimer = window.setTimeout(() => {
      if (els.banner) els.banner.classList.remove("is-visible");
    }, duration);
  }
  function hideBanner() {
    window.clearTimeout(run.bannerTimer);
    run.bannerTimer = 0;
    if (els.banner) els.banner.classList.remove("is-visible");
  }

  function showHint() {
    if (!els.hint) return;
    els.hint.classList.add("is-visible");
    window.clearTimeout(run.hintTimer);
    run.hintTimer = window.setTimeout(() => els.hint && els.hint.classList.remove("is-visible"), 5600);
  }

  const hudCache = { gifts: -1, score: -1, remaining: -1, x2: -1 };
  function updateHud(force) {
    if (!els.gifts) return;
    if (force || hudCache.gifts !== run.gifts) {
      els.gifts.textContent = fmtInt(run.gifts);
      hudCache.gifts = run.gifts;
    }
    if (force || hudCache.score !== run.score) {
      els.score.textContent = fmtInt(run.score);
      hudCache.score = run.score;
    }
    const progress = clamp(run.time / CFG.RUN_TIME, 0, 1);
    const remaining = Math.max(0, Math.ceil(360 * (1 - progress)));
    if (force || hudCache.remaining !== remaining) {
      els.chaseText.textContent = remaining > 0 ? `距离圣诞老人 ${remaining}m` : "追上了！";
      hudCache.remaining = remaining;
    }
    const pct = progress * 100;
    els.chaseFill.style.width = pct.toFixed(2) + "%";
    els.chaseFriend.style.left = pct.toFixed(2) + "%";
    const active = run.x2 > 0 && run.mode === "playing";
    if (active !== (hudCache.x2 > 0)) {
      els.x2.classList.toggle("is-visible", active);
      els.x2.setAttribute("aria-hidden", active ? "false" : "true");
    }
    if (run.x2 > 0) hudCache.x2 = run.x2;
    else hudCache.x2 = 0;
    if (run.x2 > 0) els.x2Bar.style.width = clamp(run.x2 / CFG.X2_TIME, 0, 1) * 100 + "%";
  }

  // ———————————————————————— 追逐结束 · 过场 ————————————————————————
  function enterCatch() {
    run.time = CFG.RUN_TIME;
    run.speed = 0;
    run.x2 = 0;
    run.mult = 1;
    run.entities.length = 0;
    player.sliding = 0;
    player.slideQueued = false;
    player.crashT = 0;
    player.invuln = 0;
    player.targetX = 0;
    player.grounded = true;
    player.y = 0;
    run.catchT = 0;
    run.finishShown = 0;
    run.catchEvents = {};
    run.catchFx = [];
    run.catchDustT = 0;
    fx.length = 0;
    els.countdown.classList.remove("is-visible");
    hideBanner();
    els.hint.classList.remove("is-visible");
    setMode("catch");
    updateHud(true);
    if (bridge && bridge.tone) {
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
        bridge.tone(f, i * .095, .6, .036, "triangle");
      });
    }
  }

  function stepCatch(dt) {
    run.catchT += dt;
    if (run.shake > 0) run.shake = Math.max(0, run.shake - dt);
    spawnCatchFx(dt);
    updateFx(dt);
    if (run.finishShown === 0 && run.catchT >= CFG.CATCH_PANEL_AT) showFinishPanel();
  }

  function showFinishPanel() {
    if (run.finishShown) return;
    run.finishShown = 1;
    els.finishGifts.textContent = fmtInt(run.gifts);
    els.finishScore.textContent = fmtInt(run.score);
    setMode("finish");
    if (bridge && bridge.tone) {
      bridge.tone(659.25, 0, .22, .034, "triangle");
      bridge.tone(783.99, .09, .22, .034, "triangle");
      bridge.tone(1046.5, .18, .42, .04, "triangle");
    }
    window.setTimeout(() => {
      if (run.mode === "finish") els.endBtn.focus({ preventScroll: true });
    }, 180);
  }

  // ———————————————————————— 主循环 ————————————————————————
  function frame(now) {
    if (!running) return;
    const dtRaw = Math.min(.12, Math.max(.001, (now - lastNow) / 1000));
    lastNow = now;
    if (run.frozen) {
      // 调试冻结：只重绘，不推进时间（自动化截图用）
      if (run.mode === "catch" || run.mode === "finish") renderCatch(now / 1000, dtRaw);
      else renderRunner(now / 1000, dtRaw);
      rafId = requestAnimationFrame(frame);
      return;
    }
    const mode = run.mode;
    if (mode === "ready") {
      run.traveled += 8.5 * dtRaw;
      updateEntities(dtRaw);
      player.phase += dtRaw * 3.1;
      updateFx(dtRaw);
      updateSnow(dtRaw);
      renderRunner(now / 1000, dtRaw);
    } else if (mode === "countdown") {
      stepCountdown(dtRaw);
      updateSnow(dtRaw);
      if (run.mode === "countdown" || run.mode === "playing") renderRunner(now / 1000, dtRaw);
    } else if (mode === "playing") {
      let remaining = dtRaw;
      let guard = 0;
      while (remaining > .0002 && guard++ < 8 && run.mode === "playing") {
        const step = Math.min(.05, remaining);
        stepPlaying(step);
        remaining -= step;
      }
      if (run.mode === "playing") {
        updateSnow(dtRaw);
        renderRunner(now / 1000, dtRaw);
      } else if (run.mode === "catch" || run.mode === "finish") {
        updateSnow(dtRaw);
        renderCatch(now / 1000, dtRaw);
      }
    } else if (mode === "catch" || mode === "finish") {
      stepCatch(dtRaw);
      updateSnow(dtRaw);
      renderCatch(now / 1000, dtRaw);
    }
    // paused 模式不重绘：保留暂停瞬间的画面
    rafId = requestAnimationFrame(frame);
  }

  // ———————————————————————— 背景素材（确定性生成） ————————————————————————
  let bgAssets = null;
  const SUNS = [
    { x: .79, y: .42, r: .052, kind: "moon", rgb: [224, 237, 255] },
    { x: .24, y: .38, r: .046, kind: "moon", rgb: [224, 237, 255] },
    { x: .8, y: .34, r: .042, kind: "moon", rgb: [224, 237, 255] },
  ];

  function ensureBgAssets() {
    if (bgAssets) return bgAssets;
    const rnd = mulberry32(20261219);
    const clouds = Array.from({ length: 7 }, () => ({
      x: rnd() * 1.5 - .25, y: .04 + rnd() * .18, s: .65 + rnd() * .95, sp: .55 + rnd() * .8,
    }));
    const stars = Array.from({ length: 84 }, () => ({
      x: rnd(), y: rnd() * .3, r: .55 + rnd() * 1.5, ph: rnd() * TAU,
    }));
    const flakes = Array.from({ length: 112 }, () => ({
      x: rnd(), y: rnd(), r: .9 + rnd() * 2.3, sp: .04 + rnd() * .085,
      drift: .012 + rnd() * .038, ph: rnd() * TAU,
    }));
    snowflakes.length = 0;
    snowflakes.push(...flakes);

    const makeRidge = (r, n, hMin, hMax, jag) => {
      const arr = [];
      for (let i = 0; i < n; i++) {
        const peak = i % 2 === 1;
        arr.push({ x: i / (n - 1), h: peak ? hMax * (.65 + r() * .35) : hMin * (.6 + r() * .8) * (jag ? 1 : .8) });
      }
      return arr;
    };
    const skylines = BIOMES.map((b, bi) => {
      const r = mulberry32(4100 + bi * 131);
      if (b.key === "town") {
        const hills = Array.from({ length: 15 }, (_, i) => ({ x: i / 14, h: .022 + .028 * Math.abs(Math.sin(i * 1.3 + .4)) + r() * .012 }));
        const houses = Array.from({ length: 16 }, () => ({
          x: r(), w: .02 + r() * .018, h: .03 + r() * .03, win: Math.floor(r() * 3) + 1, roof: r(),
        }));
        return { type: "town", hills, houses };
      }
      if (b.key === "forest") {
        return { type: "ridge", far: makeRidge(r, 17, .035, .14, true), near: makeRidge(r, 13, .025, .09, false) };
      }
      const makePeaks = (n, hMin, hMax) => Array.from({ length: n }, (_, i) => ({
        x: i / (n - 1), h: i % 2 === 1 ? hMax * (.62 + r() * .38) : hMin * (.5 + r() * .7),
      }));
      const lights = Array.from({ length: 22 }, () => ({ x: r(), h: .006 + r() * .02, r: .9 + r() * 1.2, ph: r() * TAU }));
      return { type: "peaks", far: makePeaks(19, .04, .16), near: makePeaks(15, .025, .1), lights };
    });

    bgAssets = { clouds, stars, flakes, skylines };
    return bgAssets;
  }

  function blendState(time) {
    let idx = 0;
    for (let i = 0; i < BIOMES.length; i++) if (time >= BIOMES[i].at) idx = i;
    if (idx === 0) return { prev: 0, next: 0, k: 0 };
    const t0 = BIOMES[idx].at;
    const k = smoothstep(t0 - 1.1, t0 + 1.9, time);
    if (k <= 0) return { prev: idx - 1, next: idx - 1, k: 0 };
    if (k >= 1) return { prev: idx, next: idx, k: 0 };
    return { prev: idx - 1, next: idx, k };
  }

  // ———————————————————————— 天空 / 远景 ————————————————————————
  function drawSkyAndFar(g, pal, now, time) {
    const A = ensureBgAssets();
    const { W, H } = view, hz = view.horizonY;
    const sky = g.createLinearGradient(0, 0, 0, hz + 20);
    sky.addColorStop(0, rgbStr(pal.skyTop));
    sky.addColorStop(.55, rgbStr(pal.skyMid));
    sky.addColorStop(1, rgbStr(pal.skyLow));
    g.fillStyle = sky;
    g.fillRect(0, 0, W, hz + 26);

    // 星空
    if (pal.stars > .02) {
      for (const s of A.stars) {
        const a = pal.stars * (.4 + .6 * Math.abs(Math.sin(now * 1.25 + s.ph)));
        if (a < .03) continue;
        g.fillStyle = `rgba(255,250,236,${a.toFixed(3)})`;
        g.beginPath();
        g.arc(s.x * W, s.y * hz, s.r, 0, TAU);
        g.fill();
      }
    }

    // 极光
    if (pal.aurora > .03) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      for (let b = 0; b < 3; b++) {
        const yBase = hz * (.2 + b * .11);
        const grad = g.createLinearGradient(0, 0, W, 0);
        if (b === 0) {
          grad.addColorStop(0, "rgba(70,255,185,0)");
          grad.addColorStop(.28, "rgba(86,255,190,.5)");
          grad.addColorStop(.62, "rgba(110,160,255,.36)");
          grad.addColorStop(1, "rgba(190,120,255,0)");
        } else if (b === 1) {
          grad.addColorStop(0, "rgba(120,140,255,0)");
          grad.addColorStop(.4, "rgba(120,235,255,.34)");
          grad.addColorStop(.78, "rgba(150,255,190,.3)");
          grad.addColorStop(1, "rgba(120,140,255,0)");
        } else {
          grad.addColorStop(0, "rgba(200,130,255,0)");
          grad.addColorStop(.5, "rgba(180,130,255,.3)");
          grad.addColorStop(1, "rgba(90,220,255,0)");
        }
        g.strokeStyle = grad;
        g.globalAlpha = Math.min(1, pal.aurora * (b === 0 ? 1 : .68));
        g.lineWidth = H * (.034 + b * .013);
        g.beginPath();
        for (let x = -20; x <= W + 28; x += 24) {
          const y = yBase + Math.sin(x * .0062 + now * .22 + b * 1.7) * hz * .085 + Math.sin(x * .013 - now * .16 + b * .8) * hz * .04;
          if (x <= -20) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.restore();
    }

    // 太阳 / 月亮
    const st = blendState(run.mode === "catch" || run.mode === "finish" ? 180 : time);
    if (st.prev === st.next) drawSun(g, st.next, 1, now);
    else { drawSun(g, st.prev, 1 - st.k, now); drawSun(g, st.next, st.k, now); }

    // 云
    const cloudAlpha = (1 - pal.stars * .65) * .9;
    if (cloudAlpha > .05) {
      for (const c of A.clouds) {
        const x = (((c.x + run.traveled * .00055 * c.sp + now * .0015) % 1.5) + 1.5) % 1.5 * W - .25 * W;
        const y = c.y * hz * 1.05;
        const size = c.s * W * .09;
        drawCloud(g, x, y, size, pal.cloud, cloudAlpha * .82);
      }
    }

    // 天际线剪影
    if (st.prev === st.next) drawSkyLayer(g, st.next, pal, 1, now);
    else { drawSkyLayer(g, st.prev, pal, 1 - st.k, now); drawSkyLayer(g, st.next, pal, st.k, now); }
  }

  function drawSun(g, bi, alpha, now) {
    if (alpha <= .01) return;
    const S = SUNS[bi];
    const { W, H } = view, hz = view.horizonY;
    const cx = S.x * W;
    const cy = S.y == null ? hz - .012 * H : S.y * hz;
    const r = S.r * H;
    g.save();
    g.globalAlpha = alpha;
    const glow = g.createRadialGradient(cx, cy, r * .4, cx, cy, r * (S.kind === "sunset" ? 5.2 : 4));
    const c = S.rgb;
    glow.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},.68)`);
    glow.addColorStop(.4, `rgba(${c[0]},${c[1]},${c[2]},.22)`);
    glow.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cy, r * 5.2, 0, TAU);
    g.fill();
    const disc = g.createRadialGradient(cx - r * .25, cy - r * .25, r * .1, cx, cy, r);
    if (S.kind === "sunset") {
      disc.addColorStop(0, "#fff3c2");
      disc.addColorStop(.55, "#ffbf6e");
      disc.addColorStop(1, "#ff8a56");
    } else {
      disc.addColorStop(0, "#ffffff");
      disc.addColorStop(1, rgbStr(c));
    }
    g.fillStyle = disc;
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
    if (S.kind === "moon") {
      g.fillStyle = "rgba(160,190,225,.35)";
      [[-.28, -.2, .2], [.25, .12, .15], [-.1, .3, .11]].forEach(([dx, dy, rr2]) => {
        g.beginPath();
        g.arc(cx + dx * r, cy + dy * r, rr2 * r, 0, TAU);
        g.fill();
      });
    }
    g.restore();
  }

  function drawCloud(g, x, y, s, color, alpha) {
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = rgbStr(color);
    g.beginPath();
    g.ellipse(x, y + s * .18, s * 1.25, s * .34, 0, 0, TAU);
    g.ellipse(x - s * .55, y + s * .05, s * .52, s * .4, 0, 0, TAU);
    g.ellipse(x - s * .1, y - s * .18, s * .62, s * .52, 0, 0, TAU);
    g.ellipse(x + s * .5, y - s * .02, s * .48, s * .4, 0, 0, TAU);
    g.fill();
    g.restore();
  }

  function drawSkyLayer(g, bi, pal, alpha, now) {
    const A = ensureBgAssets();
    const layer = A.skylines[bi];
    const { W, H } = view, hz = view.horizonY;
    if (!layer) return;
    const biome = BIOMES[bi];
    if (biome.key === "town") {
      drawRidge(g, layer.hills, W * 1.4, run.traveled * .6, hz, mixRgb(pal.farMtn, pal.skyMid, .25), alpha * .9, H, W, false, false);
      drawHorizonPines(g, hz, alpha * .85, 24, 300, run.traveled * 1.05, mixRgb(pal.nearMtn, pal.skyLow, .08), H, W);
      const tileW = W * 1.35;
      const shift = (run.traveled * 1.5) % tileW;
      g.save();
      g.globalAlpha = alpha;
      for (let rep = -1; rep <= 1; rep++) {
        const ox = -shift + rep * tileW;
        for (const hs of layer.houses) {
          const x = ox + hs.x * tileW;
          const bw = hs.w * tileW, bh = hs.h * H;
          if (x + bw < -20 || x > W + 20) continue;
          const top = hz - bh * .35;
          g.fillStyle = rgbStr(mixRgb(pal.nearMtn, pal.skyMid, .18));
          g.fillRect(x, top - bh, bw, bh + 8);
          g.beginPath();
          g.moveTo(x - bw * .12, top - bh + 1);
          g.lineTo(x + bw * .5, top - bh * 1.55);
          g.lineTo(x + bw * 1.12, top - bh + 1);
          g.closePath();
          // 雪顶
          g.fillStyle = rgbStr(shade(pal.nearMtn, -.06));
          g.fill();
          g.fillStyle = "rgba(226,240,255,.5)";
          g.beginPath();
          g.moveTo(x + bw * .5, top - bh * 1.55);
          g.lineTo(x + bw * .74, top - bh * 1.14);
          g.lineTo(x + bw * .58, top - bh * 1.2);
          g.lineTo(x + bw * .44, top - bh * 1.08);
          g.lineTo(x + bw * .26, top - bh * 1.14);
          g.closePath();
          g.fill();
          for (let k = 0; k < hs.win; k++) {
            const wx = x + bw * (.22 + k * (.56 / Math.max(1, hs.win - 1 || 1)));
            g.fillStyle = `rgba(255,214,130,${.6 + .25 * Math.sin(now * 2 + k + hs.x * 20)})`;
            g.fillRect(wx, top - bh * .68, Math.max(1.5, bw * .13), Math.max(2, bh * .26));
          }
        }
      }
      g.restore();
    } else if (biome.key === "forest") {
      drawRidge(g, layer.far, W * 1.5, run.traveled * .7, hz, mixRgb(pal.farMtn, pal.skyLow, .28), alpha * .92, H, W, true);
      drawRidge(g, layer.near, W * 1.25, run.traveled * 1.35, hz, mixRgb(pal.nearMtn, pal.skyLow, .1), alpha * .92, H, W, false);
      drawHorizonPines(g, hz, alpha * .88, 30, 700, run.traveled * 1.5, mixRgb(pal.nearMtn, pal.skyLow, .03), H, W);
      drawHorizonPines(g, hz, alpha * .9, 16, 950, run.traveled * 2.3, shade(pal.nearMtn, -.18), H, W);
    } else {
      drawRidge(g, layer.far, W * 1.5, run.traveled * .65, hz, mixRgb(pal.farMtn, pal.skyLow, .2), alpha * .9, H, W, true, true);
      drawRidge(g, layer.near, W * 1.3, run.traveled * 1.3, hz, pal.nearMtn, alpha, H, W, true, true);
      drawHorizonPines(g, hz, alpha * .85, 18, 420, run.traveled * 1.4, mixRgb(pal.nearMtn, pal.skyLow, .06), H, W);
      const tileW = W * 1.4;
      const shift = (run.traveled * 1.7) % tileW;
      g.save();
      g.globalAlpha = alpha * .95;
      for (let rep = -1; rep <= 1; rep++) {
        const ox = -shift + rep * tileW;
        for (const lt of layer.lights) {
          const x = ox + lt.x * tileW;
          if (x < -10 || x > W + 10) continue;
          const tw = .55 + .45 * Math.sin(now * 1.8 + lt.ph);
          g.fillStyle = `rgba(255,211,122,${(.5 * tw).toFixed(3)})`;
          g.beginPath();
          g.arc(x, hz - lt.h * H, lt.r * 1.8, 0, TAU);
          g.fill();
        }
      }
      g.restore();
    }
  }

  function drawHorizonPines(g, hz, alpha, count, seed, offset, color, H, W) {
    const tileW = W * 1.5;
    const shift = ((offset % tileW) + tileW) % tileW;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = rgbStr(color);
    for (let rep = -1; rep <= 1; rep++) {
      const ox = -shift + rep * tileW;
      for (let i = 0; i < count; i++) {
        const r1 = hash(seed + i * 7), r2 = hash(seed + i * 13 + 5);
        if (r2 < .22) continue;
        const x = ox + ((i + r1 * .8) / count) * tileW;
        const h = H * (.032 + r1 * .06);
        const w = h * .44;
        if (x < -w * 2 || x > W + w * 2) continue;
        for (let t = 0; t < 3; t++) {
          const tw = w * (1 - t * .24), yb = hz - h * (t * .28), yt = hz - h * (.62 + t * .28);
          g.beginPath(); g.moveTo(x - tw, yb); g.lineTo(x, yt); g.lineTo(x + tw, yb); g.closePath(); g.fill();
        }
      }
    }
    g.restore();
  }

  function drawRidge(g, ridge, tileW, offset, baseY, color, alpha, H, W, snowCaps, jagged) {
    if (!ridge || !ridge.length) return;
    const shift = ((offset % tileW) + tileW) % tileW;
    g.save();
    g.globalAlpha = alpha;
    for (let rep = -1; rep <= 1; rep++) {
      const ox = -shift + rep * tileW;
      if (ox + tileW < -20 || ox > W + 20) continue;
      g.beginPath();
      g.moveTo(ox, baseY + 6);
      for (let i = 0; i < ridge.length; i++) {
        g.lineTo(ox + ridge[i].x * tileW, baseY - ridge[i].h * H);
      }
      g.lineTo(ox + tileW, baseY + 6);
      g.closePath();
      g.fillStyle = rgbStr(color);
      g.fill();
      if (snowCaps) {
        g.fillStyle = "rgba(255,255,255,.42)";
        for (let i = 1; i < ridge.length - 1; i++) {
          const p = ridge[i];
          if (p.h > ridge[i - 1].h && p.h > ridge[i + 1].h && p.h > .07) {
            const px = ox + p.x * tileW, py = baseY - p.h * H;
            const wl = (p.x - ridge[i - 1].x) * tileW * .42, wr = (ridge[i + 1].x - p.x) * tileW * .42;
            g.beginPath();
            g.moveTo(px, py);
            g.lineTo(px + wr * .55, py + p.h * H * .36);
            g.lineTo(px + wr * .2, py + p.h * H * .24);
            g.lineTo(px, py + p.h * H * .4);
            g.lineTo(px - wl * .24, py + p.h * H * .24);
            g.lineTo(px - wl * .55, py + p.h * H * .38);
            g.closePath();
            g.fill();
          }
        }
      }
    }
    g.restore();
  }

  // ———————————————————————— 地面 / 公路 ————————————————————————
  function drawGround(g, pal) {
    const { W, H } = view, hz = view.horizonY;
    const grd = g.createLinearGradient(0, hz, 0, H);
    grd.addColorStop(0, rgbStr(pal.groundFar));
    grd.addColorStop(.42, rgbStr(pal.ground));
    grd.addColorStop(1, rgbStr(shade(pal.ground, -.1)));
    g.fillStyle = grd;
    g.fillRect(0, hz, W, H - hz);
    // 靠近地平线处压一条柔和的雾带
    const haze = g.createLinearGradient(0, hz, 0, hz + (H - hz) * .28);
    haze.addColorStop(0, rgbStr(pal.skyLow, .5));
    haze.addColorStop(1, rgbStr(pal.skyLow, 0));
    g.fillStyle = haze;
    g.fillRect(0, hz, W, (H - hz) * .28);
  }

  function drawRoad(g, pal) {
    const { W, H } = view, hz = view.horizonY, lw = view.laneW;
    const zs = [];
    const zNear = -CFG.CAM * .6;
    for (let z = 100; z > 30; z -= 7) zs.push(z);
    for (let z = 30; z > 8; z -= 2.6) zs.push(z);
    for (let z = 8; z > zNear; z -= 1.1) zs.push(z);
    zs.push(zNear);

    const strip = (wx, half, fill) => {
      g.beginPath();
      for (let i = 0; i < zs.length; i++) {
        const pt = screenOf(wx - half, zs[i]);
        if (i === 0) g.moveTo(pt.x, pt.y); else g.lineTo(pt.x, pt.y);
      }
      for (let i = zs.length - 1; i >= 0; i--) {
        const pt = screenOf(wx + half, zs[i]);
        g.lineTo(pt.x, pt.y);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
    };

    // 人行道 / 路肩
    strip(0, 2.12, rgbStr(pal.curb));
    strip(2.02, .055, rgbStr(shade(pal.curb, -.2), .55));
    strip(-2.02, .055, rgbStr(shade(pal.curb, -.2), .55));
    strip(1.66, .07, rgbStr(shade(pal.curb, .22)));
    strip(-1.66, .07, rgbStr(shade(pal.curb, .22)));

    // 路面
    g.beginPath();
    for (let i = 0; i < zs.length; i++) {
      const pt = screenOf(-CFG.ROAD_HALF, zs[i]);
      if (i === 0) g.moveTo(pt.x, pt.y); else g.lineTo(pt.x, pt.y);
    }
    for (let i = zs.length - 1; i >= 0; i--) {
      const pt = screenOf(CFG.ROAD_HALF, zs[i]);
      g.lineTo(pt.x, pt.y);
    }
    g.closePath();
    const road = g.createLinearGradient(0, hz, 0, H);
    road.addColorStop(0, rgbStr(mixRgb(pal.roadA, pal.skyLow, .3)));
    road.addColorStop(.35, rgbStr(pal.roadA));
    road.addColorStop(1, rgbStr(shade(pal.roadB, -.08)));
    g.fillStyle = road;
    g.fill();

    // 路缘实线
    strip(1.455, .034, rgbStr(pal.edge, .92));
    strip(-1.455, .034, rgbStr(pal.edge, .92));

    // 车道虚线
    for (const lx of [-.5, .5]) {
      const period = 6, dash = 2.7;
      const startS = Math.floor((run.traveled - 5) / period) * period;
      for (let s = startS; s < run.traveled + 102; s += period) {
        const z1 = s - run.traveled, z2 = z1 + dash;
        if (z2 < zNear + .3) continue;
        if (z1 > 98) break;
        const zA = Math.max(z1, zNear), zB = Math.min(z2, 100);
        if (zB <= zA) continue;
        const a = screenOf(lx - .044, zA), b = screenOf(lx + .044, zA), c = screenOf(lx + .044, zB), d = screenOf(lx - .044, zB);
        g.beginPath();
        g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
        g.closePath();
        g.fillStyle = rgbStr(pal.line, .9);
        g.fill();
      }
    }

    // 雪天：路两旁的雪堆
    if (pal.snow > .15) {
      const step = 4.6;
      const startI = Math.floor((run.traveled - 4) / step);
      const bankCol = rgbStr(mixRgb([255, 255, 255], pal.skyLow, .22), .9 * pal.snow);
      const shadeCol = rgbStr(mixRgb([150, 185, 225], pal.skyLow, .4), .45 * pal.snow);
      for (let i = startI; i < startI + 25; i++) {
        const s = i * step;
        const z = s - run.traveled;
        if (z < 1.2 || z > 96) continue;
        for (const side of [-1, 1]) {
          const pt = screenOf(side * 1.86, z);
          const rx = pt.u * (.34 + hash(i * 3 + side + 5) * .14), ry = rx * .42;
          g.fillStyle = bankCol;
          g.beginPath();
          g.ellipse(pt.x, pt.y - ry * .2, rx, ry, 0, 0, TAU);
          g.fill();
          g.fillStyle = shadeCol;
          g.beginPath();
          g.ellipse(pt.x + rx * .12, pt.y + ry * .25, rx * .72, ry * .36, 0, 0, TAU);
          g.fill();
        }
      }
    }
  }

  // ———————————————————————— 路旁风景 ————————————————————————
  function drawScenery(g, pal) {
    const items = [];
    const step = 4.2;
    const startI = Math.floor((run.traveled - 6) / step);
    for (let i = startI; i < startI + 29; i++) {
      for (const side of [-1, 1]) {
        const h1 = hash(i * 2 + (side > 0 ? 1 : 0) + 31);
        const h2 = hash(i * 7 + (side > 0 ? 3 : 11) + 5);
        const h3 = hash(i * 13 + (side > 0 ? 17 : 23) + 7);
        if (h1 < .1) continue;
        const s = i * step + h3 * 2.8;
        const z = s - run.traveled;
        if (z < 2.0 || z > 99) continue;
        items.push({ z, s, side, r: (h1 - .1) / .9, h2, h3, phaseIdx: sceneryPhaseAt(s) });
      }
    }
    items.sort((a, b) => b.z - a.z);
    for (const it of items) drawSceneryItem(g, it, pal);
  }

  function drawSceneryItem(g, it, pal) {
    const biome = BIOMES[it.phaseIdx];
    const key = biome.key;
    let kind = "pine";
    let big = false;
    if (key === "town") {
      if (it.r < .34) kind = "pine";
      else if (it.r < .47) kind = "snowman";
      else if (it.r < .63) kind = "lamp";
      else if (it.r < .82) { kind = "house"; big = true; }
      else if (it.r < .92) kind = "candyCane";
      else kind = "giftStack";
    } else if (key === "forest") {
      if (it.r < .46) kind = "pine";
      else if (it.r < .58) kind = "snowman";
      else if (it.r < .72) kind = "lamp";
      else if (it.r < .84) { kind = "house"; big = true; }
      else kind = "iceCrystal";
    } else {
      if (it.r < .42) kind = "pine";
      else if (it.r < .56) kind = "lamp";
      else if (it.r < .70) { kind = "house"; big = true; }
      else if (it.r < .82) kind = "candyCane";
      else if (it.r < .93) kind = "iceCrystal";
      else kind = "snowman";
    }
    const laneX = it.side * (big ? 2.95 + it.h2 * .5 : 2.14 + it.h2 * .95);
    const pr = proj(it.z);
    const u = view.laneW * pr.p * (big ? .95 + it.h3 * .18 : .86 + it.h3 * .3);
    const x = view.cx + (laneX + curveAt(it.z)) * view.laneW * pr.p;
    const y = pr.y;
    if (u < .8 || x < -view.W * .3 || x > view.W * 1.3) return;
    if (u < 3) return;

    g.save();
    g.translate(x, y);
    g.scale(u, u);
    // 落影
    g.fillStyle = "rgba(4,10,26,.24)";
    g.beginPath();
    g.ellipse(0, 0, kind === "house" ? .62 : .36, .08, 0, 0, TAU);
    g.fill();
    switch (kind) {
      case "roundTree": scRoundTree(g, true); break;
      case "pine": scPine(g, {
        snow: true,
        lit: key === "aurora" ? it.h2 > .32 : (key === "town" && it.h2 > .52),
        glow: key === "aurora" && it.h2 > .5,
        tint: key,
      }); break;
      case "lamp": scLamp(g, { glow: pal.lamp, snow: true, now: run.snowTime || 0 }); break;
      case "house": scHouse(g, it, key, pal); break;
      case "bush": scBush(g); break;
      case "snowman": scSnowman(g); break;
      case "candyCane": scCandyCane(g, key === "aurora" || key === "town"); break;
      case "giftStack": scGiftStack(g, it); break;
      case "iceCrystal": scIceCrystal(g, pal); break;
      default: scPine(g, { snow: true, lit: false, glow: false });
    }
    g.restore();
  }

  function scRoundTree(g, festive) {
    g.fillStyle = "#8a5a36";
    g.fillRect(-.07, -.46, .14, .46);
    const blobs = [[0, -.92, .42, "#3c9952"], [-.27, -.7, .3, "#4cae60"], [.27, -.74, .3, "#358a4b"], [.05, -.62, .3, "#44a258"]];
    for (const [x, y, r, c] of blobs) {
      g.fillStyle = c;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    g.fillStyle = "rgba(255,255,255,.13)";
    g.beginPath(); g.arc(-.12, -1.08, .17, 0, TAU); g.fill();
    if (festive) {
      [["#ffd76a", -.16, -.96], ["#e8525a", .14, -1.02], ["#ffe9b0", .28, -.74], ["#e8525a", -.3, -.68]].forEach(([c, x, y]) => {
        g.fillStyle = c; g.beginPath(); g.arc(x, y, .055, 0, TAU); g.fill();
      });
    }
  }

  function snowCapOnTier(g, half, baseY, apexY) {
    g.beginPath();
    g.moveTo(-half, baseY);
    g.quadraticCurveTo(-half * .45, baseY + .07, 0, baseY - .01);
    g.quadraticCurveTo(half * .45, baseY + .07, half, baseY);
    g.lineTo(0, apexY);
    g.closePath();
    g.fillStyle = "#f8fcff";
    g.fill();
  }

  function scPine(g, o) {
    g.fillStyle = "#7a4e2f";
    g.fillRect(-.06, -.42, .12, .42);
    const tiers = [[.48, -.26, -1.06], [.38, -.76, -1.44], [.27, -1.18, -1.82]];
    if (o.glow) {
      const halo = g.createRadialGradient(0, -.95, .1, 0, -.95, 1.15);
      halo.addColorStop(0, "rgba(90,225,235,.34)");
      halo.addColorStop(1, "rgba(90,225,235,0)");
      g.fillStyle = halo;
      g.beginPath(); g.arc(0, -.95, 1.15, 0, TAU); g.fill();
    }
    const baseCols = o.glow ? ["#165a74", "#1c6e88", "#2384a0"] : ["#1f6f52", "#267d5b", "#2d8a66"];
    tiers.forEach(([hw, by, ay], i) => {
      g.fillStyle = baseCols[i];
      g.beginPath(); g.moveTo(-hw, by); g.lineTo(0, ay); g.lineTo(hw, by); g.closePath(); g.fill();
      if (o.snow) snowCapOnTier(g, hw, by - (by - ay) * .38, ay);
    });
    if (o.lit) {
      [["#ffd76a", -.28, -.5], ["#ff7a6b", .12, -.72], ["#8fd8ff", -.2, -1.02], ["#ffd76a", .2, -1.22], ["#ff7a6b", -.06, -1.5]].forEach(([c, x, y]) => {
        g.fillStyle = c;
        g.beginPath(); g.arc(x, y, .055, 0, TAU); g.fill();
        g.fillStyle = "rgba(255,220,140,.25)";
        g.beginPath(); g.arc(x, y, .13, 0, TAU); g.fill();
      });
    }
    if (o.snow || o.lit || o.glow) {
      g.fillStyle = o.glow ? "#bff4ff" : "#ffe08a";
      starPath(g, 0, -1.98, .14, .42, 4, 0);
      g.fill();
    }
  }

  function scLamp(g, o) {
    const pole = "#22364e";
    g.fillStyle = pole;
    g.fillRect(-.04, -1.64, .08, 1.64);
    g.fillRect(-.11, -.09, .22, .09);
    g.strokeStyle = pole;
    g.lineWidth = .06;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(0, -1.6);
    g.quadraticCurveTo(.02, -1.78, .28, -1.76);
    g.stroke();
    if (o.glow > .15) {
      const gr = g.createRadialGradient(.3, -1.62, .02, .3, -1.62, .78);
      gr.addColorStop(0, `rgba(255,220,140,${(.65 * o.glow).toFixed(3)})`);
      gr.addColorStop(1, "rgba(255,220,140,0)");
      g.fillStyle = gr;
      g.beginPath(); g.arc(.3, -1.62, .78, 0, TAU); g.fill();
    }
    g.fillStyle = "#2a3f58";
    rr(g, .16, -1.86, .28, .24, .06);
    g.fill();
    g.fillStyle = o.glow > .5 ? "#ffe7a6" : "#f8e6b8";
    rr(g, .2, -1.82, .2, .16, .04);
    g.fill();
    g.fillStyle = pole;
    g.beginPath(); g.moveTo(.14, -1.86); g.lineTo(.3, -1.97); g.lineTo(.46, -1.86); g.closePath(); g.fill();
    if (o.snow) {
      g.fillStyle = "#f6fbff";
      g.beginPath(); g.ellipse(.3, -1.95, .14, .055, 0, 0, TAU); g.fill();
    }
  }

  function scHouse(g, it, key, pal) {
    const v = Math.floor(it.h3 * 3) % 3;
    const festive = key === "aurora" || key === "north";
    let wallA, wallB, trim;
    if (festive) {
      const walls = [["#c73d47", "#f26a62"], ["#1f7d66", "#3ea98a"], ["#2f62a3", "#4f88cc"]][v];
      [wallA, wallB] = walls; trim = "#ffe08a";
    } else {
      // 雪夜木屋：原木色墙面 + 厚雪屋顶 + 暖灯窗，呼应开场前奏的小木屋
      const walls = [["#8f5a37", "#bb7c4c"], ["#7d5033", "#a86c44"], ["#99643d", "#c48a58"]][v];
      [wallA, wallB] = walls; trim = "#5a3620";
    }
    // 墙体
    rr(g, -.5, -.74, 1, .74, .05);
    const wallG = g.createLinearGradient(0, -.74, 0, 0);
    wallG.addColorStop(0, wallB); wallG.addColorStop(1, wallA);
    g.fillStyle = wallG; g.fill();
    // 木屋原木横纹
    if (!festive) {
      g.strokeStyle = "rgba(60,32,14,.3)"; g.lineWidth = .022;
      for (let i = 0; i < 3; i++) {
        const ly = -.62 + i * .19;
        g.beginPath(); g.moveTo(-.48, ly); g.lineTo(.48, ly); g.stroke();
      }
    }
    // 屋顶
    g.beginPath();
    g.moveTo(-.62, -.7); g.lineTo(0, -1.18); g.lineTo(.62, -.7);
    g.closePath();
    g.fillStyle = festive ? "#8c3a3f" : "#6d4630"; g.fill();
    // 厚雪屋顶
    g.beginPath();
    g.moveTo(-.65, -.68);
    g.quadraticCurveTo(-.34, -.88, 0, -1.22);
    g.quadraticCurveTo(.34, -.88, .65, -.68);
    g.quadraticCurveTo(.3, -.63, 0, -.72);
    g.quadraticCurveTo(-.3, -.63, -.65, -.68);
    g.closePath();
    g.fillStyle = "#f7fbff"; g.fill();
    if (festive) {
      g.strokeStyle = "rgba(255,215,106,.9)"; g.lineWidth = .032;
      g.beginPath(); g.moveTo(-.58, -.67); g.lineTo(0, -1.15); g.lineTo(.58, -.67); g.stroke();
    }
    // 烟囱与炊烟
    g.fillStyle = "#f7fbff";
    g.fillRect(.26, -1.12, .13, .32);
    g.fillStyle = festive ? "#8c3a3f" : "#6d4630";
    g.fillRect(.26, -1.12, .13, .05);
    if (pal.lamp > .4) {
      const t = run.snowTime || 0;
      for (let i = 0; i < 3; i++) {
        const p = (t * .3 + i * .34) % 1;
        const sx = .33 + Math.sin((t + i * 1.7) * 1.5) * .045 + p * .085;
        const sy = -1.2 - p * .58;
        const rad = .055 + p * .16;
        const sg = g.createRadialGradient(sx, sy, 0, sx, sy, rad);
        sg.addColorStop(0, `rgba(232,242,255,${((1 - p) * .34).toFixed(3)})`);
        sg.addColorStop(1, "rgba(232,242,255,0)");
        g.fillStyle = sg;
        g.beginPath(); g.arc(sx, sy, rad, 0, TAU); g.fill();
      }
    }
    // 窗与门
    const winCol = `rgba(255,214,128,${.78 + pal.lamp * .2})`;
    g.fillStyle = winCol;
    rr(g, -.37, -.58, .24, .21, .03); g.fill();
    rr(g, .13, -.58, .24, .21, .03); g.fill();
    g.strokeStyle = "rgba(70,40,24,.6)"; g.lineWidth = .028;
    g.beginPath(); g.moveTo(-.25, -.58); g.lineTo(-.25, -.37); g.moveTo(-.37, -.475); g.lineTo(-.13, -.475); g.stroke();
    g.beginPath(); g.moveTo(.25, -.58); g.lineTo(.25, -.37); g.moveTo(.13, -.475); g.lineTo(.37, -.475); g.stroke();
    g.fillStyle = trim;
    rr(g, -.085, -.36, .17, .36, .04); g.fill();
    g.fillStyle = "#ffd76a";
    g.beginPath(); g.arc(.045, -.18, .02, 0, TAU); g.fill();
    // 门上的圣诞花环（呼应开场木屋的小门）
    g.strokeStyle = "#2c8a5c"; g.lineWidth = .04;
    g.beginPath(); g.arc(0, -.24, .052, 0, TAU); g.stroke();
    g.fillStyle = "#e5484d";
    g.beginPath(); g.arc(0, -.19, .022, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,215,106,.9)";
    g.beginPath(); g.arc(-.03, -.25, .012, 0, TAU); g.arc(.03, -.25, .012, 0, TAU); g.fill();
    // 屋檐暖灯
    if (pal.lamp > .5) {
      const gl = g.createRadialGradient(0, -1.0, .05, 0, -1.0, 1.1);
      gl.addColorStop(0, `rgba(255,205,120,${(.22 * pal.lamp).toFixed(3)})`);
      gl.addColorStop(1, "rgba(255,205,120,0)");
      g.fillStyle = gl;
      g.beginPath(); g.arc(0, -1.0, 1.1, 0, TAU); g.fill();
    }
  }

  function scBush(g) {
    [[-.16, -.14, .16, "#3f9a56"], [.14, -.13, .15, "#4aa862"], [0, -.2, .18, "#5ab872"]].forEach(([x, y, r, c]) => {
      g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    });
    g.fillStyle = "#e8525a";
    [[-.1, -.18], [.08, -.12], [.15, -.22]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, .032, 0, TAU); g.fill(); });
  }

  function scSnowman(g) {
    const balls = [[0, -.18, .18], [0, -.46, .135], [0, -.66, .1]];
    balls.forEach(([x, y, r]) => {
      const gr = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c9ddf0");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    });
    // 帽子
    g.fillStyle = "#26324a";
    g.fillRect(-.12, -.84, .24, .045);
    g.fillRect(-.08, -.98, .16, .15);
    // 围巾
    g.fillStyle = "#e5484d";
    rr(g, -.11, -.55, .22, .055, .025); g.fill();
    g.fillRect(.03, -.55, .055, .16);
    // 五官
    g.fillStyle = "#26324a";
    g.beginPath(); g.arc(-.04, -.68, .016, 0, TAU); g.arc(.04, -.68, .016, 0, TAU); g.fill();
    g.fillStyle = "#f08a3c";
    g.beginPath(); g.moveTo(0, -.66); g.lineTo(.12, -.64); g.lineTo(0, -.625); g.closePath(); g.fill();
    g.fillStyle = "#26324a";
    g.beginPath(); g.arc(0, -.47, .018, 0, TAU); g.arc(0, -.4, .018, 0, TAU); g.fill();
    g.strokeStyle = "#7a5031"; g.lineWidth = .026; g.lineCap = "round";
    g.beginPath(); g.moveTo(-.11, -.43); g.lineTo(-.27, -.52); g.moveTo(-.24, -.49); g.lineTo(-.29, -.57);
    g.moveTo(.11, -.43); g.lineTo(.27, -.52); g.moveTo(.24, -.49); g.lineTo(.29, -.57); g.stroke();
  }

  function scCandyCane(g, glow) {
    if (glow) {
      const gr = g.createRadialGradient(0, -.8, .05, 0, -.8, 1.0);
      gr.addColorStop(0, "rgba(255,170,180,.3)"); gr.addColorStop(1, "rgba(255,170,180,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(0, -.8, 1.0, 0, TAU); g.fill();
    }
    g.lineCap = "round"; g.lineJoin = "round";
    const path = () => {
      g.beginPath();
      g.moveTo(0, -.02);
      g.lineTo(0, -1.22);
      g.quadraticCurveTo(0, -1.52, .24, -1.52);
      g.quadraticCurveTo(.4, -1.52, .4, -1.32);
      g.lineTo(.4, -1.22);
    };
    g.strokeStyle = "#fff7ee"; g.lineWidth = .14; path(); g.stroke();
    g.strokeStyle = "#e5484d"; g.lineWidth = .14; g.setLineDash([.16, .17]); path(); g.stroke();
    g.setLineDash([]);
    g.strokeStyle = "rgba(90,25,30,.3)"; g.lineWidth = .02;
    g.beginPath(); g.moveTo(-.07, -.02); g.lineTo(-.07, -1.22); g.stroke();
    g.beginPath(); g.moveTo(.07, -.02); g.lineTo(.07, -1.22); g.stroke();
  }

  function scGiftStack(g, it) {
    const cols = [["#d9433f", "#ffd76a"], ["#2f9a6b", "#ffe9b0"], ["#3a6fb0", "#ffd76a"]];
    const sizes = [.42, .34, .3];
    let y = 0;
    for (let i = 0; i < 3; i++) {
      const s = sizes[i], c = cols[Math.floor(it.h3 * 7 + i) % 3];
      const x = (i === 1 ? -.04 : .02) * (i ? 1 : 0);
      y -= s * .92;
      g.fillStyle = c[0]; rr(g, x - s / 2, y, s, s * .92, .05); g.fill();
      g.fillStyle = c[1];
      g.fillRect(x - s * .07, y, s * .14, s * .92);
      g.fillRect(x - s / 2, y + s * .34, s, s * .13);
      g.beginPath(); g.ellipse(x - s * .13, y - .01, s * .13, s * .08, -.4, 0, TAU); g.ellipse(x + s * .13, y - .01, s * .13, s * .08, .4, 0, TAU); g.fill();
    }
    g.fillStyle = "#ffe08a";
    starPath(g, 0, y - .12, .1, .42, 4, 0); g.fill();
  }

  function scIceCrystal(g, pal) {
    const gr = g.createRadialGradient(0, -.7, .05, 0, -.7, .95);
    gr.addColorStop(0, "rgba(150,230,255,.4)"); gr.addColorStop(1, "rgba(150,230,255,0)");
    g.fillStyle = gr; g.beginPath(); g.arc(0, -.7, .95, 0, TAU); g.fill();
    const shards = [[-.16, -.85, .14, 1.25, -.18, "#8fe0ff"], [.14, -.72, .16, 1.05, .22, "#b9edff"], [0, -.6, .2, .9, .03, "#6fc9f2"]];
    for (const [x, y, w, h, rot, c] of shards) {
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = c;
      g.beginPath(); g.moveTo(0, -h); g.lineTo(w, -h * .35); g.lineTo(w * .7, .32); g.lineTo(-w * .7, .32); g.lineTo(-w, -h * .35); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.55)";
      g.beginPath(); g.moveTo(0, -h); g.lineTo(w * .35, -h * .35); g.lineTo(0, .1); g.lineTo(-w * .25, -h * .3); g.closePath(); g.fill();
      g.restore();
    }
  }

  // ———————————————————————— 实体绘制 ————————————————————————
  function quadPath(g, a, b, c, d) {
    g.beginPath();
    g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]);
    g.closePath();
  }
  function limb(g, x1, y1, x2, y2, w, color) {
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = "round";
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  }

  function drawGiftImage(g, color, x, y, size, rot, alpha) {
    const img = imgs.gifts[color & 3];
    g.save();
    if (alpha != null) g.globalAlpha *= alpha;
    g.translate(x, y);
    if (rot) g.rotate(rot);
    if (img && img.complete && img.naturalWidth) {
      g.drawImage(img, -size / 2, -size / 2, size, size);
    } else {
      g.fillStyle = ["#d9433f", "#2f9a6b", "#3a6fb0", "#c73d86"][color & 3];
      rr(g, -size * .36, -size * .32, size * .72, size * .64, size * .08); g.fill();
      g.fillStyle = "#ffe08a";
      g.fillRect(-size * .06, -size * .32, size * .12, size * .64);
      g.fillRect(-size * .36, -size * .08, size * .72, size * .12);
    }
    g.restore();
  }

  function drawEntities(g, pal, now) {
    const list = [];
    for (const e of run.entities) {
      if ((e.type === "gift" || e.type === "power") && e.taken) continue;
      if (e.z > CFG.Z_FAR + 8) continue;
      list.push(e);
    }
    const santaVisible = run.mode === "ready" || run.mode === "countdown" || run.mode === "playing";
    if (santaVisible) list.push({ type: "santa", z: run.santaAhead });
    list.sort((a, b) => b.z - a.z);
    for (const e of list) {
      switch (e.type) {
        case "vehicle": drawVehicle(g, e, pal, now); break;
        case "low": drawLowObstacle(g, e, pal, now); break;
        case "high": drawHighObstacle(g, e, pal, now); break;
        case "tall": drawTallObstacle(g, e, pal, now); break;
        case "gift": drawGiftEntity(g, e, now); break;
        case "power": drawPowerEntity(g, e, now); break;
        case "santa": drawSantaAhead(g, pal, now); break;
        default: break;
      }
    }
  }

  function drawGiftEntity(g, e, now) {
    const pr = proj(e.z);
    const x = view.cx + (e.x + curveAt(e.z)) * view.laneW * pr.p;
    const u = view.laneW * pr.p;
    if (u < .8 || x < -60 || x > view.W + 60) return;
    const bob = Math.sin(now * 2.7 + e.seed) * .028;
    const cy = pr.y - (e.y + .2 + bob) * u;
    if (e.y > .12) {
      g.fillStyle = "rgba(8,14,30,.16)";
      g.beginPath(); g.ellipse(x, pr.y, u * .2, u * .05, 0, 0, TAU); g.fill();
    }
    const size = u * .46;
    drawGiftImage(g, e.color, x, cy, size, Math.sin(now * 1.9 + e.seed) * .07);
    const tw = Math.sin(now * 3.4 + e.seed * 1.9);
    if (tw > .45) {
      g.save();
      g.globalAlpha = (tw - .45) * 1.5;
      g.fillStyle = "#fff8dd";
      starPath(g, x + size * .25, cy - size * .24, size * .17, .3, 4, now * 1.5);
      g.fill();
      g.restore();
    }
  }

  function drawPowerEntity(g, e, now) {
    const pr = proj(e.z);
    const x = view.cx + (e.x + curveAt(e.z)) * view.laneW * pr.p;
    const u = view.laneW * pr.p;
    if (u < .8) return;
    const bob = Math.sin(now * 3.2 + e.seed) * .06;
    const cy = pr.y - (e.y + .12 + bob) * u;
    const r = u * .27;
    g.save();
    // 光晕
    const pulse = .55 + .25 * Math.sin(now * 5 + e.seed);
    const glow = g.createRadialGradient(x, cy, r * .2, x, cy, r * 2.4);
    glow.addColorStop(0, `rgba(255,228,140,${(.62 * pulse).toFixed(3)})`);
    glow.addColorStop(.55, "rgba(255,205,100,.2)");
    glow.addColorStop(1, "rgba(255,205,100,0)");
    g.fillStyle = glow;
    g.beginPath(); g.arc(x, cy, r * 2.4, 0, TAU); g.fill();
    // 旋转光芒
    g.save();
    g.translate(x, cy);
    g.rotate(now * 1.8);
    g.fillStyle = "rgba(255,236,170,.85)";
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.beginPath(); g.moveTo(r * 1.1, 0); g.lineTo(r * 1.85, -r * .18); g.lineTo(r * 1.85, r * .18); g.closePath(); g.fill();
    }
    g.restore();
    // 金色奖章
    const disc = g.createRadialGradient(x - r * .3, cy - r * .35, r * .1, x, cy, r);
    disc.addColorStop(0, "#fff7cf");
    disc.addColorStop(.55, "#ffd25e");
    disc.addColorStop(1, "#e29a2c");
    g.fillStyle = disc;
    g.beginPath(); g.arc(x, cy, r, 0, TAU); g.fill();
    g.strokeStyle = "#a86a18"; g.lineWidth = Math.max(1.2, r * .1);
    g.stroke();
    g.strokeStyle = "rgba(255,248,220,.8)"; g.lineWidth = Math.max(1, r * .06);
    g.beginPath(); g.arc(x, cy, r * .8, 0, TAU); g.stroke();
    g.fillStyle = "#8f2c24";
    g.font = `900 ${Math.round(r * 1.02)}px "Arial Black", "Microsoft YaHei", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("×2", x, cy + r * .05);
    // 环绕小星
    for (let i = 0; i < 3; i++) {
      const a = now * 2.4 + i * TAU / 3 + e.seed;
      g.fillStyle = "rgba(255,244,200,.9)";
      starPath(g, x + Math.cos(a) * r * 1.45, cy + Math.sin(a) * r * .75, r * .2, .32, 4, a);
      g.fill();
    }
    g.restore();
  }

  // —— 低矮障碍 ——
  function drawLowObstacle(g, o, pal, now) {
    const { x, y, u } = screenOf(o.lane, o.z);
    if (u < .8 || x < -120 || x > view.W + 120) return;
    g.save();
    g.translate(x, y);
    g.scale(u, u);
    g.fillStyle = "rgba(6,12,26,.22)";
    g.beginPath(); g.ellipse(0, .015, .4, .085, 0, 0, TAU); g.fill();
    switch (o.kind) {
      case "barrier": {
        g.fillStyle = "#38445e";
        rr(g, -.3, -.27, .075, .27, .02); g.fill();
        rr(g, .225, -.27, .075, .27, .02); g.fill();
        g.fillStyle = "#2b3650";
        rr(g, -.34, -.03, .16, .04, .02); g.fill();
        rr(g, .18, -.03, .16, .04, .02); g.fill();
        g.save();
        rr(g, -.4, -.36, .8, .17, .045); g.clip();
        g.fillStyle = "#fff5e8"; g.fillRect(-.4, -.36, .8, .17);
        g.fillStyle = "#e5474f";
        for (let i = -4; i < 5; i++) {
          g.beginPath();
          g.moveTo(-.4 + i * .2, -.36); g.lineTo(-.4 + i * .2 + .1, -.36);
          g.lineTo(-.4 + i * .2 + .16, -.19); g.lineTo(-.4 + i * .2 + .06, -.19);
          g.closePath(); g.fill();
        }
        g.restore();
        g.strokeStyle = "rgba(40,18,24,.5)"; g.lineWidth = .02;
        rr(g, -.4, -.36, .8, .17, .045); g.stroke();
        g.fillStyle = "#ffcf5a";
        g.beginPath(); g.arc(-.3, -.39, .045, 0, TAU); g.arc(.3, -.39, .045, 0, TAU); g.fill();
        g.fillStyle = "rgba(255,220,130,.28)";
        g.beginPath(); g.arc(-.3, -.39, .1, 0, TAU); g.arc(.3, -.39, .1, 0, TAU); g.fill();
        break;
      }
      case "cones": {
        const cones = [[-.22, .95], [.01, 1.15], [.22, .9]];
        for (const [cx, sc] of cones) {
          g.save();
          g.translate(cx, 0); g.scale(sc, sc);
          g.fillStyle = "#b84a1c";
          g.beginPath(); g.ellipse(0, -.005, .145, .04, 0, 0, TAU); g.fill();
          const cg = g.createLinearGradient(-.1, 0, .1, 0);
          cg.addColorStop(0, "#ff9a3d"); cg.addColorStop(1, "#f2731f");
          g.fillStyle = cg;
          g.beginPath();
          g.moveTo(-.115, -.01); g.lineTo(-.03, -.31); g.lineTo(.03, -.31); g.lineTo(.115, -.01);
          g.closePath(); g.fill();
          g.fillStyle = "#fff6ec";
          g.beginPath();
          g.moveTo(-.086, -.085); g.lineTo(-.063, -.16); g.lineTo(.063, -.16); g.lineTo(.086, -.085);
          g.closePath(); g.fill();
          g.fillStyle = "rgba(255,255,255,.3)";
          g.beginPath(); g.moveTo(-.03, -.31); g.lineTo(-.015, -.31); g.lineTo(-.045, -.01); g.lineTo(-.075, -.01); g.closePath(); g.fill();
          g.restore();
        }
        break;
      }
      case "crate": {
        const cg = g.createLinearGradient(0, -.35, 0, 0);
        cg.addColorStop(0, "#d79a58"); cg.addColorStop(1, "#b4763a");
        g.fillStyle = cg;
        rr(g, -.3, -.35, .6, .35, .035); g.fill();
        g.strokeStyle = "#8a5426"; g.lineWidth = .022;
        g.strokeRect(-.27, -.32, .54, .29);
        g.beginPath(); g.moveTo(-.27, -.03); g.lineTo(.27, -.32); g.stroke();
        g.fillStyle = "#e5474f";
        g.fillRect(-.04, -.35, .08, .35);
        g.fillStyle = "#ffe08a";
        g.fillRect(-.04, -.2, .08, .05);
        g.beginPath(); g.ellipse(-.07, -.36, .075, .045, -.4, 0, TAU); g.ellipse(.07, -.36, .075, .045, .4, 0, TAU); g.fill();
        break;
      }
      case "giftpile": {
        drawGiftImage(g, 0, -.17, -.17, .34, -.08);
        drawGiftImage(g, 1, .17, -.16, .32, .07);
        drawGiftImage(g, 2, 0, -.37, .3, .03);
        break;
      }
      case "snowman":
      default: {
        g.save(); g.translate(0, .02); g.scale(1.05, 1.05);
        const balls = [[0, -.16, .165], [0, -.37, .115]];
        for (const [bx, by, r] of balls) {
          const gr = g.createRadialGradient(bx - r * .3, by - r * .3, r * .1, bx, by, r);
          gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#c7dcf0");
          g.fillStyle = gr; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
        }
        g.fillStyle = "#e5484d";
        rr(g, -.095, -.3, .19, .05, .022); g.fill();
        g.fillRect(.025, -.3, .05, .12);
        g.fillStyle = "#26324a";
        g.fillRect(-.085, -.5, .17, .04); g.fillRect(-.06, -.6, .12, .11);
        g.beginPath(); g.arc(-.034, -.405, .014, 0, TAU); g.arc(.034, -.405, .014, 0, TAU); g.fill();
        g.fillStyle = "#f08a3c";
        g.beginPath(); g.moveTo(0, -.39); g.lineTo(.1, -.372); g.lineTo(0, -.36); g.closePath(); g.fill();
        g.strokeStyle = "#7a5031"; g.lineWidth = .024; g.lineCap = "round";
        g.beginPath(); g.moveTo(-.1, -.26); g.lineTo(-.25, -.34); g.moveTo(-.22, -.31); g.lineTo(-.26, -.39);
        g.moveTo(.1, -.26); g.lineTo(.25, -.34); g.moveTo(.22, -.31); g.lineTo(.26, -.39); g.stroke();
        g.restore();
        break;
      }
    }
    g.restore();
  }

  // —— 需要翻滚通过的横杆 ——
  function drawHighObstacle(g, o, pal, now) {
    const { x, y, u } = screenOf(o.lane, o.z);
    if (u < .8 || x < -140 || x > view.W + 140) return;
    g.save();
    g.translate(x, y);
    g.scale(u, u);
    const top = -.99, bottom = -CFG.HIGH_CLEAR; // -.78
    // 地面投影
    g.fillStyle = "rgba(6,12,26,.14)";
    g.beginPath(); g.ellipse(0, .015, .46, .07, 0, 0, TAU); g.fill();
    // posts
    const post = (px) => {
      g.fillStyle = "#fff6ea";
      rr(g, px - .036, top, .072, -top, .03); g.fill();
      g.save();
      rr(g, px - .036, top, .072, -top, .03); g.clip();
      g.fillStyle = o.kind === "icicle" ? "#7fc8ee" : "#e5474f";
      for (let i = 0; i < 9; i++) {
        const py = top + i * .13;
        g.beginPath();
        g.moveTo(px - .05, py); g.lineTo(px + .05, py - .05);
        g.lineTo(px + .05, py + .02); g.lineTo(px - .05, py + .07); g.closePath(); g.fill();
      }
      g.restore();
    };
    post(-.45); post(.45);
    if (o.kind === "candy") {
      g.fillStyle = "#fff6ea";
      rr(g, -.5, top + .06, 1, bottom - top - .08, .06); g.fill();
      g.save();
      rr(g, -.5, top + .06, 1, bottom - top - .08, .06); g.clip();
      g.fillStyle = "#e5474f";
      for (let i = -3; i < 10; i++) {
        g.beginPath();
        g.moveTo(-.55 + i * .16, top + .04); g.lineTo(-.55 + i * .16 + .075, top + .04);
        g.lineTo(-.55 + i * .16 + .16, bottom); g.lineTo(-.55 + i * .16 + .085, bottom);
        g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = "rgba(90,25,30,.45)"; g.lineWidth = .022;
      rr(g, -.5, top + .06, 1, bottom - top - .08, .06); g.stroke();
    } else if (o.kind === "icicle") {
      const gr = g.createLinearGradient(0, top, 0, bottom);
      gr.addColorStop(0, "#e8f8ff"); gr.addColorStop(1, "#8fd2f3");
      g.fillStyle = gr;
      rr(g, -.48, top + .02, .96, .16, .06); g.fill();
      g.strokeStyle = "rgba(40,100,150,.4)"; g.lineWidth = .02;
      rr(g, -.48, top + .02, .96, .16, .06); g.stroke();
      // 冰凌
      g.fillStyle = "#c4ecff";
      const ix = [-.37, -.24, -.1, .04, .17, .3, .39];
      ix.forEach((px, i) => {
        const len = .06 + ((i * 37) % 5) * .022;
        g.beginPath();
        g.moveTo(px - .055, bottom + .15); g.lineTo(px + .055, bottom + .15); g.lineTo(px, bottom + .15 - len);
        g.closePath(); g.fill();
      });
      // 积雪
      g.fillStyle = "#ffffff";
      for (let i = 0; i < 5; i++) {
        g.beginPath(); g.ellipse(-.36 + i * .18, top + .025, .115, .055, 0, 0, TAU); g.fill();
      }
    } else if (o.kind === "banner") {
      // 节日横幅
      g.fillStyle = "#c8323e";
      g.beginPath();
      g.moveTo(-.5, top + .03); g.lineTo(.5, top + .03); g.lineTo(.5, bottom - .02);
      g.quadraticCurveTo(.42, bottom + .05, .34, bottom - .02);
      g.quadraticCurveTo(.25, bottom + .05, .17, bottom - .02);
      g.quadraticCurveTo(.08, bottom + .05, 0, bottom - .02);
      g.quadraticCurveTo(-.08, bottom + .05, -.17, bottom - .02);
      g.quadraticCurveTo(-.25, bottom + .05, -.34, bottom - .02);
      g.quadraticCurveTo(-.42, bottom + .05, -.5, bottom - .02);
      g.closePath(); g.fill();
      g.fillStyle = "#ffe08a";
      g.fillRect(-.5, top + .03, 1, .035); g.fillRect(-.5, bottom - .075, 1, .03);
      g.save();
      g.fillStyle = "#fff5e6";
      starPath(g, 0, (top + bottom) / 2 - .01, .075, .45, 4, 0); g.fill();
      g.restore();
      g.fillStyle = "#ffd76a";
      g.beginPath(); g.arc(-.5, bottom - .01, .04, 0, TAU); g.arc(.5, bottom - .01, .04, 0, TAU); g.fill();
    } else {
      // 松枝花环
      g.fillStyle = "#1e6b4d";
      for (let i = 0; i <= 10; i++) {
        const px = -.46 + i * .092;
        g.beginPath(); g.arc(px, bottom + .02 + Math.sin(i * 1.4) * .025, .085, 0, TAU); g.fill();
      }
      g.fillStyle = "#2c8a63";
      for (let i = 0; i <= 8; i++) {
        const px = -.42 + i * .105;
        g.beginPath(); g.arc(px, bottom - .02 + Math.cos(i * 1.6) * .02, .06, 0, TAU); g.fill();
      }
      const lights = ["#ffd76a", "#ff7a6b", "#8fd8ff", "#ffe9b0"];
      for (let i = 0; i < 6; i++) {
        const px = -.4 + i * .16, ly = bottom + .03 + Math.sin(i * 1.4) * .02;
        g.fillStyle = lights[i % 4];
        g.beginPath(); g.arc(px, ly, .036, 0, TAU); g.fill();
        g.fillStyle = "rgba(255,225,150,.25)";
        g.beginPath(); g.arc(px, ly, .085, 0, TAU); g.fill();
      }
      // 垂挂彩球
      [[-.26, "#e5474f"], [0, "#ffd25e"], [.26, "#5aa8e8"]].forEach(([px, c]) => {
        g.strokeStyle = "#ffe08a"; g.lineWidth = .018;
        g.beginPath(); g.moveTo(px, bottom + .06); g.lineTo(px, bottom + .15); g.stroke();
        g.fillStyle = c;
        g.beginPath(); g.arc(px, bottom + .19, .055, 0, TAU); g.fill();
      });
    }
    // 向下的提示箭头（提示低头翻滚）
    g.fillStyle = "rgba(255,240,200,.95)";
    for (let k = 0; k < 2; k++) {
      const ay = (top + bottom) / 2 + .02 + k * .055;
      g.beginPath();
      g.moveTo(-.05, ay - .02); g.lineTo(0, ay + .025); g.lineTo(.05, ay - .02);
      g.lineTo(.05, ay - .005); g.lineTo(0, ay + .04); g.lineTo(-.05, ay - .005);
      g.closePath(); g.fill();
    }
    g.restore();
  }

  // —— 需要换道绕开的高障碍 ——
  function drawTallObstacle(g, o, pal, now) {
    const { x, y, u } = screenOf(o.lane, o.z);
    if (u < .8 || x < -160 || x > view.W + 160) return;
    g.save();
    g.translate(x, y);
    g.scale(u, u);
    g.fillStyle = "rgba(6,12,26,.24)";
    g.beginPath(); g.ellipse(0, .02, .46, .1, 0, 0, TAU); g.fill();
    switch (o.kind) {
      case "tower": {
        drawGiftImage(g, 0, -.02, -.33, .66, -.04);
        drawGiftImage(g, 1, .02, -.83, .52, .05);
        drawGiftImage(g, 2, -.01, -.26 - .52 - .24 - .22, .42, -.06);
        g.fillStyle = "#ffe08a";
        starPath(g, 0, -1.62, .14, .42, 4, now * .8); g.fill();
        g.fillStyle = "rgba(255,225,150,.3)";
        g.beginPath(); g.arc(0, -1.62, .28, 0, TAU); g.fill();
        break;
      }
      case "rock": {
        const gr = g.createLinearGradient(0, -1.15, 0, 0);
        gr.addColorStop(0, "#93a3bd"); gr.addColorStop(1, "#4f6082");
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-.36, 0); g.lineTo(-.3, -.5); g.lineTo(-.12, -1.05); g.lineTo(.1, -1.18);
        g.lineTo(.3, -.74); g.lineTo(.38, 0); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,.18)";
        g.beginPath(); g.moveTo(-.3, -.5); g.lineTo(-.12, -1.05); g.lineTo(.02, -.62); g.lineTo(-.14, -.34); g.closePath(); g.fill();
        g.fillStyle = "#f8fcff";
        g.beginPath();
        g.moveTo(-.25, -.62); g.quadraticCurveTo(-.18, -1.06, .08, -1.2); g.quadraticCurveTo(.14, -.98, .28, -.78);
        g.quadraticCurveTo(.12, -.82, .02, -.72); g.quadraticCurveTo(-.12, -.76, -.25, -.62);
        g.closePath(); g.fill();
        break;
      }
      case "snowpile": {
        const gr = g.createLinearGradient(0, -1.1, 0, 0);
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(1, "#bcd7ee");
        g.fillStyle = gr;
        g.beginPath();
        g.moveTo(-.4, 0); g.bezierCurveTo(-.34, -.5, -.18, -.88, 0, -1.08);
        g.bezierCurveTo(.2, -.9, .36, -.48, .42, 0); g.closePath(); g.fill();
        g.fillStyle = "rgba(140,180,225,.35)";
        g.beginPath(); g.ellipse(.1, -.28, .24, .16, .25, 0, TAU); g.fill();
        g.strokeStyle = "#ffffff"; g.lineWidth = .04; g.lineCap = "round";
        for (const [sx, sy, r] of [[-.16, -.55, .09], [.16, -.38, .07]]) {
          for (let i = 0; i < 3; i++) {
            const a = i * Math.PI / 3;
            g.beginPath(); g.moveTo(sx - Math.cos(a) * r, sy - Math.sin(a) * r); g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r); g.stroke();
          }
        }
        break;
      }
      case "tree":
      default: {
        // 花盆 + 圣诞树
        g.fillStyle = "#c8323e";
        g.beginPath(); g.moveTo(-.2, 0); g.lineTo(-.26, -.28); g.lineTo(.26, -.28); g.lineTo(.2, 0); g.closePath(); g.fill();
        g.fillStyle = "#ffe08a"; g.fillRect(-.26, -.3, .52, .06);
        g.fillStyle = "#7a4e2f"; g.fillRect(-.06, -.48, .12, .2);
        const tiers = [[.44, -.36, -1.0], [.35, -.8, -1.34], [.25, -1.16, -1.66]];
        tiers.forEach(([hw, by, ay], i) => {
          g.fillStyle = ["#1f7556", "#298763", "#31966e"][i];
          g.beginPath(); g.moveTo(-hw, by); g.lineTo(0, ay); g.lineTo(hw, by); g.closePath(); g.fill();
        });
        const dots = [["#e5474f", -.22, -.56], ["#ffd76a", .16, -.66], ["#8fd8ff", -.1, -.9], ["#ff7a6b", .17, -1.05], ["#ffd76a", -.05, -1.3], ["#e5474f", .04, -1.5]];
        for (const [c, dx, dy] of dots) { g.fillStyle = c; g.beginPath(); g.arc(dx, dy, .05, 0, TAU); g.fill(); }
        g.fillStyle = "#ffe08a";
        starPath(g, 0, -1.82, .13, .42, 4, 0); g.fill();
        g.fillStyle = "rgba(255,225,150,.25)";
        g.beginPath(); g.arc(0, -1.82, .26, 0, TAU); g.fill();
        break;
      }
    }
    g.restore();
  }

  // —— 车辆 ——
  function drawVehicle(g, v, pal, now) {
    if (v.z + v.length < -1.6) return;
    const zr = Math.max(v.z, -CFG.CAM * .58);
    const zf = Math.max(v.z + v.length, zr + .6);
    const pr = proj(zr), pf = proj(zf);
    const uR = view.laneW * pr.p, uF = view.laneW * pf.p;
    const xr = view.cx + (v.lane + curveAt(zr)) * view.laneW * pr.p;
    const xf = view.cx + (v.lane + curveAt(zf)) * view.laneW * pf.p;
    const yr = pr.y, yf = pf.y;
    if (Math.max(xr, xf) < -view.W * .4 || Math.min(xr, xf) > view.W * 1.4) return;
    const H = v.height, hw = .41;
    const conf = VEHICLES[v.kind];
    const base = toRgb(conf.color);
    const dark = shade(base, -.34), light = shade(base, .2);

    // 地面阴影
    g.fillStyle = "rgba(6,12,26,.22)";
    quadPath(g, [xr - hw * uR * 1.12, yr + 2], [xr + hw * uR * 1.12, yr + 2], [xf + hw * uF * 1.12, yf + 1], [xf - hw * uF * 1.12, yf + 1]);
    g.fill();

    // 朝向路中心的内侧面
    const side = v.lane === 0 ? 0 : -Math.sign(v.lane);
    if (side !== 0) {
      const xR = xr + side * hw * uR, xF = xf + side * hw * uF;
      g.fillStyle = rgbStr(dark);
      quadPath(g, [xR, yr], [xR, yr - H * uR], [xF, yf - H * uF], [xF, yf]);
      g.fill();
      if (v.kind !== "truck" && v.kind !== "plow") {
        const n = v.length > 7.5 ? 3 : 2;
        for (let i = 0; i < n; i++) {
          const t0 = .14 + i * (.72 / n) + .02, t1 = .14 + (i + .6) * (.72 / n);
          const zA = lerp(zr, zf, t0), zB = lerp(zr, zf, t1);
          const pA = proj(zA), pB = proj(zB);
          const xa = view.cx + (v.lane + side * hw + curveAt(zA)) * view.laneW * pA.p;
          const xb = view.cx + (v.lane + side * hw + curveAt(zB)) * view.laneW * pB.p;
          g.fillStyle = pal.lamp > .55 ? "rgba(255,214,130,.82)" : "rgba(26,50,90,.84)";
          g.beginPath();
          g.moveTo(xa, pA.y - H * pA.p * .84); g.lineTo(xb, pB.y - H * pB.p * .84);
          g.lineTo(xb, pB.y - H * pB.p * .5); g.lineTo(xa, pA.y - H * pA.p * .5);
          g.closePath(); g.fill();
        }
      }
    }

    // 车顶
    const rlT = [xr - hw * uR, yr - H * uR], rrT = [xr + hw * uR, yr - H * uR];
    const flT = [xf - hw * uF, yf - H * uF], frT = [xf + hw * uF, yf - H * uF];
    g.fillStyle = rgbStr(light);
    quadPath(g, rlT, rrT, frT, flT);
    g.fill();
    g.strokeStyle = "rgba(10,18,36,.32)"; g.lineWidth = Math.max(1, uR * .018); g.stroke();
    if (v.snowy) {
      const lerpPt = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
      const s1 = lerpPt(rlT, rrT, .08), s2 = lerpPt(rlT, rrT, .92), s3 = lerpPt(flT, frT, .92), s4 = lerpPt(flT, frT, .08);
      const f1 = lerpPt(s1, s4, .1), f2 = lerpPt(s2, s3, .1), f3 = lerpPt(s3, s2, .72), f4 = lerpPt(s4, s1, .72);
      g.fillStyle = "rgba(247,252,255,.95)";
      quadPath(g, f1, f2, f3, f4);
      g.fill();
    }

    // 车尾
    if (zr > -.72) drawVehicleRear(g, v, xr - hw * uR, yr - H * uR, hw * 2 * uR, H * uR, uR, pal, now, base, dark, light);

    // 车顶礼物
    if (v.roofGifts && v.roofGifts.length) {
      for (const rg of v.roofGifts) {
        if (rg.taken) continue;
        const gz = v.z + rg.t * v.length;
        if (gz < -3.4 || gz > 102) continue;
        const gp = proj(gz);
        const gu = view.laneW * gp.p;
        const gx2 = view.cx + (v.lane + curveAt(gz)) * view.laneW * gp.p;
        const bob = Math.sin(now * 2.8 + rg.ph) * .028;
        const gy2 = gp.y - (H + .2 + bob) * gu;
        drawGiftImage(g, rg.color, gx2, gy2, gu * .46, Math.sin(now * 1.7 + rg.ph) * .06);
      }
    }
  }

  function drawVehicleRear(g, v, x0, yTop, w, h, u, pal, now, base, dark, light) {
    const y0 = yTop + h; // 底边
    const kind = v.kind;
    const rad = Math.min(w, h) * .12;
    const X = f => x0 + w * f;
    const Y = f => yTop + h * f;
    const lineW = Math.max(1.2, u * .022);

    // 车尾底色
    rr(g, x0, yTop, w, h, rad);
    const gr = g.createLinearGradient(0, yTop, 0, y0);
    gr.addColorStop(0, rgbStr(light));
    gr.addColorStop(.55, rgbStr(base));
    gr.addColorStop(1, rgbStr(dark));
    g.fillStyle = gr;
    g.fill();

    g.save();
    rr(g, x0, yTop, w, h, rad);
    g.clip();

    const drawWindow = (fx, fy, fw, fh, r, frameCol) => {
      rr(g, X(fx), Y(fy), w * fw, h * fh, r * Math.min(w, h));
      if (frameCol) { g.fillStyle = frameCol; g.fill(); }
      rr(g, X(fx) + (frameCol ? w * .03 : 0), Y(fy) + (frameCol ? h * .05 : 0), w * fw - (frameCol ? w * .06 : 0), h * fh - (frameCol ? h * .1 : 0), r * Math.min(w, h) * .7);
      const wg = g.createLinearGradient(0, Y(fy), 0, Y(fy + fh));
      wg.addColorStop(0, "#3a66a6");
      wg.addColorStop(.55, "#23406e");
      wg.addColorStop(1, "#172c50");
      g.fillStyle = wg;
      g.fill();
      // 玻璃反光
      g.fillStyle = "rgba(255,255,255,.16)";
      g.beginPath();
      g.moveTo(X(fx + .1), Y(fy + fh)); g.lineTo(X(fx + fw * .42), Y(fy)); g.lineTo(X(fx + fw * .62), Y(fy)); g.lineTo(X(fx + fw * .3), Y(fy + fh));
      g.closePath(); g.fill();
    };
    const drawTail = (fx, fy, fw, fh) => {
      const lit = pal.lamp > .45;
      g.fillStyle = lit ? "#ff6a55" : "#d63c3c";
      rr(g, X(fx), Y(fy), w * fw, h * fh, Math.min(w, h) * .06);
      g.fill();
      g.fillStyle = lit ? "#ffd08a" : "#ff9d8a";
      rr(g, X(fx + .018), Y(fy + .015), w * (fw - .036), h * (fh * .36), Math.min(w, h) * .04);
      g.fill();
      if (lit) {
        const gx = X(fx + fw / 2), gy = Y(fy + fh / 2), gr2 = Math.max(w, h) * .36;
        const glow = g.createRadialGradient(gx, gy, 1, gx, gy, gr2);
        glow.addColorStop(0, `rgba(255,120,90,${(.42 * pal.lamp).toFixed(3)})`);
        glow.addColorStop(1, "rgba(255,120,90,0)");
        g.fillStyle = glow;
        g.beginPath(); g.arc(gx, gy, gr2, 0, TAU); g.fill();
      }
    };
    const drawBumper = (col) => {
      g.fillStyle = col || "#2c3550";
      rr(g, X(.03), Y(.845), w * .94, h * .14, Math.min(w, h) * .06);
      g.fill();
      g.fillStyle = "rgba(255,255,255,.14)";
      rr(g, X(.06), Y(.86), w * .88, h * .04, 2);
      g.fill();
    };
    const drawPlate = () => {
      g.fillStyle = "#f6f1df";
      rr(g, X(.38), Y(.79), w * .24, h * .085, Math.min(w, h) * .03);
      g.fill();
      g.fillStyle = "rgba(40,45,70,.55)";
      for (let i = 0; i < 4; i++) g.fillRect(X(.41 + i * .05), Y(.815), w * .03, h * .035);
    };

    if (kind === "bus") {
      drawWindow(.12, .13, .76, .37, .14);
      g.fillStyle = "rgba(25,32,52,.72)";
      g.fillRect(X(0), Y(.575), w, h * .055);
      g.fillStyle = "#f9e6b0";
      g.fillRect(X(.36), Y(.075), w * .28, h * .07);
      drawTail(.055, .68, .11, .09);
      drawTail(.835, .68, .11, .09);
      drawBumper("#2a3048");
      drawPlate();
    } else if (kind === "taxi") {
      drawWindow(.17, .15, .66, .36, .16);
      // 棋盘格腰线
      const rows = 2, cols = 10;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          g.fillStyle = (r + c) % 2 === 0 ? "#23283d" : "#fff8ea";
          g.fillRect(X(.02 + c * .096), Y(.6 + r * .085), w * .096, h * .085);
        }
      }
      drawTail(.05, .76, .12, .08);
      drawTail(.83, .76, .12, .08);
      drawBumper("#2d3348");
      drawPlate();
    } else if (kind === "van") {
      drawWindow(.2, .16, .6, .33, .18);
      // 礼物丝带
      g.fillStyle = "#ffe08a";
      g.fillRect(X(.44), Y(0), w * .12, h);
      g.fillRect(X(0), Y(.62), w, h * .11);
      drawTail(.05, .72, .11, .09);
      drawTail(.84, .72, .11, .09);
      drawBumper("#2a3350");
    } else if (kind === "truck") {
      // 货厢双开门
      g.fillStyle = rgbStr(shade(base, -.08));
      rr(g, X(.07), Y(.09), w * .86, h * .73, Math.min(w, h) * .06); g.fill();
      g.strokeStyle = "rgba(60,28,10,.45)"; g.lineWidth = lineW * .8;
      rr(g, X(.07), Y(.09), w * .86, h * .73, Math.min(w, h) * .06); g.stroke();
      g.beginPath(); g.moveTo(X(.5), Y(.1)); g.lineTo(X(.5), Y(.81)); g.stroke();
      // 车厢上的礼物徽标
      const em = Math.min(w * .34, h * .42);
      drawGiftImage(g, v.id % 4, X(.5), Y(.42), em, 0, .96);
      drawTail(.045, .76, .1, .1);
      drawTail(.855, .76, .1, .1);
      drawBumper("#2b3045");
      drawPlate();
    } else if (kind === "train") {
      // 两扇奶油边车窗
      drawWindow(.1, .18, .34, .32, .14, "#fff2d8");
      drawWindow(.56, .18, .34, .32, .14, "#fff2d8");
      g.fillStyle = "#ffe08a";
      g.fillRect(X(0), Y(.57), w, h * .04);
      // 警示条纹
      g.fillStyle = "#ffd25e";
      g.fillRect(X(0), Y(.66), w, h * .09);
      g.fillStyle = "#2b2f45";
      for (let i = -1; i < 8; i++) {
        g.beginPath();
        g.moveTo(X(i * .14), Y(.75)); g.lineTo(X(i * .14 + .07), Y(.66)); g.lineTo(X(i * .14 + .12), Y(.66)); g.lineTo(X(i * .14 + .05), Y(.75));
        g.closePath(); g.fill();
      }
      drawTail(.05, .79, .09, .1);
      drawTail(.86, .79, .09, .1);
      // 车钩
      g.fillStyle = "#2a2f45";
      g.fillRect(X(.42), Y(.9), w * .16, h * .12);
      drawBumper("#272c42");
    } else if (kind === "plow") {
      drawWindow(.2, .14, .6, .32, .16);
      drawTail(.05, .56, .11, .09);
      drawTail(.84, .56, .11, .09);
      g.fillStyle = "#2a3048";
      rr(g, X(.06), Y(.74), w * .88, h * .1, 3); g.fill();
    } else {
      // sleigh 雪橇车
      drawWindow(.22, .16, .56, .31, .2, "#ffe9b0");
      g.fillStyle = "#ffe08a";
      g.fillRect(X(0), Y(.56), w, h * .045);
      g.fillRect(X(0), Y(.8), w, h * .055);
      // 金色蝴蝶结
      g.beginPath();
      g.ellipse(X(.42), Y(.1), w * .11, h * .08, -.4, 0, TAU);
      g.ellipse(X(.58), Y(.1), w * .11, h * .08, .4, 0, TAU);
      g.fill();
      g.beginPath(); g.arc(X(.5), Y(.1), w * .055, 0, TAU); g.fill();
      drawTail(.055, .68, .1, .09);
      drawTail(.845, .68, .1, .09);
      drawBumper("#274a3e");
    }

    // 高光与描边
    g.fillStyle = "rgba(255,255,255,.16)";
    g.fillRect(x0, yTop, w * .05, h);
    g.restore();

    rr(g, x0, yTop, w, h, rad);
    g.strokeStyle = "rgba(12,20,40,.55)";
    g.lineWidth = lineW;
    g.stroke();

    // 出租车顶灯 / 扫雪车铲刀 伸出车体
    if (kind === "taxi") {
      g.fillStyle = "#fff3cd";
      rr(g, X(.33), yTop - h * .17, w * .34, h * .17, rad * .5); g.fill();
      g.strokeStyle = "rgba(70,45,10,.5)"; g.lineWidth = lineW * .7; g.stroke();
      g.fillStyle = "#8f2c24";
      g.fillRect(X(.4), yTop - h * .1, w * .2, h * .045);
    } else if (kind === "van" || kind === "sleigh") {
      g.fillStyle = "#ffe08a";
      g.beginPath();
      g.ellipse(X(.34), yTop - h * .035, w * .12, h * .085, -.45, 0, TAU);
      g.ellipse(X(.66), yTop - h * .035, w * .12, h * .085, .45, 0, TAU);
      g.fill();
      g.beginPath(); g.arc(X(.5), yTop - h * .03, w * .06, 0, TAU); g.fill();
    } else if (kind === "plow") {
      // 黄色扫雪铲
      g.save();
      const bladeTop = y0 - h * .28, bladeBot = y0 + h * .05;
      g.beginPath();
      g.moveTo(x0 - w * .1, bladeBot); g.lineTo(x0 + w * .06, bladeTop); g.lineTo(x0 + w * .94, bladeTop); g.lineTo(x0 + w * 1.1, bladeBot);
      g.closePath();
      const bg = g.createLinearGradient(0, bladeTop, 0, bladeBot);
      bg.addColorStop(0, "#ffd45c"); bg.addColorStop(1, "#e29a22");
      g.fillStyle = bg; g.fill();
      g.save(); g.clip();
      g.fillStyle = "#2c3046";
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.moveTo(x0 - w * .1 + i * w * .15, bladeBot); g.lineTo(x0 - w * .1 + i * w * .15 + w * .07, bladeTop);
        g.lineTo(x0 - w * .1 + i * w * .15 + w * .12, bladeTop); g.lineTo(x0 - w * .1 + i * w * .15 + w * .05, bladeBot);
        g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = "rgba(40,25,10,.55)"; g.lineWidth = lineW;
      g.beginPath();
      g.moveTo(x0 - w * .1, bladeBot); g.lineTo(x0 + w * .06, bladeTop); g.lineTo(x0 + w * .94, bladeTop); g.lineTo(x0 + w * 1.1, bladeBot); g.closePath();
      g.stroke();
      g.restore();
    }
  }

  // —— 远处的圣诞老人 ——
  function drawSantaAhead(g, pal, now) {
    const z = run.santaAhead;
    const wx = Math.sin(run.traveled * .045 + .8) * .76;
    const pr = proj(z);
    const u = view.laneW * pr.p;
    if (u < 1) return;
    const x = view.cx + (wx + curveAt(z)) * view.laneW * pr.p;
    const hop = Math.abs(Math.sin(run.traveled * .23)) * .14 * u;
    const y = pr.y;
    g.save();
    // 影子
    g.fillStyle = "rgba(6,12,26,.24)";
    g.beginPath(); g.ellipse(x, y, u * .3, u * .075, 0, 0, TAU); g.fill();
    const s = u * 1.04 / 100;
    const phase = run.traveled * .35;
    const lookBack = (run.time % 3.6) > 3.1;
    g.translate(x, y - hop - 50 * s);
    g.scale(s, s);
    paintSantaBack(g, now, phase, lookBack);
    g.restore();

    // 头顶名字与金色小箭头（倒计时大数字落下时先隐藏，避免叠字）
    if (run.mode === "countdown") return;
    const labelY = y - hop - u * 1.36;
    const fontSize = clamp(view.W * .028, 10, 13);
    g.save();
    g.font = `700 ${fontSize}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    const text = "圣诞老人";
    const tw = g.measureText(text).width;
    const pillW = tw + fontSize * 1.25, pillH = fontSize * 1.75;
    g.fillStyle = "rgba(8,22,44,.62)";
    rr(g, x - pillW / 2, labelY - pillH - 6, pillW, pillH, pillH / 2);
    g.fill();
    g.fillStyle = "#ffe4a6";
    g.fillText(text, x, labelY - pillH / 2 - 5);
    const ay = labelY + 2 + Math.sin(now * 5) * 2;
    g.fillStyle = "#ffd76a";
    g.beginPath(); g.moveTo(x - fontSize * .42, ay - fontSize * .3); g.lineTo(x + fontSize * .42, ay - fontSize * .3); g.lineTo(x, ay + fontSize * .28); g.closePath(); g.fill();
    g.restore();
  }

  function paintSantaBack(g, now, phase, lookBack) {
    const sw = Math.sin(phase);
    // 腿与靴子
    for (const side of [-1, 1]) {
      const lift = Math.max(0, side * sw) * 6;
      g.fillStyle = "#2a1c1a";
      rr(g, side * 10 - 7, 37 - lift, 14, 13, 5); g.fill();
      g.fillStyle = "#b52333";
      rr(g, side * 10 - 6, 29 - lift, 12, 11, 4); g.fill();
    }
    const bob = Math.abs(sw) * 2.6;
    g.save();
    g.translate(0, -bob);
    // 礼物袋
    g.save();
    g.translate(-22, -8 + Math.sin(phase) * 1.4);
    g.rotate(-.28);
    g.fillStyle = "#8f5626";
    g.beginPath(); g.ellipse(0, 0, 15, 19, 0, 0, TAU); g.fill();
    g.fillStyle = "#b9793f";
    g.beginPath(); g.ellipse(-2, -2, 12.5, 16, 0, 0, TAU); g.fill();
    g.fillStyle = "#c98a4e";
    rr(g, -5, -3, 9, 9, 1.5); g.fill();
    g.strokeStyle = "#5f3617"; g.lineWidth = 3; g.lineCap = "round";
    g.beginPath(); g.moveTo(-7, -17); g.quadraticCurveTo(-12, -22, -9, -26); g.stroke();
    g.save(); g.rotate(-.15);
    g.fillStyle = "#e5484d"; rr(g, -4, -31, 13, 12, 2.5); g.fill();
    g.fillStyle = "#ffe08a"; g.fillRect(1, -31, 3, 12); g.fillRect(-4, -26.5, 13, 3);
    g.restore();
    g.save(); g.translate(9, -23); g.rotate(.25);
    g.fillStyle = "#2f9a6b"; rr(g, -6, -7, 12, 11, 2.5); g.fill();
    g.fillStyle = "#ffe08a"; g.fillRect(-1.2, -7, 2.4, 11); g.fillRect(-6, -2.6, 12, 2.4);
    g.restore();
    g.restore();
    // 外套
    const coat = g.createLinearGradient(0, -18, 0, 36);
    coat.addColorStop(0, "#ef5a54"); coat.addColorStop(1, "#b52433");
    g.fillStyle = coat;
    g.beginPath(); g.ellipse(0, 9, 25, 24, 0, 0, TAU); g.fill();
    g.fillStyle = "#fff7ee";
    rr(g, -24, 26, 48, 10, 5); g.fill();
    for (const x of [-20, -10, 0, 10, 20]) { g.beginPath(); g.arc(x, 36, 4.6, 0, TAU); g.fill(); }
    g.fillStyle = "rgba(35,24,24,.85)";
    g.fillRect(-25, 10, 50, 7);
    // 右臂
    const swing = Math.sin(phase + Math.PI) * 4;
    limb(g, 21, -8, 32 + swing, 8 - swing * .6, 9.5, "#d63d42");
    g.fillStyle = "#fff7ee"; g.beginPath(); g.arc(32 + swing, 9 - swing * .6, 5, 0, TAU); g.fill();
    g.fillStyle = "#b52433"; g.beginPath(); g.arc(34 + swing, 11 - swing * .6, 5, 0, TAU); g.fill();
    // 头与胡子
    g.fillStyle = "#f6c49c";
    g.beginPath(); g.arc(0, -25, 12.5, 0, TAU); g.fill();
    g.fillStyle = "#f8f3ea";
    g.beginPath(); g.arc(-11, -19, 6, 0, TAU); g.arc(11, -19, 6, 0, TAU); g.fill();
    // 帽子
    g.fillStyle = "#fff7ee";
    rr(g, -15, -37, 30, 8.5, 4.2); g.fill();
    const hat = g.createLinearGradient(-10, -50, 14, -34);
    hat.addColorStop(0, "#f05a54"); hat.addColorStop(1, "#c02031");
    g.fillStyle = hat;
    g.beginPath();
    g.moveTo(-14, -33);
    g.bezierCurveTo(-12, -44, -1, -52, 10, -50);
    g.bezierCurveTo(20, -48, 23, -41, 29, -38);
    g.bezierCurveTo(27, -30, 19, -30, 13, -33);
    g.bezierCurveTo(4, -36, -6, -34, -14, -33);
    g.closePath(); g.fill();
    g.fillStyle = "#fff7ee";
    g.beginPath(); g.arc(29, -36, 5.6, 0, TAU); g.fill();
    if (lookBack) {
      g.fillStyle = "#f8cda6";
      g.beginPath(); g.arc(8, -24, 9, 0, TAU); g.fill();
      g.fillStyle = "#ff8c7e";
      g.beginPath(); g.arc(15, -24, 3.4, 0, TAU); g.fill();
      g.fillStyle = "#2a1a14";
      g.beginPath(); g.arc(10, -27.5, 1.8, 0, TAU); g.fill();
      g.strokeStyle = "#fff7ee"; g.lineWidth = 2; g.lineCap = "round";
      g.beginPath(); g.moveTo(6.5, -31); g.lineTo(13, -31.5); g.stroke();
      g.fillStyle = "#f8f3ea";
      g.beginPath(); g.arc(11, -17.5, 5.2, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,120,110,.55)";
      g.beginPath(); g.arc(11, -22, 2.4, 0, TAU); g.fill();
    }
    g.restore();
  }

  // —— 操控角色（原版开场贴纸 + 可动双腿，脚尖完整长在腿上） ——
  // deg：绕髋关节旋转角度（canvas 正角 = 顺时针，脚尖朝左）；lift：整条腿沿腿轴收进身体的高度（贴图像素），用来抬脚迈步
  function drawRigLeg(g, img, hx, hy, deg, lift) {
    if (!img || !img.complete || !img.naturalWidth) return;
    if (!deg && !lift) { g.drawImage(img, -240, -556); return; }
    g.save();
    g.translate(hx - 240, hy - 556);
    g.rotate(deg * DEG);
    if (lift) g.translate(0, -lift);
    g.drawImage(img, -hx, -hy);
    g.restore();
  }

  function drawFriendFigure(g, x, groundY, size, pose) {
    if (!imgs.body || !imgs.body.complete || !imgs.body.naturalWidth) return;
    const k = size / 560;
    const roll = pose.roll || 0;
    g.save();
    g.translate(x, groundY - (pose.lift || 0));
    g.scale(k, k);
    if (Math.abs(roll) > .001) {
      const q = (pose.rollScale || 1) * (pose.scaleAll || 1);
      const ext = 240 * Math.abs(Math.sin(roll)) + 280 * Math.abs(Math.cos(roll));
      g.translate(0, -q * ext);
      g.rotate(roll);
      g.scale(q * (pose.sx || 1), q * (pose.sy || 1));
      g.translate(0, 276);
    } else {
      const cy = -276;
      g.translate(0, cy);
      g.rotate(pose.tilt || 0);
      g.scale((pose.sx || 1) * (pose.scaleAll || 1), (pose.sy || 1) * (pose.scaleAll || 1));
      g.translate(0, -cy);
    }
    if (pose.alpha != null) g.globalAlpha *= pose.alpha;
    drawRigLeg(g, imgs.legL, 204, 486, pose.legL || 0, pose.liftL || 0);
    drawRigLeg(g, imgs.legR, 283, 486, pose.legR || 0, pose.liftR || 0);
    g.drawImage(imgs.body, -240, -556);
    g.restore();
  }

  // 左右腿交替迈步：哪条腿抬起，哪条腿就朝身体中间摆进来并整条腿收短（脚尖跟着抬起），另一条腿踩地略微外撇；
  // 两腿不再像钟摆一样同时内收/外撇，脚尖（完整脚掌贴图）随腿一起抬起、前摆、落地。
  function stepLegs(s, swing, outBias, stepLift) {
    const cL = Math.max(0, s), cR = Math.max(0, -s);
    return {
      legL: -cL * swing + outBias * (1 - cL),
      legR: cR * swing - outBias * (1 - cR),
      liftL: cL * stepLift,
      liftR: cR * stepLift,
    };
  }

  function runnerPose(now) {
    const p = player;
    let legL = 0, legR = 0, liftL = 0, liftR = 0, tilt = 0, roll = 0, rollScale = 1, lift = 0, sx = 1, sy = 1, alpha = 1;
    const idle = run.mode === "ready" || run.mode === "countdown";
    if (idle) {
      const legs = stepLegs(Math.sin(p.phase), 9, 4, 9);
      legL = legs.legL; legR = legs.legR; liftL = legs.liftL; liftR = legs.liftR;
      tilt = Math.sin(p.phase * .5) * .022;
      lift = Math.abs(Math.sin(p.phase)) * view.charH * .012;
    } else if (p.sliding > 0) {
      const prog = 1 - p.sliding / CFG.SLIDE_TIME;
      roll = prog * TAU;
      rollScale = CFG.SLIDE_SCALE;
      legL = -14; legR = 14; liftL = 12; liftR = 12;
    } else if (!p.grounded) {
      const t = p.jumpT;
      legL = -24 - Math.sin(t * 18) * 5;
      legR = 22 + Math.sin(t * 18) * 5;
      liftL = 18; liftR = 16;
      tilt = (p.vy > 0 ? -.1 : .1) + Math.sin(t * 18) * .03;
      sx = 1 + clamp(p.vy * .012, -.06, .075);
      sy = 1 - clamp(p.vy * .012, -.06, .075);
    } else {
      const legs = stepLegs(Math.sin(p.phase), 32, 6, 26);
      legL = legs.legL; legR = legs.legR; liftL = legs.liftL; liftR = legs.liftR;
      lift = Math.abs(Math.sin(p.phase * 2)) * view.charH * .02;
      tilt = Math.sin(p.phase * 2) * .028;
    }
    if (!idle) {
      const dx = p.targetX - p.x;
      tilt += clamp(dx * .3, -.24, .24);
    }
    if (p.squash > 0) {
      const q = Math.sin((1 - p.squash / .2) * Math.PI);
      sy *= 1 - .16 * q; sx *= 1 + .12 * q;
    }
    if (p.crashT > 0) {
      const q = 1 - p.crashT / .56;
      const wob = Math.sin(q * Math.PI * 3.4) * (1 - q) * .34;
      tilt += wob;
      roll = wob * .55;
      legL = -Math.abs(Math.sin(q * 30)) * 28;
      legR = Math.abs(Math.cos(q * 30)) * 28;
      liftL = Math.abs(Math.sin(q * 30)) * 16;
      liftR = Math.abs(Math.cos(q * 30)) * 16;
    }
    if (p.invuln > 0 && p.crashT <= 0 && run.mode === "playing") {
      alpha = Math.floor(now * 14) % 2 === 0 ? .45 : 1;
    }
    return { legL, legR, liftL, liftR, tilt, roll, rollScale, lift, sx, sy, alpha };
  }

  function drawPlayer(g, now, pal) {
    const p = player;
    const sx = view.cx + p.x * view.laneW;
    const floorY = p.onRoof && p.roofRef ? p.y : 0;
    const groundScreenY = view.baseY - p.y * view.laneW;
    // 影子
    const hgt = Math.max(0, p.y - floorY);
    const shrink = 1 / (1 + hgt * 1.1);
    g.fillStyle = `rgba(5,10,24,${(.3 * shrink).toFixed(3)})`;
    g.beginPath();
    g.ellipse(sx, groundScreenY, view.charH * .36 * shrink, view.charH * .09 * shrink, 0, 0, TAU);
    g.fill();

    // ×2 金色光环
    if (run.x2 > 0) {
      const cyG = view.baseY - p.y * view.laneW - view.charH * .5;
      const pulse = .7 + .3 * Math.sin(now * 6);
      const gr = g.createRadialGradient(sx, cyG, view.charH * .1, sx, cyG, view.charH * .85);
      gr.addColorStop(0, `rgba(255,226,130,${(.42 * pulse).toFixed(3)})`);
      gr.addColorStop(.6, "rgba(255,200,90,.16)");
      gr.addColorStop(1, "rgba(255,200,90,0)");
      g.fillStyle = gr;
      g.beginPath(); g.arc(sx, cyG, view.charH * .85, 0, TAU); g.fill();
    }

    const pose = runnerPose(now);
    drawFriendFigure(g, sx, groundScreenY, view.charH, pose);

    // 转晕的小星星
    if (p.crashT > 0.08) {
      const cyH = groundScreenY - view.charH * 1.08;
      for (let i = 0; i < 3; i++) {
        const a = now * 9 + i * TAU / 3;
        g.fillStyle = "#ffe27a";
        starPath(g, sx + Math.cos(a) * view.charH * .3, cyH + Math.sin(a) * view.charH * .07, view.charH * .06, .42, 4, a);
        g.fill();
      }
    }
  }

  // —— 粒子与特效 ——
  function drawFxLayer(g) {
    for (const p of fx) {
      const k = clamp(p.life / p.max, 0, 1);
      if (p.kind === "puff") {
        g.fillStyle = `rgba(255,255,255,${(.42 * k).toFixed(3)})`;
        g.beginPath(); g.arc(p.x, p.y, (p.size || 8) * (1.3 - k * .4), 0, TAU); g.fill();
      } else if (p.kind === "star") {
        g.save();
        g.globalAlpha = k;
        g.fillStyle = p.color || "#ffe27a";
        starPath(g, p.x, p.y, (p.size || 8) * (.7 + k * .4), .36, 4, p.rot || 0);
        g.fill();
        g.restore();
      } else if (p.kind === "ring") {
        g.save();
        g.globalAlpha = k * .6;
        g.strokeStyle = p.color || "#ffe6a0";
        g.lineWidth = Math.max(1.4, (p.size || 20) * .055);
        g.beginPath(); g.arc(p.x, p.y, Math.max(1, p.size || 10), 0, TAU); g.stroke();
        g.restore();
      } else if (p.kind === "confetti") {
        g.save();
        g.globalAlpha = Math.min(1, k * 2);
        g.translate(p.x, p.y);
        g.rotate(p.rot || 0);
        g.fillStyle = p.color || "#ffd76a";
        g.fillRect(-(p.size || 6) * .5, -(p.size || 6) * .3, p.size || 6, (p.size || 6) * .6);
        g.restore();
      }
    }
    // 文字最后画，保证清晰
    for (const p of fx) {
      if (p.kind !== "text") continue;
      const k = clamp(p.life / p.max, 0, 1);
      const rise = (1 - k) * 46;
      const pop = k > .85 ? 1 + (k - .85) * 2.2 : 1;
      g.save();
      g.globalAlpha = Math.min(1, k * 2.4);
      g.translate(p.x, p.y - 16 - rise);
      g.scale(pop, pop);
      g.font = `800 ${p.size || 15}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.lineWidth = 4; g.strokeStyle = "rgba(8,20,40,.72)"; g.lineJoin = "round";
      g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color || "#fff4d0";
      g.fillText(p.text, 0, 0);
      g.restore();
    }
  }

  function drawSnowfall(g, snowAmt) {
    if (snowAmt < .03) return;
    const { W, H } = view;
    const big = W > 700 ? 1.55 : 1;
    g.save();
    g.fillStyle = "#ffffff";
    for (const f of snowflakes) {
      const x = f.x * W, y = f.y * H;
      g.globalAlpha = clamp(snowAmt * (.4 + (f.r / 3.2) * .5), 0, .92);
      g.beginPath(); g.arc(x, y, f.r * big, 0, TAU); g.fill();
    }
    g.restore();
  }

  // ———————————————————————— 跑酷画面渲染 ————————————————————————
  function renderRunner(now, dt) {
    if (!g) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.W, view.H);
    const time = run.mode === "ready" || run.mode === "countdown" ? 0 : run.time;
    const pal = getPalette(time);
    drawSkyAndFar(g, pal, now, time);
    drawGround(g, pal);
    drawRoad(g, pal);

    // 镜头抖动只作用于世界层
    let shx = 0, shy = 0;
    if (run.shake > 0) {
      const k = run.shake / .45;
      shx = Math.sin(now * 83) * 7 * k * (view.W / 390);
      shy = Math.cos(now * 71) * 5 * k * (view.W / 390);
    }
    g.save();
    g.translate(shx, shy);
    drawScenery(g, pal);
    drawEntities(g, pal, now);
    drawPlayer(g, now, pal);
    drawFxLayer(g);
    g.restore();

    drawSnowfall(g, pal.snow);
    // 撞击红闪
    if (run.hitFlash > 0) {
      const a = clamp(run.hitFlash, 0, 1);
      const flash = g.createRadialGradient(view.W / 2, view.H * .6, view.H * .2, view.W / 2, view.H * .6, view.H * .75);
      flash.addColorStop(0, "rgba(255,70,70,0)");
      flash.addColorStop(1, `rgba(255,60,60,${(.36 * a).toFixed(3)})`);
      g.fillStyle = flash;
      g.fillRect(0, 0, view.W, view.H);
    }
  }

  // ———————————————————————— 抓到圣诞老人 · 过场 ————————————————————————
  function catchLayout() {
    const W = view.W, H = view.H, portrait = view.portrait;
    const shortLandscape = !portrait && H < 600;
    const groundY = H * (shortLandscape ? .8 : portrait ? .69 : .77);
    const sf = shortLandscape
      ? clamp(H * .52, 170, 250)
      : portrait
        ? clamp(Math.min(H * .26, W * .45), 150, 250)
        : clamp(Math.min(H * .4, W * .21), 190, 320);
    const ss = sf * .94;
    // 横屏时结算面板停在右侧，角色整体偏左一些，保证两个人都在面板左边完整可见
    const xs = W * (shortLandscape ? .38 : portrait ? .645 : .46);
    const xf = xs - .54 * ss - .45 * sf;
    return {
      W, H, portrait, shortLandscape, groundY, sf, ss, xs, xf,
      treeX: W * (shortLandscape ? .62 : portrait ? .83 : .64),
      treeH: shortLandscape ? H * .56 : portrait ? H * .4 : H * .5,
    };
  }

  function paintSantaFront(g, o) {
    const mood = o.mood || "tired";
    const phase = o.phase || 0;
    // 靴子与裤腿
    const legL = mood === "run" ? Math.max(0, Math.sin(phase)) * 8 : 0;
    const legR = mood === "run" ? Math.max(0, -Math.sin(phase)) * 8 : 0;
    g.fillStyle = "#241a19";
    rr(g, -21, 37 - legL, 17, 13, 5.5); g.fill();
    rr(g, 4, 37 - legR, 17, 13, 5.5); g.fill();
    g.fillStyle = "rgba(255,255,255,.16)";
    rr(g, -19, 38 - legL, 13, 3, 1.5); g.fill();
    rr(g, 6, 38 - legR, 13, 3, 1.5); g.fill();
    g.fillStyle = "#c22b39";
    rr(g, -19, 28 - legL, 14, 12, 4); g.fill();
    rr(g, 5, 28 - legR, 14, 12, 4); g.fill();

    // 外套
    const coat = g.createLinearGradient(0, -16, 0, 38);
    coat.addColorStop(0, "#f06359"); coat.addColorStop(.55, "#db3f45"); coat.addColorStop(1, "#b32434");
    g.fillStyle = coat;
    g.beginPath(); g.ellipse(0, 9, 27, 26, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(80,15,25,.35)"; g.lineWidth = 1.2; g.stroke();
    // 底部白毛边
    g.fillStyle = "#fff8ef";
    rr(g, -25, 27, 50, 11, 5.5); g.fill();
    for (const fx2 of [-20, -10, 0, 10, 20]) { g.beginPath(); g.arc(fx2, 37.5, 4.8, 0, TAU); g.fill(); }
    // 腰带
    g.fillStyle = "#2b2020";
    g.fillRect(-26.5, 11, 53, 8.5);
    g.fillStyle = "#f6c957";
    rr(g, -8, 9.5, 16, 11.5, 2.8); g.fill();
    g.strokeStyle = "#a87822"; g.lineWidth = 1.3; rr(g, -8, 9.5, 16, 11.5, 2.8); g.stroke();
    g.fillStyle = "#2b2020";
    rr(g, -4.5, 12.5, 9, 5.5, 1.2); g.fill();
    g.fillStyle = "#fff3dd";
    g.beginPath(); g.arc(0, 0, 2.1, 0, TAU); g.arc(0, -7, 2.1, 0, TAU); g.fill();

    // 手臂（ang 为正表示向上抬起）
    const armR = o.armR != null ? o.armR : (mood === "run" ? Math.sin(phase + 2) * .5 + .35 : 0);
    const armL = o.armL != null ? o.armL : (mood === "run" ? -Math.sin(phase + 2) * .5 + .3 : 0);
    const drawArm = (sx, sy, ang, side) => {
      const len = 21, baseA = 1.15;
      const a = side > 0 ? baseA - ang : Math.PI - baseA + ang;
      const hx = sx + Math.cos(a) * len, hy = sy + Math.sin(a) * len;
      g.strokeStyle = "#d63d42"; g.lineWidth = 10.5; g.lineCap = "round";
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = "#fff8ef"; g.beginPath(); g.arc(lerp(sx, hx, .82), lerp(sy, hy, .82), 5.2, 0, TAU); g.fill();
      g.fillStyle = "#c22535"; g.beginPath(); g.arc(hx, hy, 5.6, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.arc(hx - 1.5, hy - 1.8, 2, 0, TAU); g.fill();
    };
    drawArm(-22, -6, armL, -1);
    drawArm(22, -6, armR, 1);

    // 头
    g.fillStyle = "#f8caa4";
    g.beginPath(); g.arc(0, -24, 14, 0, TAU); g.fill();
    // 胡子
    g.fillStyle = "#fcf8f1";
    const beard = [[0, -10, 15.5], [-11, -15, 9.5], [11, -15, 9.5], [-5.5, -16.5, 9], [5.5, -16.5, 9], [-14, -9, 7], [14, -9, 7]];
    for (const [bx, by, br] of beard) { g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); }
    // 腮红
    g.fillStyle = "rgba(255,118,108,.5)";
    g.beginPath(); g.arc(-10.5, -17, 3.6, 0, TAU); g.arc(10.5, -17, 3.6, 0, TAU); g.fill();
    // 眼睛
    if (mood === "ko") {
      g.strokeStyle = "#2a1a14"; g.lineWidth = 2; g.lineCap = "round";
      for (const ex of [-5.8, 5.8]) {
        g.beginPath(); g.moveTo(ex - 3, -29.5); g.lineTo(ex + 3, -24.5); g.moveTo(ex + 3, -29.5); g.lineTo(ex - 3, -24.5); g.stroke();
      }
    } else if (mood === "run") {
      for (const ex of [-5.8, 5.8]) {
        g.fillStyle = "#ffffff"; g.beginPath(); g.arc(ex, -27.5, 3.4, 0, TAU); g.fill();
        g.fillStyle = "#2a1a14"; g.beginPath(); g.arc(ex + 1.1, -27.6, 1.8, 0, TAU); g.fill();
      }
      g.strokeStyle = "#fcf8f1"; g.lineWidth = 2.2; g.lineCap = "round";
      g.beginPath(); g.moveTo(-10, -33); g.lineTo(-4, -34.5); g.moveTo(4, -34.5); g.lineTo(10, -33); g.stroke();
    } else {
      g.strokeStyle = "#2a1a14"; g.lineWidth = 2; g.lineCap = "round";
      g.beginPath();
      g.moveTo(-9, -27.5); g.quadraticCurveTo(-5.8, -24.5, -2.6, -27.5);
      g.moveTo(2.6, -27.5); g.quadraticCurveTo(5.8, -24.5, 9, -27.5); g.stroke();
      g.strokeStyle = "#fcf8f1"; g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(-10.5, -33); g.quadraticCurveTo(-6, -35, -2.5, -33);
      g.moveTo(10.5, -33); g.quadraticCurveTo(6, -35, 2.5, -33); g.stroke();
    }
    // 鼻子
    const nose = g.createRadialGradient(-1.8, -23, .5, 0, -21, 6);
    nose.addColorStop(0, "#ffb0a2"); nose.addColorStop(1, "#e77469");
    g.fillStyle = nose;
    g.beginPath(); g.arc(0, -21, 5.8, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.35)";
    g.beginPath(); g.arc(-2, -23, 1.8, 0, TAU); g.fill();
    // 八字胡
    g.fillStyle = "#fffaf3";
    g.beginPath();
    g.ellipse(-5.2, -17.6, 6, 3.3, .35, 0, TAU); g.ellipse(5.2, -17.6, 6, 3.3, -.35, 0, TAU); g.fill();
    // 嘴
    if (mood === "ko") {
      g.fillStyle = "#5c1f24";
      g.beginPath(); g.ellipse(1.2, -10.2, 4.6, 3.2, .15, 0, TAU); g.fill();
      g.fillStyle = "#ff8fa0";
      rr(g, 4.4, -11.5, 5.2, 8.2, 2.6); g.fill();
      g.strokeStyle = "rgba(150,40,55,.45)"; g.lineWidth = .8;
      g.beginPath(); g.moveTo(7, -11); g.lineTo(7, -4.5); g.stroke();
    } else if (mood === "run") {
      g.fillStyle = "#5c1f24";
      g.beginPath(); g.ellipse(0, -11.2, 4.8, 3.8, 0, 0, TAU); g.fill();
      g.fillStyle = "#ff8fa0";
      g.beginPath(); g.ellipse(0, -9.4, 3.4, 2.2, 0, 0, TAU); g.fill();
    } else {
      g.fillStyle = "#5c1f24";
      g.beginPath(); g.ellipse(0, -11, 4, 3, 0, 0, TAU); g.fill();
    }
    // 圣诞帽
    g.save();
    g.translate(0, -35);
    g.rotate(o.hatSway || 0);
    g.translate(0, 35);
    g.fillStyle = "#fff8ef";
    rr(g, -19, -38.5, 38, 9.5, 4.8); g.fill();
    const hat = g.createLinearGradient(-12, -52, 20, -32);
    hat.addColorStop(0, "#f4635a"); hat.addColorStop(.6, "#dd3a41"); hat.addColorStop(1, "#b91f30");
    g.fillStyle = hat;
    g.beginPath();
    g.moveTo(-17, -33.5);
    g.bezierCurveTo(-15, -45, -4, -53, 8, -51.5);
    g.bezierCurveTo(20, -50, 26, -42, 34, -37);
    g.bezierCurveTo(32, -28, 22, -28.5, 15, -33);
    g.bezierCurveTo(5, -37, -7, -35, -17, -33.5);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(110,18,26,.35)"; g.lineWidth = 1; g.stroke();
    g.fillStyle = "rgba(255,255,255,.7)";
    rr(g, -17, -37.5, 34, 2.6, 1.3); g.fill();
    const pom = g.createRadialGradient(32, -36, 1, 34, -33.5, 7.5);
    pom.addColorStop(0, "#ffffff"); pom.addColorStop(1, "#e3ddd2");
    g.fillStyle = pom;
    g.beginPath(); g.arc(34, -33.5, 7, 0, TAU); g.fill();
    g.restore();
  }

  function drawBigTree(g, x, baseY, th, now) {
    const u = th / 3.05;
    g.save();
    g.translate(x, baseY);
    const halo = g.createRadialGradient(0, -1.7 * u, .1 * u, 0, -1.7 * u, 2.5 * u);
    halo.addColorStop(0, "rgba(255,224,150,.28)");
    halo.addColorStop(1, "rgba(255,224,150,0)");
    g.fillStyle = halo;
    g.beginPath(); g.arc(0, -1.7 * u, 2.5 * u, 0, TAU); g.fill();
    // 树干
    g.fillStyle = "#6b4526";
    rr(g, -.14 * u, -.34 * u, .28 * u, .4 * u, .05 * u); g.fill();
    const tiers = [[1.0, -.22, -1.24], [.83, -.86, -1.74], [.64, -1.4, -2.18], [.45, -1.88, -2.62]];
    tiers.forEach(([hw, by, ay], i) => {
      g.fillStyle = ["#155d45", "#1a6b50", "#1f7b5b", "#258a66"][i];
      g.beginPath(); g.moveTo(-hw * u, by * u); g.lineTo(0, ay * u); g.lineTo(hw * u, by * u); g.closePath(); g.fill();
      g.fillStyle = "rgba(224,242,255,.5)";
      g.beginPath();
      g.moveTo(-hw * u * .62, by * u - .02 * u);
      g.quadraticCurveTo(0, by * u - .14 * u, hw * u * .62, by * u - .02 * u);
      g.lineTo(0, ay * u + (by - ay) * u * .42);
      g.closePath(); g.fill();
    });
    // 彩灯
    const cols = ["#ffd76a", "#ff6a6a", "#7fd4ff", "#ffe9b0", "#ff8ad0", "#8ff0a8"];
    let idx = 0;
    tiers.forEach(([hw, by, ay], ti) => {
      for (let k = 0; k < 6; k++) {
        const side = k % 2 === 0 ? -1 : 1;
        const t = .15 + Math.floor(k / 2) * .26 + ti * .04;
        const px = side * hw * u * (1 - t) * .92;
        const py = lerp(by, ay, t) * u + .03 * u;
        const c = cols[idx % cols.length];
        const tw = .55 + .45 * Math.sin(now * 2.2 + idx * 1.3);
        g.fillStyle = c;
        g.globalAlpha = .65 + .35 * tw;
        g.beginPath(); g.arc(px, py, .07 * u, 0, TAU); g.fill();
        g.globalAlpha = .22 * tw;
        g.beginPath(); g.arc(px, py, .17 * u, 0, TAU); g.fill();
        g.globalAlpha = 1;
        idx++;
      }
    });
    // 顶部星星
    const sy = -2.98 * u;
    const sg = g.createRadialGradient(0, sy, 1, 0, sy, .6 * u);
    sg.addColorStop(0, "rgba(255,238,170,.85)");
    sg.addColorStop(1, "rgba(255,220,130,0)");
    g.fillStyle = sg;
    g.beginPath(); g.arc(0, sy, .6 * u, 0, TAU); g.fill();
    g.fillStyle = "#ffe58f";
    starPath(g, 0, sy, .24 * u, .42, 5, Math.sin(now * .6) * .12);
    g.fill();
    // 树底雪堆
    g.fillStyle = "rgba(246,251,255,.96)";
    g.beginPath(); g.ellipse(0, 2, 1.05 * u, .18 * u, 0, 0, TAU); g.fill();
    g.restore();
  }

  function drawCatchBackdrop(g, now, L) {
    const A = ensureBgAssets();
    const { W, H, groundY: gy } = L;
    // 夜空
    const sky = g.createLinearGradient(0, 0, 0, gy + 10);
    sky.addColorStop(0, "#06122e");
    sky.addColorStop(.42, "#1b2a64");
    sky.addColorStop(.72, "#743c88");
    sky.addColorStop(.9, "#d76a86");
    sky.addColorStop(1, "#ffb07a");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, gy + 12);
    // 星星
    for (const s of A.stars) {
      const sy = s.y * gy * 2.1;
      if (sy > gy * .72) continue;
      const a = (.45 + .55 * Math.abs(Math.sin(now * 1.2 + s.ph))) * (1 - sy / (gy * .8));
      g.fillStyle = `rgba(255,247,230,${clamp(a, 0, 1).toFixed(3)})`;
      g.beginPath(); g.arc(s.x * W, sy, s.r, 0, TAU); g.fill();
    }
    // 极光
    g.save();
    g.globalCompositeOperation = "lighter";
    g.lineCap = "round";
    for (let b = 0; b < 3; b++) {
      const yBase = gy * (.14 + b * .12);
      const grad = g.createLinearGradient(0, 0, W, 0);
      if (b === 0) {
        grad.addColorStop(0, "rgba(70,255,190,0)"); grad.addColorStop(.3, "rgba(86,255,196,.42)");
        grad.addColorStop(.68, "rgba(120,160,255,.32)"); grad.addColorStop(1, "rgba(190,120,255,0)");
      } else if (b === 1) {
        grad.addColorStop(0, "rgba(255,130,190,0)"); grad.addColorStop(.42, "rgba(255,138,196,.3)");
        grad.addColorStop(.8, "rgba(130,200,255,.26)"); grad.addColorStop(1, "rgba(130,200,255,0)");
      } else {
        grad.addColorStop(0, "rgba(190,130,255,0)"); grad.addColorStop(.5, "rgba(170,130,255,.26)"); grad.addColorStop(1, "rgba(90,220,255,0)");
      }
      g.strokeStyle = grad;
      g.globalAlpha = b === 0 ? .9 : .6;
      g.lineWidth = H * (.034 + b * .012);
      g.beginPath();
      for (let x = -20; x <= W + 28; x += 22) {
        const y = yBase + Math.sin(x * .007 + now * .22 + b * 1.6) * gy * .08 + Math.sin(x * .015 - now * .16 + b) * gy * .036;
        if (x <= -20) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.restore();
    // 月亮（横屏时挪到两段对白气泡之间的上方，避免和气泡叠在一起）
    const mx = W * (L.shortLandscape ? .47 : .2), my = gy * (L.shortLandscape ? .22 : .27);
    const mr = Math.max(20, Math.min(W, H) * .045);
    const mg = g.createRadialGradient(mx, my, mr * .4, mx, my, mr * 4.4);
    mg.addColorStop(0, "rgba(230,240,255,.5)"); mg.addColorStop(.4, "rgba(200,220,255,.16)"); mg.addColorStop(1, "rgba(200,220,255,0)");
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, mr * 4.4, 0, TAU); g.fill();
    const moon = g.createRadialGradient(mx - mr * .3, my - mr * .3, mr * .1, mx, my, mr);
    moon.addColorStop(0, "#ffffff"); moon.addColorStop(1, "#dfeaff");
    g.fillStyle = moon; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    g.fillStyle = "rgba(160,185,225,.35)";
    g.beginPath(); g.arc(mx - mr * .28, my - mr * .15, mr * .2, 0, TAU); g.arc(mx + mr * .25, my + mr * .18, mr * .15, 0, TAU); g.fill();

    // 远处松林剪影
    const pines = [
      [.04, 1.0], [.12, .72], [.3, .56], [.38, .8], [.52, .6], [.6, .74], [.97, .9], [.9, .62], [.68, .5],
    ];
    g.fillStyle = "#13254c";
    for (const [px, sc] of pines) {
      const h = L.sf * .85 * sc, x = px * W, base = gy + 2;
      for (let t = 0; t < 3; t++) {
        const w = h * (.32 - t * .06), yTop = base - h * (.38 + t * .28), yBot = base - h * (.08 + t * .28);
        g.beginPath(); g.moveTo(x - w, yBot); g.lineTo(x, yTop); g.lineTo(x + w, yBot); g.closePath(); g.fill();
      }
      g.fillStyle = "rgba(220,235,255,.16)";
      g.beginPath(); g.moveTo(x - h * .12, base - h * .62); g.lineTo(x, base - h * .95); g.lineTo(x + h * .1, base - h * .62); g.closePath(); g.fill();
      g.fillStyle = "#13254c";
    }

    // 雪地
    const ground = g.createLinearGradient(0, gy - 6, 0, H);
    ground.addColorStop(0, "#cfdff8");
    ground.addColorStop(.28, "#e3eeff");
    ground.addColorStop(.7, "#eef6ff");
    ground.addColorStop(1, "#f8fbff");
    g.fillStyle = ground;
    g.beginPath();
    g.moveTo(0, gy + 6);
    g.quadraticCurveTo(W * .25, gy - 8, W * .5, gy + 2);
    g.quadraticCurveTo(W * .78, gy + 10, W, gy - 4);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    // 雪地阴影
    g.fillStyle = "rgba(120,160,220,.18)";
    g.beginPath(); g.ellipse(L.xs - 18 * L.sf / 100, gy + 8, L.sf * .62, L.sf * .075, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(L.xf, gy + 6, L.sf * .36, L.sf * .05, 0, 0, TAU); g.fill();

    // 远处小屋（左侧 + 右侧）
    const hs = L.portrait ? L.sf * .5 : 118;
    g.save(); g.translate(W * .13, gy + hs * .04); g.scale(hs, hs); scHouse(g, { h3: .1 }, "aurora", { lamp: 1 }); g.restore();
    g.save(); g.translate(W * .99, gy + hs * .04); g.scale(hs * .82, hs * .82); scHouse(g, { h3: .45 }, "town", { lamp: 1 }); g.restore();

    // 大圣诞树
    drawBigTree(g, L.treeX, gy + 14, L.treeH, now);

    // 路灯
    const lu = L.sf * .72;
    const lampLeft = L.shortLandscape ? .25 : L.portrait ? .43 : .37;
    g.save(); g.translate(W * lampLeft, gy + 4); g.scale(lu, lu); scLamp(g, { glow: 1, snow: false }); g.restore();
    g.save(); g.translate(W * (L.portrait ? .985 : .845), gy + 4); g.scale(lu * .92, lu * .92); scLamp(g, { glow: 1, snow: true }); g.restore();

    // 前景：雪堆与小松树、散落的小礼物，让等待面板出现前的地面不空旷
    g.save();
    g.fillStyle = "rgba(255,255,255,.82)";
    g.beginPath(); g.ellipse(W * .06, H * .985, W * .28, H * .055, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(W * .95, H * 1.0, W * .32, H * .065, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(118,152,214,.16)";
    g.beginPath(); g.ellipse(W * .15, H * .992, W * .17, H * .026, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(W * .86, H * 1.0, W * .2, H * .028, 0, 0, TAU); g.fill();
    const fgU = L.sf * .62;
    g.save(); g.translate(-fgU * .18, gy + fgU * .42); g.scale(fgU, fgU); scPine(g, { snow: true, lit: false, glow: false }); g.restore();
    g.save(); g.translate(W + fgU * .2, gy + fgU * .34); g.scale(fgU * .9, fgU * .9); scPine(g, { snow: true, lit: true, glow: false }); g.restore();
    // 前景礼物（落在雪里的几份）
    const fg = L.sf;
    drawGiftImage(g, 2, W * .36, gy + fg * .2, fg * .17, -.2);
    drawGiftImage(g, 1, W * .47, gy + fg * .26, fg * .15, .15);
    drawGiftImage(g, 0, W * .7, gy + fg * .24, fg * .16, .1);
    drawGiftImage(g, 3, W * .58, gy + fg * .3, fg * .19, -.12);
    g.restore();
  }

  function drawCatchSack(g, ct, L, now) {
    const s = L.ss / 100;
    const ground = L.groundY;
    const flyStart = .95, flyEnd = 1.38;
    const runDist = Math.min(L.W * .07, 70);
    const p0x = L.xs - 28 * s, p0y = ground - 58 * s;
    const landX = L.xs - 60 * s, landY = ground - 14 * s;
    let x, y, rot;
    if (ct < flyStart) {
      const sp = easeOutCubic(ct / flyStart);
      const bob = Math.abs(Math.sin(ct * 16)) * 4 * s;
      x = lerp(L.xs - runDist, L.xs, sp) - 28 * s;
      y = p0y - bob;
      rot = -.28 + Math.sin(ct * 16) * .08;
    } else if (ct < flyEnd) {
      const p = (ct - flyStart) / (flyEnd - flyStart);
      x = lerp(p0x, landX, easeOutCubic(p));
      y = lerp(p0y, landY, p) - Math.sin(p * Math.PI) * 64 * s;
      rot = lerp(-.28, 1.3, easeOutCubic(p));
    } else {
      const t = ct - flyEnd;
      x = landX; y = landY;
      rot = 1.3 + Math.exp(-t * 6) * Math.sin(t * 17) * .1;
    }
    g.save();
    g.fillStyle = "rgba(62,92,152,.26)";
    g.beginPath(); g.ellipse(x, ground + 3, 30 * s, 7 * s, 0, 0, TAU); g.fill();
    g.translate(x, y); g.rotate(rot); g.scale(s, s);
    const bg = g.createLinearGradient(-20, -20, 20, 20);
    bg.addColorStop(0, "#c98d50"); bg.addColorStop(1, "#8a5225");
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(-25, 4); g.bezierCurveTo(-29, -18, -12, -25, 0, -21);
    g.bezierCurveTo(14, -25, 29, -14, 27, 4);
    g.bezierCurveTo(26, 18, 12, 25, 0, 23);
    g.bezierCurveTo(-14, 25, -26, 18, -25, 4); g.closePath(); g.fill();
    g.strokeStyle = "rgba(70,35,10,.4)"; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = "#a86a34";
    g.beginPath(); g.ellipse(-2, -19, 11, 6, -.25, 0, TAU); g.fill();
    g.strokeStyle = "#5f3617"; g.lineWidth = 3; g.lineCap = "round";
    g.beginPath(); g.moveTo(-10, -19); g.quadraticCurveTo(-2, -14, 7, -19); g.stroke();
    g.fillStyle = "#d49a5c"; rr(g, 4, -4, 11, 10, 2); g.fill();
    g.strokeStyle = "rgba(70,35,10,.45)"; g.lineWidth = 1; g.setLineDash([2.2, 2]);
    rr(g, 4, -4, 11, 10, 2); g.stroke(); g.setLineDash([]);
    g.restore();

    // 洒落的礼物
    const spill = [
      [-1.15, .16, .26, 2, -.5, 0, 1.0], [-0.62, .12, .2, 1, .4, .05, .8], [-1.55, .1, .2, 3, .8, .1, 1.2],
      [-.28, .08, .17, 0, -.3, .08, .7], [.28, .2, .22, 2, .5, .14, .9], [-1.9, .18, .22, 0, 1.0, .16, 1.1],
      [.66, .1, .2, 1, -.6, .2, .8],
    ];
    for (let i = 0; i < spill.length; i++) {
      const [dx, dz, sz, color, r, delay, spin] = spill[i];
      const startT = 1.02 + delay;
      const p = clamp((ct - startT) / .55, 0, 1);
      if (p <= 0) continue;
      const size = sz * L.sf;
      const tx = landX + dx * L.sf;
      const ty = ground - size * .34 + (1 - ez(dz)) * 4;
      const sx0 = landX + 4 * s, sy0 = landY - 2 * s;
      const e = easeOutCubic(p);
      const gx = lerp(sx0, tx, e);
      const gy2 = lerp(sy0, ty, e) - Math.sin(p * Math.PI) * 58 * s;
      drawGiftImage(g, color, gx, gy2, size, r * p + (1 - p) * spin * 1.6);
    }
  }
  function ez(v) { return v; }

  function drawCatchSanta(g, ct, L, now) {
    const s = L.ss / 100;
    const ground = L.groundY;
    const runDist = Math.min(L.W * .07, 70);
    const fallStart = .95, fallEnd = 1.42;
    let x, cy, rot, mood, scale = 1, hopY = 0;
    if (ct < fallStart) {
      const p = ct / fallStart;
      x = lerp(L.xs - runDist, L.xs, easeOutCubic(p));
      const bob = Math.abs(Math.sin(ct * 16)) * 4 * s;
      cy = ground - 50 * s - bob;
      rot = .09 + Math.sin(ct * 15) * .05;
      mood = "run";
    } else if (ct < fallEnd) {
      const p = (ct - fallStart) / (fallEnd - fallStart);
      const fp = p * p;
      x = L.xs;
      rot = lerp(.09, 1.52, fp);
      scale = lerp(1, .92, p);
      cy = lerp(ground - 50 * s, ground - 40 * s * .92, fp);
      mood = "ko";
    } else {
      const t = ct - fallEnd;
      const b = Math.exp(-t * 5.5) * Math.abs(Math.sin(t * 17)) * 5 * s;
      x = L.xs;
      rot = 1.52 + Math.exp(-t * 6) * Math.sin(t * 18) * .045;
      scale = .92;
      cy = ground - 40 * s * .92 - b;
      hopY = b;
      mood = "ko";
    }
    // 影子
    g.fillStyle = "rgba(70,100,165,.26)";
    g.beginPath();
    if (ct < fallStart) g.ellipse(x, ground + 1, 27 * s, 7 * s, 0, 0, TAU);
    else g.ellipse(L.xs + 6 * s, ground + 3, 54 * s * scale, 10 * s, 0, 0, TAU);
    g.fill();

    // 摔倒时扬起的雪尘
    const tFall = ct - fallEnd;
    if (tFall > 0 && tFall < .6) {
      const k = 1 - tFall / .6;
      g.fillStyle = `rgba(255,255,255,${(.5 * k).toFixed(3)})`;
      for (let i = 0; i < 5; i++) {
        const px = L.xs - 10 * s + i * 13 * s;
        g.beginPath(); g.arc(px, ground - 2 + Math.sin(i * 2) * 3, (5 + tFall * 16) * s * .55, 0, TAU); g.fill();
      }
    }
    // 躺倒后轻轻起伏的肚子（在人物坐标里通过轻微缩放呈现）
    const breathe = ct > fallEnd ? 1 + Math.sin((ct - fallEnd) * 2.4) * .015 : 1;
    g.save();
    g.translate(x, cy);
    g.rotate(rot);
    g.scale(s * scale, s * scale * breathe);
    let armR = null;
    if (ct > 2.35 && ct < 3.25) {
      // 无力地抬一下手又垂下去
      const rp = clamp((ct - 2.35) / .9, 0, 1);
      armR = Math.sin(rp * Math.PI) * .9;
    } else if (ct >= 3.25) {
      armR = Math.max(0, Math.sin((ct - 3.25) * 1.5) * .12);
    }
    paintSantaFront(g, {
      mood, phase: ct * 16, armR: armR == null ? (mood === "ko" ? .05 : undefined) : armR,
      armL: mood === "ko" ? -.28 : undefined,
      hatSway: mood === "ko" ? Math.sin(ct * 3.1) * .03 : Math.sin(ct * 15) * .06,
      ct,
    });
    g.restore();

    // 跑步时甩出的汗珠
    if (ct < fallStart + .1) {
      for (let i = 0; i < 4; i++) {
        const life = (now * 1.7 + i * .25) % 1;
        const px = x - 8 * s - life * 34 * s - i * 4 * s;
        const py = ground - 82 * s - Math.sin(life * Math.PI) * 16 * s + i * 6 * s;
        g.fillStyle = `rgba(196,236,255,${((1 - life) * .9).toFixed(3)})`;
        g.beginPath(); g.ellipse(px, py, 2.6 * s * .8, 4.2 * s * .8, -.5, 0, TAU); g.fill();
      }
    }
    // 躺倒后的头晕星星与呼出的白气
    if (ct >= fallEnd) {
      const hx = L.xs + 30 * s, hy = ground - 80 * s - hopY * .3;
      for (let i = 0; i < 3; i++) {
        const a = now * 3.2 + i * TAU / 3;
        g.fillStyle = i === 1 ? "#fff3b8" : "#ffd76a";
        starPath(g, hx + Math.cos(a) * 20 * s * .9, hy + Math.sin(a) * 6 * s * .9, 7 * s * .8, .4, 5, a);
        g.fill();
      }
      // Zzz
      for (let i = 0; i < 2; i++) {
        const zp = ((ct * .45 + i * .5) % 1);
        g.save();
        g.globalAlpha = Math.sin(zp * Math.PI) * .8;
        g.fillStyle = "#eaf4ff";
        g.font = `700 ${(11 + i * 4) * s}px Georgia, serif`;
        g.fillText("z", hx + 20 * s + zp * 16 * s, hy - 8 * s - zp * 22 * s);
        g.restore();
      }
    }
  }

  function drawCatchFriend(g, ct, L, now) {
    const start = 1.42, stop = 2.48;
    if (ct < start) return;
    const ground = L.groundY;
    let fxX, pose, shadowK = 1;
    if (ct < stop) {
      const p = (ct - start) / (stop - start);
      fxX = lerp(-L.sf * .6, L.xf, easeOutCubic(p));
      const ph = ct * 21;
      const legs = stepLegs(Math.sin(ph), 32, 5, 24);
      pose = {
        legL: legs.legL, legR: legs.legR, liftL: legs.liftL, liftR: legs.liftR,
        tilt: lerp(.2, .06, p), lift: Math.abs(Math.cos(ph)) * L.sf * .035, sx: 1, sy: 1,
      };
    } else {
      const t = ct - stop;
      fxX = L.xf;
      // 停稳一屁股站稳 → 开心地跳两下 → 站在圣诞老人旁边
      const j1 = Math.sin(clamp((t - .08) / .34, 0, 1) * Math.PI);
      const j2 = Math.sin(clamp((t - .46) / .3, 0, 1) * Math.PI);
      const hop = (j1 * .075 + j2 * .05) * L.sf;
      const b = Math.sin(t * 2.4) * .012;
      pose = {
        legL: 8 + j1 * 22 + j2 * 10, legR: -8 - j1 * 16 - j2 * 8,
        tilt: .03 + (1 - clamp(t / .22, 0, 1)) * -.1, lift: hop, sx: 1, sy: 1 + b, alpha: 1,
      };
      if (t < .2) {
        const q = Math.sin(t / .2 * Math.PI);
        pose.sy = 1 - .13 * q; pose.sx = 1 + .1 * q; pose.lift = 0;
      }
      shadowK = 1 / (1 + hop / L.sf * 2.2);
    }
    // 影子
    g.fillStyle = `rgba(62,92,152,${(.28 * shadowK).toFixed(3)})`;
    g.beginPath(); g.ellipse(fxX, ground + 2, L.sf * .34 * shadowK, L.sf * .075 * shadowK, 0, 0, TAU); g.fill();
    // 奔跑速度线
    if (ct < stop - .12) {
      g.save();
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineCap = "round";
      for (let i = 0; i < 4; i++) {
        const ly = ground - L.sf * (.2 + i * .2);
        const len = L.sf * (.22 + (i % 2) * .12);
        const lx = fxX - L.sf * (.42 + (i % 3) * .05) - ((now * 2.4 + i * .3) % 1) * 12;
        g.lineWidth = Math.max(1.5, L.sf * .016);
        g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx - len, ly); g.stroke();
      }
      g.restore();
    }
    drawFriendFigure(g, fxX, ground, L.sf, pose);
    // 站定后身边的闪光
    if (ct >= stop) {
      const t = ct - stop;
      for (let i = 0; i < 3; i++) {
        const a = t * 2.4 + i * TAU / 3;
        const tw = .5 + .5 * Math.sin(now * 6 + i * 2);
        g.save();
        g.globalAlpha = .5 + tw * .5;
        g.fillStyle = i % 2 ? "#ffe58f" : "#ffffff";
        starPath(g, fxX + Math.cos(a) * L.sf * .5, ground - L.sf * (.62 + Math.sin(a * 1.3) * .26), L.sf * .05, .34, 4, a);
        g.fill();
        g.restore();
      }
    }
  }

  function drawBubble(g, x, y, lines, opts = {}) {
    const fs = opts.size || clamp(view.W * .033, 11.5, 16);
    g.save();
    const pop = opts.pop == null ? 1 : Math.max(.001, easeOutBack(clamp(opts.pop, 0, 1)));
    g.translate(x, y);
    g.scale(pop, pop);
    g.font = `700 ${fs}px "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    const arr = Array.isArray(lines) ? lines : [lines];
    let maxW = 0;
    for (const ln of arr) maxW = Math.max(maxW, g.measureText(ln).width);
    const padX = fs * .8, lh = fs * 1.3, padY = fs * .52;
    const w = maxW + padX * 2, h = arr.length * lh + padY * 2 - fs * .22;
    const dir = opts.tail === "left" ? -1 : 1;
    const tall = opts.tailDir === "up" ? -1 : 1;
    g.fillStyle = "rgba(8,16,40,.3)";
    rr(g, -w / 2 + 2, -h / 2 + 4, w, h, fs * .95); g.fill();
    g.fillStyle = opts.bg || "#fffaf0";
    rr(g, -w / 2, -h / 2, w, h, fs * .95); g.fill();
    g.strokeStyle = opts.stroke || "rgba(70,40,30,.28)";
    g.lineWidth = Math.max(1.2, fs * .1);
    g.stroke();
    const tx = dir * w * .2, ty = tall > 0 ? h / 2 : -h / 2;
    g.beginPath();
    g.moveTo(tx - fs * .4, ty - tall * 1.5);
    g.lineTo(tx + dir * fs * .1, ty + tall * fs * .74);
    g.lineTo(tx + fs * .46, ty - tall * 1.5);
    g.closePath();
    g.fillStyle = opts.bg || "#fffaf0"; g.fill();
    g.strokeStyle = opts.stroke || "rgba(70,40,30,.28)";
    g.beginPath();
    g.moveTo(tx - fs * .4, ty); g.lineTo(tx + dir * fs * .1, ty + tall * fs * .74); g.lineTo(tx + fs * .46, ty); g.stroke();
    g.fillStyle = opts.color || "#5a2420";
    arr.forEach((ln, i) => g.fillText(ln, 0, -h / 2 + padY + lh * (i + .5) - fs * .14));
    g.restore();
  }

  function drawCatchBubbles(g, ct, L, now) {
    const s = L.ss / 100;
    // 圣诞老人：跑的时候喊累
    if (ct > .22 && ct < 1.02) {
      const p = (ct - .22) / .25;
      drawBubble(g, L.xs - Math.min(L.W * .07, 70) + 2 * s, L.groundY - 96 * s, "呼…呼…", { pop: p, tail: "right", tailDir: "down", size: clamp(L.sf * .105, 11.5, 16) });
    }
    // 摔倒瞬间的感叹
    if (ct > .96 && ct < 1.6) {
      const p = (ct - .96) / .22;
      const out = clamp((1.6 - ct) / .2, 0, 1);
      g.save(); g.globalAlpha = out;
      drawBubble(g, L.xs + 8 * s, L.groundY - 92 * s, "！", { pop: p, tail: "left", tailDir: "down", size: clamp(L.sf * .16, 14, 22), bg: "#ffe9a8" });
      g.restore();
    }
    // 圣诞老人累倒后的求饶
    if (ct > 1.62) {
      const p = (ct - 1.62) / .3;
      drawBubble(g, L.xs + 4 * s, L.groundY - 41 * s * .92 - 76 * s - 22, ["呼…呼…", "跑不动了…"], {
        pop: p, tail: "left", tailDir: "down", size: clamp(L.sf * .1, 11.5, 15.5),
        color: "#6a2a24", bg: "#fff7e6", stroke: "rgba(120,60,40,.35)",
      });
    }
    // 角色抓到后的欢呼
    if (ct > 2.52) {
      const p = (ct - 2.52) / .28;
      const pop = p > 1 ? 1 + Math.sin((ct - 2.8) * 3) * .02 : p;
      drawBubble(g, L.xf + 8, L.groundY - L.sf * 1.08 - 18, "抓到啦！", {
        pop, tail: "right", tailDir: "down", size: clamp(L.sf * .115, 12, 17),
        color: "#1e5a44", bg: "#fffdf2", stroke: "rgba(60,110,80,.4)",
      });
    }
  }

  function puffBurst(x, y, n, size) {
    for (let i = 0; i < n; i++) {
      fx.push({
        kind: "puff", x: x + (Math.random() - .5) * size * .55, y: y - Math.random() * size * .1,
        vx: (Math.random() - .5) * 170, vy: -20 - Math.random() * 60,
        life: .42 + Math.random() * .16, max: .58, size: size * (.055 + Math.random() * .04),
      });
    }
  }

  function spawnCatchFx(dt) {
    const ct = run.catchT;
    const L = catchLayout();
    const ev = run.catchEvents || (run.catchEvents = {});
    if (ct >= .92 && !ev.trip) {
      ev.trip = true;
      puffBurst(L.xs, L.groundY, 5, L.sf);
      if (bridge && bridge.tone) bridge.tone(196, 0, .12, .03, "triangle");
    }
    if (ct >= 1.4 && !ev.fall) {
      ev.fall = true;
      run.shake = .32;
      puffBurst(L.xs - 6 * L.ss / 100, L.groundY, 12, L.sf * 1.2);
      if (bridge && bridge.tone) {
        bridge.tone(98, 0, .22, .05, "sine");
        bridge.tone(65.41, .02, .3, .04, "triangle");
      }
    }
    if (ct >= 2.5 && !ev.stop) {
      ev.stop = true;
      puffBurst(L.xf, L.groundY, 9, L.sf);
      if (bridge && bridge.tone) {
        bridge.tone(523.25, 0, .16, .03, "triangle");
        bridge.tone(783.99, .07, .22, .03, "triangle");
      }
    }
    if (ct >= 2.66 && !ev.confetti) {
      ev.confetti = true;
      const colors = ["#ff5a6a", "#ffd25e", "#57d6a8", "#5aa8ff", "#ff8ad0", "#fff3d0", "#ff9a45"];
      for (let i = 0; i < 46; i++) {
        const src = i % 3 === 0 ? L.xf : L.xs;
        fx.push({
          kind: "confetti", x: src + (Math.random() - .5) * L.sf * .9, y: L.groundY - L.sf * (.4 + Math.random() * .8),
          vx: (Math.random() - .5) * 460, vy: -150 - Math.random() * 300,
          life: 1.5 + Math.random() * .8, max: 2.3, size: 5 + Math.random() * 5.5,
          color: pick(colors), rot: Math.random() * 6, vr: (Math.random() - .5) * 15, grav: 540,
        });
      }
      for (let i = 0; i < 16; i++) {
        fx.push({
          kind: "star", x: src(i), y: L.groundY - L.sf * (.3 + Math.random() * .9),
          vx: (Math.random() - .5) * 320, vy: -80 - Math.random() * 200,
          life: .7, max: .7, size: L.sf * (.06 + Math.random() * .05),
          color: i % 2 ? "#ffe37c" : "#fff8e2", rot: Math.random() * 6, vr: (Math.random() - .5) * 9, grav: 200,
        });
      }
      function src(i) { return i % 2 ? L.xf : L.xs; }
      if (bridge && bridge.tone) {
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => {
          bridge.tone(f, i * .075, .55, .036, "triangle");
        });
      }
    }
    // 奔跑尘土
    if (ct > 1.44 && ct < 2.5) {
      run.catchDustT = (run.catchDustT || 0) - dt;
      if (run.catchDustT <= 0) {
        run.catchDustT = .07;
        const p = (ct - 1.42) / (2.48 - 1.42);
        const fxX = lerp(-L.sf * .6, L.xf, easeOutCubic(p));
        fx.push({
          kind: "puff", x: fxX - L.sf * .22, y: L.groundY - 5, vx: -60 - Math.random() * 60,
          vy: -14 - Math.random() * 30, life: .36, max: .36, size: L.sf * .065,
        });
      }
    }
  }

  function renderCatch(now, dt) {
    if (!g) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.W, view.H);
    const ct = run.catchT;
    const L = catchLayout();
    drawCatchBackdrop(g, now, L);

    let shx = 0, shy = 0;
    if (run.shake > 0) {
      const k = run.shake / .45;
      shx = Math.sin(now * 81) * 6 * k;
      shy = Math.cos(now * 67) * 4 * k;
    }
    g.save();
    g.translate(shx, shy);
    drawCatchSack(g, ct, L, now);
    drawCatchSanta(g, ct, L, now);
    drawCatchFriend(g, ct, L, now);
    drawCatchBubbles(g, ct, L, now);
    drawFxLayer(g);
    g.restore();

    drawSnowfall(g, 1);
    if (ct < .72) {
      const fade = 1 - smoothstep(.08, .72, ct);
      g.fillStyle = `rgba(245,250,255,${(fade * .6).toFixed(3)})`;
      g.fillRect(0, 0, view.W, view.H);
    }
    const vg = g.createRadialGradient(view.W / 2, view.H * .42, view.H * .24, view.W / 2, view.H * .5, view.H * .86);
    vg.addColorStop(0, "rgba(4,10,30,0)");
    vg.addColorStop(1, "rgba(4,10,30,.4)");
    g.fillStyle = vg;
    g.fillRect(0, 0, view.W, view.H);
  }

  // ———————————————————————— 圣诞寻踪 · 推理找圣诞老人 ————————————————————————
  const SLEUTH_REVEAL_END = 3.45;
  const SLEUTH_SCENES = [
    {
      key: "living", place: "家里 · 客厅", station: "第 1 站 / 共 5 站 · 先从家里找起",
      arriveTitle: "家里 · 客厅", arriveSub: "先从屋里找起",
      clues: [
        { short: "窗台的雪水与绒毛", text: "窗台上有融化的雪水，还有一小撮红白绒毛——他是刚从烟囱进来的。", icon: "❄" },
        { short: "吃剩的牛奶饼干", text: "牛奶喝得一滴不剩，盘里只剩饼干屑——他刚在这儿吃过宵夜。", icon: "🍪" },
        { short: "煤灰脚印", text: "地毯上有一串黑黑的煤灰脚印，脚尖全都朝着厨房。", icon: "👣" },
      ],
      question: {
        prompt: "吃饱喝足后，他躲进哪个房间了？",
        options: [
          { label: "厨房", sub: "顺着煤灰脚印", icon: "🍪", correct: true, correctText: "没错！煤灰脚印一路通向厨房。" },
          { label: "卧室", sub: "楼上最安静", icon: "🛏", hint: "再想想：卧室地毯干干净净，一粒煤灰都没有。" },
          { label: "阳台", sub: "去吹吹冷风", icon: "❄", hint: "再想想：阳台门锁得好好的，玻璃上连个手印都没有。" },
        ],
      },
      next: 1,
    },
    {
      key: "kitchen", place: "家里 · 厨房", station: "第 2 站 / 共 5 站 · 还在家里",
      arriveTitle: "家里 · 厨房", arriveSub: "脚印到厨房就断了…",
      clues: [
        { short: "见底的饼干罐", text: "饼干罐已经见底，碎屑一路撒向后门。", icon: "🍪" },
        { short: "门把上的煤灰手印", text: "后门把手上印着一个黑黑的煤灰手印——他刚开过这扇门。", icon: "✋" },
        { short: "门槛边的雪水胡子", text: "门槛边积了一小滩雪水，还粘着几根白胡子。", icon: "❄" },
      ],
      question: {
        prompt: "他溜出哪扇门了？",
        options: [
          { label: "地下室", sub: "黑漆漆的楼梯", icon: "🕯", hint: "再想想：地下室的门口没有碎屑，也没有雪水。" },
          { label: "后院雪地", sub: "通往后院的后门", icon: "🌨", correct: true, correctText: "对！煤灰手印和门槛的雪水都指向后院。" },
          { label: "阁楼小窗", sub: "屋顶上的小窗", icon: "🪟", hint: "再想想：阁楼的梯子上一点雪水都没有。" },
        ],
      },
      next: 2,
    },
    {
      key: "yard", place: "后院 · 雪地", station: "第 3 站 / 共 5 站 · 走到屋外",
      arriveTitle: "后院 · 雪地", arriveSub: "雪地上留着一串脚印…",
      clues: [
        { short: "大大的靴印", text: "一串大大的靴印，从后门一直延伸到敞开的院门。", icon: "👣" },
        { short: "篱笆上的白绒毛", text: "篱笆上挂着一撮白绒毛，还沾着雪——他翻篱笆时蹭下来的。", icon: "🧶" },
        { short: "半埋的礼物包装纸", text: "雪里半埋着一张礼物包装纸，摸上去还是温的。", icon: "🎁" },
      ],
      question: {
        prompt: "跟着靴印，该往哪边追？",
        options: [
          { label: "回屋里", sub: "他是不是躲回去了", icon: "🏠", hint: "再想想：靴印是从屋里往外走的，没有回头。" },
          { label: "大街方向", sub: "院门外的雪夜街道", icon: "🏮", correct: true, correctText: "没错！靴印穿过院门，上了大街。" },
          { label: "结冰的池塘", sub: "滑溜溜的冰面", icon: "🧊", hint: "再想想：冰面上只有风吹过的雪痕，一个脚印都没有。" },
        ],
      },
      next: 3,
    },
    {
      key: "street", place: "雪夜街道", station: "第 4 站 / 共 5 站 · 越走越远",
      arriveTitle: "雪夜街道", arriveSub: "路灯下又有新的痕迹…",
      clues: [
        { short: "路灯上的红手套", text: "路灯钩子上挂着一只红手套，边上还粘着几根白胡子。", icon: "🧤" },
        { short: "雪橇滑痕", text: "两道雪橇滑痕拐了个弯，直直指向松林公园的牌坊。", icon: "🛷" },
        { short: "雪里的驯鹿铃铛", text: "一只驯鹿铃铛掉在雪里，还叮铃叮铃地响。", icon: "🔔" },
      ],
      question: {
        prompt: "雪橇滑痕往哪拐了？",
        options: [
          { label: "火车站", sub: "汽笛声远远传来", icon: "🚂", hint: "再想想：去车站的路上没有雪橇滑痕。" },
          { label: "松林公园", sub: "牌坊后面是一片松林", icon: "🌲", correct: true, correctText: "对！滑痕一路拐进了松林公园。" },
          { label: "圣诞集市", sub: "热红酒和姜饼摊", icon: "🎪", hint: "再想想：集市今晚早就收摊了，雪地上没有新的脚印。" },
        ],
      },
      next: 4,
    },
    {
      key: "forest", place: "松林公园 · 大树后", station: "第 5 站 / 共 5 站 · 最后一条线索",
      arriveTitle: "松林公园", arriveSub: "他一定就藏在附近…",
      clues: [
        { short: "绕树转圈的脚印", text: "脚印绕着大树转了半圈——他就在树后面躲猫猫！", icon: "👣" },
        { short: "树后的红帽尖", text: "树后露出一点点红帽子，还有礼物袋的一角。", icon: "🎅" },
        { short: "雪地里的铃铛", text: "又一枚驯鹿铃铛，叮铃铃地响个不停。", icon: "🔔" },
      ],
      question: {
        prompt: "证据确凿——他一定躲在树后面！",
        options: [
          { label: "绕到大树后面看看", sub: "", icon: "🔍", final: true },
        ],
      },
      next: -1,
    },
  ];

  const sleuth = {
    active: false, mode: "closed", scene: 0, found: [], sceneT: 0, friendHop: 0,
    transitionT: 0, nextScene: -1, revealT: 0, revealEv: {}, treeShake: 0,
    answering: false, raf: 0, lastNow: 0, toastTimer: 0, dx: 0, dxT: 0,
  };
  const viewS = { W: 390, H: 844, dpr: 1, portrait: true };
  const sEls = {};
  let sleuthCtx = null;

  function cacheSleuthEls() {
    const $ = sel => document.querySelector(sel);
    sEls.root = $("#sleuthMode");
    sEls.canvas = $("#sleuthCanvas");
    sEls.place = $("#sleuthPlace");
    sEls.dots = $("#sleuthDots");
    sEls.stage = $("#sleuthStage");
    sEls.clueCount = $("#sleuthClueCount");
    sEls.hotspots = $("#sleuthHotspots");
    sEls.toast = $("#sleuthToast");
    sEls.hintText = $("#sleuthHintText");
    sEls.notebook = $("#sleuthNotebook");
    sEls.question = $("#sleuthQuestion");
    sEls.qPrompt = $("#sleuthQPrompt");
    sEls.options = $("#sleuthOptions");
    sEls.qHint = $("#sleuthQHint");
    sEls.flash = $("#sleuthFlash");
    sEls.flashTitle = $("#sleuthFlashTitle");
    sEls.flashSub = $("#sleuthFlashSub");
    sEls.intro = $("#sleuthIntro");
    sEls.startBtn = $("#sleuthStartBtn");
    sEls.backBtn = $("#sleuthBackBtn");
    sEls.exitBtn = $("#sleuthExitBtn");
    sleuthCtx = sEls.canvas ? sEls.canvas.getContext("2d") : null;
  }

  function sleuthResize() {
    if (!sEls.root) return;
    const W = Math.max(300, sEls.root.clientWidth || window.innerWidth);
    const H = Math.max(300, sEls.root.clientHeight || window.innerHeight);
    const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    viewS.W = W; viewS.H = H; viewS.dpr = dpr; viewS.portrait = H >= W * 1.02;
    if (sEls.canvas) {
      sEls.canvas.width = Math.round(W * dpr);
      sEls.canvas.height = Math.round(H * dpr);
    }
  }

  function sleuthForestLayout() {
    const W = viewS.W, H = viewS.H;
    const baseY = H * .715;
    const th = Math.min(H * .42, W * .78);
    const u = th / 3.05;
    const treeX = W * (viewS.portrait ? .50 : .56);
    const canopy = u * .84;
    const friendSize = clamp(Math.min(H * .2, W * .3), 84, 190);
    const santaH = clamp(Math.min(H * .17, W * .34), 108, 170);
    const santaPopX = Math.min(W - santaH * .46 - 8, treeX + canopy + santaH * .22);
    return {
      W, H, baseY, th, u, treeX, canopy, friendSize, santaH,
      friendStartX: W * .17,
      friendTargetX: treeX - canopy * .66,
      peekX: treeX + canopy * .9,
      peekY: baseY - u * .72,
      santaHideX: treeX + canopy * .42,
      santaPopX,
      santaBaseY: H * .715,
      bellX: Math.min(W * .87, treeX + canopy + W * .13),
      bellY: H * .705,
      printX: W * .29,
      printY: H * .696,
    };
  }

  function sleuthAnchors(idx) {
    const W = viewS.W, H = viewS.H;
    if (idx === 0) {
      return [
        { x: W * .205, y: H * .452 },   // 窗台雪水绒毛
        { x: W * .265, y: H * .566 },   // 牛奶饼干
        { x: W * .61, y: H * .664 },    // 煤灰脚印
      ];
    }
    if (idx === 1) {
      return [
        { x: W * .36, y: H * .432 },    // 饼干罐
        { x: W * .738, y: H * .478 },   // 门把煤灰手印
        { x: W * .80, y: H * .662 },    // 门槛雪水
      ];
    }
    if (idx === 2) {
      return [
        { x: W * .455, y: H * .628 },   // 靴印
        { x: W * .73, y: H * .452 },    // 篱笆白绒毛
        { x: W * .295, y: H * .622 },   // 包装纸
      ];
    }
    if (idx === 3) {
      const u = Math.min(H * .2, W * .36);
      const base = H * .68;
      const lampX = W * .17;
      return [
        { x: lampX + u * .3, y: base - u * 1.7 },   // 路灯上的红手套
        { x: W * .50, y: H * .684 },                // 雪橇滑痕
        { x: W * .655, y: H * .69 },                // 铃铛
      ];
    }
    const L = sleuthForestLayout();
    return [
      { x: L.printX, y: L.printY },
      { x: L.peekX + L.u * .16, y: L.peekY + L.u * .1 },
      { x: L.bellX, y: L.bellY },
    ];
  }

  function updateSleuthHud() {
    const sc = SLEUTH_SCENES[sleuth.scene];
    if (sEls.place) sEls.place.textContent = sc.place;
    if (sEls.stage) sEls.stage.textContent = sc.station;
    if (sEls.dots) {
      sEls.dots.innerHTML = "";
      for (let i = 0; i < SLEUTH_SCENES.length; i++) {
        const dot = document.createElement("i");
        if (i < sleuth.scene) dot.className = "is-done";
        else if (i === sleuth.scene) dot.className = "is-active";
        sEls.dots.appendChild(dot);
      }
    }
    const total = sc.clues.length;
    const got = sleuth.found.filter(Boolean).length;
    if (sEls.clueCount) sEls.clueCount.textContent = `线索 ${got} / ${total}`;
  }

  function renderSleuthHotspots() {
    if (!sEls.hotspots) return;
    const sc = SLEUTH_SCENES[sleuth.scene];
    const anchors = sleuthAnchors(sleuth.scene);
    sEls.hotspots.innerHTML = "";
    sc.clues.forEach((c, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-spot" + (sleuth.found[i] ? " is-found" : "");
      b.dataset.clue = String(i);
      b.style.left = (anchors[i].x / viewS.W * 100).toFixed(2) + "%";
      b.style.top = (anchors[i].y / viewS.H * 100).toFixed(2) + "%";
      b.setAttribute("aria-label", sleuth.found[i] ? `线索：${c.short}（已找到）` : "可疑的痕迹，点击查看");
      if (sleuth.found[i]) b.setAttribute("aria-pressed", "true");
      b.innerHTML = `<i aria-hidden="true">${sleuth.found[i] ? "✓" : c.icon}</i>`;
      b.addEventListener("click", () => onSleuthClue(i));
      sEls.hotspots.appendChild(b);
    });
  }

  function resetSleuthScene(idx) {
    sleuth.scene = idx;
    sleuth.found = SLEUTH_SCENES[idx].clues.map(() => false);
    sleuth.sceneT = 0;
    sleuth.friendHop = 0;
    sleuth.answering = false;
    sleuth.treeShake = 0;
    fx.length = 0;
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sEls.notebook.innerHTML = "";
    if (sEls.toast) sEls.toast.classList.remove("is-visible");
    const sc = SLEUTH_SCENES[idx];
    if (sEls.hintText) sEls.hintText.textContent = idx === 0
      ? "点击画面里闪烁的痕迹，找出圣诞老人留下的线索"
      : "新的地方，又有新的痕迹在闪…";
    updateSleuthHud();
    renderSleuthHotspots();
  }

  function sleuthToast(text) {
    if (!sEls.toast) return;
    sEls.toast.textContent = text;
    sEls.toast.classList.add("is-visible");
    window.clearTimeout(sleuth.toastTimer);
    sleuth.toastTimer = window.setTimeout(() => sEls.toast && sEls.toast.classList.remove("is-visible"), 2600);
  }

  function spawnSleuthSparkles(x, y, n = 10, color = "#ffe27a") {
    for (let i = 0; i < n; i++) {
      fx.push({
        kind: "star", x, y, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 170,
        life: .6, max: .6, size: 6 + Math.random() * 6, color: i % 2 ? color : "#fff8e2",
        rot: Math.random() * 6, vr: (Math.random() - .5) * 10, grav: 240,
      });
    }
    fx.push({ kind: "ring", x, y, vx: 0, vy: 0, life: .32, max: .32, size: 18, color });
  }

  function sleuthSound() {
    if (!bridge || !bridge.tone || bridge.getSound && !bridge.getSound()) return;
    const notes = [...arguments];
    notes.forEach(([f, t, d, v, type]) => bridge.tone(f, t, d, v, type || "triangle"));
  }

  function onSleuthClue(i) {
    if (sleuth.mode !== "clues" || sleuth.found[i]) return;
    const sc = SLEUTH_SCENES[sleuth.scene];
    const c = sc.clues[i];
    sleuth.found[i] = true;
    sleuth.friendHop = .5;
    const a = sleuthAnchors(sleuth.scene)[i];
    spawnSleuthSparkles(a.x, a.y, 10);
    sleuthSound([659.25, 0, .1, .03], [987.77, .06, .18, .03]);
    sleuthToast(c.text);
    if (sEls.hintText) sEls.hintText.textContent = c.text;
    // 笔记本
    const note = document.createElement("span");
    note.className = "sleuth-note";
    note.innerHTML = `<i aria-hidden="true">✓</i>${c.short}`;
    sEls.notebook.appendChild(note);
    renderSleuthHotspots();
    updateSleuthHud();
    if (sleuth.found.every(Boolean)) {
      window.setTimeout(() => {
        if (sleuth.active && sleuth.mode === "clues" && sleuth.found.every(Boolean)) openSleuthQuestion();
      }, 620);
    }
  }

  function openSleuthQuestion() {
    const sc = SLEUTH_SCENES[sleuth.scene];
    const q = sc.question;
    sleuth.mode = "question";
    sEls.root.dataset.mode = "question";
    sEls.root.classList.add("is-question");
    sEls.hotspots.innerHTML = "";
    sEls.toast.classList.remove("is-visible");
    sEls.qPrompt.textContent = q.prompt;
    sEls.qHint.textContent = "";
    sEls.qHint.className = "sleuth-q-hint";
    sEls.options.innerHTML = "";
    q.options.forEach((opt, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-option" + (opt.final ? " is-final" : "");
      b.dataset.option = String(i);
      b.innerHTML = opt.final
        ? `<i aria-hidden="true">${opt.icon}</i><b>${opt.label}</b>`
        : `<i aria-hidden="true">${opt.icon}</i><b>${opt.label}</b><small>${opt.sub || ""}</small>`;
      b.addEventListener("click", () => onSleuthOption(i));
      sEls.options.appendChild(b);
    });
    sEls.question.classList.add("is-active");
    sleuthSound([523.25, 0, .14, .028], [783.99, .07, .2, .028]);
    window.setTimeout(() => {
      if (sleuth.mode === "question") {
        const first = sEls.options.querySelector(".sleuth-option");
        if (first) first.focus({ preventScroll: true });
      }
    }, 260);
  }

  function onSleuthOption(i) {
    if (sleuth.mode !== "question" || sleuth.answering) return;
    const sc = SLEUTH_SCENES[sleuth.scene];
    const opt = sc.question.options[i];
    const btn = sEls.options.querySelector(`[data-option="${i}"]`);
    if (!opt || !btn) return;
    if (opt.final) {
      startSleuthReveal();
      return;
    }
    if (opt.correct) {
      sleuth.answering = true;
      btn.classList.add("is-correct");
      sEls.qHint.textContent = opt.correctText || "答对了！";
      sEls.qHint.className = "sleuth-q-hint is-good";
      sEls.options.querySelectorAll(".sleuth-option").forEach(b => { b.disabled = true; });
      sleuthSound([659.25, 0, .12, .03], [783.99, .07, .12, .03], [1046.5, .14, .28, .034]);
      const rect = btn.getBoundingClientRect();
      const rootRect = sEls.root.getBoundingClientRect();
      spawnSleuthSparkles(rect.left - rootRect.left + rect.width / 2, rect.top - rootRect.top + rect.height / 2, 16);
      window.setTimeout(() => {
        if (sleuth.active && sleuth.mode === "question") beginSleuthTransition(sc.next);
      }, 780);
    } else {
      btn.classList.remove("is-wrong");
      void btn.offsetWidth;
      btn.classList.add("is-wrong");
      sEls.qHint.textContent = opt.hint || "再想想看…";
      sEls.qHint.className = "sleuth-q-hint";
      sleuthSound([233.08, 0, .14, .03, "triangle"], [185, .09, .18, .028, "triangle"]);
      window.setTimeout(() => {
        if (!btn.classList.contains("is-correct")) {
          btn.classList.remove("is-wrong");
          btn.classList.add("is-tried");
          btn.disabled = true;
        }
      }, 460);
    }
  }

  function beginSleuthTransition(nextIdx) {
    if (nextIdx == null || nextIdx < 0) return;
    sleuth.mode = "transition";
    sEls.root.dataset.mode = "transition";
    sleuth.nextScene = nextIdx;
    sleuth.transitionT = 1.25;
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    const target = SLEUTH_SCENES[nextIdx];
    sEls.flashTitle.textContent = target.arriveTitle || target.place;
    sEls.flashSub.textContent = target.arriveSub || "顺着线索继续追…";
    sEls.flash.className = "sleuth-flash is-visible is-soft";
    sleuthSound([392, 0, .16, .026], [523.25, .1, .16, .026], [659.25, .2, .24, .03]);
  }

  function startSleuthReveal() {
    if (sleuth.mode !== "question") return;
    sleuth.mode = "reveal";
    sEls.root.dataset.mode = "reveal";
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sEls.toast.classList.remove("is-visible");
    sleuth.revealT = 0;
    sleuth.revealEv = {};
    sleuth.treeShake = 0;
    sEls.flash.className = "sleuth-flash";
  }

  function sleuthFinishChase() {
    if (sleuth.mode === "chase") return;
    sleuth.mode = "chase";
    if (bridge && bridge.onSleuthChase) bridge.onSleuthChase();
  }

  function stepSleuth(dt) {
    sleuth.sceneT += dt;
    if (sleuth.friendHop > 0) sleuth.friendHop = Math.max(0, sleuth.friendHop - dt);
    if (sleuth.treeShake > 0) sleuth.treeShake = Math.max(0, sleuth.treeShake - dt * 1.4);
    if (sleuth.dxT > 0) sleuth.dxT = Math.max(0, sleuth.dxT - dt);
    sleuth.dx = sleuth.dxT > 0 ? Math.sin(sleuth.dxT * 52) * sleuth.dxT * 8 : 0;
    if (sleuth.mode === "transition") {
      sleuth.transitionT -= dt;
      if (sleuth.transitionT <= 0) {
        sEls.flash.className = "sleuth-flash";
        resetSleuthScene(sleuth.nextScene);
        sleuth.mode = "clues";
        sEls.root.dataset.mode = "clues";
        sleuthToast("到" + SLEUTH_SCENES[sleuth.scene].place.split(" · ").pop() + "了，继续找线索！");
      }
    } else if (sleuth.mode === "reveal") {
      sleuth.revealT += dt;
      const t = sleuth.revealT, ev = sleuth.revealEv;
      const L = sleuthForestLayout();
      if (t >= 1.05 && !ev.pop) {
        ev.pop = true;
        sleuth.treeShake = .62;
        sleuth.dxT = .42;
        sleuthSound([392, 0, .1, .03], [587.33, .06, .1, .03], [783.99, .12, .16, .034], [987.77, .2, .2, .03]);
        for (let i = 0; i < 12; i++) {
          fx.push({
            kind: "star", x: L.treeX + L.canopy * (.4 + Math.random() * .8), y: L.baseY - L.u * (.4 + Math.random() * 1.4),
            vx: (Math.random() - .3) * 240, vy: -40 - Math.random() * 140, life: .7, max: .7,
            size: 6 + Math.random() * 6, color: i % 2 ? "#ffffff" : "#ffe9b0",
            rot: Math.random() * 6, vr: (Math.random() - .5) * 9, grav: 160,
          });
        }
      }
      if (t >= 1.95 && !ev.bolt) {
        ev.bolt = true;
        sleuthSound([523.25, 0, .09, .032], [659.25, .06, .09, .032], [783.99, .12, .12, .034], [220, 0, .2, .025, "triangle"]);
      }
      if (t >= 2.2 && !ev.shout) {
        ev.shout = true;
        sleuthSound([587.33, 0, .1, .03], [739.99, .07, .18, .03]);
      }
      if (t >= 2.84 && !ev.flash) {
        ev.flash = true;
        sEls.flashTitle.textContent = "圣诞老人逃跑啦！";
        sEls.flashSub.textContent = "快追上去，把礼物追回来！";
        sEls.flash.className = "sleuth-flash is-visible is-chase";
        if (bridge && bridge.tone) {
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bridge.tone(f, i * .07, .4, .034, "triangle"));
        }
      }
      if (t >= SLEUTH_REVEAL_END) sleuthFinishChase();
    }
    if (sleuth.active) updateFx(dt);
  }

  function updateSleuthSnow(dt) {
    run.snowAmt = 1;
    run.snowTime = (run.snowTime || 0) + dt;
    for (const f of snowflakes) {
      f.y += f.sp * dt * 1.15;
      f.x += (f.drift + Math.sin(run.snowTime * .8 + f.ph) * .018) * dt;
      if (f.y > 1.04) { f.y = -.04; f.x = Math.random(); }
      if (f.x > 1.04) f.x -= 1.08; else if (f.x < -.04) f.x += 1.08;
    }
  }

  function sleuthFrame(now) {
    if (!sleuth.active) return;
    const dtRaw = Math.min(.1, Math.max(.001, (now - sleuth.lastNow) / 1000));
    sleuth.lastNow = now;
    stepSleuth(dtRaw);
    if (sleuth.active) {
      updateSleuthSnow(dtRaw);
      renderSleuth(now / 1000, dtRaw);
    }
    if (sleuth.active) sleuth.raf = requestAnimationFrame(sleuthFrame);
  }

  function openSleuth() {
    if (sleuth.active) return;
    loadImages();
    ensureBgAssets();
    sleuth.active = true;
    sleuth.mode = "intro";
    sleuth.answering = false;
    sleuth.sceneT = 0;
    sleuth.friendHop = 0;
    sleuth.revealT = 0;
    sleuth.treeShake = 0;
    fx.length = 0;
    sleuthResize();
    sEls.root.dataset.mode = "intro";
    resetSleuthScene(0);
    sEls.hotspots.innerHTML = "";
    sEls.flash.className = "sleuth-flash";
    sEls.intro.classList.add("is-visible");
    sEls.intro.setAttribute("aria-hidden", "false");
    sleuth.lastNow = performance.now();
    cancelAnimationFrame(sleuth.raf);
    sleuth.raf = requestAnimationFrame(sleuthFrame);
    window.setTimeout(() => {
      if (sleuth.active && sleuth.mode === "intro") sEls.startBtn.focus({ preventScroll: true });
    }, 90);
  }

  function closeSleuth() {
    sleuth.active = false;
    sleuth.mode = "closed";
    cancelAnimationFrame(sleuth.raf);
    sleuth.raf = 0;
    window.clearTimeout(sleuth.toastTimer);
    fx.length = 0;
    if (sEls.root) {
      sEls.root.dataset.mode = "closed";
      sEls.root.classList.remove("is-question");
      sEls.intro.classList.remove("is-visible");
      sEls.intro.setAttribute("aria-hidden", "true");
      sEls.flash.className = "sleuth-flash";
      sEls.toast.classList.remove("is-visible");
      sEls.question.classList.remove("is-active");
      sEls.hotspots.innerHTML = "";
    }
  }

  function sleuthStart() {
    if (!sleuth.active || sleuth.mode !== "intro") return;
    sEls.intro.classList.remove("is-visible");
    sEls.intro.setAttribute("aria-hidden", "true");
    sleuth.mode = "clues";
    sEls.root.dataset.mode = "clues";
    resetSleuthScene(0);
    sleuthSound([523.25, 0, .14, .03], [659.25, .08, .14, .03], [783.99, .16, .22, .032]);
    window.setTimeout(() => {
      if (sleuth.active && sleuth.mode === "clues") {
        const first = sEls.hotspots.querySelector(".sleuth-spot");
        if (first) first.focus({ preventScroll: true });
      }
    }, 320);
  }

  function handleSleuthKey(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("quit");
      return true;
    }
    if (sleuth.mode === "intro" && event.key === "Enter") {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag !== "BUTTON") { event.preventDefault(); sleuthStart(); }
    }
    return true;
  }

  function bindSleuthDom() {
    if (!sEls.startBtn) return;
    sEls.startBtn.addEventListener("click", sleuthStart);
    sEls.backBtn.addEventListener("click", () => { if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("quit"); });
    sEls.exitBtn.addEventListener("click", () => { if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("quit"); });
    sEls.root.addEventListener("contextmenu", e => e.preventDefault());
  }

  function refreshSleuthLayout() {
    if (!sleuth.active) return;
    if (sleuth.mode === "clues") renderSleuthHotspots();
  }

  function sleuthSnapshot() {
    const sc = SLEUTH_SCENES[sleuth.scene] || SLEUTH_SCENES[0];
    return {
      active: sleuth.active, mode: sleuth.mode, scene: sleuth.scene, key: sc.key,
      place: sc.place, found: sleuth.found.slice(), clues: sc.clues.length,
      questionVisible: !!(sEls.question && sEls.question.classList.contains("is-active")),
      introVisible: !!(sEls.intro && sEls.intro.classList.contains("is-visible")),
      flashVisible: !!(sEls.flash && sEls.flash.classList.contains("is-visible")),
      flashTitle: sEls.flashTitle ? sEls.flashTitle.textContent : "",
      revealT: +sleuth.revealT.toFixed(2),
      hotspotCount: sEls.hotspots ? sEls.hotspots.querySelectorAll(".sleuth-spot").length : 0,
      optionCount: sEls.options ? sEls.options.querySelectorAll(".sleuth-option").length : 0,
      notebookCount: sEls.notebook ? sEls.notebook.querySelectorAll(".sleuth-note").length : 0,
      clueText: sEls.clueCount ? sEls.clueCount.textContent : "",
      hint: sEls.qHint ? sEls.qHint.textContent : "",
    };
  }

  // —— 圣诞寻踪 · 场景绘制 ——
  function friendSizeS() {
    return clamp(Math.min(viewS.H * .2, viewS.W * .3), 84, 190);
  }

  function sleuthVignette(g, W, H) {
    const R = Math.max(W, H);
    const vg = g.createRadialGradient(W / 2, H * .46, R * .28, W / 2, H * .5, R * .78);
    vg.addColorStop(0, "rgba(4,10,28,0)");
    vg.addColorStop(1, "rgba(4,10,28,.46)");
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
  }

  function sleuthMoon(g, x, y, r) {
    const gl = g.createRadialGradient(x, y, r * .3, x, y, r * 4.2);
    gl.addColorStop(0, "rgba(224,238,255,.5)");
    gl.addColorStop(.4, "rgba(190,215,255,.16)");
    gl.addColorStop(1, "rgba(190,215,255,0)");
    g.fillStyle = gl;
    g.beginPath(); g.arc(x, y, r * 4.2, 0, TAU); g.fill();
    const disc = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
    disc.addColorStop(0, "#ffffff");
    disc.addColorStop(1, "#dfeaff");
    g.fillStyle = disc;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = "rgba(150,178,220,.38)";
    g.beginPath();
    g.arc(x - r * .28, y - r * .16, r * .2, 0, TAU);
    g.arc(x + r * .26, y + r * .18, r * .14, 0, TAU);
    g.arc(x + r * .05, y - r * .3, r * .09, 0, TAU);
    g.fill();
  }

  function sleuthPineSil(g, x, baseY, h, color) {
    g.fillStyle = color;
    const w = h * .44;
    for (let t = 0; t < 3; t++) {
      const tw = w * (1 - t * .24), yb = baseY - h * (t * .28), yt = baseY - h * (.62 + t * .28);
      g.beginPath(); g.moveTo(x - tw, yb); g.lineTo(x, yt); g.lineTo(x + tw, yb); g.closePath(); g.fill();
    }
  }

  function sleuthMiniPine(g, x, baseY, height, opts) {
    g.save();
    g.translate(x, baseY);
    g.scale(height / 2.0, height / 2.0);
    scPine(g, opts || { snow: true, lit: false, glow: false });
    g.restore();
  }

  function sleuthNightBase(g, W, H, horizonY, now, o = {}) {
    const sky = g.createLinearGradient(0, 0, 0, horizonY + 8);
    sky.addColorStop(0, o.top || "#050f29");
    sky.addColorStop(.5, o.mid || "#122a5c");
    sky.addColorStop(.86, o.low || "#2b4c83");
    sky.addColorStop(1, o.horizon || "#5c5590");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, horizonY + 10);
    const A = ensureBgAssets();
    for (const s of A.stars) {
      const sy = s.y * horizonY * 2.1;
      if (sy > horizonY * .84) continue;
      const a = (.4 + .6 * Math.abs(Math.sin(now * 1.2 + s.ph))) * (1 - sy / (horizonY * .98));
      g.fillStyle = `rgba(255,248,234,${clamp(a, 0, 1).toFixed(3)})`;
      g.beginPath(); g.arc(s.x * W, sy, s.r * .9, 0, TAU); g.fill();
    }
    const aur = o.aurora == null ? .35 : o.aurora;
    if (aur > .02) {
      g.save();
      g.globalCompositeOperation = "lighter";
      g.lineCap = "round";
      for (let b = 0; b < 2; b++) {
        const yBase = horizonY * (.27 + b * .16);
        const gr = g.createLinearGradient(0, 0, W, 0);
        if (b === 0) {
          gr.addColorStop(0, "rgba(70,255,190,0)");
          gr.addColorStop(.35, "rgba(90,255,196,.5)");
          gr.addColorStop(.7, "rgba(120,170,255,.32)");
          gr.addColorStop(1, "rgba(190,120,255,0)");
        } else {
          gr.addColorStop(0, "rgba(190,130,255,0)");
          gr.addColorStop(.5, "rgba(170,140,255,.34)");
          gr.addColorStop(1, "rgba(90,220,255,0)");
        }
        g.strokeStyle = gr;
        g.globalAlpha = Math.min(1, aur * (b ? .72 : 1));
        g.lineWidth = Math.max(10, H * (.032 + b * .012));
        g.beginPath();
        for (let x = -20; x <= W + 28; x += 22) {
          const y = yBase + Math.sin(x * .008 + now * .2 + b * 1.7) * horizonY * .08 + Math.sin(x * .017 - now * .15 + b) * horizonY * .035;
          if (x <= -20) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      g.restore();
    }
    if (o.moon !== false) {
      const mr = (o.moonR || .05) * Math.min(W, H);
      sleuthMoon(g, (o.moonX == null ? .76 : o.moonX) * W, (o.moonY == null ? .2 : o.moonY) * H, mr);
    }
    const far = o.farCol || "#0f2a4e";
    const rnd = mulberry32(o.seed || 77);
    const n = Math.round(W / 34);
    g.fillStyle = far;
    for (let i = 0; i <= n; i++) {
      const px = ((i + rnd() * .6) / n) * W;
      const h = H * (.035 + rnd() * .055);
      sleuthPineSil(g, px, horizonY + 2, h, far);
    }
    if (o.town) {
      for (let i = 0; i < 7; i++) {
        const px = ((i + .3 + rnd() * .4) / 7) * W, bw = W * (.045 + rnd() * .03), bh = H * (.022 + rnd() * .018);
        const by = horizonY - H * .004;
        g.fillStyle = far;
        g.fillRect(px, by - bh, bw, bh + 4);
        g.beginPath(); g.moveTo(px - bw * .1, by - bh); g.lineTo(px + bw * .5, by - bh * 1.6); g.lineTo(px + bw * 1.1, by - bh); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,214,130,.85)";
        g.fillRect(px + bw * .2, by - bh * .62, bw * .16, bh * .3);
        if (bw > W * .05) g.fillRect(px + bw * .6, by - bh * .62, bw * .16, bh * .3);
      }
    }
    const gr = g.createLinearGradient(0, horizonY, 0, H);
    gr.addColorStop(0, o.groundFar || "#a9c6e4");
    gr.addColorStop(.35, o.groundNear || "#d3e4f8");
    gr.addColorStop(1, o.groundDeep || "#e6f0fc");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, horizonY + 4);
    g.quadraticCurveTo(W * .3, horizonY - H * .012, W * .6, horizonY + H * .004);
    g.quadraticCurveTo(W * .82, horizonY + H * .012, W, horizonY - H * .004);
    g.lineTo(W, H); g.lineTo(0, H);
    g.closePath(); g.fill();
    const haze = g.createLinearGradient(0, horizonY, 0, horizonY + H * .12);
    haze.addColorStop(0, "rgba(190,215,240,.34)");
    haze.addColorStop(1, "rgba(190,215,240,0)");
    g.fillStyle = haze;
    g.fillRect(0, horizonY - 2, W, H * .12);
  }

  function sleuthIndoorRoom(g, W, H, floorY) {
    const wall = g.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, "#0c4136");
    wall.addColorStop(.5, "#093428");
    wall.addColorStop(1, "#06261f");
    g.fillStyle = wall;
    g.fillRect(0, 0, W, floorY + 2);
    const sw = Math.max(22, W * .055);
    for (let x = 0; x < W; x += sw * 2) {
      g.fillStyle = "rgba(255,255,255,.028)";
      g.fillRect(x, 0, sw, floorY);
    }
    for (let y = H * .05; y < floorY * .92; y += Math.max(46, H * .085)) {
      for (let x = 0; x < W; x += sw) {
        g.fillStyle = "rgba(210,240,225,.055)";
        g.beginPath(); g.moveTo(x, y - 3); g.lineTo(x + 3, y); g.lineTo(x, y + 3); g.lineTo(x - 3, y); g.closePath(); g.fill();
      }
    }
    const wainTop = floorY - H * .13;
    g.fillStyle = "#052b24";
    g.fillRect(0, wainTop, W, floorY - wainTop);
    g.fillStyle = "rgba(255,255,255,.055)";
    g.fillRect(0, wainTop, W, 2);
    const pw = Math.max(34, W * .1);
    for (let x = 8; x < W; x += pw) {
      g.strokeStyle = "rgba(180,230,205,.09)";
      g.lineWidth = 1.5;
      rr(g, x, wainTop + 8, pw - 16, floorY - wainTop - 16, 3);
      g.stroke();
    }
    const floor = g.createLinearGradient(0, floorY, 0, H);
    floor.addColorStop(0, "#3b2318");
    floor.addColorStop(1, "#1d0f09");
    g.fillStyle = floor;
    g.fillRect(0, floorY, W, H - floorY);
    g.strokeStyle = "rgba(0,0,0,.3)";
    g.lineWidth = 1.5;
    const rows = 4;
    for (let i = 1; i <= rows; i++) {
      const y = floorY + (H - floorY) * Math.pow(i / rows, 1.35);
      g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const x = (i + .3) * W / 8;
      g.beginPath(); g.moveTo(x, floorY + (H - floorY) * .05); g.lineTo(x + (i % 2 ? 14 : -10), H); g.stroke();
    }
    g.fillStyle = "#04201b";
    g.fillRect(0, floorY - 5, W, 7);
    g.fillStyle = "rgba(255,220,160,.09)";
    g.fillRect(0, floorY - 6, W, 2);
  }

  function sleuthWindow(g, x, y, w, h, now) {
    g.fillStyle = "#d9c193";
    rr(g, x - 8, y - 8, w + 16, h + 16, 8); g.fill();
    g.fillStyle = "#8a6a3e";
    rr(g, x - 3, y - 3, w + 6, h + 6, 4); g.fill();
    g.save();
    rr(g, x, y, w, h, 3); g.clip();
    const sky = g.createLinearGradient(0, y, 0, y + h);
    sky.addColorStop(0, "#071733");
    sky.addColorStop(.7, "#17356b");
    sky.addColorStop(1, "#2f5a8a");
    g.fillStyle = sky;
    g.fillRect(x, y, w, h);
    g.fillStyle = "rgba(232,242,255,.92)";
    g.beginPath(); g.arc(x + w * .72, y + h * .26, Math.min(w, h) * .13, 0, TAU); g.fill();
    for (let i = 0; i < 5; i++) {
      const px = x + w * (.08 + i * .2), ph = h * (.22 + (i % 2) * .1);
      g.fillStyle = "#0c2547";
      g.beginPath(); g.moveTo(px - w * .08, y + h); g.lineTo(px, y + h - ph); g.lineTo(px + w * .08, y + h); g.closePath(); g.fill();
    }
    g.fillStyle = "#dbe9ff";
    g.beginPath();
    g.moveTo(x, y + h);
    g.lineTo(x, y + h * .86);
    g.quadraticCurveTo(x + w * .5, y + h * .78, x + w, y + h * .88);
    g.lineTo(x + w, y + h); g.closePath(); g.fill();
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 14; i++) {
      const fx = x + ((hash(i * 3 + 1) + now * .025 * (.5 + hash(i) * .7)) % 1) * w;
      const fy = y + ((hash(i * 5 + 2) + now * .05 * (.6 + hash(i * 2) * .6)) % 1) * h;
      g.globalAlpha = .45 + .4 * Math.sin(now * 2 + i);
      g.beginPath(); g.arc(fx, fy, 1.4 + hash(i * 11) * 1.6, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
    g.fillStyle = "#e2cc9f";
    g.fillRect(x + w / 2 - 3, y, 6, h);
    g.fillRect(x, y + h * .48 - 3, w, 6);
    g.fillStyle = "#f6fbff";
    rr(g, x - 12, y + h + 4, w + 24, 10, 5); g.fill();
    g.fillStyle = "rgba(160,190,230,.35)";
    g.fillRect(x - 12, y + h + 12, w + 24, 3);
  }

  function sleuthCurtain(g, x, top, w, bottom, side) {
    const gr = g.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, "#7c1f28");
    gr.addColorStop(.45, "#b23a44");
    gr.addColorStop(.72, "#8f2530");
    gr.addColorStop(1, "#6d1822");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x, top);
    g.lineTo(x + w, top);
    g.quadraticCurveTo(x + w * (side > 0 ? .7 : .96), top + (bottom - top) * .5, x + w * (side > 0 ? .6 : .9), bottom);
    g.lineTo(x + w * (side > 0 ? .32 : .48), bottom);
    g.quadraticCurveTo(x + w * (side > 0 ? .5 : .32), top + (bottom - top) * .5, x, top);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(60,10,16,.35)";
    g.lineWidth = Math.max(1.5, w * .035);
    for (let i = 1; i <= 3; i++) {
      const fx = x + w * (i / 4);
      g.beginPath();
      g.moveTo(fx, top + 6);
      g.quadraticCurveTo(fx + w * .07 * side, top + (bottom - top) * .5, fx + w * .03 * side, bottom - 6);
      g.stroke();
    }
  }

  function sleuthWreath(g, x, y, r) {
    g.save();
    g.strokeStyle = "#1f7a55";
    g.lineWidth = r * .42;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    g.strokeStyle = "#2f9a6c";
    g.lineWidth = r * .2;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    const cols = ["#e5484d", "#ffd76a", "#fff3d0"];
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + .3;
      g.fillStyle = cols[i % 3];
      g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * .13, 0, TAU); g.fill();
    }
    g.fillStyle = "#d9433f";
    g.beginPath();
    g.ellipse(x - r * .22, y + r * .95, r * .3, r * .18, -.5, 0, TAU);
    g.ellipse(x + r * .22, y + r * .95, r * .3, r * .18, .5, 0, TAU);
    g.fill();
    g.beginPath(); g.moveTo(x - r * .08, y + r * 1.02); g.lineTo(x - r * .24, y + r * 1.62); g.lineTo(x - r * .02, y + r * 1.28); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x + r * .08, y + r * 1.02); g.lineTo(x + r * .24, y + r * 1.62); g.lineTo(x + r * .02, y + r * 1.28); g.closePath(); g.fill();
    g.fillStyle = "#ffd76a";
    g.beginPath(); g.arc(x, y + r * .98, r * .13, 0, TAU); g.fill();
    g.restore();
  }

  function sleuthStringLights(g, x0, y0, x1, y1, sag, n, now) {
    const cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2 + sag * 2;
    g.strokeStyle = "rgba(30,25,20,.65)";
    g.lineWidth = Math.max(1.4, Math.abs(x1 - x0) * .004 + 1.1);
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cxm, cym, x1, y1); g.stroke();
    const cols = ["#ffd76a", "#ff8a6b", "#8fd8ff", "#ffe9b0", "#ff9ad0"];
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cxm + t * t * x1;
      const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cym + t * t * y1;
      const c = cols[i % cols.length], tw = .65 + .35 * Math.sin(now * 2.2 + i * 1.3);
      g.fillStyle = "rgba(255,220,140,.22)";
      g.beginPath(); g.arc(x, y + 6, 10, 0, TAU); g.fill();
      g.globalAlpha = tw;
      g.fillStyle = c;
      g.beginPath(); g.arc(x, y + 6, 4.5, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
  }

  function sleuthBootPrint(g, x, y, s, ang, color) {
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.fillStyle = color || "rgba(30,36,58,.72)";
    g.beginPath(); g.ellipse(s * .08, 0, s * .62, s * .32, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(-s * .52, 0, s * .26, s * .24, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.24)";
    g.beginPath(); g.ellipse(s * .05, -s * .05, s * .34, s * .11, 0, 0, TAU); g.fill();
    g.restore();
  }

  function drawMagnifier(g, x, y, r, rot) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.strokeStyle = "#f3c65b";
    g.lineWidth = Math.max(2, r * .22);
    g.beginPath(); g.arc(0, 0, r * .62, 0, TAU); g.stroke();
    g.fillStyle = "rgba(180,230,255,.35)";
    g.beginPath(); g.arc(0, 0, r * .52, 0, TAU); g.fill();
    g.strokeStyle = "#8a5426";
    g.lineWidth = Math.max(2.5, r * .3);
    g.lineCap = "round";
    g.beginPath(); g.moveTo(r * .48, r * .48); g.lineTo(r * 1.05, r * 1.05); g.stroke();
    g.fillStyle = "rgba(255,255,255,.7)";
    g.beginPath(); g.arc(-r * .18, -r * .2, r * .14, 0, TAU); g.fill();
    g.restore();
  }

  function drawSleuthDetective(g, now, x, groundY, size, opts = {}) {
    g.fillStyle = "rgba(8,14,34,.3)";
    g.beginPath(); g.ellipse(x, groundY + 2, size * .3, size * .065, 0, 0, TAU); g.fill();
    let pose;
    if (opts.walk != null) {
      const legs = stepLegs(Math.sin(opts.walk), 32, 5, 24);
      pose = {
        legL: legs.legL, legR: legs.legR, liftL: legs.liftL, liftR: legs.liftR,
        tilt: (opts.tilt == null ? .08 : opts.tilt), lift: Math.abs(Math.sin(opts.walk * 2)) * size * .022,
      };
    } else {
      const hop = sleuth.friendHop > 0 ? Math.sin(clamp(sleuth.friendHop / .5, 0, 1) * Math.PI) * size * .17 : 0;
      const legs = stepLegs(Math.sin(now * 2.4), 8, 4, 8);
      pose = {
        legL: legs.legL, legR: legs.legR, liftL: legs.liftL, liftR: legs.liftR,
        tilt: (opts.tilt || 0) + Math.sin(now * 1.2) * .02, lift: hop + Math.abs(Math.sin(now * 2.4)) * size * .008,
      };
    }
    drawFriendFigure(g, x, groundY, size, pose);
    if (opts.magnifier !== false) {
      drawMagnifier(g, x + size * .4, groundY - size * .64 + Math.sin(now * 2) * size * .015, size * .145, -.5 + Math.sin(now * 1.5) * .06);
    }
  }

  function drawSleuthSnowman(g, x, baseY, s, now) {
    g.fillStyle = "rgba(70,100,165,.24)";
    g.beginPath(); g.ellipse(x, baseY + 2, s * .5, s * .1, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x, baseY + Math.sin(now * 1.4) * s * .012);
    g.rotate(Math.sin(now * 1.1) * .03);
    g.scale(s * 1.9, s * 1.9);
    scSnowman(g);
    g.restore();
  }

  function drawSleuthBell(g, x, y, s, now) {
    g.fillStyle = "rgba(255,255,255,.66)";
    g.beginPath(); g.ellipse(x, y + s * .2, s * .5, s * .13, 0, 0, TAU); g.fill();
    const ring = Math.sin(now * 16) * .12;
    g.save();
    g.translate(x, y);
    g.rotate(-.24 + ring);
    g.fillStyle = "#f2c14e";
    g.beginPath();
    g.moveTo(-s * .32, s * .16);
    g.quadraticCurveTo(-s * .36, -s * .3, 0, -s * .34);
    g.quadraticCurveTo(s * .36, -s * .3, s * .32, s * .16);
    g.lineTo(s * .44, s * .24); g.lineTo(-s * .44, s * .24);
    g.closePath(); g.fill();
    g.strokeStyle = "#a8761f"; g.lineWidth = Math.max(1.5, s * .06); g.stroke();
    g.fillStyle = "#8a5a14";
    g.beginPath(); g.arc(0, s * .27, s * .13, 0, TAU); g.fill();
    g.fillStyle = "#e5484d";
    g.beginPath(); g.arc(0, -s * .36, s * .14, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath(); g.ellipse(-s * .12, -s * .1, s * .09, s * .12, .4, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = "rgba(255,224,150,.7)";
    g.lineWidth = Math.max(2, s * .07);
    g.lineCap = "round";
    for (let i = 1; i <= 2; i++) {
      g.beginPath(); g.arc(x + s * .06, y, s * (.55 + i * .24), -.9 + ring, -.1 + ring); g.stroke();
      g.beginPath(); g.arc(x - s * .06, y, s * (.55 + i * .24), Math.PI + .1 + ring, Math.PI + .9 + ring); g.stroke();
    }
  }

  // —— 第 1 站：家里 · 客厅 ——
  function drawSleuthLiving(g, W, H, now) {
    const floorY = H * .60;
    const S = Math.min(W, H);
    sleuthIndoorRoom(g, W, H, floorY);
    // 地毯
    g.fillStyle = "#6e2429";
    rr(g, W * .10, floorY + H * .035, W * .58, H * .115, H * .032); g.fill();
    g.strokeStyle = "rgba(255,230,190,.35)";
    g.lineWidth = Math.max(2, H * .004);
    rr(g, W * .118, floorY + H * .044, W * .544, H * .097, H * .025); g.stroke();
    // 窗户 + 窗帘
    const wx = W * .085, wy = H * .17, ww = W * .245, wh = H * .27;
    sleuthWindow(g, wx, wy, ww, wh, now);
    g.strokeStyle = "#d9b36a";
    g.lineWidth = Math.max(3, H * .006);
    g.lineCap = "round";
    g.beginPath(); g.moveTo(W * .045, H * .138); g.lineTo(W * .385, H * .138); g.stroke();
    g.fillStyle = "#f3cf7d";
    g.beginPath(); g.arc(W * .042, H * .138, H * .011, 0, TAU); g.arc(W * .388, H * .138, H * .011, 0, TAU); g.fill();
    sleuthCurtain(g, W * .048, H * .143, W * .075, H * .575, 1);
    sleuthCurtain(g, W * .30, H * .143, W * .085, H * .575, -1);
    // 窗台线索：雪水 + 红白绒毛
    const sx = W * .205, sy = H * .452;
    g.fillStyle = "rgba(150,205,245,.78)";
    g.beginPath(); g.ellipse(sx - W * .012, sy + 2, W * .028, H * .007, -.08, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.6)";
    g.beginPath(); g.ellipse(sx - W * .02, sy + 1, W * .008, H * .002, 0, 0, TAU); g.fill();
    ["#f7f1e8", "#e5484d", "#ffffff", "#f7f1e8", "#e5484d"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath(); g.arc(sx + W * .006 + (i % 2) * W * .009, sy - H * .005 - (i % 3) * H * .002, W * .0085, 0, TAU); g.fill();
    });
    // 花环
    sleuthWreath(g, W * .425, H * .245, W * .042);
    // 通往厨房的门洞
    const dx = W * .475, dw = W * .17, dy = H * .225;
    g.fillStyle = "#04241f";
    rr(g, dx - W * .018, dy - H * .02, dw + W * .036, floorY - dy + H * .02, W * .014); g.fill();
    const dg = g.createLinearGradient(0, dy, 0, floorY);
    dg.addColorStop(0, "#ffd98a");
    dg.addColorStop(.55, "#f2a64f");
    dg.addColorStop(1, "#c97431");
    g.fillStyle = dg;
    rr(g, dx, dy, dw, floorY - dy, W * .01); g.fill();
    g.fillStyle = "rgba(92,44,16,.6)";
    g.fillRect(dx + dw * .1, floorY - H * .1, dw * .8, H * .016);
    g.fillRect(dx + dw * .14, floorY - H * .084, dw * .3, H * .084);
    g.fillRect(dx + dw * .56, floorY - H * .084, dw * .3, H * .084);
    g.fillRect(dx + dw * .12, dy + H * .035, dw * .3, H * .065);
    g.fillRect(dx + dw * .58, dy + H * .035, dw * .3, H * .065);
    const spill = g.createLinearGradient(dx + dw / 2, floorY, dx + dw / 2, floorY + H * .16);
    spill.addColorStop(0, "rgba(255,200,110,.36)");
    spill.addColorStop(1, "rgba(255,200,110,0)");
    g.fillStyle = spill;
    g.beginPath();
    g.moveTo(dx + dw * .1, floorY); g.lineTo(dx + dw * .9, floorY);
    g.lineTo(dx + dw * 1.35, floorY + H * .175); g.lineTo(dx - dw * .35, floorY + H * .175);
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(255,224,160,.35)";
    g.lineWidth = Math.max(1.5, W * .004);
    rr(g, dx, dy, dw, floorY - dy, W * .01); g.stroke();
    // 壁炉
    const x0 = W * .70, x1 = W * 1.04, top = H * .315;
    const brick = g.createLinearGradient(0, top, 0, floorY);
    brick.addColorStop(0, "#7e3c35");
    brick.addColorStop(1, "#56241f");
    g.fillStyle = brick;
    rr(g, x0 + W * .02, top, x1 - x0, floorY - top, W * .015); g.fill();
    g.strokeStyle = "rgba(40,12,10,.35)";
    g.lineWidth = Math.max(1, W * .0028);
    const rows = 6, bh = (floorY - top) / rows;
    for (let r = 1; r < rows; r++) {
      const y = top + r * bh;
      g.beginPath(); g.moveTo(x0 + W * .02, y); g.lineTo(x1, y); g.stroke();
    }
    for (let r = 0; r < rows; r++) {
      const y = top + r * bh;
      for (let c = 1; c < 4; c++) {
        const bx = x0 + W * .02 + (x1 - x0 - W * .02) * ((c + (r % 2) * .5) / 4);
        g.beginPath(); g.moveTo(bx, y + 2); g.lineTo(bx, y + bh - 1); g.stroke();
      }
    }
    const fx = (x0 + x1) / 2 + W * .005, fw = W * .19, fb = floorY - 2, ft = H * .43;
    g.fillStyle = "#20100e";
    g.beginPath();
    g.moveTo(fx - fw / 2, fb); g.lineTo(fx - fw / 2, ft + fw * .3);
    g.quadraticCurveTo(fx, ft - fw * .12, fx + fw / 2, ft + fw * .3);
    g.lineTo(fx + fw / 2, fb); g.closePath(); g.fill();
    const fireG = g.createLinearGradient(0, fb - H * .11, 0, fb);
    fireG.addColorStop(0, "rgba(255,120,40,0)");
    fireG.addColorStop(.6, "rgba(255,130,50,.85)");
    fireG.addColorStop(1, "#ffd27a");
    g.fillStyle = fireG;
    g.beginPath(); g.ellipse(fx, fb - H * .02, fw * .3, H * .065, 0, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) {
      const t = now * 6 + i * 1.7;
      const flameH = H * (.045 + .018 * Math.sin(t) + i * .006);
      const flx = fx - fw * .24 + i * fw * .16;
      const fgr = g.createLinearGradient(0, fb - flameH, 0, fb);
      fgr.addColorStop(0, "rgba(255,230,130,.95)");
      fgr.addColorStop(1, "rgba(255,120,40,.85)");
      g.fillStyle = fgr;
      g.beginPath();
      g.moveTo(flx - W * .016, fb - H * .01);
      g.quadraticCurveTo(flx - W * .02, fb - flameH * .55, flx + Math.sin(t * 1.2) * W * .008, fb - flameH);
      g.quadraticCurveTo(flx + W * .022, fb - flameH * .5, flx + W * .016, fb - H * .01);
      g.closePath(); g.fill();
    }
    g.strokeStyle = "#4a2a18";
    g.lineWidth = W * .022;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(fx - fw * .26, fb - H * .012); g.lineTo(fx + fw * .22, fb - H * .026);
    g.moveTo(fx - fw * .2, fb - H * .03); g.lineTo(fx + fw * .28, fb - H * .014);
    g.stroke();
    g.fillStyle = "#e3c48c";
    rr(g, x0 - W * .015, top - H * .018, (x1 - x0) + W * .03, H * .03, W * .01); g.fill();
    g.fillStyle = "rgba(90,50,20,.35)";
    g.fillRect(x0 - W * .015, top + H * .009, (x1 - x0) + W * .03, H * .006);
    [[.76, "#e5484d"], [.85, "#2f9a6b"], [.94, "#f2c14e"]].forEach(([fxr, c]) => {
      const stx = W * fxr, sty = top + H * .004;
      g.fillStyle = c;
      rr(g, stx - W * .02, sty, W * .04, H * .055, W * .012); g.fill();
      g.beginPath(); g.ellipse(stx + W * .014, sty + H * .052, W * .02, H * .016, .3, 0, TAU); g.fill();
      g.fillStyle = "#fff7ee";
      rr(g, stx - W * .024, sty - H * .008, W * .048, H * .018, W * .008); g.fill();
    });
    sleuthStringLights(g, x0, top - H * .004, Math.min(W - 4, x1 - W * .02), top - H * .004, H * .014, 7, now);
    // 小茶几 + 空牛奶杯 + 饼干屑
    const cx = W * .265, baseY = floorY + H * .04, topY = baseY - H * .08;
    g.fillStyle = "#5b361c";
    g.fillRect(cx - W * .012, topY, W * .024, baseY - topY - 2);
    g.beginPath(); g.ellipse(cx, baseY, W * .05, H * .012, 0, 0, TAU); g.fill();
    g.fillStyle = "#4d2e18";
    g.beginPath(); g.ellipse(cx, topY + 4, W * .084, H * .02, 0, 0, TAU); g.fill();
    g.fillStyle = "#9a6236";
    g.beginPath(); g.ellipse(cx, topY, W * .084, H * .02, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,230,190,.18)";
    g.beginPath(); g.ellipse(cx - W * .02, topY - 2, W * .04, H * .008, 0, 0, TAU); g.fill();
    const py = topY - H * .008;
    g.fillStyle = "#f5efe2";
    g.beginPath(); g.ellipse(cx - W * .022, py, W * .048, H * .012, 0, 0, TAU); g.fill();
    g.strokeStyle = "#d9c9a8";
    g.lineWidth = Math.max(1, W * .004);
    g.beginPath(); g.ellipse(cx - W * .022, py, W * .036, H * .008, 0, 0, TAU); g.stroke();
    for (let i = 0; i < 9; i++) {
      const a = hash(i * 3 + 5) * TAU, rr2 = hash(i * 7 + 2);
      g.fillStyle = i % 2 ? "#d9a35c" : "#b97c3a";
      g.beginPath(); g.arc(cx - W * .022 + Math.cos(a) * W * .03 * rr2, py - 1 + Math.sin(a) * H * .006 * rr2, W * .0055 + hash(i + 9) * W * .003, 0, TAU); g.fill();
    }
    g.save();
    g.translate(cx + W * .042, py - H * .002);
    g.rotate(-.32);
    g.fillStyle = "rgba(210,235,250,.55)";
    rr(g, -W * .022, -H * .055, W * .044, H * .058, W * .008); g.fill();
    g.strokeStyle = "rgba(255,255,255,.78)";
    g.lineWidth = Math.max(1.2, W * .004);
    rr(g, -W * .022, -H * .055, W * .044, H * .058, W * .008); g.stroke();
    g.fillStyle = "rgba(255,255,255,.5)";
    rr(g, -W * .015, -H * .048, W * .008, H * .04, W * .004); g.fill();
    g.restore();
    g.fillStyle = "#fffdf5";
    g.beginPath(); g.ellipse(cx + W * .058, py + H * .006, W * .011, H * .003, 0, 0, TAU); g.fill();
    // 煤灰脚印：厨房门洞 → 地毯
    [[.552, .648, -.25], [.588, .657, -.12], [.622, .663, .05], [.656, .667, .18], [.69, .668, .3]].forEach(([fx2, fy2, a]) => {
      sleuthBootPrint(g, W * fx2, H * fy2, W * .032, a, "rgba(20,22,32,.72)");
    });
    for (let i = 0; i < 8; i++) {
      g.fillStyle = "rgba(18,20,28,.5)";
      g.beginPath(); g.arc(W * (.545 + hash(i * 5 + 2) * .16), H * (.645 + hash(i * 7 + 4) * .03), W * .0045, 0, TAU); g.fill();
    }
    // 壁炉暖光
    const warm = g.createRadialGradient(W * .87, H * .46, 0, W * .87, H * .46, W * .5);
    warm.addColorStop(0, "rgba(255,160,80,.24)");
    warm.addColorStop(1, "rgba(255,160,80,0)");
    g.fillStyle = warm;
    g.fillRect(0, 0, W, H);
    drawSleuthDetective(g, now, W * .105, H * .705, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 2 站：家里 · 厨房 ——
  function drawSleuthKitchen(g, W, H, now) {
    const floorY = H * .635;
    const wall = g.createLinearGradient(0, 0, 0, floorY);
    wall.addColorStop(0, "#123f38");
    wall.addColorStop(1, "#0a2b25");
    g.fillStyle = wall;
    g.fillRect(0, 0, W, floorY + 2);
    g.strokeStyle = "rgba(210,240,225,.07)";
    g.lineWidth = 1.5;
    const tx = Math.max(30, W * .07);
    for (let x = 0; x < W; x += tx) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, floorY); g.stroke(); }
    for (let y = H * .08; y < floorY; y += tx) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    // 棋盘格地砖
    const fl = g.createLinearGradient(0, floorY, 0, H);
    fl.addColorStop(0, "#3a3340");
    fl.addColorStop(1, "#1c1824");
    g.fillStyle = fl;
    g.fillRect(0, floorY, W, H - floorY);
    for (let r = 0; r < 4; r++) {
      for (let c = -1; c < 7; c++) {
        if ((r + c) % 2) continue;
        const y0 = floorY + (H - floorY) * (r * .16 + .03), y1 = floorY + (H - floorY) * ((r + 1) * .18 + .03);
        g.fillStyle = "rgba(255,255,255,.05)";
        g.beginPath();
        g.moveTo((c + .5) * W / 6 - W * .04, y0); g.lineTo((c + 1.5) * W / 6 - W * .04, y0);
        g.lineTo((c + 1.5) * W / 6 + W * .03, y1); g.lineTo((c + .5) * W / 6 + W * .03, y1);
        g.closePath(); g.fill();
      }
    }
    g.fillStyle = "#071d19";
    g.fillRect(0, floorY - 4, W, 6);
    // 吊柜
    const ux0 = W * .21, ux1 = W * .68, uy0 = H * .095, uy1 = H * .245;
    g.fillStyle = "#1f5a4b";
    rr(g, ux0, uy0, ux1 - ux0, uy1 - uy0, W * .012); g.fill();
    g.strokeStyle = "rgba(255,255,255,.08)";
    g.lineWidth = 2;
    rr(g, ux0, uy0, ux1 - ux0, uy1 - uy0, W * .012); g.stroke();
    const doors = 4, dw = (ux1 - ux0) / doors;
    for (let i = 0; i < doors; i++) {
      const dx = ux0 + i * dw + dw * .08, dy = uy0 + (uy1 - uy0) * .1, dwd = dw * .84, dhd = (uy1 - uy0) * .8;
      g.fillStyle = "#2c725f";
      rr(g, dx, dy, dwd, dhd, W * .008); g.fill();
      g.strokeStyle = "rgba(8,30,25,.4)";
      g.lineWidth = 1.5;
      rr(g, dx, dy, dwd, dhd, W * .008); g.stroke();
      g.fillStyle = "#ffd98a";
      g.beginPath(); g.arc(dx + dwd * .82, dy + dhd * .62, Math.max(2.2, W * .007), 0, TAU); g.fill();
    }
    sleuthStringLights(g, ux0, uy0 - H * .012, ux1, uy0 - H * .012, H * .012, 8, now);
    // 台面 + 下柜
    g.fillStyle = "rgba(255,255,255,.05)";
    g.fillRect(W * .20, uy1 + H * .02, W * .5, H * .18);
    const cy = H * .448;
    const cg = g.createLinearGradient(0, cy, 0, cy + H * .03);
    cg.addColorStop(0, "#f2e6cc");
    cg.addColorStop(1, "#c9b48f");
    g.fillStyle = cg;
    rr(g, W * .19, cy, W * .5, H * .03, W * .008); g.fill();
    g.fillStyle = "#18493d";
    g.fillRect(W * .20, cy + H * .03, W * .48, floorY - cy - H * .03);
    for (let i = 0; i < 4; i++) {
      const dx = W * .20 + (i + .06) * (W * .48 / 4), dwd = (W * .48 / 4) * .88, dy = cy + H * .045, dhd = floorY - cy - H * .075;
      g.fillStyle = "#22604f";
      rr(g, dx, dy, dwd, dhd, W * .008); g.fill();
      g.fillStyle = "#ffd98a";
      g.beginPath(); g.arc(dx + dwd * .5, dy + dhd * .16, Math.max(2.2, W * .007), 0, TAU); g.fill();
    }
    g.fillStyle = "rgba(0,0,0,.25)";
    g.fillRect(W * .19, cy + H * .032, W * .5, H * .008);
    // 打开的冰箱
    const fx0 = W * .025, fx1 = W * .175, fy0 = H * .215, fy1 = floorY + H * .01;
    const fglow = g.createRadialGradient(fx1, (fy0 + fy1) / 2, 4, fx1, (fy0 + fy1) / 2, W * .28);
    fglow.addColorStop(0, "rgba(255,236,170,.42)");
    fglow.addColorStop(1, "rgba(255,236,170,0)");
    g.fillStyle = fglow;
    g.fillRect(0, 0, W * .55, H);
    g.fillStyle = "#dfe9ee";
    rr(g, fx0, fy0, fx1 - fx0, fy1 - fy0, W * .02); g.fill();
    g.strokeStyle = "rgba(60,80,100,.5)";
    g.lineWidth = 2;
    rr(g, fx0, fy0, fx1 - fx0, fy1 - fy0, W * .02); g.stroke();
    g.fillStyle = "#ffe9a8";
    rr(g, fx0 + W * .014, fy0 + H * .03, (fx1 - fx0) - W * .028, (fy1 - fy0) - H * .05, W * .014); g.fill();
    g.fillStyle = "rgba(120,80,30,.35)";
    for (let i = 1; i <= 3; i++) g.fillRect(fx0 + W * .014, fy0 + H * .03 + (i * (fy1 - fy0 - H * .05)) / 4, (fx1 - fx0) - W * .028, 3);
    [[.3, "#e5484d"], [.56, "#2f9a6b"], [.42, "#ffd76a"]].forEach(([t, c]) => {
      g.fillStyle = c;
      rr(g, fx0 + (fx1 - fx0) * t - W * .012, fy0 + H * .075, W * .024, H * .045, W * .006); g.fill();
    });
    g.fillStyle = "#cfdbe2";
    g.beginPath();
    g.moveTo(fx1, fy0); g.lineTo(fx1 + W * .06, fy0 + H * .018);
    g.lineTo(fx1 + W * .06, fy1 - H * .02); g.lineTo(fx1, fy1); g.closePath(); g.fill();
    g.strokeStyle = "rgba(50,70,90,.5)"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#f2c14e";
    rr(g, fx1 + W * .045, fy0 + H * .16, W * .008, H * .075, W * .004); g.fill();
    // 台面上的饼干罐
    const jarX = W * .36, jarY = cy;
    const jar = g.createLinearGradient(jarX - W * .05, 0, jarX + W * .05, 0);
    jar.addColorStop(0, "rgba(200,230,245,.68)");
    jar.addColorStop(.5, "rgba(255,255,255,.38)");
    jar.addColorStop(1, "rgba(170,210,235,.62)");
    g.fillStyle = jar;
    rr(g, jarX - W * .048, jarY - H * .085, W * .096, H * .085, W * .018); g.fill();
    g.strokeStyle = "rgba(255,255,255,.78)";
    g.lineWidth = Math.max(1.2, W * .004);
    rr(g, jarX - W * .048, jarY - H * .085, W * .096, H * .085, W * .018); g.stroke();
    g.fillStyle = "rgba(255,255,255,.4)";
    rr(g, jarX - W * .034, jarY - H * .078, W * .012, H * .06, W * .006); g.fill();
    g.fillStyle = "#fff3d6";
    rr(g, jarX - W * .036, jarY - H * .058, W * .072, H * .03, W * .008); g.fill();
    g.fillStyle = "#c8323e";
    g.font = `700 ${Math.max(9, W * .023)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("饼干", jarX, jarY - H * .043);
    g.fillStyle = "#d9a35c";
    [[-.02, .008], [.01, .006], [.024, .01]].forEach(([dx, dy]) => {
      g.beginPath(); g.arc(jarX + W * dx, jarY - H * dy, W * .007, 0, TAU); g.fill();
    });
    g.fillStyle = "#d9433f";
    rr(g, jarX + W * .058, jarY - H * .022, W * .042, H * .022, W * .006); g.fill();
    g.fillStyle = "#ffe08a";
    rr(g, jarX + W * .072, jarY - H * .022, W * .012, H * .022, W * .003); g.fill();
    // 碎屑一路撒向后门
    [[.405, .454], [.44, .456], [.46, .49], [.475, .535], [.50, .585], [.535, .622], [.575, .64], [.615, .646], [.655, .644], [.69, .65], [.725, .655], [.60, .655], [.635, .628]].forEach(([fx, fy], i) => {
      g.fillStyle = i % 2 ? "#d9a35c" : "#b97c3a";
      g.beginPath(); g.arc(W * fx + (hash(i * 5 + 1) - .5) * W * .012, H * fy, Math.max(1.8, W * (.005 + hash(i * 3) * .004)), 0, TAU); g.fill();
    });
    // 后门
    const dx0 = W * .71, dx1 = W * .955, dy0 = H * .20, dy1 = floorY + 2;
    g.fillStyle = "#e2cfa6";
    rr(g, dx0 - W * .016, dy0 - H * .018, (dx1 - dx0) + W * .032, (dy1 - dy0) + H * .018, W * .012); g.fill();
    const dgr = g.createLinearGradient(dx0, dy0, dx1, dy1);
    dgr.addColorStop(0, "#236355");
    dgr.addColorStop(1, "#143f35");
    g.fillStyle = dgr;
    rr(g, dx0, dy0, dx1 - dx0, dy1 - dy0, W * .008); g.fill();
    const pw = (dx1 - dx0) * .62, ph = (dy1 - dy0) * .3, pxx = dx0 + (dx1 - dx0 - pw) / 2, pyy = dy0 + H * .035;
    g.fillStyle = "#e2cfa6";
    rr(g, pxx - 5, pyy - 5, pw + 10, ph + 10, W * .006); g.fill();
    const psky = g.createLinearGradient(0, pyy, 0, pyy + ph);
    psky.addColorStop(0, "#08193a");
    psky.addColorStop(1, "#2b5488");
    g.fillStyle = psky;
    rr(g, pxx, pyy, pw, ph, W * .004); g.fill();
    g.save();
    rr(g, pxx, pyy, pw, ph, W * .004); g.clip();
    g.fillStyle = "rgba(232,242,255,.92)";
    g.beginPath(); g.arc(pxx + pw * .72, pyy + ph * .32, Math.min(pw, ph) * .14, 0, TAU); g.fill();
    g.fillStyle = "#0c2547";
    for (let i = 0; i < 3; i++) {
      const bx = pxx + pw * (.2 + i * .28), bh2 = ph * (.32 + (i % 2) * .12);
      g.beginPath(); g.moveTo(bx - pw * .1, pyy + ph * .86); g.lineTo(bx, pyy + ph * .86 - bh2); g.lineTo(bx + pw * .1, pyy + ph * .86); g.closePath(); g.fill();
    }
    g.fillStyle = "#dbe9ff";
    g.beginPath();
    g.moveTo(pxx, pyy + ph); g.lineTo(pxx, pyy + ph * .84);
    g.quadraticCurveTo(pxx + pw * .5, pyy + ph * .74, pxx + pw, pyy + ph * .86);
    g.lineTo(pxx + pw, pyy + ph); g.closePath(); g.fill();
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 12; i++) {
      g.globalAlpha = .5 + .4 * Math.sin(now * 2 + i);
      g.beginPath(); g.arc(pxx + ((hash(i * 3 + 2) + now * .02) % 1) * pw, pyy + ((hash(i * 5 + 7) + now * .04) % 1) * ph, 1.6, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
    g.fillStyle = "#e2cfa6";
    g.fillRect(pxx + pw / 2 - 2.5, pyy, 5, ph);
    g.fillRect(pxx, pyy + ph / 2 - 2.5, pw, 5);
    g.strokeStyle = "rgba(255,255,255,.12)";
    g.lineWidth = 2;
    rr(g, dx0 + (dx1 - dx0) * .14, pyy + ph + H * .045, (dx1 - dx0) * .72, (dy1 - (pyy + ph + H * .045)) * .62, W * .01); g.stroke();
    // 门把 + 煤灰手印
    const hx = dx0 + (dx1 - dx0) * .14, hy = dy0 + (dy1 - dy0) * .58;
    g.fillStyle = "#f2c14e";
    rr(g, hx - W * .012, hy - H * .012, W * .032, H * .022, W * .008); g.fill();
    g.save();
    g.fillStyle = "rgba(18,16,20,.82)";
    g.strokeStyle = "rgba(18,16,20,.82)";
    g.lineCap = "round";
    const palmX = hx + W * .026, palmY = hy + H * .012;
    g.beginPath(); g.ellipse(palmX, palmY, W * .015, H * .014, .25, 0, TAU); g.fill();
    g.lineWidth = Math.max(3, W * .011);
    const fingerEnds = [[-.02, -.052], [.004, -.062], [.03, -.058], [.05, -.042]];
    fingerEnds.forEach(([dx, dy]) => {
      g.beginPath(); g.moveTo(palmX + dx * W * .5, palmY + dy * H * .25); g.lineTo(palmX + dx * W, palmY + dy * H); g.stroke();
    });
    g.beginPath(); g.moveTo(palmX - W * .008, palmY + H * .004); g.lineTo(palmX - W * .028, palmY - H * .018); g.stroke();
    g.fillStyle = "rgba(18,16,20,.4)";
    g.beginPath(); g.arc(palmX + W * .046, palmY + H * .022, W * .006, 0, TAU); g.arc(palmX - W * .02, palmY + H * .032, W * .005, 0, TAU); g.fill();
    g.restore();
    // 门槛雪水 + 小脚印 + 白胡子
    const thx = W * .80, thy = H * .664;
    g.fillStyle = "rgba(170,215,250,.78)";
    g.beginPath(); g.ellipse(thx - W * .01, thy + H * .012, W * .062, H * .021, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath(); g.ellipse(thx - W * .03, thy + H * .006, W * .02, H * .006, 0, 0, TAU); g.fill();
    sleuthBootPrint(g, thx + W * .036, thy - H * .006, W * .022, -.5, "rgba(120,160,210,.55)");
    ["#ffffff", "#f1ece2", "#ffffff"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath(); g.arc(thx - W * .022 + i * W * .016, thy + H * .002 - (i % 2) * H * .006, W * .008, 0, TAU); g.fill();
    });
    g.fillStyle = "#8a3a34";
    rr(g, thx - W * .085, thy + H * .046, W * .17, H * .026, W * .01); g.fill();
    g.strokeStyle = "rgba(255,220,170,.3)";
    g.lineWidth = 2;
    rr(g, thx - W * .075, thy + H * .052, W * .15, H * .014, W * .006); g.stroke();
    const lampG = g.createRadialGradient(W * .5, H * .04, 10, W * .5, H * .04, W * .7);
    lampG.addColorStop(0, "rgba(255,220,150,.2)");
    lampG.addColorStop(1, "rgba(255,220,150,0)");
    g.fillStyle = lampG;
    g.fillRect(0, 0, W, H);
    drawSleuthDetective(g, now, W * .56, H * .712, friendSizeS(), { tilt: -.02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 3 站：后院 · 雪地 ——
  function drawSleuthYard(g, W, H, now) {
    const hz = H * .43;
    const S = Math.min(W, H);
    sleuthNightBase(g, W, H, hz, now, {
      moonX: .22, moonY: .2, moonR: .05, aurora: .35, farCol: "#0f2a4e", seed: 19,
      groundFar: "#a6c3e3", groundNear: "#cfe1f6", groundDeep: "#e3eefb",
    });
    // 雪坡起伏
    g.fillStyle = "rgba(255,255,255,.5)";
    g.beginPath(); g.ellipse(W * .52, H * .5, W * .42, H * .03, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(120,155,215,.18)";
    g.beginPath(); g.ellipse(W * .55, H * .525, W * .3, H * .016, 0, 0, TAU); g.fill();
    // 院门外的小路 + 远处街灯
    const gateX = W * .60, gateW = W * .12;
    g.fillStyle = "rgba(150,185,225,.55)";
    g.beginPath();
    g.moveTo(gateX, H * .64); g.lineTo(gateX + gateW, H * .64);
    g.quadraticCurveTo(W * .72, H * .52, W * .69, hz + H * .01);
    g.lineTo(W * .67, hz + H * .01);
    g.quadraticCurveTo(W * .68, H * .52, gateX + gateW * .3, H * .64);
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,214,130,.24)";
    g.beginPath(); g.arc(W * .68, hz + H * .035, W * .05, 0, TAU); g.fill();
    g.fillStyle = "#ffe1a0";
    g.beginPath(); g.arc(W * .68, hz + H * .035, W * .008, 0, TAU); g.fill();
    // 房子（左侧）
    const hx = -W * .02, hw = W * .3, hy = H * .19, hb = H * .635;
    const hg = g.createLinearGradient(0, hy, 0, hb);
    hg.addColorStop(0, "#8a5238");
    hg.addColorStop(1, "#5d3424");
    g.fillStyle = hg;
    rr(g, hx, hy, hw, hb - hy, W * .012); g.fill();
    g.strokeStyle = "rgba(40,18,10,.28)";
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const y = hy + (hb - hy) * i / 6;
      g.beginPath(); g.moveTo(hx, y); g.lineTo(hx + hw, y); g.stroke();
    }
    g.fillStyle = "#f7fbff";
    g.beginPath();
    g.moveTo(hx - W * .02, hy + 2);
    g.quadraticCurveTo(hx + hw * .5, hy - H * .055, hx + hw + W * .02, hy + 2);
    g.quadraticCurveTo(hx + hw * .5, hy + H * .012, hx - W * .02, hy + 2);
    g.closePath(); g.fill();
    // 暖窗
    const winX = W * .05, winY = H * .305, winW = W * .08, winH = H * .125;
    g.fillStyle = "#d9c193";
    rr(g, winX - 5, winY - 5, winW + 10, winH + 10, 6); g.fill();
    const wgl = g.createRadialGradient(winX + winW / 2, winY + winH / 2, 2, winX + winW / 2, winY + winH / 2, W * .12);
    wgl.addColorStop(0, "rgba(255,214,130,.5)");
    wgl.addColorStop(1, "rgba(255,214,130,0)");
    g.fillStyle = wgl;
    g.beginPath(); g.arc(winX + winW / 2, winY + winH / 2, W * .12, 0, TAU); g.fill();
    g.fillStyle = "#ffd98a";
    rr(g, winX, winY, winW, winH, 3); g.fill();
    g.fillStyle = "#d9c193";
    g.fillRect(winX + winW / 2 - 2, winY, 4, winH);
    g.fillRect(winX, winY + winH / 2 - 2, winW, 4);
    g.fillStyle = "rgba(120,60,20,.35)";
    g.fillRect(winX + 2, winY + winH * .62, winW - 4, 3);
    // 后门（开着，暖光）
    const doorX = W * .16, doorW = W * .088, doorY = H * .30, doorB = hb;
    g.fillStyle = "#d9c193";
    rr(g, doorX - 6, doorY - 8, doorW + 12, doorB - doorY + 8, 6); g.fill();
    const dg = g.createLinearGradient(0, doorY, 0, doorB);
    dg.addColorStop(0, "#ffe19a");
    dg.addColorStop(1, "#f29b45");
    g.fillStyle = dg;
    g.fillRect(doorX, doorY, doorW, doorB - doorY);
    g.fillStyle = "rgba(90,40,14,.55)";
    g.fillRect(doorX + doorW * .15, doorB - H * .052, doorW * .7, H * .012);
    g.fillRect(doorX + doorW * .2, doorB - H * .04, doorW * .12, H * .04);
    g.fillRect(doorX + doorW * .6, doorB - H * .04, doorW * .12, H * .04);
    g.fillStyle = "#6d3d29";
    g.beginPath();
    g.moveTo(doorX + doorW, doorY); g.lineTo(doorX + doorW + W * .03, doorY + H * .014);
    g.lineTo(doorX + doorW + W * .03, doorB - H * .008); g.lineTo(doorX + doorW, doorB);
    g.closePath(); g.fill();
    const spill = g.createLinearGradient(doorX + doorW / 2, doorB, doorX + doorW / 2, doorB + H * .13);
    spill.addColorStop(0, "rgba(255,200,115,.44)");
    spill.addColorStop(1, "rgba(255,200,115,0)");
    g.fillStyle = spill;
    g.beginPath();
    g.moveTo(doorX, doorB); g.lineTo(doorX + doorW, doorB);
    g.lineTo(doorX + doorW + W * .13, doorB + H * .15); g.lineTo(doorX - W * .08, doorB + H * .15);
    g.closePath(); g.fill();
    sleuthStringLights(g, W * .018, H * .225, W * .285, H * .24, H * .026, 6, now);
    // 栅栏（中间留出敞开的院门）
    const fenceY = H * .47, fenceB = H * .56;
    [[.30, .56], [.70, .84]].forEach(([a, b]) => {
      g.fillStyle = "#6a4a30";
      g.fillRect(W * a, fenceY + H * .035, W * (b - a), H * .022);
      g.fillStyle = "#7d5a3c";
      g.fillRect(W * a, fenceY + H * .075, W * (b - a), H * .022);
      g.fillStyle = "rgba(247,251,255,.92)";
      g.beginPath(); g.ellipse(W * (a + b) / 2, fenceY + H * .032, W * (b - a) * .5, H * .01, 0, 0, TAU); g.fill();
    });
    for (let i = 0; i < 14; i++) {
      const x = W * (.30 + i * .04);
      if (x > W * .555 && x < W * .70) continue;
      g.fillStyle = i % 2 ? "#6a4a30" : "#74523a";
      g.beginPath();
      g.moveTo(x, fenceB); g.lineTo(x, fenceY + H * .02); g.lineTo(x + W * .017, fenceY + H * .006);
      g.lineTo(x + W * .034, fenceY + H * .02); g.lineTo(x + W * .034, fenceB);
      g.closePath(); g.fill();
      g.fillStyle = "#f7fbff";
      g.beginPath(); g.ellipse(x + W * .017, fenceY + H * .01, W * .02, H * .009, 0, 0, TAU); g.fill();
    }
    [[.56, 1], [.705, -1]].forEach(([fx, dir]) => {
      const px = W * fx;
      g.fillStyle = "#5a3d28";
      g.fillRect(px - W * .012, fenceY - H * .015, W * .024, fenceB - fenceY + H * .02);
      g.fillStyle = "#f7fbff";
      g.beginPath(); g.ellipse(px, fenceY - H * .016, W * .02, H * .012, 0, 0, TAU); g.fill();
      g.fillStyle = "#6a4a30";
      g.beginPath();
      g.moveTo(px + dir * W * .012, fenceY + H * .02); g.lineTo(px + dir * W * .075, fenceY + H * .045);
      g.lineTo(px + dir * W * .075, fenceB - H * .01); g.lineTo(px + dir * W * .012, fenceB);
      g.closePath(); g.fill();
      g.strokeStyle = "rgba(255,230,190,.25)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(px + dir * W * .028, fenceY + H * .042); g.lineTo(px + dir * W * .065, fenceY + H * .056); g.stroke();
    });
    // 雪人
    drawSleuthSnowman(g, W * .952, H * .648, S * .145, now);
    // 大靴印：后门 → 院门
    [[.255, .648, -.05], [.31, .66, -.1], [.365, .652, -.14], [.42, .638, -.2], [.475, .622, -.24], [.53, .608, -.18], [.585, .598, -.08]].forEach(([fx, fy, a]) => {
      g.fillStyle = "rgba(255,255,255,.32)";
      g.beginPath(); g.ellipse(W * fx - W * .006, H * fy + H * .012, S * .045, H * .008, a, 0, TAU); g.fill();
      sleuthBootPrint(g, W * fx, H * fy, S * .044, a, "rgba(44,58,92,.66)");
    });
    // 半埋的礼物包装纸
    const gx = W * .295, gy = H * .616;
    g.fillStyle = "#f3f9ff";
    g.beginPath(); g.ellipse(gx - W * .01, gy + H * .02, W * .058, H * .024, .1, 0, TAU); g.fill();
    g.save();
    g.translate(gx, gy);
    g.rotate(.3);
    g.fillStyle = "#e5484d";
    rr(g, -W * .04, -H * .022, W * .08, H * .042, W * .006); g.fill();
    g.fillStyle = "#ffe08a";
    g.fillRect(-W * .009, -H * .022, W * .018, H * .042);
    g.fillRect(-W * .04, -H * .005, W * .08, H * .009);
    g.strokeStyle = "rgba(255,255,255,.85)";
    g.lineWidth = Math.max(2, W * .006);
    rr(g, -W * .04, -H * .022, W * .08, H * .042, W * .006); g.stroke();
    g.restore();
    g.fillStyle = "#f3f9ff";
    g.beginPath(); g.ellipse(gx - W * .004, gy + H * .019, W * .046, H * .017, .1, 0, TAU); g.fill();
    g.fillStyle = "rgba(120,155,215,.22)";
    g.beginPath(); g.ellipse(gx + W * .006, gy + H * .024, W * .034, H * .009, .1, 0, TAU); g.fill();
    // 篱笆柱上的白绒毛
    const fxp = W * .73, fyp = H * .452;
    g.fillStyle = "rgba(255,255,255,.92)";
    g.beginPath(); g.ellipse(fxp, fyp + H * .008, W * .032, H * .009, 0, 0, TAU); g.fill();
    ["#ffffff", "#f0ebe2", "#e5484d", "#ffffff"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath(); g.arc(fxp + (i - 1.5) * W * .012, fyp - (i % 2) * H * .009, S * .014, 0, TAU); g.fill();
    });
    drawSleuthDetective(g, now, W * .755, H * .712, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 4 站：雪夜街道 ——
  function drawCandyShop(g, cx, baseY, u, now) {
    g.save();
    g.translate(cx, baseY);
    g.scale(u, u);
    g.fillStyle = "#8c3b4a";
    rr(g, -.55, -.95, 1.1, .95, .06); g.fill();
    g.fillStyle = "#a84a5c";
    rr(g, -.55, -.95, 1.1, .2, .06); g.fill();
    g.fillStyle = "#f7fbff";
    g.beginPath();
    g.moveTo(-.66, -.9);
    g.quadraticCurveTo(0, -1.3, .66, -.9);
    g.quadraticCurveTo(0, -.82, -.66, -.9);
    g.closePath(); g.fill();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "#fff3dc" : "#d9433f";
      g.beginPath();
      g.moveTo(-.5 + i * .166, -.66); g.lineTo(-.5 + (i + 1) * .166, -.66);
      g.lineTo(-.56 + (i + 1) * .18, -.5); g.lineTo(-.56 + i * .18, -.5);
      g.closePath(); g.fill();
    }
    g.fillStyle = "#ffd98a";
    rr(g, -.38, -.46, .38, .32, .05); g.fill();
    g.fillStyle = "rgba(90,40,20,.55)";
    rr(g, -.34, -.2, .3, .055, .02); g.fill();
    g.fillStyle = "#ffe08a";
    rr(g, .08, -.44, .34, .2, .04); g.fill();
    g.fillStyle = "#7a2a22";
    // 注意：这里处于 g.scale(u,u) 的局部坐标系里，字号必须换算成局部单位，否则会被放大 u 倍
    const labelPx = clamp(u * .17, 11, 22);
    g.font = `700 ${(labelPx / u).toFixed(4)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("糖果", .25, -.335);
    g.fillStyle = "#5b2733";
    rr(g, .1, -.13, .22, .13, .03); g.fill();
    g.fillStyle = "#ffd76a";
    g.beginPath(); g.arc(.28, -.065, .016, 0, TAU); g.fill();
    const gl = g.createRadialGradient(0, -.4, .05, 0, -.4, 1.0);
    gl.addColorStop(0, "rgba(255,214,130,.26)");
    gl.addColorStop(1, "rgba(255,214,130,0)");
    g.fillStyle = gl;
    g.beginPath(); g.arc(0, -.4, 1.0, 0, TAU); g.fill();
    g.restore();
  }

  function drawParkGate(g, W, H, now, glow) {
    const S = Math.min(W, H);
    const gx0 = W * .835, gx1 = W * .995, top = H * .405, base = H * .635;
    // 牌坊后的松树
    sleuthMiniPine(g, W * .895, base + 2, S * .3, { snow: true, lit: false, glow: false });
    sleuthMiniPine(g, W * .962, base + 4, S * .24, { snow: true, lit: false, glow: true });
    // 门内的暖光
    const gg = g.createRadialGradient((gx0 + gx1) / 2, base - H * .07, 4, (gx0 + gx1) / 2, base - H * .07, W * .12);
    gg.addColorStop(0, "rgba(255,220,140,.4)");
    gg.addColorStop(1, "rgba(255,220,140,0)");
    g.fillStyle = gg;
    g.beginPath(); g.arc((gx0 + gx1) / 2, base - H * .07, W * .12, 0, TAU); g.fill();
    // 石柱
    [[gx0, W * .042], [gx1 - W * .042, W * .042]].forEach(([px, pw]) => {
      const pg = g.createLinearGradient(px, 0, px + pw, 0);
      pg.addColorStop(0, "#7b8ba6");
      pg.addColorStop(1, "#4a5b7c");
      g.fillStyle = pg;
      rr(g, px, top + H * .035, pw, base - top - H * .035, W * .01); g.fill();
      g.strokeStyle = "rgba(20,30,55,.45)";
      g.lineWidth = 2;
      rr(g, px, top + H * .035, pw, base - top - H * .035, W * .01); g.stroke();
      g.fillStyle = "#f7fbff";
      rr(g, px - W * .008, top + H * .018, pw + W * .016, H * .03, W * .012); g.fill();
      g.fillStyle = "rgba(170,200,235,.55)";
      rr(g, px + pw * .12, top + H * .014, pw * .3, H * .01, W * .006); g.fill();
    });
    // 横匾
    const bw = gx1 - gx0 - W * .01;
    g.fillStyle = "#7a4a2a";
    rr(g, gx0 - W * .004, top + H * .04, bw + W * .008, H * .07, W * .012); g.fill();
    g.strokeStyle = "#e2b96a"; g.lineWidth = Math.max(2, W * .004);
    rr(g, gx0 + W * .004, top + H * .047, bw - W * .008, H * .056, W * .01); g.stroke();
    g.fillStyle = "#ffe9b5";
    g.font = `700 ${clamp(bw * .2, 10, 26)}px "Noto Serif SC", "Songti SC", "SimSun", serif`;
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("松林公园", (gx0 + gx1) / 2, top + H * .076);
    // 积雪
    g.fillStyle = "#f7fbff";
    g.beginPath(); g.ellipse((gx0 + gx1) / 2, top + H * .038, bw * .46, H * .014, 0, 0, TAU); g.fill();
    if (glow) {
      const gl = g.createRadialGradient((gx0 + gx1) / 2, top + H * .07, 4, (gx0 + gx1) / 2, top + H * .07, W * .16);
      gl.addColorStop(0, "rgba(255,220,140,.22)");
      gl.addColorStop(1, "rgba(255,220,140,0)");
      g.fillStyle = gl;
      g.beginPath(); g.arc((gx0 + gx1) / 2, top + H * .07, W * .16, 0, TAU); g.fill();
    }
  }

  function drawSleuthStreet(g, W, H, now) {
    const hz = H * .43;
    const S = Math.min(W, H);
    sleuthNightBase(g, W, H, hz, now, {
      moonX: .77, moonY: .19, moonR: .048, aurora: .25, farCol: "#10294c", town: true, seed: 41,
      groundFar: "#a3c1e2", groundNear: "#ccdff5", groundDeep: "#e4eefb",
    });
    const hsU = Math.min(H * .17, W * .38);
    // 糖果铺和两侧木屋
    drawCandyShop(g, W * .33, H * .598, hsU * .92, now);
    g.save(); g.translate(W * .055, H * .59); g.scale(hsU, hsU); scHouse(g, { h3: .12 }, "town", { lamp: 1 }); g.restore();
    g.save(); g.translate(W * .745, H * .61); g.scale(hsU * .8, hsU * .8); scHouse(g, { h3: .5 }, "town", { lamp: 1 }); g.restore();
    // 雪堤
    g.fillStyle = "rgba(246,251,255,.9)";
    g.beginPath(); g.ellipse(W * .45, H * .612, W * .34, H * .026, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(120,155,215,.2)";
    g.beginPath(); g.ellipse(W * .47, H * .622, W * .26, H * .014, 0, 0, TAU); g.fill();
    // 公园牌坊
    drawParkGate(g, W, H, now, true);
    // 路灯
    const u = Math.min(H * .2, W * .36);
    const base = H * .68, lampX = W * .17;
    const lg = g.createRadialGradient(lampX + u * .3, base - u * 1.62, 2, lampX + u * .3, base - u * 1.62, u * .95);
    lg.addColorStop(0, "rgba(255,220,140,.5)");
    lg.addColorStop(1, "rgba(255,220,140,0)");
    g.fillStyle = lg;
    g.beginPath(); g.arc(lampX + u * .3, base - u * 1.62, u * .95, 0, TAU); g.fill();
    g.save(); g.translate(lampX, base); g.scale(u, u); scLamp(g, { glow: 1, snow: true }); g.restore();
    // 红手套挂在灯臂上
    const mx = lampX + u * .3, my = base - u * 1.70;
    g.save();
    g.translate(mx + u * .04, my + u * .06);
    g.rotate(.22);
    g.fillStyle = "#e5484d";
    rr(g, -u * .03, 0, u * .06, u * .088, u * .022); g.fill();
    g.beginPath(); g.ellipse(-u * .03, u * .036, u * .022, u * .034, -.5, 0, TAU); g.fill();
    g.fillStyle = "#fff7ee";
    rr(g, -u * .035, -u * .012, u * .07, u * .024, u * .01); g.fill();
    g.restore();
    ["#ffffff", "#f0ebe2"].forEach((c, i) => {
      g.fillStyle = c;
      g.beginPath(); g.arc(mx + u * .08 + i * u * .014, my + u * .085 - i * u * .006, u * .013, 0, TAU); g.fill();
    });
    // 远处小路灯
    g.save(); g.translate(W * .62, H * .615); g.scale(u * .58, u * .58); scLamp(g, { glow: 1, snow: true }); g.restore();
    // 雪橇滑痕
    const trackPath = off => {
      g.beginPath();
      g.moveTo(W * .22, H * (.705 + off));
      g.bezierCurveTo(W * .36, H * (.705 + off), W * .44, H * (.668 + off), W * .56, H * (.668 + off));
      g.bezierCurveTo(W * .66, H * (.668 + off), W * .74, H * (.642 + off), W * .835, H * (.598 + off));
    };
    [0, .022].forEach(off => {
      g.strokeStyle = "rgba(104,136,188,.55)";
      g.lineWidth = Math.max(4, S * .014);
      g.lineCap = "round";
      trackPath(off); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.85)";
      g.lineWidth = Math.max(1.6, S * .005);
      trackPath(off + .006); g.stroke();
    });
    [[.27, .708, .1], [.315, .712, .05], [.36, .708, 0], [.405, .696, -.05], [.45, .684, -.12], [.495, .676, -.16], [.54, .672, -.2]].forEach(([fx, fy, a]) => {
      sleuthBootPrint(g, W * fx, H * fy, S * .036, a, "rgba(44,58,92,.6)");
    });
    // 雪里的驯鹿铃铛
    drawSleuthBell(g, W * .655, H * .692, S * .085, now);
    drawSleuthDetective(g, now, W * .10, H * .712, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 5 站：松林公园 · 大树后（找到圣诞老人） ——
  function drawSleuthPeek(g, L, now) {
    // 树后露出的一角：红帽尖 + 白绒球 + 礼物袋一角
    const x = L.peekX, y = L.peekY, u = L.u;
    g.save();
    g.translate(x, y + Math.sin(now * 2.6) * u * .012);
    // 礼物袋角
    g.fillStyle = "#9c612c";
    g.beginPath();
    g.moveTo(-u * .1, u * .42); g.quadraticCurveTo(u * .1, u * .1, u * .34, u * .26);
    g.quadraticCurveTo(u * .36, u * .46, u * .12, u * .5); g.closePath(); g.fill();
    g.fillStyle = "#c98d50";
    g.beginPath(); g.ellipse(u * .08, u * .34, u * .16, u * .1, -.4, 0, TAU); g.fill();
    // 红帽尖
    g.fillStyle = "#e5484d";
    g.beginPath();
    g.moveTo(-u * .1, -.12 * u); g.quadraticCurveTo(u * .16, -.42 * u, u * .48, -.28 * u);
    g.quadraticCurveTo(u * .36, -.02 * u, u * .1, .08 * u); g.closePath(); g.fill();
    g.fillStyle = "#fff7ee";
    rr(g, -u * .02, -.1 * u, u * .36, u * .12, u * .06); g.fill();
    g.beginPath(); g.arc(u * .52, -.27 * u, u * .095, 0, TAU); g.fill();
    g.restore();
  }

  function drawSleuthRevealSanta(g, now, L) {
    const t = sleuth.revealT;
    if (t < 1.05) return;
    const s = L.santaH / 100;
    let x, bob = 0, tilt = 0, armR, armL, mood = "run", phase;
    if (t < 1.95) {
      const p = clamp((t - 1.05) / .26, 0, 1);
      x = lerp(L.santaHideX, L.santaPopX, easeOutBack(p));
      tilt = Math.sin(t * 26) * .05 * clamp((t - 1.3) / .3, 0, 1);
      armR = 1.5 + Math.sin(t * 26) * .12;
      armL = 1.34 - Math.sin(t * 26) * .1;
      bob = Math.abs(Math.sin(t * 15)) * 3 * s;
      phase = t * 22;
    } else {
      const p = clamp((t - 1.95) / 1.0, 0, 1);
      x = L.santaPopX + easeInQuad(p) * (viewS.W * 1.28 - L.santaPopX);
      tilt = .17;
      bob = Math.abs(Math.sin(t * 25)) * 4 * s;
      armR = .58 + Math.sin(t * 25) * .32;
      armL = .46 - Math.sin(t * 25) * .32;
      phase = t * 25;
    }
    // 影子
    g.fillStyle = "rgba(60,90,150,.26)";
    g.beginPath(); g.ellipse(x, L.santaBaseY + 2, 26 * s, 6.5 * s, 0, 0, TAU); g.fill();
    // 受惊汗珠
    if (t < 2.0) {
      for (let i = 0; i < 4; i++) {
        const life = (now * 1.8 + i * .25) % 1;
        const px = x + (i % 2 ? 1 : -1) * (16 + life * 22) * s;
        const py = L.santaBaseY - (88 - Math.sin(life * Math.PI) * 16 + i * 5) * s;
        g.fillStyle = `rgba(196,236,255,${((1 - life) * .9).toFixed(3)})`;
        g.beginPath(); g.ellipse(px, py, 2.6 * s, 4.2 * s, i % 2 ? .5 : -.5, 0, TAU); g.fill();
      }
    }
    g.save();
    g.translate(x, L.santaBaseY - bob - 50 * s);
    g.rotate(tilt);
    g.scale(s, s);
    paintSantaFront(g, {
      mood, phase,
      armR, armL,
      hatSway: Math.sin(t * 28) * .09,
    });
    g.restore();
  }

  function drawSleuthForest(g, W, H, now) {
    const L = sleuthForestLayout();
    const S = Math.min(W, H);
    const hz = H * .44;
    const reveal = sleuth.mode === "reveal" || sleuth.mode === "chase";
    const t = sleuth.revealT;
    sleuthNightBase(g, W, H, hz, now, {
      moonX: .24, moonY: .19, moonR: .05, aurora: .95, farCol: "#0d2a50", seed: 63,
      groundFar: "#9fbde0", groundNear: "#c9ddf4", groundDeep: "#e2edfb",
    });
    // 远近松林
    for (let i = 0; i < 9; i++) {
      sleuthPineSil(g, W * (.05 + i * .112) + (i % 2) * W * .03, hz + H * .012, H * (.09 + (i % 3) * .035), "#0c2547");
    }
    sleuthMiniPine(g, W * .07, H * .71, S * .36, { snow: true, lit: false, glow: false });
    sleuthMiniPine(g, W * .155, H * .69, S * .24, { snow: true, lit: true, glow: false });
    sleuthMiniPine(g, W * .955, H * .705, S * .38, { snow: true, lit: true, glow: true });
    // 雪地微光小径
    g.fillStyle = "rgba(255,255,255,.4)";
    g.beginPath(); g.ellipse(L.treeX, H * .705, L.canopy * 1.5, H * .03, 0, 0, TAU); g.fill();
    // 绕树转圈的脚印（部分被树挡住）
    [[.235, .702, .12], [.275, .712, .06], [.315, .714, 0], [.355, .708, -.08], [.395, .698, -.12], [.80, .702, -.16], [.845, .69, -.26]].forEach(([fx, fy, a]) => {
      sleuthBootPrint(g, W * fx, H * fy, S * .04, a, "rgba(44,58,92,.62)");
    });
    // 雪里的铃铛
    drawSleuthBell(g, L.bellX, L.bellY, S * .085, now);
    // 树后的线索（找到前/过场中还在躲）
    if (!reveal) drawSleuthPeek(g, L, now);
    // 圣诞老人（画在大树之前，从树后探出来再逃跑）
    if (reveal && t >= 1.05) drawSleuthRevealSanta(g, now, L);
    // 大树（被撞得晃两下）
    const shake = sleuth.treeShake > 0 ? Math.sin(t * 46) * sleuth.treeShake * L.u * .06 : 0;
    drawBigTree(g, L.treeX + shake, L.baseY + L.u * .05, L.th, now);
    // 掉落的礼物盒（圣诞老人被吓得掉出来的）
    if (reveal && t >= 1.5) {
      const dp = clamp((t - 1.5) / .32, 0, 1);
      const gy = L.santaBaseY - L.santaH * .11;
      const gxp = L.santaPopX - L.santaH * .34;
      const sz = L.santaH * .3 * (0.6 + .4 * easeOutBack(dp));
      drawGiftImage(g, 0, gxp, gy - (1 - dp) * (1 - dp) * L.santaH * .32, sz, .18);
    }
    // 小侦探
    let fx = L.friendStartX, friendWalk = null, friendTilt = .02;
    if (reveal) {
      const wp = clamp(t / 1.05, 0, 1);
      fx = lerp(L.friendStartX, L.friendTargetX, smoothstep(0, 1, wp));
      if (t < 1.05) { friendWalk = t * 21; friendTilt = .1; }
      else if (t < 2.1) { friendTilt = .04 + Math.sin(clamp((t - 1.05) / .2, 0, 1) * Math.PI) * -.12; }
      else { friendTilt = .12; friendWalk = t * 24; fx = Math.min(L.friendTargetX + L.u * .5, L.friendTargetX + easeInQuad(clamp((t - 2.1) / 1.2, 0, 1)) * L.u * 1.2); }
    }
    drawSleuthDetective(g, now, fx, L.baseY + 4, L.friendSize, { walk: friendWalk, tilt: friendTilt });
    // 对白气泡
    if (reveal) {
      const fs = clamp(L.friendSize * .1, 12, 16);
      if (t > .1 && t < 1.05) {
        g.save(); g.globalAlpha = clamp((1.05 - t) / .15, 0, 1);
        drawBubble(g, fx, L.baseY - L.friendSize * 1.16 - 10, "嘘…绕到树后看看", { pop: (t - .1) / .22, tail: "right", tailDir: "down", size: fs, color: "#1e5a44", bg: "#fffdf2", stroke: "rgba(60,110,80,.4)" });
        g.restore();
      }
      if (t > 1.16 && t < 2.02) {
        const santaX = L.santaPopX;
        drawBubble(g, santaX, L.santaBaseY - L.santaH * 1.2 - 6, "被发现了？！", { pop: (t - 1.16) / .22, tail: "left", tailDir: "down", size: clamp(L.santaH * .105, 12, 17), color: "#7a2a24", bg: "#fff7e6", stroke: "rgba(150,60,45,.4)" });
      }
      if (t > 1.98 && t < 2.78) {
        const p = clamp((t - 1.95) / 1.0, 0, 1);
        const santaX = L.santaPopX + easeInQuad(p) * (viewS.W * 1.28 - L.santaPopX);
        g.save(); g.globalAlpha = clamp((2.78 - t) / .18, 0, 1);
        drawBubble(g, Math.min(viewS.W - 52, santaX), L.santaBaseY - L.santaH * 1.2 - 6, "快跑快跑！", { pop: (t - 1.98) / .18, tail: "left", tailDir: "down", size: clamp(L.santaH * .105, 12, 17), color: "#7a2a24", bg: "#fff7e6", stroke: "rgba(150,60,45,.4)" });
        g.restore();
      }
      if (t > 2.2 && t < 3.4) {
        g.save(); g.globalAlpha = clamp((3.4 - t) / .2, 0, 1);
        drawBubble(g, fx, L.baseY - L.friendSize * 1.16 - 10, "站住！别跑！", { pop: (t - 2.2) / .2, tail: "right", tailDir: "down", size: fs, color: "#1e5a44", bg: "#fffdf2", stroke: "rgba(60,110,80,.4)" });
        g.restore();
      }
    }
    sleuthVignette(g, W, H);
  }

  function renderSleuth(now) {
    if (!sleuthCtx) return;
    const g = sleuthCtx, W = viewS.W, H = viewS.H;
    g.setTransform(viewS.dpr, 0, 0, viewS.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const idx = sleuth.scene;
    if (idx === 0) drawSleuthLiving(g, W, H, now);
    else if (idx === 1) drawSleuthKitchen(g, W, H, now);
    else if (idx === 2) drawSleuthYard(g, W, H, now);
    else if (idx === 3) drawSleuthStreet(g, W, H, now);
    else drawSleuthForest(g, W, H, now);
    if (idx >= 2) drawSnowfall(g, 1);
    drawFxLayer(g);
  }

  // ———————————————————————— 调试接口（自动化测试用） ————————————————————————
  function debugSnapshot() {
    return {
      mode: run.mode,
      time: +run.time.toFixed(3),
      gifts: run.gifts,
      score: run.score,
      x2: +run.x2.toFixed(2),
      mult: run.mult,
      speed: +run.speed.toFixed(2),
      traveled: +run.traveled.toFixed(1),
      biome: run.biomeIndex,
      catchT: +run.catchT.toFixed(2),
      finishShown: run.finishShown,
      player: {
        lane: player.lane, x: +player.x.toFixed(2), y: +player.y.toFixed(2),
        grounded: player.grounded, sliding: +player.sliding.toFixed(2),
        onRoof: player.onRoof, invuln: +player.invuln.toFixed(2),
      },
      entities: run.entities.map(e => ({
        type: e.type, kind: e.kind || null, lane: e.lane, z: +e.z.toFixed(2),
        y: e.y != null ? e.y : null, length: e.length || null, height: e.height || null,
        taken: !!e.taken, roof: e.roofGifts ? e.roofGifts.length : undefined,
      })),
      finishVisible: els.finish.classList.contains("is-visible"),
      startVisible: els.start.classList.contains("is-visible"),
      pauseVisible: els.pause.classList.contains("is-visible"),
      countdownText: els.countdown.textContent,
      hud: {
        gifts: els.gifts.textContent, score: els.score.textContent, chase: els.chaseText.textContent,
      },
    };
  }

  function debugAdvance(seconds) {
    let left = Math.max(0, seconds), guard = 0;
    while (left > .0001 && guard++ < 40000) {
      if (run.mode === "playing") {
        const step = Math.min(.04, left);
        stepPlaying(step);
        left -= step;
      } else if (run.mode === "catch" || run.mode === "finish") {
        const step = Math.min(.04, left);
        stepCatch(step);
        left -= step;
      } else break;
    }
    updateHud(false);
    return debugSnapshot();
  }

  function debugJumpTo(seconds) {
    if (run.mode !== "playing") return debugSnapshot();
    run.time = clamp(seconds, 0, CFG.RUN_TIME - .01);
    run.biomeIndex = currentBiomeIndex(run.time);
    for (let i = 1; i < BIOMES.length; i++) {
      if (run.time >= BIOMES[i].at && run.phaseBoundS[i] == null) run.phaseBoundS[i] = run.traveled;
    }
    run.entities.length = 0;
    run.spawnTimer = 0;
    run.nextSpawnIn = .35;
    run.powerTimer = 8;
    player.invuln = 0;
    player.crashT = 0;
    run.shake = 0;
    run.hitFlash = 0;
    run.slowT = 0;
    run.sprintShown = run.time >= CFG.SPRINT_AT;
    run.hudDirty = true;
    return debugSnapshot();
  }

  function debugSkipCountdown() {
    if (run.mode === "countdown") beginPlaying();
    return debugSnapshot();
  }

  // 测试用自动驾驶：按真实规则读实体并操作，用来验证 3 分钟可跑完、障碍可躲、车顶可上
  function botDecide() {
    const p = player;
    const lanes = [-1, 0, 1];
    const spd = Math.max(10, run.speed);
    const st = {};
    for (const L of lanes) st[L] = { hard: Infinity, hardKind: null, low: Infinity, high: Infinity, gift: 0, vehicle: null };
    for (const e of run.entities) {
      if (e.z + (e.length || .6) < -.3) continue;
      const cur = st[e.lane];
      if (!cur) continue;
      if (e.type === "gift" && !e.taken && e.z > .4 && e.z < spd * .78 && e.y < .4) cur.gift++;
      if (e.type === "low" && e.z > -.2 && e.z < spd * 1.15) cur.low = Math.min(cur.low, e.z);
      if (e.type === "high" && e.z > -.2 && e.z < spd * 1.2) {
        cur.high = Math.min(cur.high, e.z);
        if (e.z < cur.hard) { cur.hard = e.z; cur.hardKind = "high"; }
      }
      if (e.type === "tall" && e.z > -.2 && e.z < spd * 1.25) {
        if (e.z < cur.hard) { cur.hard = e.z; cur.hardKind = "tall"; }
      }
      if (e.type === "vehicle" && e.z > .2) {
        const eta = e.z / Math.max(4, spd - (e.speed || 0));
        if (eta < 1.25 && e.z < cur.hard) { cur.hard = e.z; cur.hardKind = "vehicle"; cur.vehicle = e; }
      }
    }
    const curLane = p.targetX;
    const cur = st[curLane];
    const reach = spd * .95;
    const safe = lanes.filter(L => st[L].hard > reach);
    if (cur.hard < reach) {
      if (safe.length) {
        safe.sort((a, b) => {
          const sa = (a === curLane ? -1.2 : 0) + st[a].gift * .35 - Math.abs(a - curLane) * .2;
          const sb = (b === curLane ? -1.2 : 0) + st[b].gift * .35 - Math.abs(b - curLane) * .2;
          return sb - sa;
        });
        if (safe[0] !== curLane) { tryMove(Math.sign(safe[0] - curLane)); return "move"; }
      }
    } else if (p.targetX === p.lane && Math.abs(p.x - p.lane) < .25) {
      let bestLane = curLane, bestG = cur.gift;
      for (const d of [-1, 1]) {
        const L = curLane + d;
        if (L < -1 || L > 1) continue;
        if (st[L].hard < spd * 1.05 || st[L].low < spd * .5 || st[L].high < spd * .62) continue;
        if (st[L].gift >= bestG + 2) { bestG = st[L].gift; bestLane = L; }
      }
      if (bestLane !== curLane) { tryMove(Math.sign(bestLane - curLane)); return "giftmove"; }
    }
    if (p.sliding > .08) return "";
    // 车顶上有横杆：提前换道
    if (p.onRoof && cur.high < spd * .8 && st[p.lane].hardKind === "high") {
      const alt = lanes.filter(L => L !== curLane && st[L].hard > reach);
      if (alt.length) { tryMove(Math.sign(alt[0] - curLane)); return "roofmove"; }
    }
    if (p.grounded) {
      // 跳上车辆
      if (cur.hardKind === "vehicle" && cur.vehicle && cur.hard < reach) {
        const v = cur.vehicle;
        const rel = Math.max(4, spd - (v.speed || 0));
        if (v.z > rel * .16 && v.z < rel * .36) { tryJump(); return "jump-vehicle"; }
      }
      // 跳过矮障碍
      if (cur.hardKind !== "vehicle" && cur.low < cur.hard + .01 && cur.low > .2 && cur.low < spd * .3) {
        tryJump(); return "jump-low";
      }
      // 翻滚过横杆
      if (cur.hardKind === "high" && cur.high > 0 && cur.high < spd * .42) {
        trySlide(); return "slide";
      }
    }
    return "";
  }

  function debugBotRun(seconds) {
    let left = Math.max(0, seconds), guard = 0, actions = 0;
    while (left > .0001 && guard++ < 60000) {
      if (run.mode === "playing") {
        if (botDecide()) actions++;
        const step = Math.min(.033, left);
        stepPlaying(step);
        left -= step;
      } else if (run.mode === "catch" || run.mode === "finish") {
        const step = Math.min(.033, left);
        stepCatch(step);
        left -= step;
      } else break;
    }
    updateHud(false);
    return { ...debugSnapshot(), actions, giftsLost: run.giftsLost, lastPattern: run.lastPattern };
  }

  function init(api) {
    bridge = api;
    cacheEls();
    ensureBgAssets();
    bindDom();
    try {
      if (window.matchMedia("(hover: none), (pointer: coarse)").matches && els.hint) {
        els.hint.textContent = "滑动屏幕：左右换道 · 上滑跳跃 · 下滑翻滚";
      }
    } catch { /* 忽略不支持 matchMedia 的环境 */ }
    const controller = {
      open,
      close,
      handleKey,
      syncSound,
      preload() { loadImages(); },
      openSleuth,
      closeSleuth,
      handleSleuthKey,
      isSleuthOpen() { return sleuth.active; },
      getSleuthSnapshot: sleuthSnapshot,
      autoPause() { if (run.mode === "playing" || run.mode === "countdown") pause(); },
      isOpen() { return run.mode !== "closed"; },
      isPaused() { return run.mode === "paused"; },
      getSnapshot: debugSnapshot,
      debug: {
        snapshot: debugSnapshot,
        advance: debugAdvance,
        jumpTo: debugJumpTo,
        skipCountdown: debugSkipCountdown,
        start() { if (run.mode === "ready") { startCountdown(); debugSkipCountdown(); } return debugSnapshot(); },
        action(name) {
          if (name === "left") tryMove(-1);
          else if (name === "right") tryMove(1);
          else if (name === "jump") tryJump();
          else if (name === "slide") trySlide();
          return debugSnapshot();
        },
        grantGifts(n) {
          run.gifts = Math.max(0, Math.floor(n));
          run.score = Math.max(run.score, 1820);
          hudCache.gifts = -1; hudCache.score = -1;
          updateHud(true);
          return debugSnapshot();
        },
        clearEntities() { run.entities.length = 0; return debugSnapshot(); },
        place(kind, lane, z, extra = {}) {
          let e;
          if (kind === "gift") e = makeGift(lane, lane, extra.y || 0, extra.color || 0);
          else if (kind === "power") e = makePower(lane);
          else if (kind === "low") {
            const variant = extra.variant || "barrier";
            e = { id: ++run.nextId, type: "low", kind: variant, lane, height: HEIGHTS[variant] || .34, zHalf: .34 };
          } else if (kind === "high") {
            e = { id: ++run.nextId, type: "high", kind: extra.variant || "garland", lane, height: .98, clear: CFG.HIGH_CLEAR, zHalf: .22 };
          } else if (kind === "tall") {
            e = { id: ++run.nextId, type: "tall", kind: extra.variant || "tower", lane, height: 2.2, zHalf: .42 };
          } else if (kind === "vehicle") {
            e = makeVehicle(extra.variant || "train", lane);
            if (extra.speed != null) e.speed = extra.speed;
            fillRoofGifts(e, extra.gifts != null ? extra.gifts : 5);
          }
          if (!e) return debugSnapshot();
          e.z = z; e.prevZ = z;
          run.entities.push(e);
          return debugSnapshot();
        },
        freeze(value) { run.frozen = !!value; return debugSnapshot(); },
        setPhase(v) { player.phase = Number(v) || 0; return debugSnapshot(); },
        setCatchT(t) {
          run.catchT = Math.max(0, Number(t) || 0);
          return debugSnapshot();
        },
        spawnNow(name) {
          run.forcePattern = name || "";
          run.powerTimer = 99;
          spawnNextPattern();
          run.forcePattern = "";
          return debugSnapshot();
        },
        botRun: debugBotRun,
      },
    };
    window.__catchSanta = controller;
    window.__santaSleuth = {
      snapshot: sleuthSnapshot,
      start: sleuthStart,
      clue: onSleuthClue,
      option: onSleuthOption,
      skipReveal() { if (sleuth.mode === "reveal") { sleuth.revealT = SLEUTH_REVEAL_END; } return sleuthSnapshot(); },
      goto(idx) {
        if (!sleuth.active) return sleuthSnapshot();
        sEls.intro.classList.remove("is-visible");
        sEls.flash.className = "sleuth-flash";
        sleuth.mode = "clues";
        sEls.root.dataset.mode = "clues";
        resetSleuthScene(clamp(Number(idx) || 0, 0, SLEUTH_SCENES.length - 1));
        return sleuthSnapshot();
      },
    };
    return controller;
  }

  window.CatchSantaRunner = { init };
})();
