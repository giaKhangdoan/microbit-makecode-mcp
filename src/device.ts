import type { CDPSession, Page } from "playwright";
import type { MakeCodeSession } from "./session.js";

/** How a micro:bit's USB interface names itself in the browser's chooser. */
const MICROBIT_NAME = /micro:?bit|BBC/i;

/**
 * Picks the micro:bit in the browser's WebUSB chooser through CDP's DeviceAccess domain when the
 * browser reports chooser prompts there. Otherwise the user picks the board in the chooser.
 */
async function autoPickDevice(page: Page) {
  let picked: string | null = null;
  let cdp: CDPSession | null = null;
  const onPrompt = (event: { id: string; devices: Array<{ id: string; name: string }> }) => {
    const board = event.devices.find((d) => MICROBIT_NAME.test(d.name));
    if (!board || picked) return; // the event repeats as more devices are found
    picked = board.name;
    cdp?.send("DeviceAccess.selectPrompt", { id: event.id, deviceId: board.id }).catch(() => {
      picked = null;
    });
  };
  try {
    cdp = await page.context().newCDPSession(page);
    await cdp.send("DeviceAccess.enable");
    cdp.on("DeviceAccess.deviceRequestPrompted", onPrompt);
  } catch {
    cdp = null;
  }
  return {
    picked: () => picked,
    async dispose() {
      if (!cdp) return;
      cdp.off("DeviceAccess.deviceRequestPrompted", onPrompt);
      await cdp.send("DeviceAccess.disable").catch(() => {});
      await cdp.detach().catch(() => {});
    },
  };
}

/**
 * Connect a micro:bit over WebUSB through MakeCode's own pairing dialog. The dialog's buttons are
 * clicked with real (trusted) input because WebUSB opens its chooser only on a user gesture.
 */
export async function connectDevice(session: MakeCodeSession, timeoutSeconds: number) {
  const page = await session.getPage();
  if (await session.call<boolean>("isConnected")) return { connected: true, note: "Already connected" };
  const open = await session.call<string[]>("dialogs");
  if (open.length) throw new Error(`A dialog is open in MakeCode: "${open.join(" | ")}". Ask the user to close it, or use the screenshot tool.`);

  await page.bringToFront();
  const picker = await autoPickDevice(page);
  let pairClicked = false;
  try {
    await session.call("pair");
    const deadline = Date.now() + timeoutSeconds * 1000;
    while (Date.now() < deadline) {
      if (await session.call<boolean>("isConnected")) {
        await page.waitForTimeout(500);
        return { connected: true, device: picker.picked() ?? "micro:bit", dialogs: await session.call<string[]>("dialogs") };
      }
      // Step through the pairing dialog ("Next", then "Pair") until it asks the browser for the
      // device; checked by call, not button text, so it works in every UI language.
      if (!pairClicked && (await session.call<boolean>("usbRequested"))) pairClicked = true;
      if (!pairClicked) {
        const button = page.locator(".ui.modal:visible button.primary:visible, .ui.modal:visible button.positive:visible").last();
        if (await button.count()) await button.click({ timeout: 3000 }).catch(() => {});
      }
      await page.waitForTimeout(800);
    }
  } finally {
    await picker.dispose();
  }
  // Close the pairing dialog so it does not block the editor; a later connect opens it again.
  if ((await session.call<string[]>("dialogs")).length) await page.keyboard.press("Escape").catch(() => {});
  return {
    connected: false,
    note: `Not connected after ${timeoutSeconds}s. ${
      pairClicked
        ? "The browser's device chooser opened under the address bar of the MakeCode window: the user must select the micro:bit there and click Connect (only needed the first time; later connects reuse it). Check the USB cable carries data and that no other tab or program uses the board."
        : "MakeCode's pairing dialog did not reach the Pair step; use the screenshot tool to see what it shows."
    } Then call connect_device again.`,
    dialogs: await session.call<string[]>("dialogs"),
  };
}
