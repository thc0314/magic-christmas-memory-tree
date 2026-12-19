// 圣诞寻踪（七站追踪 + 失败结局 + 解锁链 + 暂停/自动保存）→ 抓圣诞老人 → 解锁回忆 全流程自动化测试
// 运行：node tests/sleuth.mjs [输出目录]
// 可选环境变量：TEST_URL、W、H、DSF（例如 W=1440 H=900 DSF=1 测桌面端；W=844 H=390 DSF=2 测横屏）
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const edge = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const baseUrl = process.env.TEST_URL || "http://127.0.0.1:4173/";
const outputDir = process.argv[2] || join(tmpdir(), "christmas-sleuth-test");
const testWidth = Number(process.env.W || 390);
const testHeight = Number(process.env.H || 844);
const testDsf = Number(process.env.DSF || 2);
const isMobile = testWidth < 700;
const debugPort = 9500 + Math.floor(Math.random() * 240);
const profile = await mkdtemp(join(tmpdir(), "christmas-sleuth-edge-"));
await mkdir(outputDir, { recursive: true });

const browser = spawn(edge, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
  "--disable-features=msEdgeFirstRunExperience", "--autoplay-policy=no-user-gesture-required",
  `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore", windowsHide: true });
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getPageTarget() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(r => r.json());
      const page = targets.find(t => t.type === "page");
      if (page) return page;
    } catch { /* starting */ }
    await wait(100);
  }
  throw new Error("Edge DevTools endpoint did not start");
}
const target = await getPageTarget();
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { socket.addEventListener("open", res, { once: true }); socket.addEventListener("error", rej, { once: true }); });
let commandId = 0; const pending = new Map(); const exceptions = [];
socket.addEventListener("message", event => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id); pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
  }
  if (message.method === "Runtime.exceptionThrown") exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
});
function send(method, params = {}) { const id = ++commandId; socket.send(JSON.stringify({ id, method, params })); return new Promise((resolve, reject) => pending.set(id, { resolve, reject })); }
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(`Evaluate failed: ${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`);
  return result.result.value;
}
async function screenshot(name) {
  const result = await send("Page.captureScreenshot", { format: "png", fromSurface: true });
  const path = join(outputDir, `${name}.png`);
  await writeFile(path, Buffer.from(result.data, "base64"));
  console.log(`screenshot: ${path}`);
}
async function waitFor(expression, timeout = 10000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    if (await evaluate(expression)) return;
    await wait(90);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}
function assert(condition, message, detail) {
  if (!condition) throw new Error(`${message}${detail === undefined ? "" : ` :: ${JSON.stringify(detail)}`}`);
}
const sSnap = () => evaluate("window.__santaSleuth.snapshot()");
const rSnap = () => evaluate("window.__catchSanta.debug.snapshot()");
const dbg = (name, ...args) => evaluate(`window.__catchSanta.debug.${name}(${args.map(a => JSON.stringify(a)).join(",")})`);
const progress = () => evaluate("window.__magicChristmas.getProgress()");
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`Element not found: ${selector}`);
}
async function pressKey(key, code, vk) {
  await send("Input.dispatchKeyEvent", { type: "keyDown", key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key, code: code || key, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await wait(160);
}
async function enterMainPage() {
  await waitFor("document.querySelector('#app').dataset.phase === 'magic'", 6000);
  // 前奏层与跳过按钮淡出约 0.85s（visibility 在过渡结束后才切到 hidden），等它们真正隐藏再继续
  await waitFor("getComputedStyle(document.querySelector('#prelude')).visibility === 'hidden' && getComputedStyle(document.querySelector('#skipIntroBtn')).visibility === 'hidden'", 4000);
  await wait(900);
}

// —— 寻踪操作封装 ——
async function cluesAll() {
  let s = await sSnap();
  assert(s.mode === "clues", "应处于找线索阶段", s);
  for (let i = 0; i < s.clues; i++) {
    await click(`.sleuth-spot[data-clue="${i}"]`);
    await wait(150);
  }
  await waitFor("['step','story','ending'].includes(window.__santaSleuth.snapshot().mode)", 5000);
  await wait(320);
  return sSnap();
}
async function storyNext() {
  const ok = await evaluate("(() => { const b = document.querySelector('#sleuthStoryBtn'); if (!b || b.disabled || !document.querySelector('#sleuthStory').classList.contains('is-visible')) return false; b.click(); return true; })()");
  assert(ok, "字幕卡按钮不可点击");
  await wait(320);
}
async function expectFail(title) {
  await waitFor("window.__santaSleuth.snapshot().mode === 'fail'", 2500);
  const s = await sSnap();
  assert(s.storyVisible && s.storyTone === "fail" && s.storyTitle.includes(title), `应进入失败结局【${title}】`, s);
  return s;
}
async function retryFromFail() {
  await storyNext();
  await waitFor("window.__santaSleuth.snapshot().mode === 'transition'", 1500);
  await waitFor("window.__santaSleuth.snapshot().mode === 'clues'", 4500);
  await wait(320);
  const s = await sSnap();
  assert(s.found.every(f => !f) && s.notebookCount === 0 && s.hotspotCount === s.clues, "失败重试后本关线索应归零重来", s);
  return s;
}
async function nextStage(expectedKey) {
  await waitFor("window.__santaSleuth.snapshot().mode === 'clues'", 5000);
  await wait(260);
  const s = await sSnap();
  assert(s.key === expectedKey, `应进入下一站 ${expectedKey}`, s);
  return s;
}
async function option(i) { await evaluate(`window.__santaSleuth.option(${i})`); await wait(220); return sSnap(); }
async function pick(id) { await evaluate(`window.__santaSleuth.pick(${JSON.stringify(id)})`); await wait(260); return sSnap(); }
async function key(k) { await evaluate(`window.__santaSleuth.key(${JSON.stringify(String(k))})`); await wait(150); return sSnap(); }
async function action() { await evaluate("window.__santaSleuth.action()"); await wait(260); return sSnap(); }
async function hitClick(selector) {
  const pt = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, hitOk: !!hit && (hit === el || el.contains(hit)), hit: hit ? (hit.id || hit.className || hit.tagName) : null }; })()`);
  if (!pt) throw new Error("hitClick: element not found " + selector);
  if (!pt.hitOk) throw new Error(`hitClick: ${selector} 被遮挡或不可点 :: ${JSON.stringify(pt)}`);
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: pt.x, y: pt.y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: pt.x, y: pt.y, button: "left", buttons: 0, clickCount: 1 });
  await wait(220);
  return pt;
}
async function waitStepReady(stepIndex, type) {
  await waitFor(`window.__santaSleuth.snapshot().mode === 'step' && window.__santaSleuth.snapshot().step === ${stepIndex} && window.__santaSleuth.snapshot().stepType === ${JSON.stringify(type)} && !window.__santaSleuth.snapshot().answering`, 5000);
  await wait(220);
}
async function waitStoryReady(stepIndex, titlePart) {
  await waitFor(`window.__santaSleuth.snapshot().mode === 'story' && window.__santaSleuth.snapshot().step === ${stepIndex} && window.__santaSleuth.snapshot().storyVisible`, 5000);
  await wait(260);
  const s = await sSnap();
  assert(s.storyTitle.includes(titlePart), `剧情标题应包含「${titlePart}」`, s);
  const rect = await evaluate(`(() => { const c = document.querySelector('#sleuthStory .sleuth-story-card').getBoundingClientRect(); const b = document.querySelector('#sleuthStoryBtn').getBoundingClientRect(); return { inView: c.left >= -1 && c.right <= innerWidth + 1 && c.top >= -1 && c.bottom <= innerHeight + 1, btnIn: b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth + .5 }; })()`);
  assert(rect.inView && rect.btnIn, `剧情字幕卡超出视口（${titlePart}）`, rect);
  return s;
}
async function panelInViewport(label) {
  const rect = await evaluate(`(() => { const q = document.querySelector('#sleuthQuestion').getBoundingClientRect(); return { inView: q.left >= -1 && q.right <= innerWidth + 1 && q.top >= -1 && q.bottom <= innerHeight + 1, top: q.top, bottom: q.bottom, h: innerHeight }; })()`);
  assert(rect.inView, `${label}面板超出视口`, rect);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: testWidth, height: testHeight, deviceScaleFactor: testDsf, mobile: isMobile });
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "t=" + Date.now() });
  await waitFor("document.readyState !== 'loading' && !!document.querySelector('#sleuthBtn') && !!window.__santaSleuth && !!window.__magicChristmas", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await wait(500);

  // —— 1. 开场跳过按钮：前奏期间可见，点击直达圣诞树主页面 ——
  const skipState = await evaluate(`(() => {
    const b = document.querySelector('#skipIntroBtn');
    const r = b.getBoundingClientRect();
    return { vis: getComputedStyle(b).visibility, op: Number(getComputedStyle(b).opacity), inView: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, text: b.textContent.trim(), prelude: document.querySelector('#app').dataset.prelude };
  })()`);
  assert(skipState.vis === "visible" && skipState.op > .9 && skipState.inView && skipState.text.includes("跳过开场"), "前奏期间应显示「跳过开场」按钮", skipState);
  assert(skipState.prelude === "playing", "未点跳过前前奏应照常播放", skipState);
  await screenshot("sleuth-01-prelude-skip");
  await click("#skipIntroBtn");
  await enterMainPage();
  const afterSkip = await evaluate(`({
    phase: document.querySelector('#app').dataset.phase,
    prelude: document.querySelector('#app').dataset.prelude,
    preludeHidden: getComputedStyle(document.querySelector('#prelude')).visibility === 'hidden',
    skipHidden: getComputedStyle(document.querySelector('#skipIntroBtn')).visibility === 'hidden',
    locked: document.querySelector('#app').dataset.locked,
    runnerLocked: document.querySelector('#app').dataset.runnerLocked,
    lockedCards: document.querySelectorAll('.memory-card').length,
    lockBadges: document.querySelectorAll('.object-gift').length,
    toast: document.querySelector('#toast').textContent
  })`);
  assert(afterSkip.phase === "magic" && afterSkip.prelude === "done" && afterSkip.preludeHidden && afterSkip.skipHidden, "跳过开场未直达圣诞树主页面", afterSkip);
  assert(afterSkip.locked === "true" && afterSkip.runnerLocked === "true", "初始应锁住回忆与抓圣诞老人", afterSkip);
  await screenshot("sleuth-02-main-locked");

  // —— 2. 锁定状态：展开 / 拆礼物 / 许愿 / 抓圣诞老人 / 树上的卡片与礼物都不可用 ——
  await click("#expandBtn"); await wait(550);
  let lockUi = await evaluate(`({ expanded: document.querySelector('#app').dataset.expanded, target: document.querySelector('#expansionRange').value, toast: document.querySelector('#toast').textContent, toastVisible: document.querySelector('#toast').classList.contains('is-visible') })`);
  assert(lockUi.expanded === "false" && lockUi.target === "0" && lockUi.toast.includes("回忆还没解锁") && lockUi.toastVisible, "未解锁时展开回忆应被拦截并提示", lockUi);
  await wait(760);
  await click("#giftBtn"); await wait(260);
  lockUi = await evaluate(`({ gifts: document.querySelector('#app').dataset.gifts, toast: document.querySelector('#toast').textContent })`);
  assert(lockUi.gifts !== "true" && lockUi.toast.includes("回忆还没解锁"), "未解锁时拆礼物应被拦截", lockUi);
  await wait(760);
  await click("#wishBtn"); await wait(260);
  lockUi = await evaluate(`({ greeting: document.querySelector('#app').dataset.greeting, toast: document.querySelector('#toast').textContent })`);
  assert(lockUi.greeting === "false" && lockUi.toast.includes("回忆还没解锁"), "未解锁时许愿应被拦截", lockUi);
  await wait(760);
  await click("#runnerBtn"); await wait(300);
  lockUi = await evaluate(`({ runner: document.querySelector('#app').dataset.runner, toast: document.querySelector('#toast').textContent, runnerLocked: document.querySelector('#app').dataset.runnerLocked })`);
  assert(lockUi.runner !== "true" && lockUi.toast.includes("还没解锁") && lockUi.runnerLocked === "true", "通关寻踪前抓圣诞老人应锁定", lockUi);
  await click("#treeHit"); await wait(400);
  assert(await evaluate("document.querySelector('#app').dataset.expanded === 'false'"), "未解锁时点击树身不应展开");
  // 树上的卡片与礼物：点击只会提示上锁，不会打开照片或礼物
  await evaluate("window.__magicChristmas.resetProgress()");
  await wait(200);
  const resetOk = await evaluate("(() => { const p = window.__magicChristmas.getProgress(); return !p.caughtSanta && !p.sleuthDone && !p.sleuth && !p.runner; })()");
  assert(resetOk, "调试接口重置进度失败");
  await click("#sleuthBtn"); await wait(900);

  // —— 3. 开场卡片：7 站圆点、文案、开始侦查 ——
  let s = await sSnap();
  assert(s.active && s.mode === "intro" && s.introVisible && s.dots === 7 && s.totalStages === 7, "打开后应显示 7 站开场卡片", s);
  const introLayout = await evaluate(`(() => {
    const card = document.querySelector('#sleuthIntro .sleuth-card').getBoundingClientRect();
    const btn = document.querySelector('#sleuthStartBtn').getBoundingClientRect();
    const dots = [...document.querySelectorAll('#sleuthDots i')].map(d => d.getBoundingClientRect());
    return {
      cardIn: card.left >= 0 && card.right <= innerWidth + .5 && card.top >= 0 && card.bottom <= innerHeight + .5,
      btnIn: btn.top >= 0 && btn.bottom <= innerHeight,
      steps: document.querySelectorAll('#sleuthIntro .sleuth-card-steps li').length,
      dotsIn: dots.every(r => r.left >= 0 && r.right <= innerWidth + .5),
      stepDots: dots.length,
    };
  })()`);
  assert(introLayout.cardIn && introLayout.btnIn && introLayout.steps === 4 && introLayout.dotIn !== false && introLayout.dotsIn && introLayout.stepDots === 7, "开场卡片布局异常", introLayout);
  await screenshot("sleuth-03-intro");

  await click("#sleuthStartBtn"); await wait(500);
  s = await sSnap();
  assert(s.mode === "clues" && s.stage === 0 && s.key === "trail" && s.chapter === "雪道寻踪" && s.hotspotCount === 5 && s.clueText.includes("0 / 5"), "未进入第 1 站雪道寻踪", s);
  // 顶部进度点全部在视口内（7 个）
  const hudDots = await evaluate(`(() => { const rs = [...document.querySelectorAll('#sleuthDots i')].map(d => d.getBoundingClientRect()); return { n: rs.length, inView: rs.every(r => r.left >= 0 && r.right <= innerWidth + .5 && r.top >= 0) }; })()`);
  assert(hudDots.n === 7 && hudDots.inView, "顶部 7 个进度点应全部在视口内", hudDots);
  await wait(300);
  await screenshot("sleuth-10-trail");

  // —— 第 1 站：雪道寻踪（5 条线索；选错 →【大雪封踪】→ 退回起点） ——
  s = await cluesAll();
  assert(s.mode === "step" && s.stepType === "choice" && s.optionCount === 3 && s.notebookCount === 6, "雪道寻踪线索找齐后应弹出 3 选 1 推理（含拼合斗篷笔记）", s);
  await panelInViewport("推理");
  await screenshot("sleuth-11-trail-question");
  s = await option(0); // 选错：不会抖动提示重选，直接失败结局
  await expectFail("大雪封踪");
  await screenshot("sleuth-12-trail-fail");
  s = await retryFromFail();
  assert(s.key === "trail" && s.stage === 0, "失败后应退回第 1 站起点", s);
  await cluesAll();
  await option(1); // 正确
  await waitFor("window.__santaSleuth.snapshot().mode === 'transition' && window.__santaSleuth.snapshot().flashVisible", 2500);
  await screenshot("sleuth-13-trail-transition");
  s = await nextStage("forest");

  // —— 第 2 站：林间搜证（伪装空礼物盒陷阱 + 彩灯顺序） ——
  assert(s.hotspotCount === 4 && s.trapCount === 3 && s.clueText.includes("0 / 4"), "林间搜证应有 4 条线索与 3 个伪装空礼物盒", s);
  await wait(300);
  await screenshot("sleuth-20-forest");
  // 误触伪装空礼物盒 →【深林迷隐】
  await evaluate("window.__santaSleuth.trap(0)"); await wait(260);
  await expectFail("深林迷隐");
  await screenshot("sleuth-21-forest-trap-fail");
  // 失败结局里点「保存并返回主页面」：自动存档并回主页面
  await evaluate("window.__santaSleuth.storyAlt()");
  await waitFor("document.querySelector('#app').dataset.sleuth === 'false' && document.querySelector('#app').dataset.phase === 'magic'", 3000);
  await wait(300);
  const savedHome = await evaluate("({ toast: document.querySelector('#toast').textContent, saved: window.__magicChristmas.getProgress().sleuth })");
  assert(savedHome.toast.includes("自动保存") && savedHome.saved && savedHome.saved.stage === 1 && savedHome.saved.phase === "clues", "失败结局返回主页面时应自动保存本关起点", savedHome);
  // 重新进入：自动恢复到第 2 站
  await click("#sleuthBtn"); await wait(800);
  s = await sSnap();
  assert(s.active && s.mode === "clues" && s.stage === 1 && s.key === "forest" && !s.introVisible && s.found.every(f => !f), "再次进入应自动恢复第 2 站进度", s);
  await cluesAll();
  await waitStepReady(0, "sequence");
  assert(await evaluate("document.querySelectorAll('.sleuth-seq-item').length === 4"), "彩灯排序应有 4 盏灯");
  await panelInViewport("彩灯排序");
  await screenshot("sleuth-22-forest-sequence");
  s = await pick("green"); // 顺序错误 →【深林迷隐】
  await expectFail("深林迷隐");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "sequence");
  for (const id of ["red", "blue", "gold"]) { s = await pick(id); assert(s.seq.length >= 1, "彩灯点亮状态异常", s); }
  await screenshot("sleuth-23-forest-sequence-lit");
  s = await pick("green"); // 最后一盏，顺序正确
  await wait(1200);
  s = await nextStage("cabin");

  // —— 第 3 站：暖屋解密（暂停 / 保存并返回 / 四位密码键盘） ——
  assert(s.hotspotCount === 5 && s.clueText.includes("0 / 5"), "暖屋应有 5 条线索（留言 + 四枚挂件）", s);
  await wait(300);
  await screenshot("sleuth-30-cabin");
  // 暂停按钮：随时可暂停，继续后状态不变
  const beforePause = s;
  await click("#sleuthPauseBtn"); await wait(420);
  s = await sSnap();
  assert(s.mode === "paused" && s.pauseVisible, "点击暂停应进入暂停状态", s);
  await screenshot("sleuth-31-cabin-paused");
  await click("#sleuthResumeBtn"); await wait(380);
  s = await sSnap();
  assert(s.mode === "clues" && !s.pauseVisible && s.key === beforePause.key, "继续侦查后应回到暂停前状态", s);
  // 找 2 条线索后暂停并「保存并返回主页面」，再进来自动续上
  await click('.sleuth-spot[data-clue="0"]'); await wait(160);
  await click('.sleuth-spot[data-clue="1"]'); await wait(160);
  await click("#sleuthPauseBtn"); await wait(380);
  await click("#sleuthSaveHomeBtn"); await wait(520);
  assert(await evaluate("document.querySelector('#app').dataset.sleuth === 'false'"), "暂停面板返回主页面失败");
  await click("#sleuthBtn"); await wait(800);
  s = await sSnap();
  assert(s.mode === "clues" && s.key === "cabin" && s.found[0] && s.found[1] && !s.found[2] && s.notebookCount === 2, "重新进入应恢复第 3 站已找到的线索", s);
  await click('.sleuth-spot[data-clue="2"]'); await wait(150);
  await click('.sleuth-spot[data-clue="3"]'); await wait(150);
  await click('.sleuth-spot[data-clue="4"]'); await wait(150);
  await waitStepReady(0, "keypad");
  assert(await evaluate("document.querySelectorAll('.sleuth-key').length === 12 && document.querySelectorAll('.sleuth-keypad-slot').length === 4"), "密码键盘应有 10 个数字键 + 清除 + 打开抽屉");
  await panelInViewport("密码键盘");
  await screenshot("sleuth-32-cabin-keypad");
  // 输错密码（未满 4 位只提示，不触发失败）
  for (const k of ["1", "1", "1", "1"]) await key(k);
  s = await key("ok"); await wait(200);
  await expectFail("暖屋失迹");
  await screenshot("sleuth-33-cabin-fail");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "keypad");
  for (const k of ["7", "2", "9", "4"]) await key(k);
  s = await sSnap();
  assert(s.keypad === "7294", "密码输入状态异常", s);
  await key("ok"); await wait(200);
  s = await sSnap();
  assert(s.hint.includes("抽屉打开") || s.mode === "story", "输入正确密码后应打开抽屉", s);
  await waitStoryReady(1, "被篡改的路线");
  await screenshot("sleuth-34-cabin-map");
  await storyNext();
  s = await nextStage("mist");

  // —— 第 4 站：迷雾秘境（表层假象 → 反转 → 拦截 → 纸条） ——
  assert(s.hotspotCount === 4, "迷雾秘境应有 4 条线索", s);
  await wait(300);
  await screenshot("sleuth-40-mist");
  await cluesAll();
  await waitStepReady(0, "choice");
  await screenshot("sleuth-41-mist-question");
  s = await option(0); // 误判藏身点位 →【雾隐空踪】
  await expectFail("雾隐空踪");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "choice");
  await option(1);
  await waitStoryReady(1, "找到圣诞老人了");
  s = await sSnap();
  assert(s.storyTone === "surface", "应先出现表层假象结局", s);
  await screenshot("sleuth-42-mist-surface");
  await storyNext();
  await waitStoryReady(2, "不是真正的圣诞老人");
  s = await sSnap();
  assert(s.storyTone === "twist", "应触发隐藏反转剧情", s);
  await screenshot("sleuth-43-mist-twist");
  await storyNext();
  await waitStepReady(3, "choice");
  await screenshot("sleuth-44-mist-intercept");
  s = await option(0); // 拦截错出口 →【雾隐空踪】
  await expectFail("雾隐空踪");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "choice");
  await option(1);
  await waitStoryReady(1, "找到圣诞老人了");
  await storyNext();
  await waitStoryReady(2, "不是真正的圣诞老人");
  await storyNext();
  await waitStepReady(3, "choice");
  await option(1);
  // 拦截正确 → 进入「追上去！」追捕步骤：先在寻踪字幕卡里点按钮，再切进跑酷追捕（不离开剧情）
  await waitFor("window.__santaSleuth.snapshot().mode === 'story' && window.__santaSleuth.snapshot().step === 4 && window.__santaSleuth.snapshot().storyVisible", 5000);
  await wait(260);
  s = await sSnap();
  assert(s.stepType === "chase" && s.storyTitle.includes("幻影夺路而逃"), "拦截后应出现追捕步骤「幻影夺路而逃」", s);
  await screenshot("sleuth-44b-mist-chase");
  await storyNext();
  await waitFor("document.querySelector('#app').dataset.runner === 'true' && ['countdown','playing'].includes(window.__catchSanta.debug.snapshot().mode)", 5000);
  await wait(320);
  let chaseUi = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    sleuth: document.querySelector('#app').dataset.sleuth,
    sleuthHidden: document.querySelector('#sleuthMode').getAttribute('aria-hidden'),
    sleuthActive: window.__santaSleuth.snapshot().active,
    chasing: window.__santaSleuth.snapshot().chasing,
    sleuthStage: window.__santaSleuth.snapshot().stage,
    startVisible: document.querySelector('#runStart').classList.contains('is-visible'),
    countdown: document.querySelector('#runCountdown').textContent,
    progress: window.__magicChristmas.getProgress(),
  })`);
  assert(chaseUi.runner === "true" && chaseUi.sleuth === "true" && chaseUi.sleuthHidden === "false" && chaseUi.sleuthActive && chaseUi.chasing && chaseUi.sleuthStage === 3, "第 4 站追捕应在寻踪里直接开跑跑酷", chaseUi);
  assert(!chaseUi.startVisible, "剧情追捕不应停在跑酷开始面板", chaseUi);
  assert(chaseUi.progress.caughtSanta === false && !chaseUi.progress.runner, "拦下幻影之前不应解锁回忆，也不应写入主页面跑酷检查点", chaseUi.progress);
  await screenshot("sleuth-45-mist-chase-countdown");
  // 追捕途中暂停 → 保存并返回主页面：寻踪进度自动保存到「追上去」这一步
  await click("#runPauseBtn"); await wait(360);
  assert((await rSnap()).mode === "paused", "剧情追捕中应可随时暂停");
  await screenshot("sleuth-45b-chase-paused");
  await click("#runQuitBtn"); await wait(700);
  const chaseQuit = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    sleuth: document.querySelector('#app').dataset.sleuth,
    phase: document.querySelector('#app').dataset.phase,
    toast: document.querySelector('#toast').textContent,
    saved: window.__magicChristmas.getProgress().sleuth,
    checkpoint: window.__magicChristmas.getProgress().runner,
  })`);
  assert(chaseQuit.runner === "false" && chaseQuit.sleuth === "false" && chaseQuit.phase === "magic", "追捕途中暂停返回应回到主页面", chaseQuit);
  assert(chaseQuit.saved && chaseQuit.saved.stage === 3 && chaseQuit.saved.phase === "steps" && chaseQuit.saved.step === 4 && !chaseQuit.checkpoint, "追捕中途退出应把寻踪存档停在「追上去」这一步", chaseQuit);
  assert(chaseQuit.toast.includes("自动保存"), "追捕中途退出应有自动保存提示", chaseQuit.toast);
  // 再次进入圣诞寻踪：自动恢复第 4 站的追捕步骤，点「追上去！」重新开追
  await click("#sleuthBtn"); await wait(900);
  s = await sSnap();
  assert(s.active && s.stage === 3 && s.mode === "story" && s.stepType === "chase" && s.storyVisible && s.storyTitle.includes("幻影夺路而逃"), "再次进入应恢复第 4 站的追捕步骤", s);
  await storyNext();
  await waitFor("document.querySelector('#app').dataset.runner === 'true' && ['countdown','playing'].includes(window.__catchSanta.debug.snapshot().mode)", 5000);
  await dbg("skipCountdown"); await wait(220);
  await dbg("freeze", true);
  // 礼物分数 598 分时还不能拦下幻影；集满 600 分后幻影累倒被拦下
  await dbg("grantGifts", 598);
  let chaseRun = await dbg("botRun", 0.15);
  assert(chaseRun.mode === "playing" && chaseRun.remaining === 2 && chaseRun.hud.chase === "距离圣诞老人 2m", "礼物分数 598 分时应还差 2m、尚未拦下幻影", { mode: chaseRun.mode, gifts: chaseRun.gifts, remaining: chaseRun.remaining, chase: chaseRun.hud.chase });
  await dbg("grantGifts", 600);
  chaseRun = await dbg("botRun", 0.2);
  assert(chaseRun.mode === "catch" || chaseRun.mode === "finish", "礼物分数集满 600 分应拦下幻影", { mode: chaseRun.mode, gifts: chaseRun.gifts });
  assert(chaseRun.gifts === 600 && chaseRun.remaining === 0 && chaseRun.hud.chase === "追上了！", "集满 600 分时礼物分数 600、距离 0m、显示追上了", { gifts: chaseRun.gifts, remaining: chaseRun.remaining, chase: chaseRun.hud.chase });
  let chaseProg = await progress();
  assert(chaseProg.caughtSanta === true && chaseProg.sleuthDone === false, "拦下幻影（抓住圣诞老人）后回忆应立即解锁", chaseProg);
  chaseRun = await dbg("botRun", 3.8);
  assert(chaseRun.mode === "finish" && chaseRun.finishVisible, "拦下幻影后应弹出结算面板", chaseRun);
  await wait(420);
  const chaseFinishUi = await evaluate(`({
    title: document.querySelector('#runFinishTitle').textContent,
    kicker: document.querySelector('#runFinishKicker').textContent,
    sub: document.querySelector('#runFinishSub').textContent,
    endText: document.querySelector('#runEndBtn').textContent.trim(),
  })`);
  assert(chaseFinishUi.title === "拦住幻影啦！" && chaseFinishUi.kicker.includes("幻影被拦下") && chaseFinishUi.endText.includes("继续追查真相"), "剧情追捕的结算面板应衔接后续剧情", chaseFinishUi);
  await screenshot("sleuth-45c-chase-finish");
  // 点「继续追查真相」→ 回到寻踪继续第 4 站结尾剧情 → 无缝进入第 5 站
  await click("#runEndBtn"); await wait(650);
  const chained = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    sleuth: document.querySelector('#app').dataset.sleuth,
    active: window.__santaSleuth.snapshot().active,
    chasing: window.__santaSleuth.snapshot().chasing,
    finishVisible: document.querySelector('#runFinish').classList.contains('is-visible'),
    finishAria: document.querySelector('#runFinish').getAttribute('aria-hidden'),
    startVisible: document.querySelector('#runStart').classList.contains('is-visible'),
  })`);
  assert(chained.runner === "false" && chained.sleuth === "true" && chained.active && !chained.chasing, "拦下幻影后应回到圣诞寻踪而不是退回主页面", chained);
  assert(!chained.finishVisible && chained.finishAria === "true" && !chained.startVisible, "跑酷结算面板关闭后必须收起，不能残留透明面板挡住寻踪界面", chained);
  await waitStoryReady(5, "幻影被拦下了");
  await screenshot("sleuth-45d-caught-story");
  await storyNext();
  await waitStoryReady(6, "新的寻踪之路");
  const noteText = await evaluate("document.querySelector('#sleuthStoryLines').textContent");
  assert(noteText.includes("真正的圣诞老人，被封印在圣诞雪原的终极禁地"), "禁锢纸条内容缺失", noteText);
  await screenshot("sleuth-46-mist-note");
  await storyNext();
  s = await nextStage("workshop");

  // —— 第 5 站：冰封旧工坊（冰门四徽记顺序） ——
  assert(s.hotspotCount === 3 && s.clueText.includes("0 / 3"), "冰封旧工坊应有 3 条线索", s);
  await wait(300);
  await screenshot("sleuth-50-workshop");
  await cluesAll();
  await waitStepReady(0, "sequence");
  await panelInViewport("徽记排序");
  await screenshot("sleuth-51-workshop-sigils");
  // 用真实坐标点击（带命中检测）：第 4 站追捕结束后，冰门徽记按钮不能被残留的透明面板挡住
  await hitClick('.sleuth-seq-item[data-item="gift"]'); // 顺序错误 →【冰门永封】
  await expectFail("冰门永封");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "sequence");
  for (const id of ["star", "deer", "bell"]) await hitClick(`.sleuth-seq-item[data-item="${id}"]`);
  await screenshot("sleuth-52-workshop-sigils-lit");
  await hitClick('.sleuth-seq-item[data-item="gift"]');
  // 答对后的自动推进延时里暂停：继续侦查时应自动补上「走进旧工坊」的剧情
  await click("#sleuthPauseBtn"); await wait(220);
  assert((await sSnap()).mode === "paused", "排序答对后的延时期间应可以暂停");
  await click("#sleuthResumeBtn"); await wait(420);
  await waitStoryReady(1, "走进旧工坊");
  s = await sSnap();
  assert(s.art === "melt", "冰门应融开", s);
  await screenshot("sleuth-53-workshop-open");
  await storyNext();
  s = await nextStage("maze");

  // —— 第 6 站：记忆迷宫（碎片排序 + 星灯） ——
  assert(s.hotspotCount === 4, "记忆迷宫应有 4 条线索", s);
  await wait(300);
  await screenshot("sleuth-60-maze");
  await cluesAll();
  await waitStepReady(0, "sequence");
  await screenshot("sleuth-61-maze-sequence");
  s = await pick("roof"); // 顺序错误 →【记忆迷失】
  await expectFail("记忆迷失");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "sequence");
  for (const id of ["pack", "fly", "roof"]) await pick(id);
  await pick("lake");
  await waitStoryReady(1, "封印地点浮现");
  await storyNext();
  await waitStepReady(2, "action");
  await screenshot("sleuth-62-maze-lamp");
  s = await action();
  await wait(1050);
  s = await sSnap();
  assert(s.art === "star", "点亮星灯后场景应亮起", s);
  await waitStoryReady(3, "通往极光冰湖");
  await screenshot("sleuth-63-maze-lit");
  await storyNext();
  s = await nextStage("lake");

  // —— 第 7 站：极光冰湖（证据选择 + 裂隙选择 + 最终结局） ——
  assert(s.hotspotCount === 3 && s.stage === 6, "极光冰湖应有 3 条线索", s);
  await wait(300);
  await screenshot("sleuth-70-lake");
  await cluesAll();
  await waitStepReady(0, "choice");
  await screenshot("sleuth-71-lake-evidence");
  s = await option(1); // 证据选错 →【极光吞没】
  await expectFail("极光吞没");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "choice");
  await option(0);
  await waitStoryReady(1, "星光苏醒");
  await screenshot("sleuth-72-lake-resonate");
  await storyNext();
  await waitStepReady(2, "choice");
  await screenshot("sleuth-73-lake-cracks");
  s = await option(0); // 裂隙选错 →【极光吞没】
  await expectFail("极光吞没");
  await retryFromFail();
  await cluesAll();
  await waitStepReady(0, "choice");
  await option(0);
  await waitStoryReady(1, "星光苏醒");
  await storyNext();
  await waitStepReady(2, "choice");
  await option(1);
  // 最终结局：4 页字幕卡
  await waitFor("window.__santaSleuth.snapshot().mode === 'ending' && window.__santaSleuth.snapshot().storyVisible", 4000);
  await wait(260);
  await screenshot("sleuth-80-ending-1");
  await storyNext();
  await wait(320);
  await screenshot("sleuth-81-ending-2");
  await storyNext();
  await wait(320);
  await screenshot("sleuth-82-ending-3-town");
  const endText = await evaluate("document.querySelector('#sleuthStoryLines').textContent + document.querySelector('#sleuthStoryTitle').textContent");
  assert(endText.includes("圣诞小镇") || endText.includes("归还") || endText.includes("回到圣诞小镇"), "最终结局应回到圣诞小镇", endText);
  await storyNext();
  await wait(320);
  const finalTitle = await evaluate("document.querySelector('#sleuthStoryTitle').textContent");
  assert(finalTitle.includes("平安夜恢复温暖与光亮"), "最终页标题异常", finalTitle);
  await screenshot("sleuth-83-ending-4");
  await storyNext();
  await waitFor("document.querySelector('#app').dataset.sleuth === 'false' && document.querySelector('#app').dataset.phase === 'magic'", 3000);
  await wait(700);

  // —— 4. 通关寻踪后：退回主页面，解锁「抓圣诞老人」，回忆 / 礼物 / 愿望也已解锁（第 4 站追捕时已抓住圣诞老人） ——
  let prog = await progress();
  let mainState = await evaluate(`({
    sleuth: document.querySelector('#app').dataset.sleuth,
    runnerLocked: document.querySelector('#app').dataset.runnerLocked,
    locked: document.querySelector('#app').dataset.locked,
    toast: document.querySelector('#toast').textContent,
    toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
    runnerAria: document.querySelector('#runnerBtn').getAttribute('aria-label'),
    savedSleuth: window.__magicChristmas.getProgress().sleuth
  })`);
  assert(prog.sleuthDone === true && prog.caughtSanta === true && prog.sleuth === null, "通关后进度应为 sleuthDone + caughtSanta 且清除寻踪存档", prog);
  assert(mainState.sleuth === "false" && mainState.runnerLocked === "false" && mainState.locked === "false", "通关后应回到主页面并解锁抓圣诞老人与全部回忆", mainState);
  assert(mainState.toast.includes("回忆") && mainState.toast.includes("解锁") && mainState.toastVisible, "通关提示缺失", mainState);
  await screenshot("sleuth-84-main-runner-unlocked");
  // 过完剧情后：展开回忆 / 拆礼物 / 许个愿望 都能打开
  await click("#expandBtn"); await wait(850);
  assert(await evaluate("document.querySelector('#app').dataset.expanded === 'true'"), "过完剧情后展开回忆应可用");
  await click("#expandBtn"); await wait(650);
  await click("#giftBtn"); await wait(500);
  assert(await evaluate("document.querySelector('#app').dataset.gifts === 'true'"), "过完剧情后拆礼物应可用");
  await click("#exitGifts"); await wait(420);
  await click("#wishBtn"); await wait(600);
  assert(await evaluate("document.querySelector('#app').dataset.greeting === 'true'"), "过完剧情后许个愿望应可用");
  await click("#exitGreeting"); await wait(500);

  // —— 5. 自动保存：刷新页面后跳过开场，解锁状态保留 ——
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "reload=" + Date.now() });
  await waitFor("document.readyState !== 'loading' && !!window.__magicChristmas && !!window.__santaSleuth", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await click("#skipIntroBtn");
  await enterMainPage();
  const afterReload = await evaluate("({ runnerLocked: document.querySelector('#app').dataset.runnerLocked, locked: document.querySelector('#app').dataset.locked, progress: window.__magicChristmas.getProgress() })");
  assert(afterReload.runnerLocked === "false" && afterReload.locked === "false" && afterReload.progress.sleuthDone === true && afterReload.progress.caughtSanta === true, "刷新后应保留寻踪通关与解锁状态", afterReload);
  // 再次打开寻踪：已通关且存档已清空 → 从开场卡片重新开始
  await click("#sleuthBtn"); await wait(800);
  s = await sSnap();
  assert(s.mode === "intro" && s.introVisible && s.stage === 0, "通关后再次打开圣诞寻踪应从开场重新开始", s);
  await pressKey("Escape", "Escape", 27);
  await wait(520);
  assert(await evaluate("document.querySelector('#app').dataset.sleuth === 'false' && !window.__santaSleuth.snapshot().active"), "Esc 未关闭开场卡片");

  // —— 6. 主页面「抓圣诞老人」：暂停 / 自动保存检查点 / 继续追赶 / 结算回主页面 ——
  await click("#runnerBtn"); await wait(900);
  let r = await rSnap();
  assert(r.mode === "ready" && r.startVisible && !r.continueVisible && r.startText === "开始追赶", "首次进入跑酷不应出现继续按钮", r);
  await waitFor("window.__catchSanta.debug.snapshot().startText === '开始追赶' || document.querySelector('#runStartBtn').textContent === '开始追赶'", 6000);
  await click("#runStartBtn"); await wait(260);
  await dbg("skipCountdown"); await wait(200);
  r = await dbg("botRun", 24);
  assert(r.mode === "playing" && r.time > 20, "跑酷未正常开跑", { mode: r.mode, time: r.time });
  const timeBeforePause = r.time, giftsBeforePause = r.gifts;
  await click("#runPauseBtn"); await wait(360);
  r = await rSnap();
  assert(r.mode === "paused" && r.pauseVisible, "跑酷暂停失败", r);
  const pauseUi = await evaluate(`({ quitText: document.querySelector('#runQuitBtn').textContent.trim(), tip: document.querySelector('#runPause .run-tip').textContent })`);
  assert(pauseUi.quitText.includes("保存并返回主页面") && pauseUi.tip.includes("自动保存"), "暂停面板应提供自动保存并返回主页面", pauseUi);
  const cp = await progress();
  assert(cp.runner && cp.runner.time >= timeBeforePause - 1 && cp.runner.time <= timeBeforePause + 4 && cp.runner.gifts >= giftsBeforePause, "暂停时应自动保存跑酷检查点", { cpRunner: cp.runner, timeBeforePause, giftsBeforePause });
  await screenshot("sleuth-90-runner-paused");
  await click("#runQuitBtn"); await wait(650);
  let back = await evaluate("({ runner: document.querySelector('#app').dataset.runner, locked: document.querySelector('#app').dataset.locked, toast: document.querySelector('#toast').textContent })");
  assert(back.runner === "false" && back.locked === "false" && back.toast.includes("自动保存"), "暂停返回主页面时应提示已自动保存，解锁状态保持不变", back);
  // 再次进入：出现「继续上次追赶」
  await click("#runnerBtn"); await wait(900);
  r = await rSnap();
  assert(r.mode === "ready" && r.continueVisible && r.startText === "从头开始追赶" && r.continueText !== "", "再次进入跑酷应出现继续上次追赶", r);
  const contText = await evaluate("document.querySelector('#runContinueBtn').textContent");
  assert(contText.includes("继续上次追赶") && contText.includes("还差"), "继续按钮文案异常（应显示还差多少分）", contText);
  await screenshot("sleuth-91-runner-continue");
  await click("#runContinueBtn"); await wait(280);
  r = await rSnap();
  assert(r.mode === "countdown", "点击继续后应进入倒计时", r.mode);
  await dbg("skipCountdown"); await wait(200);
  r = await rSnap();
  assert(r.mode === "playing" && r.time >= timeBeforePause - 1 && r.gifts >= giftsBeforePause, "继续追赶未恢复时间与礼物", { time: r.time, gifts: r.gifts, timeBeforePause, giftsBeforePause });
  // 把礼物分数追到 600 分：抓到圣诞老人
  await dbg("freeze", true);
  await dbg("grantGifts", 600);
  r = await dbg("botRun", 0.25);
  assert(r.mode === "catch" || r.mode === "finish", "礼物分数集满 600 分后应进入抓到圣诞老人的过场", r);
  assert(r.gifts === 600 && r.remaining === 0, "抓到圣诞老人时礼物分数应为 600、距离为 0", { gifts: r.gifts, remaining: r.remaining });
  prog = await progress();
  assert(prog.caughtSanta === true && prog.runner === null, "抓到圣诞老人时应立即解锁回忆并清除检查点", prog);
  r = await dbg("botRun", 3.6);
  assert(r.mode === "finish" && r.finishVisible, "抓完后应弹出结算面板", r);
  await wait(500);
  const normalFinishUi = await evaluate(`({ title: document.querySelector('#runFinishTitle').textContent, endText: document.querySelector('#runEndBtn').textContent.trim() })`);
  assert(normalFinishUi.title === "抓到圣诞老人啦！" && normalFinishUi.endText === "结束", "主页面跑酷的结算面板文案应保持原样", normalFinishUi);
  await screenshot("sleuth-92-runner-finish");
  await click("#runEndBtn"); await wait(760);
  back = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    locked: document.querySelector('#app').dataset.locked,
    toast: document.querySelector('#toast').textContent,
    toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
    runnerLocked: document.querySelector('#app').dataset.runnerLocked
  })`);
  assert(back.runner === "false" && back.locked === "false" && back.runnerLocked === "false", "抓到圣诞老人后回到主页面应解锁全部回忆", back);
  assert(back.toast.includes("抓到圣诞老人") && back.toastVisible, "抓到后的提示语缺失", back);
  const dockHits = await evaluate(`(() => { const out = {}; for (const id of ["expandBtn", "giftBtn", "wishBtn", "sleuthBtn", "runnerBtn"]) { const el = document.getElementById(id); const r = el.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); out[id] = !!hit && (hit === el || el.contains(hit)); } out.finishVisible = document.querySelector("#runFinish").classList.contains("is-visible"); return out; })()`);
  assert(dockHits.expandBtn && dockHits.giftBtn && dockHits.wishBtn && dockHits.sleuthBtn && dockHits.runnerBtn && !dockHits.finishVisible, "跑酷结算关闭后，主页面底栏按钮不应被残留面板挡住", dockHits);
  await screenshot("sleuth-93-main-unlocked");

  // —— 7. 解锁后：展开回忆 / 点击卡片看图片 / 拆礼物 / 许个愿望 都可用 ——
  await click("#expandBtn"); await wait(900);
  assert(await evaluate("document.querySelector('#app').dataset.expanded === 'true'"), "解锁后展开回忆应可用");
  await evaluate("document.querySelector('.memory-card[data-memory=\"0\"]').click()"); await wait(700);
  let unlocked = await evaluate(`({ modal: document.querySelector('#memoryModal').classList.contains('is-open'), title: document.querySelector('#memoryTitle').textContent, img: document.querySelector('#modalImage').getAttribute('src') })`);
  assert(unlocked.modal && unlocked.title === "A promise in silver" && unlocked.img.includes("memory-necklace"), "解锁后应能点开回忆卡片看图片", unlocked);
  await screenshot("sleuth-94-memory-unlocked");
  await click("#modalClose"); await wait(300);
  await click("#expandBtn"); await wait(600);
  await click("#giftBtn"); await wait(600);
  assert(await evaluate("document.querySelector('#app').dataset.gifts === 'true'"), "解锁后拆礼物应可用");
  await click("#exitGifts"); await wait(420);
  await click("#wishBtn"); await wait(650);
  assert(await evaluate("document.querySelector('#app').dataset.greeting === 'true'"), "解锁后许个愿望应可用");
  await click("#exitGreeting"); await wait(450);

  // 刷新后解锁状态仍在
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "reload2=" + Date.now() });
  await waitFor("document.readyState !== 'loading' && !!window.__magicChristmas", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await click("#skipIntroBtn");
  await enterMainPage();
  const finalState = await evaluate("({ locked: document.querySelector('#app').dataset.locked, runnerLocked: document.querySelector('#app').dataset.runnerLocked, progress: window.__magicChristmas.getProgress() })");
  assert(finalState.locked === "false" && finalState.runnerLocked === "false" && finalState.progress.caughtSanta === true, "刷新后解锁状态未保留", finalState);

  // —— 8. 旧版（v1）存档转换：旧版的“已解锁”不再沿用，回忆 / 礼物 / 愿望重新上锁，等真正抓住圣诞老人；寻踪通关进度保留 ——
  await evaluate(`localStorage.setItem("magic-christmas-save-v1", JSON.stringify({ v: 1, sleuthDone: true, caughtSanta: true, sleuth: null, runner: null, savedAt: Date.now() }))`);
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "legacy=" + Date.now() });
  await waitFor("document.readyState !== 'loading' && !!window.__magicChristmas", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await click("#skipIntroBtn");
  await enterMainPage();
  const legacy = await evaluate(`({
    locked: document.querySelector('#app').dataset.locked,
    runnerLocked: document.querySelector('#app').dataset.runnerLocked,
    progress: window.__magicChristmas.getProgress(),
    stored: JSON.parse(localStorage.getItem("magic-christmas-save-v1")),
  })`);
  assert(legacy.progress.v === 2 && legacy.progress.sleuthDone === true && legacy.progress.caughtSanta === false, "旧版存档应转换为 v2：保留剧情通关、回忆重新上锁", legacy.progress);
  assert(legacy.locked === "true" && legacy.runnerLocked === "false", "旧版存档转换后应只保留「抓圣诞老人」解锁，回忆 / 礼物 / 愿望需重新抓住圣诞老人", legacy);
  assert(legacy.stored.v === 2 && legacy.stored.caughtSanta === false, "转换后的 v2 存档应写回本地存储", legacy.stored);
  await click("#giftBtn"); await wait(320);
  assert(await evaluate("document.querySelector('#app').dataset.gifts !== 'true' && document.querySelector('#toast').textContent.includes('回忆还没解锁')"), "旧版存档转换后拆礼物应重新上锁并提示先抓圣诞老人");
  await wait(760);
  await click("#wishBtn"); await wait(320);
  assert(await evaluate("document.querySelector('#app').dataset.greeting !== 'true' && document.querySelector('#toast').textContent.includes('回忆还没解锁')"), "旧版存档转换后许愿应重新上锁并提示先抓圣诞老人");
  // 此时主页面「抓圣诞老人」可用：点进去能正常打开（抓到即可重新解锁回忆）
  await wait(760);
  await click("#runnerBtn"); await wait(900);
  const legacyRunner = await rSnap();
  assert(legacyRunner.mode === "ready" && legacyRunner.startVisible, "旧版存档转换后主页面「抓圣诞老人」应可直接进入", legacyRunner);
  await click("#runExitBtn"); await wait(600);

  // —— 9. 网址带 ?reset=1：清空全部进度回到初始上锁状态，并把 reset 参数从地址栏去掉 ——
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "reset=1" });
  await waitFor("document.readyState !== 'loading' && !!window.__magicChristmas", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await click("#skipIntroBtn");
  await enterMainPage();
  const afterReset = await evaluate(`({
    search: location.search,
    locked: document.querySelector('#app').dataset.locked,
    runnerLocked: document.querySelector('#app').dataset.runnerLocked,
    progress: window.__magicChristmas.getProgress(),
  })`);
  assert(!/[?&]reset=/.test(afterReset.search), "?reset=1 处理后应从地址栏去掉 reset 参数", afterReset.search);
  assert(afterReset.progress.sleuthDone === false && afterReset.progress.caughtSanta === false && afterReset.locked === "true" && afterReset.runnerLocked === "true", "?reset=1 应清空全部进度并回到初始上锁状态", afterReset);
  // 重置后普通刷新不会再次重置：先解锁再刷新，解锁状态应保留
  await evaluate("window.__magicChristmas.unlockRunner()"); await wait(200);
  await send("Page.navigate", { url: baseUrl + (baseUrl.includes("?") ? "&" : "?") + "plain=" + Date.now() });
  await waitFor("document.readyState !== 'loading' && !!window.__magicChristmas", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'playing'", 6000);
  await click("#skipIntroBtn");
  await enterMainPage();
  const plainReload = await evaluate("({ runnerLocked: document.querySelector('#app').dataset.runnerLocked, locked: document.querySelector('#app').dataset.locked, p: window.__magicChristmas.getProgress() })");
  assert(plainReload.runnerLocked === "false" && plainReload.locked === "true" && plainReload.p.sleuthDone === true, "reset 参数去掉后普通刷新不应再次清空进度", plainReload);

  // —— 10. 玩法说明里的「重置游戏进度」按钮：需点两次确认，清空后回到初始上锁状态 ——
  await click("#aboutBtn"); await wait(450);
  await click("#resetProgressBtn"); await wait(260);
  const armed = await evaluate(`({ text: document.querySelector('#resetProgressBtn').textContent, armed: document.querySelector('#resetProgressBtn').classList.contains('is-armed'), p: window.__magicChristmas.getProgress() })`);
  assert(armed.armed && armed.text.includes("再点一次") && armed.p.sleuthDone === true, "重置按钮第一次点击应进入待确认状态而不是立刻清空", armed);
  await click("#resetProgressBtn"); await wait(320);
  const resetBtnState = await evaluate(`({ text: document.querySelector('#resetProgressBtn').textContent, armed: document.querySelector('#resetProgressBtn').classList.contains('is-armed'), locked: document.querySelector('#app').dataset.locked, runnerLocked: document.querySelector('#app').dataset.runnerLocked, toast: document.querySelector('#toast').textContent, p: window.__magicChristmas.getProgress() })`);
  assert(!resetBtnState.armed && resetBtnState.p.sleuthDone === false && resetBtnState.p.caughtSanta === false && resetBtnState.locked === "true" && resetBtnState.runnerLocked === "true", "重置按钮第二次点击应清空全部进度", resetBtnState);
  assert(resetBtnState.toast.includes("进度已重置"), "重置后应有提示", resetBtnState.toast);
  await screenshot("sleuth-95-reset-sheet");
  await click("#sheetClose"); await wait(350);

  if (exceptions.length) throw new Error(`Page exceptions: ${exceptions.join("; ")}`);
  console.log("SLEUTH_TEST_OK", JSON.stringify({ viewport: [testWidth, testHeight] }));
} catch (error) {
  console.error("SLEUTH_TEST_FAILED:", error.message || error);
  console.error("exceptions:", JSON.stringify(exceptions.slice(0, 5)));
  try { await screenshot("sleuth-zz-failure"); } catch { /* ignore */ }
  process.exitCode = 1;
} finally {
  try { await send("Browser.close"); } catch { browser.kill(); }
  socket.close();
}
