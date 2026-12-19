// 圣诞寻踪（推理找圣诞老人 → 圣诞老人逃跑 → 自动进入跑酷）自动化测试
// 运行：node tests/sleuth.mjs [输出目录]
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
async function click(selector) {
  const ok = await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return false; el.click(); return true; })()`);
  if (!ok) throw new Error(`Element not found: ${selector}`);
}

const SCENE_ANSWERS = [
  { correct: 0, wrong: 1 },
  { correct: 1, wrong: 0 },
  { correct: 1, wrong: 0 },
  { correct: 1, wrong: 0 },
];
const SCENE_SHOTS = ["living", "kitchen", "yard", "street", "forest"];

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: testWidth, height: testHeight, deviceScaleFactor: testDsf, mobile: isMobile });
  if (isMobile && process.env.TOUCH === "1") await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  await send("Page.navigate", { url: baseUrl });
  await waitFor("document.readyState !== 'loading' && !!document.querySelector('#sleuthBtn') && !!window.__santaSleuth", 30000);
  await waitFor("document.querySelector('#app').dataset.prelude === 'done'", 35000);
  await wait(900);
  for (let step = 0; step < 5; step++) {
    await evaluate("document.querySelector('#openBtn').click()");
    await wait(180);
  }
  await waitFor("document.querySelector('#app').dataset.phase === 'magic'", 6000);
  await wait(1300);

  // —— 入口：底栏新增「圣诞寻踪」，且底栏不溢出 ——
  const entry = await evaluate(`(() => {
    const dock = document.querySelector('.mode-dock');
    const d = dock.getBoundingClientRect();
    const s = document.querySelector('#sleuthBtn').getBoundingClientRect();
    const r = document.querySelector('#runnerBtn').getBoundingClientRect();
    return {
      text: document.querySelector('#sleuthBtn').textContent.trim(),
      inDock: !!dock.querySelector('#sleuthBtn'),
      sleuthIn: s.left >= 0 && s.right <= innerWidth && s.top >= 0 && s.bottom <= innerHeight,
      runnerIn: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight,
      dockIn: d.left >= 0 && d.right <= innerWidth + .5 && d.top >= 0 && d.bottom <= innerHeight + .5,
      scroll: dock.scrollWidth, client: dock.clientWidth,
    };
  })()`);
  assert(entry.inDock && entry.text === "圣诞寻踪", "缺少「圣诞寻踪」入口按钮", entry);
  assert(entry.sleuthIn && entry.runnerIn && entry.dockIn, "底栏按钮超出视口", entry);
  assert(entry.scroll <= entry.client + 1, "底栏内容横向溢出", entry);
  await screenshot("sleuth-01-dock");

  // —— 打开推理游戏：开场卡片 ——
  await click("#sleuthBtn");
  await wait(800);
  let s = await sSnap();
  assert(s.active && s.mode === "intro" && s.introVisible, "打开后应显示开场卡片", s);
  assert(await evaluate("document.querySelector('#app').dataset.sleuth === 'true' && document.querySelector('#sleuthMode').getAttribute('aria-hidden') === 'false'"), "sleuth 状态属性未同步");
  const introLayout = await evaluate(`(() => {
    const card = document.querySelector('#sleuthIntro .sleuth-card').getBoundingClientRect();
    const btn = document.querySelector('#sleuthStartBtn').getBoundingClientRect();
    return {
      cardIn: card.left >= 0 && card.right <= innerWidth + .5 && card.top >= 0 && card.bottom <= innerHeight + .5,
      btnIn: btn.top >= 0 && btn.bottom <= innerHeight,
      title: document.querySelector('#sleuthIntroTitle').textContent,
      stepDots: document.querySelectorAll('#sleuthDots i').length,
    };
  })()`);
  assert(introLayout.cardIn && introLayout.btnIn && introLayout.title === "圣诞寻踪" && introLayout.stepDots === 5, "开场卡片布局异常", introLayout);
  await screenshot("sleuth-02-intro");

  await click("#sleuthStartBtn");
  await wait(500);
  s = await sSnap();
  assert(s.mode === "clues" && s.scene === 0 && s.key === "living" && s.hotspotCount === 3, "未进入第 1 站客厅", s);
  assert(s.notebookCount === 0 && s.clueText.includes("0 / 3"), "初始线索计数异常", s);

  // —— 第 1~4 站：找 3 条线索 → 答错一次有提示 → 答对进入下一站 ——
  for (let scene = 0; scene < 4; scene++) {
    s = await sSnap();
    assert(s.scene === scene && s.hotspotCount === 3, `第 ${scene + 1} 站线索热点数量不对`, s);
    await wait(350);
    await screenshot(`sleuth-10-${SCENE_SHOTS[scene]}`);
    for (let i = 0; i < 3; i++) {
      await click(`.sleuth-spot[data-clue="${i}"]`);
      await wait(170);
      s = await sSnap();
      assert(s.found[i] === true && s.notebookCount === i + 1, `第 ${scene + 1} 站点亮线索 ${i} 后状态异常`, s);
      if (i === 0) await screenshot(`sleuth-11-${SCENE_SHOTS[scene]}-clue1`);
    }
    // 点击已找到的线索不应重复计数
    await click(`.sleuth-spot[data-clue="0"]`).catch(() => {});
    await wait(120);
    s = await sSnap();
    assert(s.notebookCount === 3 && s.clueText.includes("3 / 3"), "线索计数重复", s);
    await waitFor("window.__santaSleuth.snapshot().mode === 'question'", 3000);
    s = await sSnap();
    assert(s.questionVisible && s.optionCount === 3, "线索找齐后应弹出推理选项", s);
    await wait(380);
    await screenshot(`sleuth-12-${SCENE_SHOTS[scene]}-question`);
    const ans = SCENE_ANSWERS[scene];
    await click(`.sleuth-option[data-option="${ans.wrong}"]`);
    await wait(160);
    s = await sSnap();
    assert(s.mode === "question" && s.hint.length > 0, "答错后应留在本题并给出提示", s);
    await wait(520);
    await click(`.sleuth-option[data-option="${ans.correct}"]`);
    await wait(180);
    s = await sSnap();
    const correctShown = await evaluate(`document.querySelector('.sleuth-option[data-option="${ans.correct}"]').classList.contains('is-correct') && window.__santaSleuth.snapshot().hint.length > 0`);
    assert(s.mode === "question" && correctShown, "答对后应先显示正确反馈", s);
    await waitFor("window.__santaSleuth.snapshot().mode === 'transition' && window.__santaSleuth.snapshot().flashVisible", 2500);
    await waitFor(`window.__santaSleuth.snapshot().mode === 'clues' && window.__santaSleuth.snapshot().scene === ${scene + 1}`, 4000);
    await wait(260);
    s = await sSnap();
    assert(s.hotspotCount === 3 && s.notebookCount === 0 && s.found.every(f => !f), "进入下一站后应重置线索", s);
  }

  // —— 第 5 站：松林公园，绕到大树后面找到圣诞老人 ——
  s = await sSnap();
  assert(s.scene === 4 && s.key === "forest" && s.place.includes("松林"), "未进入第 5 站松林公园", s);
  await wait(350);
  await screenshot("sleuth-20-forest");
  for (let i = 0; i < 3; i++) {
    await click(`.sleuth-spot[data-clue="${i}"]`);
    await wait(180);
  }
  await waitFor("window.__santaSleuth.snapshot().mode === 'question'", 3000);
  s = await sSnap();
  assert(s.questionVisible && s.optionCount === 1, "最终站应只有一个「绕到大树后面」选项", s);
  await wait(350);
  await screenshot("sleuth-21-forest-question");
  await click(".sleuth-option.is-final");
  await wait(500);
  s = await sSnap();
  assert(s.mode === "reveal" && !s.questionVisible, "点击绕到树后应进入发现过场", s);
  await wait(750);
  await screenshot("sleuth-22-reveal-pop");
  await wait(850);
  await screenshot("sleuth-23-reveal-bolt");
  await wait(800);
  await screenshot("sleuth-24-reveal-flash");
  await waitFor("window.__catchSanta.debug.snapshot().mode === 'countdown' || window.__catchSanta.debug.snapshot().mode === 'playing'", 4000);
  const handoff = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    sleuth: document.querySelector('#app').dataset.sleuth,
    sleuthHidden: document.querySelector('#sleuthMode').getAttribute('aria-hidden'),
    sleuthActive: window.__santaSleuth.snapshot().active,
    startPanelVisible: document.querySelector('#runStart').classList.contains('is-visible'),
    countdownText: document.querySelector('#runCountdown').textContent,
  })`);
  assert(handoff.runner === "true" && handoff.sleuth === "false" && handoff.sleuthHidden === "true" && !handoff.sleuthActive, "圣诞老人逃跑后未切进跑酷", handoff);
  assert(!handoff.startPanelVisible, "从推理游戏进入跑酷时不应再停在开始面板", handoff);
  await wait(350);
  await screenshot("sleuth-25-runner-countdown");
  await waitFor("window.__catchSanta.debug.snapshot().mode === 'playing'", 4500);
  await wait(400);
  const runState = await rSnap();
  assert(runState.mode === "playing" && runState.time < 2.5, "跑酷未在倒计时后自动开跑", runState);

  // —— 暂停并退出跑酷，回到圣诞树 ——
  await click("#runPauseBtn");
  await wait(320);
  assert((await rSnap()).mode === "paused", "跑酷暂停失败");
  await click("#runQuitBtn");
  await wait(650);
  const back = await evaluate("({ runner: document.querySelector('#app').dataset.runner, phase: document.querySelector('#app').dataset.phase, mode: window.__catchSanta.debug.snapshot().mode })");
  assert(back.runner === "false" && back.phase === "magic" && back.mode === "closed", "退出跑酷后未回到圣诞树", back);
  await screenshot("sleuth-26-back-tree");

  // —— Esc 关闭推理游戏；再次打开从家里重新开始 ——
  await click("#sleuthBtn");
  await wait(700);
  s = await sSnap();
  assert(s.mode === "intro" && s.scene === 0 && s.introVisible, "再次打开应从开场重新开始", s);
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27, nativeVirtualKeyCode: 27 });
  await wait(500);
  const escClosed = await evaluate("({ sleuth: document.querySelector('#app').dataset.sleuth, active: window.__santaSleuth.snapshot().active })");
  assert(escClosed.sleuth === "false" && !escClosed.active, "Esc 未关闭圣诞寻踪", escClosed);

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
