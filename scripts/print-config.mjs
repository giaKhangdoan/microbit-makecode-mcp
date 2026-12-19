// Prints the MCP config block to paste into Claude Desktop (path filled in for this folder).
import path from "node:path";
import { fileURLToPath } from "node:url";
const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const entry = path.join(dir, "dist", "index.js").replace(/\\/g, "/");
console.log(JSON.stringify({ mcpServers: { "microbit": { command: "node", args: [entry] } } }, null, 2));
