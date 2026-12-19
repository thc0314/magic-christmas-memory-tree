/* 抓住圣诞老人 · 礼物分数 600 分追捕跑酷
 * 独立模块：由 app.js 在 init() 时调用 window.CatchSantaRunner.init(bridge) 启动。
 * 玩法参考三车道跑酷：左右换道、跳跃、翻滚，可跳上公交/卡车/列车车顶，
 * 一路收集圣诞礼物，礼物分数集满 600 分后圣诞老人累倒（距离与礼物分数成正比），角色站到他旁边并出现“结束”按钮。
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
    PACE_TIME: 180,          // 速度 / 难度爬升的参考时长（秒），之后保持最高强度
    GOAL_GIFTS: 600,         // 礼物分数目标：集满 600 分圣诞老人累倒 → 进入抓捕过场
    BASE_DISTANCE: 360,      // 与礼物分数成正比的距离：0 分 → 360m，600 分 → 0m（1 分 = 0.6m）
    SPRINT_GIFTS: 540,       // 最后冲刺（还差 60 分）：只出礼物、不出障碍
    CLEAR_GIFTS: 585,        // 最后 15 分清障
    STOP_SPAWN_GIFTS: 588,   // 剩 12 分后不再生成新内容，方便收尾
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
    storyChase: false,       // 圣诞寻踪第 4 站里的追捕：结束后回到寻踪剧情，而不是主页面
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
  // —— 礼物分数与距离：距离圣诞老人的米数与礼物分数成正比（分数越接近 600，距离越接近 0） ——
  function giftProgress() {
    return clamp(run.gifts / CFG.GOAL_GIFTS, 0, 1);
  }
  function remainingDistance() {
    return Math.max(0, Math.ceil(CFG.BASE_DISTANCE * (1 - giftProgress())));
  }
  function fmtClock(sec) {
    const s = Math.max(0, Math.round(sec));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  // —— 跑酷检查点（自动保存 / 继续追赶） ——
  function savedCheckpoint() {
    if (!bridge || !bridge.runnerStore) return null;
    const cp = bridge.runnerStore.load();
    if (!cp || typeof cp !== "object") return null;
    const time = Number(cp.time);
    if (!Number.isFinite(time) || time < 1) return null;
    if (Number(cp.gifts) >= CFG.GOAL_GIFTS) return null;   // 已经集满 600 分的旧检查点不再续跑
    return cp;
  }
  function formatRemainGifts(gifts) {
    const left = Math.max(0, CFG.GOAL_GIFTS - Math.floor(Number(gifts) || 0));
    return "还差 " + left + " 分";
  }
  function refreshStartPanel() {
    const cp = savedCheckpoint();
    if (els.continueBtn) {
      els.continueBtn.hidden = !cp;
      if (cp) els.continueBtn.textContent = "继续上次追赶（" + formatRemainGifts(Number(cp.gifts) || 0) + "）";
    }
    if (els.startBtn && startArmed) {
      els.startBtn.classList.toggle("run-primary", !cp);
      els.startBtn.classList.toggle("run-ghost", !!cp);
      els.startBtn.textContent = cp ? "从头开始追赶" : "开始追赶";
    }
  }
  function saveRunnerCheckpoint() {
    if (!bridge || !bridge.runnerStore || run.storyChase) return;
    if (run.attract) return;
    if (run.mode !== "playing" && run.mode !== "paused" && run.mode !== "countdown") return;
    if (run.time < 1) return;
    bridge.runnerStore.save({
      time: +run.time.toFixed(2),
      gifts: run.gifts,
      giftsLost: run.giftsLost,
      score: Math.round(run.score),
      traveled: +run.traveled.toFixed(1),
      savedAt: Date.now()
    });
  }
  function resumeFromCheckpoint(cp) {
    const time = Math.max(1, Number(cp.time) || 0);
    resetRunState();
    run.attract = false;
    run.speed = 0;
    run.countdown = 0;
    run.cdIndex = -1;
    run.pendingResume = {
      time,
      gifts: clamp(Math.floor(Number(cp.gifts) || 0), 0, CFG.GOAL_GIFTS - 1),
      giftsLost: Math.max(0, Math.floor(Number(cp.giftsLost) || 0)),
      score: Math.max(0, Math.floor(Number(cp.score) || 0)),
      traveled: Math.max(0, Number(cp.traveled) || 0)
    };
    setMode("countdown");
    updateHud(true);
    els.countdown.classList.add("is-visible");
    els.canvas.focus({ preventScroll: true });
    if (soundHold) { soundHold = false; if (bridge) bridge.resumeMusic(); }
  }

  function refreshStartReady() {
    if (!els.startBtn) return;
    const ok = rigReady();
    startArmed = ok;
    els.startBtn.classList.toggle("is-loading", !ok);
    const cp = savedCheckpoint();
    els.startBtn.textContent = ok ? (cp ? "从头开始追赶" : "开始追赶") : "角色准备中…";
    refreshStartPanel();
    if (ok && run.pendingAutoStart && run.mode === "ready") {
      // 从「圣诞寻踪」推理故事追出来时：不等开始面板，直接进入倒计时开跑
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
    els.goal = $("#runGoal");
    els.finishTime = $("#runFinishTime");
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
    els.continueBtn = $("#runContinueBtn");
    els.finishKicker = $("#runFinishKicker");
    els.finishTitle = $("#runFinishTitle");
    els.finishSub = $("#runFinishSub");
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
    run.storyChase = !!(options && options.storyChase);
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
    if (!run.storyChase && (run.mode === "playing" || run.mode === "paused" || run.mode === "countdown")) saveRunnerCheckpoint();
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    run.pendingAutoStart = false;
    run.pendingResume = null;
    run.storyChase = false;
    run.mode = "closed";
    if (els.root) els.root.dataset.mode = "closed";
    // 关键：关闭时同步收起开始 / 暂停 / 结算面板（is-visible 会显式恢复 visibility 与 pointer-events，
    // 不收起的话透明面板会留在页面上，挡住下面寻踪面板或主页面的点击）
    updateScreens();
    if (els.countdown) els.countdown.classList.remove("is-visible");
    if (els.canvas) els.canvas.style.display = "none";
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
    run.saveTimer = 0; run.pendingResume = null;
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
    refreshStartPanel();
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
    // 从检查点继续：恢复剩余时间、礼物与里程
    if (run.pendingResume) {
      const cp = run.pendingResume;
      run.pendingResume = null;
      run.time = cp.time;
      run.gifts = cp.gifts;
      run.giftsLost = cp.giftsLost;
      run.score = cp.score;
      run.traveled = cp.traveled;
      run.biomeIndex = currentBiomeIndex(run.time);
      for (let i = 1; i < BIOMES.length; i++) if (run.time >= BIOMES[i].at) run.phaseBoundS[i] = run.traveled;
      run.sprintShown = run.gifts >= CFG.SPRINT_GIFTS;
      run.speed = speedAt(run.time);
      run.hudDirty = true;
      run.saveTimer = 0;
      updateHud(true);
    }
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
    saveRunnerCheckpoint();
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
      if (run.mode === "ready" && startArmed) {
        if (bridge && bridge.runnerStore) bridge.runnerStore.clear();
        startCountdown();
      }
    });
    if (els.continueBtn) els.continueBtn.addEventListener("click", () => {
      if (run.mode !== "ready" || !startArmed) return;
      const cp = savedCheckpoint();
      if (cp) resumeFromCheckpoint(cp);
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
      if (!document.hidden) return;
      if (run.mode === "playing" || run.mode === "countdown") pause();
      if (sleuth.active && canPauseSleuth()) pauseSleuth();
    });
    window.addEventListener("pagehide", () => {
      if (sleuth.active) sleuthSave();
      if (run.mode === "playing" || run.mode === "paused" || run.mode === "countdown") saveRunnerCheckpoint();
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
    const k = clamp(t / CFG.PACE_TIME, 0, 1);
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
    const d = clamp(run.time / CFG.PACE_TIME, 0, 1);
    const biome = BIOMES[run.biomeIndex];
    const m = makeEmitter();
    const rnd = Math.random;
    const L = () => shuffle([-1, 0, 1]);
    const lowKind = () => pick(biome.lowKinds);
    const highKind = () => pick(biome.highKinds);
    const tallKind = () => pick(biome.tallKinds);
    const vehKind = () => pick(biome.vehicleKinds);
    let span = .76, name = "";

    // 最后冲刺（礼物分数达到 540）：只留礼物，不再出障碍
    if (run.gifts >= CFG.SPRINT_GIFTS) {
      const [a, b, c] = L();
      m.giftLine(a, .2, 7);
      m.giftLine(b, .86, 7);
      m.giftLine(c, 1.52, 8);
      run.lastPattern = "sprint";
      run.nextSpawnIn = 2.1;
      return;
    }

    // ×2 翻倍道具
    if (run.powerTimer <= 0 && run.gifts < CFG.SPRINT_GIFTS - 24) {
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
    run.time = Math.min(3600, run.time + dt);   // 不再按 3 分钟截断：礼物分数集满 600 分才结束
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
    // 越追越近：场景里远处的圣诞老人与礼物分数成正比地靠近（分数 0 → 最远，600 分 → 最近）
    {
      const k = giftProgress();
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

    if (!run.sprintShown && run.gifts >= CFG.SPRINT_GIFTS) {
      run.sprintShown = true;
      showBanner("最后冲刺！", "还差 " + Math.max(0, CFG.GOAL_GIFTS - run.gifts) + " 分 · 圣诞老人跑不动了", "sprint", 2200);
      if (bridge && bridge.tone) {
        bridge.tone(587.33, 0, .18, .035, "triangle");
        bridge.tone(880, .1, .28, .035, "triangle");
      }
    }
    if (run.gifts >= CFG.CLEAR_GIFTS) clearObstacles();

    run.spawnTimer += dt;
    run.powerTimer = Math.max(0, run.powerTimer - dt);
    let guard = 0;
    while (run.spawnTimer >= run.nextSpawnIn && guard++ < 2 && run.gifts < CFG.STOP_SPAWN_GIFTS) {
      run.spawnTimer -= run.nextSpawnIn;
      spawnNextPattern();
    }

    updateHud(false);
    // 跑动中每 1.5 秒自动保存一次检查点：暂停 / 返回主页面 / 意外刷新都不会丢进度
    run.saveTimer = (run.saveTimer || 0) + dt;
    if (run.saveTimer >= 1.5) { run.saveTimer = 0; saveRunnerCheckpoint(); }
    // 礼物分数达到 600 分：圣诞老人累倒 → 进入抓捕过场
    if (run.gifts >= CFG.GOAL_GIFTS) enterCatch();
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
    if (els.goal && els.goal.textContent !== "/ " + CFG.GOAL_GIFTS) els.goal.textContent = "/ " + CFG.GOAL_GIFTS;
    if (force || hudCache.gifts !== run.gifts) {
      els.gifts.textContent = fmtInt(run.gifts);
      hudCache.gifts = run.gifts;
    }
    if (force || hudCache.score !== run.score) {
      els.score.textContent = fmtInt(run.score);
      hudCache.score = run.score;
    }
    // 距离与礼物分数成正比：0 分 360m，600 分 0m（每 1 分拉近 0.6 米）
    const progress = giftProgress();
    const remaining = remainingDistance();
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
    if (run.gifts > CFG.GOAL_GIFTS) run.gifts = CFG.GOAL_GIFTS;
    hudCache.remaining = -1;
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
    // 抓到圣诞老人：清掉跑酷检查点，并通知主页面解锁回忆 / 礼物 / 愿望 / 树上的礼物与图片
    if (bridge && bridge.runnerStore && !run.storyChase) bridge.runnerStore.clear();
    if (bridge && bridge.onRunnerCaught) bridge.onRunnerCaught();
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
    const chase = !!run.storyChase;
    if (els.finishTime) els.finishTime.textContent = fmtClock(run.time);
    if (els.finishKicker) els.finishKicker.textContent = chase ? "CAUGHT · 幻影被拦下" : "CAUGHT SANTA · 礼物全部追回";
    if (els.finishTitle) els.finishTitle.textContent = chase ? "拦住幻影啦！" : "抓到圣诞老人啦！";
    if (els.finishSub) els.finishSub.textContent = chase
      ? "幻影累得瘫倒在雪地里，被星光结界牢牢困住——继续追查真相，前往冰封的旧工坊。"
      : "圣诞老人累得倒下了，你稳稳站在他旁边。";
    if (els.endBtn) els.endBtn.textContent = chase ? "继续追查真相 ›" : "结束";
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

  // ———————————————————————— 圣诞寻踪 · 七站追踪 ————————————————————————
  // 平安夜前夕，圣诞老人在雪夜里悄悄躲藏起来。小侦探循着线索一路追踪：
  // 雪道寻踪 → 林间搜证 → 暖屋解密 → 迷雾秘境（反转）→ 冰封旧工坊 → 记忆迷宫 → 极光冰湖 → 最终结局「真正的重逢」。
  // 每站先点亮金色圆环找齐线索，再完成谜题；选错不会抖动提示后重选，而是直接进入该站的「失败结局」，退回本关起点重来。
  const SLEUTH_STAGES = [
    {
      key: "trail",
      chapter: "雪道寻踪",
      place: "雪原 · 暴风雪",
      station: "第 1 站 / 共 7 站 · 雪道寻踪",
      arriveTitle: "雪道寻踪",
      arriveSub: "深夜暴风雪雪原 · 第 1 站",
      hint: "点击画面里闪烁的痕迹，找出雪地上的线索",
      clues: [
        { short: "偏移的雪橇辙印", icon: "🛷", text: "雪橇辙印忽左忽右，明显偏离了通往小镇的直路——他在刻意绕路。" },
        { short: "浅层假脚印", icon: "👣", text: "这串脚印又浅又浮，是积雪伪造出来的假痕迹——把它从线索里剔除。" },
        { short: "斗篷碎片 · 金边", icon: "🧣", text: "红斗篷碎片，边缘绣着金线，被风吹到了雪堆边。" },
        { short: "斗篷碎片 · 绒里", icon: "🧣", text: "第二块碎片带着白色绒毛里衬，还沾着一点松脂。" },
        { short: "斗篷碎片 · 暗纹", icon: "🧣", text: "第三块碎片上藏着暗纹——三块拼在一起，是一件被撕破的红斗篷。" }
      ],
      mergeNote: { icon: "🧥", text: "三块斗篷碎片拼合完整" },
      steps: [
        {
          type: "choice",
          prompt: "雪橇为什么忽左忽右地绕路？接下来该往哪里追？",
          options: [
            { label: "风雪里迷了路", sub: "往山谷方向找", icon: "🌫" },
            { label: "刻意绕路掩盖行踪", sub: "往松林方向追", icon: "🌲", correct: true, correctText: "没错！偏移的轨迹是刻意绕路，他正往松林去。" },
            { label: "在绕圈等驯鹿", sub: "留在原地守候", icon: "🦌" }
          ]
        }
      ],
      fail: {
        title: "大雪封踪",
        text: "你急躁判断，跟着浅层假痕迹走向了错误的山坡。顷刻间狂风肆虐、暴雪倾覆，整片雪原瞬间被平整的厚雪覆盖。所有脚印、辙印、斗篷碎片彻底消失无痕，连空气中残留的铃铛气息都被风雪吹散。追踪线索完全断裂，只能退回起点，一切归零重来。",
        retry: "退回起点 · 重新调查"
      },
      next: 1
    },
    {
      key: "forest",
      chapter: "林间搜证",
      place: "松林 · 礼物散落",
      station: "第 2 站 / 共 7 站 · 林间搜证",
      arriveTitle: "林间搜证",
      arriveSub: "幽深圣诞松林 · 第 2 站",
      hint: "逐一排查林间物件找线索——小心那些被刻意打翻的空礼物盒",
      traps: true,
      clues: [
        { short: "专属绒球", icon: "🧶", text: "红白相间的绒球，从圣诞帽尖上掉下来的专属绒球。" },
        { short: "扭曲的铃铛", icon: "🔔", text: "一只被踩得扭曲的驯鹿铃铛，像是被人慌乱中踢进了雪里。" },
        { short: "错位的糖杖", icon: "🍬", text: "糖杖插得东倒西歪，和正常的圣诞装饰完全对不上位置。" },
        { short: "残破的礼物清单", icon: "📜", text: "清单字迹潦草慌乱，礼物数量全对不上派送规格。背面写着：『红 1 · 蓝 2 · 金 3 · 绿 4』。" }
      ],
      steps: [
        {
          type: "sequence",
          prompt: "照礼物清单背面的编号，依次点亮彩灯",
          note: "清单背面：红 1 · 蓝 2 · 金 3 · 绿 4（点错顺序会惊动整片松林）",
          items: [
            { id: "gold", label: "金灯笼", icon: "🟡" },
            { id: "green", label: "绿灯笼", icon: "🟢" },
            { id: "red", label: "红灯笼", icon: "🔴" },
            { id: "blue", label: "蓝灯笼", icon: "🔵" }
          ],
          order: ["red", "blue", "gold", "green"],
          successText: "四盏彩灯依次亮起，被遮挡的小路出现了！"
        }
      ],
      fail: {
        title: "深林迷隐",
        text: "伪装的空礼物盒被触动，彩灯点亮的顺序瞬间混乱。整片松林灯火全灭，陷入死寂黑暗；林间风声诡异地变大，所有遗留道具、痕迹、气味瞬间消失，原本敞开的小路被滑落的积雪与枯枝彻底封死。你迷失在黑暗林间，线索彻底断层，只能退回入口重新调查。",
        retry: "退回林口 · 重新调查"
      },
      next: 2
    },
    {
      key: "cabin",
      chapter: "暖屋解密",
      place: "深山 · 圣诞暖屋",
      station: "第 3 站 / 共 7 站 · 暖屋解密",
      arriveTitle: "暖屋解密",
      arriveSub: "深山独处圣诞小屋 · 第 3 站",
      hint: "借助壁炉微光，找出屋里被藏起来的留言与挂件",
      clues: [
        { short: "阴影里的加密留言", icon: "📜", text: "借着壁炉微光读出扭曲的字迹：『别信祝福——按 星 → 鹿 → 铃 → 礼物 的次序，把挂件背后的数字拼在一起。』" },
        { short: "星形挂件 · 数字 7", icon: "⭐", text: "挂在窗边的星形挂件，和墙上的星影配成一对，背面刻着数字 7。" },
        { short: "驯鹿挂件 · 数字 2", icon: "🦌", text: "歪在桌边的驯鹿挂件，正好对上墙上的鹿影，背面刻着数字 2。" },
        { short: "铃铛挂件 · 数字 9", icon: "🔔", text: "掉在地毯上的铃铛挂件，和墙上的铃影配成一对，背面刻着数字 9。" },
        { short: "礼物挂件 · 数字 4", icon: "🎁", text: "藏在打翻装饰盒旁的礼物挂件，背面刻着数字 4。" }
      ],
      mergeNote: { icon: "🧩", text: "四枚挂件全部配对完成" },
      steps: [
        {
          type: "keypad",
          prompt: "输入抽屉的四位密码，取出秘境地图",
          note: "留言：按 星 → 鹿 → 铃 → 礼物 的次序，排列挂件背后的数字",
          length: 4,
          answer: "7294",
          successText: "咔哒——抽屉打开了，被涂抹篡改的秘境地图到手！"
        },
        {
          type: "story",
          kicker: "秘 境 地 图",
          title: "被篡改的路线",
          lines: [
            "抽屉里躺着一张泛黄的秘境地图，多处路线被刻意涂抹篡改——他在故意误导所有寻踪者。",
            "地图角落里写着四个小字：迷雾秘境。所有的反常伏笔，都指向那里。"
          ],
          button: "前往迷雾秘境"
        }
      ],
      fail: {
        title: "暖屋失迹",
        text: "解谜失误，密码错误。壁炉火光骤然熄灭，全屋温度骤降；留言字迹快速褪色蒸发，地图碎片自动空白锁死，小屋所有隐藏秘密被彻底封存，屋内回归一片空白，仿佛从未有人来过。你失去全部关键证据，只能重置关卡重新探寻真相。",
        retry: "重新点燃壁炉 · 再探暖屋"
      },
      next: 3
    },
    {
      key: "mist",
      chapter: "迷雾秘境",
      place: "金色迷雾 · 星光秘境",
      station: "第 4 站 / 共 7 站 · 迷雾秘境",
      arriveTitle: "迷雾秘境",
      arriveSub: "金色迷雾笼罩的星光秘境 · 第 4 站",
      hint: "整理前三站的反常伏笔，先在迷雾里找齐线索",
      clues: [
        { short: "散落异常的礼物", icon: "🎁", text: "礼物盒东倒西歪地丢在雪地里，数量乱七八糟，像是被人故意打乱。" },
        { short: "造假路线的辙印", icon: "🛷", text: "辙印在这里绕成一个死圈，又凭空折返——路线是伪造的。" },
        { short: "慌张留言的纸团", icon: "📜", text: "揉皱的纸条上字迹发抖：『别让他们找到我……』——这不是圣诞老人的口吻。" },
        { short: "枝头的红斗篷布条", icon: "🧣", text: "一截撕破的红斗篷挂在枯枝上，和雪原里捡到的碎片一模一样。" }
      ],
      steps: [
        {
          type: "choice",
          prompt: "排除了伪装点位——他真正蹲坐在秘境的哪里？",
          options: [
            { label: "金雾最浓的星光台", sub: "雾气笼罩的高台", icon: "🌫" },
            { label: "雾气散开的雪地中央", sub: "安静空旷的雪地", icon: "❄", correct: true, correctText: "你破开迷雾，一步步走近雪地中央那个红色的身影……" },
            { label: "秘境入口的星门后", sub: "来时的入口", icon: "🚪" }
          ]
        },
        {
          type: "story",
          kicker: "表 层 假 象",
          title: "找到圣诞老人了？",
          lines: [
            "迷雾缓缓散去，星光一盏盏亮起。雪地中央，一个红色的身影独自蹲坐在那里。",
            "看起来，失踪的圣诞老人终于找到了——危机解除，似乎可以顺利通关。"
          ],
          button: "走近他",
          tone: "surface",
          art: "surface"
        },
        {
          type: "story",
          kicker: "隐 藏 反 转",
          title: "这不是真正的圣诞老人！",
          lines: [
            "你靠近的瞬间，所有伏笔串联爆发：眼前的『圣诞老人』斗篷破损、礼物混乱、行踪刻意躲藏、来时的路线全部造假。",
            "真相揭晓：这是假扮圣诞老人的异变幻影！是它故意制造风雪、打乱礼物、封锁线索、误导所有人；真正的圣诞老人，早已被它困住、隐匿失踪。",
            "幻影察觉身份暴露，转身就逃——快封锁秘境出口，拦截它的逃跑路线！"
          ],
          button: "封锁出口，拦截它！",
          tone: "twist",
          art: "twist"
        },
        {
          type: "choice",
          prompt: "幻影正朝哪个出口冲去？抢先封住它！",
          options: [
            { label: "左侧的金雾缺口", sub: "雾气突然翻涌", icon: "🌫" },
            { label: "右侧的星门出口", sub: "星门的光忽明忽暗", icon: "🚪", correct: true, correctText: "你识破了幻影的路线，抢在它前面封住星门出口——幻影猛地折返，沿着雪夜公路狂奔！" },
            { label: "头顶的星光长桥", sub: "桥面闪着微光", icon: "🌉" }
          ]
        },
        {
          type: "chase",
          kicker: "幻 影 逃 跑",
          title: "幻影夺路而逃！",
          lines: [
            "幻影冲出星门缺口，沿着雪夜公路拼命狂奔——它想带着所有秘密逃进风雪里。",
            "追上去！左右换道、跳跃、翻滚，把礼物分数追到 600 分，幻影就会累得瘫倒被拦下。拦下它，才能真正拿到线索。"
          ],
          button: "追上去！",
          tone: "twist",
          art: "twist"
        },
        {
          type: "story",
          kicker: "抓 住 幻 影",
          title: "幻影被拦下了",
          lines: [
            "幻影累得瘫倒在雪地里，被星光结界牢牢困住，再也无处可逃。它身上的伪装一片片剥落——破斗篷、空礼物、假路线，全都在星光下现了原形。",
            "被拦下的幻影身体逐渐透明，化作点点星光消散，只留下一张冰封的旧地图和一张残破的禁锢纸条。"
          ],
          button: "看看它留下了什么",
          art: "caught"
        },
        {
          type: "story",
          kicker: "残 破 的 禁 锢 纸 条",
          title: "新的寻踪之路",
          lines: [
            { quote: "「我扰乱所有踪迹，只为掩盖——真正的圣诞老人，被封印在圣诞雪原的终极禁地。」" },
            "纸条背面，冰封的旧地图指向小镇后方的冰封山谷：一座多年未开启的圣诞旧工坊。",
            "小镇虽然恢复灯火，但没有真正圣诞老人的平安夜依旧残缺。你再次背起寻踪使命，踏上全新、真正的旅程。"
          ],
          button: "前往冰封山谷",
          art: "note"
        }
      ],
      fail: {
        title: "雾隐空踪",
        text: "解谜节奏错乱，你误判了藏身点位，惊扰了秘境的平衡。漫天金色迷雾瞬间狂暴聚拢，吞噬所有痕迹与气息；异变幻影提前察觉危险，彻底隐匿在迷雾之中——骗局永远无法揭穿，真圣诞老人的下落永久尘封。你只能退回秘境入口重来。",
        retry: "退回秘境入口 · 重新排查"
      },
      next: 4
    },
    {
      key: "workshop",
      chapter: "冰封旧工坊",
      place: "冰封山谷 · 旧工坊",
      station: "第 5 站 / 共 7 站 · 冰封旧工坊",
      arriveTitle: "冰封旧工坊",
      arriveSub: "小镇后方的冰封山谷 · 第 5 站",
      hint: "在工坊外围的雪里，找出被风雪掩埋的三条线索",
      clues: [
        { short: "断裂的雪橇栏杆", icon: "🛷", text: "从雪堆里扒出一截断裂的雪橇栏杆，断口和假圣诞老人留下的痕迹对得上。" },
        { short: "半枚铃铛", icon: "🔔", text: "半枚被冻在冰里的铃铛——和雪原、松林里捡到的碎片能拼成一只。" },
        { short: "刻着雪花的木牌", icon: "🪧", text: "木牌上刻着雪花和一行小字：『星光引路，驯鹿随行，铃声响起，礼物相迎。』" }
      ],
      mergeNote: { icon: "🔍", text: "对照前三站证据：假圣诞老人一直在模仿真圣诞老人的行动路线" },
      steps: [
        {
          type: "sequence",
          prompt: "按木牌提示的顺序，依次触碰冰门上的四枚徽记",
          note: "木牌：星光引路，驯鹿随行，铃声响起，礼物相迎",
          items: [
            { id: "gift", label: "礼物", icon: "🎁" },
            { id: "star", label: "星光", icon: "✦" },
            { id: "bell", label: "铃铛", icon: "🔔" },
            { id: "deer", label: "驯鹿", icon: "🦌" }
          ],
          order: ["star", "deer", "bell", "gift"],
          successText: "四枚徽记依次亮起，冰晶锁应声碎裂！"
        },
        {
          type: "story",
          kicker: "冰 门 融 开",
          title: "走进旧工坊",
          lines: [
            "冰晶锁碎裂，冰壁上融出一条通道。你走进多年未开启的旧工坊。",
            "所有礼物都被冻在厚厚的冰层里；中央的圣诞树枝头，还残留着一点微弱的星光。",
            "而这座工坊的内部，并不是普通的房间——它是一座由圣诞老人的记忆构成的迷宫。"
          ],
          button: "深入记忆迷宫",
          art: "melt"
        }
      ],
      fail: {
        title: "冰门永封",
        text: "你触碰冰晶的顺序错了。整座山谷的温度骤然下降，冰门重新合拢，外围的脚印和雪橇痕迹也被冰封。工坊里的星光彻底熄灭，你只能退回山谷入口，等待冰晶重新凝结后再试。",
        retry: "退回山谷入口 · 再试一次"
      },
      next: 5
    },
    {
      key: "maze",
      chapter: "记忆迷宫",
      place: "旧工坊 · 记忆迷宫",
      station: "第 6 站 / 共 7 站 · 记忆迷宫",
      arriveTitle: "记忆迷宫",
      arriveSub: "由圣诞老人的记忆构成的迷宫 · 第 6 站",
      hint: "看看墙上闪过的记忆画面，找出被撕碎、被删去的那几段",
      clues: [
        { short: "记忆碎片 · 礼物装袋", icon: "🎒", text: "记忆画面一：傍晚，他把最后一份礼物塞进雪橇袋，脸上带着笑。" },
        { short: "记忆碎片 · 驯鹿起飞", icon: "🦌", text: "记忆画面二：入夜，驯鹿踏着星光起飞，雪橇划过月夜。" },
        { short: "记忆碎片 · 屋顶送礼", icon: "🏠", text: "记忆画面三：深夜，他轻手轻脚把礼物放进烟囱下的长袜。" },
        { short: "被撕去的空白画面", icon: "🕳", text: "有一段记忆被人故意撕掉了——正是圣诞老人进入迷雾秘境前的画面。" }
      ],
      mergeNote: { icon: "🧩", text: "关键记忆被黑暗力量撕碎，道路随之消失" },
      steps: [
        {
          type: "sequence",
          prompt: "把散落的记忆碎片按平安夜的先后顺序排好，补全他最后一次出现的场景",
          note: "想一想：从准备出发，到送完礼物，再到飞向雪原深处",
          items: [
            { id: "roof", label: "屋顶送礼", icon: "🏠" },
            { id: "pack", label: "礼物装袋", icon: "🎒" },
            { id: "lake", label: "雪原深处", icon: "❄" },
            { id: "fly", label: "驯鹿起飞", icon: "🦌" }
          ],
          order: ["pack", "fly", "roof", "lake"],
          successText: "记忆拼合完整：他送完最后一户人家，独自飞向了雪原深处！"
        },
        {
          type: "story",
          kicker: "记 忆 补 全",
          title: "封印地点浮现",
          lines: [
            "碎裂的画面重新拼合：圣诞老人送完最后一户人家，独自驾着雪橇飞向雪原最深处的极光冰湖。",
            "那里，就是真正的封印之地。"
          ],
          button: "去点亮星灯",
          art: "star"
        },
        {
          type: "action",
          prompt: "点亮迷宫中央的星灯，让被遮蔽的道路重新显现",
          note: "星灯会照出通往极光冰湖的路",
          button: "✦ 点亮星灯",
          doneArt: "star"
        },
        {
          type: "story",
          kicker: "道 路 显 现",
          title: "通往极光冰湖",
          lines: [
            "星灯亮起，被黑暗遮蔽的道路在光芒中一寸寸浮现。",
            "你沿着星光滑出的路，走向雪原深处。"
          ],
          button: "走向极光冰湖",
          art: "star"
        }
      ],
      fail: {
        title: "记忆迷失",
        text: "记忆碎片拼错了顺序。过去的画面开始扭曲，熟悉的圣诞场景逐渐变成陌生的白色空间，你分不清哪些记忆真实、哪些只是幻影，最终迷失在迷宫中。星灯熄灭，你回到旧工坊门口，重新整理线索。",
        retry: "回到旧工坊门口 · 重新整理"
      },
      next: 6
    },
    {
      key: "lake",
      chapter: "极光冰湖",
      place: "雪原深处 · 极光冰湖",
      station: "第 7 站 / 共 7 站 · 极光冰湖",
      arriveTitle: "极光冰湖",
      arriveSub: "雪原最深处的极光冰湖 · 第 7 站",
      hint: "观察冰湖周围的异常痕迹，找到假圣诞老人汲走星光的证据",
      clues: [
        { short: "星光汲取痕", icon: "🌀", text: "冰面有一圈暗色漩涡——假圣诞老人曾在这里汲取星光，用来维持自己的伪装。" },
        { short: "冰层下被封的礼物", icon: "🎁", text: "厚厚的冰层下封着许多礼物，还保持着被藏起来那一刻的样子。" },
        { short: "牢笼边的暗色残影", icon: "🧊", text: "冰晶牢笼周围残留着暗色星屑——是它设下陷阱时留下的。" }
      ],
      steps: [
        {
          type: "choice",
          prompt: "把哪三样证据放上冰面，还原假圣诞老人设下的陷阱？",
          options: [
            { label: "斗篷碎片·清单·旧地图", sub: "一路收集的关键证据", icon: "🧩", correct: true, correctText: "三样证据在冰面上拼出完整的陷阱——冰湖下的星光被唤醒了！" },
            { label: "绒球·铃铛·糖杖", sub: "松林里的小物件", icon: "🔔" },
            { label: "牛奶杯·灰脚印·手套", sub: "屋里的线索", icon: "🥛" }
          ]
        },
        {
          type: "story",
          kicker: "极 光 共 鸣",
          title: "星光苏醒",
          lines: [
            "三样证据在冰面上拼出完整的陷阱：假圣诞老人从雪原、松林、暖屋一路伪造痕迹，把所有人引开，自己却来到这里汲取星光。",
            "冰湖下的星光被唤醒，极光与冰晶牢笼产生了共鸣——牢笼上浮现出三道裂隙。"
          ],
          button: "寻找裂隙",
          art: "resonate"
        },
        {
          type: "choice",
          prompt: "三道裂隙微光闪烁——星光该先注入哪一道？",
          options: [
            { label: "左侧裂隙", sub: "细如发丝，没有光", icon: "◀" },
            { label: "中央裂隙", sub: "微光正沿着它缓缓流动", icon: "▲", correct: true, correctText: "星光顺着中央裂隙涌入——冰晶牢笼开始碎裂！" },
            { label: "右侧裂隙", sub: "结着厚厚的霜", icon: "▶" }
          ]
        },
        {
          type: "ending",
          pages: [
            {
              kicker: "FINAL ENDING · 最终结局",
              title: "冰晶碎裂",
              lines: [
                "星光顺着中央裂隙涌入，冰晶牢笼应声碎裂，化作漫天光点。",
                "真正的圣诞老人，缓缓睁开了眼睛。"
              ],
              button: "继续",
              art: "shatter"
            },
            {
              kicker: "真 相",
              title: "被遗忘的星光",
              lines: [
                "圣诞老人轻声告诉你：假圣诞老人原本是一团被遗忘的圣诞星光。",
                "因为嫉妒他受到人们的期待，才制造风雪、藏匿礼物，并冒充他扰乱平安夜。"
              ],
              button: "继续",
              art: "santa"
            },
            {
              kicker: "重 逢",
              title: "回到圣诞小镇",
              lines: [
                "圣诞老人重新拿起礼物袋，和你一起返回圣诞小镇。被私藏和冰封的礼物重新亮起，街道上的彩灯逐一点燃，驯鹿也从夜空中归来。"
              ],
              button: "继续",
              art: "town"
            },
            {
              kicker: "圆 满 通 关 · 真正的重逢",
              title: "平安夜恢复温暖与光亮",
              lines: [
                "这一次，你不再只是发现或抓住某个幻影，而是经历完整的追踪与解谜后，真正找到了失踪的圣诞老人。",
                "『抓圣诞老人』已经解锁——回到主页面，去把圣诞老人追回来，解锁全部回忆吧！"
              ],
              button: "回到主页面",
              art: "town"
            }
          ]
        }
      ],
      fail: {
        title: "极光吞没",
        text: "你选错了裂隙。冰晶牢笼不但没有破碎，反而将周围的星光全部吸入湖底。极光逐渐消失，冰面重新冻结，圣诞老人的身影也沉入白雾。你被迫退回记忆迷宫，重新寻找正确路线。",
        retry: "退回记忆迷宫 · 重新出发"
      },
      next: -1
    }
  ];

  // 每站线索热点的位置（占视口宽高的比例）与伪装空礼物盒的位置
  const SLEUTH_ANCHOR_FRACTIONS = {
    trail: [[.50, .648], [.325, .588], [.665, .688], [.365, .692], [.805, .622]],
    forest: [[.30, .570], [.565, .668], [.820, .552], [.165, .690]],
    cabin: [[.205, .548], [.785, .365], [.615, .600], [.405, .700], [.825, .690]],
    mist: [[.30, .655], [.545, .692], [.735, .628], [.195, .575]],
    workshop: [[.300, .690], [.790, .672], [.385, .600]],
    maze: [[.215, .445], [.415, .415], [.615, .445], [.815, .415]],
    lake: [[.245, .645], [.755, .650], [.635, .600]]
  };
  const SLEUTH_TRAP_FRACTIONS = {
    forest: [[.425, .662], [.700, .692], [.900, .662]]
  };
  function sleuthAnchors(key) {
    const list = SLEUTH_ANCHOR_FRACTIONS[key] || [];
    return list.map(([fx, fy]) => ({ x: viewS.W * fx, y: viewS.H * fy }));
  }
  function sleuthTrapAnchors(key) {
    const list = SLEUTH_TRAP_FRACTIONS[key] || [];
    return list.map(([fx, fy]) => ({ x: viewS.W * fx, y: viewS.H * fy }));
  }

  const sleuth = {
    active: false,
    mode: "closed",        // closed | intro | clues | step | story | fail | ending | transition | paused
    prevMode: "clues",
    stage: 0, step: 0, found: [], seq: [], keypad: "", art: "", page: 0,
    story: null, answering: false, pendingAdvance: false, retrying: false, endingActive: false, chasing: false,
    sceneT: 0, friendHop: 0, transitionT: 0, nextStage: -1,
    raf: 0, lastNow: 0, toastTimer: 0, dx: 0, dxT: 0, treeShake: 0,
    pendingTimers: new Set()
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
    sEls.qNote = $("#sleuthQNote");
    sEls.options = $("#sleuthOptions");
    sEls.qHint = $("#sleuthQHint");
    sEls.flash = $("#sleuthFlash");
    sEls.flashTitle = $("#sleuthFlashTitle");
    sEls.flashSub = $("#sleuthFlashSub");
    sEls.intro = $("#sleuthIntro");
    sEls.startBtn = $("#sleuthStartBtn");
    sEls.backBtn = $("#sleuthBackBtn");
    sEls.exitBtn = $("#sleuthExitBtn");
    sEls.pauseBtn = $("#sleuthPauseBtn");
    sEls.story = $("#sleuthStory");
    sEls.storyKicker = $("#sleuthStoryKicker");
    sEls.storyTitle = $("#sleuthStoryTitle");
    sEls.storyLines = $("#sleuthStoryLines");
    sEls.storyBtn = $("#sleuthStoryBtn");
    sEls.storyAltBtn = $("#sleuthStoryAltBtn");
    sEls.pause = $("#sleuthPause");
    sEls.pauseLead = $("#sleuthPauseLead");
    sEls.resumeBtn = $("#sleuthResumeBtn");
    sEls.saveHomeBtn = $("#sleuthSaveHomeBtn");
    sEls.restartBtn = $("#sleuthRestartBtn");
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

  function sleuthSnowAmount(idx) {
    return [1.55, .8, 0, 0, 1.05, 0, .55][idx] || 0;
  }

  // —— 延时任务：离开寻踪或重置关卡时统一清理，避免过期的回调落到新状态上 ——
  function sleuthLater(fn, delay) {
    const id = window.setTimeout(() => {
      sleuth.pendingTimers.delete(id);
      if (sleuth.active) fn();
    }, delay);
    sleuth.pendingTimers.add(id);
    return id;
  }
  function clearSleuthTimers() {
    for (const id of sleuth.pendingTimers) window.clearTimeout(id);
    sleuth.pendingTimers.clear();
  }

  // —— 自动存档 ——
  function sleuthSerialize() {
    if (!sleuth.active) return null;
    if (sleuth.mode === "intro" || sleuth.mode === "closed") return null;
    let mode = sleuth.mode === "paused" ? sleuth.prevMode : sleuth.mode;
    if (mode === "transition") {
      const st = clamp(sleuth.nextStage, 0, SLEUTH_STAGES.length - 1);
      return { stage: st, phase: "clues", step: 0, found: SLEUTH_STAGES[st].clues.map(() => false), page: 0, savedAt: Date.now() };
    }
    const sc = SLEUTH_STAGES[sleuth.stage];
    if (mode === "fail") {
      return { stage: sleuth.stage, phase: "clues", step: 0, found: sc.clues.map(() => false), page: 0, savedAt: Date.now() };
    }
    return {
      stage: sleuth.stage,
      phase: mode === "clues" ? "clues" : "steps",
      step: clamp(sleuth.step, 0, sc.steps.length - 1),
      found: sleuth.found.slice(),
      page: sleuth.endingActive ? sleuth.page : 0,
      savedAt: Date.now()
    };
  }
  function sleuthSave() {
    if (!bridge || !bridge.sleuthStore) return;
    const data = sleuthSerialize();
    if (data) bridge.sleuthStore.save(data);
  }
  function sleuthSaveClear() {
    if (bridge && bridge.sleuthStore) bridge.sleuthStore.clear();
  }
  function loadSleuthSaved() {
    const saved = bridge && bridge.sleuthStore ? bridge.sleuthStore.load() : null;
    if (!saved || typeof saved !== "object") return null;
    const idx = Number(saved.stage);
    if (!Number.isInteger(idx) || idx < 0 || idx >= SLEUTH_STAGES.length) return null;
    const sc = SLEUTH_STAGES[idx];
    return {
      stage: idx,
      phase: saved.phase === "steps" ? "steps" : "clues",
      step: clamp(Number(saved.step) || 0, 0, sc.steps.length - 1),
      found: sc.clues.map((_, i) => !!(saved.found && saved.found[i])),
      page: Math.max(0, Number(saved.page) || 0)
    };
  }

  // —— HUD / 热点 / 笔记本 ——
  function renderSleuthDots(activeIndex) {
    if (!sEls.dots) return;
    sEls.dots.innerHTML = "";
    for (let i = 0; i < SLEUTH_STAGES.length; i++) {
      const dot = document.createElement("i");
      if (i < activeIndex) dot.className = "is-done";
      else if (i === activeIndex) dot.className = "is-active";
      sEls.dots.appendChild(dot);
    }
  }

  function updateSleuthHud() {
    const sc = SLEUTH_STAGES[sleuth.stage];
    if (sEls.place) sEls.place.textContent = sc.place;
    if (sEls.stage) sEls.stage.textContent = sc.station;
    renderSleuthDots(sleuth.mode === "intro" ? -1 : sleuth.stage);
    const total = sc.clues.length;
    const got = sleuth.found.filter(Boolean).length;
    if (sEls.clueCount) sEls.clueCount.textContent = "线索 " + got + " / " + total;
  }

  function addNotebookNote(icon, text, extraClass) {
    if (!sEls.notebook) return;
    const note = document.createElement("span");
    note.className = "sleuth-note" + (extraClass ? " " + extraClass : "");
    const ic = document.createElement("i");
    ic.setAttribute("aria-hidden", "true");
    ic.textContent = icon || "✓";
    note.appendChild(ic);
    note.appendChild(document.createTextNode(text));
    sEls.notebook.appendChild(note);
  }

  function renderSleuthHotspots() {
    if (!sEls.hotspots) return;
    const sc = SLEUTH_STAGES[sleuth.stage];
    const anchors = sleuthAnchors(sc.key);
    sEls.hotspots.innerHTML = "";
    sc.clues.forEach((c, i) => {
      const a = anchors[i] || { x: viewS.W * .5, y: viewS.H * .5 };
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-spot" + (sleuth.found[i] ? " is-found" : "");
      b.dataset.clue = String(i);
      b.style.left = (a.x / viewS.W * 100).toFixed(2) + "%";
      b.style.top = (a.y / viewS.H * 100).toFixed(2) + "%";
      b.setAttribute("aria-label", sleuth.found[i] ? "线索：" + c.short + "（已找到）" : "可疑的痕迹，点击查看");
      if (sleuth.found[i]) b.setAttribute("aria-pressed", "true");
      const ic = document.createElement("i");
      ic.setAttribute("aria-hidden", "true");
      ic.textContent = sleuth.found[i] ? "✓" : c.icon;
      b.appendChild(ic);
      b.addEventListener("click", () => onSleuthClue(i));
      sEls.hotspots.appendChild(b);
    });
    if (sc.traps) {
      const traps = sleuthTrapAnchors(sc.key);
      traps.forEach((t, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sleuth-trap";
        b.dataset.trap = String(i);
        b.style.left = (t.x / viewS.W * 100).toFixed(2) + "%";
        b.style.top = (t.y / viewS.H * 100).toFixed(2) + "%";
        b.setAttribute("aria-label", "倒扣在雪里的空礼物盒，看起来像伪装");
        const ic = document.createElement("span");
        ic.setAttribute("aria-hidden", "true");
        ic.textContent = "🎁";
        b.appendChild(ic);
        b.addEventListener("click", () => onSleuthTrap(i, b));
        sEls.hotspots.appendChild(b);
      });
    }
  }

  function resetStage(idx, opts = {}) {
    const sc = SLEUTH_STAGES[idx];
    sleuth.stage = idx;
    sleuth.step = 0;
    sleuth.page = 0;
    sleuth.found = sc.clues.map(() => false);
    sleuth.seq = [];
    sleuth.keypad = "";
    sleuth.art = "";
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.retrying = false;
    sleuth.endingActive = false;
    sleuth.chasing = false;
    sleuth.sceneT = 0;
    sleuth.friendHop = 0;
    sleuth.treeShake = 0;
    clearSleuthTimers();
    fx.length = 0;
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    if (sEls.qHint) { sEls.qHint.textContent = ""; sEls.qHint.className = "sleuth-q-hint"; }
    if (sEls.qNote) sEls.qNote.textContent = "";
    if (sEls.notebook) sEls.notebook.innerHTML = "";
    if (sEls.toast) sEls.toast.classList.remove("is-visible");
    hideSleuthStory(true);
    hideSleuthPause();
    if (sEls.hintText) sEls.hintText.textContent = sc.hint;
    if (!opts.keepMode) {
      sleuth.mode = "clues";
      sEls.root.dataset.mode = "clues";
    }
    updateSleuthHud();
    renderSleuthHotspots();
    if (!opts.noSave) sleuthSave();
  }

  function restartSleuthStageChrome(idx) {
    // 从存档恢复线索进度：不重置 found，只重建界面
    const sc = SLEUTH_STAGES[idx];
    sleuth.answering = false;
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sEls.notebook.innerHTML = "";
    sc.clues.forEach((c, i) => { if (sleuth.found[i]) addNotebookNote("✓", c.short); });
    if (sc.mergeNote && sleuth.found.every(Boolean)) addNotebookNote(sc.mergeNote.icon, sc.mergeNote.text, "is-merge");
    if (sEls.hintText) sEls.hintText.textContent = sc.hint;
    updateSleuthHud();
    renderSleuthHotspots();
  }

  function sleuthToast(text) {
    if (!sEls.toast) return;
    sEls.toast.textContent = text;
    sEls.toast.classList.add("is-visible");
    window.clearTimeout(sleuth.toastTimer);
    sleuth.toastTimer = window.setTimeout(() => sEls.toast && sEls.toast.classList.remove("is-visible"), 2800);
  }

  function spawnSleuthSparkles(x, y, n = 10, color = "#ffe27a") {
    for (let i = 0; i < n; i++) {
      fx.push({
        kind: "star", x, y, vx: (Math.random() - .5) * 260, vy: -60 - Math.random() * 170,
        life: .6, max: .6, size: 6 + Math.random() * 6, color: i % 2 ? color : "#fff8e2",
        rot: Math.random() * 6, vr: (Math.random() - .5) * 10, grav: 240
      });
    }
    fx.push({ kind: "ring", x, y, vx: 0, vy: 0, life: .32, max: .32, size: 18, color });
  }

  function sleuthSound() {
    if (!bridge || !bridge.tone || (bridge.getSound && !bridge.getSound())) return;
    const notes = [...arguments];
    notes.forEach(([f, t, d, v, type]) => bridge.tone(f, t, d, v, type || "triangle"));
  }

  // —— 线索阶段 ——
  function onSleuthClue(i) {
    if (sleuth.mode !== "clues" || sleuth.found[i]) return;
    const idx = sleuth.stage;
    const sc = SLEUTH_STAGES[idx];
    const c = sc.clues[i];
    sleuth.found[i] = true;
    sleuth.friendHop = .5;
    const a = sleuthAnchors(sc.key)[i];
    spawnSleuthSparkles(a.x, a.y, 10);
    sleuthSound([659.25, 0, .1, .03], [987.77, .06, .18, .03]);
    sleuthToast(c.text);
    if (sEls.hintText) sEls.hintText.textContent = c.text;
    addNotebookNote("✓", c.short);
    renderSleuthHotspots();
    updateSleuthHud();
    sleuthSave();
    if (sleuth.found.every(Boolean)) {
      if (sc.mergeNote) {
        sleuthLater(() => {
          if (sleuth.active && sleuth.stage === idx) addNotebookNote(sc.mergeNote.icon, sc.mergeNote.text, "is-merge");
        }, 420);
      }
      sleuthLater(() => {
        if (sleuth.active && sleuth.mode === "clues" && sleuth.stage === idx && sleuth.found.every(Boolean)) beginSleuthSteps();
      }, 860);
    }
  }

  function onSleuthTrap(i, btn) {
    if (sleuth.mode !== "clues") return;
    if (btn) btn.classList.add("is-wrong");
    sleuthSound([196, 0, .14, .032, "triangle"], [146.83, .1, .22, .03, "triangle"]);
    const a = sleuthTrapAnchors(SLEUTH_STAGES[sleuth.stage].key)[i];
    if (a) spawnSleuthSparkles(a.x, a.y, 8, "#ff9b8a");
    triggerSleuthFail(btn);
  }

  // —— 谜题 / 剧情阶段 ——
  function beginSleuthSteps() {
    if (!sleuth.active) return;
    showSleuthStep(0);
  }

  function showSleuthStep(index, opts = {}) {
    const sc = SLEUTH_STAGES[sleuth.stage];
    const st = sc.steps[index];
    if (!st) { finishSleuthStage(); return; }
    clearSleuthTimers();
    sleuth.step = index;
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.endingActive = false;
    sleuth.chasing = false;
    sleuth.page = 0;
    hideSleuthStory(true);
    if (sEls.hintText) sEls.hintText.textContent = sc.hint;
    if (st.type === "story") {
      sleuth.mode = "story";
      sEls.root.dataset.mode = "story";
      sEls.root.classList.remove("is-question");
      sEls.question.classList.remove("is-active");
      sEls.hotspots.innerHTML = "";
      sleuth.art = st.art || "";
      sleuthSave();
      showSleuthStory({
        tone: st.tone || "story",
        kicker: st.kicker || "剧 情",
        title: st.title || "",
        lines: st.lines || [],
        button: st.button || "继续",
        art: st.art || ""
      }, {
        onPrimary: () => { hideSleuthStory(); advanceSleuthStep(); }
      });
      return;
    }
    if (st.type === "chase") {
      // 追捕步骤：先显示“追上去！”字幕卡，点击后切进跑酷；跑酷抓到后由 resumeSleuthAfterChase 继续下一步
      sleuth.mode = "story";
      sEls.root.dataset.mode = "story";
      sEls.root.classList.remove("is-question");
      sEls.question.classList.remove("is-active");
      sEls.hotspots.innerHTML = "";
      sleuth.art = st.art || "";
      sleuth.chasing = false;
      sleuthSave();
      showSleuthStory({
        tone: st.tone || "twist",
        kicker: st.kicker || "追 击",
        title: st.title || "",
        lines: st.lines || [],
        button: st.button || "追上去！",
        art: st.art || ""
      }, {
        onPrimary: () => {
          hideSleuthStory();
          sleuth.chasing = true;
          if (bridge && bridge.onSleuthChase) bridge.onSleuthChase();
        }
      });
      return;
    }
    if (st.type === "ending") {
      sleuth.mode = "ending";
      sEls.root.dataset.mode = "ending";
      sEls.root.classList.remove("is-question");
      sEls.question.classList.remove("is-active");
      sEls.hotspots.innerHTML = "";
      sleuth.endingActive = true;
      showEndingPage(opts.page || 0);
      return;
    }
    sleuth.mode = "step";
    sEls.root.dataset.mode = "step";
    sleuth.art = st.art || "";
    sEls.root.classList.add("is-question");
    sEls.toast.classList.remove("is-visible");
    sEls.qPrompt.textContent = st.prompt || "";
    sEls.qNote.textContent = st.note || "";
    sEls.qHint.textContent = "";
    sEls.qHint.className = "sleuth-q-hint";
    sEls.options.innerHTML = "";
    sEls.options.className = "sleuth-options";
    if (st.type === "choice") renderChoiceStep(st);
    else if (st.type === "sequence") renderSequenceStep(st);
    else if (st.type === "keypad") renderKeypadStep(st);
    else if (st.type === "action") renderActionStep(st);
    sEls.question.classList.add("is-active");
    sleuthSound([523.25, 0, .14, .028], [783.99, .07, .2, .028]);
    sleuthSave();
    const focusSel = st.type === "keypad" ? ".sleuth-key"
      : st.type === "action" ? ".sleuth-action"
        : st.type === "sequence" ? ".sleuth-seq-item"
          : ".sleuth-option";
    sleuthLater(() => {
      if (sleuth.active && sleuth.mode === "step") {
        const first = sEls.options.querySelector(focusSel);
        if (first) first.focus({ preventScroll: true });
      }
    }, 280);
  }

  function advanceSleuthStep() {
    const sc = SLEUTH_STAGES[sleuth.stage];
    const next = sleuth.step + 1;
    if (next < sc.steps.length) {
      sEls.question.classList.remove("is-active");
      sEls.root.classList.remove("is-question");
      showSleuthStep(next);
    } else {
      finishSleuthStage();
    }
  }

  function finishSleuthStage() {
    const sc = SLEUTH_STAGES[sleuth.stage];
    clearSleuthTimers();
    sEls.question.classList.remove("is-active");
    sEls.root.classList.remove("is-question");
    sEls.hotspots.innerHTML = "";
    if (sc.next == null || sc.next < 0) { completeSleuthRun(); return; }
    beginSleuthTransition(sc.next, false);
  }

  function beginSleuthTransition(nextIdx, retrying) {
    if (nextIdx == null || nextIdx < 0) return;
    const target = SLEUTH_STAGES[nextIdx];
    clearSleuthTimers();
    hideSleuthStory(true);
    hideSleuthPause();
    sleuth.mode = "transition";
    sEls.root.dataset.mode = "transition";
    sleuth.nextStage = nextIdx;
    sleuth.retrying = !!retrying;
    sleuth.transitionT = retrying ? 1.15 : 1.3;
    sleuth.art = "";
    sleuth.endingActive = false;
    sleuth.answering = false;
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sEls.flashTitle.textContent = retrying ? "重新调查 · " + target.chapter : (target.arriveTitle || target.place);
    sEls.flashSub.textContent = target.arriveSub || "顺着线索继续追…";
    sEls.flash.className = "sleuth-flash is-visible is-soft";
    sleuthSound([392, 0, .16, .026], [523.25, .1, .16, .026], [659.25, .2, .24, .03]);
  }

  function completeSleuthRun() {
    if (!sleuth.active) return;
    clearSleuthTimers();
    hideSleuthStory(true);
    hideSleuthPause();
    sleuthSaveClear();
    if (bridge && bridge.onSleuthComplete) bridge.onSleuthComplete();
  }

  // —— 选择题 ——
  function renderChoiceStep(st) {
    (st.options || []).forEach((opt, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-option" + (opt.final ? " is-final" : "");
      b.dataset.option = String(i);
      const ic = document.createElement("i");
      ic.setAttribute("aria-hidden", "true");
      ic.textContent = opt.icon || "✦";
      const label = document.createElement("b");
      label.textContent = opt.label || "";
      b.append(ic, label);
      if (!opt.final) {
        const sub = document.createElement("small");
        sub.textContent = opt.sub || "";
        b.appendChild(sub);
      }
      b.addEventListener("click", () => onChoiceOption(i, b));
      sEls.options.appendChild(b);
    });
  }

  function onChoiceOption(i, btn) {
    if (sleuth.mode !== "step" || sleuth.answering) return;
    const st = SLEUTH_STAGES[sleuth.stage].steps[sleuth.step];
    if (!st || st.type !== "choice") return;
    const opt = st.options[i];
    if (!opt) return;
    if (opt.correct) {
      sleuth.answering = true;
      sleuth.pendingAdvance = true;
      btn.classList.add("is-correct");
      sEls.qHint.textContent = opt.correctText || "答对了！";
      sEls.qHint.className = "sleuth-q-hint is-good";
      sEls.options.querySelectorAll(".sleuth-option").forEach(b => { b.disabled = true; });
      sleuthSound([659.25, 0, .12, .03], [783.99, .07, .12, .03], [1046.5, .14, .28, .034]);
      const rect = btn.getBoundingClientRect();
      const rootRect = sEls.root.getBoundingClientRect();
      spawnSleuthSparkles(rect.left - rootRect.left + rect.width / 2, rect.top - rootRect.top + rect.height / 2, 16);
      sleuthLater(() => {
        if (sleuth.mode !== "step") return;   // 被暂停 / 切后台打断：保留 pendingAdvance，继续侦查时补上
        sleuth.pendingAdvance = false;
        sleuth.answering = false;
        if (sleuth.active) advanceSleuthStep();
      }, 860);
    } else {
      // 选错不会立即给出提示或允许重选：直接进入该站的失败结局
      btn.disabled = true;
      triggerSleuthFail(btn);
    }
  }

  function onSleuthOption(i) {
    const b = sEls.options ? sEls.options.querySelector('.sleuth-option[data-option="' + i + '"]') : null;
    if (b && !b.disabled) b.click();
    return sleuthSnapshot();
  }

  // —— 排序题（彩灯 / 冰门徽记 / 记忆碎片） ——
  function renderSequenceStep(st) {
    sleuth.seq = [];
    const wrap = document.createElement("div");
    wrap.className = "sleuth-seq";
    const items = document.createElement("div");
    items.className = "sleuth-seq-items";
    (st.items || []).forEach(item => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-seq-item";
      b.dataset.item = item.id;
      const ic = document.createElement("i");
      ic.setAttribute("aria-hidden", "true");
      ic.textContent = item.icon || "✦";
      const label = document.createElement("b");
      label.textContent = item.label || "";
      b.append(ic, label);
      if (item.sub) {
        const sm = document.createElement("small");
        sm.textContent = item.sub;
        b.appendChild(sm);
      }
      b.addEventListener("click", () => onSequencePick(item.id, b));
      items.appendChild(b);
    });
    const slots = document.createElement("div");
    slots.className = "sleuth-seq-slots";
    for (let i = 0; i < st.order.length; i++) {
      const s = document.createElement("span");
      s.className = "sleuth-seq-slot";
      s.dataset.slot = String(i);
      s.textContent = "第 " + (i + 1) + " 个";
      slots.appendChild(s);
    }
    wrap.append(items, slots);
    sEls.options.appendChild(wrap);
  }

  function onSequencePick(id, btn) {
    if (sleuth.mode !== "step" || sleuth.answering) return;
    const st = SLEUTH_STAGES[sleuth.stage].steps[sleuth.step];
    if (!st || st.type !== "sequence") return;
    const expected = st.order[sleuth.seq.length];
    if (id !== expected) {
      btn.classList.add("is-wrong");
      triggerSleuthFail(btn);
      return;
    }
    sleuth.seq.push(id);
    btn.classList.add("is-lit", "is-dim");
    btn.disabled = true;
    const slot = sEls.options.querySelector('.sleuth-seq-slot[data-slot="' + (sleuth.seq.length - 1) + '"]');
    const item = st.items.find(it => it.id === id);
    if (slot) { slot.textContent = item ? item.label : id; slot.classList.add("is-filled"); }
    sleuthSound([523.25 + sleuth.seq.length * 60, 0, .1, .028], [783.99 + sleuth.seq.length * 40, .06, .16, .028]);
    const rect = btn.getBoundingClientRect();
    const rootRect = sEls.root.getBoundingClientRect();
    spawnSleuthSparkles(rect.left - rootRect.left + rect.width / 2, rect.top - rootRect.top + rect.height / 2, 10);
    if (sleuth.seq.length >= st.order.length) {
      sleuth.answering = true;
      sleuth.pendingAdvance = true;
      sEls.qHint.textContent = st.successText || "顺序正确！";
      sEls.qHint.className = "sleuth-q-hint is-good";
      sleuthSound([659.25, 0, .12, .03], [783.99, .07, .12, .03], [1046.5, .14, .28, .034]);
      sleuthLater(() => {
        if (sleuth.mode !== "step") return;   // 被暂停 / 切后台打断：保留 pendingAdvance，继续侦查时补上
        sleuth.pendingAdvance = false;
        sleuth.answering = false;
        if (sleuth.active) advanceSleuthStep();
      }, 950);
    }
  }

  // —— 四位密码键盘 ——
  function renderKeypadStep(st) {
    sleuth.keypad = "";
    const len = st.length || (st.answer || "").length || 4;
    const wrap = document.createElement("div");
    wrap.className = "sleuth-keypad";
    const slots = document.createElement("div");
    slots.className = "sleuth-keypad-slots";
    for (let i = 0; i < len; i++) {
      const s = document.createElement("span");
      s.className = "sleuth-keypad-slot";
      s.dataset.slot = String(i);
      slots.appendChild(s);
    }
    const grid = document.createElement("div");
    grid.className = "sleuth-keypad-grid";
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].forEach(k => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "sleuth-key";
      b.dataset.key = k;
      b.textContent = k;
      b.addEventListener("click", () => onKeypadKey(k));
      grid.appendChild(b);
    });
    const clear = document.createElement("button");
    clear.type = "button";
    clear.className = "sleuth-key is-wide";
    clear.dataset.key = "clear";
    clear.textContent = "清除";
    clear.addEventListener("click", () => onKeypadKey("clear"));
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "sleuth-key is-ok";
    ok.dataset.key = "ok";
    ok.textContent = "打开抽屉 ✦";
    ok.addEventListener("click", () => onKeypadKey("ok"));
    grid.append(clear, ok);
    wrap.append(slots, grid);
    sEls.options.appendChild(wrap);
    updateKeypadSlots();
  }

  function updateKeypadSlots() {
    if (!sEls.options) return;
    const st = SLEUTH_STAGES[sleuth.stage].steps[sleuth.step];
    const len = (st && (st.length || (st.answer || "").length)) || 4;
    sEls.options.querySelectorAll(".sleuth-keypad-slot").forEach((slot, i) => {
      slot.textContent = sleuth.keypad[i] || "";
      slot.classList.toggle("is-filled", i < sleuth.keypad.length);
      slot.classList.toggle("is-cursor", i === sleuth.keypad.length && sleuth.keypad.length < len);
    });
  }

  function onKeypadKey(k) {
    if (sleuth.mode !== "step" || sleuth.answering) return;
    const st = SLEUTH_STAGES[sleuth.stage].steps[sleuth.step];
    if (!st || st.type !== "keypad") return;
    const len = st.length || (st.answer || "").length || 4;
    if (k === "clear") {
      sleuth.keypad = "";
      sleuthSound([246.94, 0, .08, .024, "triangle"]);
      updateKeypadSlots();
      return;
    }
    if (k === "ok") {
      if (sleuth.keypad.length < len) {
        sEls.qHint.textContent = "还差 " + (len - sleuth.keypad.length) + " 位数字";
        sEls.qHint.className = "sleuth-q-hint";
        sleuthSound([233.08, 0, .1, .026, "triangle"]);
        return;
      }
      if (sleuth.keypad === String(st.answer)) {
        sleuth.answering = true;
        sleuth.pendingAdvance = true;
        sEls.qHint.textContent = st.successText || "咔哒——锁开了！";
        sEls.qHint.className = "sleuth-q-hint is-good";
        sEls.options.querySelectorAll(".sleuth-key").forEach(b => { b.disabled = true; });
        sleuthSound([659.25, 0, .12, .03], [783.99, .07, .12, .03], [1046.5, .14, .28, .034]);
        sleuthLater(() => {
          if (sleuth.mode !== "step") return;   // 被暂停 / 切后台打断：保留 pendingAdvance，继续侦查时补上
          sleuth.pendingAdvance = false;
          sleuth.answering = false;
          if (sleuth.active) advanceSleuthStep();
        }, 950);
      } else {
        const pad = sEls.options.querySelector(".sleuth-keypad");
        if (pad) { pad.classList.remove("is-shaking"); void pad.offsetWidth; pad.classList.add("is-shaking"); }
        triggerSleuthFail();
      }
      return;
    }
    if (sleuth.keypad.length >= len) return;
    sleuth.keypad += k;
    sleuthSound([523.25 + Number(k) * 22, 0, .06, .024]);
    updateKeypadSlots();
  }

  function onKeypadInput(k) {
    const b = sEls.options ? sEls.options.querySelector('.sleuth-key[data-key="' + k + '"]') : null;
    if (b && !b.disabled) b.click();
    return sleuthSnapshot();
  }

  // —— 单按钮行动（点亮星灯） ——
  function renderActionStep(st) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "sleuth-action";
    b.textContent = st.button || "继续";
    b.addEventListener("click", () => {
      if (sleuth.mode !== "step" || sleuth.answering) return;
      sleuth.answering = true;
      sleuth.pendingAdvance = true;
      b.disabled = true;
      sleuth.art = st.doneArt || "star";
      sleuthSound([523.25, 0, .12, .03], [659.25, .07, .12, .03], [783.99, .14, .14, .03], [1046.5, .22, .34, .034]);
      const rect = b.getBoundingClientRect();
      const rootRect = sEls.root.getBoundingClientRect();
      spawnSleuthSparkles(rect.left - rootRect.left + rect.width / 2, rect.top - rootRect.top + rect.height / 2, 18);
      sleuthLater(() => {
        if (sleuth.mode !== "step") return;   // 被暂停 / 切后台打断：保留 pendingAdvance，继续侦查时补上
        sleuth.pendingAdvance = false;
        sleuth.answering = false;
        if (sleuth.active) advanceSleuthStep();
      }, 980);
    });
    sEls.options.appendChild(b);
  }

  // —— 剧情 / 失败结局 / 最终结局 字幕卡 ——
  function showSleuthStory(spec, handlers) {
    sleuth.story = { spec, handlers };
    sEls.story.dataset.tone = spec.tone || "story";
    sEls.storyKicker.textContent = spec.kicker || "";
    sEls.storyTitle.textContent = spec.title || "";
    sEls.storyLines.innerHTML = "";
    (spec.lines || []).forEach(line => {
      const p = document.createElement("p");
      if (line && typeof line === "object" && line.quote) {
        p.className = "is-quote";
        p.textContent = line.quote;
      } else {
        p.textContent = typeof line === "string" ? line : (line && line.text) || "";
      }
      sEls.storyLines.appendChild(p);
    });
    sEls.storyBtn.textContent = spec.button || "继续";
    sEls.storyBtn.disabled = false;
    if (spec.alt) {
      sEls.storyAltBtn.hidden = false;
      sEls.storyAltBtn.textContent = spec.alt;
    } else {
      sEls.storyAltBtn.hidden = true;
    }
    sEls.story.classList.add("is-visible");
    sEls.story.setAttribute("aria-hidden", "false");
    window.setTimeout(() => {
      if (sEls.story.classList.contains("is-visible") && !sEls.storyBtn.disabled) sEls.storyBtn.focus({ preventScroll: true });
    }, 140);
  }

  function hideSleuthStory() {
    if (!sEls.story) return;
    sEls.story.classList.remove("is-visible");
    sEls.story.setAttribute("aria-hidden", "true");
  }

  function triggerSleuthFail(sourceEl) {
    if (!sleuth.active) return;
    const sc = SLEUTH_STAGES[sleuth.stage];
    const fail = sc.fail;
    clearSleuthTimers();
    sleuth.mode = "fail";
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.endingActive = false;
    sEls.root.dataset.mode = "fail";
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sEls.hotspots.innerHTML = "";
    sEls.toast.classList.remove("is-visible");
    // 失败后本关归零重来：存档写为「本关起点」
    if (bridge && bridge.sleuthStore) {
      bridge.sleuthStore.save({ stage: sleuth.stage, phase: "clues", step: 0, found: sc.clues.map(() => false), page: 0, savedAt: Date.now() });
    }
    sleuthSound([196, 0, .2, .034, "triangle"], [164.81, .12, .22, .032, "triangle"], [130.81, .26, .4, .034, "triangle"], [98, .4, .6, .03, "sine"]);
    if (sourceEl) {
      const rect = sourceEl.getBoundingClientRect();
      const rootRect = sEls.root.getBoundingClientRect();
      spawnSleuthSparkles(rect.left - rootRect.left + rect.width / 2, rect.top - rootRect.top + rect.height / 2, 12, "#ff9b8a");
    }
    showSleuthStory({
      tone: "fail",
      kicker: "BAD ENDING · 选错结局",
      title: "【" + fail.title + "】",
      lines: [fail.text],
      button: fail.retry || "重新开始本关",
      alt: "保存并返回主页面"
    }, {
      onPrimary: () => retrySleuthStage(),
      onAlt: () => { if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("saved"); }
    });
  }

  function retrySleuthStage() {
    if (!sleuth.active) return;
    hideSleuthStory();
    beginSleuthTransition(sleuth.stage, true);
  }

  function showEndingPage(pageIndex) {
    const sc = SLEUTH_STAGES[sleuth.stage];
    const endStep = sc.steps.find(st => st.type === "ending");
    if (!endStep) { completeSleuthRun(); return; }
    const pages = endStep.pages;
    const idx = clamp(pageIndex, 0, pages.length - 1);
    const page = pages[idx];
    sleuth.page = idx;
    sleuth.art = page.art || "";
    sleuth.mode = "ending";
    sleuth.endingActive = true;
    sEls.root.dataset.mode = "ending";
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    sleuthSave();
    showSleuthStory({
      tone: page.tone || "final",
      kicker: page.kicker || "FINAL ENDING",
      title: page.title || "",
      lines: page.lines || [],
      button: page.button || (idx < pages.length - 1 ? "继续" : "回到主页面"),
      art: page.art || ""
    }, {
      onPrimary: () => {
        if (idx < pages.length - 1) showEndingPage(idx + 1);
        else completeSleuthRun();
      }
    });
  }

  // —— 暂停（随时可暂停，进度自动保存，可保存并返回主页面） ——
  function canPauseSleuth() {
    return sleuth.mode === "clues" || sleuth.mode === "step";
  }
  function pauseSleuth() {
    if (!sleuth.active || !canPauseSleuth()) return;
    sleuth.prevMode = sleuth.mode;
    sleuth.mode = "paused";
    sEls.root.dataset.mode = "paused";
    sleuthSave();
    sEls.pause.classList.add("is-visible");
    sEls.pause.setAttribute("aria-hidden", "false");
    const sc = SLEUTH_STAGES[sleuth.stage];
    if (sEls.pauseLead) sEls.pauseLead.textContent = "第 " + (sleuth.stage + 1) + " 站「" + sc.chapter + "」的进度已自动保存，可以随时回来继续。";
    sleuthSound([392, 0, .1, .026], [293.66, .08, .16, .026]);
    window.setTimeout(() => { if (sleuth.mode === "paused") sEls.resumeBtn.focus({ preventScroll: true }); }, 80);
  }
  function resumeSleuth() {
    if (sleuth.mode !== "paused") return;
    sEls.pause.classList.remove("is-visible");
    sEls.pause.setAttribute("aria-hidden", "true");
    sleuth.mode = sleuth.prevMode || "clues";
    sEls.root.dataset.mode = sleuth.mode;
    sleuthSound([523.25, 0, .1, .026], [659.25, .07, .14, .026]);
    // 暂停 / 切后台恰好打断了“答对 → 自动进入下一步”或“线索找齐 → 进入谜题”的延时：继续时补上
    if (sleuth.pendingAdvance) {
      sleuth.pendingAdvance = false;
      sleuth.answering = false;
      advanceSleuthStep();
      return;
    }
    if (sleuth.mode === "clues" && sleuth.found.length && sleuth.found.every(Boolean) && !sEls.question.classList.contains("is-active")) {
      const scNow = SLEUTH_STAGES[sleuth.stage];
      if (scNow.mergeNote && !sEls.notebook.querySelector(".is-merge")) addNotebookNote(scNow.mergeNote.icon, scNow.mergeNote.text, "is-merge");
      beginSleuthSteps();
      return;
    }
    window.setTimeout(() => {
      if (sleuth.mode === "clues") {
        const first = sEls.hotspots.querySelector(".sleuth-spot:not(.is-found)") || sEls.hotspots.querySelector(".sleuth-spot");
        if (first) first.focus({ preventScroll: true });
      } else if (sleuth.mode === "step") {
        const first = sEls.options.querySelector("button:not(:disabled)");
        if (first) first.focus({ preventScroll: true });
      }
    }, 90);
  }
  function hideSleuthPause() {
    if (!sEls.pause) return;
    sEls.pause.classList.remove("is-visible");
    sEls.pause.setAttribute("aria-hidden", "true");
  }

  // —— 恢复存档 ——
  function restoreSleuth(saved) {
    const sc = SLEUTH_STAGES[saved.stage];
    sleuth.stage = saved.stage;
    sleuth.step = saved.step;
    sleuth.page = saved.page || 0;
    sleuth.found = saved.found.slice();
    sleuth.seq = [];
    sleuth.keypad = "";
    sleuth.art = "";
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.endingActive = false;
    sleuth.sceneT = 0;
    sleuth.friendHop = 0;
    restartSleuthStageChrome(saved.stage);
    if (saved.phase === "clues") {
      if (sleuth.found.every(Boolean)) {
        beginSleuthSteps();
      } else {
        sleuth.mode = "clues";
        sEls.root.dataset.mode = "clues";
        if (sEls.hintText) sEls.hintText.textContent = sc.hint;
        sleuthSave();
      }
    } else {
      showSleuthStep(saved.step, { page: saved.page || 0 });
    }
  }

  // —— 帧更新 ——
  function stepSleuth(dt) {
    if (sleuth.mode === "paused") return;
    sleuth.sceneT += dt;
    if (sleuth.friendHop > 0) sleuth.friendHop = Math.max(0, sleuth.friendHop - dt);
    if (sleuth.dxT > 0) sleuth.dxT = Math.max(0, sleuth.dxT - dt);
    sleuth.dx = sleuth.dxT > 0 ? Math.sin(sleuth.dxT * 52) * sleuth.dxT * 8 : 0;
    if (sleuth.mode === "transition") {
      sleuth.transitionT -= dt;
      if (sleuth.transitionT <= 0) {
        sEls.flash.className = "sleuth-flash";
        const target = clamp(sleuth.nextStage, 0, SLEUTH_STAGES.length - 1);
        const retrying = sleuth.retrying;
        resetStage(target);
        sleuthToast((retrying ? "回到「" + SLEUTH_STAGES[target].chapter + "」起点，重新调查！" : "到「" + SLEUTH_STAGES[target].chapter + "」了，继续找线索！"));
      }
    }
    if (sleuth.active) updateFx(dt);
  }

  function updateSleuthSnow(dt) {
    if (sleuth.mode === "paused") return;
    const amt = sleuthSnowAmount(sleuth.stage);
    run.snowAmt = amt;
    if (amt <= 0) return;
    run.snowTime = (run.snowTime || 0) + dt;
    const speed = .86 + amt * .34;
    for (const f of snowflakes) {
      f.y += f.sp * dt * speed;
      f.x += (f.drift + Math.sin(run.snowTime * .8 + f.ph) * .018 + (amt > 1.2 ? .12 : 0)) * dt;
      if (f.y > 1.04) { f.y = -.04; f.x = Math.random(); }
      if (f.x > 1.04) f.x -= 1.08; else if (f.x < -.04) f.x += 1.08;
    }
  }

  function sleuthFrame(now) {
    if (!sleuth.active) return;
    if (sleuth.chasing) {
      // 跑酷追捕进行中：寻踪层被跑酷盖住，暂停它的帧更新，等拦下幻影后继续
      sleuth.lastNow = now;
      sleuth.raf = requestAnimationFrame(sleuthFrame);
      return;
    }
    const dtRaw = Math.min(.1, Math.max(.001, (now - sleuth.lastNow) / 1000));
    sleuth.lastNow = now;
    if (sleuth.mode !== "paused") {
      stepSleuth(dtRaw);
      if (sleuth.active) updateSleuthSnow(dtRaw);
    }
    if (sleuth.active) renderSleuth(now / 1000, dtRaw);
    if (sleuth.active) sleuth.raf = requestAnimationFrame(sleuthFrame);
  }

  function openSleuth() {
    if (sleuth.active) return;
    loadImages();
    ensureBgAssets();
    sleuth.active = true;
    sleuth.endingActive = false;
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.retrying = false;
    sleuth.seq = [];
    sleuth.keypad = "";
    sleuth.art = "";
    sleuth.page = 0;
    sleuth.sceneT = 0;
    sleuth.friendHop = 0;
    sleuth.dx = 0; sleuth.dxT = 0;
    clearSleuthTimers();
    fx.length = 0;
    sleuthResize();
    hideSleuthStory();
    hideSleuthPause();
    sEls.flash.className = "sleuth-flash";
    sEls.toast.classList.remove("is-visible");
    sEls.root.classList.remove("is-question");
    sEls.question.classList.remove("is-active");
    const saved = loadSleuthSaved();
    if (saved) {
      sEls.intro.classList.remove("is-visible");
      sEls.intro.setAttribute("aria-hidden", "true");
      restoreSleuth(saved);
      sleuthToast("已恢复上次进度 · 第 " + (saved.stage + 1) + " 站「" + SLEUTH_STAGES[saved.stage].chapter + "」");
    } else {
      resetStage(0, { keepMode: true, noSave: true });
      sleuth.mode = "intro";
      sEls.root.dataset.mode = "intro";
      renderSleuthDots(-1);
      sEls.hotspots.innerHTML = "";
      sEls.intro.classList.add("is-visible");
      sEls.intro.setAttribute("aria-hidden", "false");
      window.setTimeout(() => {
        if (sleuth.active && sleuth.mode === "intro") sEls.startBtn.focus({ preventScroll: true });
      }, 100);
    }
    sleuth.lastNow = performance.now();
    cancelAnimationFrame(sleuth.raf);
    sleuth.raf = requestAnimationFrame(sleuthFrame);
  }

  function closeSleuth() {
    clearSleuthTimers();
    sleuth.active = false;
    sleuth.mode = "closed";
    sleuth.answering = false;
    sleuth.pendingAdvance = false;
    sleuth.chasing = false;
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
      hideSleuthStory();
      hideSleuthPause();
      if (sEls.storyBtn) sEls.storyBtn.disabled = false;
    }
  }

  function sleuthStart() {
    if (!sleuth.active || sleuth.mode !== "intro") return;
    sEls.intro.classList.remove("is-visible");
    sEls.intro.setAttribute("aria-hidden", "true");
    resetStage(0);
    sleuthSound([523.25, 0, .14, .03], [659.25, .08, .14, .03], [783.99, .16, .22, .032]);
    sleuthLater(() => {
      if (sleuth.active && sleuth.mode === "clues") {
        const first = sEls.hotspots.querySelector(".sleuth-spot");
        if (first) first.focus({ preventScroll: true });
      }
    }, 320);
  }

  function handleSleuthKey(event) {
    const key = event.key;
    const lower = key.length === 1 ? key.toLowerCase() : key;
    const isEnter = key === "Enter";
    if (lower === "Escape" || lower === "p") {
      if (sleuth.mode === "intro") {
        if (lower === "Escape") {
          event.preventDefault();
          if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("quit");
        }
        return true;
      }
      if (sleuth.mode === "paused") {
        event.preventDefault();
        resumeSleuth();
        return true;
      }
      if (canPauseSleuth()) {
        event.preventDefault();
        pauseSleuth();
        return true;
      }
      return true;
    }
    if (!isEnter) return true;
    const tag = document.activeElement && document.activeElement.tagName;
    if (sleuth.mode === "intro" && tag !== "BUTTON") {
      event.preventDefault();
      sleuthStart();
    } else if (sleuth.mode === "paused" && tag !== "BUTTON") {
      event.preventDefault();
      resumeSleuth();
    } else if ((sleuth.mode === "story" || sleuth.mode === "fail" || sleuth.mode === "ending") && tag !== "BUTTON") {
      if (sEls.story.classList.contains("is-visible") && !sEls.storyBtn.disabled) {
        event.preventDefault();
        sEls.storyBtn.click();
      }
    }
    return true;
  }

  function bindSleuthDom() {
    if (!sEls.startBtn) return;
    sEls.startBtn.addEventListener("click", sleuthStart);
    sEls.backBtn.addEventListener("click", () => { if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("quit"); });
    sEls.exitBtn.addEventListener("click", () => {
      if (bridge && bridge.onSleuthClose) bridge.onSleuthClose(sleuth.mode === "intro" ? "quit" : "saved");
    });
    if (sEls.pauseBtn) sEls.pauseBtn.addEventListener("click", pauseSleuth);
    if (sEls.resumeBtn) sEls.resumeBtn.addEventListener("click", resumeSleuth);
    if (sEls.saveHomeBtn) sEls.saveHomeBtn.addEventListener("click", () => {
      sleuthSave();
      if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("saved");
    });
    if (sEls.restartBtn) sEls.restartBtn.addEventListener("click", () => {
      hideSleuthPause();
      beginSleuthTransition(sleuth.stage, true);
    });
    if (sEls.storyBtn) sEls.storyBtn.addEventListener("click", () => {
      if (sEls.storyBtn.disabled) return;
      const h = sleuth.story && sleuth.story.handlers;
      if (h && h.onPrimary) h.onPrimary();
    });
    if (sEls.storyAltBtn) sEls.storyAltBtn.addEventListener("click", () => {
      const h = sleuth.story && sleuth.story.handlers;
      if (h && h.onAlt) h.onAlt();
    });
    sEls.root.addEventListener("contextmenu", e => e.preventDefault());
  }

  function refreshSleuthLayout() {
    if (!sleuth.active) return;
    if (sleuth.mode === "clues") renderSleuthHotspots();
  }

  function sleuthSnapshot() {
    const sc = SLEUTH_STAGES[sleuth.stage] || SLEUTH_STAGES[0];
    const step = sc.steps[sleuth.step];
    return {
      active: sleuth.active,
      mode: sleuth.mode,
      stage: sleuth.stage,
      key: sc.key,
      chapter: sc.chapter,
      place: sc.place,
      totalStages: SLEUTH_STAGES.length,
      step: sleuth.step,
      stepType: step ? step.type : null,
      found: sleuth.found.slice(),
      clues: sc.clues.length,
      trapCount: sEls.hotspots ? sEls.hotspots.querySelectorAll(".sleuth-trap").length : 0,
      questionVisible: !!(sEls.question && sEls.question.classList.contains("is-active")),
      introVisible: !!(sEls.intro && sEls.intro.classList.contains("is-visible")),
      pauseVisible: !!(sEls.pause && sEls.pause.classList.contains("is-visible")),
      storyVisible: !!(sEls.story && sEls.story.classList.contains("is-visible")),
      storyTone: sEls.story ? sEls.story.dataset.tone : "",
      storyTitle: sEls.storyTitle ? sEls.storyTitle.textContent : "",
      flashVisible: !!(sEls.flash && sEls.flash.classList.contains("is-visible")),
      flashTitle: sEls.flashTitle ? sEls.flashTitle.textContent : "",
      hotspotCount: sEls.hotspots ? sEls.hotspots.querySelectorAll(".sleuth-spot").length : 0,
      optionCount: sEls.options ? sEls.options.querySelectorAll(".sleuth-option").length : 0,
      seqItemCount: sEls.options ? sEls.options.querySelectorAll(".sleuth-seq-item").length : 0,
      keyCount: sEls.options ? sEls.options.querySelectorAll(".sleuth-key").length : 0,
      actionCount: sEls.options ? sEls.options.querySelectorAll(".sleuth-action").length : 0,
      notebookCount: sEls.notebook ? sEls.notebook.querySelectorAll(".sleuth-note").length : 0,
      dots: sEls.dots ? sEls.dots.querySelectorAll("i").length : 0,
      clueText: sEls.clueCount ? sEls.clueCount.textContent : "",
      hint: sEls.qHint ? sEls.qHint.textContent : "",
      seq: sleuth.seq.slice(),
      keypad: sleuth.keypad,
      art: sleuth.art,
      page: sleuth.page,
      answering: !!sleuth.answering,
      pendingAdvance: !!sleuth.pendingAdvance,
      chasing: !!sleuth.chasing,
      saved: !!(bridge && bridge.sleuthStore && bridge.sleuthStore.load())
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

  // —— 圣诞寻踪 · 场景绘制（七站 + 最终结局） ——
  function drawCloakShard(g, x, y, s, rot, variant) {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = "rgba(70,96,150,.3)";
    g.beginPath(); g.ellipse(0, s * .34, s * .56, s * .16, 0, 0, TAU); g.fill();
    const gr = g.createLinearGradient(-s * .5, -s * .4, s * .5, s * .4);
    gr.addColorStop(0, "#f0625a");
    gr.addColorStop(1, "#b8283a");
    g.fillStyle = gr;
    g.beginPath();
    if (variant === 0) { g.moveTo(-s * .5, s * .2); g.lineTo(-s * .1, -s * .42); g.lineTo(s * .48, -s * .14); g.lineTo(s * .3, s * .34); g.lineTo(-s * .2, s * .3); }
    else if (variant === 1) { g.moveTo(-s * .46, -s * .2); g.lineTo(s * .2, -s * .4); g.lineTo(s * .46, s * .05); g.lineTo(s * .05, s * .36); g.lineTo(-s * .4, s * .16); }
    else { g.moveTo(-s * .42, s * .3); g.lineTo(-s * .3, -s * .34); g.lineTo(s * .14, -s * .42); g.lineTo(s * .44, s * .2); g.lineTo(s * .02, s * .32); }
    g.closePath(); g.fill();
    if (variant === 0) {
      g.strokeStyle = "#ffd98a"; g.lineWidth = Math.max(1.4, s * .07);
      g.beginPath(); g.moveTo(-s * .42, s * .14); g.lineTo(-s * .08, -s * .34); g.stroke();
    } else if (variant === 1) {
      g.fillStyle = "#fff4e4";
      g.beginPath(); g.moveTo(-s * .3, -s * .12); g.lineTo(s * .16, -s * .28); g.lineTo(s * .24, -s * .12); g.lineTo(-s * .2, s * .04); g.closePath(); g.fill();
    } else {
      g.strokeStyle = "rgba(80,16,26,.55)"; g.lineWidth = Math.max(1.2, s * .05);
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-s * .2 + i * s * .14, -s * .26); g.quadraticCurveTo(-s * .06 + i * s * .14, -s * .06, -s * .18 + i * s * .14, s * .14); g.stroke(); }
    }
    g.fillStyle = "rgba(255,255,255,.82)";
    g.beginPath(); g.ellipse(s * .12, s * .32, s * .4, s * .1, 0, 0, TAU); g.fill();
    g.restore();
  }

  // —— 第 1 站：雪道寻踪（深夜暴风雪雪原） ——
  function drawSleuthTrail(g, W, H, now) {
    const S = Math.min(W, H);
    const hz = H * .43;
    const A = sleuthAnchors("trail");
    sleuthNightBase(g, W, H, hz, now, {
      top: "#060d20", mid: "#132244", low: "#33486f", horizon: "#74749a",
      moonX: .72, moonY: .17, moonR: .042, aurora: .08, farCol: "#12233f", seed: 11,
      groundFar: "#93a9c8", groundNear: "#c3d3e8", groundDeep: "#dde7f4"
    });
    // 暴风雪的低垂云层
    for (let i = 0; i < 5; i++) {
      const cx = ((i * .27 + now * (.012 + i * .004)) % 1.3 - .15) * W;
      const cy = H * (.10 + i * .055);
      const cg = g.createRadialGradient(cx, cy, 4, cx, cy, W * .32);
      cg.addColorStop(0, "rgba(110,130,170,.36)");
      cg.addColorStop(1, "rgba(110,130,170,0)");
      g.fillStyle = cg;
      g.beginPath(); g.ellipse(cx, cy, W * .32, H * .035, -.08, 0, TAU); g.fill();
    }
    // 右侧远处：松林方向
    for (let i = 0; i < 8; i++) {
      sleuthPineSil(g, W * (.60 + i * .052), hz + H * .05, H * (.07 + (i % 3) * .03), "#0d1f3c");
    }
    sleuthMiniPine(g, W * .93, H * .64, S * .3, { snow: true, lit: false, glow: false });
    sleuthMiniPine(g, W * .845, H * .605, S * .2, { snow: true, lit: false, glow: false });
    // 左侧错误山坡（假脚印通向的地方）
    g.fillStyle = "rgba(214,226,244,.85)";
    g.beginPath(); g.moveTo(0, H * .64); g.quadraticCurveTo(W * .16, H * .52, W * .34, H * .635); g.lineTo(W * .34, H * .70); g.lineTo(0, H * .70); g.closePath(); g.fill();
    g.fillStyle = "rgba(110,136,185,.22)";
    g.beginPath(); g.moveTo(0, H * .64); g.quadraticCurveTo(W * .16, H * .535, W * .3, H * .628); g.quadraticCurveTo(W * .16, H * .57, 0, H * .66); g.closePath(); g.fill();
    // 偏移的雪橇辙印（忽左忽右，最后拐向右侧松林）
    const rut = off => {
      g.beginPath();
      g.moveTo(W * .05, H * (.705 + off));
      g.bezierCurveTo(W * .24, H * (.63 + off), W * .36, H * (.705 + off), W * .52, H * (.645 + off));
      g.bezierCurveTo(W * .66, H * (.598 + off), W * .76, H * (.66 + off), W * .94, H * (.585 + off));
    };
    [0, .016].forEach(off => {
      g.lineCap = "round";
      g.strokeStyle = "rgba(72,98,150,.62)";
      g.lineWidth = Math.max(3.6, S * .012);
      rut(off); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.72)";
      g.lineWidth = Math.max(1.4, S * .004);
      rut(off + .006); g.stroke();
    });
    // 浅层假脚印（通向左侧山坡，比真脚印更浅更浮）
    [[.10, .622, .16], [.145, .611, .13], [.19, .603, .1], [.235, .597, .08], [.285, .591, .06], [.33, .588, .04]].forEach(([fx, fy, a]) => {
      g.save();
      g.globalAlpha = .4;
      sleuthBootPrint(g, W * fx, H * fy, S * .034, a, "rgba(120,144,186,.92)");
      g.restore();
    });
    // 三块斗篷碎片
    drawCloakShard(g, A[2].x, A[2].y, S * .12, -.3, 0);
    drawCloakShard(g, A[3].x, A[3].y, S * .115, .22, 1);
    drawCloakShard(g, A[4].x, A[4].y, S * .12, -.12, 2);
    // 风雪线
    g.save();
    g.strokeStyle = "rgba(255,255,255,.3)";
    g.lineWidth = 1.6;
    g.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const wy = ((i * .13 + now * .13) % 1.05) * H * .7 + H * .06;
      const wx = ((i * .37 + now * .42) % 1.3 - .15) * W;
      const wl = W * (.09 + (i % 3) * .04);
      g.beginPath();
      g.moveTo(wx, wy);
      g.quadraticCurveTo(wx + wl * .5, wy - H * .012, wx + wl, wy + H * .008);
      g.stroke();
    }
    g.restore();
    // 小侦探
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .04 });
    sleuthVignette(g, W, H);
  }

  // —— 第 2 站：林间搜证（幽深圣诞松林） ——
  function drawSleuthForest(g, W, H, now) {
    const S = Math.min(W, H);
    const hz = H * .45;
    const A = sleuthAnchors("forest");
    sleuthNightBase(g, W, H, hz, now, {
      moonX: .22, moonY: .17, moonR: .048, aurora: .55, farCol: "#0d2346", seed: 23,
      groundFar: "#9ab5d8", groundNear: "#c6d8ef", groundDeep: "#e2ecfa"
    });
    for (let i = 0; i < 10; i++) {
      sleuthPineSil(g, W * (.04 + i * .1) + (i % 2) * W * .025, hz + H * .014, H * (.08 + (i % 3) * .03), "#0c2142");
    }
    sleuthMiniPine(g, W * .06, H * .70, S * .32, { snow: true, lit: false, glow: false });
    sleuthMiniPine(g, W * .96, H * .70, S * .34, { snow: true, lit: true, glow: true });
    sleuthMiniPine(g, W * .46, H * .575, S * .17, { snow: true, lit: false, glow: false });
    // 横在树间的彩灯绳：金 绿 红 蓝 四盏（按线索顺序点亮）
    const lanterns = [
      { id: "red", x: W * .25, y: H * .448, color: "#ff5a4f", glow: "rgba(255,90,79,.55)" },
      { id: "blue", x: W * .42, y: H * .478, color: "#5aa8ff", glow: "rgba(90,168,255,.55)" },
      { id: "gold", x: W * .59, y: H * .468, color: "#ffd35a", glow: "rgba(255,211,90,.6)" },
      { id: "green", x: W * .76, y: H * .438, color: "#5fe39a", glow: "rgba(95,227,154,.55)" }
    ];
    g.strokeStyle = "rgba(20,24,40,.7)"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(W * .02, H * .415); g.quadraticCurveTo(W * .5, H * .545, W * .985, H * .405); g.stroke();
    lanterns.forEach((ln, i) => {
      const lit = sleuth.seq.includes(ln.id) || (sleuth.stage === 1 && sleuth.step > 0 && sleuth.mode !== "fail" && sleuth.mode !== "clues");
      const bob = Math.sin(now * 1.8 + i) * 2;
      g.strokeStyle = "rgba(20,24,40,.7)"; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(ln.x, ln.y - H * .035 + bob * .2); g.lineTo(ln.x, ln.y - H * .012); g.stroke();
      if (lit) {
        const gl = g.createRadialGradient(ln.x, ln.y, 2, ln.x, ln.y, H * .07);
        gl.addColorStop(0, ln.glow); gl.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gl; g.beginPath(); g.arc(ln.x, ln.y, H * .07, 0, TAU); g.fill();
      }
      g.save();
      g.translate(ln.x, ln.y + bob * .3);
      g.fillStyle = lit ? ln.color : "#3a4560";
      g.beginPath(); g.ellipse(0, 0, S * .034, S * .042, 0, 0, TAU); g.fill();
      g.strokeStyle = lit ? "#fff3cf" : "rgba(255,255,255,.28)"; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = lit ? "#ffe08a" : "#59688a";
      g.fillRect(-S * .014, -S * .06, S * .028, S * .018);
      g.fillRect(-S * .018, S * .036, S * .036, S * .014);
      g.fillStyle = lit ? "rgba(255,255,255,.6)" : "rgba(255,255,255,.18)";
      g.beginPath(); g.ellipse(-S * .01, -S * .012, S * .008, S * .014, .3, 0, TAU); g.fill();
      g.restore();
    });
    // 散落一地的礼物盒：普通礼盒（摆设）+ 伪装空礼物盒（可点陷阱）
    [[.07, .625, 0, .085, .2], [.60, .612, 2, .07, -.15], [.38, .702, 1, .075, .1], [.93, .592, 3, .07, .3]].forEach(([fx, fy, col, sz, rot]) => {
      drawGiftImage(g, col, W * fx, H * fy, S * sz, rot);
      g.fillStyle = "rgba(255,255,255,.7)"; g.beginPath(); g.ellipse(W * fx, H * fy - S * sz * .34, S * sz * .3, S * sz * .07, rot, 0, TAU); g.fill();
    });
    const traps = sleuthTrapAnchors("forest");
    traps.forEach((t, i) => {
      g.save();
      g.translate(t.x, t.y);
      g.rotate(-.5 + i * .28);
      g.fillStyle = "rgba(20,26,52,.35)"; g.beginPath(); g.ellipse(0, S * .03, S * .06, S * .02, 0, 0, TAU); g.fill();
      g.fillStyle = i % 2 ? "#7f4450" : "#54607f";
      rr(g, -S * .044, -S * .03, S * .088, S * .064, 4); g.fill();
      g.fillStyle = "#12142a";
      rr(g, -S * .036, -S * .024, S * .072, S * .026, 3); g.fill();
      g.fillStyle = i % 2 ? "#a05a66" : "#6f7ea6";
      rr(g, -S * .052, -S * .052, S * .104, S * .024, 3); g.fill();
      g.fillStyle = "rgba(255,220,150,.5)"; g.fillRect(-S * .006, -S * .03, S * .012, S * .064);
      g.restore();
    });
    // ① 专属绒球
    const pom = A[0];
    g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.ellipse(pom.x, pom.y + S * .022, S * .04, S * .012, 0, 0, TAU); g.fill();
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10, r = S * .018;
      g.fillStyle = i % 2 ? "#fff6ea" : "#e5484d";
      g.beginPath(); g.arc(pom.x + Math.cos(a) * r * .7, pom.y + Math.sin(a) * r * .7, r * .62, 0, TAU); g.fill();
    }
    g.fillStyle = "#ffe9d2"; g.beginPath(); g.arc(pom.x, pom.y, S * .014, 0, TAU); g.fill();
    // ② 扭曲铃铛
    const bell = A[1];
    g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(bell.x, bell.y + S * .026, S * .045, S * .013, 0, 0, TAU); g.fill();
    g.save(); g.translate(bell.x, bell.y); g.rotate(.55); g.scale(.8, 1.15);
    g.fillStyle = "#d9a43c";
    g.beginPath(); g.moveTo(-S * .03, S * .016); g.quadraticCurveTo(-S * .034, -S * .03, 0, -S * .034); g.quadraticCurveTo(S * .034, -S * .03, S * .03, S * .016); g.lineTo(S * .042, S * .024); g.lineTo(-S * .042, S * .024); g.closePath(); g.fill();
    g.strokeStyle = "#8f6418"; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = "#7a5312"; g.beginPath(); g.arc(0, S * .028, S * .011, 0, TAU); g.fill();
    g.fillStyle = "#e5484d"; g.beginPath(); g.arc(0, -S * .036, S * .012, 0, TAU); g.fill();
    g.restore();
    // ③ 错位糖杖
    const cc = A[2];
    g.save(); g.translate(cc.x, cc.y); g.rotate(-.5);
    g.strokeStyle = "#fff6ec"; g.lineWidth = S * .026; g.lineCap = "round";
    g.beginPath(); g.moveTo(0, S * .075); g.lineTo(0, -S * .02); g.arc(S * .028, -S * .02, S * .028, Math.PI, 0, false); g.stroke();
    g.strokeStyle = "#e5484d"; g.lineWidth = S * .026; g.setLineDash([S * .016, S * .022]);
    g.beginPath(); g.moveTo(0, S * .07); g.lineTo(0, -S * .02); g.arc(S * .028, -S * .02, S * .028, Math.PI, 0, false); g.stroke();
    g.setLineDash([]);
    g.restore();
    // ④ 残破的礼物清单
    const list = A[3];
    g.save(); g.translate(list.x, list.y); g.rotate(-.22);
    g.fillStyle = "rgba(255,255,255,.55)"; g.beginPath(); g.ellipse(0, S * .03, S * .056, S * .016, 0, 0, TAU); g.fill();
    g.fillStyle = "#f6ecd2";
    g.beginPath(); g.moveTo(-S * .042, -S * .034); g.lineTo(S * .03, -S * .04); g.lineTo(S * .044, -S * .012); g.lineTo(S * .028, S * .006); g.lineTo(S * .04, S * .03); g.lineTo(-S * .04, S * .036); g.closePath(); g.fill();
    g.strokeStyle = "rgba(120,86,50,.7)"; g.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-S * .03, -S * .02 + i * S * .013); g.lineTo(S * .022 - (i % 2) * S * .012, -S * .022 + i * S * .013); g.stroke(); }
    g.fillStyle = "#d9433f"; g.beginPath(); g.arc(S * .022, S * .016, S * .007, 0, TAU); g.fill();
    g.restore();
    // 小侦探
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 3 站：暖屋解密（深山独处圣诞小屋） ——
  function drawSleuthCabin(g, W, H, now) {
    const S = Math.min(W, H);
    const floorY = H * .585;
    const A = sleuthAnchors("cabin");
    sleuthIndoorRoom(g, W, H, floorY);
    // 暖色火光氛围（忽明忽暗）
    const flick = .84 + .16 * Math.sin(now * 7.3) * Math.sin(now * 3.1 + 1);
    const warm = g.createRadialGradient(W * .17, floorY - H * .07, 10, W * .17, floorY - H * .07, W * .9);
    warm.addColorStop(0, "rgba(255,150,60," + (.4 * flick).toFixed(3) + ")");
    warm.addColorStop(.45, "rgba(255,120,50,.11)");
    warm.addColorStop(1, "rgba(255,120,50,0)");
    g.fillStyle = warm; g.fillRect(0, 0, W, H);
    // 壁炉（左侧）
    const fx0 = W * .035, fx1 = W * .30, ftop = H * .30, fbase = floorY + 2;
    g.fillStyle = "#4a2a20"; rr(g, fx0, ftop, fx1 - fx0, fbase - ftop, 6); g.fill();
    g.fillStyle = "#5f3729"; rr(g, fx0 - W * .012, ftop - H * .022, fx1 - fx0 + W * .024, H * .03, 5); g.fill();
    g.fillStyle = "rgba(255,220,170,.18)"; g.fillRect(fx0 - W * .012, ftop - H * .022, fx1 - fx0 + W * .024, 2.5);
    g.strokeStyle = "rgba(20,10,8,.35)"; g.lineWidth = 1.2;
    for (let y = ftop + H * .03; y < fbase; y += H * .026) { g.beginPath(); g.moveTo(fx0, y); g.lineTo(fx1, y); g.stroke(); }
    const ax0 = fx0 + W * .045, ax1 = fx1 - W * .045, atop = ftop + H * .075;
    g.fillStyle = "#160b0a";
    g.beginPath(); g.moveTo(ax0, fbase); g.lineTo(ax0, atop + H * .04); g.quadraticCurveTo((ax0 + ax1) / 2, atop - H * .02, ax1, atop + H * .04); g.lineTo(ax1, fbase); g.closePath(); g.fill();
    const fg2 = g.createRadialGradient((ax0 + ax1) / 2, fbase - H * .022, 4, (ax0 + ax1) / 2, fbase - H * .025, W * .15);
    fg2.addColorStop(0, "rgba(255,230,150,.95)"); fg2.addColorStop(.35, "rgba(255,140,50,.75)"); fg2.addColorStop(1, "rgba(255,90,30,0)");
    g.fillStyle = fg2; g.beginPath(); g.ellipse((ax0 + ax1) / 2, fbase - H * .02, W * .15 * flick, H * .055 * flick, 0, 0, TAU); g.fill();
    for (let i = 0; i < 3; i++) {
      const bx = (ax0 + ax1) / 2 + (i - 1) * W * .028;
      const bh = H * (.035 + .012 * Math.sin(now * 9 + i * 2)) * (i === 1 ? 1.45 : 1);
      g.fillStyle = i === 1 ? "rgba(255,214,110,.9)" : "rgba(255,150,60,.82)";
      g.beginPath(); g.moveTo(bx - W * .014, fbase - H * .006); g.quadraticCurveTo(bx - W * .014, fbase - bh * .6, bx, fbase - bh); g.quadraticCurveTo(bx + W * .014, fbase - bh * .6, bx + W * .014, fbase - H * .006); g.closePath(); g.fill();
    }
    g.fillStyle = "#3a2018"; rr(g, ax0 + W * .015, fbase - H * .012, W * .08, H * .01, 4); g.fill(); rr(g, ax1 - W * .1, fbase - H * .016, W * .08, H * .01, 4); g.fill();
    // 壁炉台上的袜子
    [[.10, "#d9433f"], [.155, "#2f9a6b"], [.21, "#e7b14b"]].forEach(([fx, col]) => {
      g.fillStyle = col; rr(g, W * fx, ftop - H * .002, W * .036, H * .03, 4); g.fill();
      g.beginPath(); g.ellipse(W * fx + W * .036, ftop + H * .024, W * .016, H * .009, 0, 0, TAU); g.fill();
      g.fillStyle = "#fff7ee"; rr(g, W * fx - 1, ftop - H * .004, W * .038, H * .009, 3); g.fill();
    });
    // 墙上的花环与彩灯
    sleuthWreath(g, W * .455, H * .305, S * .048);
    sleuthStringLights(g, W * .33, H * .245, W * .93, H * .245, H * .02, 10, now);
    // 窗户与红窗帘
    sleuthWindow(g, W * .60, H * .265, W * .25, H * .195, now);
    sleuthCurtain(g, W * .535, H * .225, W * .085, H * .50, -1);
    sleuthCurtain(g, W * .832, H * .225, W * .085, H * .50, 1);
    // 墙上的挂件影子（星 / 鹿 / 铃）
    [[W * .405, H * .43, "star"], [W * .50, H * .405, "deer"], [W * .455, H * .505, "bell"]].forEach(([sx, sy, kind]) => {
      g.save(); g.translate(sx, sy);
      g.fillStyle = "rgba(3, 18, 16, .52)";
      if (kind === "star") { starPath(g, 0, 0, S * .034, .45, 5, -.2); g.fill(); }
      else if (kind === "deer") {
        g.beginPath(); g.ellipse(0, S * .008, S * .022, S * .016, 0, 0, TAU); g.fill();
        g.fillRect(-S * .012, S * .02, S * .005, S * .022); g.fillRect(S * .008, S * .02, S * .005, S * .022);
        g.beginPath(); g.moveTo(-S * .008, -S * .006); g.lineTo(-S * .024, -S * .032); g.lineTo(-S * .008, -S * .016); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(S * .008, -S * .006); g.lineTo(S * .024, -S * .032); g.lineTo(S * .008, -S * .016); g.closePath(); g.fill();
      } else {
        g.beginPath(); g.moveTo(-S * .02, S * .014); g.quadraticCurveTo(-S * .022, -S * .018, 0, -S * .022); g.quadraticCurveTo(S * .022, -S * .018, S * .02, S * .014); g.lineTo(S * .028, S * .022); g.lineTo(-S * .028, S * .022); g.closePath(); g.fill();
      }
      g.strokeStyle = "rgba(255,220,160,.22)"; g.lineWidth = 1.4; g.stroke();
      g.restore();
    });
    // 挂件与挂绳
    [[A[1], "#ffd76a"], [A[2], "#ffcf9e"], [A[3], "#ffe08a"], [A[4], "#ff9aa2"]].forEach(([p, col]) => {
      g.strokeStyle = "rgba(255,224,150,.65)"; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(p.x, p.y - S * .02); g.lineTo(p.x, p.y - S * .052); g.stroke();
      g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.arc(p.x + 1.5, p.y + 2, S * .022, 0, TAU); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(p.x, p.y, S * .019, 0, TAU); g.fill();
      g.strokeStyle = "rgba(90,50,20,.6)"; g.lineWidth = 1.6; g.stroke();
    });
    g.save(); g.translate(A[1].x, A[1].y); starPath(g, 0, 0, S * .03, .46, 5, -.3); g.fillStyle = "#ffd76a"; g.fill(); g.strokeStyle = "#a8761f"; g.lineWidth = 2; g.stroke(); g.restore();
    g.save(); g.translate(A[2].x, A[2].y);
    g.fillStyle = "#c98a5a"; g.beginPath(); g.ellipse(0, S * .006, S * .026, S * .019, 0, 0, TAU); g.fill();
    g.strokeStyle = "#7a4a22"; g.lineWidth = 2.4; g.lineCap = "round";
    g.beginPath(); g.moveTo(-S * .01, -S * .006); g.lineTo(-S * .026, -S * .034); g.moveTo(-S * .018, -S * .02); g.lineTo(-S * .006, -S * .03); g.moveTo(S * .01, -S * .006); g.lineTo(S * .026, -S * .034); g.moveTo(S * .018, -S * .02); g.lineTo(S * .006, -S * .03); g.stroke();
    g.restore();
    g.save(); g.translate(A[3].x, A[3].y);
    g.fillStyle = "#f2c14e"; g.beginPath(); g.moveTo(-S * .024, S * .014); g.quadraticCurveTo(-S * .027, -S * .022, 0, -S * .026); g.quadraticCurveTo(S * .027, -S * .022, S * .024, S * .014); g.lineTo(S * .034, S * .02); g.lineTo(-S * .034, S * .02); g.closePath(); g.fill();
    g.strokeStyle = "#a8761f"; g.lineWidth = 2; g.stroke();
    g.fillStyle = "#8a5a14"; g.beginPath(); g.arc(0, S * .024, S * .009, 0, TAU); g.fill();
    g.restore();
    g.save(); g.translate(A[4].x, A[4].y);
    g.fillStyle = "#e5575a"; rr(g, -S * .022, -S * .014, S * .044, S * .036, 4); g.fill();
    g.fillStyle = "#ffe08a"; g.fillRect(-S * .004, -S * .014, S * .008, S * .036); g.fillRect(-S * .022, 0, S * .044, S * .007);
    g.beginPath(); g.arc(-S * .007, -S * .02, S * .009, 0, TAU); g.arc(S * .007, -S * .02, S * .009, 0, TAU); g.fill();
    g.restore();
    // 打翻的装饰盒
    g.save(); g.translate(W * .87, floorY + H * .105); g.rotate(.3);
    g.fillStyle = "#7a4a2a"; rr(g, -S * .05, -S * .03, S * .1, S * .06, 5); g.fill();
    g.fillStyle = "#935c36"; rr(g, -S * .056, -S * .045, S * .112, S * .022, 4); g.fill();
    g.restore();
    [[.51, .625, "#e5575a"], [.56, .715, "#e8b14b"], [.31, .705, "#4fb28a"], [.75, .63, "#e8b14b"]].forEach(([fx, fy, col]) => {
      g.fillStyle = col; g.beginPath(); g.arc(W * fx, H * fy, S * .012, 0, TAU); g.fill();
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(W * fx - S * .004, H * fy - S * .004, S * .004, 0, TAU); g.fill();
    });
    // 移位的桌椅（右侧）
    g.save(); g.translate(W * .73, floorY + H * .032); g.rotate(-.055);
    g.fillStyle = "#6b3f22"; rr(g, -W * .125, -H * .085, W * .25, H * .02, 4); g.fill();
    g.fillStyle = "#4a2a16"; g.fillRect(-W * .1, -H * .066, W * .018, H * .08); g.fillRect(W * .082, -H * .066, W * .018, H * .08); g.fill();
    g.restore();
    // 抽屉柜：四位密码锁
    const dx0 = W * .365, dy0 = floorY - H * .005;
    g.fillStyle = "#5a3520"; rr(g, dx0, dy0, W * .16, H * .105, 5); g.fill();
    g.fillStyle = "#75482a"; rr(g, dx0 + 5, dy0 + 6, W * .16 - 10, H * .038, 4); g.fill(); rr(g, dx0 + 5, dy0 + H * .052, W * .16 - 10, H * .04, 4); g.fill();
    g.fillStyle = "#ffd76a"; rr(g, dx0 + W * .06, dy0 + H * .02, W * .04, H * .016, 3); g.fill();
    g.fillStyle = "#2a1a12"; rr(g, dx0 + W * .064, dy0 + H * .023, W * .032, H * .01, 2); g.fill();
    g.fillStyle = "#ffe08a"; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(dx0 + W * .045 + i * W * .023, dy0 + H * .071, S * .006, 0, TAU); g.fill(); }
    // ① 加密留言（壁炉旁阴影里的一张纸）
    const note = A[0];
    g.save(); g.translate(note.x, note.y); g.rotate(-.14);
    const ng = g.createRadialGradient(0, 0, 2, 0, 0, S * .07);
    ng.addColorStop(0, "rgba(255,224,150,.34)"); ng.addColorStop(1, "rgba(255,224,150,0)");
    g.fillStyle = ng; g.beginPath(); g.arc(0, 0, S * .07, 0, TAU); g.fill();
    g.fillStyle = "#f4e7c8";
    g.beginPath(); g.moveTo(-S * .038, -S * .03); g.lineTo(S * .034, -S * .036); g.lineTo(S * .04, S * .028); g.lineTo(-S * .03, S * .036); g.closePath(); g.fill();
    g.strokeStyle = "rgba(120,84,46,.75)"; g.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-S * .028, -S * .018 + i * S * .013); g.lineTo(S * .026 - (i % 2) * S * .01, -S * .02 + i * S * .013); g.stroke(); }
    g.restore();
    // 小侦探
    drawSleuthDetective(g, now, W * .095, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 4 站：迷雾秘境（金色迷雾笼罩的星光秘境；含表层假象 / 反转 / 拦截 / 纸条） ——
  function drawSleuthMist(g, W, H, now) {
    const S = Math.min(W, H);
    const hz = H * .50;
    const A = sleuthAnchors("mist");
    const art = sleuth.art;
    const sky = g.createLinearGradient(0, 0, 0, hz + 10);
    sky.addColorStop(0, "#120b2e"); sky.addColorStop(.5, "#2a1c58"); sky.addColorStop(.86, "#5a3c78"); sky.addColorStop(1, "#b38456");
    g.fillStyle = sky; g.fillRect(0, 0, W, hz + 12);
    for (let i = 0; i < 46; i++) {
      const sx = hash(i * 7 + 3) * W, sy = hash(i * 13 + 5) * hz * .8;
      const tw = .35 + .65 * Math.abs(Math.sin(now * (1 + hash(i) * 1.4) + i));
      g.fillStyle = "rgba(255,238,200," + (tw * .8).toFixed(3) + ")";
      g.beginPath(); g.arc(sx, sy, .8 + hash(i * 3) * 1.4, 0, TAU); g.fill();
    }
    // 远处的星门
    const gateX = W * .50, gateY = hz - H * .01;
    g.save();
    g.strokeStyle = "rgba(255,214,140,.55)"; g.lineWidth = Math.max(3, S * .014);
    g.beginPath(); g.moveTo(gateX - W * .09, gateY); g.lineTo(gateX - W * .09, gateY - H * .13); g.quadraticCurveTo(gateX, gateY - H * .24, gateX + W * .09, gateY - H * .13); g.lineTo(gateX + W * .09, gateY); g.stroke();
    const gg = g.createRadialGradient(gateX, gateY - H * .1, 4, gateX, gateY - H * .1, W * .3);
    gg.addColorStop(0, "rgba(255,220,150,.34)"); gg.addColorStop(1, "rgba(255,220,150,0)");
    g.fillStyle = gg; g.beginPath(); g.arc(gateX, gateY - H * .1, W * .3, 0, TAU); g.fill();
    // 幻影逃跑的右侧星门（出口）
    const exitX = W * .9, exitY = hz + H * .02;
    g.strokeStyle = artifactGlow(art, "exit") ? "rgba(255,224,150,.95)" : "rgba(200,180,255,.5)";
    g.lineWidth = Math.max(3, S * .013);
    g.beginPath(); g.moveTo(exitX - W * .055, exitY); g.lineTo(exitX - W * .055, exitY - H * .085); g.quadraticCurveTo(exitX, exitY - H * .15, exitX + W * .055, exitY - H * .085); g.lineTo(exitX + W * .055, exitY); g.stroke();
    g.restore();
    // 雪地（带金调）
    const gr = g.createLinearGradient(0, hz, 0, H);
    gr.addColorStop(0, "#b6a6c8"); gr.addColorStop(.35, "#e2d4e4"); gr.addColorStop(1, "#f1e6ea");
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(0, hz + 4); g.quadraticCurveTo(W * .3, hz - H * .014, W * .6, hz + H * .004); g.quadraticCurveTo(W * .82, hz + H * .014, W, hz - H * .006); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    // 两侧星柱
    [[W * .07, hz + H * .03], [W * .93, hz + H * .03]].forEach(([px, py], i) => {
      const pg = g.createLinearGradient(px, py - H * .2, px, py);
      pg.addColorStop(0, "rgba(255,224,150,0)"); pg.addColorStop(1, i ? "rgba(255,224,150,.35)" : "rgba(196,150,255,.38)");
      g.fillStyle = pg; rr(g, px - W * .022, py - H * .2, W * .044, H * .2, W * .02); g.fill();
    });
    // 左侧金雾缺口
    const holeGlow = g.createRadialGradient(W * .10, H * .60, 4, W * .10, H * .60, W * .2);
    holeGlow.addColorStop(0, "rgba(255,214,140,.36)"); holeGlow.addColorStop(1, "rgba(255,214,140,0)");
    g.fillStyle = holeGlow; g.beginPath(); g.arc(W * .10, H * .60, W * .2, 0, TAU); g.fill();
    // ④ 枯枝与红斗篷布条
    const br = A[3];
    g.strokeStyle = "#3a2a3e"; g.lineWidth = Math.max(3, S * .014); g.lineCap = "round";
    g.beginPath(); g.moveTo(W * .08, H * .665); g.quadraticCurveTo(br.x - W * .02, br.y + H * .04, br.x - W * .01, br.y - H * .03); g.stroke();
    g.lineWidth = Math.max(2, S * .009);
    g.beginPath(); g.moveTo(br.x - W * .045, br.y + H * .022); g.lineTo(br.x - W * .015, br.y + H * .002); g.moveTo(br.x, br.y + H * .012); g.lineTo(br.x + W * .035, br.y - H * .018); g.stroke();
    g.fillStyle = "#d9433f";
    g.beginPath(); g.moveTo(br.x, br.y + H * .004); g.quadraticCurveTo(br.x + W * .03, br.y - H * .008, br.x + W * .028, br.y + H * .034); g.lineTo(br.x + W * .012, br.y + H * .026); g.lineTo(br.x + W * .006, br.y + H * .048); g.closePath(); g.fill();
    g.fillStyle = "#ffd98a"; g.fillRect(br.x + W * .004, br.y + H * .016, W * .018, 2);
    // ① 散落异常的礼物
    const gx = A[0].x, gy = A[0].y;
    [[-0.05, 0.014, 0, .085, -.25], [0.045, 0.022, 2, .075, .3], [0.0, -0.022, 1, .06, .1]].forEach(([ox, oy, col, sz, rot]) => {
      drawGiftImage(g, col, gx + W * ox, gy + H * oy, S * sz, rot);
    });
    // ② 造假路线的辙印：绕成死圈又折返
    g.strokeStyle = "rgba(110,86,140,.55)"; g.lineWidth = Math.max(4, S * .013); g.lineCap = "round";
    g.beginPath(); g.ellipse(A[1].x, A[1].y - H * .012, W * .085, H * .022, -.08, .3, TAU * 1.55); g.stroke();
    g.beginPath(); g.moveTo(A[1].x - W * .085, A[1].y - H * .006); g.quadraticCurveTo(W * .42, H * .67, W * .36, H * .712); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = Math.max(1.6, S * .005);
    g.beginPath(); g.ellipse(A[1].x, A[1].y - H * .012, W * .085, H * .022, -.08, .3, TAU * 1.55); g.stroke();
    // ③ 纸团
    const pp = A[2];
    g.fillStyle = "rgba(110,86,140,.28)"; g.beginPath(); g.ellipse(pp.x, pp.y + S * .026, S * .04, S * .012, 0, 0, TAU); g.fill();
    g.fillStyle = "#f1e6d2";
    g.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = i / 10 * TAU, r = S * (.026 + (i % 2 ? .008 : -.004));
      const x = pp.x + Math.cos(a) * r, y = pp.y + Math.sin(a) * r * .88;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
    g.strokeStyle = "rgba(120,96,80,.55)"; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(pp.x - S * .012, pp.y - S * .008); g.lineTo(pp.x + S * .004, pp.y + S * .006); g.lineTo(pp.x - S * .006, pp.y + S * .016); g.stroke();
    // 中央的身影
    const cx = W * .50, cy = H * .675;
    if (art === "surface" || art === "twist" || art === "caught") {
      const sc = clamp(Math.min(H * .13, W * .3), 92, 150) / 100;
      const santaY = cy - 46 * sc;
      const fade = art === "caught" ? .72 : 1;
      g.save();
      g.globalAlpha = fade;
      g.translate(cx, santaY + Math.sin(now * 1.6) * 1.5);
      if (art === "twist" || art === "caught") {
        const aura = g.createRadialGradient(0, 0, 4, 0, 0, 80 * sc);
        aura.addColorStop(0, "rgba(150,90,255,.55)"); aura.addColorStop(.6, "rgba(110,60,220,.26)"); aura.addColorStop(1, "rgba(110,60,220,0)");
        g.fillStyle = aura; g.beginPath(); g.arc(0, 0, 80 * sc, 0, TAU); g.fill();
      }
      g.scale(sc, sc);
      if (art === "surface") {
        g.rotate(-.08);
        paintSantaFront(g, { mood: "tired", armL: .1, armR: .1, hatSway: Math.sin(now * 1.3) * .04 });
      } else {
        paintSantaFront(g, { mood: "run", phase: now * 10, hatSway: Math.sin(now * 10) * .12 });
      }
      g.restore();
      if (art === "caught") {
        g.save();
        g.strokeStyle = "rgba(255,224,150,.92)"; g.lineWidth = Math.max(3, S * .012);
        g.setLineDash([S * .03, S * .018]);
        g.lineDashOffset = -now * 40;
        g.beginPath(); g.ellipse(cx, santaY + 6, 58 * sc + 6, 68 * sc, 0, 0, TAU); g.stroke();
        g.setLineDash([]);
        g.fillStyle = "rgba(255,224,150,.12)"; g.beginPath(); g.ellipse(cx, santaY + 6, 58 * sc + 6, 68 * sc, 0, 0, TAU); g.fill();
        // 消散的星光
        for (let i = 0; i < 12; i++) {
          const k = (now * .35 + i / 12) % 1;
          g.fillStyle = "rgba(255,236,180," + ((1 - k) * .8).toFixed(3) + ")";
          g.beginPath(); g.arc(cx + Math.sin(i * 2.1) * 44 * sc, santaY + 10 - k * 90 * sc, 2 + (i % 3), 0, TAU); g.fill();
        }
        g.restore();
      }
    } else if (art === "note") {
      const nb = g.createRadialGradient(cx, cy, 4, cx, cy, W * .2);
      nb.addColorStop(0, "rgba(255,230,160,.5)"); nb.addColorStop(1, "rgba(255,230,160,0)");
      g.fillStyle = nb; g.beginPath(); g.arc(cx, cy, W * .2, 0, TAU); g.fill();
      g.save(); g.translate(cx, cy - 8 + Math.sin(now * 2) * 3); g.rotate(-.1);
      g.fillStyle = "#f6ecd4"; rr(g, -S * .05, -S * .036, S * .1, S * .072, 3); g.fill();
      g.strokeStyle = "rgba(120,86,50,.7)"; g.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-S * .036, -S * .016 + i * S * .016); g.lineTo(S * .032 - (i % 2) * S * .012, -S * .018 + i * S * .016); g.stroke(); }
      g.restore();
      g.save(); g.translate(cx + W * .1, cy + H * .012); g.rotate(.16);
      g.fillStyle = "rgba(150,220,255,.78)"; rr(g, -S * .05, -S * .034, S * .1, S * .068, 5); g.fill();
      g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 2; rr(g, -S * .05, -S * .034, S * .1, S * .068, 5); g.stroke();
      g.restore();
    }
    // 金色迷雾（未破解前更浓）
    let mistAlpha = 1;
    if (art === "surface") mistAlpha = .28;
    else if (art === "twist" || art === "caught" || art === "note") mistAlpha = .42;
    for (let i = 0; i < 7; i++) {
      const mx = ((i * .19 + now * (.016 + i * .005)) % 1.4 - .2) * W;
      const my = H * (.44 + (i % 4) * .075) + Math.sin(now * .5 + i) * 14;
      const mr = W * (.3 + (i % 3) * .08);
      const mg = g.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, "rgba(255, 214, 140," + (.3 * mistAlpha).toFixed(3) + ")");
      mg.addColorStop(.55, "rgba(230, 170, 100," + (.14 * mistAlpha).toFixed(3) + ")");
      mg.addColorStop(1, "rgba(230, 170, 100,0)");
      g.fillStyle = mg; g.beginPath(); g.ellipse(mx, my, mr, mr * .34, 0, 0, TAU); g.fill();
    }
    for (let i = 0; i < 16; i++) {
      const px = hash(i * 17 + 2) * W + Math.sin(now * .7 + i) * 18;
      const py = (hash(i * 5 + 9) * H * .7 + now * (8 + i % 4 * 4)) % (H * .72) + H * .08;
      g.fillStyle = "rgba(255,226,150," + (.35 + .35 * Math.sin(now * 2 + i)).toFixed(3) + ")";
      g.beginPath(); g.arc(px, py, 1.5 + (i % 3) * .7, 0, TAU); g.fill();
    }
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }
  function artifactGlow(art, which) {
    if (which === "exit") return art === "twist" || art === "caught";
    return false;
  }

  // —— 第 5 站：冰封旧工坊（冰封山谷里的大工坊与冰晶锁大门） ——
  function drawSleuthWorkshop(g, W, H, now) {
    const S = Math.min(W, H);
    const hz = H * .46;
    const A = sleuthAnchors("workshop");
    const art = sleuth.art;
    const doorOpen = art === "melt";
    sleuthNightBase(g, W, H, hz, now, {
      top: "#04101f", mid: "#0c2440", low: "#1e4568", horizon: "#5d7fa6",
      moonX: .78, moonY: .16, moonR: .046, aurora: .5, farCol: "#0e2946", seed: 57,
      groundFar: "#9bb9dc", groundNear: "#c8dcf2", groundDeep: "#e6f0fb"
    });
    const peak = (px, base, w, h, col) => {
      g.fillStyle = col;
      g.beginPath(); g.moveTo(px - w, base); g.lineTo(px, base - h); g.lineTo(px + w, base); g.closePath(); g.fill();
      g.fillStyle = "rgba(255,255,255,.7)";
      g.beginPath(); g.moveTo(px - w * .2, base - h * .8); g.lineTo(px, base - h); g.lineTo(px + w * .22, base - h * .78); g.lineTo(px + w * .06, base - h * .86); g.lineTo(px - w * .05, base - h * .76); g.closePath(); g.fill();
    };
    peak(W * .08, hz + 10, W * .22, H * .2, "#16304e");
    peak(W * .93, hz + 10, W * .24, H * .23, "#14304c");
    peak(W * .2, hz + 14, W * .16, H * .13, "#1d3c5c");
    peak(W * .82, hz + 14, W * .17, H * .15, "#1b3a5a");
    // 工坊主体
    const bx0 = W * .2, bx1 = W * .8, byTop = H * .30, byBase = H * .635;
    const wall = g.createLinearGradient(bx0, byTop, bx0, byBase);
    wall.addColorStop(0, "#4a3a4e"); wall.addColorStop(.5, "#33283e"); wall.addColorStop(1, "#221a2c");
    g.fillStyle = wall; g.fillRect(bx0, byTop, bx1 - bx0, byBase - byTop);
    g.strokeStyle = "rgba(10,8,20,.3)"; g.lineWidth = 1.4;
    for (let x = bx0 + 12; x < bx1; x += Math.max(14, W * .04)) { g.beginPath(); g.moveTo(x, byTop); g.lineTo(x, byBase); g.stroke(); }
    // 屋顶与积雪
    g.fillStyle = "#2a2036";
    g.beginPath(); g.moveTo(bx0 - W * .06, byTop + 4); g.lineTo(W * .5, H * .215); g.lineTo(bx1 + W * .06, byTop + 4); g.closePath(); g.fill();
    g.fillStyle = "#eef6ff";
    g.beginPath(); g.moveTo(bx0 - W * .07, byTop + 4); g.lineTo(W * .5, H * .205); g.lineTo(bx1 + W * .07, byTop + 4); g.lineTo(bx1 + W * .035, byTop + H * .022); g.quadraticCurveTo(W * .5, H * .232, bx0 - W * .035, byTop + H * .022); g.closePath(); g.fill();
    g.fillStyle = "rgba(150,185,225,.4)";
    g.beginPath(); g.moveTo(bx0 + W * .02, byTop + H * .018); g.quadraticCurveTo(W * .5, H * .225, bx1 - W * .02, byTop + H * .018); g.lineTo(bx1 - W * .06, byTop + H * .008); g.quadraticCurveTo(W * .5, H * .214, bx0 + W * .06, byTop + H * .008); g.closePath(); g.fill();
    // 烟囱
    g.fillStyle = "#2c2238"; g.fillRect(W * .67, H * .215, W * .06, H * .05);
    g.fillStyle = "#eef6ff"; rr(g, W * .665, H * .208, W * .07, H * .016, 6); g.fill();
    // 黑洞洞的冰花窗
    [[W * .262, H * .38], [W * .678, H * .38]].forEach(([wx, wy]) => {
      g.fillStyle = "#0c1424"; rr(g, wx, wy, W * .06, H * .07, 4); g.fill();
      g.strokeStyle = "rgba(190,225,255,.75)"; g.lineWidth = 2; rr(g, wx, wy, W * .06, H * .07, 4); g.stroke();
      g.beginPath(); g.moveTo(wx + W * .03, wy); g.lineTo(wx + W * .03, wy + H * .07); g.moveTo(wx, wy + H * .035); g.lineTo(wx + W * .06, wy + H * .035); g.stroke();
    });
    // 屋檐冰柱
    for (let i = 0; i < 13; i++) {
      const ix = bx0 - W * .02 + i * (bx1 - bx0 + W * .04) / 12;
      const ih = H * (.018 + hash(i * 5 + 1) * .03);
      g.fillStyle = "rgba(205,235,255,.85)";
      g.beginPath(); g.moveTo(ix - W * .009, byTop + H * .015); g.lineTo(ix, byTop + H * .015 + ih); g.lineTo(ix + W * .009, byTop + H * .015); g.closePath(); g.fill();
    }
    // 大门
    const dx = W * .5, dw = W * .17, dTop = H * .425, dBase = byBase;
    g.fillStyle = "#1d2a40";
    g.beginPath(); g.moveTo(dx - dw / 2 - W * .014, dBase); g.lineTo(dx - dw / 2 - W * .014, dTop + H * .03); g.quadraticCurveTo(dx, dTop - H * .05, dx + dw / 2 + W * .014, dTop + H * .03); g.lineTo(dx + dw / 2 + W * .014, dBase); g.closePath(); g.fill();
    if (doorOpen) {
      const og = g.createLinearGradient(0, dTop, 0, dBase);
      og.addColorStop(0, "#ffe6a8"); og.addColorStop(.5, "#ffc76a"); og.addColorStop(1, "#b06a2a");
      g.fillStyle = og;
      g.beginPath(); g.moveTo(dx - dw / 2, dBase); g.lineTo(dx - dw / 2, dTop + H * .03); g.quadraticCurveTo(dx, dTop - H * .045, dx + dw / 2, dTop + H * .03); g.lineTo(dx + dw / 2, dBase); g.closePath(); g.fill();
      const glow = g.createRadialGradient(dx, dBase - H * .05, 6, dx, dBase - H * .05, W * .34);
      glow.addColorStop(0, "rgba(255,214,130,.46)"); glow.addColorStop(1, "rgba(255,214,130,0)");
      g.fillStyle = glow; g.beginPath(); g.arc(dx, dBase - H * .05, W * .34, 0, TAU); g.fill();
      drawGiftImage(g, 0, dx - dw * .22, dBase - H * .03, S * .085, -.1, .85);
      drawGiftImage(g, 1, dx + dw * .2, dBase - H * .034, S * .08, .12, .85);
      g.save(); g.globalAlpha = .5; g.fillStyle = "rgba(200,235,255,.6)";
      [[dx - dw * .45, dBase, 14], [dx - dw * .3, dBase, 18], [dx + dw * .34, dBase, 16], [dx + dw * .46, dBase, 12]].forEach(([gx, gy, gh]) => {
        rr(g, gx - gh * .35, gy - gh * 1.5, gh * .7, gh * 1.5, gh * .3); g.fill();
      });
      g.restore();
    } else {
      const dg = g.createLinearGradient(0, dTop, 0, dBase);
      dg.addColorStop(0, "#3b5a78"); dg.addColorStop(.5, "#26405c"); dg.addColorStop(1, "#182c44");
      g.fillStyle = dg;
      g.beginPath(); g.moveTo(dx - dw / 2, dBase); g.lineTo(dx - dw / 2, dTop + H * .03); g.quadraticCurveTo(dx, dTop - H * .045, dx + dw / 2, dTop + H * .03); g.lineTo(dx + dw / 2, dBase); g.closePath(); g.fill();
      g.strokeStyle = "rgba(190,228,255,.55)"; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(dx, dTop + H * .005); g.lineTo(dx, dBase); g.stroke();
      g.strokeStyle = "rgba(220,240,255,.5)"; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(dx - dw / 2 + dw * (.18 + i * .3), dTop + H * .05); g.lineTo(dx - dw / 2 + dw * (.12 + i * .3), dTop + H * .12); g.stroke(); }
    }
    // 四枚徽记
    const sigils = [
      { id: "star", x: dx - dw * .32, y: dTop + H * .05 },
      { id: "deer", x: dx + dw * .32, y: dTop + H * .05, ch: "鹿" },
      { id: "bell", x: dx - dw * .32, y: dTop + H * .10, ch: "铃" },
      { id: "gift", x: dx + dw * .32, y: dTop + H * .10, ch: "礼" }
    ];
    sigils.forEach(sg => {
      const lit = sleuth.seq.includes(sg.id) || doorOpen;
      const r = Math.max(11, S * .025);
      g.save();
      g.translate(sg.x, sg.y);
      if (lit) {
        const lg = g.createRadialGradient(0, 0, 2, 0, 0, r * 2.4);
        lg.addColorStop(0, "rgba(255,224,150,.62)"); lg.addColorStop(1, "rgba(255,224,150,0)");
        g.fillStyle = lg; g.beginPath(); g.arc(0, 0, r * 2.4, 0, TAU); g.fill();
      }
      g.fillStyle = lit ? "rgba(255,224,150,.94)" : "rgba(20,40,66,.9)";
      g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill();
      g.strokeStyle = lit ? "#fff6dc" : "rgba(190,228,255,.7)"; g.lineWidth = 2; g.stroke();
      if (sg.id === "star") { starPath(g, 0, 0, r * .6, .45, 5, -.3); g.fillStyle = lit ? "#6a3408" : "#ffe08a"; g.fill(); }
      else {
        g.fillStyle = lit ? "#5a2c08" : "#bfe0ff";
        g.font = "700 " + Math.round(r * 1.05) + "px \"Microsoft YaHei\", \"PingFang SC\", sans-serif";
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(sg.ch, 0, 1);
      }
      g.restore();
    });
    // 冰晶锁
    if (!doorOpen) {
      const lx = dx, ly = dTop + H * .082;
      const lockGlow = g.createRadialGradient(lx, ly, 2, lx, ly, S * .08);
      lockGlow.addColorStop(0, "rgba(170,225,255,.5)"); lockGlow.addColorStop(1, "rgba(170,225,255,0)");
      g.fillStyle = lockGlow; g.beginPath(); g.arc(lx, ly, S * .08, 0, TAU); g.fill();
      g.save(); g.translate(lx, ly); g.rotate(Math.PI / 4);
      g.fillStyle = "rgba(186,230,255,.9)"; rr(g, -S * .03, -S * .03, S * .06, S * .06, 5); g.fill();
      g.strokeStyle = "#ffffff"; g.lineWidth = 2.2; rr(g, -S * .03, -S * .03, S * .06, S * .06, 5); g.stroke();
      g.restore();
      g.fillStyle = "#1d4a78"; g.beginPath(); g.arc(lx, ly, S * .011, 0, TAU); g.fill();
      g.fillRect(lx - S * .004, ly, S * .008, S * .018);
    }
    // 门前雪堆
    g.fillStyle = "rgba(246,251,255,.92)";
    g.beginPath(); g.ellipse(W * .3, H * .64, W * .22, H * .024, 0, 0, TAU); g.fill();
    g.beginPath(); g.ellipse(W * .74, H * .645, W * .22, H * .022, 0, 0, TAU); g.fill();
    g.fillStyle = "rgba(130,165,220,.2)";
    g.beginPath(); g.ellipse(W * .32, H * .652, W * .16, H * .012, 0, 0, TAU); g.fill();
    // ① 断裂的雪橇栏杆
    const rail = A[0];
    g.save(); g.translate(rail.x, rail.y); g.rotate(-.42);
    g.fillStyle = "rgba(110,140,190,.3)"; g.beginPath(); g.ellipse(0, S * .03, S * .07, S * .018, 0, 0, TAU); g.fill();
    g.fillStyle = "#9a5a2c"; rr(g, -S * .06, -S * .016, S * .085, S * .026, 6); g.fill();
    g.fillStyle = "#c07a3e"; rr(g, -S * .06, -S * .016, S * .085, S * .01, 5); g.fill();
    g.fillStyle = "#ffd76a"; g.beginPath(); g.arc(-S * .052, -S * .004, S * .012, 0, TAU); g.fill();
    g.fillStyle = "#6e3d1c"; g.beginPath(); g.moveTo(S * .025, -S * .016); g.lineTo(S * .045, -S * .008); g.lineTo(S * .03, 0); g.lineTo(S * .046, S * .008); g.lineTo(S * .025, S * .01); g.closePath(); g.fill();
    g.fillStyle = "#9a5a2c"; g.beginPath(); g.moveTo(S * .058, S * .002); g.lineTo(S * .09, S * .018); g.lineTo(S * .08, S * .03); g.lineTo(S * .048, S * .016); g.closePath(); g.fill();
    g.restore();
    // ② 半枚铃铛
    const half = A[1];
    g.fillStyle = "rgba(170,225,255,.55)"; g.beginPath(); g.ellipse(half.x, half.y + S * .024, S * .05, S * .016, 0, 0, TAU); g.fill();
    g.save(); g.translate(half.x, half.y); g.rotate(.2);
    g.fillStyle = "#e8b74a";
    g.beginPath(); g.moveTo(-S * .03, S * .018); g.quadraticCurveTo(-S * .032, -S * .026, 0, -S * .03); g.lineTo(0, S * .024); g.closePath(); g.fill();
    g.strokeStyle = "#a8761f"; g.lineWidth = 2; g.stroke();
    g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(S * .004, -S * .034); g.lineTo(S * .004, S * .026); g.stroke();
    g.fillStyle = "#8a5a14"; g.beginPath(); g.arc(-S * .012, S * .022, S * .008, 0, TAU); g.fill();
    g.restore();
    // ③ 刻着雪花的木牌
    const sign = A[2];
    g.strokeStyle = "#5a3a1e"; g.lineWidth = Math.max(4, S * .016); g.lineCap = "round";
    g.beginPath(); g.moveTo(sign.x - W * .01, sign.y + S * .09); g.lineTo(sign.x - W * .01, sign.y - S * .005); g.stroke();
    g.save(); g.translate(sign.x, sign.y); g.rotate(-.1);
    g.fillStyle = "#8a5a30"; rr(g, -S * .054, -S * .038, S * .108, S * .074, 5); g.fill();
    g.strokeStyle = "#5a3418"; g.lineWidth = 2; rr(g, -S * .054, -S * .038, S * .108, S * .074, 5); g.stroke();
    g.strokeStyle = "#fff3d8"; g.lineWidth = 1.8;
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3;
      g.beginPath(); g.moveTo(-S * .02 - Math.cos(a) * S * .018, -S * .002 - Math.sin(a) * S * .018); g.lineTo(-S * .02 + Math.cos(a) * S * .018, -S * .002 + Math.sin(a) * S * .018); g.stroke();
    }
    g.fillStyle = "#ffe9b8"; g.fillRect(S * .004, -S * .014, S * .038, 3); g.fillRect(S * .004, -S * .002, S * .03, 3); g.fillRect(S * .004, S * .01, S * .034, 3);
    g.restore();
    // 小侦探
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 6 站：记忆迷宫（旧工坊内部，由圣诞老人的记忆构成） ——
  function drawSleuthMaze(g, W, H, now) {
    const S = Math.min(W, H);
    const A = sleuthAnchors("maze");
    const lit = sleuth.art === "star";
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#0c0a24"); bg.addColorStop(.55, "#1a1640"); bg.addColorStop(1, "#0a0a20");
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const vanishX = W * .5, vanishY = H * .44;
    g.fillStyle = "#1b1f44";
    g.beginPath(); g.moveTo(W * .2, H); g.lineTo(W * .8, H); g.lineTo(vanishX + W * .1, vanishY + H * .06); g.lineTo(vanishX - W * .1, vanishY + H * .06); g.closePath(); g.fill();
    for (let i = 1; i <= 5; i++) {
      const t = i / 6;
      const y = lerp(vanishY + H * .06, H, t * t * .9 + t * .1);
      const halfW = lerp(W * .1, W * .3, t * t * .8 + t * .2);
      g.strokeStyle = "rgba(140,170,255," + (.14 + t * .1).toFixed(3) + ")"; g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(vanishX - halfW, y); g.lineTo(vanishX + halfW, y); g.stroke();
    }
    g.fillStyle = "rgba(10,8,30,.55)";
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W * .2, 0); g.lineTo(vanishX - W * .1, vanishY + H * .06); g.lineTo(vanishX - W * .16, vanishY + H * .1); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(W, 0); g.lineTo(W * .8, 0); g.lineTo(vanishX + W * .1, vanishY + H * .06); g.lineTo(vanishX + W * .16, vanishY + H * .1); g.closePath(); g.fill();
    // 墙面悬浮的记忆画框（四块）
    const frames = [
      { x: A[0].x, y: A[0].y, w: W * .145, h: H * .105, tint: "#ffcf7a", kind: "pack" },
      { x: A[1].x, y: A[1].y, w: W * .145, h: H * .105, tint: "#9fd0ff", kind: "fly" },
      { x: A[2].x, y: A[2].y, w: W * .145, h: H * .105, tint: "#ffb48a", kind: "roof" },
      { x: A[3].x, y: A[3].y, w: W * .145, h: H * .105, tint: "#c9b6ff", kind: "torn" }
    ];
    frames.forEach((f, i) => {
      const found = sleuth.found[i];
      const float = Math.sin(now * 1.1 + i * 1.4) * 3;
      g.save();
      g.translate(f.x, f.y + float);
      const gl = g.createRadialGradient(0, 0, 4, 0, 0, f.w * .95);
      gl.addColorStop(0, found ? "rgba(255,224,150,.3)" : "rgba(150,160,255,.16)");
      gl.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = gl; g.beginPath(); g.arc(0, 0, f.w * .95, 0, TAU); g.fill();
      g.fillStyle = "#3b2f5a"; rr(g, -f.w / 2 - 5, -f.h / 2 - 5, f.w + 10, f.h + 10, 6); g.fill();
      g.strokeStyle = found ? "#ffe08a" : "rgba(190,180,255,.55)"; g.lineWidth = 2.2; rr(g, -f.w / 2 - 5, -f.h / 2 - 5, f.w + 10, f.h + 10, 6); g.stroke();
      g.save();
      rr(g, -f.w / 2, -f.h / 2, f.w, f.h, 3); g.clip();
      g.fillStyle = "#0f1438"; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
      g.fillStyle = f.tint; g.globalAlpha = .16; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h); g.globalAlpha = 1;
      if (f.kind === "pack") {
        g.fillStyle = "#6b452a"; rr(g, -f.w * .32, f.h * .1, f.w * .64, f.h * .14, 3); g.fill();
        drawGiftImage(g, 0, -f.w * .14, f.h * .02, f.h * .36, -.1);
        drawGiftImage(g, 1, f.w * .08, f.h * .04, f.h * .32, .12);
        g.fillStyle = "#d9a05b"; g.beginPath(); g.ellipse(f.w * .26, -f.h * .08, f.w * .12, f.h * .16, .2, 0, TAU); g.fill();
      } else if (f.kind === "fly") {
        g.fillStyle = "#e8f0ff"; g.beginPath(); g.arc(f.w * .22, -f.h * .2, f.h * .13, 0, TAU); g.fill();
        g.fillStyle = "#0a0e28";
        g.beginPath(); g.ellipse(-f.w * .06, f.h * .05, f.w * .1, f.h * .06, -.2, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(-f.w * .12, f.h * .02); g.lineTo(-f.w * .2, -f.h * .14); g.lineTo(-f.w * .07, -f.h * .02); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(-f.w * .02, 0); g.lineTo(f.w * .04, -f.h * .16); g.lineTo(f.w * 0, -f.h * .02); g.closePath(); g.fill();
        g.fillStyle = "#b0303a"; rr(g, -f.w * .24, f.h * .12, f.w * .3, f.h * .14, 3); g.fill();
      } else if (f.kind === "roof") {
        g.fillStyle = "#1a2248"; g.fillRect(-f.w / 2, f.h * .04, f.w, f.h * .2); g.fillRect(f.w * .06, -f.h * .34, f.w * .1, f.h * .4);
        g.fillStyle = "#e8b14b"; rr(g, f.w * .08, -f.h * .06, f.w * .06, f.h * .14, 3); g.fill();
        g.fillStyle = "#d9433f"; rr(g, f.w * .05, f.h * .06, f.w * .1, f.h * .2, 3); g.fill();
        g.fillStyle = "#fff"; g.fillRect(f.w * .05, f.h * .05, f.w * .1, f.h * .045);
      } else {
        g.fillStyle = "rgba(235,238,255,.12)"; g.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
        g.strokeStyle = "rgba(230,235,255,.6)"; g.lineWidth = 2; g.setLineDash([5, 4]);
        g.beginPath(); g.moveTo(-f.w * .1, -f.h / 2); g.lineTo(-f.w * .16, -f.h * .1); g.lineTo(-f.w * .04, 0); g.lineTo(-f.w * .12, f.h * .16); g.lineTo(-f.w * .05, f.h / 2); g.stroke();
        g.setLineDash([]);
        g.fillStyle = "rgba(230,235,255,.55)"; g.font = "700 " + Math.round(f.h * .24) + "px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("?", f.w * .1, 0);
      }
      g.restore();
      g.restore();
    });
    // 中央星灯
    const lampX = W * .5, lampY = H * .665;
    if (lit) {
      const lgl = g.createRadialGradient(lampX, lampY - H * .092, 4, lampX, lampY - H * .092, W * .44);
      lgl.addColorStop(0, "rgba(255,236,170,.85)"); lgl.addColorStop(.3, "rgba(255,214,120,.35)"); lgl.addColorStop(1, "rgba(255,214,120,0)");
      g.fillStyle = lgl; g.beginPath(); g.arc(lampX, lampY - H * .092, W * .44, 0, TAU); g.fill();
      const pg = g.createLinearGradient(0, lampY, 0, H);
      pg.addColorStop(0, "rgba(255,230,160,.55)"); pg.addColorStop(1, "rgba(255,230,160,0)");
      g.fillStyle = pg;
      g.beginPath(); g.moveTo(lampX - W * .05, lampY); g.lineTo(lampX + W * .05, lampY); g.lineTo(lampX + W * .28, H); g.lineTo(lampX - W * .28, H); g.closePath(); g.fill();
    }
    g.fillStyle = "#2a2450"; rr(g, lampX - W * .055, lampY - H * .012, W * .11, H * .07, 8); g.fill();
    g.fillStyle = "#3c3468"; rr(g, lampX - W * .07, lampY - H * .028, W * .14, H * .022, 6); g.fill();
    g.strokeStyle = "#c9a24a"; g.lineWidth = 2; g.beginPath(); g.moveTo(lampX, lampY - H * .028); g.lineTo(lampX, lampY - H * .075); g.stroke();
    g.save(); g.translate(lampX, lampY - H * .09); g.rotate(now * (lit ? .6 : .1));
    starPath(g, 0, 0, Math.max(12, S * .032), .46, 5, -.3);
    g.fillStyle = lit ? "#fff3c4" : "#6a6aa0"; g.fill();
    g.strokeStyle = lit ? "#ffd76a" : "rgba(200,200,255,.5)"; g.lineWidth = 2; g.stroke();
    g.restore();
    for (let i = 0; i < 14; i++) {
      const px = hash(i * 11 + 4) * W + Math.sin(now * .6 + i) * 16;
      const py = (hash(i * 7 + 2) * H * .62 + now * (7 + i % 3 * 3)) % (H * .64) + H * .1;
      g.fillStyle = "rgba(190,170,255," + (.28 + .3 * Math.sin(now * 2.1 + i)).toFixed(3) + ")";
      g.beginPath(); g.arc(px, py, 1.6 + (i % 3) * .6, 0, TAU); g.fill();
    }
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  // —— 第 7 站：极光冰湖（冰晶牢笼里的真圣诞老人） + 最终结局场景 ——
  function drawSleuthTown(g, W, H, now) {
    const S = Math.min(W, H);
    const hz = H * .50;
    sleuthNightBase(g, W, H, hz, now, {
      moonX: .78, moonY: .16, moonR: .046, aurora: .55, farCol: "#102a4e", town: true, seed: 39,
      groundFar: "#a3c1e2", groundNear: "#ccdff5", groundDeep: "#e4eefb"
    });
    const hsU = Math.min(H * .17, W * .38);
    g.save(); g.translate(W * .07, H * .635); g.scale(hsU, hsU); scHouse(g, { h3: .12 }, "town", { lamp: 1 }); g.restore();
    g.save(); g.translate(W * .36, H * .625); g.scale(hsU * 1.05, hsU * 1.05); scHouse(g, { h3: .55 }, "town", { lamp: 1 }); g.restore();
    g.save(); g.translate(W * .66, H * .63); g.scale(hsU * .95, hsU * .95); scHouse(g, { h3: .3 }, "town", { lamp: 1 }); g.restore();
    g.save(); g.translate(W * .86, H * .64); g.scale(hsU * .8, hsU * .8); scHouse(g, { h3: .72 }, "town", { lamp: 1 }); g.restore();
    [[.02, .47, .48, .455], [.5, .455, .98, .47], [.0, .56, .6, .535], [.4, .535, 1, .56]].forEach(([x0, y0, x1, y1], i) => {
      sleuthStringLights(g, W * x0, H * y0, W * x1, H * y1, H * .02, 9, now + i * .4);
    });
    [[W * .2, H * .68], [W * .56, H * .685], [W * .9, H * .675]].forEach(([lx, ly]) => {
      g.save(); g.translate(lx, ly); g.scale(hsU * .5, hsU * .5); scLamp(g, { glow: 1, snow: true }); g.restore();
    });
    // 夜空中归来的驯鹿雪橇剪影
    const rx = ((now * .03) % 1.3 - .15) * W, ry = H * .2 + Math.sin(now * .8) * 8;
    g.fillStyle = "rgba(8, 14, 34, .82)";
    g.beginPath(); g.ellipse(rx, ry, S * .05, S * .016, -.1, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(rx + S * .045, ry - S * .004); g.lineTo(rx + S * .07, ry - S * .03); g.lineTo(rx + S * .06, ry + S * .002); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(rx + S * .05, ry + S * .004); g.lineTo(rx + S * .085, ry - S * .01); g.lineTo(rx + S * .075, ry + S * .016); g.closePath(); g.fill();
    g.fillStyle = "rgba(229, 72, 77, .9)"; g.fillRect(rx - S * .085, ry - S * .006, S * .05, S * .018);
    g.fillStyle = "rgba(255, 224, 150, .9)"; g.beginPath(); g.arc(rx - S * .09, ry - S * .012, S * .008, 0, TAU); g.fill();
    // 雪地上重新亮起的礼物
    [[.16, .73, 0], [.42, .75, 1], [.7, .74, 2], [.88, .72, 3]].forEach(([fx, fy, col], i) => {
      drawGiftImage(g, col, W * fx, H * fy, S * .085, (i % 2 ? 1 : -1) * .12);
      const gl = g.createRadialGradient(W * fx, H * fy, 2, W * fx, H * fy, S * .06);
      gl.addColorStop(0, "rgba(255,224,150," + (.4 + .25 * Math.sin(now * 2.4 + i)).toFixed(2) + ")"); gl.addColorStop(1, "rgba(255,224,150,0)");
      g.fillStyle = gl; g.beginPath(); g.arc(W * fx, H * fy, S * .06, 0, TAU); g.fill();
    });
    drawSleuthSnowman(g, W * .3, H * .72, S * .07, now);
  }

  function drawSleuthLake(g, W, H, now) {
    const S = Math.min(W, H);
    const A = sleuthAnchors("lake");
    const art = sleuth.art;
    if (art === "town") {
      drawSleuthTown(g, W, H, now);
    } else {
      const hz = H * .42;
      sleuthNightBase(g, W, H, hz, now, {
        top: "#030b22", mid: "#0a1f48", low: "#183e66", horizon: "#3f5f8a",
        moonX: .2, moonY: .17, moonR: .046, aurora: 1.25, farCol: "#0b2546", seed: 91,
        groundFar: "#9ab8dc", groundNear: "#c6dbf2", groundDeep: "#e4effa"
      });
      sleuthMiniPine(g, W * .05, H * .60, S * .28, { snow: true, lit: false, glow: false });
      sleuthMiniPine(g, W * .955, H * .61, S * .3, { snow: true, lit: true, glow: true });
      // 冰湖
      const lakeY = H * .64;
      const lg = g.createLinearGradient(0, lakeY - H * .07, 0, H);
      lg.addColorStop(0, "#1f5c7a"); lg.addColorStop(.35, "#2b7c94"); lg.addColorStop(.75, "#123a5e"); lg.addColorStop(1, "#0c2644");
      g.fillStyle = lg;
      g.beginPath(); g.ellipse(W * .5, lakeY + H * .03, W * .56, H * .135, 0, 0, TAU); g.fill();
      g.save();
      g.beginPath(); g.ellipse(W * .5, lakeY + H * .03, W * .54, H * .125, 0, 0, TAU); g.clip();
      for (let b = 0; b < 3; b++) {
        const rg = g.createLinearGradient(0, 0, W, 0);
        rg.addColorStop(0, "rgba(80,255,200,0)"); rg.addColorStop(.35, "rgba(95,255,205,.22)"); rg.addColorStop(.65, "rgba(150,170,255,.2)"); rg.addColorStop(1, "rgba(200,130,255,0)");
        g.fillStyle = rg;
        g.globalAlpha = .6 + .25 * Math.sin(now * .8 + b);
        g.beginPath();
        g.moveTo(0, lakeY - H * .03 + b * H * .045);
        for (let x = 0; x <= W; x += 24) g.lineTo(x, lakeY - H * .03 + b * H * .045 + Math.sin(x * .012 + now * .5 + b * 2) * H * .02);
        g.lineTo(W, lakeY + H * .03 + b * H * .045); g.lineTo(0, lakeY + H * .03 + b * H * .045); g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = "rgba(246,251,255,.85)"; g.lineWidth = 3;
      g.beginPath(); g.ellipse(W * .5, lakeY + H * .03, W * .56, H * .135, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
      // ① 星光汲取痕
      const sw = A[0];
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = "rgba(16, 22, 54," + (.55 - i * .12).toFixed(2) + ")"; g.lineWidth = 3 - i * .6;
        g.beginPath(); g.ellipse(sw.x, sw.y, S * (.05 - i * .012), S * (.02 - i * .005), -.2 + now * .06 * (i % 2 ? -1 : 1), i, TAU * .8 + i); g.stroke();
      }
      g.fillStyle = "rgba(120,90,220,.45)"; g.beginPath(); g.arc(sw.x, sw.y, S * .012, 0, TAU); g.fill();
      // ② 冰层下被封住的礼物
      const fgx = A[1].x, fgy = A[1].y;
      g.save();
      g.globalAlpha = .62;
      drawGiftImage(g, 0, fgx - S * .03, fgy, S * .075, -.2);
      drawGiftImage(g, 2, fgx + S * .04, fgy + S * .01, S * .07, .18);
      drawGiftImage(g, 1, fgx, fgy + S * .045, S * .06, .05);
      g.restore();
      g.fillStyle = "rgba(180,225,255,.32)"; g.beginPath(); g.ellipse(fgx, fgy + S * .015, S * .085, S * .05, 0, 0, TAU); g.fill();
      g.strokeStyle = "rgba(235,248,255,.65)"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(fgx, fgy + S * .015, S * .085, S * .05, 0, 0, TAU); g.stroke();
      // 冰晶牢笼
      const cx = W * .50, cageW = Math.min(W * .27, S * .27), cageTop = H * .44, cageBase = H * .628;
      g.fillStyle = "rgba(180,225,255,.85)"; g.beginPath(); g.ellipse(cx, cageBase, cageW * .7, cageW * .13, 0, 0, TAU); g.fill();
      g.fillStyle = "rgba(70,130,180,.55)"; g.beginPath(); g.ellipse(cx, cageBase + 3, cageW * .62, cageW * .1, 0, 0, TAU); g.fill();
      // 牢笼里的圣诞老人 + 失去光彩的礼物袋
      const santaS = clamp(cageW * .0085, .74, 1.08);
      g.save();
      g.translate(cx, cageBase + 2 - 46 * santaS);
      g.scale(santaS, santaS);
      if (art === "santa") {
        g.rotate(-.03);
        paintSantaFront(g, { mood: "tired", armL: .18, armR: .22, hatSway: Math.sin(now * 1.4) * .04 });
      } else {
        paintSantaFront(g, { mood: "tired", armL: .06, armR: .06, hatSway: Math.sin(now * .9) * .03 });
      }
      g.restore();
      g.save(); g.translate(cx + cageW * .44, cageBase + 2 - cageW * .16); g.rotate(.1);
      g.fillStyle = art === "santa" ? "#d9a05b" : "#6a5f6e"; g.beginPath(); g.ellipse(0, 0, cageW * .16, cageW * .19, 0, 0, TAU); g.fill();
      g.fillStyle = art === "santa" ? "#b3743a" : "#4d4556"; g.beginPath(); g.ellipse(0, -cageW * .14, cageW * .1, cageW * .05, 0, 0, TAU); g.fill();
      if (art === "santa") { g.fillStyle = "#ffe08a"; starPath(g, 0, 2, cageW * .05, .45, 4, .2); g.fill(); }
      g.restore();
      if (art === "shatter" || art === "santa") {
        const burst = g.createRadialGradient(cx, cageBase - cageW * .5, 6, cx, cageBase - cageW * .5, Math.max(W, H) * .5);
        burst.addColorStop(0, "rgba(255,244,200,.75)"); burst.addColorStop(.3, "rgba(200,230,255,.3)"); burst.addColorStop(1, "rgba(200,230,255,0)");
        g.fillStyle = burst; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 16; i++) {
          const a = i * TAU / 16 + .3, r = cageW * (.5 + hash(i * 3 + 1) * .95);
          const dx2 = cx + Math.cos(a) * r, dy2 = cageBase - cageW * .5 + Math.sin(a) * r * .7;
          g.save(); g.translate(dx2, dy2); g.rotate(a + now * .2 * (i % 2 ? 1 : -1));
          g.fillStyle = "rgba(200,235,255," + (.55 + .3 * Math.sin(now * 2 + i)).toFixed(2) + ")";
          g.beginPath(); g.moveTo(-cageW * .07, 0); g.lineTo(0, -cageW * .03); g.lineTo(cageW * .07, 0); g.lineTo(0, cageW * .03); g.closePath(); g.fill();
          g.restore();
        }
      } else {
        const bars = 6;
        for (let i = 0; i <= bars; i++) {
          const t = i / bars, bx = cx - cageW * .56 + t * cageW * 1.12;
          const topY = cageTop + (1 - Math.sin(t * Math.PI)) * cageW * .22;
          g.strokeStyle = "rgba(186,228,255,.9)"; g.lineWidth = Math.max(3, cageW * .05); g.lineCap = "round";
          g.beginPath(); g.moveTo(bx, cageBase - 2); g.lineTo(bx, topY); g.stroke();
          g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.4;
          g.beginPath(); g.moveTo(bx - 1.5, cageBase - 6); g.lineTo(bx - 1.5, topY + 4); g.stroke();
        }
        g.strokeStyle = "rgba(186,228,255,.92)"; g.lineWidth = Math.max(4, cageW * .065); g.lineCap = "round";
        g.beginPath(); g.moveTo(cx - cageW * .56, cageTop + cageW * .22); g.quadraticCurveTo(cx, cageTop - cageW * .22, cx + cageW * .56, cageTop + cageW * .22); g.stroke();
        g.strokeStyle = "rgba(255,255,255,.7)"; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx - cageW * .5, cageTop + cageW * .18); g.quadraticCurveTo(cx, cageTop - cageW * .2, cx + cageW * .5, cageTop + cageW * .18); g.stroke();
        // 裂隙（共鸣后浮现）
        const showCracks = art === "resonate" || (sleuth.stage === 6 && sleuth.step >= 2 && sleuth.mode !== "clues" && sleuth.mode !== "fail");
        if (showCracks) {
          const pulse = .5 + .5 * Math.sin(now * 3);
          [[-.3, .35, false], [0, .10, true], [.3, .42, false]].forEach(([ox, oy, strong]) => {
            const kx = cx + cageW * ox, ky = cageTop + cageW * (oy + .16);
            g.strokeStyle = "rgba(255,232,160," + (strong ? (.65 + .35 * pulse).toFixed(2) : ".42") + ")";
            g.lineWidth = strong ? 3 : 2;
            g.beginPath(); g.moveTo(kx, ky - cageW * .09); g.lineTo(kx + cageW * .035, ky - cageW * .02); g.lineTo(kx - cageW * .025, ky + cageW * .03); g.lineTo(kx + cageW * .02, ky + cageW * .11); g.stroke();
            if (strong) {
              const kg = g.createRadialGradient(kx, ky, 2, kx, ky, cageW * .22);
              kg.addColorStop(0, "rgba(255,232,160,.5)"); kg.addColorStop(1, "rgba(255,232,160,0)");
              g.fillStyle = kg; g.beginPath(); g.arc(kx, ky, cageW * .22, 0, TAU); g.fill();
            }
          });
        }
      }
      // ③ 牢笼边的暗色残影
      const dr = A[2];
      for (let i = 0; i < 5; i++) {
        const a = now * .5 + i * 1.3;
        g.fillStyle = "rgba(70, 40, 120," + (.3 + .15 * Math.sin(now * 2 + i)).toFixed(2) + ")";
        g.beginPath(); g.arc(dr.x + Math.cos(a) * S * .03, dr.y + Math.sin(a) * S * .014, S * (.008 + (i % 2) * .006), 0, TAU); g.fill();
      }
      g.fillStyle = "rgba(40, 22, 80,.5)"; g.beginPath(); g.ellipse(dr.x, dr.y, S * .04, S * .014, 0, 0, TAU); g.fill();
    }
    drawSleuthDetective(g, now, W * .105, H * .728, friendSizeS(), { tilt: .02 });
    sleuthVignette(g, W, H);
  }

  function drawSleuthSnow(g, W, H, snowAmt) {
    if (snowAmt < .03) return;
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

  function renderSleuth(now) {
    if (!sleuthCtx) return;
    const g = sleuthCtx, W = viewS.W, H = viewS.H;
    g.setTransform(viewS.dpr, 0, 0, viewS.dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const idx = sleuth.stage;
    if (idx === 0) drawSleuthTrail(g, W, H, now);
    else if (idx === 1) drawSleuthForest(g, W, H, now);
    else if (idx === 2) drawSleuthCabin(g, W, H, now);
    else if (idx === 3) drawSleuthMist(g, W, H, now);
    else if (idx === 4) drawSleuthWorkshop(g, W, H, now);
    else if (idx === 5) drawSleuthMaze(g, W, H, now);
    else drawSleuthLake(g, W, H, now);
    drawSleuthSnow(g, W, H, sleuthSnowAmount(idx));
    drawFxLayer(g);
  }


  // ———————————————————————— 调试接口（自动化测试用） ————————————————————————
  function debugSnapshot() {
    return {
      mode: run.mode,
      time: +run.time.toFixed(3),
      gifts: run.gifts,
      goal: CFG.GOAL_GIFTS,
      remaining: remainingDistance(),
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
      startText: els.startBtn ? els.startBtn.textContent : "",
      continueVisible: !!(els.continueBtn && !els.continueBtn.hidden),
      continueText: els.continueBtn ? els.continueBtn.textContent : "",
      checkpoint: savedCheckpoint(),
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
    run.time = clamp(seconds, 0, CFG.PACE_TIME - .01);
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
    run.sprintShown = run.gifts >= CFG.SPRINT_GIFTS;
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
      resumeSleuthAfterChase() {
        if (!sleuth.active) return;
        sleuth.chasing = false;
        sleuth.answering = false;
        sleuth.pendingAdvance = false;
        sleuth.lastNow = performance.now();
        advanceSleuthStep();
      },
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
          run.gifts = clamp(Math.floor(n), 0, CFG.GOAL_GIFTS);
          hudCache.gifts = -1; hudCache.remaining = -1;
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
      pick(id) {
        const b = sEls.options ? sEls.options.querySelector('.sleuth-seq-item[data-item="' + id + '"]') : null;
        if (b && !b.disabled) b.click();
        return sleuthSnapshot();
      },
      key(k) { return onKeypadInput(String(k)); },
      action() {
        const b = sEls.options ? sEls.options.querySelector(".sleuth-action") : null;
        if (b && !b.disabled) b.click();
        return sleuthSnapshot();
      },
      storyNext() {
        if (sEls.storyBtn && !sEls.storyBtn.disabled) sEls.storyBtn.click();
        return sleuthSnapshot();
      },
      storyAlt() {
        if (sEls.storyAltBtn && !sEls.storyAltBtn.hidden) sEls.storyAltBtn.click();
        return sleuthSnapshot();
      },
      trap(i) {
        const b = sEls.hotspots ? sEls.hotspots.querySelector('.sleuth-trap[data-trap="' + i + '"]') : null;
        if (b) b.click();
        return sleuthSnapshot();
      },
      pause: pauseSleuth,
      resume: resumeSleuth,
      goHome() { if (bridge && bridge.onSleuthClose) bridge.onSleuthClose("saved"); return sleuthSnapshot(); },
      goto(idx) {
        if (!sleuth.active) return sleuthSnapshot();
        hideSleuthStory();
        hideSleuthPause();
        sEls.intro.classList.remove("is-visible");
        sEls.intro.setAttribute("aria-hidden", "true");
        sEls.flash.className = "sleuth-flash";
        resetStage(clamp(Number(idx) || 0, 0, SLEUTH_STAGES.length - 1));
        return sleuthSnapshot();
      },
      jumpToStep(idx) {
        if (!sleuth.active) return sleuthSnapshot();
        clearSleuthTimers();
        hideSleuthStory();
        hideSleuthPause();
        sEls.intro.classList.remove("is-visible");
        sEls.intro.setAttribute("aria-hidden", "true");
        sEls.flash.className = "sleuth-flash";
        sleuth.found = SLEUTH_STAGES[sleuth.stage].clues.map(() => true);
        restartSleuthStageChrome(sleuth.stage);
        showSleuthStep(clamp(Number(idx) || 0, 0, SLEUTH_STAGES[sleuth.stage].steps.length - 1));
        return sleuthSnapshot();
      },
    };
    return controller;
  }

  window.CatchSantaRunner = { init };
})();
