import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const chromeBinary = process.env.CHROME_BIN || (process.platform === "darwin"
  ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  : "google-chrome");
const harnessUrl = pathToFileURL(
  join(dirname(fileURLToPath(import.meta.url)), "chat-scroll-harness.html"),
);
if (process.argv[2]) harnessUrl.searchParams.set("case", process.argv[2]);
const profileDir = await mkdtemp(join(tmpdir(), "chatty-scroll-test-"));
const chrome = spawn(chromeBinary, [
  "--headless",
  "--disable-gpu",
  "--allow-file-access-from-files",
  "--disable-background-networking",
  "--no-first-run",
  "--remote-debugging-port=0",
  `--user-data-dir=${profileDir}`,
  harnessUrl.href,
], { stdio: ["ignore", "ignore", "pipe"] });

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

let launchError;
chrome.on("error", (error) => { launchError = error; });

async function devtoolsPort() {
  let stderr = "";
  chrome.stderr.setEncoding("utf8");
  chrome.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    if (launchError) throw launchError;
    const match = stderr.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
    if (match) return Number(match[1]);
    if (chrome.exitCode !== null || chrome.signalCode !== null) {
      throw new Error(`Chrome exited before DevTools started (${chrome.exitCode ?? chrome.signalCode})`);
    }
    await delay(25);
  }
  throw new Error("Timed out waiting for Chrome DevTools");
}

async function pageSocket(port) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`);
    const targets = await response.json();
    const page = targets.find((target) => target.type === "page");
    if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    await delay(25);
  }
  throw new Error("Timed out waiting for the harness page");
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url);
    socket.addEventListener("open", () => resolve(socket), { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
}

let nextCommandId = 0;
function command(socket, method, params) {
  return new Promise((resolve, reject) => {
    const id = ++nextCommandId;
    const onMessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id !== id) return;
      socket.removeEventListener("message", onMessage);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    };
    socket.addEventListener("message", onMessage);
    socket.send(JSON.stringify({
      id,
      method,
      params,
    }));
  });
}

async function evaluate(socket, expression) {
  const result = await command(socket, "Runtime.evaluate", { expression, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
}

async function checkBrowserInput(socket) {
  const read = () => evaluate(socket, `(() => {
    const list = document.querySelector('.chatty-list');
    return { top: list.scrollTop, max: list.scrollHeight - list.clientHeight,
      following: document.querySelector('.chatty-jump').hidden };
  })()`);
  const jump = async () => {
    await evaluate(socket, "document.querySelector('.chatty-jump').click()");
    await delay(150);
  };
  const paused = async (label) => {
    await delay(200);
    const state = await read();
    assert.ok(!state.following && state.top < state.max - 1, `${label} did not pause: ${JSON.stringify(state)}`);
  };
  const rect = await evaluate(socket, `(() => {
    const r = document.querySelector('.chatty-list').getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  })()`);
  await command(socket, "Input.dispatchMouseEvent", {
    type: "mouseWheel", x: rect.x + 100, y: rect.y + 100, deltaX: 0, deltaY: -180
  });
  await paused("Wheel");
  await command(socket, "Input.dispatchMouseEvent", {
    type: "mouseWheel", x: rect.x + 100, y: rect.y + 100, deltaX: 0, deltaY: 20000
  });
  await delay(250);
  assert.ok((await read()).following, "Scrolling down to the bottom did not resume live chat");

  await evaluate(socket, "document.querySelector('.chatty-list').focus({ preventScroll: true })");
  for (const type of ["keyDown", "keyUp"]) {
    await command(socket, "Input.dispatchKeyEvent", { type, key: "Home", code: "Home", windowsVirtualKeyCode: 36 });
  }
  await paused("Home key");
  await jump();

  await command(socket, "Input.dispatchMouseEvent", { type: "mouseMoved", x: rect.x + rect.width - 3, y: rect.y + 30 });
  await command(socket, "Input.dispatchMouseEvent", {
    type: "mousePressed", x: rect.x + rect.width - 3, y: rect.y + 30, button: "left", clickCount: 1
  });
  await delay(150);
  await command(socket, "Input.dispatchMouseEvent", {
    type: "mouseReleased", x: rect.x + rect.width - 3, y: rect.y + 30, button: "left", clickCount: 1
  });
  await paused("Native scrollbar");
  await jump();
  assert.ok((await read()).following, "Jump to latest did not resume after scrollbar use");
  console.log("PASS real browser input: wheel, bottom resume, keyboard, scrollbar, and jump to latest");
}

let socket;
try {
  const port = await devtoolsPort();
  socket = await connect(await pageSocket(port));
  const deadline = Date.now() + 8000;
  let result;
  while (Date.now() < deadline) {
    result = await evaluate(
      socket,
      `(() => {
        const node = document.querySelector("#result");
        return { status: node?.dataset.status, text: node?.textContent };
      })()`,
    );
    if (result?.status && result.status !== "pending") break;
    await delay(50);
  }

  assert.equal(result?.status, "pass", result?.text || "Harness did not finish");
  console.log(result.text);
  if (process.argv[2] === "input") await checkBrowserInput(socket);
  if (process.argv[3]) {
    const screenshot = await command(socket, "Page.captureScreenshot", { format: "png" });
    await writeFile(process.argv[3], Buffer.from(screenshot.data, "base64"));
  }
} finally {
  socket?.close();
  if (chrome.pid && chrome.exitCode === null && chrome.signalCode === null) {
    const exited = new Promise((resolve) => chrome.once("exit", resolve));
    chrome.kill("SIGTERM");
    await Promise.race([exited, delay(1000)]);
    if (chrome.exitCode === null && chrome.signalCode === null) {
      chrome.kill("SIGKILL");
      await exited;
    }
  }
  await rm(profileDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
}
