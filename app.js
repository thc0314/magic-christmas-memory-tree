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
  const starCtx = starCanvas.getContext("2d");
  const treeCtx = treeCanvas.getContext("2d");
  const fireworksCtx = fireworksCanvas.getContext("2d");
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
      title: "Warm Cocoa",
      name: "热可可续杯券",
      glyph: "♨",
      message: "冬天很长，但你的热可可永远有人替你续杯：棉花糖管够，第一口永远最烫、最甜。",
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
    preludeActive: false
  };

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
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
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
    if (!audio) return;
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

  // ————— 开场前奏：圣诞老人和驯鹿划过夜空，镜头聚焦到一颗星，星星越来越亮后衔接开场页 —————
  // 前 3.4 秒是「小屋看窗外 + 镜头推向天空」，之后衔接原来的圣诞老人划过夜空与聚星动画。
  const PRELUDE_SKY_OFFSET = 3.4;
  const PRELUDE_FLY_START = .3;
  const PRELUDE_FLY_END = 3.9;
  const PRELUDE_DURATION = 7.4 + PRELUDE_SKY_OFFSET;
  const PRELUDE_RING_TIMES = [5.25, 6.1, 6.85].map(value => value + PRELUDE_SKY_OFFSET);
  const preludeLayer = $("#prelude");
  const preludeCanvas = $("#preludeCanvas");
  const preludeCtx = preludeCanvas.getContext("2d");
  const preludeRandom = mulberry32(241226);
  const PRELUDE_SKY = {
    top: [[4, 15, 28], [4, 26, 23]],
    mid: [[8, 38, 52], [9, 58, 50]],
    low: [[10, 46, 50], [10, 60, 50]]
  };
  const mixRgb = (from, to, amount) =>
    `rgb(${Math.round(lerp(from[0], to[0], amount))},${Math.round(lerp(from[1], to[1], amount))},${Math.round(lerp(from[2], to[2], amount))})`;

  const preludeState = {
    active: false,
    frameId: 0,
    startTime: 0,
    lastTime: 0,
    trailAcc: 0,
    sparkAcc: 0,
    trailCount: 0,
    ringIndex: 0,
    snow: [],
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

      if (lead) {
        // 眼睛
        c.fillStyle = "rgba(255,238,204,.9)";
        c.beginPath();
        c.arc(100, -72, 1.9, 0, TAU);
        c.fill();
        // 红鼻子与光晕（动画里还会叠加呼吸光）
        const halo = c.createRadialGradient(128, -60, 0, 128, -60, 24);
        halo.addColorStop(0, "rgba(255,128,86,.6)");
        halo.addColorStop(.45, "rgba(255,108,70,.22)");
        halo.addColorStop(1, "rgba(255,108,70,0)");
        c.fillStyle = halo;
        c.beginPath();
        c.arc(128, -60, 24, 0, TAU);
        c.fill();
        c.fillStyle = "#ff6e50";
        c.beginPath();
        c.arc(130, -58, 5.4, 0, TAU);
        c.fill();
        c.fillStyle = "rgba(255,214,190,.85)";
        c.beginPath();
        c.arc(128.2, -60, 1.8, 0, TAU);
        c.fill();
      }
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
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.drawImage(preludeState.santaSprite, -320 * scale, -150 * scale, 640 * scale, 300 * scale);
      c.restore();
      // 领头的红鼻子呼吸光晕
      const pulse = .7 + .3 * Math.sin(t * 9);
      const noseX = x + (277.4 * cos + 82.2 * sin) * scale;
      const noseY = y + (277.4 * sin - 82.2 * cos) * scale;
      c.save();
      c.globalCompositeOperation = "lighter";
      const halo = c.createRadialGradient(noseX, noseY, 0, noseX, noseY, 44 * scale);
      halo.addColorStop(0, `rgba(255,146,100,${(.62 * pulse).toFixed(3)})`);
      halo.addColorStop(.4, `rgba(255,112,72,${(.24 * pulse).toFixed(3)})`);
      halo.addColorStop(1, "rgba(255,112,72,0)");
      c.fillStyle = halo;
      c.beginPath();
      c.arc(noseX, noseY, 44 * scale, 0, TAU);
      c.fill();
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

  // 开头场景里的绿色小家伙：圣诞帽、粉色腮红、半眯的眼睛看向窗外，短手短腿、嘴唇厚厚的、一只手叉腰一只手竖起手指。
  function drawPreludeCharacter(c, cx, footY, size, t) {
    const s = size / 264;
    const bob = Math.sin(t * 2.2) * 2.2;
    const blinkCycle = t % 2.9;
    const blinking = blinkCycle > 2.6 && blinkCycle < 2.8;
    const line = "#0d1512";
    c.save();
    c.translate(cx, footY + bob);
    c.scale(s, s);

    // 短短的小腿和脚（细描边 + 薄荷绿填充）
    const legPath = out => {
      c.beginPath();
      c.moveTo(0, -58);
      c.lineTo(0, -15);
      c.quadraticCurveTo(0, -7, out * 12, -7);
    };
    [-27, 27].forEach((lx, i) => {
      const out = i === 0 ? -1 : 1;
      c.save();
      c.translate(lx, 0);
      c.lineCap = "round";
      c.lineJoin = "round";
      c.strokeStyle = line;
      c.lineWidth = 15;
      legPath(out);
      c.stroke();
      c.strokeStyle = "#57dfa2";
      c.lineWidth = 8.5;
      legPath(out);
      c.stroke();
      c.restore();
    });

    // 身体：更大的蓬松云朵状绿色团子
    c.save();
    c.lineJoin = "round";
    const lobes = 12;
    const rx = 100;
    const ry = 98;
    const cy = -126;
    const pt = (angle, k) => [Math.cos(angle) * rx * k, cy + Math.sin(angle) * ry * k];
    const start = pt(-Math.PI / 2, .9);
    c.beginPath();
    c.moveTo(start[0], start[1]);
    for (let i = 0; i < lobes; i += 1) {
      const a0 = -Math.PI / 2 + i * TAU / lobes;
      const peak = pt(a0 + TAU / lobes / 2, 1.06);
      const valley = pt(a0 + TAU / lobes, .9);
      c.quadraticCurveTo(peak[0], peak[1], valley[0], valley[1]);
    }
    c.closePath();
    const bodyGrad = c.createLinearGradient(0, cy - ry, 0, cy + ry);
    bodyGrad.addColorStop(0, "#74eeb8");
    bodyGrad.addColorStop(.55, "#5ee2a8");
    bodyGrad.addColorStop(1, "#44cf92");
    c.fillStyle = bodyGrad;
    c.fill();
    c.strokeStyle = line;
    c.lineWidth = 4.6;
    c.stroke();
    c.restore();

    // 短短的左臂叉腰
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    const leftArm = () => {
      c.beginPath();
      c.moveTo(-74, -118);
      c.quadraticCurveTo(-94, -110, -86, -97);
      c.quadraticCurveTo(-80, -88, -66, -93);
    };
    c.strokeStyle = line;
    c.lineWidth = 12;
    leftArm();
    c.stroke();
    c.strokeStyle = "#57dfa2";
    c.lineWidth = 5.6;
    leftArm();
    c.stroke();
    c.fillStyle = line;
    c.beginPath();
    c.arc(-63, -93, 9.5, 0, TAU);
    c.fill();
    c.fillStyle = "#57dfa2";
    c.beginPath();
    c.arc(-63, -93, 5.8, 0, TAU);
    c.fill();
    c.restore();

    // 脸整体放大一点：眼睛、眉毛、鼻子一起放大 1.15 倍
    c.save();
    c.translate(0, -121);
    c.scale(1.15, 1.15);
    c.translate(0, 121);
    // 眼睛：照着参考图——半眯的圆角眼白 + 挂在粗眼睑下的黑色半圆瞳孔，视线偏向窗边
    const eye = (x, y, tilt) => {
      c.save();
      c.translate(x, y);
      c.rotate(tilt);
      if (blinking) {
        c.strokeStyle = line;
        c.lineWidth = 4.4;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(-19, 0);
        c.quadraticCurveTo(0, 5, 19, -1);
        c.stroke();
      } else {
        const eyePath = () => {
          c.beginPath();
          c.moveTo(-19, -9);
          c.lineTo(19, -9);
          c.quadraticCurveTo(21, 2, 15, 8);
          c.quadraticCurveTo(0, 13, -15, 8);
          c.quadraticCurveTo(-21, 2, -19, -9);
          c.closePath();
        };
        c.fillStyle = "#f3f7f1";
        eyePath();
        c.fill();
        c.save();
        eyePath();
        c.clip();
        c.fillStyle = line;
        c.beginPath();
        c.arc(8, -8, 10.5, 0, Math.PI);
        c.closePath();
        c.fill();
        c.restore();
        c.strokeStyle = line;
        c.lineWidth = 3.8;
        c.lineJoin = "round";
        eyePath();
        c.stroke();
        c.lineCap = "round";
        c.lineWidth = 7;
        c.beginPath();
        c.moveTo(-22, -10);
        c.lineTo(22, -11);
        c.stroke();
      }
      c.restore();
    };
    eye(-32, -146, -.05);
    eye(24, -148, .04);

    // 眉毛（一高一低的小得意）
    c.strokeStyle = line;
    c.lineWidth = 3.6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-48, -168);
    c.quadraticCurveTo(-32, -174, -16, -169);
    c.stroke();
    c.beginPath();
    c.moveTo(12, -173);
    c.quadraticCurveTo(28, -177, 44, -170);
    c.stroke();

    // 鼻子
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(0, -150);
    c.quadraticCurveTo(3, -133, -2, -128);
    c.quadraticCurveTo(-6, -123, 0, -121);
    c.quadraticCurveTo(8, -119, 12, -128);
    c.stroke();

    c.restore();

    // 小腮红（酒窝）：更小、更靠近脸中间
    [[-44, -112], [42, -112]].forEach(([x, y]) => {
      c.fillStyle = "#ff64ad";
      c.strokeStyle = line;
      c.lineWidth = 3.2;
      c.beginPath();
      c.arc(x, y, 13, 0, TAU);
      c.fill();
      c.stroke();
    });

    // 厚厚的粉色嘴唇（始终闭着，只有一条唇缝）
    c.save();
    c.translate(0, -121);
    c.scale(1.15, 1.15);
    c.translate(0, 121);
    c.lineJoin = "round";
    c.strokeStyle = line;
    c.lineWidth = 3.8;
    const lipGrad = c.createLinearGradient(0, -110, 0, -62);
    lipGrad.addColorStop(0, "#ff84c5");
    lipGrad.addColorStop(.55, "#ff67b4");
    lipGrad.addColorStop(1, "#f252a2");
    c.fillStyle = lipGrad;
    c.beginPath();
    c.moveTo(-30, -92);
    c.quadraticCurveTo(-25, -110, -9, -106);
    c.quadraticCurveTo(0, -103, 9, -106);
    c.quadraticCurveTo(25, -110, 30, -92);
    c.quadraticCurveTo(23, -74, 0, -73);
    c.quadraticCurveTo(-23, -74, -30, -92);
    c.closePath();
    c.fill();
    c.stroke();
    c.lineCap = "round";
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(-26, -92);
    c.quadraticCurveTo(0, -97, 26, -92);
    c.stroke();
    c.fillStyle = "rgba(255,226,242,.5)";
    c.beginPath();
    c.ellipse(-2, -80, 8, 2.4, 0, 0, TAU);
    c.fill();
    c.restore();

    // 圣诞帽：红帽身 + 白毛帽檐 + 垂下的绒球
    c.save();
    c.lineJoin = "round";
    c.fillStyle = "#e0261f";
    c.beginPath();
    c.moveTo(-64, -197);
    c.bezierCurveTo(-60, -237, -8, -263, 46, -251);
    c.bezierCurveTo(74, -245, 90, -225, 92, -207);
    c.bezierCurveTo(92, -187, 82, -171, 70, -163);
    c.bezierCurveTo(58, -179, 30, -195, -64, -197);
    c.closePath();
    c.fill();
    c.fillStyle = "rgba(120,16,12,.28)";
    c.beginPath();
    c.moveTo(62, -243);
    c.bezierCurveTo(88, -231, 96, -207, 92, -191);
    c.bezierCurveTo(86, -201, 78, -225, 62, -243);
    c.closePath();
    c.fill();
    const brim = [[-70, -190, 21], [-46, -200, 22], [-16, -206, 23], [14, -205, 21], [42, -197, 19]];
    c.fillStyle = "#f8f5ef";
    brim.forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x, y, r, 0, TAU);
      c.fill();
    });
    c.fillStyle = "rgba(170,170,166,.35)";
    brim.forEach(([x, y, r]) => {
      c.beginPath();
      c.arc(x + 2, y + r * .55, r * .5, 0, TAU);
      c.fill();
    });
    c.fillStyle = "#f8f5ef";
    c.beginPath();
    c.arc(78, -164, 23, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(170,170,166,.32)";
    c.beginPath();
    c.arc(82, -156, 13, 0, TAU);
    c.fill();
    c.restore();

    // 短短的右臂抬起、竖起手指（画在帽子之后，露在身体右侧）
    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    const rightArm = () => {
      c.beginPath();
      c.moveTo(68, -100);
      c.quadraticCurveTo(98, -98, 97, -110);
      c.lineTo(95, -124);
      c.moveTo(95, -124);
      c.lineTo(94, -138);
    };
    c.strokeStyle = line;
    c.lineWidth = 12;
    rightArm();
    c.stroke();
    c.strokeStyle = "#57dfa2";
    c.lineWidth = 5.6;
    rightArm();
    c.stroke();
    c.restore();

    c.restore();
  }

  // 开头场景：更精致的小屋——墙纸、护墙板、花环、暖灯串、带雪窗台、褶皱窗帘、地板灯光、立体礼物盒。
  function drawPreludeRoom(c, t, W, H) {
    const camP = smoothstep(1.85, 3.42, t);
    const alpha = 1 - smoothstep(2.9, 3.42, t);
    if (alpha <= .01) return;
    const wx0 = W * .42;
    const wx1 = W * .985;
    const wy0 = H * .105;
    const wy1 = H * .615;
    const wcx = (wx0 + wx1) / 2;
    const wcy = (wy0 + wy1) / 2;
    const zoom = 1 + smoothstep(0, 1.85, t) * .05 + Math.pow(camP, 2.4) * 5.6;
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
      const flick = .75 + .25 * Math.sin(t * 3.2 + i * 1.7);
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
    const flicker = .82 + .18 * Math.sin(t * 7.5);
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
    } else {
      const charH = Math.min(W * .86, H * .44);
      drawPreludeCharacter(c, W * .33, H * .94, charH, t);
    }

    c.restore();
  }

  function drawPreludeFrame(now) {
    if (!state.preludeActive) return;
    const rawT = Math.max(0, (now - preludeState.startTime) / 1000);
    const t = Math.min(rawT, PRELUDE_DURATION);
    const ts = Math.max(0, t - PRELUDE_SKY_OFFSET);
    const dt = Math.min(.05, Math.max(.001, (now - preludeState.lastTime) / 1000));
    preludeState.lastTime = now;
    const c = preludeCtx;
    const W = view.width;
    const H = view.height;
    const tx = W * .5;
    const ty = preludeStarY();
    const endMix = smoothstep(5.0, 7.4, ts);
    const push = smoothstep(3.4, 5.9, ts);
    const starPower = Math.pow(smoothstep(3.4, 7.4, ts), 1.55);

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
      const sx = tx + (star.x * W - tx) * z + Math.sin(t * .22 + star.phase) * 2.2;
      const sy = ty + (star.y * H * .84 - ty) * z;
      if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
      const fade = clamp(1 - (z - 1) * .42, 0, 1);
      if (fade <= .02) continue;
      const tw = .62 + .38 * Math.sin(t * star.twinkle + star.phase);
      const alpha = star.alpha * tw * fade * (1 - endMix * .35);
      const size = Math.max(.4, star.size * (1 + (z - 1) * .5) * (1 - endMix * .3));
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
      const flicker = .65 + .35 * Math.sin(t * 3 + lx * 40);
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
    const snowFade = 1 - smoothstep(PRELUDE_SKY_OFFSET + 2.0, PRELUDE_SKY_OFFSET + 3.2, t);
    if (snowFade > .01) {
      c.save();
      c.fillStyle = "#eaf6ff";
      for (const flake of preludeState.snow) {
        flake.y += flake.speed * dt;
        const fx = flake.x * W + Math.sin(t * flake.sway + flake.phase) * 14;
        const fy = (((flake.y % 1) + 1) % 1) * H;
        c.globalAlpha = (.5 + .5 * Math.pow(Math.sin(t * 1.3 + flake.phase), 2)) * snowFade;
        c.beginPath();
        c.arc(fx, fy, flake.r, 0, TAU);
        c.fill();
      }
      c.restore();
    }

    // 5) 雪橇、圣诞老人、驯鹿与散落的星尘
    updateAndDrawPreludeSanta(c, ts, dt, W, H);

    // 6) 目标星迸出的星屑
    if (ts >= 5.1 && ts < 7.4) {
      preludeState.sparkAcc += dt * 46;
      while (preludeState.sparkAcc >= 1) {
        preludeState.sparkAcc -= 1;
        const angle = preludeRandom() * TAU;
        const speed = 26 + preludeRandom() * 130 * (.5 + starPower);
        preludeState.sparks.push({
          x: tx,
          y: ty,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * .9,
          age: 0,
          life: .8 + preludeRandom() * .9,
          size: 8 + preludeRandom() * 13,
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
      const radius = 16 + (1 - Math.pow(1 - age, 2.2)) * H * .36;
      c.save();
      c.globalCompositeOperation = "lighter";
      c.strokeStyle = `rgba(255,228,164,${(Math.pow(1 - age, 1.6) * .5).toFixed(3)})`;
      c.lineWidth = 1.6 + (1 - age) * 1.6;
      c.beginPath();
      c.ellipse(tx, ty, radius, radius * .94, 0, 0, TAU);
      c.stroke();
      c.restore();
    }

    // 8) 目标星：先轻轻闪烁，镜头聚焦后越来越大、越来越亮
    const twinkle = .84 + .16 * Math.sin(ts * (3.2 + starPower * 8));
    const core = 1.8 + starPower * 12.5 * twinkle;
    const glowRadius = 18 + starPower * H * .32;
    const flare = smoothstep(4.3, 7.4, ts);
    drawPreludeStar(c, tx, ty, core, glowRadius, flare, .88 + .12 * twinkle, ts);
    if (endMix > .01) {
      c.save();
      c.globalCompositeOperation = "lighter";
      const halo = c.createRadialGradient(tx, ty, 0, tx, ty, H * .8);
      halo.addColorStop(0, `rgba(244,214,150,${(.18 * endMix).toFixed(3)})`);
      halo.addColorStop(.4, `rgba(74,160,120,${(.12 * endMix).toFixed(3)})`);
      halo.addColorStop(1, "rgba(74,160,120,0)");
      c.fillStyle = halo;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // 9) 开头的小屋与看窗外的小家伙；镜头推向窗外天空时淡出
    if (t < 3.44) drawPreludeRoom(c, t, W, H);

    if (rawT >= PRELUDE_DURATION) {
      finishPrelude(false);
      return;
    }
    preludeState.frameId = requestAnimationFrame(drawPreludeFrame);
  }

  function startPrelude() {
    if (reducedMotion) {
      app.dataset.prelude = "done";
      resumeSceneLoop();
      return;
    }
    app.dataset.prelude = "playing";
    state.preludeActive = true;
    fitCanvas(preludeCanvas, preludeCtx);
    if (!preludeState.stars.length) buildPreludeStars();
    if (!preludeState.snow.length) buildPreludeSnow();
    if (!preludeState.santaSprite) preludeState.santaSprite = createPreludeSantaSprite();
    if (!preludeState.moonSprite) preludeState.moonSprite = createPreludeMoonSprite();
    preludeState.trail.length = 0;
    preludeState.sparks.length = 0;
    preludeState.rings.length = 0;
    preludeState.ringIndex = 0;
    preludeState.trailAcc = 0;
    preludeState.sparkAcc = 0;
    preludeState.trailCount = 0;
    preludeState.santa = null;
    preludeState.active = true;
    // 加载原图角色贴纸，加载完成（或最多等 0.8 秒）后再开始计时，保证第一帧就能看到小家伙。
    const friend = new Image();
    friend.decoding = "async";
    preludeState.friendSprite = friend;
    let begun = false;
    const begin = () => {
      if (begun || !state.preludeActive) return;
      begun = true;
      const now = performance.now();
      preludeState.startTime = now;
      preludeState.lastTime = now;
      cancelAnimationFrame(preludeState.frameId);
      preludeState.frameId = requestAnimationFrame(drawPreludeFrame);
    };
    friend.onload = begin;
    friend.onerror = begin;
    friend.src = "assets/prelude-friend.png?v=3";
    if (friend.complete && friend.naturalWidth) begin();
    window.setTimeout(begin, 800);
  }

  function finishPrelude(skipped = false) {
    if (!state.preludeActive) return;
    state.preludeActive = false;
    preludeState.active = false;
    cancelAnimationFrame(preludeState.frameId);
    preludeState.frameId = 0;
    if (skipped) {
      app.dataset.prelude = "skipping";
      window.setTimeout(() => {
        if (app.dataset.prelude === "skipping") app.dataset.prelude = "done";
      }, 380);
    } else {
      app.dataset.prelude = "done";
    }
    resumeSceneLoop();
  }

  function skipPrelude() {
    finishPrelude(true);
  }

  // ————— 开场到圣诞树 ——————
  function renderIntroStep(step) {
    const nextStep = clamp(step, 0, introMessages.length - 1);
    if (nextStep === state.introStep && !introBack.classList.contains("is-hidden")) return;
    const goingBack = nextStep < state.introStep;
    state.introStep = nextStep;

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
    if (state.preludeActive) {
      skipPrelude();
      return;
    }
    if (state.phase !== "intro") return;
    if (state.introStep < introMessages.length - 1) {
      renderIntroStep(state.introStep + 1);
    } else {
      openMagic();
    }
  }

  function previousIntroStep() {
    if (state.preludeActive) {
      skipPrelude();
      return;
    }
    if (state.phase !== "intro" || state.introStep <= 0) return;
    renderIntroStep(state.introStep - 1);
  }

  function openMagic() {
    if (state.phase === "magic" || state.introStep < introMessages.length - 1) return;
    state.phase = "magic";
    state.reveal = 0;
    state.progress = 0;
    state.target = 0;
    app.dataset.phase = "magic";
    magicStage.setAttribute("aria-hidden", "false");
    intro.setAttribute("aria-hidden", "true");
    updateModeUI();
    playChime("open");
    startMusic();
    // 卡片本身是纯标题，不依赖照片；进入圣诞树后在后台按顺序预载原图，点开时更快。
    window.setTimeout(preloadMemories, 1200);
    window.setTimeout(() => {
      treeHit.focus({ preventScroll: true });
      showToast("轻触圣诞树，让回忆沿星轨展开", 3300);
    }, 900);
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
    if (state.greeting) return;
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
    if (state.phase !== "magic" || state.greeting || state.giftOpen || state.modalOpen) return false;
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
      if (state.phase !== "magic" || state.greeting || state.giftOpen || state.modalOpen) return;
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

    soundBtn.addEventListener("click", () => {
      state.sound = !state.sound;
      soundBtn.setAttribute("aria-pressed", String(state.sound));
      soundBtn.querySelector("span").textContent = state.sound ? "声音" : "静音";
      if (state.sound) {
        ensureAudio();
        playChime("memory");
        startMusic();
      } else {
        stopMusic();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        stopMusic();
        if (audioContext && audioContext.state === "running") audioContext.suspend();
      } else if (state.sound && state.phase === "magic") {
        if (audioContext && audioContext.state === "suspended") audioContext.resume();
        startMusic();
      }
    });

    window.addEventListener("resize", () => {
      fitCanvas(starCanvas, starCtx);
      fitCanvas(treeCanvas, treeCtx);
      fitCanvas(preludeCanvas, preludeCtx);
      fitFireworksCanvas();
      syncComposerViewport();
    });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", syncComposerViewport);
      window.visualViewport.addEventListener("scroll", syncComposerViewport);
    }

    // 开场前奏：轻触任意位置跳过
    preludeLayer.addEventListener("pointerdown", event => {
      if (!state.preludeActive) return;
      event.preventDefault();
      skipPrelude();
    });

    window.addEventListener("keydown", event => {
      const tag = document.activeElement && document.activeElement.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA";
      if (state.preludeActive) {
        if (["Enter", " ", "Escape", "ArrowRight", "ArrowLeft"].includes(event.key)) {
          event.preventDefault();
          skipPrelude();
        }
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
        }
      }
    });

    $("#introDedication").addEventListener("click", () => {
      showToast("这是一棵为你亮起的圣诞树");
    });
  }

  // ————— 主循环 —————
  const fireworkSpriteCache = [];
  const fireworkSpritePalettes = [
    ["255,229,157", "255,190,86", "255,248,222"],
    ["126,244,191", "73,205,153", "224,255,238"],
    ["255,150,132", "255,210,142", "255,247,224"]
  ];

  function getFireworkSprite(paletteIndex) {
    if (fireworkSpriteCache[paletteIndex]) return fireworkSpriteCache[paletteIndex];
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 512;
    const context = sprite.getContext("2d");
    const palette = fireworkSpritePalettes[paletteIndex];
    context.translate(256, 256);
    context.globalCompositeOperation = "lighter";
    const core = context.createRadialGradient(0, 0, 0, 0, 0, 84);
    core.addColorStop(0, "rgba(255,252,235,.92)");
    core.addColorStop(.24, `rgba(${palette[0]},.46)`);
    core.addColorStop(1, `rgba(${palette[0]},0)`);
    context.fillStyle = core;
    context.beginPath();
    context.arc(0, 0, 84, 0, TAU);
    context.fill();
    const rings = [
      { count: 28, radius: 211, length: 42, width: 2.4, offset: .1 },
      { count: 20, radius: 154, length: 35, width: 1.9, offset: -.17 },
      { count: 14, radius: 96, length: 27, width: 1.5, offset: .21 }
    ];
    rings.forEach((ring, ringIndex) => {
      for (let i = 0; i < ring.count; i += 1) {
        const angle = i / ring.count * TAU + ring.offset;
        const color = palette[(i + ringIndex) % palette.length];
        const outer = ring.radius + Math.sin(i * 2.4) * 9;
        const inner = outer - ring.length;
        context.strokeStyle = `rgba(${color},${.62 - ringIndex * .09})`;
        context.lineWidth = ring.width;
        context.beginPath();
        context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
        context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
        context.stroke();
        context.fillStyle = `rgba(${palette[i % palette.length]},.96)`;
        context.beginPath();
        context.arc(
          Math.cos(angle) * outer,
          Math.sin(angle) * outer,
          1.6 + (i % 3) * .7,
          0,
          TAU
        );
        context.fill();
      }
    });
    for (let i = 0; i < 54; i += 1) {
      const angle = random() * TAU;
      const radius = 35 + Math.sqrt(random()) * 190;
      const size = .7 + random() * 2;
      context.fillStyle = `rgba(${palette[i % palette.length]},${.42 + random() * .5})`;
      context.beginPath();
      context.arc(Math.cos(angle) * radius, Math.sin(angle) * radius, size, 0, TAU);
      context.fill();
    }
    fireworkSpriteCache[paletteIndex] = sprite;
    return fireworkSpriteCache[paletteIndex];
  }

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

  const fireworksState = {
    shots: [],
    particles: [],
    startTime: 0,
    active: false,
    frameId: 0,
    endTime: 0,
    launchStart: .74,
    launchDuration: 1,
    fireworksStart: 1.74,
    centerX: 0,
    centerY: 0,
    apexX: 0,
    apexY: 0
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

  function drawFireworkShots(elapsed) {
    for (const shot of fireworksState.shots) {
      const progress = (elapsed - shot.delay) / shot.duration;
      if (progress <= 0 || progress >= 1) continue;
      const grow = 1 - Math.pow(1 - progress, 3);
      const fade = progress < .12
        ? progress / .12
        : 1 - smoothstep(.62, 1, progress);
      const size = shot.size * (.04 + grow * .96);
      const rotation = (shot.rotation + progress * 24) * Math.PI / 180;
      fireworksCtx.save();
      fireworksCtx.translate(shot.x * view.width, shot.y * view.height);
      fireworksCtx.rotate(rotation);
      fireworksCtx.globalAlpha = fade;
      fireworksCtx.drawImage(fireworkSpriteCache[shot.palette], -size * .5, -size * .5, size, size);
      fireworksCtx.rotate(23 * Math.PI / 180);
      fireworksCtx.globalAlpha = fade * .54;
      fireworksCtx.drawImage(
        fireworkSpriteCache[shot.palette],
        -size * .34,
        -size * .34,
        size * .68,
        size * .68
      );
      fireworksCtx.restore();
    }
  }

  function drawWishSequenceFrame(now) {
    if (!fireworksState.active) return;
    const elapsed = (now - fireworksState.startTime) / 1000;
    fireworksCtx.clearRect(0, 0, view.width, view.height);
    fireworksCtx.save();

    if (elapsed < fireworksState.fireworksStart) {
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
        fireworksCtx.globalAlpha = alpha * .42;
        fireworksCtx.drawImage(
          sprite,
          trailX - size * 1.7,
          trailY - size * 1.7,
          size * 3.4,
          size * 3.4
        );
        fireworksCtx.globalAlpha = alpha;
        fireworksCtx.drawImage(sprite, x - size * .5, y - size * .5, size, size);
      }

      const appear = smoothstep(.1, .65, elapsed);
      const orbSprite = getOrbSprite();
      if (elapsed < fireworksState.launchStart) {
        const size = 74 * appear;
        fireworksCtx.globalAlpha = appear;
        fireworksCtx.drawImage(
          orbSprite,
          fireworksState.centerX - size * .5,
          fireworksState.centerY - size * .5,
          size,
          size
        );
      } else {
        const launch = (elapsed - fireworksState.launchStart) / fireworksState.launchDuration;
        for (let trailIndex = 6; trailIndex >= 1; trailIndex -= 1) {
          const trailProgress = launch - trailIndex * .028;
          if (trailProgress < 0) continue;
          const point = orbPosition(trailProgress);
          const size = lerp(84, 40, clamp(trailProgress, 0, 1)) * (1 - trailIndex * .09);
          fireworksCtx.globalAlpha = .2 * (1 - trailIndex / 8);
          fireworksCtx.drawImage(orbSprite, point.x - size * .5, point.y - size * .5, size, size);
        }
        const point = orbPosition(launch);
        const size = lerp(86, 42, clamp(launch, 0, 1));
        fireworksCtx.globalAlpha = 1;
        fireworksCtx.drawImage(orbSprite, point.x - size * .5, point.y - size * .5, size, size);
      }
      if (elapsed >= fireworksState.launchStart) greetingMode.classList.add("is-light-launching");
    } else {
      greetingMode.classList.remove("is-light-launching");
      greetingMode.classList.add("is-fireworks");
      drawFireworkShots(elapsed - fireworksState.fireworksStart);
    }
    fireworksCtx.restore();

    if (elapsed >= fireworksState.endTime) {
      fireworksCtx.clearRect(0, 0, view.width, view.height);
      fireworksState.active = false;
      return;
    }
    fireworksState.frameId = requestAnimationFrame(drawWishSequenceFrame);
  }

  function launchFinalFireworks(textRect) {
    const width = view.width;
    const small = width < 700;
    const mainSize = small ? Math.max(width * 1.48, 560) : Math.min(width * 1.12, 1180);
    getFireworkSprite(0);
    getFireworkSprite(1);
    getFireworkSprite(2);
    getSparkSprite(0);
    getSparkSprite(1);
    getSparkSprite(2);
    getOrbSprite();
    const bursts = [
      { x: .5, y: .31, size: mainSize, palette: 0, delay: 0, duration: 2.1, rotation: -8 },
      { x: .15, y: .39, size: small ? width * 1.04 : width * .48, palette: 1, delay: .09, duration: 1.8, rotation: 12 },
      { x: .84, y: .36, size: small ? width * 1.08 : width * .5, palette: 2, delay: .18, duration: 1.85, rotation: -14 },
      { x: .64, y: .18, size: small ? width * .86 : width * .38, palette: 1, delay: .28, duration: 1.7, rotation: 9 },
      { x: .31, y: .17, size: small ? width * .78 : width * .36, palette: 0, delay: .38, duration: 1.7, rotation: -11 },
      { x: .08, y: .67, size: small ? width * .82 : width * .36, palette: 2, delay: .48, duration: 1.65, rotation: 17 },
      { x: .91, y: .68, size: small ? width * .88 : width * .4, palette: 0, delay: .58, duration: 1.7, rotation: -16 },
      { x: .5, y: .6, size: small ? width * .9 : width * .48, palette: 1, delay: .68, duration: 1.75, rotation: 6 },
      { x: .24, y: .84, size: small ? width * .72 : width * .34, palette: 0, delay: .79, duration: 1.6, rotation: -9 },
      { x: .77, y: .84, size: small ? width * .74 : width * .35, palette: 2, delay: .9, duration: 1.6, rotation: 13 }
    ];
    fireworksState.shots = reducedMotion ? bursts.slice(0, 4) : bursts;
    fireworksState.centerX = clamp(textRect.left + textRect.width * .5, width * .25, width * .75);
    fireworksState.centerY = clamp(textRect.top + textRect.height * .5, view.height * .35, view.height * .62);
    fireworksState.apexX = width * .5;
    fireworksState.apexY = view.height * .31;
    fireworksState.launchStart = reducedMotion ? .2 : .74;
    fireworksState.launchDuration = reducedMotion ? .24 : 1;
    fireworksState.fireworksStart = fireworksState.launchStart + fireworksState.launchDuration;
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
    fireworksState.endTime = fireworksState.fireworksStart
      + Math.max(...fireworksState.shots.map(shot => shot.delay + shot.duration)) + .05;
    fireworksState.active = true;
    fireworksCanvas.dataset.burstCount = String(fireworksState.shots.length);
    cancelAnimationFrame(fireworksState.frameId);
    fireworksState.frameId = requestAnimationFrame(drawWishSequenceFrame);
  }

  function clearFireworks() {
    cancelAnimationFrame(fireworksState.frameId);
    fireworksState.shots.length = 0;
    fireworksState.particles.length = 0;
    fireworksState.active = false;
    delete fireworksCanvas.dataset.burstCount;
    fireworksCtx.clearRect(0, 0, view.width, view.height);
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
    // 礼物层是不透明的整屏界面：打开时暂停舞台主循环，只保留轻量 CSS 动画，手机端更省电也更流畅。
    if (staticFinalScene || state.giftOpen) {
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
    fitCanvas(starCanvas, starCtx);
    fitCanvas(treeCanvas, treeCtx);
    fitFireworksCanvas();
    buildDistantSnow();
    buildWorldObjects();
    buildGiftTray();
    syncGiftTreeObjects();
    renderGiftTray();
    setupDraggableCards();
    setupStageDrag();
    bindEvents();
    updateMemoryCount();
    updateModeUI();
    renderWish(0, false);
    startPrelude();
  }

  init();
})();
