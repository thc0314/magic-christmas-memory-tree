// 抓住圣诞老人 · 跑酷互动自动化测试（CDP + Edge headless，无第三方依赖）
// 运行：node tests/runner.mjs [输出目录]
// 可选环境变量：TEST_URL、W、H、DSF（例如 W=1440 H=900 DSF=1 测桌面端）
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const edge = process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const baseUrl = process.env.TEST_URL || "http://127.0.0.1:4173/";
const outputDir = process.argv[2] || join(tmpdir(), "christmas-runner-test");
const testWidth = Number(process.env.W || 390);
const testHeight = Number(process.env.H || 844);
const testDsf = Number(process.env.DSF || 2);
const isMobile = testWidth < 700;

const debugPort = 9700 + Math.floor(Math.random() * 240);
const profile = await mkdtemp(join(tmpdir(), "christmas-runner-edge-"));
await mkdir(outputDir, { recursive: true });

const browser = spawn(edge, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  "--no-first-run",
  "--disable-features=msEdgeFirstRunExperience",
  "--autoplay-policy=no-user-gesture-required",
  `--remote-debugging-port=${debugPort}`,
  `--user-data-dir=${profile}`,
  "about:blank",
], { stdio: "ignore", windowsHide: true });

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getPageTarget() {
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(response => response.json());
      const page = targets.find(target => target.type === "page");
      if (page) return page;
    } catch { /* 浏览器仍在启动 */ }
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
    exceptions.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  }
});

function send(method, params = {}) {
  const id = ++commandId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function evaluate(expression) {
  const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) {
    throw new Error(`Evaluate failed: ${result.exceptionDetails.exception?.description || result.exceptionDetails.text}`);
  }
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
    await wait(80);
  }
  throw new Error(`Timed out waiting for: ${expression}`);
}
function assert(condition, message, detail) {
  if (!condition) throw new Error(`${message}${detail === undefined ? "" : ` :: ${JSON.stringify(detail)}`}`);
}
const snap = () => evaluate("window.__catchSanta.debug.snapshot()");
const dbg = (method, ...args) => evaluate(`window.__catchSanta.debug[${JSON.stringify(method)}](${args.map(a => JSON.stringify(a)).join(",")})`);

const KEYS = {
  ArrowLeft: { key: "ArrowLeft", code: "ArrowLeft", vk: 37 },
  ArrowUp: { key: "ArrowUp", code: "ArrowUp", vk: 38 },
  ArrowRight: { key: "ArrowRight", code: "ArrowRight", vk: 39 },
  ArrowDown: { key: "ArrowDown", code: "ArrowDown", vk: 40 },
  Space: { key: " ", code: "Space", vk: 32 },
  KeyP: { key: "p", code: "KeyP", vk: 80 },
  Escape: { key: "Escape", code: "Escape", vk: 27 },
  KeyR: { key: "r", code: "KeyR", vk: 82 },
};
async function pressKey(name) {
  const k = KEYS[name] || { key: name, code: `Key${name.toUpperCase()}`, vk: name.toUpperCase().charCodeAt(0) };
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: k.key, code: k.code, windowsVirtualKeyCode: k.vk, nativeVirtualKeyCode: k.vk });
}
async function swipe(x0, y0, x1, y1) {
  await evaluate(`(() => {
    const c = document.querySelector('#runCanvas');
    const fire = (type, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: 41, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true }));
    fire('pointerdown', ${x0}, ${y0});
    fire('pointermove', ${Math.round((x0 + x1) / 2)}, ${Math.round((y0 + y1) / 2)});
    fire('pointermove', ${x1}, ${y1});
    fire('pointerup', ${x1}, ${y1});
  })()`);
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: testWidth, height: testHeight, deviceScaleFactor: testDsf, mobile: isMobile });
  if (isMobile && process.env.TOUCH === "1") {
    await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  }
  await send("Page.navigate", { url: baseUrl });
  // 线上（GitHub Pages）在无头 Edge 里偶发 load 事件被挂起的网络怪癖，这里按 DOM 与模块就绪判断
  await waitFor("document.readyState !== 'loading' && !!document.querySelector('#runnerBtn') && !!window.__catchSanta", 30000);

  // —— 等待强制开场前奏结束，再走完四封祝福进入圣诞树 ——
  await waitFor("document.querySelector('#app').dataset.prelude === 'done'", 35000);
  await wait(900);
  for (let step = 0; step < 5; step++) {
    await evaluate("document.querySelector('#openBtn').click()");
    await wait(180);
  }
  await waitFor("document.querySelector('#app').dataset.phase === 'magic'", 6000);
  // 抓圣诞老人默认上锁，通关圣诞寻踪才解锁（这里用调试接口直接解锁，完整解锁链见 tests/sleuth.mjs）
  await evaluate("window.__magicChristmas.unlockRunner()");
  await wait(1200);

  // —— 入口按钮：可见、文案正确、不溢出底栏 ——
  const entry = await evaluate(`(() => {
    const dock = document.querySelector('.mode-dock').getBoundingClientRect();
    const btn = document.querySelector('#runnerBtn').getBoundingClientRect();
    const style = getComputedStyle(document.querySelector('#runnerBtn'));
    return {
      text: document.querySelector('#runnerBtn').textContent.replace('🔒', '').trim(),
      lockHidden: getComputedStyle(document.querySelector('#runnerLock')).display === 'none',
      inDock: !!document.querySelector('.mode-dock #runnerBtn'),
      inViewport: btn.left >= 0 && btn.right <= innerWidth && btn.top >= 0 && btn.bottom <= innerHeight,
      dockScroll: document.querySelector('.mode-dock').scrollWidth,
      dockClient: document.querySelector('.mode-dock').clientWidth,
      dockLeft: dock.left, dockRight: dock.right,
      visible: style.visibility === 'visible' && Number(style.opacity) > .9,
      bg: style.backgroundImage,
    };
  })()`);
  assert(entry.inDock && entry.text === "抓圣诞老人" && entry.visible, "入口按钮缺失或文案不对", entry);
  assert(entry.inViewport && entry.dockLeft >= 0 && entry.dockRight <= testWidth + .5, "入口按钮溢出手机底栏", entry);
  assert(entry.dockScroll <= entry.dockClient + 1, "底栏内容横向溢出", entry);
  await screenshot("runner-01-tree-entry");

  // —— 打开游戏：开始面板 + 动态预览 ——
  await evaluate("document.querySelector('#runnerBtn').click()");
  await wait(900);
  let s = await snap();
  assert(s.mode === "ready" && s.startVisible, "打开后应进入开始面板", s);
  assert(await evaluate("document.querySelector('#app').dataset.runner === 'true' && document.querySelector('#runnerMode').getAttribute('aria-hidden') === 'false'"), "runner 状态属性未同步");
  const startLayout = await evaluate(`(() => {
    const card = document.querySelector('#runStart .run-card').getBoundingClientRect();
    const btn = document.querySelector('#runStartBtn').getBoundingClientRect();
    const exit = document.querySelector('#runExitBtn').getBoundingClientRect();
    const toast = getComputedStyle(document.querySelector('#toast'));
    return {
      cardIn: card.left >= 0 && card.right <= innerWidth + .5 && card.top >= 0 && card.bottom <= innerHeight + .5,
      btnIn: btn.top >= 0 && btn.bottom <= innerHeight, exitIn: exit.bottom <= innerHeight,
      toastHidden: toast.visibility === 'hidden' || Number(toast.opacity) < .05,
      title: document.querySelector('#runStartTitle').textContent,
      startVisible: document.querySelector('#runStart').classList.contains('is-visible'),
    };
  })()`);
  assert(startLayout.cardIn && startLayout.btnIn && startLayout.exitIn, "开始面板超出视口", startLayout);
  assert(startLayout.toastHidden, "页面旧提示条穿透到游戏层", startLayout);
  assert(startLayout.title === "抓住圣诞老人", "开始面板标题不符", startLayout);
  await waitFor("!document.querySelector('#runStartBtn').classList.contains('is-loading')", 12000);
  await screenshot("runner-02-start");

  // —— 开始追赶 → 倒计时 → 进入跑酷 ——
  await evaluate("document.querySelector('#runStartBtn').click()");
  await wait(650);
  s = await snap();
  assert(s.mode === "countdown" && ["3", "2"].includes(s.countdownText), "倒计时未正常开始", s);
  await screenshot("runner-03-countdown");
  await dbg("skipCountdown");
  await wait(180);
  s = await snap();
  assert(s.mode === "playing" && s.time >= 0 && s.time < 1.5, "倒计时结束后未进入跑酷", s);
  if (isMobile && process.env.TOUCH === "1") {
    await wait(250);
    const touchUi = await evaluate(`({
      hasButtons: !!document.querySelector('.run-touch, #runTouchLeft, #runTouchJump'),
      hint: document.querySelector('#runHint').textContent,
      canvasTouchAction: getComputedStyle(document.querySelector('#runCanvas')).touchAction,
    })`);
    assert(!touchUi.hasButtons, "跑酷界面不应再显示底部虚拟按键", touchUi);
    assert(touchUi.hint.includes("滑动屏幕") && !touchUi.hint.includes("按钮"), "触屏提示文案未更新", touchUi);
    assert(touchUi.canvasTouchAction === "none", "画布未禁用浏览器默认触摸滚动", touchUi);
    await screenshot("runner-03b-touch-playing");
  }

  // —— 真实时间推进（不是只靠调试步进）——
  const t0 = (await snap()).time;
  await wait(1000);
  const t1 = (await snap()).time;
  assert(t1 - t0 > .65 && t1 - t0 < 1.7, "游戏计时没有按真实时间推进", { t0, t1 });

  // —— 键盘操作：换道 / 跳跃 / 翻滚 ——
  await dbg("freeze", true);
  await dbg("clearEntities");
  await pressKey("ArrowLeft");
  await dbg("advance", .3);
  s = await snap();
  assert(s.player.lane === -1 && Math.abs(s.player.x + 1) < .05, "键盘左方向键未换道", s.player);
  await pressKey("ArrowRight");
  await dbg("advance", .3);
  s = await snap();
  assert(s.player.lane === 0, "键盘右方向键未换道", s.player);
  await pressKey("Space");
  s = await dbg("advance", .16);
  assert(s.player.grounded === false && s.player.y > .3, "空格键未触发跳跃", s.player);
  await dbg("advance", .8);
  s = await snap();
  assert(s.player.grounded === true && s.player.y === 0, "跳跃后未落回地面", s.player);
  await pressKey("ArrowDown");
  await wait(40);
  s = await snap();
  assert(s.player.sliding > .2, "下方向键未触发翻滚", s.player);
  await dbg("advance", .9);
  // 轻点画布 = 跳
  await evaluate(`(() => { const c = document.querySelector('#runCanvas'); const fire = (type) => c.dispatchEvent(new PointerEvent(type, { pointerId: 43, clientX: 200, clientY: 420, bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true })); fire('pointerdown'); fire('pointerup'); })()`);
  s = await dbg("advance", .12);
  assert(s.player.grounded === false, "轻点画布未触发跳跃", s.player);
  await dbg("advance", .9);

  // —— 手势滑动：左滑换道 / 上滑跳跃 / 下滑翻滚 ——
  await swipe(200, 440, 130, 440);
  await dbg("advance", .3);
  s = await snap();
  assert(s.player.lane === -1, "左滑未换道", s.player);
  await swipe(150, 440, 230, 440);
  await dbg("advance", .3);
  s = await snap();
  assert(s.player.lane === 0, "右滑未换道", s.player);
  await swipe(200, 440, 200, 360);
  s = await dbg("advance", .14);
  assert(s.player.grounded === false, "上滑未跳跃", s.player);
  await dbg("advance", .9);
  await swipe(200, 440, 200, 520);
  await wait(40);
  s = await snap();
  assert(s.player.sliding > .2, "下滑未翻滚", s.player);
  await dbg("advance", .9);

  // —— 暂停 / 继续（键盘 P 与 Esc）——
  await dbg("clearEntities");
  await pressKey("KeyP");
  await wait(350);
  s = await snap();
  assert(s.mode === "paused" && s.pauseVisible, "P 键未暂停", s);
  await screenshot("runner-04-pause");
  await pressKey("KeyP");
  await wait(150);
  s = await snap();
  assert(s.mode === "playing", "P 键未恢复", s);
  await pressKey("Escape");
  await wait(300);
  s = await snap();
  assert(s.mode === "paused", "Esc 未暂停", s);
  await evaluate("document.querySelector('#runResumeBtn').click()");
  await wait(150);
  s = await snap();
  assert(s.mode === "playing", "继续按钮未恢复", s);

  // —— 物理与判定：跳过矮障碍 / 翻滚过横杆 / 撞高障碍会掉礼物 / ×2 翻倍 ——
  await dbg("freeze", true);
  await dbg("clearEntities");
  await dbg("grantGifts", 40);
  await evaluate("window.__catchSanta.debug.place('low', 0, 9, {variant:'barrier'})");
  await dbg("advance", .22);
  await dbg("action", "jump");
  s = await dbg("advance", .75);
  assert(s.player.invuln === 0 && s.gifts >= 40, "跳过矮障碍失败（不应受伤）", s.player);
  await dbg("clearEntities");
  await evaluate("window.__catchSanta.debug.place('gift', 0, 1.4)");
  s = await dbg("advance", .25);
  assert(s.gifts >= 41, "地面礼物未被收集", s);

  await dbg("clearEntities");
  await evaluate("window.__catchSanta.debug.place('tall', 0, 2.4, {variant:'tower'})");
  s = await dbg("advance", .35);
  assert(s.player.invuln > 0, "撞上高障碍后应进入短暂无敌并扣礼物", s.player);
  assert(s.gifts < 42, "撞击后未扣除礼物", s);
  await dbg("advance", 1.9);

  await dbg("clearEntities");
  await dbg("grantGifts", 60);
  await evaluate("window.__catchSanta.debug.place('high', 0, 7.5, {variant:'garland'})");
  await dbg("advance", .22);
  await dbg("action", "slide");
  s = await dbg("advance", .7);
  assert(s.player.invuln === 0, "翻滚未能通过横杆", s.player);

  // —— 跳上车顶并收集车顶礼物 ——
  await dbg("clearEntities");
  await dbg("grantGifts", 80);
  await evaluate("window.__catchSanta.debug.place('vehicle', 0, 16, {variant:'train', speed: 2.8, gifts: 6})");
  let onRoof = false, roofY = 0;
  for (let i = 0; i < 60; i++) {
    s = await snap();
    const v = s.entities.find(e => e.type === "vehicle");
    if (!v) break;
    if (v.z > 1.6 && v.z < 4.6) await dbg("action", "jump");
    s = await dbg("advance", .04);
    if (s.player.onRoof) { onRoof = true; roofY = s.player.y; break; }
  }
  assert(onRoof && Math.abs(roofY - .92) < .03, "未能跳上列车车顶", { onRoof, roofY, player: s.player });
  s = await dbg("advance", .5);
  await screenshot("runner-05-on-roof");
  assert(s.gifts > 80, "车顶礼物未被收集", { gifts: s.gifts, player: s.player });
  s = await dbg("advance", 1.6);
  assert(s.player.invuln === 0, "在车顶行驶/落地过程中不应受伤", s.player);

  // —— ×2 奖章：12 秒内礼物翻倍 ——
  await dbg("clearEntities");
  s = await dbg("grantGifts", 100);
  await evaluate("window.__catchSanta.debug.place('power', 0, 4)");
  s = await dbg("advance", .4);
  assert(s.x2 > 10 && s.mult === 2, "×2 奖章未生效", s);
  await evaluate("window.__catchSanta.debug.place('gift', 0, 4)");
  s = await dbg("advance", .4);
  assert(s.gifts === 102, "×2 状态下礼物未翻倍", { gifts: s.gifts });
  const x2Ui = await evaluate("({x2Visible: document.querySelector('#runX2').classList.contains('is-visible'), text: document.querySelector('#runX2').textContent})");
  assert(x2Ui.x2Visible, "×2 徽章未显示", x2Ui);

  // —— 礼物分数 600 分才触发圣诞老人累倒；距离与礼物分数成正比 ——
  await evaluate("document.querySelector('#runPauseBtn').click()").catch(() => {});
  await wait(150);
  if ((await snap()).mode === "paused") {
    await evaluate("document.querySelector('#runRestartBtn').click()");
    await wait(120);
    await dbg("skipCountdown");
    await wait(140);
  }
  await dbg("freeze", true);
  // 距离 / 进度条与礼物分数成正比：0 分 360m，300 分 180m，600 分 0m（每 1 分 0.6m）
  s = await dbg("grantGifts", 0);
  assert(s.goal === 600 && s.remaining === 360 && s.hud.chase === "距离圣诞老人 360m", "0 分时距离应为 360m", { goal: s.goal, remaining: s.remaining, chase: s.hud.chase });
  s = await dbg("grantGifts", 300);
  assert(s.gifts === 300 && s.remaining === 180 && s.hud.chase === "距离圣诞老人 180m", "300 分时距离应为 180m（与礼物分数成正比）", { gifts: s.gifts, remaining: s.remaining, chase: s.hud.chase });
  const fill300 = await evaluate("({ fill: parseFloat(document.querySelector('#runChaseFill').style.width), friend: parseFloat(document.querySelector('#runChaseFriend').style.left) })");
  assert(Math.abs(fill300.fill - 50) < .01 && Math.abs(fill300.friend - 50) < .01, "进度条与小人位置应与礼物分数成正比（300/600 = 50%）", fill300);
  const hudScoreUi = await evaluate("({ score: document.querySelector('#runGifts').textContent, goal: document.querySelector('#runGoal').textContent, aria: document.querySelector('#runGiftPill').getAttribute('aria-label') })");
  assert(hudScoreUi.score === "300" && hudScoreUi.goal === "/ 600" && hudScoreUi.aria.includes("600"), "HUD 应显示礼物分数 / 600", hudScoreUi);
  s = await dbg("grantGifts", 0);
  // 快进 179.2 秒：礼物分数不到 600 时不会提前结束
  s = await dbg("botRun", 179.2);
  assert(s.mode === "playing" && s.gifts > 150 && s.gifts < 600, "礼物分数未满 600 分时不应提前抓到圣诞老人", { mode: s.mode, time: s.time, gifts: s.gifts });
  const expectRemain = Math.ceil(360 * (1 - s.gifts / 600));
  assert(s.remaining === expectRemain && s.hud.chase === `距离圣诞老人 ${expectRemain}m`, "距离应与当前礼物分数成正比", { gifts: s.gifts, remaining: s.remaining, expectRemain, chase: s.hud.chase });
  await screenshot("runner-06-late-sprint");
  // 继续收集，直到礼物分数达到 600 → 圣诞老人累倒（结束由分数触发，不是固定 3 分钟）
  let catchGuard = 0;
  while (s.mode === "playing" && catchGuard++ < 40) s = await dbg("botRun", 2);
  assert(s.mode === "catch" || s.mode === "finish", "礼物分数达到 600 后未进入追上圣诞老人的过场", { mode: s.mode, gifts: s.gifts, time: s.time });
  assert(s.gifts === 600 && s.remaining === 0 && s.hud.chase === "追上了！", "礼物分数应停在 600 分、距离归零并显示“追上了！”", { gifts: s.gifts, remaining: s.remaining, chase: s.hud.chase });
  assert(s.time > 180, "这一局用时超过 180 秒，说明结束由礼物分数 600 触发而不是计时", { time: s.time });
  const catchTime = s.time;
  await dbg("setCatchT", 0.1);
  s = await dbg("botRun", 1.3);
  await screenshot("runner-07-catch-fall");
  s = await dbg("botRun", 1.25);
  assert(s.finishShown === 0, "角色还没站到圣诞老人旁边就出现了结束按钮", { catchT: s.catchT, finishShown: s.finishShown });
  await screenshot("runner-08-catch-stand");
  s = await dbg("botRun", 1.25);
  assert(s.mode === "finish" && s.finishShown === 1 && s.finishVisible, "站定后结束面板未出现", s);
  await wait(700);
  const expectClock = `${Math.floor(Math.round(catchTime) / 60)}:${String(Math.round(catchTime) % 60).padStart(2, "0")}`;
  const finishUi = await evaluate(`(() => {
    const panel = document.querySelector('#runFinish').getBoundingClientRect();
    const btn = document.querySelector('#runEndBtn').getBoundingClientRect();
    return {
      endText: document.querySelector('#runEndBtn').textContent.trim(),
      visible: document.querySelector('#runFinish').classList.contains('is-visible'),
      panelIn: panel.left >= 0 && panel.right <= innerWidth + .5 && panel.top >= 0 && panel.bottom <= innerHeight + .5,
      btnIn: btn.top >= 0 && btn.bottom <= innerHeight && btn.left >= 0 && btn.right <= innerWidth,
      btnW: btn.width, btnH: btn.height,
      gifts: document.querySelector('#runFinishGifts').textContent,
      score: document.querySelector('#runFinishScore').textContent,
      time: document.querySelector('#runFinishTime').textContent,
      labels: [...document.querySelectorAll('#runFinish .run-finish-stats em')].map(e => e.textContent),
      activeEl: document.activeElement && document.activeElement.id,
    };
  })()`);
  assert(finishUi.endText === "结束" && finishUi.visible, "结束按钮未出现", finishUi);
  assert(finishUi.panelIn && finishUi.btnIn && finishUi.btnW > 100 && finishUi.btnH >= 40, "结束面板超出视口或按钮过小", finishUi);
  assert(finishUi.gifts === "600" && finishUi.score !== "0", "结算数据异常（礼物分数应为 600）", finishUi);
  assert(finishUi.time === expectClock && /^\d+:\d{2}$/.test(finishUi.time), "结算面板的追上用时应为实际用时", { time: finishUi.time, expectClock, catchTime });
  assert(finishUi.labels[0] === "追上用时" && finishUi.labels[1] === "礼物分数", "结算面板标签应更新为追上用时 / 礼物分数", finishUi.labels);
  await screenshot("runner-09-finish");

  // —— 点击“结束”回到圣诞树 ——
  await evaluate("document.querySelector('#runEndBtn').click()");
  await wait(700);
  const afterEnd = await evaluate(`({
    runner: document.querySelector('#app').dataset.runner,
    ariaHidden: document.querySelector('#runnerMode').getAttribute('aria-hidden'),
    phase: document.querySelector('#app').dataset.phase,
    mode: window.__catchSanta.debug.snapshot().mode,
    toast: document.querySelector('#toast').textContent,
    toastVisible: document.querySelector('#toast').classList.contains('is-visible'),
    activeId: document.activeElement && document.activeElement.id,
  })`);
  assert(afterEnd.runner === "false" && afterEnd.ariaHidden === "true" && afterEnd.phase === "magic" && afterEnd.mode === "closed", "结束按钮未正确退出跑酷", afterEnd);
  assert(afterEnd.toast.includes("抓到圣诞老人") && afterEnd.toastVisible, "结束后的提示语缺失", afterEnd);
  await screenshot("runner-10-back-to-tree");

  // 回到圣诞树后原功能仍正常（展开星系 / 快捷键 R 再次打开）
  await evaluate("document.querySelector('#expandBtn').click()");
  await wait(700);
  const expanded = await evaluate("document.querySelector('#app').dataset.expanded === 'true' && window.__catchSanta.debug.snapshot().mode === 'closed'");
  assert(expanded, "退出跑酷后圣诞树展开功能异常");
  await evaluate("document.querySelector('#expandBtn').click()");
  await wait(500);
  await pressKey("KeyR");
  await wait(700);
  s = await snap();
  assert(s.mode === "ready" && s.startVisible, "回到圣诞树后 R 键无法再次打开跑酷", s);
  await evaluate("document.querySelector('#runExitBtn').click()");
  await wait(500);
  assert((await evaluate("document.querySelector('#app').dataset.runner")) === "false", "返回圣诞树按钮未退出");
  await evaluate("document.querySelector('#soundBtn').click()");
  await wait(200);
  const soundOff = await evaluate("document.querySelector('#soundBtn').getAttribute('aria-pressed')");
  await evaluate("document.querySelector('#soundBtn').click()");
  await wait(200);
  assert(soundOff === "false", "声音开关状态异常", soundOff);

  if (exceptions.length) throw new Error(`Page exceptions: ${exceptions.join("; ")}`);
  console.log("RUNNER_TEST_OK", JSON.stringify({ viewport: [testWidth, testHeight], isMobile, finalMode: s.mode }));
} catch (error) {
  console.error("RUNNER_TEST_FAILED:", error.message || error);
  console.error("exceptions:", JSON.stringify(exceptions.slice(0, 5)));
  try { await screenshot("runner-zz-failure"); } catch { /* ignore */ }
  process.exitCode = 1;
} finally {
  try { await send("Browser.close"); } catch { browser.kill(); }
  socket.close();
}
