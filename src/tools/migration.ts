import { z } from "zod";
import { KNOWLEDGE_VERSION } from "../knowledge.js";

// Major breaking changes by Electron version
const breakingChanges: Record<number, Array<{ change: string; migration: string; severity: string }>> = {
  28: [
    {
      change:
        "BrowserWindow.setTrafficLightPosition() / getTrafficLightPosition() removed (replaced by setWindowButtonPosition() / getWindowButtonPosition())",
      migration:
        "Rename method calls from setTrafficLightPosition/getTrafficLightPosition to setWindowButtonPosition/getWindowButtonPosition. The new API accepts `null` to reset to the default position.",
      severity: "MEDIUM",
    },
  ],
  29: [
    {
      change: "webContents.getPrintersAsync() replaces webContents.getPrinters()",
      migration: "Replace synchronous getPrinters() with async getPrintersAsync() and await the result.",
      severity: "LOW",
    },
    {
      change: "ipcRenderer.sendTo() removed",
      migration: "Use MessagePort-based communication between renderers instead of ipcRenderer.sendTo().",
      severity: "MEDIUM",
    },
  ],
  30: [
    {
      change: "webContents.backgroundThrottling default changed to true",
      migration:
        "If your app relies on background processing in renderers, explicitly set backgroundThrottling: false in webPreferences.",
      severity: "LOW",
    },
    {
      change: "BrowserView deprecated",
      migration:
        "Migrate to WebContentsView + BaseWindow. BrowserView is still functional but no longer receiving improvements.",
      severity: "MEDIUM",
    },
  ],
  31: [
    {
      change: "Extended WebContentsView API",
      migration: "If using BrowserView, now is a good time to migrate to WebContentsView which has feature parity.",
      severity: "LOW",
    },
  ],
  32: [
    {
      change: "app.runningUnderARM64Translation renamed to app.runningUnderTranslation",
      migration: "Rename any references from runningUnderARM64Translation to runningUnderTranslation.",
      severity: "LOW",
    },
  ],
  33: [
    {
      change: "macOS 10.15 (Catalina) support dropped",
      migration: "Minimum macOS version is now 11.0 (Big Sur). Update your documentation and CI build targets.",
      severity: "MEDIUM",
    },
    {
      change: "systemPreferences.isInvertedColorScheme() and systemPreferences.isHighContrastColorScheme() removed",
      migration: "Use nativeTheme.shouldUseInvertedColorScheme and nativeTheme.shouldUseHighContrastColors instead.",
      severity: "LOW",
    },
  ],
  34: [
    {
      change: "session.setPermissionCheckHandler callback signature changed",
      migration: "Update permission check handlers to use the new signature with additional parameters.",
      severity: "LOW",
    },
  ],
  35: [
    {
      change: "webRequest filter URLs now strictly validated",
      migration:
        "Ensure all URL patterns in webRequest filters are valid. Invalid patterns now throw instead of silently failing.",
      severity: "LOW",
    },
  ],
  36: [
    {
      change: "File drag events require explicit permission",
      migration: "Add webContents.startDrag() calls with proper file paths and icons for file drag operations.",
      severity: "LOW",
    },
  ],
  37: [
    {
      change: "session.loadExtension() moved to session.extensions.loadExtension()",
      migration: "Update extension loading calls from session.loadExtension() to session.extensions.loadExtension().",
      severity: "LOW",
    },
  ],
  38: [
    {
      change: "macOS 11 (Big Sur) support dropped",
      migration: "Minimum macOS version is now 12.0 (Monterey). Update build targets and documentation.",
      severity: "MEDIUM",
    },
  ],
  39: [
    {
      change: "Popup windows (window.open) are always resizable regardless of parent config",
      migration:
        "If you need non-resizable popups, use setWindowOpenHandler to create custom BrowserWindows instead of window.open().",
      severity: "LOW",
    },
  ],
  40: [
    {
      change: "Renderer-process clipboard access deprecated (will be removed in a future version)",
      migration:
        "Move clipboard operations to the main process and expose them via IPC through the preload bridge. Continued use in the renderer emits deprecation warnings and may break in a future major.",
      severity: "MEDIUM",
    },
  ],
  41: [
    {
      change: "WebContentsView fully replaces BrowserView (BrowserView may be removed in future)",
      migration: "If still using BrowserView, migrate to WebContentsView now. The API is stable and feature-complete.",
      severity: "MEDIUM",
    },
    {
      change: "PDFs no longer create a separate guest WebContents (rendered in-process via out-of-process iframes)",
      migration:
        "Code that detected PDF resources through an extra WebContents must walk the frame tree (WebFrameMain) instead.",
      severity: "LOW",
    },
    {
      change:
        "Cookie 'changed' event causes updated: a new cookie is 'inserted'; identical overwrites are 'inserted-no-change-overwrite'; attribute-only updates are 'inserted-no-value-change-overwrite'",
      migration:
        "Update cookies.on('changed') handlers that switch on `cause` -- a set cookie no longer reports 'explicit' (deletion still does).",
      severity: "LOW",
    },
  ],
  42: [
    {
      change: "macOS notifications use the UNNotification API, which requires a code-signed app",
      migration:
        "Code-sign the app (including dev builds you test notifications with). Unsigned apps get a 'failed' event on the Notification object instead of a shown notification.",
      severity: "MEDIUM",
    },
    {
      change: "Offscreen rendering defaults to a device scale factor of 1.0 (was the primary display's scale factor)",
      migration:
        "Set webPreferences.offscreen.deviceScaleFactor explicitly (e.g. screen.getPrimaryDisplay().scaleFactor) to keep the old frame size.",
      severity: "LOW",
    },
    {
      change:
        "The electron npm package no longer downloads its binary in a postinstall script; it downloads on first run of its bin, and ELECTRON_SKIP_BINARY_DOWNLOAD is no longer supported",
      migration:
        "CI that installs with --ignore-scripts now works; pre-fetch with `npx install-electron --no` where the first run must not hit the network. Replace `npm install --platform=... / --arch=...` with ELECTRON_INSTALL_PLATFORM / ELECTRON_INSTALL_ARCH on the first electron run. Drop ELECTRON_SKIP_BINARY_DOWNLOAD.",
      severity: "MEDIUM",
    },
    {
      change: "session.clearStorageData(options): the options.quotas object is removed (removed upstream in Chromium)",
      migration: "Remove `quotas` from clearStorageData() calls.",
      severity: "LOW",
    },
  ],
  43: [
    {
      change:
        "Frameless windows default to rounded corners on Linux (roundedCorners now supported there, default true)",
      migration: "Pass roundedCorners: false to keep square corners on Linux.",
      severity: "LOW",
    },
    {
      change:
        "Window Controls Overlay follows the native title bar layout on Linux (controls may sit left, right or both)",
      migration:
        "Constrain title bar content with env(titlebar-area-x, 0px) and env(titlebar-area-width, 100%) instead of assuming controls on the right.",
      severity: "LOW",
    },
    {
      change: "NativeImage.toBitmap() / getBitmap() normalize pixel data to sRGB by default",
      migration:
        "Pass the image's original color space in the `colorSpace` option to keep raw pixel values (e.g. Display P3 images on macOS).",
      severity: "LOW",
    },
    {
      change:
        "chrome.scripting.insertCSS() / removeCSS() also reach fallback frames (about:blank, data:) the extension can access",
      migration: "Narrow injection targets, frame IDs or match patterns if you relied on those frames being skipped.",
      severity: "LOW",
    },
    {
      change:
        "dialog.showOpenDialog / showSaveDialog (and the Sync variants) default defaultPath to the Downloads folder; the OS no longer restores the last-used directory",
      migration: "Track the last-used directory yourself and pass it as defaultPath.",
      severity: "LOW",
    },
    {
      change: "The showHiddenFiles dialog property is removed on Linux (still honoured on macOS and Windows)",
      migration: "Drop the Linux expectation; GTK leaves showing hidden files to the user.",
      severity: "LOW",
    },
  ],
  44: [
    {
      change: "macOS 12 (Monterey) support dropped",
      migration: "Minimum macOS version is now 13 (Ventura). Update build targets and documentation.",
      severity: "MEDIUM",
    },
    {
      change: "Windows 32-bit (ia32) and Linux 32-bit ARM (armv7l) builds are no longer published",
      migration:
        "Remove ia32 / armv7l targets from electron-builder / Forge / packager configs; ship x64 and arm64 only. v43 keeps them until its end of life in January 2027.",
      severity: "MEDIUM",
    },
    {
      change: "The clipboard module is removed from renderer processes (deprecated in v40)",
      migration:
        "Use navigator.clipboard in the renderer, or expose narrow clipboard helpers from the preload via contextBridge (never the whole module to untrusted content).",
      severity: "HIGH",
    },
    {
      change:
        "clipboard rearchitected to the W3C Clipboard API: read / write / readText / writeText / has return Promises, has() takes a MIME type, and the format-specific helpers (readHTML, writeImage, readBuffer, readBookmark, availableFormats, ...) and the `type` parameter are removed",
      migration:
        "Await every clipboard call. Replace format helpers with clipboard.read() / write([new ClipboardItem({ [mime]: payload })]) using MIME types (text/html, image/*, text/rtf) or the electron application/* custom formats; use clipboard.selection.* for the Linux selection clipboard.",
      severity: "HIGH",
    },
    {
      change:
        "app 'select-client-certificate' also fires for net-module and utility-process requests, with webContents === null",
      migration:
        "Null-check webContents in the handler. Unhandled, the first matching platform certificate is now used for net requests; call callback() with no argument to continue without one.",
      severity: "LOW",
    },
    {
      change: "ANGLE is statically linked; libEGL / libGLESv2 are no longer shipped",
      migration: "Stop replacing or bundling your own ANGLE libraries; they are no longer loaded.",
      severity: "LOW",
    },
    {
      change:
        "net.request rejects Sec-Fetch-Dest document / frame / iframe / fencedframe unless Sec-Fetch-Mode is navigate",
      migration: "Set Sec-Fetch-Mode: navigate alongside those Sec-Fetch-Dest values.",
      severity: "LOW",
    },
    {
      change: "Unity desktop support removed on Linux: app.isUnityRunning() is gone",
      migration: "Remove app.isUnityRunning() calls; badge counts and progress bars no longer do anything on Linux.",
      severity: "LOW",
    },
    {
      change:
        "app.setLoginItemSettings() drops openAsHidden; getLoginItemSettings() drops openAsHidden, wasOpenedAsHidden and restoreState",
      migration: "Remove those fields; they only worked on macOS 12 and below.",
      severity: "LOW",
    },
  ],
  45: [
    {
      change:
        "Sandboxed preload scripts lose the events / timers / url require shims and the Buffer, setImmediate and clearImmediate globals",
      migration:
        "Use EventTarget, setTimeout / queueMicrotask, URL / URLSearchParams, and Uint8Array / TextEncoder / atob instead, or bundle the polyfill into the preload. require() in a sandboxed preload now only loads electron (and electron/renderer, electron/common). Preloads with sandbox: false are unaffected.",
      severity: "HIGH",
    },
    {
      change:
        "ipcRenderer, webFrame and process in sandboxed preloads use a native EventEmitter; the static events helpers (once, listenerCount, init) are not provided",
      migration:
        "Instance methods are unchanged. Replace events.once(emitter, name) with a Promise around emitter.once().",
      severity: "LOW",
    },
    {
      change:
        "window.open() children of unsandboxed windows run in their own sandboxed process with no opener (window.open() returns null, window.opener is null)",
      migration:
        "If the child must script its opener, opt in from setWindowOpenHandler (overrideBrowserWindowOptions with sandbox: false or nodeIntegration: true); otherwise talk to it over IPC or MessagePorts.",
      severity: "MEDIUM",
    },
    {
      change:
        "Screen, window and tab capture requests reach setPermissionRequestHandler as 'display-capture' (not 'media'); the display-capture Permissions-Policy now also applies to chromeMediaSource getUserMedia calls",
      migration:
        "Grant 'display-capture' in permission handlers that only granted 'media', and add allow=\"display-capture\" to cross-origin iframes that capture the screen.",
      severity: "MEDIUM",
    },
    {
      change: "getUserMedia with chromeMediaSource: 'desktop' rejects WebContents source ids ('Invalid state')",
      migration:
        "Capture a WebContents with chromeMediaSource: 'tab' and webContents.getMediaSourceId(), or use session.setDisplayMediaRequestHandler.",
      severity: "LOW",
    },
    {
      change:
        "Workers created by subframes get Node.js integration only when that frame has it (nodeIntegrationInSubFrames); also backported to 44.3.0, 43.7.0, 42.11.3",
      migration:
        "Create Node-integrated workers from the main frame, or enable nodeIntegrationInSubFrames deliberately.",
      severity: "LOW",
    },
    {
      change:
        "Preload scripts run in chrome-extension:// frames only when top-level or hosted by DevTools; also backported to 44.3.0, 43.7.0, 42.11.3",
      migration:
        "Extension frames embedded in ordinary pages now follow nodeIntegrationInSubFrames like any other subframe.",
      severity: "LOW",
    },
    {
      change:
        "contentTracing.enableHeapProfiling() removed, and contentTracing recordings are always Perfetto protobuf (no JSON)",
      migration:
        "Pass nativeHeapProfiling to contentTracing.startRecording() instead. Open traces in ui.perfetto.dev, or convert with Perfetto's traceconv if you need JSON.",
      severity: "LOW",
    },
    {
      change:
        "fs.open on a file inside an ASAR archive returns a descriptor only Node's fs can read; writable flags fail with EACCES",
      migration:
        "Do not pass ASAR file descriptors to native addons, child_process stdio, net.Socket or http2 respondWithFD -- unpack those files (asarUnpack) instead.",
      severity: "LOW",
    },
    {
      change: "document.requestStorageAccessFor is disabled by default (Chromium is removing it)",
      migration:
        "Temporarily restore with webPreferences.enableBlinkFeatures: 'RequestStorageAccessFor'; plan to drop it.",
      severity: "LOW",
    },
  ],
};

// Deprecated APIs by version they were deprecated.
//
// Entries with `deprecated` < the migration tool's min (28) are intentional:
// `electron_check_deprecated_apis` reports any match it finds in user code
// regardless of the current Electron version, so a caller on v45 who still
// uses `@electron/remote` (deprecated v14) or the `new-window` event
// (deprecated v24) still gets flagged. The `electron_migrate_version` tool
// filters by the v28..v45 range and ignores these older entries, which is
// correct -- you can't migrate FROM v14.
const deprecatedApis: Array<{ api: string; deprecated: number; removed?: number; replacement: string }> = [
  { api: "BrowserView", deprecated: 30, replacement: "WebContentsView + BaseWindow" },
  { api: "ipcRenderer.sendTo()", deprecated: 28, removed: 29, replacement: "MessagePort / MessageChannelMain" },
  { api: "webContents.getPrinters()", deprecated: 28, removed: 29, replacement: "webContents.getPrintersAsync()" },
  {
    api: "systemPreferences.isInvertedColorScheme()",
    deprecated: 32,
    removed: 33,
    replacement: "nativeTheme.shouldUseInvertedColorScheme",
  },
  {
    api: "systemPreferences.isHighContrastColorScheme()",
    deprecated: 32,
    removed: 33,
    replacement: "nativeTheme.shouldUseHighContrastColors",
  },
  { api: "app.runningUnderARM64Translation", deprecated: 31, removed: 32, replacement: "app.runningUnderTranslation" },
  { api: "session.loadExtension()", deprecated: 36, removed: 37, replacement: "session.extensions.loadExtension()" },
  {
    api: "clipboard (renderer process)",
    deprecated: 40,
    removed: 44,
    replacement: "navigator.clipboard, or a narrow contextBridge helper backed by the main-process clipboard",
  },
  {
    api: "clipboard format helpers (readHTML, writeImage, readBuffer, availableFormats, ...)",
    deprecated: 44,
    removed: 44,
    replacement: "await clipboard.read() / clipboard.write([new ClipboardItem({ [mime]: payload })])",
  },
  {
    api: "nativeImage.createFromNamedImage(name, hslShiftArray)",
    deprecated: 42,
    replacement: "nativeImage.createFromNamedImage(name, { hslShift: [...] })",
  },
  { api: "app.isUnityRunning()", deprecated: 44, removed: 44, replacement: "None (Unity support removed on Linux)" },
  {
    api: "contentTracing.enableHeapProfiling()",
    deprecated: 45,
    removed: 45,
    replacement: "contentTracing.startRecording({ nativeHeapProfiling: { ... } })",
  },
  {
    api: "safeStorage synchronous methods (isEncryptionAvailable / encryptString / decryptString)",
    deprecated: 45,
    replacement: "The async safeStorage methods (e.g. decryptStringAsync()); removal is planned for Electron 46",
  },
  { api: "@electron/remote", deprecated: 14, replacement: "Explicit IPC via ipcMain.handle() + ipcRenderer.invoke()" },
  {
    api: "BrowserWindow.setTrafficLightPosition()",
    deprecated: 27,
    removed: 28,
    replacement: "BrowserWindow.setWindowButtonPosition()",
  },
  { api: "new-window event", deprecated: 24, replacement: "webContents.setWindowOpenHandler()" },
];

export const migrationTools = [
  {
    name: "electron_migrate_version",
    description:
      "Generate a migration checklist for upgrading between Electron versions. Lists all breaking changes, deprecated APIs, and required code modifications between the current and target versions.",
    annotations: {
      title: "Migrate Electron version",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: z.object({
      currentVersion: z
        .number()
        .int()
        .min(KNOWLEDGE_VERSION.supportedRange.min)
        .max(KNOWLEDGE_VERSION.supportedRange.max)
        .describe(`Current Electron major version (e.g. ${KNOWLEDGE_VERSION.supportedRange.min})`),
      targetVersion: z
        .number()
        .int()
        .min(KNOWLEDGE_VERSION.supportedRange.min)
        .max(KNOWLEDGE_VERSION.supportedRange.max)
        .describe(`Target Electron major version (e.g. ${KNOWLEDGE_VERSION.supportedRange.max})`),
    }),
    handler: async (input: { currentVersion: number; targetVersion: number }) => {
      if (input.currentVersion >= input.targetVersion) {
        return "Target version must be higher than current version.";
      }

      const sections: string[] = [];
      sections.push(`# Electron Migration: v${input.currentVersion} -> v${input.targetVersion}\n`);

      let totalChanges = 0;
      let mediumOrHighChanges = 0;

      for (let v = input.currentVersion + 1; v <= input.targetVersion; v++) {
        const changes = breakingChanges[v];
        if (changes && changes.length > 0) {
          sections.push(`## v${v} Breaking Changes\n`);
          for (const c of changes) {
            sections.push(`### [${c.severity}] ${c.change}\n\n${c.migration}\n`);
            totalChanges++;
            // HIGH marks changes that break typical apps outright (v44's
            // renderer clipboard removal, v45's sandboxed-preload globals).
            if (c.severity === "MEDIUM" || c.severity === "HIGH") mediumOrHighChanges++;
          }
        }
      }

      // Check deprecated APIs that become removed in the range
      const affectedDeprecations = deprecatedApis.filter((d) => {
        if (d.removed && d.removed > input.currentVersion && d.removed <= input.targetVersion) return true;
        if (d.deprecated > input.currentVersion && d.deprecated <= input.targetVersion) return true;
        return false;
      });

      if (affectedDeprecations.length > 0) {
        sections.push("## Deprecated APIs\n");
        sections.push("| API | Status | Replacement |");
        sections.push("|-----|--------|-------------|");
        for (const d of affectedDeprecations) {
          const status =
            d.removed && d.removed <= input.targetVersion
              ? `Removed in v${d.removed}`
              : `Deprecated in v${d.deprecated}`;
          sections.push(`| \`${d.api}\` | ${status} | ${d.replacement} |`);
        }
        sections.push("");
      }

      // Platform support changes
      const platformChanges: string[] = [];
      if (input.currentVersion < 33 && input.targetVersion >= 33) {
        platformChanges.push("- macOS 10.15 (Catalina) support dropped in v33 -- minimum is now macOS 11 (Big Sur)");
      }
      if (input.currentVersion < 38 && input.targetVersion >= 38) {
        platformChanges.push("- macOS 11 (Big Sur) support dropped in v38 -- minimum is now macOS 12 (Monterey)");
      }
      if (input.currentVersion < 44 && input.targetVersion >= 44) {
        platformChanges.push("- macOS 12 (Monterey) support dropped in v44 -- minimum is now macOS 13 (Ventura)");
        platformChanges.push(
          "- Windows 32-bit (ia32) and Linux 32-bit ARM (armv7l) builds no longer published from v44 -- 64-bit targets only",
        );
      }

      if (platformChanges.length > 0) {
        sections.push(`## Platform Support Changes\n\n${platformChanges.join("\n")}\n`);
      }

      // Summary
      if (totalChanges === 0 && affectedDeprecations.length === 0 && platformChanges.length === 0) {
        sections.push(
          "No breaking changes recorded for this version range. Check the official Electron release notes for any unlisted changes.\n",
        );
      }

      sections.push(
        `---\n\n**Summary:** ${totalChanges} breaking change(s), ${affectedDeprecations.length} deprecated API(s), ${platformChanges.length} platform change(s). ${mediumOrHighChanges > 0 ? `${mediumOrHighChanges} change(s) require significant code updates.` : "Most changes are minor."}`,
      );
      sections.push("\nAlways check the official release notes: https://releases.electronjs.org");

      return sections.join("\n");
    },
  },

  {
    name: "electron_check_deprecated_apis",
    description:
      "Scan code for usage of deprecated or removed Electron APIs. Returns a list of deprecated APIs found with their replacements and the version they were deprecated/removed in.",
    annotations: {
      title: "Check for deprecated APIs",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: z.object({
      code: z.string().max(500_000).describe("Source code to scan for deprecated API usage"),
      electronVersion: z
        .number()
        .int()
        .optional()
        .describe(
          `Current Electron major version to determine what's deprecated (default: ${KNOWLEDGE_VERSION.electronStable})`,
        ),
    }),
    handler: async (input: { code: string; electronVersion?: number }) => {
      const ver = input.electronVersion || KNOWLEDGE_VERSION.electronStable;
      const code = input.code;
      const found: Array<{ api: string; deprecated: number; removed?: number; replacement: string }> = [];

      const patterns: Array<{ pattern: RegExp; api: string }> = [
        {
          pattern: /new\s+BrowserView\s*\(|BrowserView\.fromWebContents|BrowserView\.getAllViews/g,
          api: "BrowserView",
        },
        { pattern: /ipcRenderer\.sendTo\s*\(/g, api: "ipcRenderer.sendTo()" },
        { pattern: /\.getPrinters\s*\(\)/g, api: "webContents.getPrinters()" },
        { pattern: /systemPreferences\.isInvertedColorScheme\s*\(/g, api: "systemPreferences.isInvertedColorScheme()" },
        {
          pattern: /systemPreferences\.isHighContrastColorScheme\s*\(/g,
          api: "systemPreferences.isHighContrastColorScheme()",
        },
        { pattern: /runningUnderARM64Translation/g, api: "app.runningUnderARM64Translation" },
        { pattern: /session\.loadExtension\s*\(/g, api: "session.loadExtension()" },
        { pattern: /require\s*\(\s*['"]@electron\/remote['"]\s*\)/g, api: "@electron/remote" },
        {
          pattern: /setTrafficLightPosition\s*\(|getTrafficLightPosition\s*\(/g,
          api: "BrowserWindow.setTrafficLightPosition()",
        },
        { pattern: /\.on\s*\(\s*['"]new-window['"]/g, api: "new-window event" },
        {
          pattern:
            /clipboard\.(?:readHTML|writeHTML|readImage|writeImage|readRTF|writeRTF|readBookmark|writeBookmark|readBuffer|writeBuffer|readFindText|writeFindText|availableFormats)\s*\(/g,
          api: "clipboard format helpers (readHTML, writeImage, readBuffer, availableFormats, ...)",
        },
        {
          pattern: /createFromNamedImage\s*\([^,()]+,\s*\[/g,
          api: "nativeImage.createFromNamedImage(name, hslShiftArray)",
        },
        { pattern: /\.isUnityRunning\s*\(/g, api: "app.isUnityRunning()" },
        { pattern: /\.enableHeapProfiling\s*\(/g, api: "contentTracing.enableHeapProfiling()" },
        {
          pattern: /safeStorage\.(?:isEncryptionAvailable|encryptString|decryptString)\s*\(/g,
          api: "safeStorage synchronous methods (isEncryptionAvailable / encryptString / decryptString)",
        },
      ];

      for (const { pattern, api } of patterns) {
        if (pattern.test(code)) {
          const entry = deprecatedApis.find((d) => d.api === api);
          // Only report APIs that are deprecated as of the caller's version.
          // A v28 user using session.loadExtension() (deprecated v36) is on
          // a supported API and should not be flagged.
          if (entry && entry.deprecated <= ver) {
            found.push(entry);
          }
        }
      }

      if (found.length === 0) {
        return `# Deprecated API Check: CLEAN\n\nNo deprecated Electron APIs found in the code (checked against Electron v${ver}).`;
      }

      let report = `# Deprecated API Check: ${found.length} ISSUE(S)\n\n`;
      report += "| API | Status | Replacement |\n";
      report += "|-----|--------|-------------|\n";

      for (const f of found) {
        const isRemoved = f.removed && f.removed <= ver;
        const status = isRemoved ? `REMOVED in v${f.removed}` : `Deprecated since v${f.deprecated}`;
        report += `| \`${f.api}\` | ${status} | ${f.replacement} |\n`;
      }

      const removedCount = found.filter((f) => f.removed && f.removed <= ver).length;
      if (removedCount > 0) {
        report += `\n**${removedCount} API(s) have been REMOVED** and will cause runtime errors. These must be fixed before upgrading.\n`;
      }

      return report;
    },
  },
] as const;
