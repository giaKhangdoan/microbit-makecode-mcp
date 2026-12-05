/**
 * Installed into the MakeCode page as `window.__mkmcp`. It is serialized with toString(), so it
 * must be self-contained: no imports, no references to anything outside this function.
 *
 * MakeCode has no public API for a top-level page, so the helper drives the app's own React root
 * component (the "project view") through the same methods the editor's buttons call.
 */
export function installHelper(): void {
  const w = window as any;
  const pxt = w.pxt;
  const MARKERS = ["overrideTypescriptFile", "openBlocks", "openJavaScript", "compile", "newProject", "reloadHeaderAsync", "startSimulator"];
  const isProjectView = (s: any) => !!s && typeof s === "object" && MARKERS.every((m) => typeof s[m] === "function");

  function findProjectView(): any {
    const root = document.getElementById("root");
    if (!root) return null;
    for (const el of [root, ...Array.from(root.querySelectorAll("*"))]) {
      const key = Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
      if (!key) continue;
      for (let f = (el as any)[key]; f; f = f.return) if (isProjectView(f.stateNode)) return f.stateNode;
    }
    return null;
  }

  const pv = findProjectView();
  if (!pv || !pxt?.commands || !pxt?.packetio) {
    throw new Error("MakeCode internals changed: the editor's project view was not found. This version of microbit-makecode-mcp needs an update.");
  }

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const visible = (el: Element) => !!(el as HTMLElement).offsetParent;
  const dialogs = () =>
    Array.from(document.querySelectorAll(".ui.modal"))
      .filter(visible)
      .map((d) => (d as HTMLElement).innerText.replace(/\s+/g, " ").trim())
      .filter(Boolean);
  const mainPkg = () => pv.state.currFile?.epkg ?? pv.editorFile?.epkg ?? null;
  const files = () => {
    const pkg = mainPkg();
    if (pv.state.home || !pkg?.files?.["main.ts"]) {
      throw new Error("No project is open: MakeCode shows its home screen. Call new_project, or ask the user to open a project.");
    }
    return pkg.files;
  };
  const view = () =>
    pv.state.home ? "home" : pv.isBlocksActive() ? "blocks" : pv.isJavaScriptActive() ? "javascript" : pv.isPythonActive() ? "python" : "other";
  const workspace = () => pv.blocksEditor?.editor;
  const greyBlocks = () => (workspace()?.getAllBlocks(false) ?? []).filter((b: any) => /^typescript_/.test(b.type)).length;
  const dependencies = () => Object.keys(mainPkg()?.ksPkg?.config?.dependencies ?? {});
  const message = (m: any): string => (typeof m === "string" ? m : m?.messageText ? `${m.messageText}${m.next ? " " + [].concat(m.next).map(message).join(" ") : ""}` : String(m));

  async function waitFor(cond: () => boolean, ms: number) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (cond()) return true;
      await sleep(200);
    }
    return cond();
  }

  /** Run a compile and capture its result instead of letting MakeCode download or flash it. */
  async function compileOnly() {
    const commands = pxt.commands;
    const original = commands.saveOnlyAsync;
    let result: any = null;
    commands.saveOnlyAsync = async (r: any) => {
      result = r;
    };
    try {
      await pv.compile(true);
    } finally {
      commands.saveOnlyAsync = original;
    }
    if (!result) throw new Error(`MakeCode did not compile the program. Open dialogs: ${JSON.stringify(dialogs())}`);
    const out = pxt.outputName();
    return {
      success: !!result.success,
      errors: (result.diagnostics ?? [])
        .filter((d: any) => d.category === undefined || d.category === 1)
        .map((d: any) => ({ file: d.fileName, line: (d.line ?? 0) + 1, column: (d.column ?? 0) + 1, message: message(d.messageText) })),
      hex: result.outfiles?.[out] as string | undefined,
      fileName: out,
    };
  }

  /** Switch to Blocks; if MakeCode cannot convert the code it asks, and we stay in JavaScript. */
  /** Wait until the editor has stopped loading files for a moment: openBlocks is ignored while it loads. */
  async function settleEditor() {
    const end = Date.now() + 10_000;
    let quietSince = Date.now();
    while (Date.now() < end && Date.now() - quietSince < 800) {
      if (pv.updatingEditorFile) quietSince = Date.now();
      await sleep(100);
    }
  }

  async function openBlocks() {
    // Detect MakeCode's "cannot convert to blocks" dialog through the method that opens it,
    // not its text, so this works in every UI language.
    const text = pv.textEditor;
    const original = text?.showBlockConversionFailedDialog;
    let conversionFailed = false;
    if (typeof original === "function") {
      text.showBlockConversionFailedDialog = function (...a: any[]) {
        conversionFailed = true;
        return original.apply(this, a);
      };
    }
    try {
      const settled = () => (pv.isBlocksActive() && !!workspace()) || conversionFailed;
      for (let attempt = 0; attempt < 4 && !settled(); attempt++) {
        await settleEditor();
        pv.openBlocks();
        await waitFor(settled, attempt === 3 ? 15_000 : 5000);
      }
    } finally {
      if (typeof original === "function") text.showBlockConversionFailedDialog = original;
    }
    if (conversionFailed) {
      // The dialog offers "Discard and go to Blocks" (.cancel) and "Stay in JavaScript" (.positive).
      await waitFor(() => dialogs().length > 0, 3000);
      (document.querySelector(".ui.modal button.positive") as HTMLElement | null)?.click();
      await waitFor(() => dialogs().length === 0, 3000);
      return {
        view: view(),
        converted: false,
        note: "MakeCode could not turn this code into blocks, so the editor shows it as JavaScript. Code with compile errors never converts; error-free code still runs and flashes. If the user needs blocks, use only block APIs (see list_blocks).",
      };
    }
    await sleep(300);
    const grey = greyBlocks();
    return {
      view: view(),
      converted: pv.isBlocksActive(),
      ...(grey ? { greyBlocks: grey, note: `${grey} statement(s) have no block and show as grey JavaScript blocks.` } : {}),
    };
  }

  function simState(): string {
    return ["stopped", "pending", "starting", "running"][pv.state.simState] ?? String(pv.state.simState);
  }

  w.__mkmcp = {
    status() {
      return {
        ready: true,
        url: location.href,
        view: view(),
        project: pv.state.home ? null : pv.state.header?.name ?? null,
        extensions: pv.state.home ? [] : dependencies(),
        simulator: simState(),
        device: { connected: !!pxt.packetio.isConnected(), connecting: !!pxt.packetio.isConnecting?.(), webUsb: !!pxt.usb?.isEnabled },
        dialogs: dialogs(),
      };
    },

    getCode() {
      // Flush pending edits in the blocks/text editor into main.ts first.
      return Promise.resolve(pv.saveFileAsync?.())
        .catch(() => {})
        .then(() => ({ project: pv.state.header?.name, view: view(), code: files()["main.ts"].content as string }));
    },

    async setCode(code: string, toBlocks: boolean) {
      const f = files();
      await Promise.resolve(pv.saveFileAsync?.()).catch(() => {});
      await f["main.ts"].setContentAsync(code);
      if (f["main.blocks"]) await f["main.blocks"].setContentAsync("");
      await pv.reloadHeaderAsync();
      // Let the text editor finish loading the new code: switching to Blocks earlier is ignored.
      const norm = (s: string) => s.replace(/\r\n/g, "\n").trim();
      await waitFor(
        () => !pv.updatingEditorFile && pv.isJavaScriptActive() && norm(pv.textEditor?.editor?.getValue?.() ?? "") === norm(code),
        10_000,
      );
      await sleep(500);
      return toBlocks && f["main.blocks"] ? openBlocks() : { view: view(), converted: false };
    },

    async newProject(name: string, code: string | null, toBlocks: boolean) {
      const before = pv.state.header?.id;
      await pv.newProject({ name, ...(code != null ? { filesOverride: { "main.blocks": "", "main.ts": code } } : {}) });
      await waitFor(() => !!pv.state.header && pv.state.header.id !== before && !pv.state.home, 15_000);
      if (pv.state.header?.id === before) throw new Error(`MakeCode did not create the project. Open dialogs: ${JSON.stringify(dialogs())}`);
      const shown = code != null && toBlocks ? await openBlocks() : { view: view() };
      return { project: pv.state.header.name, ...shown };
    },

    compile: compileOnly,

    async importFile(name: string, base64: string) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const before = pv.state.header?.id;
      pv.importFile(new File([bytes], name));
      const opened = await waitFor(() => !!pv.state.header && pv.state.header.id !== before && !pv.state.home, 20_000);
      if (!opened) throw new Error(`MakeCode did not open ${name}. Open dialogs: ${JSON.stringify(dialogs())}`);
      await sleep(1000);
      return { project: pv.state.header.name, view: view() };
    },

    async addExtension(query: string) {
      const pkg = mainPkg();
      files();
      const bundled = pxt.appTarget.bundledpkgs?.[query];
      let config: any;
      let version: string;
      if (bundled) {
        config = JSON.parse(bundled["pxt.json"]);
        version = "*";
      } else {
        let repo = pxt.github.parseRepoId(query.replace(/^https?:\/\/github\.com\//i, ""));
        if (!repo || !/\//.test(query)) {
          const found = await pxt.github.searchAsync(query, await pxt.packagesConfigAsync());
          if (!found?.length) throw new Error(`No MakeCode extension found for "${query}". Pass a GitHub repo such as microsoft/pxt-neopixel.`);
          repo = pxt.github.parseRepoId(found[0].fullName);
        }
        const latest = await pxt.github.downloadLatestPackageAsync(repo);
        config = latest.config;
        version = latest.version;
      }
      if (dependencies().includes(config.name)) return { added: config.name, note: "Already in the project" };
      const accepted = await pkg.addDependencyAsync(config, version, true);
      if (accepted === false) throw new Error(`MakeCode refused to add ${config.name}. Open dialogs: ${JSON.stringify(dialogs())}`);
      await pv.reloadHeaderAsync();
      if (!(await waitFor(() => dependencies().includes(config.name), 15_000))) {
        throw new Error(`${config.name} was not added to the project. Open dialogs: ${JSON.stringify(dialogs())}`);
      }
      await settleEditor();
      return { added: config.name, version, extensions: dependencies() };
    },

    /** Block-backed APIs from the blocks editor's catalog (core plus loaded extensions). */
    async listBlocks(namespace: string | null) {
      // The catalog is rebuilt while the blocks editor reloads (e.g. after add_extension).
      await settleEditor();
      if (pv.isBlocksActive()) await waitFor(() => !!pv.blocksEditor?.blockInfo?.blocks?.length, 10_000);
      const info = pv.blocksEditor?.blockInfo;
      if (!info?.blocks?.length) throw new Error("The block catalog is not loaded yet: show the Blocks view once (set_code or new_project), then try again.");
      const blocks = info.blocks.filter((s: any) => s.namespace && !s.namespace.startsWith("__") && !s.attributes?.deprecated && !s.attributes?.blockHidden);
      if (!namespace) {
        const counts: Record<string, number> = {};
        for (const s of blocks) counts[s.namespace] = (counts[s.namespace] ?? 0) + 1;
        return { namespaces: counts };
      }
      const lower = namespace.toLowerCase();
      const picked = blocks.filter((s: any) => s.namespace.toLowerCase() === lower || s.namespace.toLowerCase().startsWith(lower + "."));
      return picked.map((s: any) => {
        const params = (s.parameters ?? []).map((p: any) => `${p.name}: ${p.type}${p.default !== undefined ? ` = ${p.default}` : ""}`).join(", ");
        const sig = s.kind === 2 ? `${s.qName}` : `${s.qName}(${params})${s.retType && s.retType !== "void" ? `: ${s.retType}` : ""}`;
        return `${sig}  // block: "${(s.attributes.block ?? "").replace(/\|/g, " ")}"${s.pkg && s.pkg !== "libs/core" ? ` [${s.pkg}]` : ""}`;
      });
    },

    async simulator(action: "start" | "stop") {
      files();
      if (action === "start") {
        await pv.startSimulator({ clickTrigger: true });
        await waitFor(() => pv.state.simState === 3, 15_000);
      } else {
        pv.stopSimulator();
        await waitFor(() => pv.state.simState === 0, 5000);
      }
      return { simulator: simState() };
    },

    isConnected: () => !!pxt.packetio.isConnected(),

    /**
     * Open MakeCode's pairing dialog (not awaited: it resolves only when the dialog closes) and
     * note when it asks the browser for a USB device, so the caller knows "Pair" was pressed.
     */
    pair() {
      files();
      const usb = (navigator as any).usb;
      if (usb && !usb.__mkmcpWrapped) {
        const request = usb.requestDevice.bind(usb);
        usb.requestDevice = (...a: any[]) => {
          w.__mkmcpUsbRequested = true;
          return request(...a);
        };
        usb.__mkmcpWrapped = true;
      }
      w.__mkmcpUsbRequested = false;
      Promise.resolve(pv.pairAsync()).catch(() => {});
    },

    usbRequested: () => !!w.__mkmcpUsbRequested,

    /** Compile and deploy through MakeCode's own pipeline (WebUSB flash when a board is connected). */
    async flash() {
      if (!pxt.packetio.isConnected()) throw new Error("No micro:bit is connected; call connect_device first");
      const commands = pxt.commands;
      const original = commands.deployAsync;
      let outcome: { ok: boolean; error?: string } | null = null;
      commands.deployAsync = async (...a: any[]) => {
        try {
          const r = await original.apply(commands, a);
          outcome = { ok: true };
          return r;
        } catch (err: any) {
          outcome = { ok: false, error: err?.message ?? String(err) };
          throw err;
        }
      };
      try {
        await pv.compile(false);
      } finally {
        commands.deployAsync = original;
      }
      return { flashed: (outcome as any)?.ok ?? false, ...(outcome ?? { error: "MakeCode did not start a deploy" }), dialogs: dialogs() };
    },

    dialogs,
  };
}
