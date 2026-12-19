// One-time teacher setup: (1) desktop shortcut "Edge Robot" (own profile + debug port, no Allow prompt),
// (2) registers this MCP server in Claude Desktop's config (merge, with backup), pinned to that port.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = 9333;
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")).name;
const MAP = { "mblock-mcp": ["mblock", "MBLOCK_CDP_URL"], "vincibot-mcp": ["vincibot", "VINCI_CDP_URL"], "microbit-makecode-mcp": ["microbit", "MAKECODE_CDP_URL"] };
const [key, envName] = MAP[pkg] ?? [pkg, "CDP_URL"];

// 1. Edge Robot shortcut
const edge = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles].filter(Boolean).map(p => path.join(p, "Microsoft/Edge/Application/msedge.exe")).find(fs.existsSync);
if (!edge) { console.log("Khong tim thay Microsoft Edge. Hay cai Edge roi chay lai."); process.exit(1); }
const profile = path.join(process.env.LOCALAPPDATA, "EdgeRobot");
const ps = `$s=(New-Object -ComObject WScript.Shell).CreateShortcut([Environment]::GetFolderPath('Desktop')+'\\Edge Robot.lnk');` +
  `$s.TargetPath='${edge}';$s.IconLocation='${edge}';` +
  `$s.Arguments='--remote-debugging-port=${PORT} --user-data-dir="${profile}" https://ide.mblock.cc/ https://vinci.matatastudio.com/ https://makecode.microbit.org/';$s.Save()`;
execFileSync("powershell", ["-NoProfile", "-Command", ps]);
console.log('OK  Da tao icon "Edge Robot" tren Desktop.');

// 2. Claude Desktop config (Store build keeps it under Claude-Data, classic build under %APPDATA%\Claude)
const cands = [];
const data = path.join(process.env.LOCALAPPDATA, "Claude-Data");
if (fs.existsSync(data)) for (const d of fs.readdirSync(data)) cands.push(path.join(data, d, "claude_desktop_config.json"));
cands.push(path.join(process.env.APPDATA, "Claude", "claude_desktop_config.json"));
const file = cands.find(fs.existsSync) ?? cands.at(-1);
let cfg = {};
if (fs.existsSync(file)) { fs.copyFileSync(file, file + ".bak-" + key); cfg = JSON.parse(fs.readFileSync(file, "utf8") || "{}"); }
else fs.mkdirSync(path.dirname(file), { recursive: true });
cfg.mcpServers = { ...(cfg.mcpServers ?? {}), [key]: { command: "node", args: [path.join(dir, "dist", "index.js").replace(/\\/g, "/")], env: { [envName]: `http://127.0.0.1:${PORT}` } } };
fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
console.log("OK  Da them '" + key + "' vao Claude Desktop: " + file);
