/**
 * End-to-end check through the real MCP protocol. Start a throwaway browser first, e.g.
 *   chrome --headless=new --remote-debugging-port=9333 --user-data-dir=<temp dir>
 * then: MAKECODE_CDP_URL=http://127.0.0.1:9333 npm run smoke
 */
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdtemp, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const client = new Client({ name: "smoke", version: "0" });
await client.connect(new StdioClientTransport({ command: "node", args: ["dist/index.js"], env: { ...process.env } as Record<string, string> }));

let failed = 0;
async function call(name: string, args: Record<string, unknown> = {}, check?: (text: string) => string | null) {
  const res: any = await client.callTool({ name, arguments: args }, undefined, { timeout: 180_000 });
  const text = res.content.map((c: any) => (c.type === "text" ? c.text : `[${c.type}]`)).join("\n");
  const problem = res.isError ? "tool error" : check?.(text) ?? null;
  if (problem) failed++;
  console.log(`\n=== ${name} ${problem ? `FAIL (${problem})` : "ok"}\n${text.slice(0, 900)}`);
  return text;
}
const has = (s: string) => (t: string) => (t.includes(s) ? null : `missing ${s}`);

const program = `input.onButtonPressed(Button.A, function () {
    basic.showIcon(IconNames.Heart)
})
basic.forever(function () {
    led.toggle(2, 2)
    basic.pause(500)
})
`;
const dir = await mkdtemp(path.join(os.tmpdir(), "mkmcp-"));

await call("status", {}, has('"ready": true'));
await call("new_project", { name: "Smoke Heart", code: program }, (t) => (t.includes('"view": "blocks"') && t.includes('"success": true') ? null : "not blocks or not compiled"));
await call("get_code", {}, has("IconNames.Heart"));
await call("set_code", { code: 'basic.showStrin("x")\n' }, has("showStrin"));
await call("set_code", { code: "class Foo { x = 1 }\nbasic.showNumber(new Foo().x)\n" }, has('"view": "javascript"'));
await call("set_code", { code: program }, (t) => (t.includes('"view": "blocks"') && t.includes('"errors": []') ? null : "valid program not shown as blocks"));
await call("list_blocks", {}, has("basic"));
await call("list_blocks", { namespace: "basic" }, has("basic.showString"));
await call("add_extension", { name: "neopixel" }, has("neopixel"));
await call("list_blocks", { namespace: "neopixel" }, has("neopixel.create"));
await call("run_simulator", {}, has('"running"'));
await call("stop_simulator", {}, has('"stopped"'));
const hex = path.join(dir, "smoke.hex");
await call("save_hex", { path: hex }, has("saved"));
console.log("hex bytes on disk:", (await stat(hex)).size);
await call("open_file", { path: hex }, has("project"));
await call("get_code", {}, has("IconNames.Heart"));
await call("screenshot");
await call("connect_device", { timeoutSeconds: 10 }, (t) => (t.includes(`"connected": false`) && t.includes("device chooser opened") ? null : "pairing did not reach the device chooser"));
await call("status", {}, has(`"dialogs": []`));

await client.close();
console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
process.exit(failed ? 1 : 0);
