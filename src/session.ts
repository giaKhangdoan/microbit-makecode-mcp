import { chromium, type Browser, type Page } from "playwright";
import { candidateEndpoints, runningBrowsers, type Endpoint } from "./browser-discovery.js";
import { installHelper } from "./page-helper.js";

export const MAKECODE_URL = process.env.MAKECODE_URL ?? "https://makecode.microbit.org/";

const READY_TIMEOUT_MS = 60_000;
/** Chrome asks the user to "Allow" each new remote-debugging client; leave time to click it. */
const CONNECT_TIMEOUT_MS = 60_000;

const ENABLE_STEPS =
  "In that browser open chrome://inspect/#remote-debugging and turn on \"Allow remote debugging for this browser instance\" (Chrome 144 or newer; Edge: edge://inspect/#remote-debugging), then try again and click Allow if the browser asks.";

/**
 * Attaches to a browser the user already has open (never launches one) and works in its
 * MakeCode micro:bit tab, opening one if needed. Set MAKECODE_CDP_URL to pin an endpoint.
 */
export class MakeCodeSession {
  private browser: Browser | null = null;
  private page: Page | null = null;
  private starting: Promise<Page> | null = null;
  private browserName = "";

  async getPage(): Promise<Page> {
    if (this.page && !this.page.isClosed() && this.browser?.isConnected()) {
      await this.ensureHelper(this.page);
      return this.page;
    }
    if (!this.starting) {
      this.starting = this.start().finally(() => {
        this.starting = null;
      });
    }
    return this.starting;
  }

  get attachedTo(): string | null {
    return this.browser?.isConnected() ? `${this.browserName} ${this.browser.version()}` : null;
  }

  /** Call a method of the in-page `window.__mkmcp` helper. */
  async call<T>(method: string, ...args: unknown[]): Promise<T> {
    const page = await this.getPage();
    return page.evaluate(
      async ([m, a]) => {
        const helper = (window as any).__mkmcp;
        if (!helper || typeof helper[m] !== "function") throw new Error(`Unknown helper method ${m}`);
        return helper[m](...a);
      },
      [method, args] as [string, unknown[]],
    ) as Promise<T>;
  }

  /** Drop our connection. The user's browser and tabs stay open: we only detach. */
  async close(): Promise<void> {
    this.page = null;
    this.browser = null;
  }

  private async start(): Promise<Page> {
    const { browser, name } = await this.attach();
    this.browser = browser;
    this.browserName = name;
    browser.on("disconnected", () => {
      if (this.browser === browser) {
        this.browser = null;
        this.page = null;
      }
    });

    const pages = browser.contexts().flatMap((c) => c.pages());
    let page = pages.find((p) => p.url().startsWith(MAKECODE_URL));
    if (!page) {
      const context = browser.contexts()[0];
      if (!context) throw new Error(`Attached to ${name} but it has no open window. Open a browser window and try again.`);
      page = await context.newPage();
      await page.goto(MAKECODE_URL, { waitUntil: "domcontentloaded" });
    }
    page.on("close", () => {
      if (this.page === page) this.page = null;
    });
    this.page = page;
    await this.ensureHelper(page);
    return page;
  }

  private async attach(): Promise<{ browser: Browser; name: string }> {
    const pinned = process.env.MAKECODE_CDP_URL;
    const endpoints: Endpoint[] = pinned ? [{ browser: "Browser", url: pinned }] : await candidateEndpoints();
    const failures: string[] = [];
    for (const ep of endpoints) {
      try {
        const browser = await chromium.connectOverCDP(ep.url, { timeout: CONNECT_TIMEOUT_MS });
        return { browser, name: ep.browser };
      } catch (err) {
        failures.push(`${ep.browser} (${ep.url}): ${(err as Error).message.split("\n")[0]}`);
      }
    }

    if (pinned) throw new Error(`Could not connect to MAKECODE_CDP_URL=${pinned}: ${failures.join("; ")}`);
    const running = await runningBrowsers();
    const chromiumBased = running.filter((b) => b !== "Firefox");
    if (chromiumBased.length === 0) {
      throw new Error(
        running.includes("Firefox")
          ? "Only Firefox is open; this server needs Chrome or Edge (remote debugging and WebUSB). Open Chrome, then: " + ENABLE_STEPS
          : "No browser is open. Ask the user to open Chrome (or Edge). Then: " + ENABLE_STEPS,
      );
    }
    throw new Error(`${chromiumBased.join(", ")} is open but does not accept connections yet. ${ENABLE_STEPS}`);
  }

  /** Wait until MakeCode has loaded (home screen or a project) and install the helper. */
  private async ensureHelper(page: Page): Promise<void> {
    if (await page.evaluate(() => !!(window as any).__mkmcp).catch(() => false)) return;
    await page.waitForFunction(
      () => {
        const w = window as any;
        if (!w.pxt?.commands || !document.getElementById("root")) return false;
        const root = document.getElementById("root")!;
        for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
          const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
          if (!key) continue;
          for (let f = (el as any)[key]; f; f = f.return) {
            const s = f.stateNode;
            if (s && typeof s.overrideTypescriptFile === "function") return !!s.state?.home || !!(s.state?.header && s.state?.currFile);
          }
        }
        return false;
      },
      undefined,
      { timeout: READY_TIMEOUT_MS, polling: 1000 },
    ).catch((err) => {
      throw new Error(`MakeCode did not finish loading in the browser tab (${page.url()}): ${(err as Error).message.split("\n")[0]}`);
    });
    // Evaluate as source text with a `__name` shim: esbuild/tsx (keepNames) wraps nested
    // functions in __name(), which does not exist inside the page.
    await page.evaluate(`(() => { const __name = (f) => f; return (${installHelper.toString()})(); })()`);
  }
}
