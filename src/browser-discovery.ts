import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

/**
 * Finds DevTools endpoints of browsers the user already has open. A Chromium browser
 * whose remote debugging is enabled (chrome://inspect/#remote-debugging in Chrome 144+,
 * or --remote-debugging-port) writes `DevToolsActivePort` into its user data dir:
 * line 1 = port, line 2 = browser websocket path.
 */

export interface Endpoint {
  browser: string;
  url: string;
}

interface BrowserDir {
  browser: string;
  dir: string;
}

function knownDataDirs(): BrowserDir[] {
  const override = process.env.MAKECODE_BROWSER_DATA_DIRS;
  if (override) return override.split(path.delimiter).filter(Boolean).map((dir) => ({ browser: "Browser", dir }));

  const home = os.homedir();
  if (process.platform === "win32") {
    const local = process.env.LOCALAPPDATA ?? path.join(home, "AppData", "Local");
    return [
      { browser: "Chrome", dir: path.join(local, "Google", "Chrome", "User Data") },
      { browser: "Chrome Beta", dir: path.join(local, "Google", "Chrome Beta", "User Data") },
      { browser: "Chrome Canary", dir: path.join(local, "Google", "Chrome SxS", "User Data") },
      { browser: "Edge", dir: path.join(local, "Microsoft", "Edge", "User Data") },
      { browser: "Brave", dir: path.join(local, "BraveSoftware", "Brave-Browser", "User Data") },
      { browser: "Cốc Cốc", dir: path.join(local, "CocCoc", "Browser", "User Data") },
      { browser: "Chromium", dir: path.join(local, "Chromium", "User Data") },
    ];
  }
  if (process.platform === "darwin") {
    const support = path.join(home, "Library", "Application Support");
    return [
      { browser: "Chrome", dir: path.join(support, "Google", "Chrome") },
      { browser: "Chrome Canary", dir: path.join(support, "Google", "Chrome Canary") },
      { browser: "Edge", dir: path.join(support, "Microsoft Edge") },
      { browser: "Brave", dir: path.join(support, "BraveSoftware", "Brave-Browser") },
      { browser: "Chromium", dir: path.join(support, "Chromium") },
    ];
  }
  const config = process.env.XDG_CONFIG_HOME ?? path.join(home, ".config");
  return [
    { browser: "Chrome", dir: path.join(config, "google-chrome") },
    { browser: "Chrome Beta", dir: path.join(config, "google-chrome-beta") },
    { browser: "Edge", dir: path.join(config, "microsoft-edge") },
    { browser: "Brave", dir: path.join(config, "BraveSoftware", "Brave-Browser") },
    { browser: "Chromium", dir: path.join(config, "chromium") },
  ];
}

/** Endpoints advertised by installed browsers, plus the conventional port 9222. May be stale. */
export async function candidateEndpoints(): Promise<Endpoint[]> {
  const found: Endpoint[] = [];
  for (const { browser, dir } of knownDataDirs()) {
    const content = await readFile(path.join(dir, "DevToolsActivePort"), "utf8").catch(() => null);
    if (!content) continue;
    const [port, wsPath] = content.split(/\r?\n/);
    if (/^\d+$/.test(port?.trim() ?? "") && wsPath?.startsWith("/")) found.push({ browser, url: `ws://127.0.0.1:${port.trim()}${wsPath.trim()}` });
  }
  found.push({ browser: "Browser on port 9222", url: "http://127.0.0.1:9222" });
  return found;
}

const PROCESS_NAMES: Record<string, string> = {
  "chrome.exe": "Chrome",
  "msedge.exe": "Edge",
  "brave.exe": "Brave",
  "browser.exe": "Cốc Cốc",
  "firefox.exe": "Firefox",
  "Google Chrome": "Chrome",
  "Microsoft Edge": "Edge",
  "Brave Browser": "Brave",
  chrome: "Chrome",
  "microsoft-edge": "Edge",
  brave: "Brave",
  firefox: "Firefox",
};

/** Names of browsers that currently have a running process (best effort, for error messages). */
export async function runningBrowsers(): Promise<string[]> {
  try {
    const run = promisify(execFile);
    const names =
      process.platform === "win32"
        ? (await run("tasklist", ["/fo", "csv", "/nh"], { windowsHide: true })).stdout.split(/\r?\n/).map((l) => l.split(",")[0]?.replace(/"/g, ""))
        : (await run("ps", ["-A", "-o", "comm="])).stdout.split("\n").map((l) => path.basename(l.trim()));
    return [...new Set(names.map((n) => PROCESS_NAMES[n ?? ""]).filter(Boolean))];
  } catch {
    return [];
  }
}
