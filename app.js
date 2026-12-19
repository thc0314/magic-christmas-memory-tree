(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (from, to, amount) => from + (to - from) * amount;
  const easeInOut = value => value < .5
    ? 4 * value * value * value
    : 1 - Math.pow(-2 * value + 2, 3) / 2;
  const smoothstep = (a, b, value) => {
    const x = clamp((value - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const TAU = Math.PI * 2;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const app = $("#app");
  const intro = $("#intro");
  const introPageElements = $$(".intro-page", intro);
  const introDots = $$("#introDots i", intro);
  const introBack = $("#introBack");
  const openBtn = $("#openBtn");
  const introBottomMessage = $("#introBottomMessage");
  const introHint = $("#introHint");
  const openBtnText = $("#openBtnText");
  const magicStage = $("#magicStage");
  const starCanvas = $("#starCanvas");
  const treeCanvas = $("#treeCanvas");
  const fireworksCanvas = $("#fireworksCanvas");
  const nightSkyCanvas = $("#nightSkyCanvas");
  const confettiCanvas = $("#confettiCanvas");
  const santaHit = $("#santaHit");
  const santaEgg = $("#santaEgg");
  const santaGift = $("#santaGift");
  const santaCard = $("#santaCard");
  const santaFrontLayer = $("#santaFrontLayer");
  const starCtx = starCanvas.getContext("2d");
  const treeCtx = treeCanvas.getContext("2d");
  const fireworksCtx = fireworksCanvas.getContext("2d");
  const nightSkyCtx = nightSkyCanvas.getContext("2d");
  const confettiCtx = confettiCanvas.getContext("2d");
  const objectsLayer = $("#objectsLayer");
  const giftBtn = $("#giftBtn");
  const giftBadge = $("#giftBadge");
  const giftMode = $("#giftMode");
  const giftTray = $("#giftTray");
  const giftProgress = $("#giftProgress");
  const giftModal = $("#giftModal");
  const giftPanel = $("#giftPanel");
  const giftBig = $("#giftBig");
  const giftBigArt = $("#giftBigArt");
  const giftCardKicker = $("#giftCardKicker");
  const giftGlyph = $("#giftGlyph");
  const giftTitle = $("#giftTitle");
  const giftMessage = $("#giftMessage");
  const giftCardNo = $("#giftCardNo");
  const giftActions = $("#giftActions");
  const giftPrimaryBtn = $("#giftPrimaryBtn");
  const giftBackBtn = $("#giftBackBtn");
  const treeHit = $("#treeHit");
  const modeName = $("#modeName");
  const expansionRange = $("#expansionRange");
  const expansionValue = $("#expansionValue");
  const expandBtn = $("#expandBtn");
  const expandBtnText = $("#expandBtnText");
  const zoomValue = $("#zoomValue");
  const greetingMode = $("#greetingMode");
  const wishText = $("#wishText");
  const wishSubtext = $("#wishSubtext");
  const wishIndex = $("#wishIndex");
  const wishCards = $$(".wish-card", $("#wishCards"));
  const wishComposer = $("#wishComposer");
  const wishForm = $("#wishForm");
  const wishInput = $("#wishInput");
  const wishCharCount = $("#wishCharCount");
  const wishHintText = $("#wishHintText");
  const wishProgress = $("#wishProgress");
  const finishWishBtn = $("#finishWishBtn");
  const finalBlessing = "033的愿望一定会实现";
  const memoryModal = $("#memoryModal");
  const aboutSheet = $("#aboutSheet");
  const toast = $("#toast");
  const soundBtn = $("#soundBtn");
  const runnerBtn = $("#runnerBtn");
  const runnerMode = $("#runnerMode");
  const sleuthBtn = $("#sleuthBtn");
  const sleuthMode = $("#sleuthMode");
  const skipIntroBtn = $("#skipIntroBtn");
  const treeHitLabel = $("#treeHitLabel");
  const memoryCountIcon = $(".memory-count > span");
  const introMessages = [
    "愿幸运都为你而来",
    "第一封祝福，愿你快乐一生",
    "第二封祝福，愿你今夜平安",
    "第三封祝福，愿你天天快乐",
    "最后一封祝福，愿美好都属于你"
  ];

  // 八张回忆卡片：树上只显示标题（不依赖图片加载，点开即出现），
  // 点开后弹层里展示经过网页优化的完整照片（长边 1200px 左右，单张 50~240KB，保持原比例不裁切）；
  // width / height 是图片尺寸，用来在加载完成前就按正确画幅占位。
  const memories = [
    {
      title: "A promise in silver",
      story: "挺好看的哈哈哈",
      art: "assets/memory-necklace.jpg?v=2",
      width: 883,
      height: 1200
    },
    {
      title: "Sour & spicy fish",
      story: "小猫爱吃鱼",
      art: "assets/memory-fish.jpg?v=2",
      width: 900,
      height: 1200
    },
    {
      title: "Hello, Yuexin Meow",
      story: "戴着黄帽子的月薪喵来报到，软乎乎地住进了我的日常。",
      art: "assets/memory-meow.jpg?v=2",
      width: 847,
      height: 1200
    },
    {
      title: "Traces of Justice",
      story: "大银幕亮起《神探痕迹》，跟着一束光一路追到真相大白。",
      art: "assets/memory-movie.jpg?v=2",
      width: 849,
      height: 1200
    },
    {
      title: "Too cute to eat",
      story: "烤得金黄的饼干上印着一张小狗笑脸，可爱得让人舍不得咬下去。",
      art: "assets/memory-cookie.jpg?v=2",
      width: 900,
      height: 1200
    },
    {
      title: "Riding the waves",
      story: "八仙过海，各显神通；浪花溅上船头，好像我们也跟着去了一趟仙境。",
      art: "assets/memory-immortals.jpg?v=2",
      width: 1280,
      height: 800
    },
    {
      title: "Three Kingdoms night",
      story: "挺适合收藏的",
      art: "assets/memory-sanguosha.jpg?v=2",
      width: 1003,
      height: 1200
    },
    {
      title: "Night walk by the lake",
      story: "湖边的步道被彩灯和灯笼点亮，晚风很轻，适合慢慢走、慢慢说。",
      art: "assets/memory-night-walk.jpg?v=2",
      width: 1280,
      height: 579
    }
  ];

  const wishes = [
    {
      text: "May your Christmas be filled with joy, happiness, and warm holiday cheer.",
      subtext: "A season of peace, love, and beautiful memories."
    },
    {
      text: "Wishing you quiet wonder, bright laughter, and a heart full of peace.",
      subtext: "May every little light bring something lovely your way."
    },
    {
      text: "May this season bring you home to the people, places, and moments you love.",
      subtext: "Here’s to warm nights, open hearts, and a bright new year."
    }
  ];

  // 树下五份虚拟礼物：颜色与树上的五个礼物盒一一对应。
  const gifts = [
    {
      title: "A Warm Hug",
      name: "拥抱兑换券",
      glyph: "❥",
      message: "凭这张券，可以随时兑换一个用力的拥抱。不限次数，永久有效，而且永远不用排队。",
      note: "No. 01 / 05 · 永久有效",
      colors: ["#edb399", "#a75850"],
      unwrapped: false,
      received: false
    },
    {
      title: "Sweet Dreams",
      name: "好梦入场券",
      glyph: "☾",
      message: "今晚的梦由星光包场：把烦恼留在门外，一觉睡到自然醒，醒来就收到好消息。",
      note: "No. 02 / 05 · 今晚生效",
      colors: ["#9edbcf", "#3b9286"],
      unwrapped: false,
      received: false
    },
    {
      title: "Lucky Star",
      name: "幸运星一颗",
      glyph: "✦",
      message: "把它放进口袋。从此你赶的每个红灯都会刚好变绿，想吃的那份甜品刚好剩下最后一份。",
      note: "No. 03 / 05 · 随身携带",
      colors: ["#f2d08d", "#b97c35"],
      unwrapped: false,
      received: false
    },
    {
      title: "Oriental Leaf Tea",
      name: "东方树叶续杯券",
      glyph: "♨",
      message: "永远有人为你的东方树叶茉莉花茶续杯",
      note: "No. 04 / 05 · 整个冬天",
      colors: ["#f1a3a0", "#bb4f59"],
      unwrapped: false,
      received: false
    },
    {
      title: "Little Wish",
      name: "雪夜许愿灯",
      glyph: "✧",
      message: "把还没说出口的小心愿交给它，今晚的雪会替你，把愿望轻轻送上天。",
      note: "No. 05 / 05 · 今夜点亮",
      colors: ["#c7e8dc", "#55a391"],
      unwrapped: false,
      received: false
    }
  ];

  const state = {
    phase: "intro",
    introStep: 0,
    progress: 0,
    target: 0,
    zoom: 1,
    reveal: 0,
    rotation: 0,
    velocity: 0,
    pointerRotationOffset: 0,
    dragging: false,
    greeting: false,
    wish: 0,
    wishSelectedCard: null,
    wishComposerOpen: false,
    giftOpen: false,
    giftModalOpen: false,
    giftIndex: 0,
    giftStage: "wrapped",
    memory: 0,
    modalOpen: false,
    sheetOpen: false,
    sound: true,
    wasExpandedBeforeGreeting: false,
    lastFocus: null,
    preludeActive: false,
    runnerOpen: false,
    sleuthOpen: false,
    chaseActive: false,
    runner: null
  };

  // ————— 进度存档（自动保存：寻踪进度、解锁状态、跑酷检查点） —————
  // 解锁链：通关「圣诞寻踪」→ 解锁「抓圣诞老人」；跑酷里抓到圣诞老人 → 解锁回忆 / 礼物 / 愿望 / 树上的礼物与图片。
  const SAVE_KEY = "magic-christmas-save-v1";
  const SAVE_VERSION = 2;
  const emptyProgress = () => ({
    v: SAVE_VERSION,
    sleuthDone: false,
    caughtSanta: false,
    sleuth: null,
    runner: null,
    savedAt: 0
  });
  function loadProgress() {
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return emptyProgress();
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return emptyProgress();
      const legacy = Number(data.v) !== SAVE_VERSION;
      const out = {
        v: SAVE_VERSION,
        sleuthDone: !!data.sleuthDone,
        // 旧版（v1）存档里的“已解锁回忆”来自上一版的旧流程 / 迁移，不再沿用：
        // 回忆、礼物、愿望、树上的礼物与图片，一律要在新版里真正抓住过圣诞老人（第 4 站追捕或主页面跑酷）才解锁。
        caughtSanta: legacy ? false : !!data.caughtSanta,
        sleuth: data.sleuth && typeof data.sleuth === "object" ? data.sleuth : null,
        runner: data.runner && typeof data.runner === "object" ? data.runner : null,
        savedAt: Number(data.savedAt) || 0
      };
      if (legacy) {
        try { window.localStorage.setItem(SAVE_KEY, JSON.stringify(out)); } catch { /* ignore */ }
      }
      return out;
    } catch {
      return emptyProgress();
    }
  }
  const progress = loadProgress();
  function writeProgress() {
    progress.savedAt = Date.now();
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    } catch { /* 隐私模式或存储不可用时忽略，游戏照常运行 */ }
  }
  const runnerUnlocked = () => !!progress.sleuthDone;
  const memoriesUnlocked = () => !!progress.caughtSanta;

  function applyProgressUi(flashUnlock = false) {
    const runnerLocked = !runnerUnlocked();
    const locked = !memoriesUnlocked();
    app.dataset.runnerLocked = runnerLocked ? "true" : "false";
    app.dataset.locked = locked ? "true" : "false";
    runnerBtn.classList.toggle("is-locked", runnerLocked);
    runnerBtn.setAttribute("aria-label", runnerLocked
      ? "抓圣诞老人跑酷游戏（通关圣诞寻踪后解锁）"
      : "抓住圣诞老人跑酷游戏");
    if (treeHitLabel) {
      treeHitLabel.innerHTML = locked
        ? "<b aria-hidden=\"true\">🔒</b> 回忆未解锁 · 先抓住圣诞老人"
        : "<b>✦</b> 轻触圣诞树 · 展开回忆";
    }
    if (memoryCountIcon) memoryCountIcon.textContent = locked ? "🔒" : "▣";
    if (locked && state.target > 0) {
      state.target = 0;
      updateModeUI();
    }
    if (flashUnlock && !runnerLocked) {
      app.dataset.unlockedFlash = "true";
      window.setTimeout(() => { delete app.dataset.unlockedFlash; }, 3600);
    }
  }

  const lastLockHintAt = { runner: 0, memories: 0 };
  function promptLocked(kind) {
    const now = performance.now();
    const key = kind === "runner" ? "runner" : "memories";
    if (now - lastLockHintAt[key] < 700) return;
    lastLockHintAt[key] = now;
    if (kind === "runner") {
      showToast("「抓圣诞老人」还没解锁 · 先在「圣诞寻踪」里找到圣诞老人并通关", 3200);
    } else {
      showToast("回忆还没解锁 · 先在「抓圣诞老人」里追回圣诞老人", 3200);
    }
    tone(246.94, 0, .12, .022, "triangle");
    tone(185, .08, .16, .02, "triangle");
  }

  // 供 runner.js 读写：寻踪自动存档 / 跑酷检查点 / 通关回调
  const sleuthStore = {
    load: () => progress.sleuth,
    save: snapshot => { progress.sleuth = snapshot; writeProgress(); },
    clear: () => { if (progress.sleuth) { progress.sleuth = null; writeProgress(); } }
  };
  const runnerStore = {
    load: () => progress.runner,
    save: checkpoint => { progress.runner = checkpoint; writeProgress(); },
    clear: () => { if (progress.runner) { progress.runner = null; writeProgress(); } }
  };

  function markSleuthDone() {
    progress.sleuthDone = true;
    // 通关整段剧情意味着已在第 4 站拦下幻影（抓住过圣诞老人）：回忆 / 礼物 / 愿望 / 树上的礼物与图片一并解锁
    progress.caughtSanta = true;
    progress.sleuth = null;
    writeProgress();
    applyProgressUi(true);
  }

  function markSantaCaught() {
    if (progress.caughtSanta) return;
    progress.caughtSanta = true;
    progress.runner = null;
    writeProgress();
    applyProgressUi(false);
    if (state.phase === "magic") window.setTimeout(preloadMemories, 600);
  }

  // 清空全部进度，回到初始上锁状态（玩法说明里的重置按钮 / 网址加 ?reset=1 / 调试接口共用）
  function resetAllProgress(announce = true) {
    progress.v = SAVE_VERSION;
    progress.sleuthDone = false;
    progress.caughtSanta = false;
    progress.sleuth = null;
    progress.runner = null;
    writeProgress();
    applyProgressUi(false);
    if (announce) {
      showToast("进度已重置 · 圣诞老人又藏起来了，从「圣诞寻踪」重新开始吧", 3600);
      tone(392, 0, .12, .026, "triangle");
      tone(523.25, .1, .18, .026, "triangle");
    }
  }

  const view = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: 1
  };

  function mulberry32(seed) {
    return () => {
      let value = seed += 0x6D2B79F5;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
  }

  const random = mulberry32(241225);

  // ————— Canvas 与星空 —————
  function fitCanvas(canvas, context) {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    view.dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(view.width * view.dpr);
    canvas.height = Math.round(view.height * view.dpr);
    canvas.style.width = `${view.width}px`;
    canvas.style.height = `${view.height}px`;
    context.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  function buildDistantSnow() {
    const layer = $("#distantSnow");
    const fragment = document.createDocumentFragment();
    for (let i = 0; i < 34; i++) {
      const star = document.createElement("span");
      star.style.left = `${random() * 100}%`;
      star.style.top = `${random() * 62}%`;
      star.style.setProperty("--s", `${.8 + random() * 2.5}px`);
      star.style.setProperty("--a", `${.28 + random() * .66}`);
      star.style.setProperty("--d", `${2.5 + random() * 4.5}s`);
      star.style.setProperty("--delay", `${-random() * 5}s`);
      fragment.appendChild(star);
    }
    layer.appendChild(fragment);
  }

  const skyParticles = Array.from({ length: 145 }, () => ({
    x: random(),
    y: random(),
    size: .55 + random() * 2.2,
    alpha: .2 + random() * .7,
    twinkle: .4 + random() * 1.9,
    drift: .4 + random() * 1.5,
    phase: random() * TAU,
    special: random() > .9
  }));

  function drawSky(time) {
    const { width, height } = view;
    starCtx.clearRect(0, 0, width, height);
    const magic = state.phase === "magic";
    const greeting = state.greeting;

    for (const star of skyParticles) {
      let x = star.x * width;
      let y = star.y * height;

      if (magic) {
        const driftSpeed = reducedMotion ? 0 : star.drift * (greeting ? 7 : 10);
        x += Math.sin(time * .18 + star.phase) * 14;
        y = (star.y * height + time * driftSpeed) % height;
      }

      const pulse = .55 + .45 * Math.sin(time * star.twinkle + star.phase);
      const alpha = star.alpha * pulse * (magic ? .68 : .88);
      starCtx.beginPath();
      starCtx.arc(x, y, star.size * (magic && star.special ? 1.28 : 1), 0, TAU);
      starCtx.fillStyle = greeting
        ? `rgba(255, 239, 190, ${alpha})`
        : magic
          ? `rgba(214, 255, 237, ${alpha})`
          : `rgba(221, 237, 255, ${alpha})`;
      starCtx.fill();
      if (star.special) {
        starCtx.fillStyle = greeting
          ? `rgba(255, 229, 164, ${alpha * .22})`
          : magic
            ? `rgba(148, 246, 206, ${alpha * .22})`
            : `rgba(170, 208, 255, ${alpha * .22})`;
        starCtx.beginPath();
        starCtx.arc(x, y, star.size * 4.5, 0, TAU);
        starCtx.fill();
      }
    }
  }

  // ————— 圣诞树粒子 —————
  // 粒子数量比原先多约六成：手机上 3100 → 5200，桌面 5200 → 8200。
  // 绘制时按「颜色 × 透明度档位」分桶批量填充，每帧只需几十次 fill 而不是上万次小圆点填充，手机上更流畅。
  const PARTICLE_COLORS = ["244,229,171", "125,235,188", "210,255,229", "50,166,119"];
  const PARTICLE_ALPHA_LEVELS = 24;
  const PARTICLE_GLOW_LEVELS = 4;
  const PARTICLE_GLOW_STEP = .036;
  const PARTICLE_BUCKETS_PER_COLOR = PARTICLE_ALPHA_LEVELS + PARTICLE_GLOW_LEVELS;
  const particleBuckets = Array.from(
    { length: PARTICLE_COLORS.length * PARTICLE_BUCKETS_PER_COLOR },
    () => []
  );

  const treeParticles = Array.from({ length: view.width < 700 ? 5200 : 8200 }, (_, index) => {
    const t = Math.pow(random(), .72);
    const radiusRatio = Math.sqrt(random());
    const angle = random() * TAU;
    const heightAngle = random() * TAU;
    const size = .52 + random() * 1.42;
    const front = random();
    const drift = .12 + random() * .26;
    const scatter = .72 + random() * 1.75;
    const phase = random() * TAU;
    const luster = .42 + random() * .58;
    // 展开成星系时的球形分布参数：球半径系数、极角余弦与正弦（球面均匀分布）。
    const sphereCos = Math.cos(phase);
    return {
      t,
      radiusRatio,
      angle,
      heightAngle,
      size,
      front,
      drift,
      phase,
      luster,
      sphereRadius: Math.pow((scatter - .72) / 1.75, .42),
      sphereCos,
      sphereSin: Math.sqrt(Math.max(0, 1 - sphereCos * sphereCos)),
      colorIndex: index % 11 === 0 ? 0 : index % 3 === 0 ? 1 : index % 3 === 1 ? 2 : 3,
      glow: front > .91 || luster > .935
    };
  });

  function treeGeometry() {
    const treeHeight = Math.min(view.width * .72, view.height * .56, 450) * state.zoom;
    const baseRadius = Math.min(view.width * .145, 134) * state.zoom;
    return {
      centerX: view.width / 2,
      centerY: view.height * .515,
      treeHeight,
      baseRadius,
      compactScale: treeHeight / 450
    };
  }

  function drawGlowStar(context, x, y, size, alpha) {
    context.save();
    context.globalAlpha = alpha;
    const glow = context.createRadialGradient(x, y, 0, x, y, size * 3.4);
    glow.addColorStop(0, "rgba(255,247,208,.96)");
    glow.addColorStop(.16, "rgba(255,223,146,.72)");
    glow.addColorStop(.48, "rgba(255,205,105,.18)");
    glow.addColorStop(1, "rgba(255,205,105,0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, size * 3.4, 0, TAU);
    context.fill();

    context.translate(x, y);
    context.fillStyle = "#ffe8ae";
    context.shadowColor = "#ffe0a0";
    context.shadowBlur = size * 1.2;
    context.beginPath();
    for (let point = 0; point < 10; point++) {
      const angle = -Math.PI / 2 + point * Math.PI / 5;
      const radius = point % 2 === 0 ? size : size * .42;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (point === 0) context.moveTo(px, py);
      else context.lineTo(px, py);
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  // 缠绕在圣诞树上的五条彩带。收拢成圣诞树时保留；展开成星系时淡出——星系不带星球环带，
  // 再次点击收起回圣诞树时彩带会重新出现。
  const RIBBON_COLORS = [
    "rgba(255,238,188,.88)",
    "rgba(179,55,52,.9)",
    "rgba(234,194,112,.92)",
    "rgba(250,239,205,.82)",
    "rgba(200,67,57,.83)"
  ];

  function drawRibbons(context, geometry, progress, time) {
    const ringFade = 1 - smoothstep(.04, .4, progress);
    if (ringFade <= .01) return;
    const { centerX, centerY, baseRadius, treeHeight, compactScale } = geometry;
    const heightFactor = lerp(1, .61, progress);
    const widthFactor = lerp(1, 1.07, progress);

    context.save();
    context.lineCap = "round";
    for (let i = 0; i < RIBBON_COLORS.length; i++) {
      const loop = i / 4;
      const yOffset = lerp(-.27, .31, loop) * treeHeight * heightFactor;
      const spiral = .2 + loop * .12;
      const rx = baseRadius * widthFactor * lerp(1.16, 2.83, progress) * (1 - spiral * .07);
      const ry = baseRadius * lerp(.28, .19, progress) * (1 + loop * .11);
      const rotation = (progress * (i % 2 ? -1 : 1) * (.43 + i * .06)) + Math.sin(time * .24 + i) * .035;
      const start = -2.74 + i * .58 + progress * (i % 2 ? 1.2 : -1.05);
      const end = start + Math.PI * (1.15 + loop * .27);

      context.save();
      context.translate(centerX, centerY + yOffset);
      context.rotate(rotation);
      context.beginPath();
      context.ellipse(0, 0, rx, ry, 0, start, end);
      context.strokeStyle = RIBBON_COLORS[i];
      context.lineWidth = Math.max(2.2, (3.4 - loop * .35) * compactScale);
      context.globalAlpha = lerp(.76, .64, progress) * (.75 + state.reveal * .25) * ringFade;
      context.shadowColor = i === 1 || i === 4 ? "rgba(123,22,22,.42)" : "rgba(255,219,146,.42)";
      context.shadowBlur = 5 * compactScale;
      context.stroke();
      context.restore();
    }
    context.restore();
  }

  function drawMagicTree(time) {
    const context = treeCtx;
    const { width, height } = view;
    context.clearRect(0, 0, width, height);
    if (state.phase !== "magic") return;

    const geometry = treeGeometry();
    const { centerX, centerY, treeHeight, baseRadius, compactScale } = geometry;
    const progress = easeInOut(state.progress);
    const heightFactor = lerp(1, .61, progress);
    const widthFactor = lerp(1, 1.07, progress);
    const reveal = smoothstep(0, 1, state.reveal);
    const rotation = state.rotation + state.pointerRotationOffset;

    // 柔软树形底色，散开时逐渐让位给粒子星云。
    context.save();
    const coneAlpha = (1 - smoothstep(.1, .88, progress)) * .38 * reveal;
    if (coneAlpha > .01) {
      const cone = context.createLinearGradient(
        centerX,
        centerY - treeHeight * .5 * heightFactor,
        centerX,
        centerY + treeHeight * .5 * heightFactor
      );
      cone.addColorStop(0, "rgba(27,122,86,.12)");
      cone.addColorStop(.46, `rgba(22,115,80,${.5 * coneAlpha})`);
      cone.addColorStop(1, "rgba(5,62,48,.08)");
      context.fillStyle = cone;
      context.beginPath();
      context.moveTo(centerX, centerY - treeHeight * .51 * heightFactor);
      context.quadraticCurveTo(
        centerX + baseRadius * .47 * widthFactor,
        centerY - treeHeight * .02 * heightFactor,
        centerX + baseRadius * widthFactor,
        centerY + treeHeight * .47 * heightFactor
      );
      context.quadraticCurveTo(
        centerX,
        centerY + treeHeight * .55 * heightFactor,
        centerX - baseRadius * widthFactor,
        centerY + treeHeight * .47 * heightFactor
      );
      context.quadraticCurveTo(
        centerX - baseRadius * .47 * widthFactor,
        centerY - treeHeight * .02 * heightFactor,
        centerX,
        centerY - treeHeight * .51 * heightFactor
      );
      context.fill();
    }
    context.restore();

    drawRibbons(context, geometry, progress, time);

    for (const bucket of particleBuckets) bucket.length = 0;
    for (const particle of treeParticles) {
      const theta = particle.angle + rotation + time * particle.drift * (.16 + progress * .5);
      const coneRadius = particle.t * baseRadius * particle.radiusRatio;
      const depth = Math.cos(theta);
      const perspective = 1 + depth * .065;
      const treeX = Math.sin(theta) * coneRadius * perspective * widthFactor;
      const treeY = (-.47 + particle.t * .94) * treeHeight * heightFactor
        + Math.cos(theta) * coneRadius * .027;

      // 展开成星系后，粒子汇聚成一个绕竖轴自转的球体：靠前的粒子更亮、更大，靠后的更暗、更小。
      const spin = particle.heightAngle + rotation * .58 + time * particle.drift * (.38 + progress * .55);
      const cosAz = Math.cos(spin);
      const sinAz = Math.sin(spin);
      const sphereRadius = baseRadius * particle.sphereRadius * (2.2 + progress * .6);
      const sphereDepth = particle.sphereSin * sinAz;
      const sphereScale = 1 + sphereDepth * .14 * progress;
      const targetX = cosAz * particle.sphereSin * sphereRadius * sphereScale;
      const targetY = (particle.sphereCos * sphereRadius
        + Math.sin(time * particle.drift + particle.phase) * 4 * progress) * sphereScale;
      const swirlX = Math.sin(Math.PI * progress) * cosAz * baseRadius * .44;
      const swirlY = Math.sin(Math.PI * progress) * sinAz * baseRadius * .18;
      const x = centerX + lerp(treeX, targetX, progress) + swirlX;
      const y = centerY + lerp(treeY, targetY, progress) + swirlY;
      const sphereLight = (((sphereDepth + 1) * .5) * .56 + .38) * .78;
      const depthLight = lerp(.52 + particle.front * .38, sphereLight, progress);
      const alpha = reveal * depthLight * particle.luster;
      if (alpha < .025) continue;
      const size = particle.size * (.72 + compactScale * .46)
        * lerp(.8 + particle.luster * .5, 1.03 + sphereDepth * .16, progress)
        * (.72 + reveal * .28);
      const base = particle.colorIndex * PARTICLE_BUCKETS_PER_COLOR;

      if (particle.glow) {
        const glowLevel = Math.min(PARTICLE_GLOW_LEVELS - 1, ((alpha * .16) / PARTICLE_GLOW_STEP) | 0);
        particleBuckets[base + PARTICLE_ALPHA_LEVELS + glowLevel].push(x, y, size * 3.1);
      }
      const level = Math.min(PARTICLE_ALPHA_LEVELS - 1, (alpha * PARTICLE_ALPHA_LEVELS) | 0);
      particleBuckets[base + level].push(x, y, size);
    }
    // 每个桶一条路径、一次填充：光晕先画，粒子本体后画。
    for (let colorIndex = 0; colorIndex < PARTICLE_COLORS.length; colorIndex++) {
      const color = PARTICLE_COLORS[colorIndex];
      const base = colorIndex * PARTICLE_BUCKETS_PER_COLOR;
      for (let level = 0; level < PARTICLE_GLOW_LEVELS; level++) {
        const bucket = particleBuckets[base + PARTICLE_ALPHA_LEVELS + level];
        if (!bucket.length) continue;
        context.fillStyle = `rgba(${color},${((level + .5) * PARTICLE_GLOW_STEP).toFixed(3)})`;
        context.beginPath();
        for (let i = 0; i < bucket.length; i += 3) {
          context.moveTo(bucket[i] + bucket[i + 2], bucket[i + 1]);
          context.arc(bucket[i], bucket[i + 1], bucket[i + 2], 0, TAU);
        }
        context.fill();
      }
      for (let level = 0; level < PARTICLE_ALPHA_LEVELS; level++) {
        const bucket = particleBuckets[base + level];
        if (!bucket.length) continue;
        context.fillStyle = `rgba(${color},${((level + .5) / PARTICLE_ALPHA_LEVELS).toFixed(3)})`;
        context.beginPath();
        for (let i = 0; i < bucket.length; i += 3) {
          context.moveTo(bucket[i] + bucket[i + 2], bucket[i + 1]);
          context.arc(bucket[i], bucket[i + 1], bucket[i + 2], 0, TAU);
        }
        context.fill();
      }
    }

    drawRibbons(context, geometry, progress, time + .2);

    // 顶部星与展开后漂浮的几枚亮星
    const starY = centerY - treeHeight * .515 * heightFactor
      + Math.sin(time * 1.6) * 2.3;
    const starSize = (16.5 + Math.sin(time * 2.05) * .9) * compactScale;
    drawGlowStar(context, centerX, starY, starSize, reveal);

    if (progress > .1) {
      for (let i = 0; i < 9; i++) {
        const angle = i * TAU / 9 + time * .07 * (i % 2 ? 1 : -1);
        const radius = baseRadius * (1.9 + (i % 3) * .24);
        const sx = centerX + Math.cos(angle) * radius;
        const sy = centerY + Math.sin(angle) * radius * .43;
        drawGlowStar(context, sx, sy, (2.6 + (i % 3)) * compactScale, progress * .7);
      }
    }
  }

  // ————— 环绕树身的照片、彩球与礼物 —————
  const ballPalettes = [
    ["#fff3ce", "#d8ad66", "#7f552a"],
    ["#ffb2a2", "#d64c47", "#7e2424"],
    ["#fffbe8", "#d9d6bd", "#797862"],
    ["#c6ffe3", "#42b991", "#17644d"],
    ["#ffe6a7", "#e0a43d", "#80541b"]
  ];

  const worldObjects = [];

  function createElementForObject(object) {
    let element;
    if (object.kind === "memory") {
      // 纯文字标题卡片：不挂图片，创建后立即可见，不受照片加载速度影响。
      element = document.createElement("button");
      element.type = "button";
      element.className = "world-object memory-card is-interactive";
      element.dataset.memory = object.memoryIndex;
      element.setAttribute("aria-label", `查看回忆：${memories[object.memoryIndex].title}`);
      const number = document.createElement("span");
      number.className = "memory-card-no";
      number.textContent = `✦ MEMORY ${String(object.memoryIndex + 1).padStart(2, "0")}`;
      const title = document.createElement("span");
      title.className = "memory-card-title";
      title.textContent = memories[object.memoryIndex].title;
      element.append(number, title);
    } else if (object.kind === "gift") {
      element = document.createElement("button");
      element.type = "button";
      element.className = "world-object object-gift";
      element.dataset.gift = String(object.giftIndex);
      element.setAttribute("aria-label", `拆开礼物 ${object.giftIndex + 1}：${gifts[object.giftIndex].name}`);
      const gift = document.createElement("span");
      gift.className = "gift-box";
      gift.style.setProperty("--gift-a", object.giftColors[0]);
      gift.style.setProperty("--gift-b", object.giftColors[1]);
      element.appendChild(gift);
    } else {
      element = document.createElement("div");
      element.className = `world-object object-${object.kind}`;
      element.setAttribute("aria-hidden", "true");

      if (object.kind === "ball") {
        const palette = ballPalettes[object.palette];
        element.style.setProperty("--ball-a", palette[0]);
        element.style.setProperty("--ball-b", palette[1]);
        element.style.setProperty("--ball-c", palette[2]);
      } else {
        element.textContent = object.glyph;
      }
    }
    objectsLayer.appendChild(element);
    object.element = element;
  }

  function addWorldObject(definition) {
    const object = {
      compactRot: 0,
      expandedRot: 0,
      arcX: 0,
      arcY: 0,
      ...definition
    };
    worldObjects.push(object);
    createElementForObject(object);
    return object;
  }

  function buildWorldObjects() {
    const compactMemories = [
      [-76, -112, -6.5], [74, -134, 5.2], [-100, -22, 4], [94, -10, -5.5],
      [-80, 92, 5], [76, 100, -4.2], [-120, 36, 7.5], [118, 46, -6]
    ];
    memories.forEach((_, index) => {
      const position = compactMemories[index] || [
        -76 + (index % 4) * 50,
        -118 + (index % 3) * 92,
        (index % 2 ? 1 : -1) * 6
      ];
      addWorldObject({
        kind: "memory",
        memoryIndex: index,
        compact: { x: position[0], y: position[1], scale: 1, rot: position[2] },
        orbit: {
          phase: index * TAU / Math.max(memories.length, 8) + .28,
          rx: .74 + (index % 3) * .08,
          ry: .7 + (index % 4) * .085,
          speed: .105 + (index % 3) * .018,
          expandedRot: (index % 2 ? 1 : -1) * (4 + index * .6)
        },
        arcX: (index % 2 ? 1 : -1) * (30 + index * 4),
        arcY: -22 - (index % 4) * 12
      });
    });

    // 彩球沿锥形树身分布，既有设计感，也保留每次重建时的小差异。
    const ornamentCount = view.width < 600 ? 20 : 28;
    for (let i = 0; i < ornamentCount; i++) {
      const t = .09 + random() * .84;
      const side = i % 2 ? 1 : -1;
      const width = (13 + t * 111) * (.52 + random() * .48);
      const y = -193 + t * 362 + (random() - .5) * 18;
      let kind;
      const pick = i % 9;
      if (pick <= 4) kind = "ball";
      else if (pick === 5) kind = "star";
      else if (pick === 6) kind = "bow";
      else if (pick === 7) kind = "snow";
      else kind = "candy";
      addWorldObject({
        kind,
        palette: i % ballPalettes.length,
        glyph: kind === "star" ? "★" : kind === "bow" ? "❦" : kind === "snow" ? "❄" : "",
        compact: {
          x: side * width,
          y,
          scale: kind === "ball" ? .72 + random() * .42 : .72 + random() * .35,
          rot: kind === "candy" ? side * (25 + random() * 35) : (random() - .5) * 30
        },
        orbit: {
          phase: random() * TAU,
          rx: .72 + random() * .44,
          ry: .60 + random() * .48,
          speed: .16 + random() * .17,
          expandedRot: (random() - .5) * 65
        },
        arcX: side * (35 + random() * 55),
        arcY: (random() - .5) * 90
      });
    }

    const giftPositions = [
      [-118, 157, -4], [116, 164, 5], [-52, 193, 2], [63, 181, -3], [4, 213, 3]
    ];
    giftPositions.forEach((position, index) => {
      addWorldObject({
        kind: "gift",
        giftIndex: index,
        giftColors: gifts[index].colors,
        compact: { x: position[0], y: position[1], scale: .7 + index * .035, rot: position[2] },
        orbit: {
          phase: index * 1.29 + .45,
          rx: 1.02 + (index % 2) * .12,
          ry: .73 + (index % 3) * .08,
          speed: .1 + index * .016,
          expandedRot: (index % 2 ? -1 : 1) * (10 + index * 2)
        },
        arcX: (index % 2 ? 1 : -1) * (100 + index * 15),
        arcY: -45 + index * 16
      });
    });

    const floatingBits = [
      ["snow", "❄", -242, -135], ["snow", "❄", 238, -84], ["snow", "❄", -273, 44],
      ["snow", "❄", 262, 112], ["snow", "❄", -195, 134], ["star", "★", 183, -168],
      ["star", "★", -154, 150], ["bow", "❦", 154, 45], ["sprig", "❧", -176, -52]
    ];
    floatingBits.forEach(([kind, glyph, x, y], index) => {
      addWorldObject({
        kind,
        glyph,
        compact: { x, y, scale: .62 + (index % 3) * .08, rot: (index % 2 ? 1 : -1) * (index * 8) },
        orbit: {
          phase: index * .82 + .18,
          rx: 1.03 + (index % 3) * .085,
          ry: .69 + (index % 4) * .09,
          speed: .12 + (index % 4) * .025,
          expandedRot: (index % 2 ? 1 : -1) * (18 + index * 3)
        },
        arcX: (x > 0 ? 1 : -1) * (85 + index * 7),
        arcY: (y > 0 ? 1 : -1) * (48 + index * 4)
      });
    });

    const words = [
      ["MAGIC", -88, -201, 3.68, .72, .61],
      ["JOY", 118, -222, 5.2, .78, .57],
      ["LOVE", -152, -25, 2.55, .84, .66],
      ["CHRISTMAS", 53, 28, 4.14, .79, .69]
    ];
    words.forEach(([word, x, y, phase, rx, ry], index) => {
      addWorldObject({
        kind: "word",
        glyph: word,
        compact: { x, y, scale: .82, rot: 0 },
        orbit: {
          phase,
          rx,
          ry,
          speed: .05 + index * .004,
          expandedRot: 0
        },
        arcX: 0,
        arcY: -25 + index * 12
      });
    });
  }

  function positionWorldObjects(time) {
    const { width, height } = view;
    const geometry = treeGeometry();
    const progress = easeInOut(state.progress);
    const expandedScale = clamp(Math.min(width / 1080, height / 760), width < 600 ? .61 : .68, 1.16) * state.zoom;
    const maxX = Math.min(width * .435, 665) * state.zoom;
    const maxY = Math.min(height * .335, 332) * state.zoom;
    const reveal = smoothstep(0, 1, state.reveal);

    // 标题卡片比原来的照片卡略大一点，手机上也能看清标题；收拢时少放大一些，避免挤在树身周围。
    const memoryBoost = width < 600 ? lerp(1.08, 1.22, progress) : lerp(1.02, 1.06, progress);
    for (const object of worldObjects) {
      const objectBoost = object.kind === "memory" ? memoryBoost : 1;
      const compactScale = geometry.compactScale * object.compact.scale * objectBoost;
      const theta = object.orbit.phase
        + time * object.orbit.speed * (.18 + progress * .82)
        + state.rotation * .17
        + state.pointerRotationOffset * .2;
      const depth = .8 + (Math.sin(theta) + 1) * .13;
      const expandedX = Math.cos(theta) * maxX * object.orbit.rx;
      const expandedY = Math.sin(theta) * maxY * object.orbit.ry
        + Math.sin(theta * 2.05 + object.orbit.phase) * maxY * .055;
      const compactX = object.compact.x * geometry.compactScale;
      const compactY = object.compact.y * geometry.compactScale;
      const x = lerp(compactX, expandedX, progress)
        + Math.sin(Math.PI * progress) * object.arcX * geometry.compactScale;
      const y = lerp(compactY, expandedY, progress)
        + Math.sin(Math.PI * progress) * object.arcY * geometry.compactScale;
      const size = lerp(compactScale, expandedScale * depth * objectBoost, progress);
      const rotation = lerp(object.compact.rot, object.orbit.expandedRot, progress)
        + Math.sin(theta * 1.45 + object.orbit.phase) * (2.4 + progress * 5);

      let opacity = reveal;
      if (object.kind === "word") {
        opacity = smoothstep(.38, .8, progress) * .88;
      } else if (object.kind !== "memory" && object.kind !== "gift" && object.kind !== "ball") {
        opacity *= lerp(.78, .96, progress);
      }
      if (object.kind === "memory") {
        opacity *= clamp(reveal * 1.2 - (object.memoryIndex || 0) * .018, 0, 1);
      }

      const screenX = geometry.centerX + x;
      const screenY = geometry.centerY + y;
      const bob = object.kind === "word"
        ? 0
        : Math.sin(time * (.52 + object.orbit.speed) + object.orbit.phase) * (1 + progress * 3.8);
      object.element.style.opacity = opacity.toFixed(3);
      object.element.style.transform =
        `translate3d(${(screenX).toFixed(2)}px, ${(screenY + bob).toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rotation.toFixed(2)}deg) scale(${size.toFixed(4)})`;
      object.element.style.zIndex = String(500 + Math.round(depth * 100));

      if (object.element.matches("button")) {
        const interactive = progress > .72 && !state.greeting && !state.giftOpen;
        object.element.style.pointerEvents = interactive ? "auto" : "none";
        object.element.tabIndex = interactive ? 0 : -1;
        object.element.setAttribute("aria-hidden", interactive ? "false" : "true");
      }
    }
  }

  // ————— 展开、缩放、声音 —————
  function updateModeUI() {
    const percent = Math.round(state.progress * 100);
    expansionRange.value = String(percent);
    expansionRange.style.setProperty("--fill", `${percent}%`);
    expansionValue.textContent = `${percent}%`;
    app.style.setProperty("--expansion", state.progress.toFixed(3));
    treeHit.style.setProperty("--pulse-opacity", String(clamp(1 - state.progress * 2.2, 0, 1) * .72));

    if (state.progress < .05) modeName.textContent = "COMPACT MODE";
    else if (state.progress < .89) modeName.textContent = "TURBO SPIN";
    else modeName.textContent = "GALAXY MODE";

    const expanded = state.target > .5;
    app.dataset.expanded = expanded ? "true" : "false";
    expandBtnText.textContent = expanded ? "回到圣诞树" : "展开回忆";
    expandBtn.querySelector(".dock-icon").textContent = expanded ? "⊖" : "⊕";
  }

  function setExpansionTarget(value, options = {}) {
    // 未抓住圣诞老人之前，回忆星系保持上锁：树身与滑杆都不能展开。
    if (value > .001 && !memoriesUnlocked()) {
      state.target = 0;
      updateModeUI();
      promptLocked("memories");
      return;
    }
    state.target = clamp(value, 0, 1);
    updateModeUI();
    if (options.announce && state.target > .5 && state.phase === "magic") {
      showToast("记忆星系已展开 · 拖动旋转，再次点击空白处回到圣诞树");
      playChime("expand");
    } else if (options.announce && state.target <= .5) {
      showToast("已回到圣诞树 · 轻触树身可再次展开", 2200);
      playChime("fold");
    }
  }

  let audioContext = null;
  let musicGain = null;
  let musicTimer = 0;
  let musicRunning = false;
  let musicEpoch = 0;
  let musicLoop = 0;
  let musicIndex = 0;

  const MUSIC_BPM = 112;
  const MUSIC_BEAT = 60 / MUSIC_BPM;
  const MUSIC_LOOP_BEATS = 48;
  // Music-box arrangement of "We Wish You a Merry Christmas" (traditional carol, public
  // domain — the same tune as the shared 《Merry Christmas》 track), transposed to
  // D major: melody in a bright celesta register with a soft waltz accompaniment.
  // 3/4 time, one-beat pickup, 16 bars: [midi, beats].
  const MUSIC_MELODY = [
    [69, 1],                                        // pickup "We"
    [74, 1], [74, .5], [76, .5], [74, .5], [73, .5],
    [71, 1], [71, 1], [71, 1],
    [76, 1], [76, .5], [78, .5], [76, .5], [74, .5],
    [73, 1], [69, 1], [69, 1],
    [78, 1], [78, .5], [79, .5], [78, .5], [76, .5],
    [74, 1], [71, 1], [71, .5], [71, .5],
    [71, 1], [76, 1], [73, 1],
    [74, 2], [69, 1],                               // "…year" + pickup
    [74, 1], [74, 1], [74, 1],
    [73, 2], [73, 1],
    [74, 1], [73, 1], [71, 1],
    [69, 2], [78, 1],
    [79, 1], [78, 1], [76, 1],
    [81, 1], [69, 1], [69, .5], [69, .5],
    [71, 1], [76, 1], [73, 1],
    [74, 2]
  ];
  // One chord per 3/4 bar (bars 1-8 then 9-16): D G Em A D G A D | D A D D Em A A D
  const MUSIC_BARS = [50, 55, 52, 57, 50, 55, 57, 50, 50, 57, 50, 50, 52, 57, 57, 50];
  const MUSIC_EVENTS = (() => {
    const events = [];
    let beat = 0;
    for (const [midi, length] of MUSIC_MELODY) {
      events.push({ beat, midi, dur: Math.min(2.2, Math.max(.95, length * MUSIC_BEAT * 1.9)), vol: .03, lead: true });
      beat += length;
    }
    MUSIC_BARS.forEach((root, bar) => {
      const barBeat = 1 + bar * 3;
      const minor = root === 52;
      events.push({ beat: barBeat, midi: root, dur: 1.9, vol: .02 });
      events.push({ beat: barBeat + 1, midi: root + 12, dur: .75, vol: .007 });
      events.push({ beat: barBeat + 1, midi: root + (minor ? 15 : 16), dur: .75, vol: .006 });
      events.push({ beat: barBeat + 2, midi: root + 12, dur: .75, vol: .006 });
      events.push({ beat: barBeat + 2, midi: root + (minor ? 15 : 16), dur: .75, vol: .005 });
    });
    events.sort((a, b) => a.beat - b.beat);
    return events;
  })();

  function ensureAudio() {
    if (!state.sound) return null;
    if (!audioContext) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      audioContext = new AudioCtor();
    }
    if (audioContext.state === "suspended") {
      const resumed = audioContext.resume();
      if (resumed && typeof resumed.catch === "function") resumed.catch(() => {});
    }
    return audioContext;
  }

  // 尝试让音频上下文进入 running 并在就绪后开始播放；
  // 浏览器自动播放策略拦截时，会在首次点击 / 触摸 / 按键后自动重试。
  function resumeMusic() {
    if (!state.sound) return;
    const audio = ensureAudio();
    if (!audio) return;
    const begin = () => {
      if (state.sound && audio.state === "running") startMusic();
    };
    if (audio.state === "running") {
      begin();
      return;
    }
    if (typeof audio.resume === "function") {
      const resumed = audio.resume();
      if (resumed && typeof resumed.then === "function") resumed.then(begin).catch(() => {});
    }
  }

  function musicNote(midi, when, duration, volume, lead = false) {
    if (!audioContext || !musicGain) return;
    const frequency = 440 * Math.pow(2, (midi - 69) / 12);
    const partials = lead ? [[1, 1], [2, .2], [3.01, .05]] : [[1, 1], [2, .12]];
    for (const [ratio, amp] of partials) {
      const oscillator = audioContext.createOscillator();
      const gain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency * ratio, when);
      gain.gain.setValueAtTime(.0001, when);
      gain.gain.exponentialRampToValueAtTime(volume * amp, when + .014);
      gain.gain.exponentialRampToValueAtTime(.0001, when + duration);
      oscillator.connect(gain);
      gain.connect(musicGain);
      oscillator.start(when);
      oscillator.stop(when + duration + .05);
    }
  }

  function scheduleMusic() {
    if (!musicRunning || !audioContext || !state.sound) return;
    const horizon = audioContext.currentTime + .7;
    let guard = 0;
    while (guard++ < 24) {
      const event = MUSIC_EVENTS[musicIndex];
      const when = musicEpoch + (musicLoop * MUSIC_LOOP_BEATS + event.beat) * MUSIC_BEAT;
      if (when > horizon) break;
      if (when > audioContext.currentTime - .05) musicNote(event.midi, when, event.dur, event.vol, event.lead);
      musicIndex++;
      if (musicIndex >= MUSIC_EVENTS.length) {
        musicIndex = 0;
        musicLoop++;
      }
    }
  }

  function startMusic() {
    if (!state.sound || musicRunning) return;
    const audio = ensureAudio();
    if (!audio || audio.state !== "running") return;
    if (!musicGain) {
      musicGain = audio.createGain();
      musicGain.connect(audio.destination);
    }
    const now = audio.currentTime;
    musicGain.gain.cancelScheduledValues(now);
    musicGain.gain.setValueAtTime(.85, now);
    musicRunning = true;
    musicEpoch = now + .25;
    musicLoop = 0;
    musicIndex = 0;
    scheduleMusic();
    musicTimer = window.setInterval(scheduleMusic, 90);
  }

  function stopMusic() {
    musicRunning = false;
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = 0;
    }
    if (musicGain && audioContext) {
      const now = audioContext.currentTime;
      musicGain.gain.cancelScheduledValues(now);
      musicGain.gain.setTargetAtTime(0, now, .08);
    }
  }

  function tone(frequency, start, duration, volume = .035, type = "sine") {
    const audio = ensureAudio();
    if (!audio) return;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audio.currentTime + start);
    gain.gain.setValueAtTime(.0001, audio.currentTime + start);
    gain.gain.exponentialRampToValueAtTime(volume, audio.currentTime + start + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, audio.currentTime + start + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(audio.currentTime + start);
    oscillator.stop(audio.currentTime + start + duration + .03);
  }

  function playChime(kind) {
    if (!state.sound) return;
    if (kind === "open") {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => tone(frequency, index * .09, .7, .035));
    } else if (kind === "expand") {
      [392, 523.25, 659.25, 880, 1046.5].forEach((frequency, index) => tone(frequency, index * .065, .62, .027));
    } else if (kind === "fold") {
      [783.99, 659.25, 523.25, 392].forEach((frequency, index) => tone(frequency, index * .06, .45, .025));
    } else if (kind === "memory") {
      tone(659.25, 0, .4, .03);
      tone(987.77, .08, .52, .022);
    } else if (kind === "wish") {
      [293.66, 440, 587.33, 880].forEach((frequency, index) => tone(frequency, index * .11, .9, .032));
    } else if (kind === "unwrap") {
      // 纸盒轻轻晃动的三下闷响，随后“啵”地打开。
      [196, 233.08, 196].forEach((frequency, index) => tone(frequency, index * .13, .11, .04, "triangle"));
      tone(783.99, .4, .16, .035, "triangle");
      tone(1046.5, .46, .34, .03, "triangle");
    } else if (kind === "gift") {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((frequency, index) => {
        tone(frequency, index * .07, .8, .03, "triangle");
      });
    }
  }

  function setSound(enabled) {
    state.sound = !!enabled;
    soundBtn.setAttribute("aria-pressed", String(state.sound));
    soundBtn.querySelector("span").textContent = state.sound ? "声音" : "静音";
    if (state.runner) state.runner.syncSound();
  }

  function toggleSound() {
    setSound(!state.sound);
    if (state.sound) {
      ensureAudio();
      playChime("memory");
      resumeMusic();
    } else {
      stopMusic();
    }
  }

  let toastTimer = 0;
  function showToast(message, duration = 2600) {
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), duration);
  }

  function changeZoom(delta) {
    state.zoom = clamp(Math.round((state.zoom + delta) * 20) / 20, .75, 1.25);
    zoomValue.textContent = `${Math.round(state.zoom * 100)}%`;
  }

  // ————— 开场前奏：先是屋外雪夜的小屋（大雪纷飞，顺便给角色贴纸留出加载时间）→ 镜头推入窗内小屋
  // → 镜头再推向窗外夜空 → 圣诞老人和驯鹿划过夜空 → 聚到一颗星 → 柔和衔接开场页 —————
  const PRELUDE_OUTSIDE = 2.35;        // 屋外雪夜镜头时长（末尾约 0.5 秒与屋内镜头交叠淡入）
  const PRELUDE_SKY_OFFSET = 3.4;      // 入屋后，镜头推向窗外天空的时长
  // 角色贴纸还没下载好时，前奏时钟推进到入屋后 1.7 秒就停住等待（之后等贴纸就绪再继续）。
  const PRELUDE_ROOM_HOLD = 1.7;
  const PRELUDE_FLY_START = .3;
  const PRELUDE_FLY_END = 3.9;
  const PRELUDE_DURATION = 7.4 + PRELUDE_SKY_OFFSET + PRELUDE_OUTSIDE;
  const PRELUDE_RING_TIMES = [5.0, 5.7, 6.35].map(value => value + PRELUDE_SKY_OFFSET + PRELUDE_OUTSIDE);
  const preludeCanvas = $("#preludeCanvas");
  const preludeCtx = preludeCanvas.getContext("2d");
  const preludeRandom = mulberry32(241226);
  const PRELUDE_SKY = {
    top: [[4, 15, 28], [3, 24, 21]],
    mid: [[8, 38, 52], [8, 52, 44]],
    low: [[10, 46, 50], [9, 56, 46]]
  };
  const mixRgb = (from, to, amount) =>
    `rgb(${Math.round(lerp(from[0], to[0], amount))},${Math.round(lerp(from[1], to[1], amount))},${Math.round(lerp(from[2], to[2], amount))})`;

  const preludeState = {
    active: false,
    frameId: 0,
    startTime: 0,
    lastTime: 0,
    clock: 0,
    friendReady: false,
    friendFailed: false,
    trailAcc: 0,
    sparkAcc: 0,
    trailCount: 0,
    ringIndex: 0,
    snow: [],
    outsideSnow: [],
    friendSprite: null,
    trail: [],
    sparks: [],
    rings: [],
    stars: [],
    santa: null,
    santaSprite: null,
    moonSprite: null,
    lights: [
      [.12, .806], [.17, .8], [.21, .806], [.26, .8], [.33, .794],
      [.58, .832], [.63, .826], [.68, .832], [.86, .774], [.9, .77]
    ]
  };

  function preludeStarY() {
    return view.height * (view.width <= 700 ? .05 : .07) + 23;
  }

  function buildPreludeStars() {
    const count = view.width < 700 ? 210 : 340;
    preludeState.stars = Array.from({ length: count }, () => ({
      x: preludeRandom(),
      y: preludeRandom(),
      size: .7 + Math.pow(preludeRandom(), 2.2) * 2.5,
      alpha: .32 + preludeRandom() * .62,
      twinkle: .6 + preludeRandom() * 2.6,
      phase: preludeRandom() * TAU,
      depth: .3 + preludeRandom() * .7,
      warm: preludeRandom() > .76
    }));
  }

  // 雪橇 + 圣诞老人 + 两只驯鹿：按 1.5 倍分辨率一次性画进离屏精灵（逻辑坐标 640×300），动画里只做 drawImage。
  function createPreludeSantaSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = 960;
    sprite.height = 450;
    const c = sprite.getContext("2d");
    c.scale(1.5, 1.5);
    const ink = "#05111a";
    const gold = "#f2cc82";
    const goldBright = "#ffe9b6";
    c.lineCap = "round";
    c.lineJoin = "round";

    const roundBox = (x, y, w, h, r) => {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    };
    const star4 = (x, y, r, rotation = 0) => {
      c.save();
      c.translate(x, y);
      c.rotate(rotation);
      c.beginPath();
      c.moveTo(0, -r);
      c.quadraticCurveTo(r * .22, -r * .22, r * .72, 0);
      c.quadraticCurveTo(r * .22, r * .22, 0, r);
      c.quadraticCurveTo(-r * .22, r * .22, -r * .72, 0);
      c.quadraticCurveTo(-r * .22, -r * .22, 0, -r);
      c.fill();
      c.restore();
    };

    // ———————————— 驯鹿 ————————————
    const drawReindeer = (ox, oy, s, lead) => {
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      c.fillStyle = ink;
      c.strokeStyle = ink;

      // 身体、脖子、头（剪影，带一点暖色轮廓光）
      c.save();
      c.shadowColor = "rgba(255,214,140,.5)";
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(-64, 4);
      c.bezierCurveTo(-68, -18, -44, -31, -10, -29);
      c.bezierCurveTo(16, -28, 40, -25, 54, -14);
      c.bezierCurveTo(66, -4, 63, 15, 48, 21);
      c.bezierCurveTo(28, 29, -22, 29, -48, 23);
      c.bezierCurveTo(-62, 17, -66, 11, -64, 4);
      c.fill();
      c.beginPath();
      c.moveTo(28, -22);
      c.bezierCurveTo(44, -42, 64, -60, 82, -72);
      c.lineTo(100, -54);
      c.bezierCurveTo(84, -42, 66, -18, 54, -2);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(78, -74);
      c.bezierCurveTo(86, -86, 104, -88, 113, -80);
      c.bezierCurveTo(124, -76, 136, -68, 138, -59);
      c.bezierCurveTo(138, -52, 130, -50, 121, -52);
      c.bezierCurveTo(110, -54, 100, -55, 90, -60);
      c.bezierCurveTo(82, -64, 76, -68, 78, -74);
      c.fill();
      c.restore();
      // 耳朵
      c.beginPath();
      c.ellipse(82, -86, 11, 4.8, -.85, 0, TAU);
      c.fill();

      // 四肢：上段粗、下段细，金色小蹄
      const leg = (x1, y1, cx1, cy1, x2, y2, cx2, cy2, x3, y3) => {
        c.strokeStyle = ink;
        c.lineWidth = 11;
        c.beginPath();
        c.moveTo(x1, y1);
        c.quadraticCurveTo(cx1, cy1, x2, y2);
        c.stroke();
        c.lineWidth = 6.6;
        c.beginPath();
        c.moveTo(x2, y2);
        c.quadraticCurveTo(cx2, cy2, x3, y3);
        c.stroke();
        c.fillStyle = "#d9b26c";
        c.beginPath();
        c.ellipse(x3, y3, 5.4, 3.8, Math.atan2(y3 - y2, x3 - x2), 0, TAU);
        c.fill();
      };
      leg(44, 8, 66, 12, 78, 22, 92, 24, 108, 17);
      leg(36, 13, 52, 22, 60, 31, 74, 36, 88, 36);
      leg(-38, 12, -58, 10, -76, 18, -92, 20, -108, 12);
      leg(-48, 13, -64, 24, -74, 32, -88, 38, -102, 36);

      // 尾巴
      c.fillStyle = ink;
      c.beginPath();
      c.moveTo(-60, -16);
      c.bezierCurveTo(-76, -26, -90, -18, -82, -6);
      c.bezierCurveTo(-74, -2, -64, 0, -56, 0);
      c.closePath();
      c.fill();

      // 背部与头顶的暖色轮廓高光
      c.strokeStyle = "rgba(255,222,160,.52)";
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-58, -14);
      c.bezierCurveTo(-40, -26, -14, -28, 16, -26);
      c.bezierCurveTo(34, -25, 48, -22, 56, -14);
      c.stroke();
      c.beginPath();
      c.moveTo(82, -80);
      c.bezierCurveTo(92, -85, 102, -85, 110, -80);
      c.stroke();
      c.beginPath();
      c.moveTo(46, -36);
      c.bezierCurveTo(58, -50, 70, -62, 84, -72);
      c.stroke();

      // 鹿角：前后各一支，前支更亮
      const antler = (bx, by, dir, color, width) => {
        c.strokeStyle = color;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(bx, by);
        c.bezierCurveTo(bx + dir * 2, by - 16, bx + dir * 10, by - 34, bx + dir * 24, by - 48);
        c.stroke();
        c.beginPath();
        c.moveTo(bx + dir * 1, by - 12);
        c.quadraticCurveTo(bx + dir * 14, by - 18, bx + dir * 24, by - 30);
        c.stroke();
        c.beginPath();
        c.moveTo(bx + dir * 6, by - 22);
        c.lineTo(bx - dir * 8, by - 38);
        c.stroke();
        c.beginPath();
        c.moveTo(bx + dir * 14, by - 36);
        c.quadraticCurveTo(bx + dir * 26, by - 40, bx + dir * 34, by - 52);
        c.stroke();
      };
      antler(84, -82, -1, "rgba(222,182,112,.85)", 4);
      antler(90, -80, 1, "#f6d692", 4.4);

      // 挽具：颈圈、小铃铛、肚带
      c.strokeStyle = "rgba(242,205,130,.78)";
      c.lineWidth = 2.8;
      c.beginPath();
      c.moveTo(44, -26);
      c.quadraticCurveTo(58, -10, 56, 8);
      c.stroke();
      c.beginPath();
      c.moveTo(-6, -29);
      c.quadraticCurveTo(2, 0, -2, 26);
      c.stroke();
      c.fillStyle = "#f6d692";
      star4(-4, 2, 4.2, .3);
      c.beginPath();
      c.arc(53, 10, 5, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(120,84,30,.75)";
      c.beginPath();
      c.arc(53, 11.5, 1.5, 0, TAU);
      c.fill();

      // 两只驯鹿都有眼睛和红鼻子（纯红色，不发光）
      c.fillStyle = "rgba(255,238,204,.92)";
      c.beginPath();
      c.arc(100, -72, 1.9, 0, TAU);
      c.fill();
      c.fillStyle = "#e5483a";
      c.beginPath();
      c.arc(130, -58, 5.2, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,196,176,.7)";
      c.beginPath();
      c.arc(128.4, -59.6, 1.5, 0, TAU);
      c.fill();
      c.restore();
    };

    // ———————————— 缰绳（先画，接头被雪橇和鹿身压住）————————————
    c.strokeStyle = "rgba(242,205,130,.62)";
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(250, 104);
    c.bezierCurveTo(300, 94, 340, 96, 388, 112);
    c.stroke();
    c.beginPath();
    c.moveTo(390, 112);
    c.bezierCurveTo(440, 104, 480, 100, 529, 103);
    c.stroke();

    drawReindeer(346, 126, .78, false);
    drawReindeer(484, 120, .9, true);

    // ———————————— 礼物袋与礼物盒 ————————————
    c.fillStyle = "#8a5a35";
    c.beginPath();
    c.moveTo(94, 132);
    c.bezierCurveTo(74, 108, 84, 68, 118, 62);
    c.bezierCurveTo(148, 58, 166, 80, 160, 122);
    c.bezierCurveTo(150, 138, 108, 140, 94, 132);
    c.fill();
    c.fillStyle = "rgba(222,170,104,.32)";
    c.beginPath();
    c.ellipse(116, 92, 18, 26, -.32, 0, TAU);
    c.fill();
    // 补丁
    c.save();
    c.translate(138, 102);
    c.rotate(.16);
    c.fillStyle = "#a9714a";
    c.fillRect(-8, -7, 16, 14);
    c.strokeStyle = "rgba(60,35,18,.45)";
    c.lineWidth = 1.2;
    c.setLineDash([2.4, 2]);
    c.strokeRect(-6, -5, 12, 10);
    c.restore();
    // 袋口绳结
    c.fillStyle = "#caa25f";
    c.beginPath();
    c.ellipse(124, 63, 14, 6.5, -.2, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(120,84,30,.6)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(112, 68);
    c.quadraticCurveTo(104, 74, 98, 70);
    c.stroke();
    // 从袋口探出的礼物盒
    c.save();
    c.translate(102, 50);
    c.rotate(-.26);
    c.fillStyle = "#c14a44";
    roundBox(-17, -12, 34, 25, 2.5);
    c.fill();
    c.fillStyle = "rgba(255,255,255,.18)";
    c.fillRect(-17, -12, 34, 7);
    c.fillStyle = gold;
    c.fillRect(-3.4, -12, 6.8, 25);
    c.fillRect(-17, -2.4, 34, 5.2);
    c.beginPath();
    c.ellipse(-4.6, -14, 4.6, 3, -.5, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(4.6, -14, 4.6, 3, .5, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(0, -13, 2.4, 0, TAU);
    c.fill();
    c.restore();

    // ———————————— 圣诞老人 ————————————
    // 绿围巾向后飘起（呼应页面绿色）
    c.fillStyle = "#2f7f62";
    c.beginPath();
    c.moveTo(180, 66);
    c.bezierCurveTo(158, 62, 134, 56, 106, 46);
    c.bezierCurveTo(99, 44, 98, 53, 106, 57);
    c.bezierCurveTo(130, 67, 156, 74, 178, 78);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(176, 72);
    c.bezierCurveTo(156, 76, 136, 78, 116, 74);
    c.bezierCurveTo(109, 73, 109, 82, 117, 84);
    c.bezierCurveTo(140, 89, 162, 87, 180, 83);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(255,236,196,.45)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(172, 62);
    c.bezierCurveTo(152, 58, 132, 52, 112, 45);
    c.stroke();
    // 红外套
    c.fillStyle = "#bd3d36";
    c.beginPath();
    c.moveTo(142, 96);
    c.bezierCurveTo(148, 72, 188, 66, 204, 84);
    c.bezierCurveTo(216, 100, 218, 130, 214, 156);
    c.bezierCurveTo(184, 164, 152, 160, 136, 146);
    c.bezierCurveTo(134, 126, 136, 108, 142, 96);
    c.fill();
    // 下摆白毛边
    c.fillStyle = "#f6efe1";
    roundBox(136, 138, 80, 13, 6.5);
    c.fill();
    // 腰带 + 金扣
    c.fillStyle = "#2a1a17";
    c.beginPath();
    c.moveTo(136, 116);
    c.quadraticCurveTo(176, 128, 217, 116);
    c.lineTo(217, 131);
    c.quadraticCurveTo(176, 143, 135, 131);
    c.closePath();
    c.fill();
    c.fillStyle = gold;
    roundBox(174, 120, 17, 14, 2.5);
    c.fill();
    c.fillStyle = "#2a1a17";
    c.fillRect(178.5, 124, 8, 6);
    c.fillStyle = goldBright;
    c.fillRect(175.5, 121.5, 14, 2);

    // 头部
    const hx = 192;
    const hy = 54;
    c.fillStyle = "#f7f1e4";
    c.beginPath();
    c.ellipse(176, 82, 20, 11, -.25, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(196, 78, 15, 9, .12, 0, TAU);
    c.fill();
    c.fillStyle = "#f6cda6";
    c.beginPath();
    c.arc(hx, hy, 15.5, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(228,108,88,.5)";
    c.beginPath();
    c.arc(hx + 5, hy + 4.5, 4.4, 0, TAU);
    c.fill();
    c.fillStyle = "#e8a07e";
    c.beginPath();
    c.arc(hx + 13, hy + 3, 3.4, 0, TAU);
    c.fill();
    c.fillStyle = "#2c1d17";
    c.beginPath();
    c.arc(hx + 6.5, hy - 1, 1.9, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,255,255,.85)";
    c.beginPath();
    c.arc(hx + 7.1, hy - 1.7, .7, 0, TAU);
    c.fill();
    c.strokeStyle = "#f8f2e6";
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(hx + 1, hy - 7);
    c.quadraticCurveTo(hx + 7, hy - 9.5, hx + 12, hy - 6.5);
    c.stroke();
    // 小胡子
    c.fillStyle = "#fbf7ee";
    c.beginPath();
    c.ellipse(hx + 9, hy + 8.5, 6, 3.2, .2, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(hx + 18, hy + 7.2, 4.4, 2.8, -.25, 0, TAU);
    c.fill();
    // 大胡子
    c.fillStyle = "#f9f3e7";
    c.beginPath();
    c.moveTo(hx - 15, hy + 4);
    c.bezierCurveTo(hx - 16, hy + 22, hx - 4, hy + 38, hx + 10, hy + 36);
    c.bezierCurveTo(hx + 24, hy + 34, hx + 32, hy + 18, hx + 22, hy + 6);
    c.bezierCurveTo(hx + 14, hy + 14, hx + 2, hy + 14, hx - 4, hy + 8);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(196,184,160,.45)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(hx - 4, hy + 20);
    c.quadraticCurveTo(hx + 2, hy + 28, hx + 10, hy + 30);
    c.stroke();
    c.beginPath();
    c.moveTo(hx + 8, hy + 16);
    c.quadraticCurveTo(hx + 14, hy + 24, hx + 20, hy + 24);
    c.stroke();
    // 红帽子 + 白帽檐 + 绒球
    c.fillStyle = "#c8453c";
    c.beginPath();
    c.moveTo(hx - 20, hy - 5);
    c.bezierCurveTo(hx - 16, hy - 30, hx + 12, hy - 42, hx + 34, hy - 26);
    c.bezierCurveTo(hx + 42, hy - 20, hx + 46, hy - 12, hx + 47, hy - 7);
    c.bezierCurveTo(hx + 30, hy - 15, hx + 4, hy - 17, hx - 20, hy - 5);
    c.fill();
    c.strokeStyle = "rgba(120,28,24,.4)";
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(hx + 6, hy - 30);
    c.quadraticCurveTo(hx + 22, hy - 26, hx + 34, hy - 14);
    c.stroke();
    c.fillStyle = "#f9f3e7";
    c.beginPath();
    c.ellipse(hx - 3, hy - 7.5, 22, 6.8, -.14, 0, TAU);
    c.fill();
    c.fillStyle = "#fbf7ee";
    c.beginPath();
    c.arc(hx + 49, hy - 5, 7, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,255,255,.85)";
    c.beginPath();
    c.arc(hx + 47, hy - 7, 2.4, 0, TAU);
    c.fill();

    // ———————————— 雪橇（盖住圣诞老人下半身）————————————
    const bodyGrad = c.createLinearGradient(0, 68, 0, 178);
    bodyGrad.addColorStop(0, "#173a4f");
    bodyGrad.addColorStop(.45, "#0d2739");
    bodyGrad.addColorStop(1, "#081a27");
    c.save();
    c.shadowColor = "rgba(255,214,140,.4)";
    c.shadowBlur = 8;
    c.fillStyle = bodyGrad;
    c.beginPath();
    c.moveTo(54, 118);
    c.bezierCurveTo(46, 92, 64, 68, 90, 72);
    c.bezierCurveTo(104, 74, 108, 86, 100, 96);
    c.bezierCurveTo(122, 110, 160, 114, 198, 106);
    c.quadraticCurveTo(222, 100, 232, 86);
    c.quadraticCurveTo(252, 88, 246, 114);
    c.lineTo(238, 164);
    c.quadraticCurveTo(164, 180, 88, 166);
    c.quadraticCurveTo(60, 152, 54, 118);
    c.fill();
    c.restore();
    // 雪橇金饰线
    c.strokeStyle = "rgba(242,205,130,.85)";
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(60, 114);
    c.bezierCurveTo(54, 92, 68, 74, 88, 76);
    c.stroke();
    c.beginPath();
    c.moveTo(70, 124);
    c.quadraticCurveTo(152, 146, 240, 126);
    c.stroke();
    c.strokeStyle = "rgba(242,205,130,.4)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(86, 142);
    c.quadraticCurveTo(154, 162, 234, 144);
    c.stroke();
    c.fillStyle = gold;
    star4(112, 132, 4.6, .2);
    star4(152, 137, 3.6, 0);
    star4(194, 133, 4.4, .35);
    // 车头、车尾卷饰
    c.strokeStyle = gold;
    c.lineWidth = 2.4;
    c.beginPath();
    c.arc(238, 102, 7, -.4, 4.4);
    c.stroke();
    c.beginPath();
    c.arc(82, 88, 8, -.8, 4.6);
    c.stroke();

    // 车头小提灯
    c.strokeStyle = "rgba(242,205,130,.8)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(246, 108);
    c.quadraticCurveTo(254, 110, 257, 120);
    c.stroke();
    c.save();
    c.shadowColor = "rgba(255,204,110,.95)";
    c.shadowBlur = 12;
    c.fillStyle = "#ffdf9a";
    roundBox(251, 120, 13, 17, 3.5);
    c.fill();
    c.restore();
    c.fillStyle = "#fff6d8";
    roundBox(254.5, 123.5, 6, 10, 2.5);
    c.fill();
    c.fillStyle = "#8a6428";
    c.fillRect(250, 118.5, 15, 3);
    c.fillRect(250.5, 136.5, 14, 3);

    // 滑橇（金属渐变）+ 支架
    const runnerGrad = c.createLinearGradient(56, 176, 268, 148);
    runnerGrad.addColorStop(0, "#d9ab5c");
    runnerGrad.addColorStop(.45, "#ffe2a2");
    runnerGrad.addColorStop(1, "#c38f44");
    c.strokeStyle = runnerGrad;
    c.lineWidth = 5.6;
    c.beginPath();
    c.moveTo(56, 178);
    c.bezierCurveTo(120, 200, 206, 196, 252, 176);
    c.quadraticCurveTo(276, 164, 264, 142);
    c.quadraticCurveTo(252, 128, 238, 140);
    c.stroke();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(96, 162);
    c.lineTo(100, 186);
    c.stroke();
    c.beginPath();
    c.moveTo(206, 162);
    c.lineTo(214, 186);
    c.stroke();
    c.fillStyle = goldBright;
    c.beginPath();
    c.arc(100, 186, 3.2, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(214, 186, 3.2, 0, TAU);
    c.fill();

    // 手臂、白袖口、红手套（搭在雪橇前沿，拉着缰绳）
    c.strokeStyle = "#bd3d36";
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(200, 90);
    c.quadraticCurveTo(224, 85, 241, 97);
    c.stroke();
    c.strokeStyle = "#f7f1e4";
    c.lineWidth = 15;
    c.beginPath();
    c.moveTo(237, 94);
    c.lineTo(243, 98);
    c.stroke();
    c.fillStyle = "#c8453c";
    c.beginPath();
    c.arc(249, 102, 8.4, 0, TAU);
    c.fill();
    c.beginPath();
    c.arc(246, 95, 4.4, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(255,214,190,.5)";
    c.beginPath();
    c.arc(247, 99.5, 2.2, 0, TAU);
    c.fill();

    return sprite;
  }

  function createPreludeMoonSprite() {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 220;
    const c = sprite.getContext("2d");
    const glow = c.createRadialGradient(110, 110, 0, 110, 110, 110);
    glow.addColorStop(0, "rgba(240,246,255,.5)");
    glow.addColorStop(.24, "rgba(198,224,250,.22)");
    glow.addColorStop(.58, "rgba(140,190,230,.07)");
    glow.addColorStop(1, "rgba(140,190,230,0)");
    c.fillStyle = glow;
    c.fillRect(0, 0, 220, 220);
    c.fillStyle = "#eef4fa";
    c.beginPath();
    c.arc(110, 110, 34, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(196,214,232,.42)";
    [[98, 100, 7], [122, 118, 5], [112, 92, 4], [104, 124, 3.5]].forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    });
    return sprite;
  }

  function drawPreludeStar(c, x, y, core, glowRadius, flare, alpha, time) {
    c.save();
    c.globalCompositeOperation = "lighter";
    c.globalAlpha = clamp(alpha, 0, 1);
    const glow = c.createRadialGradient(x, y, 0, x, y, glowRadius);
    glow.addColorStop(0, "rgba(255,251,234,1)");
    glow.addColorStop(.12, "rgba(255,234,176,.94)");
    glow.addColorStop(.34, "rgba(250,198,96,.42)");
    glow.addColorStop(.68, "rgba(238,170,70,.11)");
    glow.addColorStop(1, "rgba(238,170,70,0)");
    c.fillStyle = glow;
    c.beginPath();
    c.arc(x, y, glowRadius, 0, TAU);
    c.fill();
    if (flare > .02) {
      const long = glowRadius * 1.22 * flare;
      const short = glowRadius * .5 * flare;
      const breathe = .92 + .08 * Math.sin(time * 5.4);
      const ray = (length, angle, width) => {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        const grad = c.createLinearGradient(0, -length, 0, length);
        grad.addColorStop(0, "rgba(255,240,200,0)");
        grad.addColorStop(.5, "rgba(255,247,222,.95)");
        grad.addColorStop(1, "rgba(255,240,200,0)");
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(0, -length * breathe);
        c.quadraticCurveTo(width, 0, 0, length * breathe);
        c.quadraticCurveTo(-width, 0, 0, -length * breathe);
        c.fill();
        c.restore();
      };
      ray(long, 0, Math.max(1.3, long * .05));
      ray(long * .94, Math.PI / 2, Math.max(1.3, long * .05));
      ray(short * .85, Math.PI / 4, Math.max(.8, short * .035));
      ray(short * .85, -Math.PI / 4, Math.max(.8, short * .035));
    }
    c.fillStyle = "rgba(255,253,244,.98)";
    c.beginPath();
    c.arc(x, y, Math.max(1, core), 0, TAU);
    c.fill();
    c.restore();
  }

  // 四角星形闪光：清晰的尖芒，而不是模糊光斑。
  function drawPreludeSparkle(c, x, y, size, rotation, alpha, fill) {
    c.save();
    c.translate(x, y);
    c.rotate(rotation);
    c.globalAlpha = clamp(alpha, 0, 1);
    c.fillStyle = fill;
    const ray = (length, width) => {
      c.beginPath();
      c.moveTo(0, -length);
      c.quadraticCurveTo(width, 0, 0, length);
      c.quadraticCurveTo(-width, 0, 0, -length);
      c.fill();
    };
    ray(size, size * .17);
    c.rotate(Math.PI / 2);
    ray(size * .62, size * .15);
    c.rotate(-Math.PI / 4);
    ray(size * .34, size * .1);
    c.restore();
  }

  function updateAndDrawPreludeSanta(c, t, dt, W, H) {
    const flying = t >= PRELUDE_FLY_START && t <= PRELUDE_FLY_END;
    if (flying) {
      const p = (t - PRELUDE_FLY_START) / (PRELUDE_FLY_END - PRELUDE_FLY_START);
      const spriteW = W < 700 ? Math.min(W * .92, 360) : Math.min(W * .42, 560);
      const unit = spriteW / 360;
      const scale = (spriteW / 640) * (.94 + p * .14);
      const startX = -spriteW * .6;
      const endX = W + spriteW * .6;
      const x = lerp(startX, endX, p);
      const y = H * .43 - Math.sin(p * Math.PI) * H * .12 + Math.sin(t * 2.3) * 4.5;
      const travel = endX - startX;
      const slope = (-Math.cos(p * Math.PI) * Math.PI * H * .12 + Math.cos(t * 2.3) * 4.5 * 3.6) / travel;
      const angle = Math.atan2(slope, 1) * .9 + Math.sin(t * 2.8) * .028;
      preludeState.santa = { x, y, angle, scale };
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);

      // 零零散散的金粉尾迹：不拖连续光带，而是在雪橇身后不规则地洒落大小不一的星芒与小光点。
      const spineX = x + (-252 * cos - 6 * sin) * scale;
      const spineY = y + (-252 * sin + 6 * cos) * scale;
      preludeState.trailAcc += dt;
      while (preludeState.trailAcc >= .07) {
        preludeState.trailAcc -= .07;
        const emit = preludeState.trailCount++;
        if (emit % 11 === 5) continue;
        const kind = emit % 12 === 7 ? 2 : emit % 3 === 0 ? 0 : 1;
        const spread = (preludeRandom() - .5) * (kind === 0 ? 82 : 58) * unit;
        const back = preludeRandom() * 52 * unit;
        preludeState.trail.push({
          x: spineX - cos * (8 + back) * unit - sin * spread,
          y: spineY - sin * (8 + back) * unit + cos * spread + 6 + preludeRandom() * 14 * unit,
          vx: -cos * (8 + preludeRandom() * 26) - 4 + (preludeRandom() - .5) * 16,
          vy: -sin * (6 + preludeRandom() * 16) + 4 + preludeRandom() * 16,
          age: 0,
          life: kind === 2 ? .5 + preludeRandom() * .3 : kind === 0 ? 1.0 + preludeRandom() * 1.0 : .9 + preludeRandom() * 1.1,
          size: kind === 0 ? (4.5 + preludeRandom() * 10) * unit : kind === 2 ? (18 + preludeRandom() * 12) * unit : 1.3 + preludeRandom() * 1.6,
          rot: preludeRandom() * Math.PI,
          spin: (preludeRandom() - .5) * 2.6,
          color: preludeRandom() < .45 ? 0 : (preludeRandom() < .5 ? 1 : 2),
          kind
        });
      }
    }

    c.save();
    c.globalCompositeOperation = "lighter";
    // 柔光球（少量氛围）
    for (const s of preludeState.trail) {
      s.age += dt;
      if (s.kind !== 2 || s.age >= s.life) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const k = s.age / s.life;
      c.globalAlpha = Math.max(0, (1 - k) * .26);
      const size = s.size * (1 + k * .7);
      c.drawImage(getOrbSprite(), s.x - size / 2, s.y - size / 2, size, size);
    }
    c.restore();

    // 清晰的星芒与金粉小点
    c.save();
    c.globalCompositeOperation = "lighter";
    const sparkleColors = ["#fff6dc", "#ffe1a0", "#ffd27c"];
    for (let i = preludeState.trail.length - 1; i >= 0; i -= 1) {
      const s = preludeState.trail[i];
      if (s.age >= s.life) {
        preludeState.trail[i] = preludeState.trail[preludeState.trail.length - 1];
        preludeState.trail.pop();
        continue;
      }
      if (s.kind === 2) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= .992;
      s.vy = s.vy * .992 + 8 * dt;
      const k = s.age / s.life;
      if (s.kind === 0) {
        const twinkle = .72 + .28 * Math.sin(s.age * 9 + s.rot * 5);
        drawPreludeSparkle(c, s.x, s.y, s.size * (1 - k * .35) * twinkle, s.rot + s.age * s.spin, Math.pow(1 - k, 1.1), sparkleColors[s.color]);
      } else {
        c.globalAlpha = clamp(Math.pow(1 - k, 1.1), 0, 1);
        c.fillStyle = s.color === 0 ? "#fff4d6" : (s.color === 1 ? "#ffd98e" : "#ffecbc");
        c.beginPath();
        c.arc(s.x, s.y, s.size * (1 - k * .3), 0, TAU);
        c.fill();
      }
    }
    c.restore();

    if (flying && preludeState.santa) {
      const { x, y, angle, scale } = preludeState.santa;
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.drawImage(preludeState.santaSprite, -320 * scale, -150 * scale, 640 * scale, 300 * scale);
      c.restore();
    }
  }

  function buildPreludeSnow() {
    const count = view.width < 700 ? 60 : 100;
    preludeState.snow = Array.from({ length: count }, () => ({
      x: preludeRandom(),
      y: preludeRandom(),
      r: 1.2 + preludeRandom() * 2.4,
      speed: .04 + preludeRandom() * .085,
      sway: .6 + preludeRandom() * 1.6,
      phase: preludeRandom() * TAU
    }));
  }

  // 开头场景：更精致的小屋——墙纸、护墙板、花环、暖灯串、带雪窗台、褶皱窗帘、地板灯光、立体礼物盒。
  function drawPreludeRoom(c, t, ambientT, W, H) {
    const camP = smoothstep(1.85, 3.42, t);
    // 从屋外推进窗内时，屋内画面由近及远淡入；镜头从贴近窗边的放大视角回拉到全景
    const alpha = smoothstep(0, .46, t) * (1 - smoothstep(2.9, 3.42, t));
    if (alpha <= .01) return;
    const wx0 = W * .42;
    const wx1 = W * .985;
    const wy0 = H * .105;
    const wy1 = H * .615;
    const wcx = (wx0 + wx1) / 2;
    const wcy = (wy0 + wy1) / 2;
    const zoom = 1 + Math.pow(1 - smoothstep(0, .6, t), 2) * 1.45 + smoothstep(0, 1.85, t) * .05 + Math.pow(camP, 2.4) * 5.6;
    const floorY = H * .775;

    c.save();
    c.globalAlpha = clamp(alpha, 0, 1);
    c.translate(wcx, wcy);
    c.scale(zoom, zoom);
    c.translate(-wcx, -wcy);

    // —— 墙面（用 evenodd 挖出窗洞，露出后面的夜空）——
    c.save();
    c.beginPath();
    c.rect(0, 0, W, H);
    c.rect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    c.clip("evenodd");
    const wallGrad = c.createLinearGradient(0, 0, 0, H);
    wallGrad.addColorStop(0, "#1a4c42");
    wallGrad.addColorStop(.55, "#113630");
    wallGrad.addColorStop(1, "#0a2622");
    c.fillStyle = wallGrad;
    c.fillRect(0, 0, W, H);
    // 墙纸竖条 + 菱形暗纹
    c.fillStyle = "rgba(255,236,190,.045)";
    for (let x = 8; x < W; x += 36) c.fillRect(x, 0, 13, H);
    c.fillStyle = "rgba(255,236,190,.05)";
    for (let x = 26; x < W; x += 72) {
      for (let y = 34; y < H * .68; y += 72) {
        c.save();
        c.translate(x, y);
        c.rotate(Math.PI / 4);
        c.fillRect(-4, -4, 8, 8);
        c.restore();
      }
    }
    // 顶部阴影、墙上柔和暖光
    const wallGlow = c.createRadialGradient(W * .22, H * .16, 0, W * .22, H * .16, W * .45);
    wallGlow.addColorStop(0, "rgba(255,206,120,.16)");
    wallGlow.addColorStop(1, "rgba(255,206,120,0)");
    c.fillStyle = wallGlow;
    c.fillRect(0, 0, W, H);
    // 护墙板、腰线与踢脚线
    const wainTop = H * .69;
    const wainGrad = c.createLinearGradient(0, wainTop, 0, floorY);
    wainGrad.addColorStop(0, "#0d2f2a");
    wainGrad.addColorStop(1, "#08211e");
    c.fillStyle = wainGrad;
    c.fillRect(0, wainTop, W, floorY - wainTop);
    c.fillStyle = "rgba(255,226,170,.14)";
    c.fillRect(0, wainTop, W, 2.5);
    c.fillStyle = "rgba(255,226,170,.06)";
    for (let x = 14; x < W; x += 62) {
      c.fillRect(x, wainTop + 10, 2, floorY - wainTop - 24);
      c.fillRect(x + 44, wainTop + 10, 2, floorY - wainTop - 24);
    }
    c.fillStyle = "rgba(255,226,170,.08)";
    c.fillRect(0, wainTop + 10, W, 1.5);
    c.fillStyle = "#061a17";
    c.fillRect(0, floorY - 11, W, 11);
    c.fillStyle = "rgba(255,226,170,.12)";
    c.fillRect(0, floorY - 12, W, 1.5);
    c.restore();

    // —— 地板 ——
    c.fillStyle = "#3f2819";
    c.fillRect(0, floorY, W, H - floorY);
    const floorGrad = c.createLinearGradient(0, floorY, 0, H);
    floorGrad.addColorStop(0, "#472d1c");
    floorGrad.addColorStop(1, "#1b0f09");
    c.fillStyle = floorGrad;
    c.fillRect(0, floorY, W, H - floorY);
    c.strokeStyle = "rgba(0,0,0,.34)";
    c.lineWidth = 2;
    [.825, .89, .95].forEach(f => {
      c.beginPath();
      c.moveTo(0, H * f);
      c.lineTo(W, H * f);
      c.stroke();
    });
    c.strokeStyle = "rgba(255,220,170,.06)";
    [.83, .895, .955].forEach(f => {
      c.beginPath();
      c.moveTo(0, H * f);
      c.lineTo(W, H * f);
      c.stroke();
    });
    // 木地板拼缝
    c.strokeStyle = "rgba(0,0,0,.28)";
    c.lineWidth = 1.6;
    const rowH = H * .055;
    for (let row = 0; row < 5; row += 1) {
      const y0 = floorY + row * rowH * .92 + 6;
      for (let x = (row % 2) * W * .12 - W * .06; x < W; x += W * .24) {
        c.beginPath();
        c.moveTo(x + row * 14, y0);
        c.lineTo(x + row * 14 - 8, y0 + rowH * .92);
        c.stroke();
      }
    }
    // 窗光落在地板上的光斑
    const pool = c.createRadialGradient(W * .68, H * .92, 0, W * .68, H * .92, W * .42);
    pool.addColorStop(0, "rgba(150,200,230,.13)");
    pool.addColorStop(1, "rgba(150,200,230,0)");
    c.fillStyle = pool;
    c.fillRect(0, floorY, W, H - floorY);
    // 有花纹的圆地毯
    c.save();
    c.beginPath();
    c.ellipse(W * .3, H * .895, W * .35, H * .058, 0, 0, TAU);
    c.fillStyle = "#8f332f";
    c.fill();
    c.strokeStyle = "rgba(244,206,130,.5)";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(W * .3, H * .895, W * .3, H * .048, 0, 0, TAU);
    c.stroke();
    c.strokeStyle = "rgba(244,206,130,.24)";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(W * .3, H * .895, W * .245, H * .038, 0, 0, TAU);
    c.stroke();
    c.fillStyle = "rgba(244,206,130,.28)";
    for (let i = 0; i < 12; i += 1) {
      const a = i / 12 * TAU;
      c.save();
      c.translate(W * .3 + Math.cos(a) * W * .325, H * .895 + Math.sin(a) * H * .053);
      c.rotate(Math.PI / 4);
      c.fillRect(-2.4, -2.4, 4.8, 4.8);
      c.restore();
    }
    c.restore();

    // —— 墙上小相框与搁板（搁板上放着迷你圣诞树和小雪球）——
    const pfX = W * .055;
    const pfY = H * .29;
    const pfW = Math.min(W * .15, 130);
    const pfH = pfW * 1.15;
    c.fillStyle = "#8a6a3c";
    c.fillRect(pfX - 4, pfY - 4, pfW + 8, pfH + 8);
    c.fillStyle = "#caa46c";
    c.fillRect(pfX, pfY, pfW, pfH);
    c.fillStyle = "#0d2f3a";
    c.fillRect(pfX + pfW * .08, pfY + pfH * .08, pfW * .84, pfH * .84);
    c.fillStyle = "#1c5a4c";
    c.beginPath();
    c.moveTo(pfX + pfW * .5, pfY + pfH * .26);
    c.lineTo(pfX + pfW * .74, pfY + pfH * .72);
    c.lineTo(pfX + pfW * .26, pfY + pfH * .72);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,255,255,.7)";
    [[.4, .52], [.56, .6], [.46, .66], [.62, .5]].forEach(([u, v]) => {
      c.beginPath();
      c.arc(pfX + pfW * u, pfY + pfH * v, 1.8, 0, TAU);
      c.fill();
    });
    c.fillStyle = "#f4d48c";
    c.beginPath();
    c.arc(pfX + pfW * .5, pfY + pfH * .24, 3.6, 0, TAU);
    c.fill();
    // 搁板
    const shelfY = pfY + pfH + 12;
    c.fillStyle = "#2a1a10";
    c.fillRect(pfX - 12, shelfY + 5, pfW + 24, 4);
    c.fillStyle = "#7a5732";
    c.fillRect(pfX - 12, shelfY, pfW + 24, 5);
    // 搁板上的迷你圣诞树
    c.fillStyle = "#2c8a63";
    c.beginPath();
    c.moveTo(pfX + pfW * .28, shelfY - 30);
    c.lineTo(pfX + pfW * .46, shelfY);
    c.lineTo(pfX + pfW * .1, shelfY);
    c.closePath();
    c.fill();
    c.fillStyle = "#f4d48c";
    c.beginPath();
    c.arc(pfX + pfW * .28, shelfY - 32, 3, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(244,206,130,.8)";
    [[.24, -22], [.32, -14], [.2, -10], [.38, -8]].forEach(([u, dy]) => {
      c.beginPath();
      c.arc(pfX + pfW * u, shelfY + dy, 1.8, 0, TAU);
      c.fill();
    });
    // 搁板上的小雪球
    c.fillStyle = "rgba(180,220,240,.25)";
    c.beginPath();
    c.arc(pfX + pfW * .76, shelfY - 13, 14, 0, TAU);
    c.fill();
    c.fillStyle = "#dff0f8";
    c.beginPath();
    c.arc(pfX + pfW * .76, shelfY - 10, 5, 0, TAU);
    c.fill();
    c.fillStyle = "#8a6a3c";
    c.fillRect(pfX + pfW * .76 - 11, shelfY - 3, 22, 3.5);

    // —— 墙上的圣诞花环 ——
    const wreathX = wx0 * .5;
    const wreathY = H * .43;
    const wreathR = clamp(W * .085, 24, 60);
    c.save();
    c.translate(wreathX, wreathY);
    c.strokeStyle = "#1e6a4d";
    c.lineWidth = wreathR * .52;
    c.beginPath();
    c.arc(0, 0, wreathR, 0, TAU);
    c.stroke();
    c.strokeStyle = "#2f8c66";
    c.lineWidth = wreathR * .28;
    c.beginPath();
    c.arc(0, 0, wreathR, 0, TAU);
    c.stroke();
    // 叶子小枝
    const leaves = 14;
    for (let i = 0; i < leaves; i += 1) {
      const a = i / leaves * TAU + .2;
      c.save();
      c.translate(Math.cos(a) * wreathR, Math.sin(a) * wreathR);
      c.rotate(a + Math.PI / 2);
      c.fillStyle = i % 3 === 0 ? "#3fa375" : "#57b98a";
      c.beginPath();
      c.ellipse(0, 0, wreathR * .2, wreathR * .11, .6, 0, TAU);
      c.fill();
      c.restore();
    }
    // 红果
    [[-.5, -.75], [.55, -.65], [.8, .25], [-.7, .5], [.1, .9]].forEach(([ux, uy], i) => {
      c.fillStyle = i % 2 ? "#e0473f" : "#f0635a";
      c.beginPath();
      c.arc(ux * wreathR, uy * wreathR, Math.max(2.2, wreathR * .1), 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,220,200,.7)";
      c.beginPath();
      c.arc(ux * wreathR - 1, uy * wreathR - 1, Math.max(.7, wreathR * .03), 0, TAU);
      c.fill();
    });
    // 蝴蝶结
    const bowR = wreathR * .3;
    c.fillStyle = "#c53a34";
    c.beginPath();
    c.ellipse(-bowR * .85, wreathR * .9, bowR, bowR * .62, -.5, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(bowR * .85, wreathR * .9, bowR, bowR * .62, .5, 0, TAU);
    c.fill();
    c.beginPath();
    c.moveTo(-bowR * .4, wreathR * 1.0);
    c.lineTo(-bowR * .9, wreathR * 1.8);
    c.lineTo(-bowR * .1, wreathR * 1.45);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(bowR * .4, wreathR * 1.0);
    c.lineTo(bowR * .9, wreathR * 1.8);
    c.lineTo(bowR * .1, wreathR * 1.45);
    c.closePath();
    c.fill();
    c.fillStyle = "#e26a5e";
    c.beginPath();
    c.arc(0, wreathR * .92, bowR * .42, 0, TAU);
    c.fill();
    c.restore();

    // —— 一串暖色小灯 ——
    const lightA = [-10, H * .11];
    const lightC = [W * .19, H * .2];
    const lightB = [W * .415, H * .07];
    const qPoint = u => [
      (1 - u) * (1 - u) * lightA[0] + 2 * (1 - u) * u * lightC[0] + u * u * lightB[0],
      (1 - u) * (1 - u) * lightA[1] + 2 * (1 - u) * u * lightC[1] + u * u * lightB[1]
    ];
    c.strokeStyle = "rgba(16,14,10,.8)";
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(lightA[0], lightA[1]);
    c.quadraticCurveTo(lightC[0], lightC[1], lightB[0], lightB[1]);
    c.stroke();
    const bulbColors = ["#ffd98a", "#ffb46a", "#ffe7b0", "#ff9d7a", "#ffd98a", "#ffc27a"];
    for (let i = 0; i < 6; i += 1) {
      const [bx, by] = qPoint(.12 + i * .15);
      const flick = .75 + .25 * Math.sin(ambientT * 3.2 + i * 1.7);
      const glow = c.createRadialGradient(bx, by + 8, 0, bx, by + 8, 22);
      glow.addColorStop(0, `rgba(255,206,120,${(.55 * flick).toFixed(3)})`);
      glow.addColorStop(1, "rgba(255,206,120,0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(bx, by + 8, 22, 0, TAU);
      c.fill();
      c.fillStyle = "#3a2a18";
      c.fillRect(bx - 3.4, by + 1, 6.8, 4);
      c.fillStyle = bulbColors[i];
      c.beginPath();
      c.ellipse(bx, by + 9.5, 4.6, 6, 0, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(255,255,255,.6)";
      c.beginPath();
      c.ellipse(bx - 1.4, by + 7.6, 1.4, 2, -.3, 0, TAU);
      c.fill();
    }

    // —— 窗框与窗棂 ——
    const frameColor = "#b08e5c";
    const frameHi = "#e0c696";
    const fW = Math.max(12, W * .022);
    const frameGrad = c.createLinearGradient(wx0, wy0, wx0, wy1);
    frameGrad.addColorStop(0, "#c2a06c");
    frameGrad.addColorStop(1, "#96764a");
    c.fillStyle = frameGrad;
    c.fillRect(wx0 - fW, wy0 - fW, (wx1 - wx0) + fW * 2, fW);
    c.fillRect(wx0 - fW, wy0, fW, wy1 - wy0);
    c.fillRect(wx1, wy0, fW, wy1 - wy0);
    c.fillRect(wx0 - fW, wy1, (wx1 - wx0) + fW * 2, fW);
    c.fillStyle = frameHi;
    c.fillRect(wx0 - fW, wy0 - fW, (wx1 - wx0) + fW * 2, 2.5);
    c.fillStyle = "rgba(0,0,0,.25)";
    c.fillRect(wx0, wy1 - 2.5, wx1 - wx0, 2.5);
    // 玻璃反光
    c.save();
    c.beginPath();
    c.rect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    c.clip();
    c.fillStyle = "rgba(255,255,255,.045)";
    c.beginPath();
    c.moveTo(wx0 + (wx1 - wx0) * .07, wy0);
    c.lineTo(wx0 + (wx1 - wx0) * .2, wy0);
    c.lineTo(wx0 + (wx1 - wx0) * .05, wy1);
    c.lineTo(wx0 - (wx1 - wx0) * .08, wy1);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(wx0 + (wx1 - wx0) * .25, wy0);
    c.lineTo(wx0 + (wx1 - wx0) * .285, wy0);
    c.lineTo(wx0 + (wx1 - wx0) * .135, wy1);
    c.lineTo(wx0 + (wx1 - wx0) * .1, wy1);
    c.closePath();
    c.fill();
    // 窗角薄霜
    c.fillStyle = "rgba(214,236,248,.14)";
    [[wx0, wy1, 1, -1], [wx1, wy1, -1, -1]].forEach(([cx0, cy0, sx, sy]) => {
      c.beginPath();
      c.moveTo(cx0, cy0);
      c.quadraticCurveTo(cx0 + sx * (wx1 - wx0) * .16, cy0 + sy * (wy1 - wy0) * .04, cx0 + sx * (wx1 - wx0) * .07, cy0 + sy * (wy1 - wy0) * .12);
      c.closePath();
      c.fill();
    });
    c.restore();
    // 十字窗棂
    const mW = Math.max(7, W * .012);
    const midX = wx0 + (wx1 - wx0) * .52;
    const midY = wy1 - (wy1 - wy0) * .42;
    c.fillStyle = frameGrad;
    c.fillRect(midX - mW / 2, wy0, mW, wy1 - wy0);
    c.fillRect(wx0, midY - mW / 2, wx1 - wx0, mW);
    c.fillStyle = frameHi;
    c.fillRect(midX - mW / 2, wy0, 1.6, wy1 - wy0);
    c.fillRect(wx0, midY - mW / 2, wx1 - wx0, 1.6);
    // 窗外的积雪（堆在窗洞底边）
    c.save();
    c.beginPath();
    c.rect(wx0, wy0, wx1 - wx0, wy1 - wy0);
    c.clip();
    c.fillStyle = "#dcebf4";
    c.beginPath();
    c.moveTo(wx0, wy1);
    c.lineTo(wx0, wy1 - 7);
    const snowSeg = 9;
    for (let i = 0; i < snowSeg; i += 1) {
      const sx0 = wx0 + (wx1 - wx0) * i / snowSeg;
      const sx1 = wx0 + (wx1 - wx0) * (i + 1) / snowSeg;
      const peak = wy1 - 8 - (i % 2 ? 7 : 3);
      c.quadraticCurveTo((sx0 + sx1) / 2, peak, sx1, wy1 - 7);
    }
    c.lineTo(wx1, wy1);
    c.closePath();
    c.fill();
    c.restore();
    // 窗台
    const sillH = Math.max(12, H * .017);
    c.fillStyle = "#2a1c10";
    c.fillRect(wx0 - fW - 6, wy1 + fW + sillH - 3, (wx1 - wx0) + fW * 2 + 12, 6);
    const sillGrad = c.createLinearGradient(0, wy1 + fW - 2, 0, wy1 + fW + sillH);
    sillGrad.addColorStop(0, "#d8b684");
    sillGrad.addColorStop(1, "#a9885a");
    c.fillStyle = sillGrad;
    c.fillRect(wx0 - fW - 8, wy1 + fW - 2, (wx1 - wx0) + fW * 2 + 16, sillH);
    c.fillStyle = "#e9cf9a";
    c.beginPath();
    c.arc(midX, midY, 5, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(90,66,30,.65)";
    c.beginPath();
    c.arc(midX, midY, 1.6, 0, TAU);
    c.fill();

    // —— 窗帘杆与红窗帘（带褶皱明暗）——
    const rodY = wy0 - fW - Math.max(10, H * .014);
    c.strokeStyle = "#c79a52";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(wx0 - fW - W * .1, rodY);
    c.lineTo(wx1 + fW + W * .04, rodY);
    c.stroke();
    c.fillStyle = "#e8c47c";
    c.beginPath();
    c.arc(wx0 - fW - W * .102, rodY, 7.5, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(120,84,30,.6)";
    c.beginPath();
    c.arc(wx0 - fW - W * .102, rodY, 3, 0, TAU);
    c.fill();
    const curtainW = Math.max(46, W * .115);
    const curtainTop = rodY + 2;
    const curtainBottom = wy1 + fW + H * .03;
    const drawCurtain = side => {
      const edge = side === "left" ? wx0 - fW + 6 : wx1 + fW - 6;
      const dir = side === "left" ? -1 : 1;
      const height = curtainBottom - curtainTop;
      c.save();
      const cg = c.createLinearGradient(edge, 0, edge + dir * curtainW, 0);
      cg.addColorStop(0, "#8e2724");
      cg.addColorStop(.45, "#b23a35");
      cg.addColorStop(.62, "#c14a43");
      cg.addColorStop(1, "#8e2724");
      c.fillStyle = cg;
      c.beginPath();
      c.moveTo(edge, curtainTop);
      c.lineTo(edge + dir * curtainW, curtainTop);
      c.bezierCurveTo(
        edge + dir * curtainW * 1.04, curtainTop + height * .45,
        edge + dir * curtainW * .42, curtainTop + height * .58,
        edge + dir * curtainW * .5, curtainBottom
      );
      c.lineTo(edge + dir * curtainW * .06, curtainBottom);
      c.bezierCurveTo(
        edge - dir * curtainW * .02, curtainTop + height * .5,
        edge + dir * curtainW * .12, curtainTop + height * .3,
        edge, curtainTop
      );
      c.closePath();
      c.fill();
      // 褶皱明暗
      for (let i = 1; i <= 4; i += 1) {
        const fx = edge + dir * curtainW * (i / 5);
        c.strokeStyle = i % 2 ? "rgba(70,12,14,.38)" : "rgba(255,170,150,.16)";
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(fx, curtainTop + 4);
        c.quadraticCurveTo(fx + dir * 6, curtainTop + height * .4, fx - dir * 8, curtainTop + height * .56);
        c.stroke();
      }
      // 束带
      const tieY = curtainTop + height * .62;
      c.strokeStyle = "#e8c47c";
      c.lineWidth = 5.5;
      c.beginPath();
      c.moveTo(edge - dir * 4, tieY);
      c.quadraticCurveTo(edge + dir * curtainW * .3, tieY + 9, edge + dir * curtainW * .62, tieY - 3);
      c.stroke();
      c.fillStyle = "#f4d992";
      c.beginPath();
      c.arc(edge + dir * curtainW * .58, tieY - 1, 4.4, 0, TAU);
      c.fill();
      c.restore();
    };
    drawCurtain("left");
    drawCurtain("right");

    // —— 窗台上的小盆栽与玻璃罐蜡烛 ——
    const sillY = wy1 + fW + 2;
    const potX = wx1 - (wx1 - wx0) * .36;
    // 花盆带明暗
    const potGrad = c.createLinearGradient(potX - 16, 0, potX + 16, 0);
    potGrad.addColorStop(0, "#c4724f");
    potGrad.addColorStop(.5, "#b5664a");
    potGrad.addColorStop(1, "#8f4f38");
    c.fillStyle = potGrad;
    c.beginPath();
    c.moveTo(potX - 15, sillY - 21);
    c.lineTo(potX + 15, sillY - 21);
    c.lineTo(potX + 11, sillY);
    c.lineTo(potX - 11, sillY);
    c.closePath();
    c.fill();
    c.fillStyle = "#d08a63";
    c.fillRect(potX - 17, sillY - 24, 34, 5);
    c.fillStyle = "#5cc98a";
    [[-13, -14, -.7], [0, -20, 0], [13, -14, .7], [-7, -30, -.35], [7, -32, .3], [0, -36, 0]].forEach(([dx, dy, rot]) => {
      c.save();
      c.translate(potX + dx, sillY - 20 + dy);
      c.rotate(rot);
      c.fillStyle = rot === 0 ? "#4dbb7d" : "#66d396";
      c.beginPath();
      c.ellipse(0, -6, 5.2, 13, 0, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(20,90,60,.5)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, -14);
      c.lineTo(0, 3);
      c.stroke();
      c.restore();
    });
    // 玻璃罐蜡烛
    const candleX = wx1 - (wx1 - wx0) * .12;
    const flicker = .82 + .18 * Math.sin(ambientT * 7.5);
    const candleGlow = c.createRadialGradient(candleX, sillY - 38, 0, candleX, sillY - 38, 70);
    candleGlow.addColorStop(0, `rgba(255,208,124,${(.6 * flicker).toFixed(3)})`);
    candleGlow.addColorStop(.45, `rgba(255,190,100,${(.2 * flicker).toFixed(3)})`);
    candleGlow.addColorStop(1, "rgba(255,190,100,0)");
    c.fillStyle = candleGlow;
    c.beginPath();
    c.arc(candleX, sillY - 38, 70, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(214,236,244,.22)";
    c.beginPath();
    c.ellipse(candleX, sillY - 2, 14, 4, 0, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(214,236,244,.2)";
    c.fillRect(candleX - 10, sillY - 26, 20, 25);
    c.fillStyle = "#f2e6c8";
    c.fillRect(candleX - 6, sillY - 23, 12, 22);
    c.fillStyle = "#ffe6b0";
    c.fillRect(candleX - 6, sillY - 23, 3, 22);
    c.strokeStyle = "#3a2a18";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(candleX, sillY - 23);
    c.lineTo(candleX + .5, sillY - 26.5);
    c.stroke();
    c.fillStyle = "#ffd98a";
    c.beginPath();
    c.ellipse(candleX, sillY - 33, 4.6, 9.5 * flicker, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#fff6d8";
    c.beginPath();
    c.ellipse(candleX, sillY - 31, 2.2, 5.2 * flicker, 0, 0, TAU);
    c.fill();
    c.strokeStyle = "rgba(220,240,248,.4)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(candleX - 9, sillY - 24);
    c.lineTo(candleX - 9, sillY - 3);
    c.stroke();

    // —— 地板上的立体礼物盒（带顶部/侧面、丝带、蝴蝶结、高光与投影）——
    const drawGift = (gx, gy, gw, gh, body, dark, light, rib, ribLight, pattern) => {
      const d = gw * .24;
      const dz = d * .85;
      // 地面投影
      c.fillStyle = "rgba(0,0,0,.34)";
      c.beginPath();
      c.ellipse(gx + gw * .52 + d * .45, gy + 2, gw * .68, Math.max(4, gh * .13), 0, 0, TAU);
      c.fill();
      // 右侧面
      c.fillStyle = dark;
      c.beginPath();
      c.moveTo(gx + gw, gy - gh);
      c.lineTo(gx + gw + d, gy - gh - dz);
      c.lineTo(gx + gw + d, gy - dz);
      c.lineTo(gx + gw, gy);
      c.closePath();
      c.fill();
      // 顶面
      c.fillStyle = light;
      c.beginPath();
      c.moveTo(gx, gy - gh);
      c.lineTo(gx + d, gy - gh - dz);
      c.lineTo(gx + gw + d, gy - gh - dz);
      c.lineTo(gx + gw, gy - gh);
      c.closePath();
      c.fill();
      // 正面
      const fg = c.createLinearGradient(gx, gy - gh, gx + gw, gy);
      fg.addColorStop(0, light);
      fg.addColorStop(.4, body);
      fg.addColorStop(1, dark);
      c.fillStyle = fg;
      c.fillRect(gx, gy - gh, gw, gh);
      // 盒盖分界
      const lidH = gh * .26;
      c.fillStyle = "rgba(255,255,255,.12)";
      c.fillRect(gx, gy - gh, gw, lidH);
      c.strokeStyle = "rgba(0,0,0,.3)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(gx, gy - gh + lidH);
      c.lineTo(gx + gw, gy - gh + lidH);
      c.stroke();
      c.strokeStyle = "rgba(255,255,255,.2)";
      c.beginPath();
      c.moveTo(gx, gy - gh + 1);
      c.lineTo(gx + gw, gy - gh + 1);
      c.stroke();
      // 花纹
      if (pattern === "dots") {
        c.fillStyle = "rgba(255,240,210,.35)";
        for (let r = 0; r < 3; r += 1) {
          for (let q = 0; q < 4; q += 1) {
            c.beginPath();
            c.arc(gx + gw * (.16 + q * .24) + (r % 2) * gw * .1, gy - gh * (.34 + r * .22), gw * .035, 0, TAU);
            c.fill();
          }
        }
      } else if (pattern === "stripes") {
        c.save();
        c.beginPath();
        c.rect(gx, gy - gh + lidH, gw, gh - lidH);
        c.clip();
        c.strokeStyle = "rgba(255,240,210,.2)";
        c.lineWidth = gw * .06;
        for (let sx = gx - gh; sx < gx + gw + gh; sx += gw * .18) {
          c.beginPath();
          c.moveTo(sx, gy);
          c.lineTo(sx + gh, gy - gh);
          c.stroke();
        }
        c.restore();
      }
      // 竖向丝带：正面
      const rw = gw * .13;
      const rx0 = gx + gw * .5 - rw;
      const rg = c.createLinearGradient(rx0, 0, rx0 + rw * 2, 0);
      rg.addColorStop(0, rib);
      rg.addColorStop(.5, ribLight);
      rg.addColorStop(1, rib);
      c.fillStyle = rg;
      c.fillRect(rx0, gy - gh + lidH * .4, rw * 2, gh - lidH * .4);
      // 竖向丝带：顶面
      c.fillStyle = ribLight;
      c.beginPath();
      c.moveTo(rx0, gy - gh);
      c.lineTo(rx0 + d, gy - gh - dz);
      c.lineTo(rx0 + rw * 2 + d, gy - gh - dz);
      c.lineTo(rx0 + rw * 2, gy - gh);
      c.closePath();
      c.fill();
      // 横向丝带：正面 + 右侧面
      const hy = gy - gh * .58;
      const hh = gh * .13;
      c.fillStyle = rib;
      c.fillRect(gx, hy - hh, gw, hh * 2);
      c.fillStyle = "rgba(255,255,255,.22)";
      c.fillRect(gx, hy - hh * .35, gw, hh * .5);
      c.fillStyle = dark === body ? rib : rib;
      c.beginPath();
      c.moveTo(gx + gw, hy - hh);
      c.lineTo(gx + gw + d, hy - hh - dz);
      c.lineTo(gx + gw + d, hy + hh - dz);
      c.lineTo(gx + gw, hy + hh);
      c.closePath();
      c.fill();
      // 顶面横向丝带
      const topY = gy - gh;
      const ty0 = topY - dz * .45;
      c.beginPath();
      c.moveTo(gx + d * .45, ty0 - hh * .75);
      c.lineTo(gx + gw + d * .45, ty0 - hh * .75);
      c.lineTo(gx + gw + d * .45, ty0 + hh * .75);
      c.lineTo(gx + d * .45, ty0 + hh * .75);
      c.closePath();
      c.fill();
      // 蝴蝶结：两个环 + 结 + 飘带
      const bowX = rx0 + rw + d * .5;
      const bowY = topY - dz * .55;
      const loopW = gw * .2;
      const loopH = gh * .17;
      c.fillStyle = rib;
      c.beginPath();
      c.ellipse(bowX - loopW * .82, bowY, loopW, loopH, -.45, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(bowX + loopW * .82, bowY, loopW, loopH, .45, 0, TAU);
      c.fill();
      c.fillStyle = ribLight;
      c.beginPath();
      c.ellipse(bowX - loopW * .78, bowY - loopH * .2, loopW * .55, loopH * .5, -.45, 0, TAU);
      c.fill();
      c.beginPath();
      c.ellipse(bowX + loopW * .78, bowY - loopH * .2, loopW * .55, loopH * .5, .45, 0, TAU);
      c.fill();
      c.fillStyle = rib;
      c.beginPath();
      c.moveTo(bowX - loopW * .3, bowY);
      c.lineTo(bowX - loopW * .75, bowY + loopH * 1.9);
      c.lineTo(bowX - loopW * .12, bowY + loopH * 1.1);
      c.closePath();
      c.fill();
      c.beginPath();
      c.moveTo(bowX + loopW * .3, bowY);
      c.lineTo(bowX + loopW * .75, bowY + loopH * 1.9);
      c.lineTo(bowX + loopW * .12, bowY + loopH * 1.1);
      c.closePath();
      c.fill();
      c.fillStyle = ribLight;
      c.beginPath();
      c.arc(bowX, bowY, loopH * .55, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,.35)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(gx + gw, gy - gh);
      c.lineTo(gx + gw, gy);
      c.stroke();
    };
    // 礼物盒用同一单位（横向比例）定宽高，手机竖屏下也是方方正正的立方体，而不是被拉得又高又扁
    const gU = W < 700 ? W * .115 : Math.min(W * .1, H * .105);
    drawGift(W * .03, H * .925, gU, gU * .82, "#c2463f", "#8a2a27", "#e0655c", "#e3b25e", "#ffe0a0", "dots");
    drawGift(W * .16, H * .945, gU * .68, gU * .56, "#2f8a68", "#1c5c46", "#49ad86", "#f2cc82", "#ffe6b4", "stripes");
    drawGift(W * .645, H * .93, gU * .95, gU * .78, "#d7a04c", "#94682a", "#efc574", "#bd3d36", "#e26a5e", "dots");
    drawGift(W * .575, H * .948, gU * .52, gU * .42, "#b8453f", "#7c2a27", "#d9635b", "#f2cc82", "#ffe6b4", null);

    // —— 图片里的绿色小家伙（原图抠图贴纸）站在窗边，看着窗外的夜空，会轻轻晃动与呼吸 ——
    const friend = preludeState.friendSprite;
    if (friend && friend.complete && friend.naturalWidth) {
      const charH = Math.min(W * .84, H * .48);
      const charW = charH * friend.naturalWidth / friend.naturalHeight;
      const charX = W * .365;
      const charY = H * .945;
      const bob = Math.sin(t * 2.1) * 2.6;
      const breathe = 1 + Math.sin(t * 2.1 - .6) * .01;
      // 身后柔和的暖光 + 脚下的落地阴影，让角色贴在房间地面上、融入暖灯氛围
      const backGlow = c.createRadialGradient(charX, charY - charH * .55, 0, charX, charY - charH * .55, charH * .78);
      backGlow.addColorStop(0, "rgba(255,206,130,.12)");
      backGlow.addColorStop(1, "rgba(255,206,130,0)");
      c.fillStyle = backGlow;
      c.beginPath();
      c.arc(charX, charY - charH * .55, charH * .78, 0, TAU);
      c.fill();
      c.fillStyle = "rgba(0,0,0,.36)";
      c.beginPath();
      c.ellipse(charX, charY - 3, charW * .36, charH * .045, 0, 0, TAU);
      c.fill();
      c.save();
      c.translate(charX, charY + bob);
      c.rotate(Math.sin(t * 1.25) * .014);
      c.scale(breathe, breathe);
      c.drawImage(friend, -charW / 2, -charH, charW, charH);
      c.restore();
    } else if (!preludeState.friendFailed) {
      // 角色贴纸还没下载完：在它将要站的位置显示一个圆环加载符号（贴纸一到就无缝换成角色）
      const charH = Math.min(W * .84, H * .48);
      const cx = W * .365;
      const cy = H * .945 - charH * .5;
      const radius = Math.max(17, Math.min(W, H) * .052);
      const spin = ambientT * 4.4;
      const ringWidth = Math.max(3.2, radius * .2);
      c.save();
      const ringGlow = c.createRadialGradient(cx, cy, radius * .2, cx, cy, radius * 2.4);
      ringGlow.addColorStop(0, "rgba(255,214,140,.24)");
      ringGlow.addColorStop(1, "rgba(255,214,140,0)");
      c.fillStyle = ringGlow;
      c.beginPath();
      c.arc(cx, cy, radius * 2.4, 0, TAU);
      c.fill();
      c.lineCap = "round";
      c.lineWidth = ringWidth;
      c.strokeStyle = "rgba(255,238,200,.22)";
      c.beginPath();
      c.arc(cx, cy, radius, 0, TAU);
      c.stroke();
      const ringHead = spin + Math.PI * 1.35;
      const arcGrad = c.createLinearGradient(
        cx + Math.cos(spin) * radius, cy + Math.sin(spin) * radius,
        cx + Math.cos(ringHead) * radius, cy + Math.sin(ringHead) * radius
      );
      arcGrad.addColorStop(0, "rgba(255,224,150,.15)");
      arcGrad.addColorStop(.55, "rgba(255,224,150,.85)");
      arcGrad.addColorStop(1, "#fff3d2");
      c.strokeStyle = arcGrad;
      c.beginPath();
      c.arc(cx, cy, radius, spin, ringHead);
      c.stroke();
      c.fillStyle = "#fff7e2";
      c.beginPath();
      c.arc(cx + Math.cos(ringHead) * radius, cy + Math.sin(ringHead) * radius, ringWidth * .52, 0, TAU);
      c.fill();
      c.restore();
    }

    c.restore();
  }

  // ————— 开场前奏·屋外雪夜：大雪纷飞的小屋夜景，镜头随后推入亮着暖灯的大窗 —————
  const preludeSnowSoftSprite = (() => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const c = sprite.getContext("2d");
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,.96)");
    g.addColorStop(.34, "rgba(238,246,255,.62)");
    g.addColorStop(.68, "rgba(220,236,250,.2)");
    g.addColorStop(1, "rgba(214,232,250,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return sprite;
  })();

  const preludeSmokeSoftSprite = (() => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 96;
    const c = sprite.getContext("2d");
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
    g.addColorStop(0, "rgba(212,224,234,.6)");
    g.addColorStop(.5, "rgba(188,206,220,.28)");
    g.addColorStop(1, "rgba(180,200,220,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);
    return sprite;
  })();

  function buildPreludeOutsideSnow() {
    const small = view.width < 700;
    const rnd = preludeRandom;
    const list = [];
    const addLayer = (count, layer) => {
      for (let i = 0; i < count; i += 1) {
        if (layer === 0) {
          list.push({ layer, x: rnd(), y: rnd(), r: .7 + rnd() * .9, speed: .045 + rnd() * .04, wind: .012 + rnd() * .022, sway: .5 + rnd() * 1.1, swayAmp: .004 + rnd() * .008, phase: rnd() * TAU, alpha: .4 + rnd() * .4 });
        } else if (layer === 1) {
          list.push({ layer, x: rnd(), y: rnd(), r: 1.4 + rnd() * 1.3, speed: .085 + rnd() * .07, wind: .02 + rnd() * .03, sway: .6 + rnd() * 1.3, swayAmp: .008 + rnd() * .012, phase: rnd() * TAU, alpha: .55 + rnd() * .35 });
        } else {
          list.push({ layer, x: rnd(), y: rnd(), r: 3 + rnd() * 3.4, speed: .17 + rnd() * .11, wind: .035 + rnd() * .045, sway: .7 + rnd() * 1.4, swayAmp: .012 + rnd() * .02, phase: rnd() * TAU, alpha: .5 + rnd() * .35 });
        }
      }
    };
    addLayer(small ? 54 : 86, 0);
    addLayer(small ? 44 : 68, 1);
    addLayer(small ? 16 : 26, 2);
    preludeState.outsideSnow = list;
  }

  function drawPreludeOutsideSnow(c, ambientT, W, H, alpha) {
    const flakes = preludeState.outsideSnow;
    if (!flakes.length) return;
    c.save();
    for (const f of flakes) {
      if (f.layer === 2) continue;
      const yy = ((f.y + ambientT * f.speed) % 1 + 1) % 1;
      const xx = ((f.x + ambientT * f.wind + Math.sin(ambientT * f.sway + f.phase) * f.swayAmp) % 1 + 1) % 1;
      const px = xx * W;
      const py = yy * H;
      c.globalAlpha = f.alpha * alpha * (f.layer === 0 ? .85 : 1);
      if (f.layer === 0) {
        c.fillStyle = "#eef6ff";
        c.beginPath();
        c.arc(px, py, f.r, 0, TAU);
        c.fill();
      } else {
        const size = f.r * 3.2;
        c.drawImage(preludeSnowSoftSprite, px - size / 2, py - size / 2, size, size);
      }
    }
    c.restore();
    // 近处大片雪花（柔焦）
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const f of flakes) {
      if (f.layer !== 2) continue;
      const yy = ((f.y + ambientT * f.speed) % 1 + 1) % 1;
      const xx = ((f.x + ambientT * f.wind + Math.sin(ambientT * f.sway + f.phase) * f.swayAmp) % 1 + 1) % 1;
      const size = f.r * 3.4;
      c.globalAlpha = f.alpha * alpha * .88;
      c.drawImage(preludeSnowSoftSprite, xx * W - size / 2, yy * H - size / 2, size, size);
    }
    c.restore();
  }

  function drawPreludeOutside(c, t, ambientT, W, H) {
    if (t >= PRELUDE_OUTSIDE + .52) return;
    const outAlpha = 1 - smoothstep(PRELUDE_OUTSIDE + .02, PRELUDE_OUTSIDE + .5, t);
    if (outAlpha <= .01) return;
    if (!preludeState.outsideSnow.length) buildPreludeOutsideSnow();

    const unit = Math.min(W, H * .74);
    const cabW = unit * .8;
    const cabH = cabW * .8;
    const groundY = H * .795;
    const cabLeft = W * .54 - cabW * .5;
    const cabBaseY = groundY + cabH * .02;
    const cabTop = cabBaseY - cabH;
    const winW = cabW * .44;
    const winH = cabH * .4;
    const winX = cabLeft + cabW * .45;
    const winY = cabTop + cabH * .43;
    const winCx = winX + winW * .5;
    const winCy = winY + winH * .5;

    // 镜头：先缓缓推近，再一头扎进亮着灯的大窗里
    const push = smoothstep(.08, 1.9, t);
    const dive = smoothstep(1.9, PRELUDE_OUTSIDE + .48, t);
    const zoom = 1 + push * .15 + Math.pow(dive, 2.4) * 5.6;
    const camX = lerp(W * .5, winCx, push);
    const camY = lerp(H * .5, winCy, push);

    c.save();
    c.globalAlpha = clamp(outAlpha, 0, 1);
    c.beginPath();
    c.rect(0, 0, W, H);
    c.clip();
    c.translate(W * .5, H * .5);
    c.scale(zoom, zoom);
    c.translate(-camX, -camY);

    // 1) 夜空
    const sky = c.createLinearGradient(0, -H * .1, 0, H);
    sky.addColorStop(0, "#020a17");
    sky.addColorStop(.34, "#062033");
    sky.addColorStop(.62, "#0d3644");
    sky.addColorStop(.8, "#16505a");
    sky.addColorStop(1, "#0d2a33");
    c.fillStyle = sky;
    c.fillRect(-W * .5, -H, W * 2, H * 2.6);

    // 星星
    for (const star of preludeState.stars) {
      const sx = star.x * W;
      const sy = star.y * H * .7;
      const tw = .58 + .42 * Math.sin(ambientT * star.twinkle + star.phase);
      const alpha = star.alpha * tw * .95;
      const size = Math.max(.4, star.size * .9);
      c.fillStyle = star.warm ? `rgba(255,236,196,${alpha.toFixed(3)})` : `rgba(214,236,255,${alpha.toFixed(3)})`;
      c.beginPath();
      c.arc(sx, sy, size, 0, TAU);
      c.fill();
    }

    // 月亮
    if (preludeState.moonSprite) {
      const moonSize = clamp(unit * .42, 120, 236);
      const moonX = W * .79;
      const moonY = H * .155;
      c.save();
      c.globalAlpha = .94;
      c.drawImage(preludeState.moonSprite, moonX - moonSize / 2, moonY - moonSize / 2, moonSize, moonSize);
      c.restore();
    }

    // 2) 远山
    c.fillStyle = "#0c2c38";
    c.beginPath();
    c.moveTo(-W * .3, groundY + H * .02);
    c.quadraticCurveTo(W * .1, groundY - H * .1, W * .3, groundY - H * .035);
    c.quadraticCurveTo(W * .5, groundY - H * .12, W * .72, groundY - H * .045);
    c.quadraticCurveTo(W * .92, groundY - H * .115, W * 1.3, groundY + H * .01);
    c.lineTo(W * 1.3, H * 1.7);
    c.lineTo(-W * .3, H * 1.7);
    c.closePath();
    c.fill();
    c.fillStyle = "#0a222d";
    c.beginPath();
    c.moveTo(-W * .3, groundY + H * .035);
    c.quadraticCurveTo(W * .18, groundY - H * .045, W * .42, groundY + H * .008);
    c.quadraticCurveTo(W * .66, groundY - H * .05, W * .9, groundY + H * .012);
    c.quadraticCurveTo(W * 1.08, groundY - H * .03, W * 1.3, groundY + H * .02);
    c.lineTo(W * 1.3, H * 1.7);
    c.lineTo(-W * .3, H * 1.7);
    c.closePath();
    c.fill();

    // 3) 雪地
    const groundGrad = c.createLinearGradient(0, groundY - H * .04, 0, H * 1.1);
    groundGrad.addColorStop(0, "#2a4c59");
    groundGrad.addColorStop(.22, "#1c3b48");
    groundGrad.addColorStop(.6, "#122b37");
    groundGrad.addColorStop(1, "#0a1b24");
    c.fillStyle = groundGrad;
    c.beginPath();
    c.moveTo(-W * .3, groundY + H * .02);
    c.quadraticCurveTo(W * .16, groundY - H * .04, W * .46, groundY + H * .004);
    c.quadraticCurveTo(W * .78, groundY + H * .036, W * 1.3, groundY - H * .03);
    c.lineTo(W * 1.3, H * 1.7);
    c.lineTo(-W * .3, H * 1.7);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(190,224,238,.16)";
    c.lineWidth = Math.max(1.5, H * .0035);
    c.beginPath();
    c.moveTo(-W * .3, groundY + H * .02);
    c.quadraticCurveTo(W * .16, groundY - H * .04, W * .46, groundY + H * .004);
    c.quadraticCurveTo(W * .78, groundY + H * .036, W * 1.3, groundY - H * .03);
    c.stroke();
    // 雪地起伏与反光
    for (let i = 0; i < 4; i += 1) {
      const dy = groundY + H * (.05 + i * .055);
      c.fillStyle = `rgba(150,200,220,${(.06 - i * .01).toFixed(3)})`;
      c.beginPath();
      c.ellipse(W * (.18 + i * .24), dy, W * .2, H * .016, -.04, 0, TAU);
      c.fill();
    }

    // 雪地里的闪光小点
    for (let i = 0; i < 22; i += 1) {
      const gx = ((i * 197) % 100) / 100 * W;
      const gy = groundY + H * (.035 + ((i * 53) % 100) / 100 * .13);
      const tw = Math.pow(Math.abs(Math.sin(ambientT * 2.4 + i * 1.7)), 6);
      c.globalAlpha = tw * .75;
      c.fillStyle = "#eaf6ff";
      c.beginPath();
      c.arc(gx, gy, 1 + (i % 3) * .5, 0, TAU);
      c.fill();
    }
    c.globalAlpha = 1;

    // 松树
    const drawPine = (px, baseY, h, dark) => {
      c.save();
      c.fillStyle = "#1d1512";
      c.fillRect(px - h * .035, baseY - h * .14, h * .07, h * .16);
      for (let i = 0; i < 3; i += 1) {
        const yTop = baseY - h + i * h * .26;
        const halfW = h * (.24 + i * .1);
        const tierH = h * .44;
        c.fillStyle = dark ? "#12383a" : "#17504b";
        c.beginPath();
        c.moveTo(px, yTop);
        c.lineTo(px + halfW, yTop + tierH);
        c.quadraticCurveTo(px, yTop + tierH + h * .035, px - halfW, yTop + tierH);
        c.closePath();
        c.fill();
        // 枝头积雪
        c.fillStyle = dark ? "rgba(196,220,232,.72)" : "rgba(228,242,250,.9)";
        c.beginPath();
        c.moveTo(px, yTop - h * .012);
        c.quadraticCurveTo(px + halfW * .42, yTop + tierH * .36, px + halfW * .66, yTop + tierH * .56);
        c.quadraticCurveTo(px + halfW * .3, yTop + tierH * .46, px, yTop + tierH * .52);
        c.quadraticCurveTo(px - halfW * .32, yTop + tierH * .46, px - halfW * .68, yTop + tierH * .58);
        c.quadraticCurveTo(px - halfW * .4, yTop + tierH * .3, px, yTop - h * .012);
        c.closePath();
        c.fill();
      }
      c.restore();
    };
    const smallScreen = W < 700;
    drawPine(smallScreen ? W * .04 : W * .08, groundY + H * .02, smallScreen ? H * .19 : H * .3, false);
    drawPine(smallScreen ? W * .9 : W * .925, groundY + H * .024, smallScreen ? H * .16 : H * .27, false);
    drawPine(smallScreen ? W * .15 : W * .2, groundY - H * .008, smallScreen ? H * .1 : H * .14, true);

    // 远处的小屋剪影与暖窗
    c.fillStyle = "#0c2732";
    c.fillRect(W * .085, groundY - H * .075, W * .062, H * .055);
    c.beginPath();
    c.moveTo(W * .076, groundY - H * .075);
    c.lineTo(W * .116, groundY - H * .118);
    c.lineTo(W * .158, groundY - H * .075);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(255,204,120,.85)";
    c.fillRect(W * .108, groundY - H * .058, W * .014, H * .015);

    // 4) 小木屋
    // 雪地上的暖光
    const spill = c.createRadialGradient(winCx, cabBaseY, 0, winCx, cabBaseY, cabW * .95);
    spill.addColorStop(0, "rgba(255,196,110,.34)");
    spill.addColorStop(.5, "rgba(255,176,86,.14)");
    spill.addColorStop(1, "rgba(255,170,80,0)");
    c.fillStyle = spill;
    c.fillRect(cabLeft - cabW * .5, cabBaseY - cabH * .2, cabW * 2, H * .4);

    // 烟囱烟雾（在屋顶之后、但仍位于烟囱上方）
    const chX = cabLeft + cabW * .66;
    const chW = cabW * .11;
    const chTop = cabTop + cabH * .05;
    for (let i = 0; i < 6; i += 1) {
      const phase = ((ambientT * .16 + i / 6) % 1 + 1) % 1;
      const sx = chX + chW * .5 + phase * cabW * .16 + Math.sin(phase * 5 + i) * cabW * .02;
      const sy = chTop - cabH * .01 - phase * cabH * .42 + Math.sin(phase * 4 + i * 2) * cabH * .012;
      const size = cabW * (.05 + phase * .14);
      c.globalAlpha = Math.sin(Math.PI * Math.min(1, phase * 1.1)) * .48 * (1 - phase * .3);
      c.drawImage(preludeSmokeSoftSprite, sx - size, sy - size, size * 2, size * 2);
    }
    c.globalAlpha = 1;

    // 墙体
    const wallX = cabLeft + cabW * .07;
    const wallW = cabW * .86;
    const wallTop = cabTop + cabH * .34;
    const wallGrad = c.createLinearGradient(0, wallTop, 0, cabBaseY);
    wallGrad.addColorStop(0, "#4c3427");
    wallGrad.addColorStop(.55, "#39261c");
    wallGrad.addColorStop(1, "#281913");
    c.fillStyle = wallGrad;
    c.fillRect(wallX, wallTop, wallW, cabBaseY - wallTop);
    c.strokeStyle = "rgba(12,6,4,.42)";
    c.lineWidth = Math.max(1, cabH * .012);
    for (let i = 1; i < 6; i += 1) {
      const ly = wallTop + (cabBaseY - wallTop) * i / 6;
      c.beginPath();
      c.moveTo(wallX, ly);
      c.lineTo(wallX + wallW, ly);
      c.stroke();
    }
    c.fillStyle = "rgba(20,10,7,.55)";
    c.fillRect(wallX - cabW * .012, wallTop, cabW * .028, cabBaseY - wallTop);
    c.fillRect(wallX + wallW - cabW * .016, wallTop, cabW * .028, cabBaseY - wallTop);

    // 屋顶
    const eaveL = { x: cabLeft - cabW * .06, y: wallTop + cabH * .015 };
    const ridge = { x: cabLeft + cabW * .5, y: cabTop - cabH * .005 };
    const eaveR = { x: cabLeft + cabW * 1.06, y: wallTop + cabH * .015 };
    c.fillStyle = "#1d2e38";
    c.beginPath();
    c.moveTo(eaveL.x, eaveL.y + cabH * .045);
    c.lineTo(ridge.x, ridge.y);
    c.lineTo(eaveR.x, eaveR.y + cabH * .045);
    c.closePath();
    c.fill();
    c.fillStyle = "#12202a";
    c.beginPath();
    c.moveTo(eaveL.x, eaveL.y + cabH * .045);
    c.lineTo(eaveR.x, eaveR.y + cabH * .045);
    c.lineTo(eaveR.x, eaveR.y + cabH * .075);
    c.lineTo(eaveL.x, eaveL.y + cabH * .075);
    c.closePath();
    c.fill();
    // 屋檐冰凌
    c.fillStyle = "rgba(208,232,244,.78)";
    for (let i = 0; i < 16; i += 1) {
      const k = (i + .5) / 16;
      const ix = lerp(eaveL.x + cabW * .06, eaveR.x - cabW * .06, k);
      const len = cabH * (.018 + ((i * 37) % 11) / 11 * .05);
      c.beginPath();
      c.moveTo(ix - cabW * .008, eaveR.y + cabH * .072);
      c.lineTo(ix, eaveR.y + cabH * .072 + len);
      c.lineTo(ix + cabW * .008, eaveR.y + cabH * .072);
      c.closePath();
      c.fill();
    }
    // 屋顶厚积雪（圆头粗描边，像软绵绵的雪被）
    const snowGrad = c.createLinearGradient(0, cabTop - cabH * .12, 0, wallTop + cabH * .05);
    snowGrad.addColorStop(0, "#f5fbfe");
    snowGrad.addColorStop(.5, "#d9e9f2");
    snowGrad.addColorStop(1, "#a9c6d6");
    c.save();
    c.lineJoin = "round";
    c.lineCap = "round";
    c.strokeStyle = snowGrad;
    c.lineWidth = cabH * .095;
    c.beginPath();
    c.moveTo(eaveL.x - cabW * .008, eaveL.y - cabH * .032);
    c.lineTo(ridge.x, ridge.y - cabH * .04);
    c.lineTo(eaveR.x + cabW * .008, eaveR.y - cabH * .032);
    c.stroke();
    c.restore();
    // 屋顶雪面高光
    c.strokeStyle = "rgba(255,255,255,.55)";
    c.lineWidth = cabH * .02;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(lerp(eaveL.x, ridge.x, .2), lerp(eaveL.y, ridge.y, .2) - cabH * .075);
    c.lineTo(lerp(eaveL.x, ridge.x, .72), lerp(eaveL.y, ridge.y, .72) - cabH * .079);
    c.stroke();

    // 烟囱
    c.fillStyle = "#3c2c2e";
    c.fillRect(chX, chTop, chW, cabH * .26);
    c.fillStyle = "rgba(0,0,0,.25)";
    for (let i = 0; i < 4; i += 1) c.fillRect(chX, chTop + cabH * .05 * i + cabH * .035, chW, Math.max(1, cabH * .008));
    c.fillStyle = "#eef6fb";
    c.beginPath();
    c.ellipse(chX + chW * .5, chTop + cabH * .008, chW * .68, cabH * .03, 0, 0, TAU);
    c.fill();

    // 阁楼小圆窗
    c.fillStyle = "#5a3b24";
    c.beginPath();
    c.arc(cabLeft + cabW * .5, cabTop + cabH * .275, cabW * .058, 0, TAU);
    c.fill();
    c.fillStyle = "#ffd98b";
    c.beginPath();
    c.arc(cabLeft + cabW * .5, cabTop + cabH * .275, cabW * .04, 0, TAU);
    c.fill();

    // 门与花环
    const doorX = cabLeft + cabW * .15;
    const doorW = cabW * .17;
    const doorH = cabH * .3;
    c.fillStyle = "#2a1912";
    c.beginPath();
    c.moveTo(doorX, cabBaseY);
    c.lineTo(doorX, cabBaseY - doorH + doorW * .5);
    c.quadraticCurveTo(doorX, cabBaseY - doorH, doorX + doorW * .5, cabBaseY - doorH);
    c.quadraticCurveTo(doorX + doorW, cabBaseY - doorH, doorX + doorW, cabBaseY - doorH + doorW * .5);
    c.lineTo(doorX + doorW, cabBaseY);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(255,196,120,.18)";
    c.lineWidth = Math.max(1, cabW * .006);
    c.beginPath();
    c.moveTo(doorX + doorW * .5, cabBaseY - doorH + doorW * .12);
    c.lineTo(doorX + doorW * .5, cabBaseY);
    c.stroke();
    c.fillStyle = "#e8b25a";
    c.beginPath();
    c.arc(doorX + doorW * .8, cabBaseY - doorH * .44, cabW * .012, 0, TAU);
    c.fill();
    c.strokeStyle = "#2f8a5a";
    c.lineWidth = cabW * .028;
    c.beginPath();
    c.arc(doorX + doorW * .5, cabBaseY - doorH * .58, doorW * .25, 0, TAU);
    c.stroke();
    c.fillStyle = "#d64545";
    for (let i = 0; i < 4; i += 1) {
      const a = i / 4 * TAU + .4;
      c.beginPath();
      c.arc(doorX + doorW * .5 + Math.cos(a) * doorW * .25, cabBaseY - doorH * .58 + Math.sin(a) * doorW * .25, cabW * .009, 0, TAU);
      c.fill();
    }

    // 大窗：木框 + 暖光玻璃 + 窗帘 + 窗内小圣诞树
    const frame = cabW * .03;
    const frameGrad = c.createLinearGradient(winX - frame, winY - frame, winX + winW + frame, winY + winH + frame);
    frameGrad.addColorStop(0, "#6b4a2c");
    frameGrad.addColorStop(.5, "#3c2617");
    frameGrad.addColorStop(1, "#2c1a10");
    c.fillStyle = frameGrad;
    c.fillRect(winX - frame, winY - frame, winW + frame * 2, winH + frame * 2);
    const glass = c.createLinearGradient(winX, winY, winX + winW * .3, winY + winH);
    glass.addColorStop(0, "#fff6d2");
    glass.addColorStop(.42, "#ffd98d");
    glass.addColorStop(1, "#f1a74b");
    c.fillStyle = glass;
    c.fillRect(winX, winY, winW, winH);
    c.save();
    c.beginPath();
    c.rect(winX, winY, winW, winH);
    c.clip();
    c.fillStyle = "rgba(196,86,52,.85)";
    c.beginPath();
    c.moveTo(winX, winY);
    c.lineTo(winX + winW * .2, winY);
    c.quadraticCurveTo(winX + winW * .12, winY + winH * .55, winX + winW * .17, winY + winH);
    c.lineTo(winX, winY + winH);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(winX + winW, winY);
    c.lineTo(winX + winW * .8, winY);
    c.quadraticCurveTo(winX + winW * .88, winY + winH * .55, winX + winW * .83, winY + winH);
    c.lineTo(winX + winW, winY + winH);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(36,88,62,.85)";
    const treeX = winX + winW * .62;
    const treeBase = winY + winH * .92;
    c.beginPath();
    c.moveTo(treeX, treeBase - winH * .52);
    c.lineTo(treeX + winW * .15, treeBase);
    c.lineTo(treeX - winW * .15, treeBase);
    c.closePath();
    c.fill();
    c.fillStyle = "#fff2c0";
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      c.arc(treeX + Math.sin(i * 2.1) * winW * .06, treeBase - winH * (.38 - i * .07), Math.max(1.2, winW * .013), 0, TAU);
      c.fill();
    }
    c.restore();
    // 窗棂
    c.fillStyle = frameGrad;
    c.fillRect(winX + winW * .5 - frame * .32, winY, frame * .64, winH);
    c.fillRect(winX, winY + winH * .5 - frame * .32, winW, frame * .64);
    // 窗台积雪
    c.fillStyle = "#eef6fb";
    c.beginPath();
    c.ellipse(winX + winW * .5, winY + winH + frame + cabH * .012, winW * .58, cabH * .032, 0, 0, TAU);
    c.fill();
    // 窗边暖光晕
    c.save();
    c.globalCompositeOperation = "lighter";
    const halo = c.createRadialGradient(winCx, winCy, winW * .2, winCx, winCy, cabW * .62);
    halo.addColorStop(0, "rgba(255,208,120,.32)");
    halo.addColorStop(.45, "rgba(255,182,86,.13)");
    halo.addColorStop(1, "rgba(255,170,80,0)");
    c.fillStyle = halo;
    c.fillRect(winCx - cabW * .62, winCy - cabW * .62, cabW * 1.24, cabW * 1.24);
    c.restore();

    // 屋脚积雪：一道起伏的雪坡盖住墙脚
    const baseSnow = c.createLinearGradient(0, cabBaseY - cabH * .035, 0, cabBaseY + cabH * .055);
    baseSnow.addColorStop(0, "#e6f2f8");
    baseSnow.addColorStop(.5, "#bcd5e2");
    baseSnow.addColorStop(1, "#8fb0c2");
    c.fillStyle = baseSnow;
    c.beginPath();
    c.moveTo(cabLeft - cabW * .04, cabBaseY + cabH * .05);
    c.lineTo(cabLeft - cabW * .04, cabBaseY + cabH * .022);
    c.quadraticCurveTo(cabLeft + cabW * .12, cabBaseY - cabH * .038, cabLeft + cabW * .3, cabBaseY + cabH * .01);
    c.quadraticCurveTo(cabLeft + cabW * .48, cabBaseY - cabH * .034, cabLeft + cabW * .66, cabBaseY + cabH * .012);
    c.quadraticCurveTo(cabLeft + cabW * .84, cabBaseY - cabH * .03, cabLeft + cabW * 1.06, cabBaseY + cabH * .018);
    c.lineTo(cabLeft + cabW * 1.06, cabBaseY + cabH * .05);
    c.closePath();
    c.fill();

    // 5) 前景雪堆
    const driftGrad = c.createLinearGradient(0, H * .9, 0, H * 1.08);
    driftGrad.addColorStop(0, "#b6d2e0");
    driftGrad.addColorStop(.4, "#7fa3b8");
    driftGrad.addColorStop(1, "#456779");
    c.fillStyle = driftGrad;
    c.beginPath();
    c.moveTo(-W * .3, H * 1.4);
    c.lineTo(-W * .3, H * .97);
    c.quadraticCurveTo(W * .04, H * .91, W * .17, H * .955);
    c.quadraticCurveTo(W * .24, H * .98, W * .3, H * 1.03);
    c.lineTo(W * .3, H * 1.4);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(W * .74, H * 1.4);
    c.lineTo(W * .76, H * 1.02);
    c.quadraticCurveTo(W * .86, H * .94, W * 1.02, H * .975);
    c.lineTo(W * 1.3, H * .99);
    c.lineTo(W * 1.3, H * 1.4);
    c.closePath();
    c.fill();

    c.restore();

    // 6) 屏幕空间的漫天大雪（不受镜头推拉影响）
    drawPreludeOutsideSnow(c, ambientT, W, H, outAlpha);
  }

  function drawPreludeFrame(now) {
    if (!state.preludeActive) return;
    const rawT = Math.max(0, (now - preludeState.startTime) / 1000);
    const dt = Math.min(.05, Math.max(.001, (now - preludeState.lastTime) / 1000));
    preludeState.lastTime = now;
    // 角色贴纸还没下载完时，把前奏时钟停在屋里阶段（灯串、雪花、星光用真实时间继续动），
    // 等贴纸就绪后再继续推进——慢网络下也一定能看到原图角色；贴纸加载失败或等太久则照常继续。
    const friend = preludeState.friendSprite;
    const friendReady = preludeState.friendReady || !!(friend && friend.complete && friend.naturalWidth > 0);
    const holdingForFriend = !friendReady && !preludeState.friendFailed
      && preludeState.clock >= PRELUDE_OUTSIDE + PRELUDE_ROOM_HOLD && rawT < 16;
    if (!holdingForFriend) {
      preludeState.clock = Math.min(PRELUDE_DURATION, preludeState.clock + dt);
    }
    const t = preludeState.clock;
    const ambientT = rawT;
    const roomT = Math.max(0, t - PRELUDE_OUTSIDE);
    const ts = Math.max(0, roomT - PRELUDE_SKY_OFFSET);
    const c = preludeCtx;
    const W = view.width;
    const H = view.height;
    const tx = W * .5;
    const ty = preludeStarY();
    const endMix = smoothstep(4.6, 6.8, ts);
    const push = smoothstep(3.4, 5.9, ts);
    const gather = smoothstep(3.4, 6.0, ts);
    const starPower = Math.pow(gather, 1.6);
    const settle = smoothstep(6.0, 7.25, ts);

    // 1) 夜空底色：末段渐变为开场页的墨绿 + 暖金，衔接更自然
    const sky = c.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mixRgb(PRELUDE_SKY.top[0], PRELUDE_SKY.top[1], endMix));
    sky.addColorStop(.56, mixRgb(PRELUDE_SKY.mid[0], PRELUDE_SKY.mid[1], endMix));
    sky.addColorStop(1, mixRgb(PRELUDE_SKY.low[0], PRELUDE_SKY.low[1], endMix));
    c.fillStyle = sky;
    c.fillRect(0, 0, W, H);

    // 2) 月亮：随镜头推向目标星而滑出画面
    if (preludeState.moonSprite) {
      c.save();
      c.globalAlpha = (1 - push) * .95;
      const moonSize = clamp(Math.min(W, H) * .5, 170, 300);
      const moonX = tx + (W * .8 - tx) * (1 + push * 2.1);
      const moonY = ty + (H * .13 - ty) * (1 + push * 2.1);
      c.drawImage(preludeState.moonSprite, moonX - moonSize / 2, moonY - moonSize / 2, moonSize, moonSize);
      c.restore();
    }

    // 3) 星空：镜头推进时所有星星以目标星为中心向外扩散并淡出，像被吸进那颗星
    for (const star of preludeState.stars) {
      const z = 1 + push * (.7 + star.depth * 2.8) + endMix * (.22 + star.depth * .38);
      const sx = tx + (star.x * W - tx) * z + Math.sin(ambientT * .22 + star.phase) * 2.2;
      const sy = ty + (star.y * H * .84 - ty) * z;
      if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
      const fade = clamp(1 - (z - 1) * .42, 0, 1);
      if (fade <= .02) continue;
      const tw = .62 + .38 * Math.sin(ambientT * star.twinkle + star.phase);
      const alpha = star.alpha * tw * fade * (1 - endMix * .78);
      const size = Math.max(.4, star.size * (1 + (z - 1) * .5) * (1 - endMix * .32));
      c.fillStyle = star.warm ? `rgba(255,236,196,${alpha.toFixed(3)})` : `rgba(214,236,255,${alpha.toFixed(3)})`;
      c.beginPath();
      c.arc(sx, sy, size, 0, TAU);
      c.fill();
      if (star.size > 2.4 && tw > .8) {
        c.fillStyle = star.warm
          ? `rgba(255,224,160,${(alpha * .18).toFixed(3)})`
          : `rgba(190,225,255,${(alpha * .16).toFixed(3)})`;
        c.beginPath();
        c.arc(sx, sy, size * 3.2, 0, TAU);
        c.fill();
      }
    }

    // 4) 远山与小镇灯火（推进时下沉淡出）
    const hillShift = push * H * .14;
    c.save();
    c.globalAlpha = clamp(1 - push * .92, 0, 1);
    c.fillStyle = mixRgb([3, 16, 22], [4, 30, 27], endMix);
    c.beginPath();
    c.moveTo(0, H * .8 + hillShift);
    c.quadraticCurveTo(W * .16, H * .745 + hillShift, W * .34, H * .79 + hillShift);
    c.quadraticCurveTo(W * .52, H * .83 + hillShift, W * .68, H * .775 + hillShift);
    c.quadraticCurveTo(W * .86, H * .73 + hillShift, W, H * .8 + hillShift);
    c.lineTo(W, H + 10);
    c.lineTo(0, H + 10);
    c.closePath();
    c.fill();
    c.fillStyle = mixRgb([2, 10, 15], [3, 20, 18], endMix);
    c.beginPath();
    c.moveTo(0, H * .88 + hillShift);
    c.quadraticCurveTo(W * .3, H * .83 + hillShift, W * .55, H * .87 + hillShift);
    c.quadraticCurveTo(W * .8, H * .91 + hillShift, W, H * .86 + hillShift);
    c.lineTo(W, H + 10);
    c.lineTo(0, H + 10);
    c.closePath();
    c.fill();
    for (const [lx, ly] of preludeState.lights) {
      const px = lx * W;
      const py = ly * H + hillShift;
      const flicker = .65 + .35 * Math.sin(ambientT * 3 + lx * 40);
      c.fillStyle = `rgba(255,196,110,${(.75 * flicker).toFixed(3)})`;
      c.beginPath();
      c.arc(px, py, 1.5 + ly * 1.6, 0, TAU);
      c.fill();
      c.fillStyle = `rgba(255,176,80,${(.18 * flicker).toFixed(3)})`;
      c.beginPath();
      c.arc(px, py, 6 + ly * 5, 0, TAU);
      c.fill();
    }
    c.restore();

    // 4.5) 窗外的小雪（镜头推近星星时淡出）
    const snowFade = 1 - smoothstep(PRELUDE_SKY_OFFSET + 2.0, PRELUDE_SKY_OFFSET + 3.2, roomT);
    if (snowFade > .01) {
      c.save();
      c.fillStyle = "#eaf6ff";
      for (const flake of preludeState.snow) {
        flake.y += flake.speed * dt;
        const fx = flake.x * W + Math.sin(ambientT * flake.sway + flake.phase) * 14;
        const fy = (((flake.y % 1) + 1) % 1) * H;
        c.globalAlpha = (.5 + .5 * Math.pow(Math.sin(ambientT * 1.3 + flake.phase), 2)) * snowFade;
        c.beginPath();
        c.arc(fx, fy, flake.r, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    // 5) 雪橇、圣诞老人、驯鹿与散落的星尘
    updateAndDrawPreludeSanta(c, ts, dt, W, H);

    // 6) 目标星迸出的星屑（适量即可，末段不再堆叠成刺眼白光）
    if (ts >= 5.1 && ts < 6.6) {
      preludeState.sparkAcc += dt * 34;
      while (preludeState.sparkAcc >= 1) {
        preludeState.sparkAcc -= 1;
        const angle = preludeRandom() * TAU;
        const speed = 24 + preludeRandom() * 105 * (.45 + starPower * .5);
        preludeState.sparks.push({
          x: tx,
          y: ty,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * .9,
          age: 0,
          life: .8 + preludeRandom() * .9,
          size: 6 + preludeRandom() * 9.5,
          color: preludeRandom() < .6 ? 0 : (preludeRandom() < .5 ? 2 : 1)
        });
      }
    }
    if (preludeState.sparks.length) {
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let i = preludeState.sparks.length - 1; i >= 0; i -= 1) {
        const s = preludeState.sparks[i];
        s.age += dt;
        if (s.age >= s.life) {
          preludeState.sparks[i] = preludeState.sparks[preludeState.sparks.length - 1];
          preludeState.sparks.pop();
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= .985;
        s.vy = s.vy * .985 + 14 * dt;
        const k = s.age / s.life;
        c.globalAlpha = Math.max(0, Math.pow(1 - k, 1.4));
        const size = s.size * (1 - k * .4);
        c.drawImage(getSparkSprite(s.color), s.x - size / 2, s.y - size / 2, size, size);
      }
      c.restore();
    }

    // 7) 扩散的光环
    while (preludeState.ringIndex < PRELUDE_RING_TIMES.length && t >= PRELUDE_RING_TIMES[preludeState.ringIndex]) {
      preludeState.rings.push({ born: PRELUDE_RING_TIMES[preludeState.ringIndex] });
      preludeState.ringIndex += 1;
    }
    for (let i = preludeState.rings.length - 1; i >= 0; i -= 1) {
      const age = (t - preludeState.rings[i].born) / 1.05;
      if (age >= 1) {
        preludeState.rings.splice(i, 1);
        continue;
      }
      const radius = 16 + (1 - Math.pow(1 - age, 2.2)) * H * .27;
      c.save();
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = `rgba(255,228,164,${(Math.pow(1 - age, 1.6) * .3).toFixed(3)})`;
      c.lineWidth = 1.2 + (1 - age) * 1.2;
      c.beginPath();
      c.ellipse(tx, ty, radius, radius * .94, 0, 0, TAU);
      c.stroke();
      c.restore();
    }

    // 8) 目标星：先轻轻闪烁，镜头聚焦后柔和地亮起，再收束成一颗小星，自然过渡到开场页顶部的星
    const twinkle = .84 + .16 * Math.sin(ts * (3.2 + starPower * 8));
    const settleScale = 1 - settle * .5;
    const core = (1.8 + starPower * 4.6 * twinkle) * (.72 + .28 * settleScale);
    const glowRadius = (16 + starPower * H * .085) * settleScale;
    const flare = (smoothstep(4.3, 5.9, ts) * .45 + smoothstep(5.9, 6.6, ts) * .12) * (1 - settle * .22);
    drawPreludeStar(c, tx, ty, core, glowRadius, flare, (.82 + .14 * twinkle) * (1 - settle * .18), ts);
    if (endMix > .01) {
      c.save();
      const introHalo = c.createRadialGradient(tx, H * .16, 0, tx, H * .16, Math.max(W * .62, H * .5));
      introHalo.addColorStop(0, `rgba(214,178,96,${(.2 * endMix).toFixed(3)})`);
      introHalo.addColorStop(.45, `rgba(60,132,100,${(.09 * endMix).toFixed(3)})`);
      introHalo.addColorStop(1, "rgba(60,132,100,0)");
      c.fillStyle = introHalo;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // 9) 小屋、看窗外的小家伙；最开头则是屋外雪夜的小木屋（末尾与屋内镜头交叠）
    if (roomT < 3.44) drawPreludeRoom(c, roomT, ambientT, W, H);
    drawPreludeOutside(c, t, ambientT, W, H);

    if (preludeState.clock >= PRELUDE_DURATION) {
      finishPrelude(false);
      return;
    }
    preludeState.frameId = requestAnimationFrame(drawPreludeFrame);
  }

  function startPrelude() {
    if (reducedMotion) {
      app.dataset.prelude = "done";
      resumeSceneLoop();
      beginCoverShow();
      return;
    }
    app.dataset.prelude = "playing";
    state.preludeActive = true;
    fitCanvas(preludeCanvas, preludeCtx);
    if (!preludeState.stars.length) buildPreludeStars();
    if (!preludeState.snow.length) buildPreludeSnow();
    if (!preludeState.santaSprite) preludeState.santaSprite = createPreludeSantaSprite();
    if (!preludeState.moonSprite) preludeState.moonSprite = createPreludeMoonSprite();
    buildPreludeOutsideSnow();
    preludeState.trail.length = 0;
    preludeState.sparks.length = 0;
    preludeState.rings.length = 0;
    preludeState.ringIndex = 0;
    preludeState.trailAcc = 0;
    preludeState.sparkAcc = 0;
    preludeState.trailCount = 0;
    preludeState.santa = null;
    preludeState.active = true;
    // 角色贴纸在后台加载：开头先放 2 秒多的「屋外雪夜 → 推窗入屋」镜头，进屋时贴纸通常已经就绪；
    // 万一还没好，前奏时钟会在入屋后 1.7 秒处稍作等待。
    preludeState.friendReady = false;
    preludeState.friendFailed = false;
    preludeState.clock = 0;
    const friend = new Image();
    friend.decoding = "async";
    preludeState.friendSprite = friend;
    friend.onload = () => {
      preludeState.friendReady = true;
    };
    friend.onerror = () => {
      preludeState.friendFailed = true;
    };
    friend.src = "assets/prelude-friend.png?v=4";
    if (friend.complete && friend.naturalWidth) preludeState.friendReady = true;
    // 屋外镜头不需要等待角色贴纸，立刻开始播放
    const now = performance.now();
    preludeState.startTime = now;
    preludeState.lastTime = now;
    cancelAnimationFrame(preludeState.frameId);
    preludeState.frameId = requestAnimationFrame(drawPreludeFrame);
  }

  // 开场前奏为强制完整观看，播放结束后才进入开场页（没有跳过入口）。
  function finishPrelude() {
    if (!state.preludeActive) return;
    state.preludeActive = false;
    preludeState.active = false;
    cancelAnimationFrame(preludeState.frameId);
    preludeState.frameId = 0;
    app.dataset.prelude = "done";
    // 前奏结束后再在后台预载跑酷素材：不和前奏的小家伙贴纸抢带宽，等用户进圣诞树点开时已就绪
    if (state.runner) state.runner.preload();
    resumeSceneLoop();
    beginCoverShow();
  }

  // ————— 开场到圣诞树 ——————
  function renderIntroStep(step) {
    const nextStep = clamp(step, 0, introMessages.length - 1);
    if (nextStep === state.introStep && !introBack.classList.contains("is-hidden")) return;
    const goingBack = nextStep < state.introStep;
    state.introStep = nextStep;
    intro.dataset.step = String(nextStep);
    if (nextStep === 0) {
      resumeCoverConfetti();
    } else {
      pauseCoverConfetti();
      finalizeSantaEgg();
    }

    for (const page of introPageElements) {
      const pageStep = Number(page.dataset.introStep);
      const active = pageStep === nextStep;
      page.classList.toggle("is-active", active);
      page.classList.toggle("is-before", pageStep < nextStep && !active);
      page.setAttribute("aria-hidden", active ? "false" : "true");
    }

    introDots.forEach((dot, index) => {
      dot.classList.toggle("is-active", index === nextStep - 1);
      dot.classList.toggle("is-done", index < nextStep - 1);
    });

    introBottomMessage.textContent = introMessages[nextStep];
    introBack.classList.toggle("is-hidden", nextStep === 0);
    introBack.setAttribute("aria-hidden", nextStep === 0 ? "true" : "false");
    openBtnText.textContent = nextStep === 0
      ? "翻开第一封祝福"
      : nextStep < introMessages.length - 1
        ? "下一封祝福"
        : "点亮圣诞树";
    openBtn.setAttribute("aria-label", openBtnText.textContent);
    introHint.textContent = nextStep === introMessages.length - 1
      ? "四封祝福已收下 · 可以点亮圣诞树"
      : "四封祝福 · 读完后点亮圣诞树";

    if (state.phase === "intro" && nextStep !== 0) {
      playChime(goingBack ? "fold" : "memory");
    }
  }

  function nextIntroStep() {
    if (state.preludeActive) return;
    if (state.phase !== "intro") return;
    if (state.introStep < introMessages.length - 1) {
      renderIntroStep(state.introStep + 1);
    } else {
      openMagic();
    }
  }

  function previousIntroStep() {
    if (state.preludeActive) return;
    if (state.phase !== "intro" || state.introStep <= 0) return;
    renderIntroStep(state.introStep - 1);
  }

  function openMagic() {
    if (state.phase === "magic" || state.introStep < introMessages.length - 1) return;
    state.phase = "magic";
    state.reveal = 0;
    state.progress = 0;
    state.target = 0;
    stopCoverShow();
    app.dataset.phase = "magic";
    magicStage.setAttribute("aria-hidden", "false");
    intro.setAttribute("aria-hidden", "true");
    applyProgressUi(false);
    updateModeUI();
    playChime("open");
    resumeMusic();
    // 卡片本身是纯标题，不依赖照片；解锁后在后台按顺序预载原图，点开时更快。
    window.setTimeout(() => { if (memoriesUnlocked()) preloadMemories(); }, 1200);
    window.setTimeout(() => {
      treeHit.focus({ preventScroll: true });
      if (memoriesUnlocked()) {
        showToast("轻触圣诞树，让回忆沿星轨展开", 3300);
      } else if (runnerUnlocked()) {
        showToast("圣诞寻踪已完成 · 点「抓圣诞老人」把他追回来，解锁全部回忆", 3600);
      } else {
        showToast("圣诞老人藏起来了 · 先点「圣诞寻踪」出发寻找", 3600);
      }
    }, 900);
  }

  // 开场跳过：前奏或开场页期间点击右上角「跳过开场」，直接进入圣诞树主页面。
  function skipOpening() {
    if (state.phase !== "intro") return;
    if (state.preludeActive || app.dataset.prelude === "playing") {
      state.preludeActive = false;
      preludeState.active = false;
      cancelAnimationFrame(preludeState.frameId);
      preludeState.frameId = 0;
      app.dataset.prelude = "done";
      if (state.runner) state.runner.preload();
    }
    stopCoverShow();
    pauseCoverConfetti();
    state.introStep = introMessages.length - 1;
    renderIntroStep(state.introStep);
    openMagic();
  }

  // ————— 照片弹层 —————
  let memoryFocusBeforeModal = null;
  const memoryPreloads = [];
  let memoryPreloadIndex = 0;
  const loadedMemoryArt = new Set();
  const modalImage = $("#modalImage");
  const modalPhotoStatus = $("#modalPhotoStatus");
  const modalPhotoStatusText = $("#modalPhotoStatusText");

  function setMemoryPhotoLoading(loading) {
    memoryModal.classList.toggle("is-photo-loading", loading);
    if (loading) {
      memoryModal.classList.remove("is-photo-error");
      modalPhotoStatusText.textContent = "回忆加载中…";
    }
  }

  // 后台按顺序逐张预载，避免慢网络下一次并发下载全部照片，把正在看的那张也拖慢。
  function preloadNextMemory() {
    if (memoryPreloadIndex >= memories.length) return;
    const memory = memories[memoryPreloadIndex++];
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      loadedMemoryArt.add(memory.art);
      preloadNextMemory();
    };
    image.onerror = preloadNextMemory;
    image.src = memory.art;
    memoryPreloads.push(image);
  }

  function preloadMemories() {
    if (memoryPreloads.length) return;
    preloadNextMemory();
  }

  function renderMemory(index) {
    state.memory = (index + memories.length) % memories.length;
    const memory = memories[state.memory];
    const image = modalImage;
    image.style.aspectRatio = `${memory.width} / ${memory.height}`;
    memoryModal.classList.toggle("is-portrait", memory.height > memory.width);
    $("#memoryTitle").textContent = memory.title;
    $("#memoryStory").textContent = memory.story;
    $("#modalNumber").textContent = `MEMORY ${String(state.memory + 1).padStart(2, "0")}`;
    if (image.getAttribute("src") !== memory.art) {
      // 切换照片时立即隐藏上一张；没预载过的照片显示“加载中”，不会出现每张都像同一张图的错觉。
      memoryModal.classList.remove("is-photo-error");
      memoryModal.classList.add("is-photo-switching");
      setMemoryPhotoLoading(!loadedMemoryArt.has(memory.art));
      image.alt = memory.title;
      image.src = memory.art;
      if (image.complete && image.naturalWidth > 0) {
        loadedMemoryArt.add(memory.art);
        memoryModal.classList.remove("is-photo-loading", "is-photo-switching");
      }
    } else if (!(image.complete && image.naturalWidth > 0)) {
      memoryModal.classList.add("is-photo-switching");
      setMemoryPhotoLoading(!loadedMemoryArt.has(memory.art));
    } else {
      memoryModal.classList.remove("is-photo-loading", "is-photo-switching", "is-photo-error");
    }
  }

  function retryMemoryPhoto() {
    if (!memoryModal.classList.contains("is-photo-error")) return;
    const memory = memories[state.memory];
    const base = memory.art.split("&retry=")[0];
    memoryModal.classList.add("is-photo-switching");
    setMemoryPhotoLoading(true);
    modalImage.src = `${base}&retry=${Date.now()}`;
  }

  function openMemory(index) {
    if (!memoriesUnlocked()) {
      promptLocked("memories");
      return;
    }
    memoryFocusBeforeModal = document.activeElement;
    state.modalOpen = true;
    renderMemory(index);
    memoryModal.classList.add("is-open");
    memoryModal.setAttribute("aria-hidden", "false");
    playChime("memory");
    window.setTimeout(() => $("#modalClose").focus({ preventScroll: true }), 50);
  }

  function closeMemory() {
    if (!state.modalOpen) return;
    state.modalOpen = false;
    memoryModal.classList.remove("is-open");
    memoryModal.setAttribute("aria-hidden", "true");
    if (memoryFocusBeforeModal && document.contains(memoryFocusBeforeModal)) {
      memoryFocusBeforeModal.focus({ preventScroll: true });
    }
  }

  function changeMemory(direction) {
    renderMemory(state.memory + direction);
    playChime("memory");
  }

  // ————— 祝福语模式 —————
  const wishTimers = new Set();

  function scheduleWishTask(callback, delay) {
    const timer = window.setTimeout(() => {
      wishTimers.delete(timer);
      callback();
    }, delay);
    wishTimers.add(timer);
    return timer;
  }

  function clearWishTasks() {
    for (const timer of wishTimers) window.clearTimeout(timer);
    wishTimers.clear();
  }

  function writableWishCards() {
    return wishCards.filter(card => window.getComputedStyle(card).display !== "none");
  }

  function writtenWishCards() {
    return writableWishCards().filter(card => !!(card.dataset.wish || "").trim());
  }

  function canFinishWishes() {
    return writtenWishCards().length >= 1;
  }

  function updateWishProgress() {
    const total = writableWishCards().length;
    const done = writtenWishCards().length;
    if (wishProgress) wishProgress.textContent = `已封存 ${done} / ${total}`;
    if (wishHintText) {
      wishHintText.textContent = done > 0
        ? "可继续写信封，也可以点击底部收下祝福"
        : "拖动信封可移动 · 至少写 1 封";
    }
    if (finishWishBtn) {
      const final = greetingMode.classList.contains("is-final-wish");
      const merging = greetingMode.classList.contains("is-merging");
      finishWishBtn.disabled = final || merging || done < 1;
      finishWishBtn.textContent = final
        ? "✦ 祝福已送达"
        : merging
          ? "✦ 愿望正在汇聚…"
          : done > 0
            ? `✦ 收下祝福 · 已写 ${done} 封`
            : "✦ 至少写 1 封";
    }
  }

  function updateWishCardAccess() {
    const writable = greetingMode.classList.contains("is-wish-page");
    for (const card of wishCards) {
      const span = card.querySelector("span");
      const written = card.dataset.wish || "";
      const label = written.trim() ? written : (span.dataset.originalLabel || span.textContent);
      card.setAttribute("aria-label", writable
        ? `信封：${label}，${written.trim() ? "已写下愿望，点击修改" : "点击写下愿望"}`
        : `贺卡：${label}，可以拖动`);
    }
  }

  function resetWishFlow() {
    clearWishTasks();
    closeWishComposer(false);
    greetingMode.classList.remove(
      "is-wish-page",
      "is-writing",
      "is-merging",
      "is-final-wish",
      "is-forming-light",
      "is-light-launching",
      "is-fireworks"
    );
    clearFireworks();
    resumeSceneLoop();
    for (const card of wishCards) {
      card.classList.remove("is-selected", "has-written-wish");
      card.dataset.suppressClick = "false";
      card.dataset.dx = "0";
      card.dataset.dy = "0";
      card.dataset.wish = "";
      card.removeAttribute("title");
      card.style.setProperty("--dx", "0px");
      card.style.setProperty("--dy", "0px");
      card.style.removeProperty("animation");
      const span = card.querySelector("span");
      if (span.dataset.originalLabel) span.textContent = span.dataset.originalLabel;
    }
    wishText.classList.remove("is-changing");
    state.wishSelectedCard = null;
    updateWishCardAccess();
    updateWishProgress();
  }

  function renderWish(index, animated = true) {
    resetWishFlow();
    state.wish = (index + wishes.length) % wishes.length;
    const apply = () => {
      wishText.textContent = wishes[state.wish].text;
      wishSubtext.textContent = wishes[state.wish].subtext;
      wishIndex.textContent = `${state.wish + 1} / ${wishes.length}`;
      wishText.classList.remove("is-changing");
      greetingMode.classList.toggle("is-wish-page", state.wish === wishes.length - 1);
      updateWishCardAccess();
      updateWishProgress();
    };
    if (animated) {
      wishText.classList.add("is-changing");
      scheduleWishTask(apply, reducedMotion ? 0 : 180);
    } else {
      apply();
    }
  }

  function openGreeting() {
    if (state.greeting || state.runnerOpen || state.sleuthOpen) return;
    if (!memoriesUnlocked()) {
      promptLocked("memories");
      return;
    }
    state.wasExpandedBeforeGreeting = state.target > .5;
    state.greeting = true;
    app.dataset.greeting = "true";
    greetingMode.setAttribute("aria-hidden", "false");
    state.target = 0;
    updateModeUI();
    state.wish = wishes.length - 1;
    renderWish(state.wish, false);
    playChime("wish");
    window.setTimeout(() => wishCards[0].focus({ preventScroll: true }), 450);
  }

  function closeGreeting() {
    if (!state.greeting) return;
    resetWishFlow();
    state.greeting = false;
    app.dataset.greeting = "false";
    greetingMode.setAttribute("aria-hidden", "true");
    if (state.wasExpandedBeforeGreeting) state.target = 1;
    updateModeUI();
    window.setTimeout(() => expandBtn.focus({ preventScroll: true }), 100);
  }

  function closeWishComposer(restoreFocus = true) {
    const card = state.wishSelectedCard;
    wishComposer.classList.remove("is-open");
    wishComposer.setAttribute("aria-hidden", "true");
    greetingMode.classList.remove("is-writing");
    if (card) card.classList.remove("is-selected");
    state.wishComposerOpen = false;
    if (restoreFocus && card) card.focus({ preventScroll: true });
  }

  function syncComposerViewport() {
    const viewport = window.visualViewport;
    const height = viewport ? viewport.height : window.innerHeight;
    const top = viewport ? viewport.offsetTop : 0;
    wishComposer.style.setProperty("--composer-height", `${Math.round(height)}px`);
    wishComposer.style.setProperty("--composer-top", `${Math.round(top)}px`);
  }

  function openWishComposer(card) {
    if (!greetingMode.classList.contains("is-wish-page")
      || greetingMode.classList.contains("is-merging")
      || greetingMode.classList.contains("is-final-wish")) return;
    state.wishSelectedCard = card;
    state.wishComposerOpen = true;
    syncComposerViewport();
    const existing = card.dataset.wish || "";
    wishInput.value = existing;
    wishCharCount.textContent = `${existing.length} / ${wishInput.maxLength}`;
    card.classList.add("is-selected");
    greetingMode.classList.add("is-writing");
    wishComposer.classList.add("is-open");
    wishComposer.setAttribute("aria-hidden", "false");
    playChime("memory");
    window.setTimeout(() => wishInput.focus({ preventScroll: true }), 120);
  }

  function startWishLightSequence() {
    if (!greetingMode.classList.contains("is-final-wish")
      || greetingMode.classList.contains("is-merging")) return;
    const copyRect = greetingMode.querySelector(".greeting-copy").getBoundingClientRect();
    const textRect = {
      left: copyRect.left,
      top: copyRect.top,
      width: copyRect.width,
      height: copyRect.height
    };
    greetingMode.classList.add("is-forming-light");
    launchFinalFireworks(textRect);
  }

  function startWishMerge() {
    if (!canFinishWishes()
      || greetingMode.classList.contains("is-merging")
      || greetingMode.classList.contains("is-final-wish")) return;
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight * .48;
    const visibleCards = wishCards.filter(card => window.getComputedStyle(card).display !== "none");
    visibleCards.forEach((card, index) => {
      const rect = card.getBoundingClientRect();
      const mergeX = centerX - (rect.left + rect.width / 2);
      const mergeY = centerY - (rect.top + rect.height / 2);
      card.style.setProperty("--merge-x", `${mergeX.toFixed(1)}px`);
      card.style.setProperty("--merge-y", `${mergeY.toFixed(1)}px`);
      card.style.setProperty("--merge-mid-x", `${(mergeX * .58).toFixed(1)}px`);
      card.style.setProperty(
        "--merge-mid-y",
        `${(mergeY * .58 + (index % 2 ? 42 : -36)).toFixed(1)}px`
      );
      card.style.setProperty("--merge-delay", `${(index * .035).toFixed(3)}s`);
    });
    greetingMode.classList.remove("is-writing");
    greetingMode.classList.add("is-merging");
    updateWishProgress();
    playChime("wish");

    scheduleWishTask(() => {
      greetingMode.classList.remove("is-merging");
      greetingMode.classList.add("is-final-wish");
      wishText.textContent = finalBlessing;
      wishSubtext.textContent = "所有信封已经化作今晚最亮的祝福。";
      wishIndex.textContent = "✦";
      updateWishProgress();
      playChime("expand");
      scheduleWishTask(startWishLightSequence, reducedMotion ? 45 : 900);
    }, reducedMotion ? 90 : 1460);
  }

  function submitWishForm() {
    const value = wishInput.value.trim();
    if (!value) {
      wishForm.classList.remove("is-shaking");
      void wishForm.offsetWidth;
      wishForm.classList.add("is-shaking");
      wishInput.focus({ preventScroll: true });
      return;
    }
    const selectedCard = state.wishSelectedCard;
    closeWishComposer(false);
    if (selectedCard) {
      selectedCard.dataset.wish = value;
      selectedCard.title = value;
      selectedCard.querySelector("span").textContent = value;
      selectedCard.classList.add("has-written-wish");
    }
    updateWishCardAccess();
    updateWishProgress();
    showToast("愿望已封进信封 · 可以继续写或收下祝福", 2200);
    playChime("memory");
  }

  function setupDraggableCards() {
    for (const card of wishCards) {
      const label = card.querySelector("span");
      label.dataset.originalLabel = label.textContent;
      let startX = 0;
      let startY = 0;
      let originX = 0;
      let originY = 0;
      let minDx = -180, maxDx = 180, minDy = -140, maxDy = 140;
      let pointerId = null;
      let moved = false;

      card.addEventListener("pointerdown", event => {
        if (greetingMode.classList.contains("is-merging") || greetingMode.classList.contains("is-final-wish")) return;
        pointerId = event.pointerId;
        startX = event.clientX;
        startY = event.clientY;
        originX = Number(card.dataset.dx || 0);
        originY = Number(card.dataset.dy || 0);
        moved = false;
        card.dataset.suppressClick = "false";
        // Allow the envelope to be dragged anywhere inside the viewport.
        const rect = card.getBoundingClientRect();
        const baseLeft = rect.left - originX;
        const baseTop = rect.top - originY;
        minDx = Math.min(0, 6 - baseLeft);
        maxDx = Math.max(0, window.innerWidth - rect.width - 6 - baseLeft);
        minDy = Math.min(0, 6 - baseTop);
        maxDy = Math.max(0, window.innerHeight - rect.height - 6 - baseTop);
        card.setPointerCapture(pointerId);
        card.style.animationPlayState = "paused";
      });
      card.addEventListener("pointermove", event => {
        if (event.pointerId !== pointerId) return;
        const deltaX = event.clientX - startX;
        const deltaY = event.clientY - startY;
        if (!moved && Math.hypot(deltaX, deltaY) < 5) return;
        moved = true;
        const dx = clamp(originX + deltaX, minDx, maxDx);
        const dy = clamp(originY + deltaY, minDy, maxDy);
        card.dataset.dx = String(dx);
        card.dataset.dy = String(dy);
        card.style.setProperty("--dx", `${dx}px`);
        card.style.setProperty("--dy", `${dy}px`);
      });
      const release = event => {
        if (event.pointerId !== pointerId) return;
        pointerId = null;
        if (moved) card.dataset.suppressClick = "true";
        card.style.animationPlayState = "";
        window.setTimeout(() => {
          card.dataset.suppressClick = "false";
        }, 90);
      };
      card.addEventListener("pointerup", release);
      card.addEventListener("pointercancel", release);
      card.addEventListener("click", event => {
        if (card.dataset.suppressClick === "true") {
          event.preventDefault();
          return;
        }
        if (greetingMode.classList.contains("is-wish-page")) openWishComposer(card);
      });
    }
    updateWishCardAccess();
  }

  // ————— 拆礼物模式 —————
  const giftTimers = new Set();
  const giftTiles = [];

  function scheduleGiftTask(callback, delay) {
    const timer = window.setTimeout(() => {
      giftTimers.delete(timer);
      callback();
    }, delay);
    giftTimers.add(timer);
    return timer;
  }

  function clearGiftTasks() {
    for (const timer of giftTimers) window.clearTimeout(timer);
    giftTimers.clear();
  }

  function openedGiftCount() {
    return gifts.filter(gift => gift.unwrapped).length;
  }

  function nextUnwrappedIndex(fromIndex) {
    for (let offset = 1; offset < gifts.length; offset += 1) {
      const index = (fromIndex + offset) % gifts.length;
      if (!gifts[index].unwrapped) return index;
    }
    return -1;
  }

  function buildGiftTray() {
    const fragment = document.createDocumentFragment();
    gifts.forEach((gift, index) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "gift-tile";
      tile.dataset.giftTile = String(index);
      tile.style.setProperty("--gift-a", gift.colors[0]);
      tile.style.setProperty("--gift-b", gift.colors[1]);
      tile.innerHTML = `
        <span class="gift-art" aria-hidden="true">
          <i class="gift-art-glow"></i>
          <i class="gift-art-body"></i>
          <i class="gift-art-lid"></i>
          <i class="gift-art-ribbon"></i>
          <i class="gift-art-bow"></i>
          <i class="gift-art-star">✦</i>
        </span>
        <b class="gift-tile-no">GIFT ${String(index + 1).padStart(2, "0")}</b>
        <span class="gift-tile-state">轻触拆开</span>`;
      fragment.appendChild(tile);
      giftTiles.push(tile);
    });
    giftTray.appendChild(fragment);
  }

  function renderGiftTray() {
    const opened = openedGiftCount();
    giftProgress.textContent = `已拆开 ${opened} / ${gifts.length}`;
    giftMode.classList.toggle("is-complete", opened === gifts.length);
    for (const tile of giftTiles) {
      const index = Number(tile.dataset.giftTile);
      const gift = gifts[index];
      const isOpened = !!gift.unwrapped;
      tile.classList.toggle("is-opened", isOpened);
      tile.querySelector(".gift-art").classList.toggle("is-open", isOpened);
      tile.querySelector(".gift-tile-state").textContent = isOpened ? "已拆开 · 点击重温" : "轻触拆开";
      tile.setAttribute("aria-label", `礼物 ${index + 1}：${gift.name}，${isOpened ? "已拆开，点击重温" : "尚未拆开，点击拆开"}`);
    }
    const remaining = gifts.length - opened;
    giftBadge.textContent = remaining > 0 ? String(remaining) : "✓";
    giftBadge.classList.toggle("is-done", remaining === 0);
    giftBtn.setAttribute("aria-label", remaining > 0 ? `拆礼物，还有 ${remaining} 份未拆开` : "拆礼物，已全部拆开");
  }

  function syncGiftTreeObjects() {
    for (const object of worldObjects) {
      if (object.kind !== "gift" || !object.element) continue;
      const gift = gifts[object.giftIndex];
      object.element.classList.toggle("is-opened", !!gift.unwrapped);
      object.element.setAttribute("aria-label", gift.unwrapped
        ? `礼物 ${object.giftIndex + 1}：${gift.name}，已拆开，点击重温`
        : `拆开礼物 ${object.giftIndex + 1}：${gift.name}`);
    }
  }

  function openGiftMode() {
    if (state.phase !== "magic" || state.greeting || state.giftOpen || state.modalOpen || state.runnerOpen || state.sleuthOpen) return false;
    if (!memoriesUnlocked()) {
      promptLocked("memories");
      return false;
    }
    state.giftOpen = true;
    app.dataset.gifts = "true";
    giftMode.setAttribute("aria-hidden", "false");
    renderGiftTray();
    positionWorldObjects(performance.now() / 1000);
    playChime("memory");
    window.setTimeout(() => {
      if (!state.giftOpen || state.giftModalOpen) return;
      const tile = giftTiles.find(item => !gifts[Number(item.dataset.giftTile)].unwrapped) || giftTiles[0];
      if (tile) tile.focus({ preventScroll: true });
    }, 160);
    return true;
  }

  function closeGiftMode() {
    if (!state.giftOpen) return;
    closeGiftModal(false);
    state.giftOpen = false;
    app.dataset.gifts = "false";
    giftMode.setAttribute("aria-hidden", "true");
    positionWorldObjects(performance.now() / 1000);
    resumeSceneLoop();
    playChime("fold");
    window.setTimeout(() => giftBtn.focus({ preventScroll: true }), 100);
  }

  function renderGiftPanel() {
    const index = state.giftIndex;
    const gift = gifts[index];
    const stage = state.giftStage;
    giftPanel.dataset.stage = stage;
    giftPanel.classList.toggle("is-received", stage === "opened" && !!gift.received);
    giftBigArt.classList.toggle("is-open", stage === "opened");
    giftBigArt.style.setProperty("--gift-a", gift.colors[0]);
    giftBigArt.style.setProperty("--gift-b", gift.colors[1]);
    giftBig.disabled = stage !== "wrapped";
    giftBig.setAttribute("aria-label", stage === "wrapped"
      ? `拆开礼物 ${index + 1}：${gift.name}`
      : `礼物 ${index + 1}：${gift.name}`);
    giftCardKicker.textContent = `GIFT ${String(index + 1).padStart(2, "0")} · ${gift.title.toUpperCase()}`;
    giftGlyph.textContent = gift.glyph;
    giftTitle.textContent = gift.name;
    giftMessage.textContent = gift.message;
    giftCardNo.textContent = gift.note;
    giftActions.classList.toggle("is-busy", stage === "unwrapping");
    giftBackBtn.textContent = "返回礼物堆";
    if (stage === "wrapped") {
      giftPrimaryBtn.textContent = "拆开礼物 ✦";
      giftPrimaryBtn.dataset.action = "unwrap";
    } else if (stage === "unwrapping") {
      giftPrimaryBtn.textContent = "正在拆开…";
      giftPrimaryBtn.dataset.action = "none";
    } else if (!gift.received) {
      giftPrimaryBtn.textContent = "收下礼物 ✦";
      giftPrimaryBtn.dataset.action = "receive";
    } else if (nextUnwrappedIndex(index) >= 0) {
      giftPrimaryBtn.textContent = "下一份礼物 →";
      giftPrimaryBtn.dataset.action = "next";
    } else {
      giftPrimaryBtn.textContent = "回到礼物堆";
      giftPrimaryBtn.dataset.action = "back";
    }
  }

  function openGift(index) {
    if (!state.giftOpen) return;
    clearGiftTasks();
    state.giftIndex = (index + gifts.length) % gifts.length;
    state.giftStage = gifts[state.giftIndex].unwrapped ? "opened" : "wrapped";
    state.giftModalOpen = true;
    app.dataset.giftModal = "true";
    renderGiftPanel();
    giftModal.classList.add("is-open");
    giftModal.setAttribute("aria-hidden", "false");
    window.setTimeout(() => {
      if (!state.giftModalOpen) return;
      const target = state.giftStage === "wrapped" ? giftBig : giftPrimaryBtn;
      if (target && !target.disabled) target.focus({ preventScroll: true });
    }, 140);
  }

  function closeGiftModal(restoreFocus = true) {
    if (!state.giftModalOpen) return;
    clearGiftTasks();
    state.giftModalOpen = false;
    state.giftStage = "wrapped";
    delete app.dataset.giftModal;
    giftModal.classList.remove("is-open");
    giftModal.setAttribute("aria-hidden", "true");
    if (state.giftOpen) {
      renderGiftTray();
      if (restoreFocus) {
        const tile = giftTiles[state.giftIndex];
        if (tile) window.setTimeout(() => tile.focus({ preventScroll: true }), 90);
      }
    }
  }

  function startGiftUnwrap() {
    if (!state.giftModalOpen || state.giftStage !== "wrapped") return;
    state.giftStage = "unwrapping";
    renderGiftPanel();
    playChime("unwrap");
    scheduleGiftTask(finishGiftUnwrap, reducedMotion ? 160 : 1240);
  }

  function finishGiftUnwrap() {
    if (!state.giftModalOpen) return;
    const gift = gifts[state.giftIndex];
    gift.unwrapped = true;
    state.giftStage = "opened";
    renderGiftPanel();
    syncGiftTreeObjects();
    renderGiftTray();
    playChime("gift");
    scheduleGiftTask(() => {
      if (state.giftModalOpen && state.giftStage === "opened") giftPrimaryBtn.focus({ preventScroll: true });
    }, 70);
  }

  function receiveGift() {
    if (!state.giftModalOpen || state.giftStage !== "opened") return;
    const gift = gifts[state.giftIndex];
    if (!gift.unwrapped) return;
    gift.received = true;
    renderGiftPanel();
    renderGiftTray();
    playChime("memory");
    const opened = openedGiftCount();
    showToast(opened === gifts.length
      ? "五份礼物全部收下啦 ✦"
      : `已收下「${gift.name}」· ${opened} / ${gifts.length}`, 2000);
  }

  function handleGiftPrimary() {
    const action = giftPrimaryBtn.dataset.action;
    if (action === "unwrap") {
      startGiftUnwrap();
    } else if (action === "receive") {
      receiveGift();
    } else if (action === "next") {
      const next = nextUnwrappedIndex(state.giftIndex);
      if (next >= 0) openGift(next);
      else closeGiftModal();
    } else if (action === "back") {
      closeGiftModal();
    }
  }

  function openGiftFromTree(index) {
    if (state.phase !== "magic" || state.greeting) return;
    if (!state.giftOpen && !openGiftMode()) return;
    openGift(index);
  }

  // ————— 玩法说明 —————
  function openSheet() {
    if (state.runnerOpen || state.sleuthOpen) return;
    state.sheetOpen = true;
    aboutSheet.classList.add("is-open");
    aboutSheet.setAttribute("aria-hidden", "false");
    window.setTimeout(() => $("#sheetClose").focus({ preventScroll: true }), 50);
  }

  function closeSheet() {
    if (!state.sheetOpen) return;
    state.sheetOpen = false;
    aboutSheet.classList.remove("is-open");
    aboutSheet.setAttribute("aria-hidden", "true");
    $("#aboutBtn").focus({ preventScroll: true });
  }

  // ————— 抓住圣诞老人 · 跑酷 —————
  function openRunner(options) {
    if (state.phase !== "magic" || state.runnerOpen || state.sleuthOpen || !state.runner) return;
    if (state.greeting || state.giftOpen || state.modalOpen || state.sheetOpen || state.wishComposerOpen) return;
    if (!runnerUnlocked()) {
      promptLocked("runner");
      return;
    }
    state.runnerOpen = true;
    app.dataset.runner = "true";
    runnerMode.setAttribute("aria-hidden", "false");
    playChime("memory");
    state.runner.open(options || {});
  }

  // ————— 圣诞寻踪 · 推理找圣诞老人 —————
  function openSleuth() {
    if (state.phase !== "magic" || state.sleuthOpen || state.runnerOpen || !state.runner) return;
    if (state.greeting || state.giftOpen || state.modalOpen || state.sheetOpen || state.wishComposerOpen) return;
    state.sleuthOpen = true;
    app.dataset.sleuth = "true";
    sleuthMode.setAttribute("aria-hidden", "false");
    playChime("memory");
    state.runner.openSleuth();
  }

  function closeSleuth(reason = "quit") {
    if (!state.sleuthOpen) return;
    state.sleuthOpen = false;
    app.dataset.sleuth = "false";
    sleuthMode.setAttribute("aria-hidden", "true");
    if (state.runner) state.runner.closeSleuth();
    positionWorldObjects(performance.now() / 1000);
    resumeSceneLoop();
    playChime("fold");
    if (reason === "saved" || (reason === "quit" && progress.sleuth)) {
      showToast("寻踪进度已自动保存 · 下次进入「圣诞寻踪」可以接着查", 3200);
    }
    window.setTimeout(() => {
      if (state.phase === "magic" && !state.sleuthOpen && !state.runnerOpen) sleuthBtn.focus({ preventScroll: true });
    }, 140);
  }

  // 圣诞寻踪七站全部通关（最终结局读完）：回到主页面并解锁「抓圣诞老人」
  function completeSleuth() {
    if (state.sleuthOpen) {
      state.sleuthOpen = false;
      app.dataset.sleuth = "false";
      sleuthMode.setAttribute("aria-hidden", "true");
      if (state.runner) state.runner.closeSleuth();
      positionWorldObjects(performance.now() / 1000);
      resumeSceneLoop();
    }
    markSleuthDone();
    playChime("open");
    showToast("圣诞寻踪通关！回忆、礼物与愿望已解锁 · 「抓圣诞老人」也已开放，可随时再挑战", 4600);
    window.setTimeout(() => {
      if (state.phase === "magic" && !state.sleuthOpen && !state.runnerOpen) runnerBtn.focus({ preventScroll: true });
    }, 180);
  }

  // 推理游戏里找到圣诞老人、他撒腿逃跑：无缝切进跑酷，倒计时直接开追
  // 圣诞寻踪第 4 站：幻影夺路而逃 → 直接在寻踪里开跑跑酷追捕（不离开剧情）；
  // 拦下幻影后由 closeRunner("finished") 回到寻踪继续第 4 站结尾，并无缝衔接第 5 站「冰封旧工坊」。
  function startChaseFromSleuth() {
    if (!state.sleuthOpen || state.runnerOpen || !state.runner) return;
    state.runnerOpen = true;
    state.chaseActive = true;
    app.dataset.runner = "true";
    runnerMode.setAttribute("aria-hidden", "false");
    playChime("open");
    state.runner.open({ autoStart: true, storyChase: true });
  }

  function closeRunner(reason = "quit") {
    if (!state.runnerOpen) return;
    const wasChase = state.chaseActive;
    state.runnerOpen = false;
    state.chaseActive = false;
    app.dataset.runner = "false";
    runnerMode.setAttribute("aria-hidden", "true");
    if (state.runner) state.runner.close();
    if (wasChase) {
      if (reason === "finished") {
        // 拦下幻影：回到圣诞寻踪，继续第 4 站结尾剧情并衔接第 5 站
        playChime("open");
        if (state.runner) state.runner.resumeSleuthAfterChase();
      } else {
        // 追捕途中暂停并返回主页面：寻踪进度已自动保存到「追上去」这一步
        closeSleuth("saved");
      }
      return;
    }
    positionWorldObjects(performance.now() / 1000);
    resumeSceneLoop();
    playChime("fold");
    if (reason === "finished") {
      showToast("抓到圣诞老人啦！回忆、礼物与愿望都已解锁 · 圣诞快乐", 4400);
    } else if (progress.runner) {
      showToast("跑酷进度已自动保存 · 下次进入「抓圣诞老人」可以继续追赶", 3200);
    }
    window.setTimeout(() => {
      if (state.phase === "magic" && !state.runnerOpen && !state.sleuthOpen) runnerBtn.focus({ preventScroll: true });
    }, 140);
  }

  function updateMemoryCount() {
    $("#memoryCount").textContent = String(memories.length);
  }

  // ————— 拖动旋转舞台 & 再次点击收起 —————
  function setupStageDrag() {
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let lastTime = 0;
    let totalMove = 0;
    let maxTravel = 0;

    const interactiveSelector = "button, input, [role='button'], .tree-hit, .memory-card, .greeting-mode, .memory-modal, .about-sheet";

    magicStage.addEventListener("pointerdown", event => {
      if (state.phase !== "magic" || state.greeting || state.giftOpen || state.modalOpen || state.runnerOpen || state.sleuthOpen) return;
      if (event.target.closest(interactiveSelector)) return;
      pointerId = event.pointerId;
      startX = lastX = event.clientX;
      startY = event.clientY;
      lastTime = performance.now();
      totalMove = 0;
      maxTravel = 0;
      state.dragging = true;
      app.dataset.dragging = "true";
      magicStage.setPointerCapture(pointerId);
      event.preventDefault();
    });

    magicStage.addEventListener("pointermove", event => {
      if (!state.dragging || event.pointerId !== pointerId) return;
      const now = performance.now();
      const deltaX = event.clientX - lastX;
      const elapsed = Math.max(8, now - lastTime);
      state.pointerRotationOffset += deltaX * .0062;
      state.velocity = clamp(state.velocity * .35 + (deltaX * .0062 / elapsed) * 16 * .65, -1.5, 1.5);
      lastX = event.clientX;
      lastTime = now;
      totalMove += Math.abs(deltaX) + Math.abs(event.clientY - startY) * .25;
      maxTravel = Math.max(maxTravel, Math.hypot(event.clientX - startX, event.clientY - startY));
    });

    const endDrag = event => {
      if (!state.dragging || event.pointerId !== pointerId) return;
      state.dragging = false;
      app.dataset.dragging = "false";
      pointerId = null;
      if (totalMove > 14) state.velocity = state.velocity || .35;
      // 没有拖动、只是轻点空白处：展开状态下再次点击就收拢回圣诞树。
      if (event.type === "pointerup" && maxTravel < 8 && state.target > .5 && !state.giftOpen) {
        setExpansionTarget(0, { announce: true });
      }
    };
    magicStage.addEventListener("pointerup", endDrag);
    magicStage.addEventListener("pointercancel", endDrag);
  }

  // ————— 事件绑定 —————
  function bindEvents() {
    $("#openBtn").addEventListener("click", nextIntroStep);
    introBack.addEventListener("click", previousIntroStep);
    if (skipIntroBtn) skipIntroBtn.addEventListener("click", skipOpening);

    // 玩法说明里的“重置游戏进度”：点一下进入待确认，4 秒内再点一次才真正清空
    const resetBtn = $("#resetProgressBtn");
    const resetNote = $("#resetProgressNote");
    let resetArmedUntil = 0;
    let resetArmTimer = 0;
    const disarmReset = () => {
      resetArmedUntil = 0;
      window.clearTimeout(resetArmTimer);
      if (resetBtn) { resetBtn.classList.remove("is-armed"); resetBtn.textContent = "重置游戏进度 · 重新体验解锁流程"; }
      if (resetNote) resetNote.textContent = "点一下后需再点一次确认；也可以在网址后加 ?reset=1 打开，自动清空进度";
    };
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        const now = performance.now();
        if (now < resetArmedUntil) {
          disarmReset();
          resetAllProgress(true);
          return;
        }
        resetArmedUntil = now + 4000;
        resetBtn.classList.add("is-armed");
        resetBtn.textContent = "再点一次 · 确认清空全部进度";
        if (resetNote) resetNote.textContent = "将清空：寻踪进度、剧情解锁、跑酷检查点（4 秒内有效）";
        window.clearTimeout(resetArmTimer);
        resetArmTimer = window.setTimeout(disarmReset, 4000);
      });
    }

    treeHit.addEventListener("click", () => {
      if (state.phase !== "magic") return;
      setExpansionTarget(state.target > .5 ? 0 : 1, { announce: true });
    });
    treeHit.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        treeHit.click();
      }
    });

    expandBtn.addEventListener("click", () => {
      setExpansionTarget(state.target > .5 ? 0 : 1, { announce: true });
    });
    $("#wishBtn").addEventListener("click", openGreeting);
    $("#exitGreeting").addEventListener("click", closeGreeting);
    finishWishBtn.addEventListener("click", startWishMerge);

    giftBtn.addEventListener("click", () => openGiftMode());
    $("#exitGifts").addEventListener("click", closeGiftMode);
    giftTray.addEventListener("click", event => {
      const tile = event.target.closest(".gift-tile");
      if (tile) openGift(Number(tile.dataset.giftTile));
    });
    giftBig.addEventListener("click", startGiftUnwrap);
    giftPrimaryBtn.addEventListener("click", handleGiftPrimary);
    giftBackBtn.addEventListener("click", () => closeGiftModal());
    $("#giftClose").addEventListener("click", () => closeGiftModal());
    $("#giftModalBackdrop").addEventListener("click", () => closeGiftModal());
    wishForm.addEventListener("submit", event => {
      event.preventDefault();
      submitWishForm();
    });
    wishInput.addEventListener("input", () => {
      wishCharCount.textContent = `${wishInput.value.length} / ${wishInput.maxLength}`;
      wishForm.classList.remove("is-shaking");
    });
    $("#composerClose").addEventListener("click", () => closeWishComposer());
    $("#composerCancel").addEventListener("click", () => closeWishComposer());
    $("#composerBackdrop").addEventListener("click", () => closeWishComposer());

    expansionRange.addEventListener("input", () => {
      setExpansionTarget(Number(expansionRange.value) / 100);
    });
    expansionRange.addEventListener("change", () => {
      if (state.target > .5) playChime("expand");
    });
    $("#zoomOut").addEventListener("click", () => changeZoom(-.05));
    $("#zoomIn").addEventListener("click", () => changeZoom(.05));

    objectsLayer.addEventListener("click", event => {
      const card = event.target.closest("[data-memory]");
      if (card) {
        openMemory(Number(card.dataset.memory));
        return;
      }
      const giftBox = event.target.closest("[data-gift]");
      if (giftBox) openGiftFromTree(Number(giftBox.dataset.gift));
    });

    $("#modalClose").addEventListener("click", closeMemory);
    $("#modalBackdrop").addEventListener("click", closeMemory);
    $("#memoryPrev").addEventListener("click", () => changeMemory(-1));
    $("#memoryNext").addEventListener("click", () => changeMemory(1));
    modalImage.addEventListener("load", () => {
      const src = modalImage.getAttribute("src");
      if (!src) return;
      loadedMemoryArt.add(src);
      loadedMemoryArt.add(src.split("&retry=")[0]);
      memoryModal.classList.remove("is-photo-loading", "is-photo-switching", "is-photo-error");
    });
    modalImage.addEventListener("error", () => {
      if (!modalImage.getAttribute("src")) return;
      memoryModal.classList.remove("is-photo-loading", "is-photo-switching");
      memoryModal.classList.add("is-photo-error");
      modalPhotoStatusText.textContent = "照片加载失败 · 点击重试";
    });
    modalPhotoStatus.addEventListener("click", retryMemoryPhoto);

    $("#aboutBtn").addEventListener("click", openSheet);
    $("#sheetClose").addEventListener("click", closeSheet);
    $("#sheetBackdrop").addEventListener("click", closeSheet);

    soundBtn.addEventListener("click", toggleSound);
    runnerBtn.addEventListener("click", () => openRunner());
    sleuthBtn.addEventListener("click", openSleuth);

    // 自动播放被拦截时，任意一次点击 / 触摸 / 按键都立即解锁声音，前奏和开场页也从一开始就有音乐。
    ["pointerdown", "pointerup", "click", "touchstart", "touchend", "keydown", "mousedown"].forEach(type => {
      window.addEventListener(type, resumeMusic, { capture: true, passive: true });
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopMusic();
        if (audioContext && audioContext.state === "running") audioContext.suspend();
      } else if (state.sound && !(state.runnerOpen && state.runner && state.runner.isPaused())) {
        resumeMusic();
      }
    });

    window.addEventListener("resize", () => {
      fitCanvas(starCanvas, starCtx);
      fitCanvas(treeCanvas, treeCtx);
      fitCanvas(preludeCanvas, preludeCtx);
      fitFireworksCanvas();
      fitNightSkyCanvas();
      fitConfettiCanvas();
      syncComposerViewport();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncComposerViewport);
      window.visualViewport.addEventListener("scroll", syncComposerViewport);
    }

    window.addEventListener("keydown", event => {
      const tag = document.activeElement && document.activeElement.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      if (state.preludeActive) {
        // 开场前奏为强制观看：播放期间的点击与按键都不会提前结束前奏。
        return;
      }
      if (state.runnerOpen) {
        // 跑酷游戏打开时，所有按键（含 Esc / 方向键 / 空格）都交给跑酷模块处理。
        if (state.runner) state.runner.handleKey(event);
        return;
      }
      if (state.sleuthOpen) {
        if (state.runner) state.runner.handleSleuthKey(event);
        return;
      }
      if (event.key === "Escape") {
        if (state.modalOpen) closeMemory();
        else if (state.giftModalOpen) closeGiftModal();
        else if (state.giftOpen) closeGiftMode();
        else if (state.sheetOpen) closeSheet();
        else if (state.wishComposerOpen) closeWishComposer();
        else if (state.greeting) closeGreeting();
      }
      if (state.modalOpen) {
        if (event.key === "ArrowLeft") changeMemory(-1);
        if (event.key === "ArrowRight") changeMemory(1);
        return;
      }
      if (state.phase === "intro") {
        if (event.key === "ArrowRight") {
          nextIntroStep();
          return;
        }
        if (event.key === "ArrowLeft") {
          previousIntroStep();
          return;
        }
        if (event.key === "Enter" && tag !== "BUTTON") {
          nextIntroStep();
          return;
        }
      }
      if (typing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (state.phase === "magic" && !state.sheetOpen && !state.greeting && !state.giftOpen) {
        if (event.key.toLowerCase() === "e") {
          setExpansionTarget(state.target > .5 ? 0 : 1, { announce: true });
        } else if (event.key.toLowerCase() === "g") {
          openGiftMode();
        } else if (event.key.toLowerCase() === "w") {
          openGreeting();
        } else if (event.key.toLowerCase() === "r") {
          openRunner();
        }
      }
    });

    $("#introDedication").addEventListener("click", () => {
      showToast("这是一棵为你亮起的圣诞树");
    });
    santaHit.addEventListener("click", onSantaHit);
    santaGift.addEventListener("click", onSantaGift);
  }

  // ————— 开场页 · 左右礼花筒撒花 & 山后的圣诞老人彩蛋 —————
  const CONFETTI_COLORS = [
    [255, 43, 214], [255, 79, 163], [255, 92, 225],
    [34, 230, 255], [43, 200, 255],
    [77, 255, 58], [182, 255, 46], [46, 230, 107],
    [58, 107, 255], [90, 92, 255],
    [255, 138, 30], [255, 177, 46], [255, 213, 46],
    [255, 59, 59], [255, 77, 77],
    [155, 77, 255], [192, 77, 255],
    [255, 215, 106], [255, 241, 194], [255, 200, 84]
  ];
  // 背景山脉上沿（与 index.html 中 .mountains 的两条山脊路径一致，viewBox 0 0 1440 360）
  const MOUNTAIN_BACK_RIDGE = [
    [0, 222], [94, 164], [154, 199], [212, 123], [287, 171], [353, 235], [425, 200], [487, 227],
    [560, 149], [630, 232], [704, 183], [761, 225], [825, 204], [910, 137], [985, 189], [1043, 156],
    [1124, 196], [1187, 126], [1265, 203], [1335, 181], [1411, 193], [1503, 132], [1615, 221]
  ];
  const MOUNTAIN_MID_RIDGE = [
    [0, 235], [130, 173], [218, 263], [297, 234], [371, 281], [430, 216], [521, 301], [601, 247],
    [689, 300], [781, 206], [872, 282], [949, 239], [1020, 309], [1095, 270], [1175, 335], [1258, 259],
    [1353, 329], [1420, 308], [1513, 256], [1609, 328]
  ];

  function sampleRidge(points, x) {
    if (x <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i += 1) {
      if (x <= points[i][0]) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
      }
    }
    return points[points.length - 1][1];
  }

  function mountainRidgeY(x) {
    return Math.min(sampleRidge(MOUNTAIN_BACK_RIDGE, x), sampleRidge(MOUNTAIN_MID_RIDGE, x));
  }

  const coverShowState = {
    stage: "idle",      // idle → confetti → peeking → emerging → leaving → gone
    running: false,
    frameId: 0,
    lastTime: 0,
    time: 0,
    width: 0,
    height: 0,
    pieceScale: 1,
    pieces: [],
    volleys: [],
    volleyIndex: 0,
    timers: new Set(),
    sneakFrameId: 0,
    dust: [],
    gift: null,
    burst: null
  };

  function fitConfettiCanvas() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    coverShowState.width = width;
    coverShowState.height = height;
    confettiCanvas.width = Math.round(width * dpr);
    confettiCanvas.height = Math.round(height * dpr);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function buildConfettiVolleys(width) {
    const base = width < 700 ? 64 : 96;
    const list = [];
    const add = (at, side, count, power, fanShift) => list.push({ at, side, count: Math.round(count), power, fanShift });
    // side = -1：左侧礼花筒，向右上方喷射；side = 1：右侧，向左上方喷射
    add(0.02, -1, base, 1, 0);
    add(0.02, 1, base, 1, 0);
    add(0.26, -1, base * .58, 1.05, .14);
    add(0.26, 1, base * .58, 1.05, .14);
    add(0.52, -1, base * .44, .85, .26);
    add(0.52, 1, base * .44, .85, .26);
    add(0.80, -1, base * .3, 1.15, .02);
    add(0.80, 1, base * .3, 1.15, .02);
    return list.sort((a, b) => a.at - b.at);
  }

  function fireConfettiVolley(volley) {
    const rnd = random;
    const width = coverShowState.width;
    const height = coverShowState.height;
    const scale = coverShowState.pieceScale;
    const fromLeft = volley.side < 0;
    const originX = fromLeft ? -width * .015 : width * 1.015;
    const originY = height * .985;
    const launch = Math.max(width * .98, height * 1.5) * volley.power;
    for (let i = 0; i < volley.count; i += 1) {
      // 与竖直方向的夹角：从两侧斜向上喷向内上方
      const fan = -0.12 + Math.pow(rnd(), .85) * 1.05 + volley.fanShift * (rnd() - .5) * 2;
      const angle = -Math.PI / 2 + (fromLeft ? fan : -fan);
      const speed = launch * (.7 + rnd() * .46);
      const color = CONFETTI_COLORS[Math.floor(Math.pow(rnd(), 1.12) * CONFETTI_COLORS.length)];
      const roll = rnd();
      let shape = "rect";
      let w;
      let h;
      if (roll < .22) {
        shape = "strip";
        w = (3.6 + rnd() * 2.4) * scale;
        h = (13 + rnd() * 9) * scale;
      } else if (roll < .64) {
        w = (8.5 + rnd() * 6.5) * scale;
        h = (6 + rnd() * 4.5) * scale;
      } else if (roll < .84) {
        shape = "curl";
        w = (8 + rnd() * 5) * scale;
        h = (6 + rnd() * 4) * scale;
      } else {
        w = (6.5 + rnd() * 4.5) * scale;
        h = (6.5 + rnd() * 4.5) * scale;
      }
      coverShowState.pieces.push({
        x: originX + (rnd() - .5) * 8,
        y: originY + (rnd() - .5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        w,
        h,
        shape,
        curve: rnd() < .5 ? 1 : -1,
        rgb: color,
        rot: rnd() * TAU,
        rotSpeed: (rnd() - .5) * 9,
        flip: rnd() * TAU,
        flipSpeed: 5 + rnd() * 11,
        drag: 1.1 + rnd() * .65,
        gravity: 380 + rnd() * 180,
        maxFall: 185 + rnd() * 115,
        swayPhase: rnd() * TAU,
        swaySpeed: 2.2 + rnd() * 2.6,
        swayAmp: 30 + rnd() * 65,
        age: 0
      });
    }
  }

  function drawConfettiPiece(piece) {
    const context = confettiCtx;
    const flip = Math.cos(piece.flip);
    const squeeze = Math.max(.14, Math.abs(flip));
    const [r, g, b] = piece.rgb;
    // 纸片翻面时明暗变化，像金属箔一样闪闪发亮
    const shade = flip < 0 ? .62 : .9 + .16 * squeeze;
    context.save();
    context.globalAlpha = clamp((4.05 - piece.age) / .55, 0, 1);
    context.translate(piece.x, piece.y);
    context.rotate(piece.rot);
    context.scale(1, squeeze);
    context.fillStyle = `rgb(${Math.min(255, Math.round(r * shade))},${Math.min(255, Math.round(g * shade))},${Math.min(255, Math.round(b * shade))})`;
    if (piece.shape === "curl") {
      const w = piece.w;
      const h = piece.h;
      const bend = h * .45 * piece.curve;
      context.beginPath();
      context.moveTo(-w / 2, -h / 2);
      context.quadraticCurveTo(0, -h / 2 + bend, w / 2, -h / 2);
      context.lineTo(w / 2, h / 2);
      context.quadraticCurveTo(0, h / 2 + bend, -w / 2, h / 2);
      context.closePath();
      context.fill();
    } else {
      context.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
    }
    context.restore();
  }

  function drawConfettiFrame(now) {
    if (!coverShowState.running) return;
    if (state.phase !== "intro" || state.introStep !== 0 || state.preludeActive) {
      coverShowState.running = false;
      coverShowState.frameId = 0;
      return;
    }
    const dt = Math.min(.05, Math.max(.001, (now - coverShowState.lastTime) / 1000));
    coverShowState.lastTime = now;
    coverShowState.time += dt;
    while (coverShowState.volleyIndex < coverShowState.volleys.length
      && coverShowState.time >= coverShowState.volleys[coverShowState.volleyIndex].at) {
      fireConfettiVolley(coverShowState.volleys[coverShowState.volleyIndex]);
      coverShowState.volleyIndex += 1;
    }
    const width = coverShowState.width;
    const height = coverShowState.height;
    const context = confettiCtx;
    context.clearRect(0, 0, width, height);
    const pieces = coverShowState.pieces;
    let writeIndex = 0;
    for (let i = 0; i < pieces.length; i += 1) {
      const piece = pieces[i];
      piece.age += dt;
      if (piece.age < 1.05) {
        // 喷射阶段：空气阻力 + 重力
        const damp = Math.exp(-piece.drag * dt);
        piece.vx *= damp;
        piece.vy *= damp;
        piece.vy += piece.gravity * dt;
      } else {
        // 飘落阶段：收束到终端速度，左右摆荡着飘下
        piece.vy += (piece.maxFall - piece.vy) * Math.min(1, dt * 3.2);
        piece.vx *= Math.exp(-piece.drag * .75 * dt);
      }
      const sway = Math.sin(piece.age * piece.swaySpeed + piece.swayPhase)
        * piece.swayAmp * Math.min(1, piece.age / .4);
      piece.x += (piece.vx + sway) * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.rotSpeed * dt;
      piece.flip += piece.flipSpeed * dt;
      if (piece.age >= 4.05 || piece.y > height + 44 || piece.x < -140 || piece.x > width + 140) continue;
      pieces[writeIndex++] = piece;
      drawConfettiPiece(piece);
    }
    pieces.length = writeIndex;
    if (coverShowState.volleyIndex >= coverShowState.volleys.length && pieces.length === 0) {
      finishCoverConfetti();
      return;
    }
    coverShowState.frameId = requestAnimationFrame(drawConfettiFrame);
  }

  function clearCoverTimers() {
    coverShowState.timers.forEach(timer => window.clearTimeout(timer));
    coverShowState.timers.clear();
  }

  function scheduleCoverTask(callback, delay) {
    const timer = window.setTimeout(() => {
      coverShowState.timers.delete(timer);
      callback();
    }, delay);
    coverShowState.timers.add(timer);
  }

  const coverDustSprite = (() => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const c = sprite.getContext("2d");
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(238,232,218,.78)");
    g.addColorStop(.45, "rgba(216,210,196,.44)");
    g.addColorStop(1, "rgba(200,194,180,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    return sprite;
  })();

  function setCoverStage(stage) {
    coverShowState.stage = stage;
    intro.dataset.santa = stage;
    santaHit.disabled = stage !== "peeking";
    santaGift.disabled = stage !== "gift";
  }

  function stopSantaSneak() {
    cancelAnimationFrame(coverShowState.sneakFrameId);
    coverShowState.sneakFrameId = 0;
    if (santaFrontLayer) santaFrontLayer.classList.remove("is-running");
  }

  function stopCardBurst() {
    if (coverShowState.burst) {
      cancelAnimationFrame(coverShowState.burst.frameId);
      coverShowState.burst = null;
    }
  }

  function finishCoverConfetti() {
    cancelAnimationFrame(coverShowState.frameId);
    coverShowState.frameId = 0;
    coverShowState.running = false;
    coverShowState.pieces.length = 0;
    confettiCtx.clearRect(0, 0, coverShowState.width, coverShowState.height);
    if (state.phase !== "intro") return;
    if (coverShowState.stage === "confetti") setCoverStage("peeking");
  }

  function resumeCoverConfetti() {
    if (coverShowState.stage !== "confetti" || coverShowState.running) return;
    if (state.phase !== "intro" || state.introStep !== 0 || state.preludeActive) return;
    coverShowState.running = true;
    coverShowState.lastTime = performance.now();
    cancelAnimationFrame(coverShowState.frameId);
    coverShowState.frameId = requestAnimationFrame(drawConfettiFrame);
  }

  function pauseCoverConfetti() {
    if (!coverShowState.running) return;
    coverShowState.running = false;
    cancelAnimationFrame(coverShowState.frameId);
    coverShowState.frameId = 0;
  }

  function beginCoverShow() {
    if (coverShowState.stage !== "idle") return;
    intro.dataset.step = "0";
    fitConfettiCanvas();
    if (reducedMotion) {
      setCoverStage("peeking");
      return;
    }
    coverShowState.pieceScale = clamp(coverShowState.width / 760, .8, 1.12);
    coverShowState.volleys = buildConfettiVolleys(coverShowState.width);
    coverShowState.volleyIndex = 0;
    coverShowState.time = 0;
    coverShowState.pieces.length = 0;
    coverShowState.dust.length = 0;
    coverShowState.gift = null;
    coverShowState.stage = "confetti";
    setCoverStage("confetti");
    resumeCoverConfetti();
  }

  function stopCoverShow() {
    pauseCoverConfetti();
    clearCoverTimers();
    stopSantaSneak();
    stopCardBurst();
    coverShowState.pieces.length = 0;
    coverShowState.dust.length = 0;
    if (coverShowState.width) confettiCtx.clearRect(0, 0, coverShowState.width, coverShowState.height);
    if (santaEgg) santaEgg.style.transform = "";
    if (santaGift) santaGift.classList.remove("is-landed");
  }

  // 点击圣诞老人之后若离开封面页 / 进入圣诞树：立刻收尾，圣诞老人与礼物永久消失
  function finalizeSantaEgg() {
    const stage = coverShowState.stage;
    if (stage !== "emerging" && stage !== "leaving" && stage !== "gift" && stage !== "card" && stage !== "burst") return;
    clearCoverTimers();
    stopSantaSneak();
    stopCardBurst();
    coverShowState.dust.length = 0;
    if (coverShowState.width) confettiCtx.clearRect(0, 0, coverShowState.width, coverShowState.height);
    if (santaGift) santaGift.classList.remove("is-landed");
    setCoverStage("done");
  }

  // 点击后：圣诞老人从山后一跃而出，跳到山前雪地上，再扛着礼物袋蹑手蹑脚溜向左下角。
  // 弧线跳跃、落地缓冲、张望、碎步起伏与水平位移由同一段 rAF 逐帧平滑驱动；脚边持续扬起尘土烟团，半路颠落礼物盒。
  function startSantaFrontRun() {
    stopSantaSneak();
    const egg = santaEgg;
    const figure = egg.querySelector(".santa-figure");
    const mountains = intro.querySelector(".mountains");
    const stageRect = mountains.getBoundingClientRect();
    const viewW = coverShowState.width;
    const viewH = coverShowState.height;
    // 记录山后探头时的当前姿态（屏幕位置 / 倾角），前台从同一位置接着跳出来
    const figRect = figure.getBoundingClientRect();
    const eggLayout = egg.getBoundingClientRect();
    const matrix = new DOMMatrixReadOnly(getComputedStyle(figure).transform);
    const eggW = egg.offsetWidth;
    const eggH = egg.offsetHeight;
    let startRot = Math.atan2(matrix.b, matrix.a) * 180 / Math.PI;
    let startCx = figRect.left + figRect.width / 2;
    let startCy = figRect.top + figRect.height / 2;
    // 若点按时他正好缩在雪丘后面，就从雪丘顶后方起跳，而不是从雪丘底部冒出来
    if (matrix.f > eggH * .06) {
      const moundRect = intro.querySelector(".santa-mound").getBoundingClientRect();
      startCx = moundRect.left + moundRect.width / 2;
      startCy = moundRect.top - eggH * .32;
      startRot = -8;
    }
    // 山前雪地落点
    const landScale = viewW < 700 ? 1.14 : 1.1;
    const landX = viewW * (viewW < 700 ? .56 : .585);
    const groundY = viewH * .813;
    const landCy = groundY - eggH * landScale * .5;
    const jumpH = viewH * .115;
    const exitX = -eggW * 1.1;
    const giftGroundY = groundY + viewH * .03;
    const LEAP = .92;
    const PAUSE = .44;
    const RUN = 2.6;

    setCoverStage("emerging");
    santaFrontLayer.appendChild(egg);
    egg.style.opacity = "1";
    const startedAt = performance.now();
    let lastFrameAt = startedAt;
    let dustAcc = 0;
    let landDustDone = false;
    let runStarted = false;
    coverShowState.dust.length = 0;
    coverShowState.gift = { state: "carried", x: 0, y: 0, vx: 0, vy: 0, rot: 0, rotV: 0, groundY: giftGroundY, bounces: 0, restY: 0, size: 0, settled: false };
    const gift = coverShowState.gift;

    const spawnDust = (x, y, amount, strength) => {
      for (let i = 0; i < amount; i += 1) {
        coverShowState.dust.push({
          x: x + (random() - .5) * strength * .6,
          y: y + (random() - .5) * strength * .3,
          vx: (random() - .35) * strength * 22,
          vy: -(8 + random() * 22) * (strength / 14),
          size: (6 + random() * 7) * (strength / 14),
          grow: 24 + random() * 26,
          age: 0,
          life: .5 + random() * .45,
          alpha: .5 + random() * .25
        });
      }
    };
    const paintEgg = (cx, cy, rot, sx, sy) => {
      egg.style.transform = `translate3d(${(cx - eggW / 2).toFixed(2)}px, ${(cy - eggH / 2).toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
    };
    const paintGift = () => {
      santaGift.style.transform = `translate3d(${(gift.x - gift.size / 2).toFixed(1)}px, ${(gift.y - gift.size / 2).toFixed(1)}px, 0) rotate(${gift.rot.toFixed(1)}deg)`;
    };

    // 起跳瞬间脚下也扬起一点尘土
    spawnDust(startCx, startCy + eggH * .38, 4, 18);

    const step = now => {
      if (coverShowState.stage !== "emerging" && coverShowState.stage !== "leaving") return;
      const dt = Math.min(.05, Math.max(.001, (now - lastFrameAt) / 1000));
      lastFrameAt = now;
      const elapsed = (now - startedAt) / 1000;
      if (elapsed < LEAP) {
        // ① 跃出：从山后探头处跃起，划一道弧线跳到山前雪地，落地途中慢慢放大到前景比例
        const p = clamp(elapsed / LEAP, 0, 1);
        const easeX = p * p * (3 - 2 * p);
        const cx = lerp(startCx, landX, easeX);
        const cy = lerp(startCy, landCy, p) - Math.sin(Math.PI * p) * jumpH;
        const sc = 1 + (landScale - 1) * easeX + Math.sin(Math.PI * p) * .09;
        const rot = lerp(startRot, 0, p) + Math.sin(p * Math.PI * 2) * 9 * (1 - p * .4);
        paintEgg(cx, cy, rot, sc, sc);
      } else if (elapsed < LEAP + PAUSE) {
        // ② 落地缓冲：压扁回弹，顺势左右瞄一眼
        const q = (elapsed - LEAP) / PAUSE;
        if (!landDustDone) {
          landDustDone = true;
          setCoverStage("leaving");
          spawnDust(landX - eggW * .05, groundY - 2, 6, 22);
          spawnDust(landX + eggW * .24, groundY - 2, 3, 16);
        }
        const settle = Math.sin(Math.min(1, q * 2.5) * Math.PI);
        const sy = landScale * (1 - .13 * settle);
        const sx = landScale * (1 + .09 * settle);
        const look = Math.sin(q * TAU) * 9 * (1 - clamp((q - .8) / .2, 0, 1));
        paintEgg(landX, landCy + (landScale - sy) * eggH * .5, look, sx, sy);
      } else {
        // ③ 蹑手蹑脚溜向左下角：沿山前雪地的一条平滑小径，越溜越快，带碎步起伏与左右摇摆
        const tRun = elapsed - LEAP - PAUSE;
        const p = clamp(tRun / RUN, 0, 1);
        if (!runStarted) {
          runStarted = true;
          santaFrontLayer.classList.add("is-running");
        }
        const cx = lerp(landX, exitX, Math.pow(p, 1.8));
        const speedN = Math.pow(p, .8);
        const ph = tRun * 17.5;
        const hop = Math.abs(Math.sin(ph));
        const slope = Math.sin((cx / viewW) * 4.6 + .9) * viewH * .007 * smoothstep(0, .18, p);
        const feetY = groundY + slope - hop * viewH * .017 * (.45 + .55 * speedN);
        const cy = feetY - eggH * landScale * .5;
        const rot = Math.sin(ph) * 7.5 * (.5 + .5 * speedN) - 5 * speedN;
        const sy = landScale * (1 + hop * .025 * speedN);
        const sx = landScale * (1 - hop * .012 * speedN);
        if (p < 1) paintEgg(cx, cy, rot, sx, sy);
        else egg.style.opacity = "0";
        // 尘土：走动时脚边持续扬起
        if (p < .97 && speedN > .12) {
          dustAcc += dt;
          while (dustAcc >= .058) {
            dustAcc -= .058;
            spawnDust(cx - eggW * .2, feetY + 2, 1 + (random() < .4 ? 1 : 0), 13 + speedN * 6);
          }
        }
        // 半路从礼物袋里掉出礼物盒
        if (gift.state === "carried" && p >= .34) {
          const size = santaGift.offsetWidth || 56;
          gift.size = size;
          gift.restY = giftGroundY - size * .42;
          gift.state = "falling";
          gift.x = cx + eggW * .24 * landScale;
          gift.y = feetY - eggH * .44 * landScale;
          gift.vx = -viewW * .07;
          gift.vy = -viewH * .2;
          gift.rot = -8;
          gift.rotV = -250;
          santaGift.classList.remove("is-landed");
        }
      }
      if (gift.state === "falling") {
        gift.vy += viewH * 2.3 * dt;
        gift.x += gift.vx * dt;
        gift.y += gift.vy * dt;
        gift.rot += gift.rotV * dt;
        if (gift.y >= gift.restY && gift.vy > 0) {
          gift.y = gift.restY;
          if (gift.bounces < 2 && gift.vy > viewH * .12) {
            gift.bounces += 1;
            gift.vy = -gift.vy * .42;
            gift.vx *= .5;
            gift.rotV *= .6;
            spawnDust(gift.x, giftGroundY - 4, 4, 20);
          } else {
            gift.state = "landed";
            gift.vx = 0;
            gift.vy = 0;
            spawnDust(gift.x, giftGroundY - 4, 5, 22);
          }
        }
        paintGift();
        santaGift.style.opacity = "1";
      } else if (gift.state === "landed" && !gift.settled) {
        // 停稳后把盒子轻轻扶正
        gift.rot += (-7 - gift.rot) * Math.min(1, dt * 9);
        if (Math.abs(gift.rot + 7) < 1.5) {
          gift.rot = -7;
          gift.settled = true;
        }
        paintGift();
      }

      // 画尘土（复用封面撒花画布，位于前景圣诞老人下方、山脉上方）
      const ctx = confettiCtx;
      ctx.clearRect(0, 0, viewW, viewH);
      const dust = coverShowState.dust;
      for (let i = dust.length - 1; i >= 0; i -= 1) {
        const puff = dust[i];
        puff.age += dt;
        if (puff.age >= puff.life) {
          dust.splice(i, 1);
          continue;
        }
        const k = puff.age / puff.life;
        puff.x += puff.vx * dt;
        puff.y += puff.vy * dt;
        puff.vx *= Math.exp(-1.6 * dt);
        puff.vy *= Math.exp(-1.4 * dt);
        const size = puff.size + puff.grow * k;
        ctx.globalAlpha = Math.max(0, (1 - k) * (1 - k) * puff.alpha * 1.3);
        ctx.drawImage(coverDustSprite, puff.x - size, puff.y - size, size * 2, size * 2);
      }
      ctx.globalAlpha = 1;

      const runDone = elapsed >= LEAP + PAUSE + RUN;
      if (runDone && gift.state === "landed" && gift.settled && dust.length === 0) {
        ctx.clearRect(0, 0, viewW, viewH);
        coverShowState.sneakFrameId = 0;
        santaFrontLayer.classList.remove("is-running");
        egg.style.opacity = "0";
        paintGift();
        santaGift.style.opacity = "";
        santaGift.classList.add("is-landed");
        setCoverStage("gift");
        return;
      }
      coverShowState.sneakFrameId = requestAnimationFrame(step);
    };
    coverShowState.sneakFrameId = requestAnimationFrame(step);
  }

  function onSantaHit() {
    if (coverShowState.stage !== "peeking") return;
    if (state.phase !== "intro" || state.introStep !== 0) return;
    clearCoverTimers();
    playChime("open");
    if (reducedMotion) {
      const size = santaGift.offsetWidth || 56;
      const groundY = coverShowState.height * .813 + coverShowState.height * .03;
      const x = coverShowState.width * .52;
      const y = groundY - size * .42;
      santaGift.style.transform = `translate3d(${(x - size / 2).toFixed(1)}px, ${(y - size / 2).toFixed(1)}px, 0) rotate(-7deg)`;
      santaGift.classList.add("is-landed");
      setCoverStage("gift");
      return;
    }
    startSantaFrontRun();
  }

  function onSantaGift() {
    if (coverShowState.stage !== "gift") return;
    if (state.phase !== "intro" || state.introStep !== 0) return;
    clearCoverTimers();
    setCoverStage("card");
    playChime("memory");
    scheduleCoverTask(() => {
      if (coverShowState.stage === "card") startCardBurst();
    }, reducedMotion ? 240 : 2200);
  }

  // 卡片炸开消散：纸片与金箔四散飞出、被重力拉下并淡出
  function startCardBurst() {
    if (coverShowState.stage !== "card") return;
    const card = santaCard.querySelector(".santa-card");
    const rect = card.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    setCoverStage("burst");
    const viewW = coverShowState.width;
    const viewH = coverShowState.height;
    const pieces = [];
    if (!reducedMotion) {
      playChime("expand");
      const colors = [[255, 244, 214], [255, 214, 128], [214, 72, 62], [240, 180, 84], [47, 138, 104], [255, 250, 238], [255, 170, 120], [243, 196, 85]];
      for (let i = 0; i < 74; i += 1) {
        const angle = random() * TAU;
        const speed = viewW * .34 * (.3 + random() * 1.0);
        const w = Math.max(6, rect.width * .07) * (.55 + random() * .85);
        pieces.push({
          x: cx + (random() - .5) * rect.width * .78,
          y: cy + (random() - .5) * rect.height * .78,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * .82 - viewH * .06,
          w,
          h: w * (.42 + random() * .55),
          rgb: colors[Math.floor(random() * colors.length)],
          rot: random() * TAU,
          rotV: (random() - .5) * 12,
          flip: random() * TAU,
          flipV: 5 + random() * 10,
          age: 0,
          life: .75 + random() * .5
        });
      }
      coverShowState.burst = { pieces, flash: { age: 0, life: .28 }, frameId: 0, lastTime: 0 };
    }
    if (!pieces.length) {
      finishCardBurst();
      return;
    }
    const step = now => {
      const burst = coverShowState.burst;
      if (!burst) return;
      const dt = Math.min(.05, Math.max(.001, burst.lastTime ? (now - burst.lastTime) / 1000 : .016));
      burst.lastTime = now;
      const ctx = confettiCtx;
      ctx.clearRect(0, 0, viewW, viewH);
      burst.flash.age += dt;
      if (burst.flash.age < burst.flash.life) {
        const k = burst.flash.age / burst.flash.life;
        const radius = rect.width * (.35 + k * .55);
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = (1 - k) * (1 - k) * .8;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        glow.addColorStop(0, "rgba(255,252,236,.95)");
        glow.addColorStop(.4, "rgba(255,220,150,.5)");
        glow.addColorStop(1, "rgba(255,190,100,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
      let alive = 0;
      for (const p of pieces) {
        p.age += dt;
        if (p.age >= p.life) continue;
        alive += 1;
        const damp = Math.exp(-1.9 * dt);
        p.vx *= damp;
        p.vy = p.vy * damp + viewH * 1.35 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.rotV * dt;
        p.flip += p.flipV * dt;
        const k = p.age / p.life;
        const flip = Math.cos(p.flip);
        const squeeze = Math.max(.14, Math.abs(flip));
        const shade = flip < 0 ? .66 : .92 + .14 * squeeze;
        ctx.save();
        ctx.globalAlpha = k < .55 ? 1 : Math.pow(1 - (k - .55) / .45, 1.3);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, squeeze);
        ctx.fillStyle = `rgb(${Math.round(p.rgb[0] * shade)},${Math.round(p.rgb[1] * shade)},${Math.round(p.rgb[2] * shade)})`;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (alive === 0 && burst.flash.age >= burst.flash.life) {
        finishCardBurst();
        return;
      }
      burst.frameId = requestAnimationFrame(step);
    };
    coverShowState.burst.frameId = requestAnimationFrame(step);
  }

  function finishCardBurst() {
    stopCardBurst();
    if (coverShowState.width) confettiCtx.clearRect(0, 0, coverShowState.width, coverShowState.height);
    setCoverStage("done");
  }

  // ————— 主循环 · 星空夜景与写实烟花 —————
  function nightSkyDpr() {
    return Math.min(window.devicePixelRatio || 1, 1.5);
  }

  const nightSkyState = {
    frameId: 0,
    running: false,
    lastTime: 0,
    elapsed: 0,
    width: 0,
    height: 0,
    stars: [],
    shooting: [],
    nextShootingAt: 2,
    backdrop: null
  };

  const starGlowSprite = (() => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 48;
    const context = sprite.getContext("2d");
    const glow = context.createRadialGradient(24, 24, 0, 24, 24, 24);
    glow.addColorStop(0, "rgba(255,255,255,.95)");
    glow.addColorStop(.25, "rgba(210,228,255,.5)");
    glow.addColorStop(1, "rgba(160,190,255,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 48, 48);
    return sprite;
  })();

  const fwFlashSprite = (() => {
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 192;
    const context = sprite.getContext("2d");
    const glow = context.createRadialGradient(96, 96, 0, 96, 96, 96);
    glow.addColorStop(0, "rgba(255,252,240,.92)");
    glow.addColorStop(.08, "rgba(255,238,200,.7)");
    glow.addColorStop(.22, "rgba(255,206,140,.26)");
    glow.addColorStop(.5, "rgba(255,172,92,.06)");
    glow.addColorStop(1, "rgba(255,160,80,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 192, 192);
    return sprite;
  })();

  const glowSpriteCache = new Map();
  function getGlowSprite(r, g, b) {
    const key = `${r},${g},${b}`;
    let sprite = glowSpriteCache.get(key);
    if (sprite) return sprite;
    sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const context = sprite.getContext("2d");
    const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, "rgba(255,255,255,1)");
    glow.addColorStop(.1, `rgba(${Math.min(255, r + 40)},${Math.min(255, g + 40)},${Math.min(255, b + 40)},.85)`);
    glow.addColorStop(.34, `rgba(${r},${g},${b},.3)`);
    glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
    context.fillStyle = glow;
    context.fillRect(0, 0, 64, 64);
    glowSpriteCache.set(key, sprite);
    return sprite;
  }

  const fwShadeCache = new Map();
  function getLineShade(r, g, b, alpha) {
    const bucket = Math.max(1, Math.min(12, Math.round(alpha * 12)));
    const key = `${r},${g},${b},${bucket}`;
    let shade = fwShadeCache.get(key);
    if (!shade) {
      shade = `rgba(${r},${g},${b},${(bucket / 12).toFixed(3)})`;
      fwShadeCache.set(key, shade);
    }
    return shade;
  }

  function paintSkyline(context, width, height, rnd, options) {
    const { color, minH, maxH, minW, maxW, windowChance, windowAlpha } = options;
    let x = -rnd() * maxW;
    while (x < width) {
      const bw = minW + rnd() * (maxW - minW);
      const bh = minH + Math.pow(rnd(), 1.5) * (maxH - minH);
      const top = height - bh;
      context.fillStyle = color;
      context.fillRect(x, top, bw + 1, bh + 2);
      const roof = rnd();
      if (roof < .28) {
        const stepW = bw * (.34 + rnd() * .32);
        const stepH = 5 + rnd() * Math.min(14, bh * .25);
        context.fillRect(x + bw * .5 - stepW * .5, top - stepH, stepW, stepH + 1);
        if (rnd() < .55) context.fillRect(x + bw * .5 - 1, top - stepH - 7 - rnd() * 12, 2, 20 + rnd() * 10);
      } else if (roof < .42) {
        context.fillRect(x + bw * (.25 + rnd() * .5), top - 8 - rnd() * 10, 3, 12);
      }
      if (windowChance > 0) {
        const cellW = 5.5;
        const cellH = 7.5;
        const cols = Math.floor((bw - 4) / cellW);
        const rows = Math.floor((bh - 6) / cellH);
        for (let row = 0; row < rows; row += 1) {
          for (let col = 0; col < cols; col += 1) {
            if (rnd() > windowChance) continue;
            const alpha = windowAlpha * (.3 + rnd() * .7);
            const wx = x + 3 + col * cellW;
            const wy = top + 4 + row * cellH;
            context.fillStyle = rnd() > .22
              ? `rgba(255,${200 + Math.floor(rnd() * 36)},${118 + Math.floor(rnd() * 60)},${alpha.toFixed(3)})`
              : `rgba(168,204,255,${(alpha * .78).toFixed(3)})`;
            context.fillRect(wx, wy, 2.3, 3.1);
          }
        }
      }
      x += bw + (rnd() < .3 ? rnd() * 8 : .5);
    }
  }

  function paintSkyTower(context, x, baseY, towerWidth, towerHeight, color, beaconColor) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x - towerWidth * .58, baseY);
    context.quadraticCurveTo(x - towerWidth * .1, baseY - towerHeight * .55, x - towerWidth * .3, baseY - towerHeight);
    context.lineTo(x + towerWidth * .3, baseY - towerHeight);
    context.quadraticCurveTo(x + towerWidth * .1, baseY - towerHeight * .55, x + towerWidth * .58, baseY);
    context.closePath();
    context.fill();
    context.fillRect(x - Math.max(1, towerWidth * .05), baseY - towerHeight * 1.34, Math.max(2, towerWidth * .1), towerHeight * .35);
    context.fillStyle = beaconColor;
    context.fillRect(x - 1.5, baseY - towerHeight * 1.36, 3, 3);
    context.save();
    context.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i += 1) {
      const t = (i + .5) / 9;
      const yy = baseY - towerHeight * t;
      const half = towerWidth * (.58 - Math.abs(t - .5) * .5);
      context.fillStyle = `rgba(186,120,255,${(.22 + .24 * Math.sin(i * 2.1)).toFixed(3)})`;
      context.fillRect(x - half + 1, yy, 2, 2);
      context.fillRect(x + half - 3, yy, 2, 2);
    }
    context.restore();
  }

  function paintNightSkyBackdrop(width, height, dpr) {
    const rnd = mulberry32(24122619);
    const small = width < 700;
    const backdrop = document.createElement("canvas");
    backdrop.width = Math.round(width * dpr);
    backdrop.height = Math.round(height * dpr);
    const context = backdrop.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sky = context.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#01030a");
    sky.addColorStop(.3, "#040a18");
    sky.addColorStop(.52, "#071428");
    sky.addColorStop(.7, "#0c1a31");
    sky.addColorStop(.82, "#162038");
    sky.addColorStop(.9, "#28233a");
    sky.addColorStop(1, "#0b0d17");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);

    // 淡淡的银河
    context.save();
    context.globalCompositeOperation = "lighter";
    for (let i = 0; i < 30; i += 1) {
      const t = i / 29;
      const x = lerp(width * .08, width * .92, t) + (rnd() - .5) * width * .12;
      const y = lerp(height * .03, height * .7, t) + (rnd() - .5) * height * .1;
      const radius = height * (.07 + rnd() * .1);
      const haze = context.createRadialGradient(x, y, 0, x, y, radius);
      haze.addColorStop(0, `rgba(${96 + Math.round(rnd() * 40)},${128 + Math.round(rnd() * 40)},255,${(.03 + rnd() * .036).toFixed(3)})`);
      haze.addColorStop(.55, "rgba(80,110,220,.014)");
      haze.addColorStop(1, "rgba(60,80,190,0)");
      context.fillStyle = haze;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    context.restore();

    // 远处的细碎星尘
    for (let i = 0; i < 150; i += 1) {
      const x = rnd() * width;
      const y = rnd() * height * .82;
      context.fillStyle = `rgba(214,228,255,${(.08 + rnd() * .22).toFixed(3)})`;
      context.beginPath();
      context.arc(x, y, .4 + rnd() * .6, 0, TAU);
      context.fill();
    }

    // 城市地平线的暖光
    context.save();
    context.globalCompositeOperation = "lighter";
    const horizon = context.createRadialGradient(width * .5, height * 1.02, 0, width * .5, height * 1.02, width * .66);
    horizon.addColorStop(0, "rgba(255,150,84,.25)");
    horizon.addColorStop(.4, "rgba(230,120,70,.11)");
    horizon.addColorStop(1, "rgba(180,90,60,0)");
    context.fillStyle = horizon;
    context.fillRect(0, 0, width, height);
    const spot = context.createRadialGradient(width * .7, height * .95, 0, width * .7, height * .95, width * .3);
    spot.addColorStop(0, "rgba(255,170,96,.13)");
    spot.addColorStop(1, "rgba(255,150,80,0)");
    context.fillStyle = spot;
    context.fillRect(0, 0, width, height);
    context.restore();

    // 远景、地标塔与近景天际线
    paintSkyline(context, width, height, rnd, {
      color: "#0a101c", minH: height * .03, maxH: height * .08, minW: 14, maxW: 44,
      windowChance: .04, windowAlpha: .3
    });
    paintSkyTower(context, width * (small ? .8 : .73), height * .95, Math.max(15, width * .02), height * .16, "#070b15", "rgba(255,96,120,.8)");
    paintSkyline(context, width, height, rnd, {
      color: "#04070e", minH: height * .05, maxH: height * .13, minW: 22, maxW: small ? 46 : 68,
      windowChance: .085, windowAlpha: .62
    });
    return backdrop;
  }

  function fitNightSkyCanvas() {
    const dpr = nightSkyDpr();
    const width = view.width;
    const height = view.height;
    nightSkyCanvas.width = Math.round(width * dpr);
    nightSkyCanvas.height = Math.round(height * dpr);
    nightSkyCanvas.style.width = `${width}px`;
    nightSkyCanvas.style.height = `${height}px`;
    nightSkyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (nightSkyState.running) buildNightSky();
  }

  function buildNightSky() {
    const width = view.width;
    const height = view.height;
    nightSkyState.width = width;
    nightSkyState.height = height;
    nightSkyState.elapsed = 0;
    nightSkyState.backdrop = paintNightSkyBackdrop(width, height, nightSkyDpr());
    const rnd = mulberry32(24122620);
    const starCount = clamp(Math.round((width * height) / 3200), 100, 360);
    const starPalette = [[255, 255, 255], [222, 234, 255], [255, 244, 222], [190, 214, 255], [255, 224, 190]];
    nightSkyState.stars = Array.from({ length: starCount }, () => {
      const roll = rnd();
      const big = roll > .93;
      const medium = roll > .66 && !big;
      return {
        x: rnd() * width,
        y: rnd() * height * .86,
        r: big ? 1.5 + rnd() * 1.1 : medium ? .95 + rnd() * .65 : .5 + rnd() * .5,
        alpha: big ? .85 + rnd() * .15 : medium ? .5 + rnd() * .34 : .24 + rnd() * .36,
        rgb: starPalette[Math.floor(rnd() * starPalette.length)].join(","),
        speed: .6 + rnd() * 2.4,
        phase: rnd() * TAU,
        big
      };
    });
    nightSkyState.shooting.length = 0;
    nightSkyState.nextShootingAt = 1.6 + rnd() * 2.2;
  }

  function drawNightSkyFrame(now) {
    if (!nightSkyState.running) return;
    const dt = Math.min(.05, Math.max(.001, (now - nightSkyState.lastTime) / 1000));
    nightSkyState.lastTime = now;
    nightSkyState.elapsed += dt;
    const time = nightSkyState.elapsed;
    const width = nightSkyState.width;
    const height = nightSkyState.height;
    const context = nightSkyCtx;
    context.clearRect(0, 0, width, height);
    if (nightSkyState.backdrop) context.drawImage(nightSkyState.backdrop, 0, 0, width, height);

    for (const star of nightSkyState.stars) {
      const twinkle = reducedMotion ? 1 : .62 + .38 * Math.sin(time * star.speed + star.phase);
      const alpha = star.alpha * twinkle;
      if (alpha <= .02) continue;
      if (star.big) {
        const size = star.r * 7;
        context.globalAlpha = Math.min(1, alpha * .9);
        context.drawImage(starGlowSprite, star.x - size, star.y - size, size * 2, size * 2);
        context.globalAlpha = 1;
      }
      context.fillStyle = `rgba(${star.rgb},${Math.min(1, alpha).toFixed(3)})`;
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, TAU);
      context.fill();
      if (star.big) {
        const length = star.r * 4.2 * (.7 + .3 * twinkle);
        context.strokeStyle = `rgba(${star.rgb},${(alpha * .5).toFixed(3)})`;
        context.lineWidth = .9;
        context.beginPath();
        context.moveTo(star.x - length, star.y);
        context.lineTo(star.x + length, star.y);
        context.moveTo(star.x, star.y - length);
        context.lineTo(star.x, star.y + length);
        context.stroke();
      }
    }

    if (!reducedMotion && time >= nightSkyState.nextShootingAt) {
      nightSkyState.shooting.push({
        x: width * (.15 + random() * .65),
        y: height * (.03 + random() * .2),
        vx: (random() < .5 ? -1 : 1) * width * (.3 + random() * .2),
        vy: height * (.12 + random() * .08),
        age: 0,
        life: .55 + random() * .3
      });
      nightSkyState.nextShootingAt = time + 2.6 + random() * 3.4;
    }
    for (let i = nightSkyState.shooting.length - 1; i >= 0; i -= 1) {
      const meteor = nightSkyState.shooting[i];
      meteor.age += dt;
      if (meteor.age >= meteor.life) {
        nightSkyState.shooting.splice(i, 1);
        continue;
      }
      const progress = meteor.age / meteor.life;
      const alpha = Math.sin(progress * Math.PI);
      const hx = meteor.x + meteor.vx * progress;
      const hy = meteor.y + meteor.vy * progress;
      const tailProgress = Math.max(0, progress - .22);
      const tx = meteor.x + meteor.vx * tailProgress;
      const ty = meteor.y + meteor.vy * tailProgress;
      const tail = context.createLinearGradient(tx, ty, hx, hy);
      tail.addColorStop(0, "rgba(190,215,255,0)");
      tail.addColorStop(1, `rgba(235,244,255,${(.85 * alpha).toFixed(3)})`);
      context.strokeStyle = tail;
      context.lineWidth = 1.6;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(tx, ty);
      context.lineTo(hx, hy);
      context.stroke();
    }
    nightSkyState.frameId = requestAnimationFrame(drawNightSkyFrame);
  }

  function startNightSky() {
    if (nightSkyState.running) return;
    nightSkyState.running = true;
    nightSkyState.lastTime = performance.now();
    buildNightSky();
    cancelAnimationFrame(nightSkyState.frameId);
    nightSkyState.frameId = requestAnimationFrame(drawNightSkyFrame);
  }

  function stopNightSky() {
    nightSkyState.running = false;
    cancelAnimationFrame(nightSkyState.frameId);
    nightSkyState.frameId = 0;
  }

  // ————— 许愿烟花 · 写实粒子烟花 —————
  const sparkSpriteCache = [];
  function getSparkSprite(colorIndex = 0) {
    if (sparkSpriteCache[colorIndex]) return sparkSpriteCache[colorIndex];
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 40;
    const context = sprite.getContext("2d");
    const color = ["255,232,165", "255,198,96", "255,246,216"][colorIndex];
    const glow = context.createRadialGradient(20, 20, 0, 20, 20, 20);
    glow.addColorStop(0, "rgba(255,255,248,1)");
    glow.addColorStop(.2, `rgba(${color},.96)`);
    glow.addColorStop(.55, `rgba(${color},.42)`);
    glow.addColorStop(1, `rgba(${color},0)`);
    context.fillStyle = glow;
    context.fillRect(0, 0, 40, 40);
    sparkSpriteCache[colorIndex] = sprite;
    return sprite;
  }

  function getOrbSprite() {
    if (sparkSpriteCache[3]) return sparkSpriteCache[3];
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 128;
    const context = sprite.getContext("2d");
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, "rgba(255,255,248,1)");
    glow.addColorStop(.14, "rgba(255,228,157,.98)");
    glow.addColorStop(.38, "rgba(250,190,85,.54)");
    glow.addColorStop(.7, "rgba(244,178,70,.12)");
    glow.addColorStop(1, "rgba(244,178,70,0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, 128, 128);
    sparkSpriteCache[3] = sprite;
    return sprite;
  }

  const FW_FOCAL = 1000;
  const FW_TRAIL_FADE = 2.9;
  const FW_PALETTES = {
    gold: { body: [[255, 176, 60], [255, 196, 84], [252, 158, 44]], head: [255, 238, 200] },
    amber: { body: [[255, 166, 56], [255, 186, 80], [246, 142, 42]], head: [255, 232, 180] },
    silver: { body: [[236, 242, 255], [212, 228, 255], [250, 250, 246]], head: [255, 255, 255] },
    ice: { body: [[110, 180, 255], [150, 210, 255], [90, 160, 250]], head: [225, 240, 255] },
    blue: { body: [[132, 182, 255], [162, 202, 255], [108, 160, 250]], head: [235, 246, 255] },
    purple: { body: [[176, 96, 245], [206, 120, 255], [150, 84, 230]], head: [240, 210, 255] },
    pink: { body: [[255, 110, 180], [255, 150, 200], [240, 90, 160]], head: [255, 215, 235] },
    red: { body: [[255, 80, 80], [240, 60, 70], [255, 110, 90]], head: [255, 215, 200] },
    rose: { body: [[255, 100, 130], [255, 130, 150], [240, 80, 110]], head: [255, 220, 225] },
    peach: { body: [[255, 160, 90], [255, 140, 70], [255, 185, 120]], head: [255, 244, 226] }
  };

  // 常规球形花型（金菊 / 紫罗兰 / 冰蓝 / 粉 / 红）：依据配色微调数量、阻力与寿命。
  // drag 较大：礼花弹在 0.3 秒内迅速炸开到最大半径，随后在重力下缓缓下坠形成弯垂的光迹。
  const FW_SHELL_CONFIG = {
    gold: { streak: 132, drag: 4.6, gravity: 150, life: [2.1, 3.0], width: [1.3, 1.9], glow: 3.8, twinkleChance: .32, glitter: 26 },
    purple: { streak: 122, drag: 4.9, gravity: 140, life: [1.95, 2.75], width: [1.2, 1.8], glow: 3.4, twinkleChance: .38, glitter: 34 },
    ice: { streak: 122, drag: 4.9, gravity: 140, life: [1.95, 2.75], width: [1.2, 1.9], glow: 3.6, twinkleChance: .36, glitter: 30 },
    pink: { streak: 112, drag: 5.0, gravity: 140, life: [1.9, 2.65], width: [1.15, 1.8], glow: 3.4, twinkleChance: .3, glitter: 26 },
    red: { streak: 112, drag: 4.8, gravity: 145, life: [1.9, 2.65], width: [1.2, 1.85], glow: 3.4, twinkleChance: .26, glitter: 22 }
  };

  const fireworksState = {
    active: false,
    frameId: 0,
    startTime: 0,
    prevTime: 0,
    elapsed: 0,
    launchStart: .74,
    launchDuration: 1,
    fireworksStart: 1.74,
    fireworksBegun: false,
    launchCleared: false,
    fadeDebt: 0,
    idleFrames: 0,
    endTime: 0,
    centerX: 0,
    centerY: 0,
    apexX: 0,
    apexY: 0,
    width: 0,
    height: 0,
    unit: 200,
    small: false,
    density: 1,
    widthScale: 1,
    particles: [],
    rockets: [],
    sparks: [],
    flashes: [],
    shells: []
  };

  function fitFireworksCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    fireworksCanvas.width = Math.round(view.width * dpr);
    fireworksCanvas.height = Math.round(view.height * dpr);
    fireworksCanvas.style.width = `${view.width}px`;
    fireworksCanvas.style.height = `${view.height}px`;
    fireworksCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function orbPosition(progress) {
    const eased = 1 - Math.pow(1 - clamp(progress, 0, 1), 2.15);
    return {
      x: lerp(fireworksState.centerX, fireworksState.apexX, eased)
        + Math.sin(clamp(progress, 0, 1) * Math.PI) * -5,
      y: lerp(fireworksState.centerY, fireworksState.apexY, eased)
    };
  }

  function randomSphereDirection(rnd, downBias = 0, flatten = 0) {
    const u = rnd() * 2 - 1;
    const angle = rnd() * TAU;
    const s = Math.sqrt(1 - u * u);
    let dx = s * Math.cos(angle);
    let dy = s * Math.sin(angle);
    let dz = u * (1 - flatten);
    if (downBias > 0) dy += downBias * .55;
    const length = Math.hypot(dx, dy, dz) || 1;
    return [dx / length, dy / length, dz / length];
  }

  function pushTrailSpark(options) {
    const persp = FW_FOCAL / (FW_FOCAL + options.z);
    fireworksState.sparks.push({
      kind: "trail",
      cx: options.cx,
      cy: options.cy,
      x: options.x,
      y: options.y,
      z: options.z,
      vx: options.vx,
      vy: options.vy,
      vz: options.vz,
      px: options.cx + options.x * persp,
      py: options.cy + options.y * persp,
      drag: options.drag,
      gravity: options.gravity,
      age: 0,
      life: options.life,
      r: options.rgb[0],
      g: options.rgb[1],
      b: options.rgb[2],
      hr: options.headRgb[0],
      hg: options.headRgb[1],
      hb: options.headRgb[2],
      width: options.width,
      glow: options.glow,
      alpha: options.alpha === undefined ? 1 : options.alpha,
      twinkle: options.twinkle ? 1 : 0,
      twinkleSpeed: 22 + random() * 30,
      twinklePhase: random() * TAU
    });
  }

  function pushDotSpark(options) {
    const persp = FW_FOCAL / (FW_FOCAL + options.z);
    fireworksState.sparks.push({
      kind: "dot",
      cx: options.cx,
      cy: options.cy,
      x: options.x || 0,
      y: options.y || 0,
      z: options.z || 0,
      vx: options.vx,
      vy: options.vy,
      vz: options.vz || 0,
      px: options.cx + (options.x || 0) * persp,
      py: options.cy + (options.y || 0) * persp,
      drag: options.drag,
      gravity: options.gravity,
      age: 0,
      life: options.life,
      r: options.rgb[0],
      g: options.rgb[1],
      b: options.rgb[2],
      hr: options.rgb[0],
      hg: options.rgb[1],
      hb: options.rgb[2],
      size: options.size,
      alpha: options.alpha === undefined ? 1 : options.alpha,
      twinkleSpeed: 26 + random() * 38,
      twinklePhase: random() * TAU
    });
  }

  function pushDashSpark(options) {
    const persp = FW_FOCAL / (FW_FOCAL + options.z);
    fireworksState.sparks.push({
      kind: "dash",
      cx: options.cx,
      cy: options.cy,
      x: options.x || 0,
      y: options.y || 0,
      z: options.z || 0,
      vx: options.vx,
      vy: options.vy,
      vz: options.vz || 0,
      px: options.cx + (options.x || 0) * persp,
      py: options.cy + (options.y || 0) * persp,
      drag: options.drag,
      gravity: options.gravity,
      age: 0,
      life: options.life,
      r: options.rgb[0],
      g: options.rgb[1],
      b: options.rgb[2],
      hr: 255,
      hg: 252,
      hb: 244,
      ux: options.ux,
      uy: options.uy,
      len: options.len,
      width: options.width,
      alpha: options.alpha === undefined ? 1 : options.alpha,
      twinkle: options.twinkle ? 1 : 0,
      twinkleSpeed: 30 + random() * 30,
      twinklePhase: random() * TAU
    });
  }

  function spawnPeony(entry) {
    const cfg = FW_SHELL_CONFIG[entry.palette] || FW_SHELL_CONFIG.gold;
    const pal = FW_PALETTES[entry.palette] || FW_PALETTES.gold;
    const rnd = random;
    const { x: cx, y: cy, radius: R } = entry;
    const density = fireworksState.density;
    const wScale = fireworksState.widthScale;

    const streakCount = Math.round(cfg.streak * density * (entry.main ? 1.15 : 1));
    for (let i = 0; i < streakCount; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = cfg.drag * (.9 + rnd() * .2);
      const reach = R * (.82 + rnd() * .24);
      const speed = reach * drag;
      pushTrailSpark({
        cx, cy,
        x: dx * R * .03, y: dy * R * .03, z: dz * R * .03,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag,
        gravity: cfg.gravity * (.86 + rnd() * .28),
        life: lerp(cfg.life[0], cfg.life[1], rnd()),
        rgb: pal.body[Math.floor(rnd() * pal.body.length)],
        headRgb: pal.head,
        width: lerp(cfg.width[0], cfg.width[1], rnd()) * wScale,
        glow: cfg.glow * wScale * (.75 + rnd() * .55),
        alpha: .42 + rnd() * .2,
        twinkle: rnd() < cfg.twinkleChance
      });
    }
    const glitterCount = Math.round(cfg.glitter * density);
    for (let i = 0; i < glitterCount; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 4.3 + rnd() * .7;
      const speed = R * (.9 + rnd() * .3) * drag;
      pushDotSpark({
        cx, cy,
        x: dx * R * .05, y: dy * R * .05, z: dz * R * .05,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag,
        gravity: cfg.gravity * .8,
        life: 1.1 + rnd() * 1.1,
        rgb: rnd() < .5 ? [255, 250, 235] : pal.head,
        size: (1.1 + rnd() * 1.3) * wScale,
        alpha: .62
      });
    }
  }

  function spawnWillow(entry) {
    const pal = FW_PALETTES.gold;
    const rnd = random;
    const { x: cx, y: cy, radius: R } = entry;
    const density = fireworksState.density;
    const wScale = fireworksState.widthScale;
    const count = Math.round(92 * density);
    for (let i = 0; i < count; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 2.5 * (.9 + rnd() * .2);
      const speed = R * (.82 + rnd() * .26) * drag;
      pushTrailSpark({
        cx, cy,
        x: dx * R * .03, y: dy * R * .03, z: dz * R * .03,
        vx: dx * speed, vy: dy * speed - R * .22, vz: dz * speed,
        drag,
        gravity: 150 + rnd() * 50,
        life: 2.7 + rnd() * 1.0,
        rgb: rnd() < .3 ? [255, 210, 140] : pal.body[Math.floor(rnd() * 3)],
        headRgb: pal.head,
        width: (1.35 + rnd() * .6) * wScale,
        glow: 3.4 * wScale * (.8 + rnd() * .4),
        alpha: .44 + rnd() * .18,
        twinkle: rnd() < .4
      });
    }
    const tips = Math.round(44 * density);
    for (let i = 0; i < tips; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 2.6 + rnd() * .3;
      const speed = R * (.9 + rnd() * .22) * drag;
      pushDotSpark({
        cx, cy,
        x: dx * R * .05, y: dy * R * .05, z: dz * R * .05,
        vx: dx * speed, vy: dy * speed - R * .15, vz: dz * speed,
        drag,
        gravity: 150 + rnd() * 44,
        life: 2.3 + rnd() * 1.1,
        rgb: [255, 226, 170],
        size: (1.1 + rnd() * 1.3) * wScale,
        alpha: .66
      });
    }
  }

  function spawnPalm(entry) {
    const pal = FW_PALETTES[entry.palette] || FW_PALETTES.silver;
    const rnd = random;
    const { x: cx, y: cy, radius: R } = entry;
    const density = fireworksState.density;
    const wScale = fireworksState.widthScale;
    const count = Math.round(64 * density);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.PI * (.08 + rnd() * .84);
      const dz = (rnd() - .5) * 1.1;
      const length = Math.hypot(Math.cos(angle), Math.sin(angle), dz) || 1;
      const dx = Math.cos(angle) / length;
      const dy = Math.sin(angle) / length;
      const dzed = dz / length;
      const drag = 2.9 * (.9 + rnd() * .2);
      const speed = R * (.8 + rnd() * .3) * drag;
      pushTrailSpark({
        cx, cy,
        x: dx * R * .03, y: dy * R * .03, z: dzed * R * .03,
        vx: dx * speed, vy: dy * speed - R * .35, vz: dzed * speed,
        drag,
        gravity: 165 + rnd() * 40,
        life: 2.4 + rnd() * .8,
        rgb: pal.body[Math.floor(rnd() * pal.body.length)],
        headRgb: pal.head,
        width: (1.6 + rnd() * .7) * wScale,
        glow: 3.6 * wScale,
        alpha: .46 + rnd() * .16,
        twinkle: rnd() < .25
      });
    }
    const gold = Math.round(18 * density);
    for (let i = 0; i < gold; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 3.4 + rnd() * .5;
      const speed = R * (.7 + rnd() * .3) * drag;
      pushDotSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag, gravity: 110, life: 1.6 + rnd() * 1.0,
        rgb: [255, 220, 160],
        size: (1.1 + rnd() * 1.2) * wScale,
        alpha: .64
      });
    }
  }

  function spawnCrackle(entry) {
    const rnd = random;
    const { x: cx, y: cy, radius: R } = entry;
    const density = fireworksState.density;
    const wScale = fireworksState.widthScale;
    const palette = [[255, 250, 235], [216, 232, 255], [255, 232, 190], [255, 255, 255]];
    const count = Math.round(130 * density);
    for (let i = 0; i < count; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 4.2 + rnd() * .7;
      const speed = R * (.7 + rnd() * .45) * drag;
      pushDotSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag,
        gravity: 60 + rnd() * 30,
        life: 1.0 + rnd() * 1.15,
        rgb: palette[Math.floor(rnd() * palette.length)],
        size: (1.0 + rnd() * 1.4) * wScale,
        alpha: .66
      });
    }
  }

  function spawnPistil(entry) {
    const rnd = random;
    const { x: cx, y: cy, radius: R } = entry;
    const density = fireworksState.density;
    const wScale = fireworksState.widthScale;
    const pal = FW_PALETTES.peach;

    // 1) 花蕊射线：在画面平面内均匀展开的直线光芒
    const rayCount = Math.max(24, Math.round(56 * density));
    for (let i = 0; i < rayCount; i += 1) {
      const angle = (i / rayCount) * TAU + (rnd() - .5) * .05;
      const dz = (rnd() - .5) * .34;
      const length = Math.hypot(1, dz);
      const dx = Math.cos(angle) / length;
      const dy = Math.sin(angle) / length;
      const drag = 6.0 * (.94 + rnd() * .12);
      const speed = R * (1.0 + rnd() * .06) * drag;
      pushTrailSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed, vz: (dz / length) * speed * .4,
        drag, gravity: 26, life: 1.4 + rnd() * .5,
        rgb: rnd() < .45 ? [255, 220, 170] : [255, 180, 108],
        headRgb: pal.head,
        width: (1.7 + rnd() * .5) * wScale,
        glow: 3.8 * wScale * (.85 + rnd() * .3),
        alpha: .5
      });
    }
    // 2) 内层橙桃色短瓣
    const petalCount = Math.round(30 * density);
    for (let i = 0; i < petalCount; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd, 0, .8);
      const drag = 5.6 * (.9 + rnd() * .2);
      const speed = R * (.44 + rnd() * .14) * drag;
      pushTrailSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag, gravity: 32, life: 1.2 + rnd() * .45,
        rgb: rnd() < .5 ? [255, 150, 80] : [255, 176, 108],
        headRgb: pal.head,
        width: (2.2 + rnd() * .7) * wScale,
        glow: 4.8 * wScale,
        alpha: .55
      });
    }
    // 3) 外圈白色刻度光环
    const ringCount = Math.max(16, Math.round(36 * density));
    for (let i = 0; i < ringCount; i += 1) {
      const angle = (i / ringCount) * TAU + .08;
      const dz = (rnd() - .5) * .16;
      const length = Math.hypot(1, dz);
      const ux = Math.cos(angle) / length;
      const uy = Math.sin(angle) / length;
      const drag = 8.0 * (.95 + rnd() * .08);
      const speed = R * (1.02 + rnd() * .03) * drag;
      pushDashSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: ux * speed, vy: uy * speed, vz: 0,
        drag, gravity: 14, life: 2.0 + rnd() * .4,
        rgb: rnd() < .5 ? [225, 236, 255] : [255, 248, 235],
        ux, uy,
        len: (7 + rnd() * 6) * wScale,
        width: (1.5 + rnd() * .5) * wScale,
        alpha: .66
      });
    }
    // 4) 垂落金柳
    const fallCount = Math.round(48 * density);
    for (let i = 0; i < fallCount; i += 1) {
      const angle = Math.PI * (.12 + rnd() * .76);
      const dz = (rnd() - .5) * .9;
      const length = Math.hypot(Math.cos(angle), Math.sin(angle), dz) || 1;
      const dx = Math.cos(angle) / length;
      const dy = Math.sin(angle) / length;
      const dzed = dz / length;
      const drag = 2.6 * (.9 + rnd() * .2);
      const speed = R * (.9 + rnd() * .25) * drag;
      pushTrailSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed - R * .18, vz: dzed * speed,
        drag, gravity: 130 + rnd() * 40, life: 2.7 + rnd() * .9,
        rgb: FW_PALETTES.gold.body[Math.floor(rnd() * 3)],
        headRgb: FW_PALETTES.gold.head,
        width: (1.3 + rnd() * .55) * wScale,
        glow: 3.4 * wScale,
        alpha: .44 + rnd() * .15,
        twinkle: rnd() < .35
      });
    }
    // 5) 碎钻闪光
    const dust = Math.round(34 * density);
    for (let i = 0; i < dust; i += 1) {
      const [dx, dy, dz] = randomSphereDirection(rnd);
      const drag = 3.4 + rnd() * .8;
      const speed = R * (.75 + rnd() * .4) * drag;
      pushDotSpark({
        cx, cy,
        x: 0, y: 0, z: 0,
        vx: dx * speed, vy: dy * speed, vz: dz * speed,
        drag, gravity: 84, life: 1.6 + rnd() * 1.2,
        rgb: [255, 234, 200],
        size: (1.1 + rnd() * 1.2) * wScale,
        alpha: .62
      });
    }
  }

  function burstEntry(entry) {
    if (entry.fired) return;
    entry.fired = true;
    const pal = FW_PALETTES[entry.palette] || FW_PALETTES.gold;
    fireworksState.flashes.push({
      x: entry.x,
      y: entry.y,
      age: 0,
      life: entry.type === "pistil" ? .4 : entry.main ? .36 : .28,
      size: entry.radius * (entry.type === "pistil" ? .98 : entry.main ? .88 : .64),
      alpha: entry.type === "pistil" || entry.main ? .8 : .64,
      rgb: pal.head
    });
    if (entry.type !== "crackle") {
      // 绽放后留在花心的暖色余晖，让消散中的烟花中心保持温润的金色而非灰雾。
      fireworksState.flashes.push({
        x: entry.x,
        y: entry.y,
        age: 0,
        life: entry.type === "pistil" ? 1.8 : entry.type === "willow" ? 1.4 : 1.2,
        size: entry.radius * (entry.type === "pistil" ? .85 : .7),
        alpha: entry.type === "pistil" ? .17 : .1,
        soft: true,
        rgb: pal.head
      });
    }
    switch (entry.type) {
      case "willow": spawnWillow(entry); break;
      case "palm": spawnPalm(entry); break;
      case "crackle": spawnCrackle(entry); break;
      case "pistil": spawnPistil(entry); break;
      default: spawnPeony(entry);
    }
  }

  function spawnRocket(entry) {
    const startY = fireworksState.height * (.965 + random() * .015);
    fireworksState.rockets.push({
      entry,
      x0: entry.launchX,
      y0: startY,
      x1: entry.x,
      y1: entry.y,
      launchedAt: fireworksState.elapsed,
      duration: Math.max(.2, entry.burstAt - entry.launchAt),
      px: entry.launchX,
      py: startY,
      wobble: (random() - .5) * 12,
      wobbleSpeed: 13 + random() * 8,
      phase: random() * TAU,
      dustAcc: 0
    });
  }

  function updateRockets() {
    const context = fireworksCtx;
    const rockets = fireworksState.rockets;
    const elapsed = fireworksState.elapsed;
    const wScale = fireworksState.widthScale;
    for (let i = rockets.length - 1; i >= 0; i -= 1) {
      const rocket = rockets[i];
      const progress = clamp((elapsed - rocket.launchedAt) / rocket.duration, 0, 1);
      if (progress >= 1) {
        rockets.splice(i, 1);
        burstEntry(rocket.entry);
        continue;
      }
      const age = elapsed - rocket.launchedAt;
      const eased = 1 - Math.pow(1 - progress, 1.7);
      const sway = Math.sin(age * rocket.wobbleSpeed + rocket.phase) * rocket.wobble * (1 - eased) * (1 - progress * .6);
      const x = lerp(rocket.x0, rocket.x1, eased) + sway;
      const y = lerp(rocket.y0, rocket.y1, eased);
      const fadeIn = smoothstep(0, .1, progress);

      context.globalAlpha = .09 * fadeIn;
      context.strokeStyle = "rgb(255,182,84)";
      context.lineWidth = 2.8 * wScale;
      context.lineCap = "round";
      context.beginPath();
      context.moveTo(rocket.px, rocket.py);
      context.lineTo(x, y);
      context.stroke();
      context.globalAlpha = .42 * fadeIn;
      context.strokeStyle = "rgb(255,232,190)";
      context.lineWidth = 1.0 * wScale;
      context.beginPath();
      context.moveTo(rocket.px, rocket.py);
      context.lineTo(x, y);
      context.stroke();
      const headSize = 7.5 * wScale;
      context.globalAlpha = fadeIn * .85;
      context.drawImage(getGlowSprite(255, 208, 140), x - headSize, y - headSize, headSize * 2, headSize * 2);
      context.globalAlpha = 1;

      rocket.dustAcc += (elapsed - (rocket.lastElapsed === undefined ? elapsed : rocket.lastElapsed));
      rocket.lastElapsed = elapsed;
      let guard = 0;
      while (rocket.dustAcc >= .05 && guard++ < 6) {
        rocket.dustAcc -= .05;
        pushDotSpark({
          cx: x + (random() - .5) * 1.6,
          cy: y + random() * 4,
          vx: (random() - .5) * 18,
          vy: 12 + random() * 26,
          drag: 2.2 + random() * .6,
          gravity: 46,
          life: .26 + random() * .4,
          rgb: [255, 190, 110],
          size: (.6 + random() * .7) * wScale,
          alpha: .55
        });
      }
      rocket.px = x;
      rocket.py = y;
    }
  }

  function updateFlashes(dt) {
    const context = fireworksCtx;
    const flashes = fireworksState.flashes;
    const frameScale = clamp(dt * 60, .35, 1.8);
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      const flash = flashes[i];
      flash.age += dt;
      if (flash.age >= flash.life) {
        flashes.splice(i, 1);
        continue;
      }
      const progress = flash.age / flash.life;
      const grow = 1 - Math.pow(1 - progress, 3);
      const falloff = flash.soft ? 1.5 : 2.2;
      const alpha = Math.min(1, Math.pow(1 - progress, falloff) * flash.alpha * frameScale);
      const size = flash.size * (.45 + grow * .75);
      context.globalAlpha = alpha;
      context.drawImage(fwFlashSprite, flash.x - size, flash.y - size, size * 2, size * 2);
      context.globalAlpha = 1;
    }
  }

  function updateSparks(dt) {
    const context = fireworksCtx;
    const sparks = fireworksState.sparks;
    const frameScale = clamp(dt * 60, .35, 1.8);
    let writeIndex = 0;
    for (let i = 0; i < sparks.length; i += 1) {
      const spark = sparks[i];
      spark.age += dt;
      if (spark.age >= spark.life) continue;
      const damp = Math.exp(-spark.drag * dt);
      spark.vx *= damp;
      spark.vy *= damp;
      spark.vz *= damp;
      spark.vy += spark.gravity * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      const persp = FW_FOCAL / Math.max(160, FW_FOCAL + spark.z);
      const sx = spark.cx + spark.x * persp;
      const sy = spark.cy + spark.y * persp;
      const x0 = spark.px;
      const y0 = spark.py;
      spark.px = sx;
      spark.py = sy;
      sparks[writeIndex++] = spark;

      const lifeT = spark.age / spark.life;
      let alpha = spark.alpha * Math.pow(1 - lifeT, 1.25);
      if (spark.age < .04) alpha *= spark.age / .04;
      const wave = Math.sin(spark.age * spark.twinkleSpeed + spark.twinklePhase);
      if (spark.kind === "dot") {
        alpha *= lerp(.45, Math.pow(Math.abs(wave), 3), smoothstep(.08, .35, lifeT));
      } else if (spark.twinkle) {
        alpha *= lerp(1, .38 + .62 * Math.abs(wave), smoothstep(.45, .8, lifeT));
      }
      if (alpha <= .012) continue;
      const drawAlpha = Math.min(1, alpha * frameScale);

      if (spark.kind === "dot") {
        const size = spark.size * (.75 + .45 * persp) * (.75 + .35 * Math.min(1, alpha));
        context.globalAlpha = Math.min(1, drawAlpha * 1.05);
        context.drawImage(getGlowSprite(spark.r, spark.g, spark.b), sx - size, sy - size, size * 2, size * 2);
        context.globalAlpha = 1;
      } else if (spark.kind === "dash") {
        const len = spark.len * (.7 + .35 * persp);
        const heat = spark.age < .2 ? 1 - spark.age / .2 : 0;
        const r = Math.round(lerp(spark.r, spark.hr, heat * .7));
        const g = Math.round(lerp(spark.g, spark.hg, heat * .7));
        const b = Math.round(lerp(spark.b, spark.hb, heat * .7));
        context.strokeStyle = getLineShade(r, g, b, drawAlpha);
        context.lineWidth = spark.width;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(sx - spark.ux * len * .5, sy - spark.uy * len * .5);
        context.lineTo(sx + spark.ux * len * .5, sy + spark.uy * len * .5);
        context.stroke();
      } else {
        const width = spark.width * (.72 + .38 * persp);
        const heat = spark.age < .22 ? 1 - spark.age / .22 : 0;
        const r = Math.round(lerp(spark.r, spark.hr, heat * .55));
        const g = Math.round(lerp(spark.g, spark.hg, heat * .55));
        const b = Math.round(lerp(spark.b, spark.hb, heat * .55));
        context.strokeStyle = getLineShade(r, g, b, drawAlpha);
        context.lineWidth = width;
        context.lineCap = "round";
        context.beginPath();
        context.moveTo(x0, y0);
        context.lineTo(sx, sy);
        context.stroke();
        if (alpha > .2) {
          const size = spark.glow * (.55 + 0.4 * persp) * (.45 + 0.45 * Math.min(1, alpha));
          context.globalAlpha = Math.min(1, drawAlpha * .55);
          context.drawImage(getGlowSprite(spark.r, spark.g, spark.b), sx - size, sy - size, size * 2, size * 2);
          context.globalAlpha = 1;
        }
      }
    }
    sparks.length = writeIndex;
  }

  function drawWishPrelude(elapsed) {
    const context = fireworksCtx;
    for (const spark of fireworksState.particles) {
      const progress = (elapsed - spark.delay) / spark.duration;
      if (progress <= 0 || progress >= 1) continue;
      const eased = 1 - Math.pow(1 - progress, 3);
      const inverse = 1 - eased;
      const x = inverse * inverse * spark.x
        + 2 * inverse * eased * spark.controlX
        + eased * eased * fireworksState.centerX;
      const y = inverse * inverse * spark.y
        + 2 * inverse * eased * spark.controlY
        + eased * eased * fireworksState.centerY;
      const fadeIn = smoothstep(0, .14, progress);
      const fadeOut = 1 - smoothstep(.72, 1, progress);
      const alpha = fadeIn * fadeOut;
      const size = spark.size * (1 - eased * .64);
      const sprite = getSparkSprite(spark.color);
      const trailProgress = clamp(progress - .075, 0, 1);
      const trailEased = 1 - Math.pow(1 - trailProgress, 3);
      const trailInverse = 1 - trailEased;
      const trailX = trailInverse * trailInverse * spark.x
        + 2 * trailInverse * trailEased * spark.controlX
        + trailEased * trailEased * fireworksState.centerX;
      const trailY = trailInverse * trailInverse * spark.y
        + 2 * trailInverse * trailEased * spark.controlY
        + trailEased * trailEased * fireworksState.centerY;
      context.globalAlpha = alpha * .42;
      context.drawImage(sprite, trailX - size * 1.7, trailY - size * 1.7, size * 3.4, size * 3.4);
      context.globalAlpha = alpha;
      context.drawImage(sprite, x - size * .5, y - size * .5, size, size);
    }

    const appear = smoothstep(.1, .65, elapsed);
    const orbSprite = getOrbSprite();
    if (elapsed < fireworksState.launchStart) {
      const size = 74 * appear;
      context.globalAlpha = appear;
      context.drawImage(orbSprite, fireworksState.centerX - size * .5, fireworksState.centerY - size * .5, size, size);
    } else {
      const launch = clamp((elapsed - fireworksState.launchStart) / fireworksState.launchDuration, 0, 1);
      for (let trailIndex = 6; trailIndex >= 1; trailIndex -= 1) {
        const trailProgress = launch - trailIndex * .028;
        if (trailProgress < 0) continue;
        const point = orbPosition(trailProgress);
        const size = lerp(84, 40, clamp(trailProgress, 0, 1)) * (1 - trailIndex * .09);
        context.globalAlpha = .2 * (1 - trailIndex / 8);
        context.drawImage(orbSprite, point.x - size * .5, point.y - size * .5, size, size);
      }
      const point = orbPosition(launch);
      const size = lerp(86, 42, launch);
      context.globalAlpha = 1;
      context.drawImage(orbSprite, point.x - size * .5, point.y - size * .5, size, size);
    }
    context.globalAlpha = 1;
  }

  function buildFireworkShow() {
    const width = fireworksState.width;
    const height = fireworksState.height;
    const unit = fireworksState.unit;
    const entries = [];
    const add = (at, type, x, y, mult, palette, extra = {}) => {
      entries.push({
        burstAt: at,
        type,
        palette,
        x: x * width,
        y: y * height,
        radius: unit * mult,
        hasRocket: extra.hasRocket !== false && extra.rocket !== false,
        launchAt: 0,
        launchX: 0,
        launched: false,
        fired: false,
        main: !!extra.main
      });
    };

    // 第一波：光球在夜空最高点炸开，随后多枚礼花弹几乎同时绽放，铺满整片星野。
    add(0, "gold", .5, .31, 1.06, "gold", { rocket: false, main: true });
    add(.14, "purple", .20, .44, .72, "purple");
    add(.28, "ice", .80, .36, .74, "ice");
    add(.46, "red", .12, .68, .56, "red");
    add(.60, "gold", .88, .64, .62, "gold");
    add(.78, "crackle", .34, .15, .52, "silver", { rocket: false });
    add(.92, "pink", .66, .14, .54, "pink");
    // 第二波：金色垂柳与紫、冰蓝、红交叠垂落。
    add(1.36, "willow", .50, .21, 1.12, "gold");
    add(1.62, "purple", .25, .53, .62, "purple");
    add(1.86, "ice", .77, .50, .64, "ice");
    add(2.18, "gold", .87, .22, .64, "gold", { rocket: false });
    add(2.42, "crackle", .42, .42, .50, "silver", { rocket: false });
    add(2.66, "red", .15, .25, .50, "red");
    add(2.94, "gold", .62, .61, .56, "gold", { rocket: false });
    add(3.16, "pink", .90, .42, .50, "pink", { rocket: false });
    // 第三波。
    add(3.46, "ice", .28, .33, .66, "ice");
    add(3.72, "gold", .72, .28, .70, "gold");
    add(3.98, "crackle", .50, .54, .50, "silver", { rocket: false });
    add(4.22, "red", .12, .52, .52, "red", { rocket: false });
    add(4.44, "purple", .87, .56, .56, "purple", { rocket: false });
    // 第四波：压轴的桃色花蕊大烟花，周围由金菊、冰蓝、银白垂枝与红粉环绕。
    add(4.74, "pistil", .50, .27, 1.26, "peach");
    add(4.98, "gold", .18, .40, .58, "gold", { rocket: false });
    add(5.18, "ice", .82, .36, .58, "ice", { rocket: false });
    add(5.46, "crackle", .31, .62, .46, "silver", { rocket: false });
    add(5.66, "palm", .80, .24, .80, "silver");
    add(5.88, "red", .19, .22, .42, "red", { rocket: false });
    add(6.06, "pink", .70, .61, .46, "pink", { rocket: false });

    entries[0].x = fireworksState.apexX;
    entries[0].y = fireworksState.apexY;

    let latest = 0;
    for (const entry of entries) {
      if (entry.hasRocket) {
        const rise = clamp((height * .965 - entry.y) / (height * 1.12), .55, .95);
        entry.launchAt = entry.burstAt - rise;
        entry.launchX = clamp(entry.x + (random() - .5) * width * .16, width * .05, width * .95);
      }
      entry.burstAt += fireworksState.fireworksStart;
      entry.launchAt += fireworksState.fireworksStart;
      const tail = entry.type === "pistil" ? 3.9
        : entry.type === "willow" ? 3.8
          : entry.type === "palm" ? 3.3
            : entry.type === "crackle" ? 2.2 : 3.0;
      latest = Math.max(latest, entry.burstAt + tail);
    }
    fireworksState.endTime = latest + 1.15;
    return entries;
  }

  function drawWishSequenceFrame(now) {
    if (!fireworksState.active) return;
    const dt = Math.min(.05, Math.max(.001, (now - fireworksState.prevTime) / 1000));
    fireworksState.prevTime = now;
    const elapsed = (now - fireworksState.startTime) / 1000;
    fireworksState.elapsed = elapsed;
    const context = fireworksCtx;

    // 用逐帧淡出的方式保留光迹，形成烟花与升空礼花弹的长拖尾。
    if (elapsed < fireworksState.launchStart) {
      // 文字化作光点聚拢阶段：每帧淡出即可，不留残影。
      context.save();
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "rgba(0,0,0,.55)";
      context.fillRect(0, 0, view.width, view.height);
      context.restore();
    } else {
      // 光球升起后切换为持久拖尾；切换瞬间清掉聚合阶段的残影。
      if (!fireworksState.launchCleared) {
        fireworksState.launchCleared = true;
        context.clearRect(0, 0, view.width, view.height);
      }
      // 8 位 alpha 下逐帧微小淡出会被四舍五入“卡住”，累积到阈值再统一淡出一次，拖尾才能干净消散。
      const fadeRate = elapsed < fireworksState.fireworksStart ? 3.2 : FW_TRAIL_FADE;
      fireworksState.fadeDebt += 1 - Math.exp(-dt * fadeRate);
      if (fireworksState.fadeDebt >= .07) {
        const step = Math.min(.45, fireworksState.fadeDebt);
        fireworksState.fadeDebt = 0;
        context.save();
        context.globalCompositeOperation = "destination-out";
        context.fillStyle = `rgba(0,0,0,${step.toFixed(4)})`;
        context.fillRect(0, 0, view.width, view.height);
        context.restore();
      }
    }

    if (elapsed < fireworksState.fireworksStart) {
      context.save();
      context.globalCompositeOperation = "source-over";
      drawWishPrelude(elapsed);
      context.restore();
      if (elapsed >= fireworksState.launchStart) greetingMode.classList.add("is-light-launching");
    } else if (!fireworksState.fireworksBegun) {
      fireworksState.fireworksBegun = true;
      // 光球在最高点化作第一朵烟花：清掉升空时的粗拖尾，让绽放从干净的夜空开始。
      context.clearRect(0, 0, view.width, view.height);
      greetingMode.classList.remove("is-light-launching");
      greetingMode.classList.add("is-fireworks");
    }

    for (const entry of fireworksState.shells) {
      if (entry.fired) continue;
      if (entry.hasRocket) {
        if (!entry.launched && elapsed >= entry.launchAt) {
          entry.launched = true;
          spawnRocket(entry);
        }
      } else if (elapsed >= entry.burstAt) {
        burstEntry(entry);
      }
    }
    context.save();
    context.globalCompositeOperation = "lighter";
    updateRockets();
    updateFlashes(dt);
    updateSparks(dt);
    context.restore();

    // 所有礼花弹都已绽放、火星也燃尽后，用几帧把残留的淡淡光雾擦净再收尾。
    const allDone = fireworksState.rockets.length === 0
      && fireworksState.sparks.length === 0
      && fireworksState.flashes.length === 0
      && fireworksState.shells.every(entry => entry.fired);
    if (allDone) {
      fireworksState.idleFrames += 1;
      context.save();
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "rgba(0,0,0,.32)";
      context.fillRect(0, 0, view.width, view.height);
      context.restore();
      if (fireworksState.idleFrames >= 10) {
        context.clearRect(0, 0, view.width, view.height);
        fireworksState.active = false;
        fireworksState.frameId = 0;
        return;
      }
    } else {
      fireworksState.idleFrames = 0;
    }

    if (elapsed >= fireworksState.endTime) {
      context.clearRect(0, 0, view.width, view.height);
      fireworksState.active = false;
      fireworksState.frameId = 0;
      return;
    }
    fireworksState.frameId = requestAnimationFrame(drawWishSequenceFrame);
  }

  function launchFinalFireworks(textRect) {
    const width = view.width;
    const height = view.height;
    const small = width < 700;
    startNightSky();
    fitFireworksCanvas();
    fireworksState.width = width;
    fireworksState.height = height;
    fireworksState.small = small;
    fireworksState.density = reducedMotion ? .45 : small ? .68 : 1;
    fireworksState.unit = clamp(Math.min(width * .30, height * .34), 96, 300);
    fireworksState.widthScale = clamp(fireworksState.unit / 170, .82, 1.7);
    getSparkSprite(0);
    getSparkSprite(1);
    getSparkSprite(2);
    getOrbSprite();
    fireworksState.centerX = clamp(textRect.left + textRect.width * .5, width * .25, width * .75);
    fireworksState.centerY = clamp(textRect.top + textRect.height * .5, height * .35, height * .62);
    fireworksState.apexX = width * .5;
    fireworksState.apexY = height * .31;
    fireworksState.launchStart = reducedMotion ? .2 : .74;
    fireworksState.launchDuration = reducedMotion ? .24 : 1;
    fireworksState.fireworksStart = fireworksState.launchStart + fireworksState.launchDuration;
    fireworksState.fireworksBegun = false;
    fireworksState.launchCleared = false;
    fireworksState.fadeDebt = 0;
    fireworksState.idleFrames = 0;
    fireworksState.rockets.length = 0;
    fireworksState.sparks.length = 0;
    fireworksState.flashes.length = 0;
    fireworksState.shells = buildFireworkShow();
    fireworksState.particles.length = 0;
    const particleCount = small ? 62 : 82;
    for (let i = 0; i < particleCount; i += 1) {
      const x = textRect.left + random() * textRect.width;
      const y = textRect.top + random() * textRect.height;
      const spread = small ? 74 : 130;
      fireworksState.particles.push({
        x,
        y,
        controlX: (x + fireworksState.centerX) * .5 + (random() - .5) * spread,
        controlY: (y + fireworksState.centerY) * .5 + (random() - .5) * spread,
        delay: random() * .2,
        duration: .48 + random() * .28,
        size: 9 + random() * 12,
        color: i % 3
      });
    }
    fireworksState.startTime = performance.now();
    fireworksState.prevTime = fireworksState.startTime;
    fireworksState.elapsed = 0;
    fireworksState.active = true;
    fireworksCanvas.dataset.burstCount = String(fireworksState.shells.length);
    cancelAnimationFrame(fireworksState.frameId);
    fireworksCtx.clearRect(0, 0, width, height);
    fireworksState.frameId = requestAnimationFrame(drawWishSequenceFrame);
  }

  function clearFireworks() {
    cancelAnimationFrame(fireworksState.frameId);
    fireworksState.frameId = 0;
    fireworksState.active = false;
    fireworksState.fireworksBegun = false;
    fireworksState.launchCleared = false;
    fireworksState.fadeDebt = 0;
    fireworksState.idleFrames = 0;
    fireworksState.rockets.length = 0;
    fireworksState.sparks.length = 0;
    fireworksState.flashes.length = 0;
    fireworksState.shells.length = 0;
    fireworksState.particles.length = 0;
    stopNightSky();
    delete fireworksCanvas.dataset.burstCount;
    fireworksCtx.clearRect(0, 0, view.width, view.height);
    greetingMode.classList.remove("is-light-launching");
  }

  let previousTime = performance.now();
  let sceneLoopRunning = false;

  function resumeSceneLoop() {
    if (sceneLoopRunning) return;
    sceneLoopRunning = true;
    previousTime = performance.now();
    requestAnimationFrame(animate);
  }

  function animate(now) {
    const delta = Math.min(.05, Math.max(.001, (now - previousTime) / 1000));
    previousTime = now;
    const time = now / 1000;

    if (state.phase === "magic") {
      state.reveal += (1 - state.reveal) * (1 - Math.exp(-delta * 2.6));
      const followSpeed = reducedMotion ? 22 : 4.7;
      state.progress += (state.target - state.progress) * (1 - Math.exp(-delta * followSpeed));
      if (Math.abs(state.target - state.progress) < .0008) state.progress = state.target;

      if (!state.dragging) {
        const idleSpeed = reducedMotion ? 0 : (.018 + state.progress * .028);
        state.rotation += state.velocity * delta + idleSpeed * delta;
        state.velocity *= Math.exp(-delta * 3.5);
        if (Math.abs(state.velocity) < .0005) state.velocity = 0;
      }
    }

    const staticFinalScene = state.phase === "magic"
      && (greetingMode.classList.contains("is-merging") || greetingMode.classList.contains("is-final-wish"));
    // 礼物层与跑酷层都是不透明的整屏界面：打开时暂停舞台主循环，只保留各自的动画，手机端更省电也更流畅。
    if (staticFinalScene || state.giftOpen || state.runnerOpen || state.sleuthOpen) {
      sceneLoopRunning = false;
      return;
    }
    drawSky(time);
    drawMagicTree(time);
    if (state.phase === "magic") positionWorldObjects(time);
    updateModeUI();
    requestAnimationFrame(animate);
  }

  function init() {
    // 网址带 ?reset=1：清空存档后再进入（清完把参数从地址栏去掉，避免刷新时反复重置）
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.has("reset")) {
        resetAllProgress(false);
        params.delete("reset");
        const qs = params.toString();
        window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      }
    } catch { /* 忽略不支持 URLSearchParams / replaceState 的环境 */ }
    fitCanvas(starCanvas, starCtx);
    fitCanvas(treeCanvas, treeCtx);
    fitFireworksCanvas();
    fitNightSkyCanvas();
    buildDistantSnow();
    buildWorldObjects();
    buildGiftTray();
    syncGiftTreeObjects();
    renderGiftTray();
    setupDraggableCards();
    setupStageDrag();
    if (window.CatchSantaRunner) {
      state.runner = window.CatchSantaRunner.init({
        getSound: () => state.sound,
        toggleSound: () => toggleSound(),
        tone,
        playChime,
        ensureAudio,
        stopMusic,
        resumeMusic,
        onClose: reason => closeRunner(reason),
        onSleuthClose: reason => closeSleuth(reason),
        onSleuthComplete: () => completeSleuth(),
        onSleuthChase: () => startChaseFromSleuth(),
        onRunnerCaught: () => markSantaCaught(),
        sleuthStore,
        runnerStore,
      });
    }
    bindEvents();
    updateMemoryCount();
    applyProgressUi(false);
    updateModeUI();
    renderWish(0, false);
    resumeMusic();
    startPrelude();

    // 自动化测试 / 调试用接口
    window.__magicChristmas = {
      saveKey: SAVE_KEY,
      getProgress: () => JSON.parse(JSON.stringify(progress)),
      skipIntro: () => skipOpening(),
      unlockRunner() { progress.sleuthDone = true; writeProgress(); applyProgressUi(true); },
      unlockAll() {
        progress.sleuthDone = true; progress.caughtSanta = true; progress.sleuth = null; progress.runner = null;
        writeProgress(); applyProgressUi(false);
      },
      resetProgress() { resetAllProgress(false); },
      clearSleuthSave() { progress.sleuth = null; writeProgress(); },
      clearRunnerSave() { progress.runner = null; writeProgress(); },
    };
  }

  init();
})();
