#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { MakeCodeSession } from "./session.js";
import { connectDevice } from "./device.js";

const VERSION = "0.1.0";

const INSTRUCTIONS = `Controls Microsoft MakeCode for the BBC micro:bit (makecode.microbit.org) inside the browser the user already has open (it never launches its own). If a tool reports that no browser is reachable, relay the steps it gives to the user.
Programs are MakeCode TypeScript (the "JavaScript" view), e.g.:
  input.onButtonPressed(Button.A, function () { basic.showIcon(IconNames.Heart) })
  basic.forever(function () { led.toggle(2, 2); basic.pause(500) })
MakeCode converts block-friendly code to blocks. Use list_blocks to see the block APIs (core and loaded extensions) with their signatures.
Workflow: status -> new_project (fresh project) or get_code (read the open one) -> set_code (returns compile errors; fix and retry until errors is empty) -> run_simulator to try it on screen -> flash to put it on the board (asks the user to pick the micro:bit in the browser the first time) or save_hex for a .hex file.
set_code replaces the whole program of the open project: read it with get_code first if it may hold the user's work, or start with new_project.
Hardware kits (robots, NeoPixel strips, sensors...) need their extension: add_extension, then list_blocks with its namespace.`;

const session = new MakeCodeSession();
const server = new McpServer({ name: "microbit-makecode", version: VERSION }, { instructions: INSTRUCTIONS });

type ToolResult = { content: Array<{ type: "text"; text: string } | { type: "image"; data: string; mimeType: string }>; isError?: boolean };

const json = (value: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });

async function run(fn: () => Promise<ToolResult>): Promise<ToolResult> {
  try {
    return await fn();
  } catch (err) {
    return { content: [{ type: "text", text: `Error: ${(err as Error).message}` }], isError: true };
  }
}

const resolvePath = (p: string) => path.resolve(process.cwd(), p);

interface Compiled {
  success: boolean;
  errors: Array<{ file: string; line: number; column: number; message: string }>;
  hex?: string;
  fileName: string;
}
const compile = () => session.call<Compiled>("compile");
const compileReport = (c: Compiled) => ({ success: c.success, errors: c.errors });

const codeSchema = z.string().describe("Complete MakeCode TypeScript program (replaces main.ts)");
const viewSchema = z
  .enum(["blocks", "javascript"])
  .optional()
  .describe("Editor view to show afterwards. Default blocks (falls back to javascript if the code has no block form)");

server.registerTool(
  "status",
  {
    description:
      "Attach to the user's open browser (Chrome/Edge with remote debugging allowed), open the MakeCode micro:bit tab if needed, and report its state: project name, editor view, extensions, simulator, micro:bit connection, open dialogs.",
    inputSchema: {},
  },
  () => run(async () => json({ ...(await session.call<object>("status")), browser: session.attachedTo })),
);

server.registerTool(
  "screenshot",
  { description: "Screenshot of the MakeCode window (blocks, simulator, dialogs).", inputSchema: {} },
  () =>
    run(async () => {
      const page = await session.getPage();
      const data = (await page.screenshot({ type: "jpeg", quality: 70 })).toString("base64");
      return { content: [{ type: "image", data, mimeType: "image/jpeg" }] };
    }),
);

server.registerTool(
  "list_blocks",
  {
    description:
      "Block APIs available in the open project (core plus added extensions) as TypeScript signatures with their block text. Without namespace: namespaces and block counts. With namespace (e.g. basic, input, led, music, radio, pins, or an extension's namespace): its functions.",
    inputSchema: { namespace: z.string().optional().describe("Namespace such as basic, input, led, music, radio, pins, neopixel") },
  },
  ({ namespace }) =>
    run(async () => {
      const result = await session.call<unknown>("listBlocks", namespace ?? null);
      if (Array.isArray(result)) {
        if (!result.length) {
          throw new Error(
            `No blocks in namespace "${namespace}". Call list_blocks without arguments for the namespaces. A just-added extension's blocks appear once the Blocks view has been shown again (set_code with view blocks).`,
          );
        }
        return { content: [{ type: "text", text: result.join("\n") }] };
      }
      return json(result);
    }),
);

server.registerTool(
  "get_code",
  { description: "Read the open project's program as MakeCode TypeScript (blocks are stored as this code).", inputSchema: {} },
  () =>
    run(async () => {
      const { project, view, code } = await session.call<{ project: string; view: string; code: string }>("getCode");
      return { content: [{ type: "text", text: `// project: ${project} (view: ${view})\n${code}` }] };
    }),
);

server.registerTool(
  "set_code",
  {
    description:
      "Replace the open project's whole program with MakeCode TypeScript, show it as blocks, and compile it. Returns compile errors (fix and call again until errors is empty) and whether it converted to blocks. Overwrites the program: call get_code first if it may hold the user's work, or use new_project.",
    inputSchema: { code: codeSchema, view: viewSchema },
  },
  ({ code, view }) =>
    run(async () => {
      const shown = await session.call<object>("setCode", code, view !== "javascript");
      return json({ ...shown, compile: compileReport(await compile()) });
    }),
);

server.registerTool(
  "new_project",
  {
    description: "Create a new MakeCode project (the user's other projects are kept in MakeCode's list), optionally with a program. Returns compile errors when code is given.",
    inputSchema: { name: z.string().min(1).describe("Project name"), code: codeSchema.optional(), view: viewSchema },
  },
  ({ name, code, view }) =>
    run(async () => {
      const created = await session.call<object>("newProject", name, code ?? null, view !== "javascript");
      return json(code != null ? { ...created, compile: compileReport(await compile()) } : created);
    }),
);

server.registerTool(
  "add_extension",
  {
    description:
      "Add a MakeCode extension to the open project: a built-in one (servo, bluetooth, devices, datalogger...), a GitHub repo (owner/repo, e.g. microsoft/pxt-neopixel), or a search term (e.g. maqueen, cutebot). Then use list_blocks with its namespace.",
    inputSchema: { name: z.string().min(1).describe("Built-in extension name, GitHub owner/repo, or search term") },
  },
  ({ name }) => run(async () => json(await session.call<object>("addExtension", name))),
);

server.registerTool(
  "run_simulator",
  { description: "Start MakeCode's on-screen micro:bit simulator with the current program (use screenshot to see it).", inputSchema: {} },
  () => run(async () => json(await session.call<object>("simulator", "start"))),
);

server.registerTool(
  "stop_simulator",
  { description: "Stop the on-screen simulator.", inputSchema: {} },
  () => run(async () => json(await session.call<object>("simulator", "stop"))),
);

server.registerTool(
  "save_hex",
  {
    description: "Compile the program and save the .hex file on this computer. The file can be copied to the MICROBIT drive to flash it, and opened again with open_file (it contains the source).",
    inputSchema: { path: z.string().describe("Destination .hex path (relative to the server's working directory or absolute)") },
  },
  ({ path: target }) =>
    run(async () => {
      const result = await compile();
      if (!result.success || !result.hex) return json({ saved: false, ...compileReport(result) });
      const file = resolvePath(target.toLowerCase().endsWith(".hex") ? target : `${target}.hex`);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, result.hex, "utf8");
      return json({ saved: file, bytes: result.hex.length });
    }),
);

server.registerTool(
  "open_file",
  {
    description: "Open a MakeCode project file from this computer as a new project: .hex (made by MakeCode), .mkcd, .ts or .py.",
    inputSchema: { path: z.string().describe("Path of the file to open") },
  },
  ({ path: source }) =>
    run(async () => {
      const file = resolvePath(source);
      const data = await readFile(file);
      return json(await session.call<object>("importFile", path.basename(file), data.toString("base64")));
    }),
);

server.registerTool(
  "connect_device",
  {
    description:
      "Connect a micro:bit over USB (WebUSB) through MakeCode's pairing dialog. The first time, the user must select the micro:bit in the browser's chooser; later connects reuse it.",
    inputSchema: { timeoutSeconds: z.number().int().min(10).max(300).optional().describe("How long to wait for the connection (default 60)") },
  },
  ({ timeoutSeconds }) => run(async () => json(await connectDevice(session, timeoutSeconds ?? 60))),
);

server.registerTool(
  "flash",
  {
    description:
      "Compile the program and flash it onto the connected micro:bit (replaces the program on the board). Connects first if needed (see connect_device). Returns compile errors instead of flashing when there are any.",
    inputSchema: {},
  },
  () =>
    run(async () => {
      const compiled = await compile();
      if (!compiled.success) return json({ flashed: false, ...compileReport(compiled) });
      let connectedFirst: object | undefined;
      if (!(await session.call<boolean>("isConnected"))) {
        const connection = await connectDevice(session, 60);
        if (!connection.connected) return json({ flashed: false, connection });
        connectedFirst = connection;
      }
      return json({ ...(connectedFirst ? { connectedFirst } : {}), ...(await session.call<object>("flash")) });
    }),
);

const shutdown = async () => {
  await session.close();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.stdin.on("close", shutdown);

await server.connect(new StdioServerTransport());
console.error("microbit-makecode MCP server running on stdio");
