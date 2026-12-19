import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const edge = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const baseUrl = process.env.TEST_URL || "http://127.0.0.1:4173";
const outputDir = process.argv[2] || join(tmpdir(), "christmas-tree-smoke");
const testWidth = Number(process.env.TEST_WIDTH || 1440);
const testHeight = Number(process.env.TEST_HEIGHT || 1000);
const debugPort = 9300 + Math.floor(Math.random() * 400);
const profile = await mkdtemp(join(tmpdir(), "christmas-tree-edge-"));
await mkdir(outputDir, { recursive: true });

const browser = spawn(edge, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--disable-features=msEdgeFirstRunExperience",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profile}`,
  "about:blank"
], { stdio: "ignore", windowsHide: true });

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function getPageTarget() {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(response => response.json());
      const page = targets.find(target => target.type === "page");
      if (page) return page;
    } catch {
      // Browser is still starting.
    }
    await wait(100);
  }
  throw new Error("Edge DevTools endpoint did not start");
}

const target = await getPageTarget();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve, { once: true });
  socket.addEventListener("error", reject, { once: true });
});

let commandId = 0;
const pending = new Map();
const exceptions = [];
socket.addEventListener("message", event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  }
  if (message.method === "Runtime.exceptionThrown") {
    exceptions.push(message.params.exceptionDetails.text);
  }
});

function send(method, params = {}) {
  const id = ++commandId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function screenshot(name) {
  const result = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
  const path = join(outputDir, `${name}.png`);
  await writeFile(path, Buffer.from(result.data, "base64"));
  console.log(`screenshot: ${path}`);
}

async function waitFor(expression, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await wait(100);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width: testWidth,
    height: testHeight,
    deviceScaleFactor: 1,
    mobile: testWidth < 700
  });
  await send("Page.navigate", { url: baseUrl });
  await waitFor("document.readyState === 'complete' && !!document.querySelector('#openBtn')");

  // —— 开场前奏：圣诞老人和驯鹿划过夜空 → 镜头聚到一颗星并越来越亮 → 过渡到开场页 ——
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing' && getComputedStyle(document.querySelector('#prelude')).visibility === 'visible'", 4000);
  const preludeBoot = await evaluate(`({
    canvasW: document.querySelector('#preludeCanvas').width,
    canvasH: document.querySelector('#preludeCanvas').height,
    introHidden: getComputedStyle(document.querySelector('#intro')).visibility === 'hidden'
  })`);
  if (preludeBoot.canvasW < testWidth - 1 || preludeBoot.canvasH < testHeight - 1 || !preludeBoot.introHidden) {
    throw new Error(`Prelude boot failed: ${JSON.stringify(preludeBoot)}`);
  }
  await wait(1700);
  await screenshot("00-prelude-room");
  const preludeFlight = await evaluate(`(() => {
    const canvas = document.querySelector('#preludeCanvas');
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    let lit = 0, warm = 0;
    for (let y = 0; y < height; y += 4) {
      for (let x = 0; x < width; x += 4) {
        const i = (y * width + x) * 4;
        if (data[i + 3] > 8) {
          lit += 1;
          if (data[i] > data[i + 2] + 22 && data[i] > 140) warm += 1;
        }
      }
    }
    return { lit, warm, playing: document.querySelector('#app').dataset.prelude };
  })()`);
  if (preludeFlight.playing !== "playing" || preludeFlight.lit < 500 || preludeFlight.warm < 4) {
    throw new Error(`Prelude flight frame failed: ${JSON.stringify(preludeFlight)}`);
  }
  await wait(2800);
  await screenshot("00b-prelude-santa");
  await wait(4200);
  await screenshot("00c-prelude-star");
  await waitFor("document.querySelector('#app').dataset.prelude === 'done'", 9000);
  await wait(1050);
  await screenshot("01-intro");
  const preludeEnd = await evaluate(`({
    prelude: document.querySelector('#app').dataset.prelude,
    preludeHidden: getComputedStyle(document.querySelector('#prelude')).visibility === 'hidden',
    introVisible: getComputedStyle(document.querySelector('#intro')).visibility === 'visible' && Number(getComputedStyle(document.querySelector('#intro')).opacity) > .9
  })`);
  if (preludeEnd.prelude !== "done" || !preludeEnd.preludeHidden || !preludeEnd.introVisible) {
    throw new Error(`Prelude end state failed: ${JSON.stringify(preludeEnd)}`);
  }
  // —— 开场页标题下方多一排“圣诞节快乐”：与标题同字号、只占一行 ——
  const festiveState = await evaluate(`(() => {
    const festive = document.querySelector('.title-festive');
    if (!festive) return null;
    const h1 = document.querySelector('#introTitle');
    const rect = festive.getBoundingClientRect();
    const style = getComputedStyle(festive);
    return {
      text: festive.textContent,
      sameSize: style.fontSize === getComputedStyle(h1).fontSize,
      singleLine: rect.height < parseFloat(style.fontSize) * 1.6,
      width: rect.width,
      insideViewport: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight
    };
  })()`);
  if (!festiveState || festiveState.text !== "圣诞节快乐" || !festiveState.sameSize
    || !festiveState.singleLine || !festiveState.insideViewport) {
    throw new Error(`Festive title failed: ${JSON.stringify(festiveState)}`);
  }

  const introFlow = [];
  for (let step = 1; step <= 4; step++) {
    await evaluate("document.querySelector('#openBtn').click()");
    await wait(620);
    const pageState = await evaluate(`({
      step: Number(document.querySelector('.intro-page.is-active').dataset.introStep),
      phase: document.querySelector('#app').dataset.phase,
      button: document.querySelector('#openBtnText').textContent,
      english: document.querySelector('.intro-page.is-active .blessing-en')?.textContent || ''
    })`);
    introFlow.push(pageState);
    if (pageState.step !== step || pageState.phase !== "intro"
      || pageState.button !== (step === 4 ? "点亮圣诞树" : "下一封祝福")
      || !pageState.english) {
      throw new Error(`Intro blessing page failed: ${JSON.stringify(pageState)}`);
    }
    await screenshot(`01-blessing-${step}`);
  }

  await evaluate("document.querySelector('#openBtn').click()");
  await wait(1500);
  await waitFor("document.querySelector('#app').dataset.phase === 'magic'");

  // —— 解锁链：默认锁定（回忆 / 礼物 / 愿望 / 抓圣诞老人），用调试接口模拟“抓到圣诞老人通关”后解锁 ——
  const lockedState = await evaluate(`(() => {
    document.querySelector('#expandBtn').click();
    return {
      locked: document.querySelector('#app').dataset.locked,
      runnerLocked: document.querySelector('#app').dataset.runnerLocked,
      cards: document.querySelectorAll('.memory-card').length,
      gifts: document.querySelectorAll('.object-gift').length,
      lockMarks: document.querySelectorAll('.dock-lock').length,
      lockedCards: document.querySelectorAll('.memory-card').length,
    };
  })()`);
  await wait(300);
  const lockedExpanded = await evaluate("document.querySelector('#app').dataset.expanded");
  if (lockedState.locked !== "true" || lockedState.runnerLocked !== "true" || lockedExpanded !== "false" || lockedState.cards !== 8 || lockedState.gifts !== 5) {
    throw new Error(`Initial lock state failed: ${JSON.stringify({ lockedState, lockedExpanded })}`);
  }
  await evaluate("window.__magicChristmas.unlockAll()");
  await wait(400);
  const unlockedState = await evaluate("({ locked: document.querySelector('#app').dataset.locked, runnerLocked: document.querySelector('#app').dataset.runnerLocked })");
  if (unlockedState.locked !== "false" || unlockedState.runnerLocked !== "false") {
    throw new Error(`Unlock state failed: ${JSON.stringify(unlockedState)}`);
  }
  const tapState = await evaluate(`(() => {
    const tree = document.querySelector('#treeHit');
    const button = document.querySelector('#expandBtn');
    return {
      treeTag: tree.tagName,
      treeBackground: getComputedStyle(tree).backgroundColor,
      treeOutline: getComputedStyle(tree).outlineStyle,
      buttonOutline: getComputedStyle(button).outlineStyle,
      tapHighlight: getComputedStyle(tree).webkitTapHighlightColor
    };
  })()`);
  if (tapState.treeTag !== "DIV" || tapState.treeBackground !== "rgba(0, 0, 0, 0)"
    || tapState.treeOutline !== "none" || tapState.buttonOutline !== "none") {
    throw new Error(`Mobile focus outline leaked: ${JSON.stringify(tapState)}`);
  }
  await screenshot("02-tree");
  const treeFrameSample = await evaluate(`new Promise(resolve => {
    let frames = 0;
    const started = performance.now();
    function sample(now) {
      frames += 1;
      if (now - started >= 1500) resolve({ frames, duration: now - started });
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })`);

  const treeCenter = await evaluate(`(() => {
    const rect = document.querySelector('#treeHit').getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    window.__tapTrace = [];
    for (const type of ['pointerdown', 'pointerup', 'click']) {
      document.addEventListener(type, event => {
        window.__tapTrace.push({
          type,
          target: event.target.id || event.target.className || event.target.tagName,
          captured: event.target === document.querySelector('#treeHit')
        });
      }, { capture: true, once: true });
    }
    return {
      x,
      y,
      target: document.elementFromPoint(x, y)?.id || document.elementFromPoint(x, y)?.className
    };
  })()`);
  if (treeCenter.target !== "treeHit") {
    throw new Error(`Tree tap is covered by: ${JSON.stringify(treeCenter)}`);
  }
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: treeCenter.x,
    y: treeCenter.y,
    button: "left",
    buttons: 1,
    clickCount: 1
  });
  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: treeCenter.x,
    y: treeCenter.y,
    button: "left",
    buttons: 0,
    clickCount: 1
  });
  await wait(2200);
  console.log(`tree tap: ${JSON.stringify({ treeCenter, trace: await evaluate('window.__tapTrace') })}`);
  const expandedState = await evaluate(`({
    expanded: document.querySelector('#app').dataset.expanded,
    cards: document.querySelectorAll('.memory-card').length,
    value: document.querySelector('#expansionValue').textContent
  })`);
  if (expandedState.expanded !== "true" || expandedState.cards !== 8) {
    throw new Error(`Expansion failed: ${JSON.stringify(expandedState)}`);
  }
  await screenshot("03-galaxy");

  // —— 展开后的粒子应汇聚成一个球形（宽高接近、居中），而不是原来的扁椭圆星云 ——
  const sphereState = await evaluate(`(() => {
    const canvas = document.querySelector('#treeCanvas');
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const data = ctx.getImageData(0, 0, width, height).data;
    let lit = 0, minX = width, maxX = 0, minY = height, maxY = 0;
    for (let y = 0; y < height; y += 2) {
      for (let x = 0; x < width; x += 2) {
        if (data[(y * width + x) * 4 + 3] > 12) {
          lit += 1;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return {
      lit,
      spanX: maxX - minX,
      spanY: maxY - minY,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
      width,
      height,
      aspect: (maxY - minY) / Math.max(1, maxX - minX)
    };
  })()`);
  if (sphereState.lit < 300
    || sphereState.aspect < .82 || sphereState.aspect > 1.22
    || sphereState.spanX < sphereState.width * .35 || sphereState.spanX > sphereState.width * .97
    || Math.abs(sphereState.centerX - sphereState.width / 2) > sphereState.width * .06
    || Math.abs(sphereState.centerY - sphereState.height * .515) > sphereState.height * .08) {
    throw new Error(`Galaxy particle sphere failed: ${JSON.stringify(sphereState)}`);
  }

  // —— 展开状态下再次点击空白处，应收拢回圣诞树 ——
  const ringState = await evaluate(`({
    orbitRings: document.querySelectorAll('#orbitRings, .orbit-rings').length
  })`);
  if (ringState.orbitRings !== 0) {
    throw new Error(`Orbit rings should be removed: ${JSON.stringify(ringState)}`);
  }
  const foldPoint = { x: 24, y: Math.round(testHeight * .86) };
  const foldTarget = await evaluate(`document.elementFromPoint(${foldPoint.x}, ${foldPoint.y})?.id || document.elementFromPoint(${foldPoint.x}, ${foldPoint.y})?.className || ''`);
  if (foldTarget === "treeHit" || /memory-card|object-gift|dock|button/.test(foldTarget)) {
    throw new Error(`Fold tap point is covered by: ${foldTarget}`);
  }
  await send("Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: foldPoint.x,
    y: foldPoint.y,
    button: "left",
    buttons: 1,
    clickCount: 1
  });
  await send("Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: foldPoint.x,
    y: foldPoint.y,
    button: "left",
    buttons: 0,
    clickCount: 1
  });
  await waitFor("document.querySelector('#app').dataset.expanded === 'false'", 4000);
  await wait(1400);
  await screenshot("03b-folded-tree");
  const foldedState = await evaluate(`({
    expanded: document.querySelector('#app').dataset.expanded,
    value: document.querySelector('#expansionValue').textContent,
    hitVisible: getComputedStyle(document.querySelector('#treeHit')).visibility,
    cardsInteractive: [...document.querySelectorAll('.memory-card')].some(card => getComputedStyle(card).pointerEvents === 'auto'),
    dragging: document.querySelector('#app').dataset.dragging
  })`);
  if (foldedState.expanded !== "false" || Number.parseInt(foldedState.value, 10) > 12
    || foldedState.hitVisible !== "visible" || foldedState.cardsInteractive || foldedState.dragging !== "false") {
    throw new Error(`Tap-again fold failed: ${JSON.stringify(foldedState)}`);
  }
  // 收起后再次点击树身，重新展开继续后面的测试。
  await evaluate("document.querySelector('#treeHit').click()");
  await waitFor("document.querySelector('#app').dataset.expanded === 'true'", 4000);
  await wait(2300);

  // —— 回忆卡片：树上只有标题文字（不挂图片，点开即出现、标题不截断），上传入口已移除 ——
  const memoryExpectations = [
    { title: "A promise in silver", story: "挺好看的哈哈哈", src: "assets/memory-necklace.jpg?v=2", width: 883, height: 1200 },
    { title: "Sour & spicy fish", story: "小猫爱吃鱼", src: "assets/memory-fish.jpg?v=2", width: 900, height: 1200 },
    { title: "Hello, Yuexin Meow", story: "戴着黄帽子的月薪喵来报到，软乎乎地住进了我的日常。", src: "assets/memory-meow.jpg?v=2", width: 847, height: 1200 },
    { title: "Traces of Justice", story: "大银幕亮起《神探痕迹》，跟着一束光一路追到真相大白。", src: "assets/memory-movie.jpg?v=2", width: 849, height: 1200 },
    { title: "Too cute to eat", story: "烤得金黄的饼干上印着一张小狗笑脸，可爱得让人舍不得咬下去。", src: "assets/memory-cookie.jpg?v=2", width: 900, height: 1200 },
    { title: "Riding the waves", story: "八仙过海，各显神通；浪花溅上船头，好像我们也跟着去了一趟仙境。", src: "assets/memory-immortals.jpg?v=2", width: 1280, height: 800 },
    { title: "Three Kingdoms night", story: "挺适合收藏的", src: "assets/memory-sanguosha.jpg?v=2", width: 1003, height: 1200 },
    { title: "Night walk by the lake", story: "湖边的步道被彩灯和灯笼点亮，晚风很轻，适合慢慢走、慢慢说。", src: "assets/memory-night-walk.jpg?v=2", width: 1280, height: 579 }
  ];
  const galleryState = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('.memory-card')];
    return {
      count: cards.length,
      counter: document.querySelector('#memoryCount').textContent,
      uploadButton: !!document.querySelector('#uploadBtn, .upload-button'),
      fileInputs: document.querySelectorAll('input[type="file"]').length,
      cardImages: document.querySelectorAll('.memory-card img').length,
      titles: cards.map(card => card.querySelector('.memory-card-title')?.textContent || ''),
      numbers: cards.map(card => (card.querySelector('.memory-card-no')?.textContent || '').trim()),
      clipped: cards.filter(card => {
        const title = card.querySelector('.memory-card-title');
        const no = card.querySelector('.memory-card-no');
        return !title || !no || title.scrollWidth > title.clientWidth + 1 || no.scrollWidth > no.clientWidth + 1;
      }).length,
      visible: cards.every(card => Number(getComputedStyle(card).opacity) > .5)
    };
  })()`);
  if (galleryState.count !== 8 || galleryState.counter !== "8"
    || galleryState.uploadButton || galleryState.fileInputs !== 0 || galleryState.cardImages !== 0
    || galleryState.clipped !== 0 || !galleryState.visible
    || galleryState.titles.some((title, index) => title !== memoryExpectations[index].title)
    || galleryState.numbers.some((label, index) => !label.includes(`MEMORY 0${index + 1}`))) {
    throw new Error(`Memory card gallery failed: ${JSON.stringify(galleryState)}`);
  }

  const memoryChecks = [];
  for (let i = 0; i < memoryExpectations.length; i += 1) {
    await evaluate(`document.querySelector('.memory-card[data-memory="${i}"]').click()`);
    await waitFor("document.querySelector('#memoryModal').classList.contains('is-open')");
    await waitFor("document.querySelector('#modalImage').complete && document.querySelector('#modalImage').naturalWidth > 0", 120000);
    await wait(340);
    const modalState = await evaluate(`(() => {
      const img = document.querySelector('#modalImage');
      const panel = document.querySelector('.modal-panel').getBoundingClientRect();
      const rect = img.getBoundingClientRect();
      return {
        title: document.querySelector('#memoryTitle').textContent,
        story: document.querySelector('#memoryStory').textContent,
        number: document.querySelector('#modalNumber').textContent,
        src: img.getAttribute('src'),
        portrait: document.querySelector('#memoryModal').classList.contains('is-portrait'),
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
        objectFit: getComputedStyle(img).objectFit,
        photoBusy: document.querySelector('#memoryModal').classList.contains('is-photo-loading') || document.querySelector('#memoryModal').classList.contains('is-photo-switching') || document.querySelector('#memoryModal').classList.contains('is-photo-error'),
        statusVisibility: getComputedStyle(document.querySelector('#modalPhotoStatus')).visibility,
        imgOpacity: getComputedStyle(img).opacity,
        panelInside: panel.left >= 0 && panel.right <= innerWidth && panel.top >= 0 && panel.bottom <= innerHeight,
        imageInside: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight && rect.width > 120 && rect.height > 120,
        imageRatio: rect.width / rect.height
      };
    })()`);
    const expected = memoryExpectations[i];
    const expectedRatio = expected.width / expected.height;
    if (modalState.title !== expected.title || modalState.story !== expected.story
      || modalState.number !== `MEMORY 0${i + 1}`
      || modalState.portrait !== (expected.height > expected.width)
      || modalState.src !== expected.src
      || modalState.naturalWidth !== expected.width || modalState.naturalHeight !== expected.height
      || modalState.objectFit !== "contain"
      || modalState.photoBusy || modalState.statusVisibility !== "hidden" || modalState.imgOpacity !== "1"
      || !modalState.panelInside || !modalState.imageInside
      || Math.abs(modalState.imageRatio - expectedRatio) > .03) {
      throw new Error(`Memory ${i + 1} modal failed: ${JSON.stringify({ modalState, expected })}`);
    }
    memoryChecks.push({
      title: modalState.title,
      natural: `${modalState.naturalWidth}x${modalState.naturalHeight}`,
      ratio: Number(modalState.imageRatio.toFixed(3)),
      portrait: modalState.portrait
    });
    if (i === 0) await screenshot("04-memory");
    if (i === 1) await screenshot("04e-memory-fish");
    if (i === 3) await screenshot("04b-memory-poster");
    if (i === 5) await screenshot("04c-memory-landscape");
    if (i === 6) await screenshot("04f-memory-sanguosha");
    if (i === 7) await screenshot("04d-memory-wide");
    if (i < memoryExpectations.length - 1) {
      await evaluate("document.querySelector('#memoryNext').click()");
      await wait(160);
    }
  }
  await evaluate("document.querySelector('#modalClose').click()");
  await wait(250);
  const uploadRemovedState = await evaluate(`({
    modalOpen: document.querySelector('#memoryModal').classList.contains('is-open'),
    uploadButton: !!document.querySelector('#uploadBtn, .upload-button'),
    fileInputs: document.querySelectorAll('input[type="file"]').length
  })`);
  if (uploadRemovedState.modalOpen || uploadRemovedState.uploadButton || uploadRemovedState.fileInputs !== 0) {
    throw new Error(`Memory modal close / upload removal failed: ${JSON.stringify(uploadRemovedState)}`);
  }

  await evaluate("document.querySelector('#wishBtn').click()");
  await wait(900);
  await waitFor("document.querySelector('#app').dataset.greeting === 'true'");
  await screenshot("05-wish");

  await waitFor("document.querySelector('#greetingMode').classList.contains('is-wish-page')");
  await wait(420);
  await screenshot("06-wish-page");
  const wishPageState = await evaluate(`({
    copyOpacity: getComputedStyle(document.querySelector('.greeting-copy')).opacity,
    progress: document.querySelector('#wishProgress').textContent,
    envelopes: [...document.querySelectorAll('.wish-card')].filter(c => getComputedStyle(c).display !== 'none').length
  })`);
  if (wishPageState.copyOpacity !== "0"
    || wishPageState.progress !== `已封存 0 / ${wishPageState.envelopes}`) {
    throw new Error(`Wish page initial state failed: ${JSON.stringify(wishPageState)}`);
  }

  const visibleCardCount = wishPageState.envelopes;
  const wishesText = [
    "愿每一个认真许下的愿望都被温柔听见",
    "愿所念之人平安喜乐",
    "愿冬日的星光都落在你肩上",
    "愿来年的日子闪闪发光",
    "愿所有美好如约而至",
    "愿每一天都有小惊喜",
    "愿平安夜的美梦都成真"
  ];
  let composerState = null;
  for (let i = 0; i < 1; i += 1) {
    await evaluate(`(() => {
      const cards = [...document.querySelectorAll('.wish-card')].filter(c => getComputedStyle(c).display !== 'none');
      cards[${i}].click();
    })()`);
    await wait(260);
    await waitFor("document.querySelector('#wishComposer').classList.contains('is-open')");
    if (i === 0) {
      composerState = await evaluate(`(() => {
        const form = document.querySelector('#wishForm');
        const input = document.querySelector('#wishInput');
        const rect = form.getBoundingClientRect();
        return {
          display: getComputedStyle(document.querySelector('#wishComposer')).display,
          fontSize: parseFloat(getComputedStyle(input).fontSize),
          left: rect.left,
          right: rect.right,
          centerDelta: Math.abs((rect.left + rect.right) / 2 - innerWidth / 2)
        };
      })()`);
      if (composerState.display !== "flex" || composerState.fontSize < 16
        || composerState.left < 0 || composerState.right > testWidth || composerState.centerDelta > 2) {
        throw new Error(`Composer layout failed: ${JSON.stringify(composerState)}`);
      }
      await screenshot("07-compose-wish");
    }
    await evaluate(`(() => {
      const input = document.querySelector('#wishInput');
      input.value = '${wishesText[i]}';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('#wishForm').requestSubmit();
    })()`);
    await wait(340);
    if (i === 0) {
      const midState = await evaluate(`({
        finalWish: document.querySelector('#greetingMode').classList.contains('is-final-wish'),
        progress: document.querySelector('#wishProgress').textContent,
        finishDisabled: document.querySelector('#finishWishBtn').disabled
      })`);
      if (midState.finalWish || midState.finishDisabled
        || midState.progress !== `已封存 1 / ${visibleCardCount}`) {
        throw new Error(`One written wish should unlock finish without ending: ${JSON.stringify(midState)}`);
      }
    }
  }
  await screenshot("08-one-wish-written");
  // 记录祝福层 class 变化轨迹：光球升空阶段只有 1 秒，截图耗时可能会错过，用它来断言阶段确实出现过
  await evaluate(`(() => {
    window.__greetingTrace = [];
    const el = document.querySelector('#greetingMode');
    const mo = new MutationObserver(() => {
      const c = el.className;
      const last = window.__greetingTrace[window.__greetingTrace.length - 1];
      if (!last || last.c !== c) window.__greetingTrace.push({ c, t: Math.round(performance.now()) });
    });
    mo.observe(el, { attributes: true, attributeFilter: ['class'] });
    window.__greetingTraceObserver = mo;
  })()`);
  await evaluate("document.querySelector('#finishWishBtn').click()");
  await waitFor("document.querySelector('#greetingMode').classList.contains('is-final-wish')", 6000);
  await wait(450);
  await screenshot("08-final-wish");

  const finalState = await evaluate(`({
    greeting: document.querySelector('#app').dataset.greeting,
    wish: document.querySelector('#wishIndex').textContent,
    blessing: document.querySelector('#wishText').textContent,
    finalWish: document.querySelector('#greetingMode').classList.contains('is-final-wish'),
    composerDisplay: getComputedStyle(document.querySelector('#wishComposer')).display,
    finishDisabled: document.querySelector('#finishWishBtn').disabled,
    subtextTop: document.querySelector('#wishSubtext').getBoundingClientRect().top,
    blessingTop: document.querySelector('#wishText').getBoundingClientRect().top,
    kickerTop: document.querySelector('.greeting-kicker').getBoundingClientRect().top,
    subtextSize: parseFloat(getComputedStyle(document.querySelector('#wishSubtext')).fontSize),
    blessingSize: parseFloat(getComputedStyle(document.querySelector('#wishText')).fontSize),
    subtextShadow: getComputedStyle(document.querySelector('#wishSubtext')).textShadow,
    blessingShadow: getComputedStyle(document.querySelector('#wishText')).textShadow,
    haloBackdrop: getComputedStyle(document.querySelector('.greeting-halo')).backdropFilter,
    copyFilter: getComputedStyle(document.querySelector('.greeting-copy')).filter,
    overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight
  })`);
  if (finalState.greeting !== "true" || !finalState.finalWish
    || finalState.blessing !== "033的愿望一定会实现"
    || finalState.composerDisplay !== "none" || !finalState.finishDisabled
    || !(finalState.subtextTop < finalState.blessingTop && finalState.blessingTop < finalState.kickerTop)
    || !(finalState.subtextSize > finalState.blessingSize * 1.5)
    || finalState.subtextShadow !== "none" || finalState.blessingShadow !== "none"
    || finalState.haloBackdrop !== "none" || finalState.copyFilter !== "none"
    || finalState.overflow) {
    throw new Error(`Final state failed: ${JSON.stringify(finalState)}`);
  }

  await waitFor("document.querySelector('#greetingMode').classList.contains('is-forming-light')", 6000);
  const transitionFrameSample = await evaluate(`new Promise(resolve => {
    let frames = 0;
    const started = performance.now();
    function sample(now) {
      frames += 1;
      if (now - started >= 450) resolve({ frames, duration: now - started });
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })`);
  await screenshot("09-text-to-light");
  await waitFor("window.__greetingTrace.some(e => e.c.includes('is-light-launching'))", 5000);
  if (await evaluate("document.querySelector('#greetingMode').classList.contains('is-light-launching')")) {
    await wait(120);
    await screenshot("09-light-launch");
  }
  await waitFor("document.querySelector('#greetingMode').classList.contains('is-fireworks')", 5000);
  await wait(180);
  const fireworkFrameSample = await evaluate(`new Promise(resolve => {
    let frames = 0;
    const started = performance.now();
    function sample(now) {
      frames += 1;
      if (now - started >= 900) resolve({ frames, duration: now - started });
      else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  })`);
  const fireworkState = await evaluate(`(() => {
    const canvas = document.querySelector('#fireworksCanvas');
    const context = canvas.getContext('2d');
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let litSamples = 0;
    let minX = canvas.width;
    let maxX = 0;
    let minY = canvas.height;
    let maxY = 0;
    const stride = 12;
    for (let i = 3; i < pixels.length; i += stride * 4) {
      if (pixels[i] > 12) {
        litSamples += 1;
        const pixel = Math.floor((i - 3) / 4);
        const x = pixel % canvas.width;
        const y = Math.floor(pixel / canvas.width);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    return {
      burstCount: Number(canvas.dataset.burstCount || 0),
      litSamples,
      active: document.querySelector('#greetingMode').classList.contains('is-fireworks'),
      spanX: (maxX - minX) / canvas.width,
      spanY: (maxY - minY) / canvas.height
    };
  })()`);
  if (!fireworkState.active || fireworkState.burstCount < 10
    || fireworkState.litSamples < 80
    || fireworkState.spanX < .85 || fireworkState.spanY < .6) {
    throw new Error(`Fireworks did not render: ${JSON.stringify(fireworkState)}`);
  }
  await screenshot("10-fireworks");
  await evaluate("document.querySelector('#exitGreeting').click()");
  await wait(650);
  const cleanupState = await evaluate(`({
    greeting: document.querySelector('#app').dataset.greeting,
    fireworksActive: document.querySelector('#greetingMode').classList.contains('is-fireworks'),
    burstMetadata: document.querySelector('#fireworksCanvas').dataset.burstCount || ''
  })`);
  if (cleanupState.greeting !== "false" || cleanupState.fireworksActive
    || cleanupState.burstMetadata !== "") {
    throw new Error(`Firework cleanup failed: ${JSON.stringify(cleanupState)}`);
  }

  // —— 拆礼物互动 ——
  await evaluate("document.querySelector('#giftBtn').click()");
  await waitFor("document.querySelector('#app').dataset.gifts === 'true'");
  await wait(700);
  await screenshot("11-gift-tray");
  const giftTrayState = await evaluate(`(() => {
    const tiles = [...document.querySelectorAll('.gift-tile')];
    const rects = tiles.map(t => t.getBoundingClientRect());
    return {
      tiles: tiles.length,
      progress: document.querySelector('#giftProgress').textContent,
      opened: tiles.filter(t => t.classList.contains('is-opened')).length,
      inside: rects.every(r => r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight),
      modalHidden: !document.querySelector('#giftModal').classList.contains('is-open'),
      badge: document.querySelector('#giftBadge').textContent,
      dockHidden: getComputedStyle(document.querySelector('.mode-dock')).opacity === '0',
      overflow: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight
    };
  })()`);
  if (giftTrayState.tiles !== 5 || giftTrayState.progress !== "已拆开 0 / 5"
    || giftTrayState.opened !== 0 || !giftTrayState.inside || !giftTrayState.modalHidden
    || giftTrayState.badge !== "5" || !giftTrayState.dockHidden || giftTrayState.overflow) {
    throw new Error(`Gift tray failed: ${JSON.stringify(giftTrayState)}`);
  }

  await evaluate("document.querySelector('.gift-tile').click()");
  await waitFor("document.querySelector('#giftModal').classList.contains('is-open')");
  await wait(520);
  await screenshot("12-gift-wrapped");
  const wrappedState = await evaluate(`({
    stage: document.querySelector('#giftPanel').dataset.stage,
    title: document.querySelector('#giftTitle').textContent,
    primary: document.querySelector('#giftPrimaryBtn').textContent,
    cardDisplay: getComputedStyle(document.querySelector('#giftCard')).display
  })`);
  if (wrappedState.stage !== "wrapped" || wrappedState.title !== "拥抱兑换券"
    || wrappedState.primary !== "拆开礼物 ✦" || wrappedState.cardDisplay !== "none") {
    throw new Error(`Gift wrapped stage failed: ${JSON.stringify(wrappedState)}`);
  }
  await evaluate("document.querySelector('#giftPrimaryBtn').click()");
  await wait(430);
  await screenshot("12b-gift-unwrapping");
  await waitFor("document.querySelector('#giftPanel').dataset.stage === 'opened'", 4000);
  await wait(780);
  await screenshot("13-gift-opened");
  const openedState = await evaluate(`(() => {
    const card = document.querySelector('#giftCard').getBoundingClientRect();
    return {
      stage: document.querySelector('#giftPanel').dataset.stage,
      title: document.querySelector('#giftTitle').textContent,
      messageLength: document.querySelector('#giftMessage').textContent.length,
      note: document.querySelector('#giftCardNo').textContent,
      primary: document.querySelector('#giftPrimaryBtn').textContent,
      cardOpacity: getComputedStyle(document.querySelector('#giftCard')).opacity,
      cardInside: card.left >= 0 && card.right <= innerWidth && card.top >= 0 && card.bottom <= innerHeight,
      treeOpened: document.querySelector('.object-gift[data-gift="0"]').classList.contains('is-opened'),
      trayOpened: document.querySelector('.gift-tile').classList.contains('is-opened'),
      progress: document.querySelector('#giftProgress').textContent,
      badge: document.querySelector('#giftBadge').textContent,
      received: document.querySelector('#giftPanel').classList.contains('is-received')
    };
  })()`);
  if (openedState.stage !== "opened" || openedState.title !== "拥抱兑换券"
    || openedState.messageLength < 8 || !openedState.cardInside || Number(openedState.cardOpacity) < .95
    || !openedState.treeOpened || !openedState.trayOpened
    || openedState.progress !== "已拆开 1 / 5" || openedState.badge !== "4" || openedState.received) {
    throw new Error(`Gift opened stage failed: ${JSON.stringify(openedState)}`);
  }
  await evaluate("document.querySelector('#giftPrimaryBtn').click()");
  await wait(560);
  await screenshot("14-gift-received");
  const receivedState = await evaluate(`({
    received: document.querySelector('#giftPanel').classList.contains('is-received'),
    stampOpacity: parseFloat(getComputedStyle(document.querySelector('.gift-card-stamp')).opacity),
    primary: document.querySelector('#giftPrimaryBtn').textContent,
    toast: document.querySelector('#toast').textContent
  })`);
  if (!receivedState.received || receivedState.stampOpacity < .7
    || receivedState.primary !== "下一份礼物 →" || !receivedState.toast.includes("拥抱兑换券")) {
    throw new Error(`Gift receive failed: ${JSON.stringify(receivedState)}`);
  }

  const remainingGiftNames = ["好梦入场券", "幸运星一颗", "东方树叶续杯券", "雪夜许愿灯"];
  for (const expectedName of remainingGiftNames) {
    await evaluate("document.querySelector('#giftPrimaryBtn').click()");
    await waitFor(`document.querySelector('#giftPanel').dataset.stage === 'wrapped' && document.querySelector('#giftTitle').textContent === '${expectedName}'`);
    await wait(260);
    await evaluate("document.querySelector('#giftBig').click()");
    await waitFor("document.querySelector('#giftPanel').dataset.stage === 'opened'", 4000);
    await wait(200);
    await evaluate("document.querySelector('#giftPrimaryBtn').click()");
    await wait(140);
  }
  await wait(520);
  await screenshot("15-gift-all-opened");
  const allGiftsState = await evaluate(`({
    primary: document.querySelector('#giftPrimaryBtn').textContent,
    action: document.querySelector('#giftPrimaryBtn').dataset.action,
    lastTitle: document.querySelector('#giftTitle').textContent,
    toast: document.querySelector('#toast').textContent
  })`);
  if (allGiftsState.action !== "back" || allGiftsState.primary !== "回到礼物堆"
    || allGiftsState.lastTitle !== "雪夜许愿灯" || !allGiftsState.toast.includes("五份礼物全部收下")) {
    throw new Error(`All gifts state failed: ${JSON.stringify(allGiftsState)}`);
  }
  await evaluate("document.querySelector('#giftPrimaryBtn').click()");
  await wait(460);
  const trayCompleteState = await evaluate(`({
    modalOpen: document.querySelector('#giftModal').classList.contains('is-open'),
    complete: document.querySelector('#giftMode').classList.contains('is-complete'),
    progress: document.querySelector('#giftProgress').textContent,
    openedTiles: document.querySelectorAll('.gift-tile.is-opened').length,
    bannerOpacity: parseFloat(getComputedStyle(document.querySelector('#giftComplete')).opacity),
    badgeDone: document.querySelector('#giftBadge').classList.contains('is-done'),
    treeOpened: document.querySelectorAll('.object-gift.is-opened').length
  })`);
  if (trayCompleteState.modalOpen || !trayCompleteState.complete || trayCompleteState.progress !== "已拆开 5 / 5"
    || trayCompleteState.openedTiles !== 5 || trayCompleteState.bannerOpacity < .9
    || !trayCompleteState.badgeDone || trayCompleteState.treeOpened !== 5) {
    throw new Error(`Gift complete state failed: ${JSON.stringify(trayCompleteState)}`);
  }
  await screenshot("15b-gift-tray-complete");

  // 重温已拆开的礼物：直接展示礼券与收下印章
  await evaluate("document.querySelector('.gift-tile[data-gift-tile=\"2\"]').click()");
  await waitFor("document.querySelector('#giftModal').classList.contains('is-open')");
  await wait(720);
  const reopenState = await evaluate(`({
    stage: document.querySelector('#giftPanel').dataset.stage,
    title: document.querySelector('#giftTitle').textContent,
    received: document.querySelector('#giftPanel').classList.contains('is-received'),
    primary: document.querySelector('#giftPrimaryBtn').textContent
  })`);
  if (reopenState.stage !== "opened" || reopenState.title !== "幸运星一颗"
    || !reopenState.received || reopenState.primary !== "回到礼物堆") {
    throw new Error(`Gift reopen failed: ${JSON.stringify(reopenState)}`);
  }
  await screenshot("16-gift-reopen");
  await evaluate("document.querySelector('#giftBackBtn').click()");
  await wait(400);
  await evaluate("document.querySelector('#exitGifts').click()");
  await wait(520);
  const giftExitState = await evaluate(`({
    gifts: document.querySelector('#app').dataset.gifts,
    modalOpen: document.querySelector('#giftModal').classList.contains('is-open'),
    giftHidden: document.querySelector('#giftMode').getAttribute('aria-hidden')
  })`);
  if (giftExitState.gifts !== "false" || giftExitState.modalOpen || giftExitState.giftHidden !== "true") {
    throw new Error(`Gift exit failed: ${JSON.stringify(giftExitState)}`);
  }

  // 树上的礼物盒也能直接点开
  await waitFor("getComputedStyle(document.querySelector('.object-gift[data-gift=\"1\"]')).pointerEvents === 'auto'", 4000);
  await evaluate("document.querySelector('.object-gift[data-gift=\"1\"]').click()");
  await waitFor("document.querySelector('#giftModal').classList.contains('is-open')");
  await wait(320);
  const treeGiftState = await evaluate(`({
    gifts: document.querySelector('#app').dataset.gifts,
    title: document.querySelector('#giftTitle').textContent,
    stage: document.querySelector('#giftPanel').dataset.stage
  })`);
  if (treeGiftState.gifts !== "true" || treeGiftState.title !== "好梦入场券" || treeGiftState.stage !== "opened") {
    throw new Error(`Tree gift tap failed: ${JSON.stringify(treeGiftState)}`);
  }
  await screenshot("17-gift-from-tree");
  await evaluate("document.querySelector('#giftClose').click()");
  await wait(380);
  await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))");
  await wait(420);
  const finalGiftCleanup = await evaluate(`({
    gifts: document.querySelector('#app').dataset.gifts,
    modalOpen: document.querySelector('#giftModal').classList.contains('is-open'),
    giftHidden: document.querySelector('#giftMode').getAttribute('aria-hidden')
  })`);
  if (finalGiftCleanup.gifts !== "false" || finalGiftCleanup.modalOpen || finalGiftCleanup.giftHidden !== "true") {
    throw new Error(`Gift keyboard cleanup failed: ${JSON.stringify(finalGiftCleanup)}`);
  }

  // —— 开场跳过：前奏期间右上角有「跳过开场」按钮；点别处 / 按键不会提前结束，点按钮直达圣诞树主页面 ——
  const restartUrl = `${baseUrl}${baseUrl.includes("?") ? "&" : "?"}prelude-skip=${Date.now()}`;
  await send("Page.navigate", { url: restartUrl });
  await waitFor("document.readyState !== 'loading' && !!document.querySelector('#openBtn') && document.querySelectorAll('.memory-card').length === 8 && document.querySelector('#app').dataset.prelude === 'playing'", 90000);
  await wait(300);
  const skipButton = await evaluate(`(() => {
    const b = document.querySelector('#skipIntroBtn');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { text: b.textContent.trim(), vis: getComputedStyle(b).visibility, op: Number(getComputedStyle(b).opacity), inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, w: r.width, h: r.height };
  })()`);
  if (!skipButton || !skipButton.text.includes("跳过开场") || skipButton.vis !== "visible" || skipButton.op < .9 || !skipButton.inView || skipButton.h < 28) {
    throw new Error(`Skip button missing: ${JSON.stringify(skipButton)}`);
  }
  const tapPoint = { x: Math.round(testWidth / 2), y: Math.round(testHeight * .6) };
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: tapPoint.x, y: tapPoint.y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: tapPoint.x, y: tapPoint.y, button: "left", buttons: 0, clickCount: 1 });
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await wait(800);
  const stillWatching = await evaluate(`({
    prelude: document.querySelector('#app').dataset.prelude,
    preludeVisible: getComputedStyle(document.querySelector('#prelude')).visibility === 'visible',
    introHidden: getComputedStyle(document.querySelector('#intro')).visibility === 'hidden',
    phase: document.querySelector('#app').dataset.phase
  })`);
  if (stillWatching.prelude !== "playing" || !stillWatching.preludeVisible
    || !stillWatching.introHidden || stillWatching.phase !== "intro") {
    throw new Error(`Prelude should keep playing without skip: ${JSON.stringify(stillWatching)}`);
  }
  await screenshot("00d-prelude-skip-button");
  await evaluate("document.querySelector('#skipIntroBtn').click()");
  await waitFor("document.querySelector('#app').dataset.phase === 'magic'", 4000);
  // 前奏层淡出需要约 0.85s（visibility 在过渡结束后才切到 hidden）
  await waitFor("getComputedStyle(document.querySelector('#prelude')).visibility === 'hidden' && getComputedStyle(document.querySelector('#skipIntroBtn')).visibility === 'hidden'", 4000);
  await wait(300);
  const afterSkip = await evaluate(`({
    phase: document.querySelector('#app').dataset.phase,
    prelude: document.querySelector('#app').dataset.prelude,
    preludeHidden: getComputedStyle(document.querySelector('#prelude')).visibility === 'hidden',
    introHidden: getComputedStyle(document.querySelector('#intro')).visibility === 'hidden',
    skipHidden: getComputedStyle(document.querySelector('#skipIntroBtn')).visibility === 'hidden',
    locked: document.querySelector('#app').dataset.locked,
    runnerLocked: document.querySelector('#app').dataset.runnerLocked,
    progress: window.__magicChristmas.getProgress()
  })`);
  if (afterSkip.phase !== "magic" || afterSkip.prelude !== "done" || !afterSkip.preludeHidden || !afterSkip.introHidden || !afterSkip.skipHidden) {
    throw new Error(`Skip to main page failed: ${JSON.stringify(afterSkip)}`);
  }
  if (afterSkip.locked !== "false" || afterSkip.runnerLocked !== "false" || !afterSkip.progress.caughtSanta || !afterSkip.progress.sleuthDone) {
    throw new Error(`Unlock state did not persist across reload: ${JSON.stringify(afterSkip)}`);
  }
  await screenshot("00e-after-skip-main");
  const preludeState = { preludeBoot, preludeFlight, preludeEnd, festiveState, skipButton, stillWatching, afterSkip, lockedState, unlockedState };
  const giftFlowState = {
    giftTrayState,
    wrappedState,
    openedState,
    receivedState,
    allGiftsState,
    trayCompleteState,
    reopenState,
    giftExitState,
    treeGiftState,
    finalGiftCleanup
  };

  console.log(`state: ${JSON.stringify({ introFlow, treeFrameSample, preludeState, tapState, expandedState, galleryState, memoryChecks, uploadRemovedState, wishPageState, composerState, finalState, transitionFrameSample, fireworkFrameSample, fireworkState, cleanupState, giftFlowState })}`);
  if (exceptions.length) throw new Error(`Page exceptions: ${exceptions.join("; ")}`);
  console.log("SMOKE_OK");
} finally {
  try {
    await send("Browser.close");
  } catch {
    browser.kill();
  }
  socket.close();
}
