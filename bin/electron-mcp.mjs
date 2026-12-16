#!/usr/bin/env node
/**
 * Runtime launcher for @yawlabs/electron-mcp.
 *
 * Prefers the newest usable oam runtime (https://oamjs.org) and falls back to
 * Node. It never serves on an oam older than the floor below.
 *
 *
 * WHY THE FALLBACK COSTS NOTHING
 * npm has already started Node to run this launcher, so falling back is a
 * plain `import()` of the server into THIS process: no extra spawn, no extra
 * startup, byte-identical to invoking dist/index.js directly. Finding the
 * candidates is stat-only, so a machine without oam never pays for a
 * subprocess.
 *
 * WHAT THE OAM PATH COSTS
 * Reaching oam through an npm `bin` means Node boots first, every oam binary
 * found is asked for its version, and then oam boots to serve -- so the
 * launcher is slower than pointing a host at oam directly. Measured on
 * npmjs-mcp (windows-arm64, n=12 medians, spawn to first MCP initialize):
 * oam 116ms, node 172ms, launcher 243ms. It exists for `npx` convenience.
 *
 * For an MCP host config, point straight at oam and skip this file:
 *   { "command": "oam", "args": ["run", "<abs>/dist/index.js"] }
 * or, sandboxed (see THE `--permission` SANDBOX below):
 *   { "command": "oam", "args": ["--permission", "run", "<abs>/dist/index.js"] }
 *
 * WHICH OAM
 * OAM_BIN, when set and usable, is used as given. Otherwise every oam binary
 * discovery can see -- the oam THIS process runs on, if any (see
 * hostOamCandidate), then the installed locations, then PATH -- is asked for
 * its version, and the NEWEST one at or above the floor wins; a tie keeps
 * search order. Taking the first binary found instead let a stale copy early in the
 * search order hide a current one later: with oam 0.9.0 installed in ~/.oam/bin
 * and 0.15.2 on PATH, the launcher bound to 0.9.0 because installed locations
 * are searched first.
 *
 * An OAM_BIN that does not exist, is below the floor, or will not run is always
 * named on stderr, and discovery carries on. It used to stop everything: a typo
 * in OAM_BIN meant Node, with no hint why. Discovered binaries passed over for a
 * newer one, and any Windows oam.cmd/oam.bat shim, are named on stderr only
 * when NO usable oam is found; when one is chosen they go unmentioned.
 *
 * ALREADY RUNNING ON OAM
 * A host can resolve this package's `bin` and launch `oam run <this file>`
 * instead of `node <this file>` -- Yaw MCP does, and so does oam's sidecar
 * regression matrix. When `process.versions.oam` clears the floor, the server
 * is imported into THIS process exactly as the Node fallback is -- no
 * discovery, no `oam --version` probe, no second oam. OAM_BIN is a discovery
 * input, so it is not consulted on that path: the host has already chosen
 * which oam runs.
 *
 * ELECTRON_MCP_SANDBOX=1 still takes the discovery path on such a host,
 * deliberately: `--permission` is a process-level flag that only a FRESH oam
 * can apply, so choosing in-process there would drop the sandbox without a
 * word -- a security downgrade dressed up as an optimisation.
 *
 * A host oam BELOW the floor never serves. It used to, whenever discovery came
 * up empty. It now hands the server off to the newest usable oam, or to Node
 * found on PATH, or exits with an error when there is neither.
 *
 * Every handoff from an oam host PIPES stdio rather than inheriting it. Before
 * 0.9.0 oam treated `stdio: 'inherit'` as `'pipe'`, so an inherited handoff
 * from such a host connected the child to pipes nobody reads: measured with a
 * real oam 0.8.2 host, the MCP handshake never answered. Piping the streams
 * explicitly completes it, to both oam and Node, and is equally correct from a
 * current oam, so the rule does not depend on the host's version. A Node host
 * keeps `inherit`, which hands over the same fds untouched.
 *
 * Discovery asks for a spawn; it does not guarantee one. If it finds no usable
 * oam, or the spawn itself fails, the default ELECTRON_MCP_RUNTIME=auto falls
 * back. A Node host runs the server in-process, and so does an oam host at the
 * floor -- which only reaches discovery for the sandbox -- so under
 * ELECTRON_MCP_SANDBOX=1 that fallback serves WITHOUT `--permission`. The
 * launcher says so on stderr rather than downgrading silently, and
 * ELECTRON_MCP_RUNTIME=oam makes a sandbox that cannot be applied fatal
 * instead. A host below the floor hands off to Node.
 *
 * THE `--permission` SANDBOX (opt-in)
 * `ELECTRON_MCP_SANDBOX=1` runs the server under oam's permission model with
 * NO grants at all. Bare `--permission` denies filesystem, child-process and
 * network access (each throws ERR_ACCESS_DENIED) and hides the environment
 * (process.env reads as empty -- silently, not as an error), and this server
 * needs none of them.
 *
 * Its tools compute in-process over their arguments and embedded Electron
 * knowledge, and return markdown. Outside its test files, `src/` spawns no
 * process, opens no socket, makes no network request, and reads no
 * caller-supplied path. The `node:` import specifiers in the tool modules are
 * text inside the Electron code the tools generate, not imports this process
 * runs. The one filesystem touch, `resolveVersionFromPackageJson` in
 * src/version.ts, exists only on the tsc-only path: the shipped esbuild bundle
 * substitutes `__VERSION__`, so it never runs. The bundle reads no environment
 * variable either. Two tests keep that true rather than asserted:
 * src/bundle-surface.test.ts pins the bundle's built-in imports to exactly
 * `node:process` and `node:module` and its executable code to zero
 * `process.env` reads (the env leg has to be static, since a denied env read
 * does not throw), and src/sandbox.test.ts, wherever a real oam at the floor is
 * installed, calls every tool under bare `--permission` and diffs the results
 * against a plain Node run. Verified by hand as well against oam 0.25.0,
 * through this launcher's own spawn (`--permission run` on the child argv):
 * `--version`, `initialize`, `tools/list` and a `tools/call` answer exactly as
 * they do on Node (every tool is the sandbox test's job), while a one-line
 * `readFileSync` under the same flag is refused with ERR_ACCESS_DENIED. (That
 * refusal reached through the launcher's spawn, not just a script run under
 * `oam --permission`, was measured on oam 0.15.2.)
 *
 * So the value is entirely in what stays denied: a capability this server
 * merely happens not to use today becomes a runtime refusal. It is opt-in
 * because `--permission` is a behaviour change, and a server that gains a
 * legitimate need for a capability should fail in review, not in a user's
 * session. It costs no capability; on a host that already runs this launcher
 * under oam it costs one runtime boot plus a `--version` probe per oam binary
 * discovery finds, because the sandbox needs a fresh oam (see ALREADY RUNNING
 * ON OAM). The launcher in this file does spawn -- those probes and the
 * handoffs -- but that is launcher code running outside the sandbox, not the
 * server.
 *
 * Request the sandbox through the environment variable, not by putting
 * `--permission` on the HOST command (`oam --permission run <this file>`).
 * Under a BARE `--permission` host every process.env read is empty, so
 * ELECTRON_MCP_SANDBOX, ELECTRON_MCP_RUNTIME and OAM_BIN are all inert; the
 * outcome is still safe -- the host's own sandbox covers the in-process
 * server -- but nothing this launcher is told applies. A host that also
 * grants `--allow-env` (and `--allow-child-process`, `--allow-fs-read`) does
 * let these settings through, and then a handoff meets oam's NODE_OPTIONS
 * inheritance: a child started under `--permission` gets the host's
 * `--permission` / `--allow-*` flags appended to its NODE_OPTIONS unless its
 * own argv holds `--permission`, and Node refuses oam-only flags such as
 * `--allow-env=` there (first measured on oam 0.18.0; re-measured on 0.25.0 /
 * Node 26.15.0: exit 9, nothing served). So a Node handoff from such a host carries `--permission`
 * on Node's own argv (Node's permission model, no grants, which this server
 * needs none of -- measured: `node --permission dist/index.js` answers
 * `initialize` and a `tools/call`) and says so on stderr; and every Node
 * child, plus the sandboxed oam spawn, gets an env copy whose NODE_OPTIONS
 * has the inherited `--permission` / `--allow-*` tokens removed (see
 * childEnvWithoutPermissionFlags). A plain, unsandboxed oam spawn keeps
 * NODE_OPTIONS as it is, so it still inherits the host's grants.
 *
 * When the sandbox IS applied the launcher prints no line about it (it may
 * still mention an unusable OAM_BIN it passed over). Every path that serves
 * WITHOUT it after it was asked for prints a line that contains
 * `runs WITHOUT --permission`, plus how to get it applied. To make silence mean
 * success, pair it with ELECTRON_MCP_RUNTIME=oam, which turns an unapplied
 * sandbox into a startup failure. To confirm from a shell:
 *   ELECTRON_MCP_SANDBOX=1 ELECTRON_MCP_RUNTIME=oam electron-mcp --version
 * The version on stdout, exit 0 and no `WITHOUT --permission` line means the
 * sandboxed oam served it.
 *
 * MINIMUM OAM VERSION
 * The latest oam release, 0.25.0 -- bump OAM_MIN when oam ships a newer one.
 * Only the current oam is used and verified; an older one is handed off or
 * falls back to Node. Below 0.9.0 `child_process.execFile` ran its arguments
 * through a SHELL, `exec` accepted `timeout` and ignored it, `spawnSync`
 * truncated at `maxBuffer` while reporting success, and
 * `stdio: 'inherit'`/`'ignore'` both behaved as `'pipe'`. The server itself
 * spawns nothing (the only `child_process` imports in `src/` are in test
 * files), so those could not reach it; the floor is about serving only on the
 * oam release every @yawlabs/*-mcp launcher is verified on. The launcher's own
 * handoff from an old oam host does meet the `inherit` bug, which is why that
 * handoff pipes.
 *
 * SELECTION
 *   ELECTRON_MCP_RUNTIME=auto   newest usable oam, else Node (default)
 *   ELECTRON_MCP_RUNTIME=oam    newest usable oam, else exit with an error
 *                               (already running on oam at the floor satisfies
 *                               it, unless ELECTRON_MCP_SANDBOX=1 needs a
 *                               fresh one)
 *   ELECTRON_MCP_RUNTIME=node   Node: in THIS process on Node, handed off to
 *                               Node on PATH when THIS process is oam
 *   ELECTRON_MCP_SANDBOX=1      spawn oam under --permission (see above); not
 *                               applied under ELECTRON_MCP_RUNTIME=node, and
 *                               the launcher says so
 *   OAM_BIN=/path/to/oam        use this oam when it is usable, before discovery
 *   OAM_INSTALL_DIR=/dir        oam's install target; <dir>/oam is searched
 *                               first by discovery
 * Both values are case-insensitive and trimmed. A runtime value other than
 * auto / oam / node is treated as auto and named on stderr. A sandbox value of
 * 1 / true / yes / on enables it, 0 / false / no / off (or unset) disables it,
 * and anything else is treated as off and named on stderr. Neither is ever a
 * silent no-op: the fail-closed pairing (sandbox on + RUNTIME=oam) must not
 * fall open on a typo.
 */

import { execFileSync, spawn } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { constants, homedir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";

/** Oldest oam this launcher will run on. See MINIMUM OAM VERSION above. */
const OAM_MIN = [0, 25, 0];

/**
 * Bound on each `oam --version` probe. A healthy oam answers in milliseconds;
 * the bound only exists so a wedged binary on PATH cannot hang the launch.
 */
const VERSION_PROBE_TIMEOUT_MS = 5_000;

// Two forms, deliberately. `import()` on Windows REJECTS a bare `C:\...` path
// with ERR_UNSUPPORTED_ESM_URL_SCHEME (it reads `c:` as a protocol), so the
// in-process fallback must use the file:// URL. spawn() needs a real path.
const SERVER_URL = new URL("../dist/index.js", import.meta.url);
const SERVER_ENTRY = fileURLToPath(SERVER_URL);
const isWin = process.platform === "win32";
const exe = isWin ? "oam.exe" : "oam";

/** Identity for de-duplicating paths: resolved, and case-folded on Windows. */
function pathKey(p) {
  let key = p;
  try {
    key = realpathSync(p);
  } catch {
    // Unresolvable: fall back to the literal path.
  }
  return isWin ? key.toLowerCase() : key;
}

/**
 * Every oam binary discovery can see, in search order, de-duplicated. Stat-only,
 * never a subprocess.
 *
 * Installed locations come BEFORE PATH, so when two binaries report the same
 * version the installed copy wins the tie -- a dev build on PATH is replaced
 * underneath running processes by cargo. Both forms are checked on Windows: the
 * installer defaults to %LOCALAPPDATA%\oam\bin there, but oam's docs name
 * ~/.oam/bin first and OAM_INSTALL_DIR can pick either.
 *
 * OAM_INSTALL_DIR, when set, is searched FIRST: it is the installer's target
 * directory itself (oam docs/cli-reference.md -- `$OAM_INSTALL_DIR/oam`, no
 * `bin` appended), and `oam self-update` updates an oam there in place, so an
 * oam installed to a custom directory and not on PATH is still found.
 *
 * Windows: `.exe` ONLY -- deliberately narrower than PATHEXT. Node refuses to
 * run a .cmd/.bat through execFile/spawn without `shell: true` (EINVAL, and for
 * spawn it throws SYNCHRONOUSLY rather than emitting 'error'), so walking the
 * full PATHEXT list would hand back a path this launcher cannot execute. A
 * skipped shim is named on stderr when no usable oam is found -- see
 * findOamShim.
 */
function discoverOamPaths() {
  const installed = [join(homedir(), ".oam", "bin", exe)];
  if (isWin) {
    installed.unshift(join(process.env.LOCALAPPDATA ?? join(homedir(), "AppData", "Local"), "oam", "bin", exe));
  }
  if (process.env.OAM_INSTALL_DIR) installed.unshift(join(process.env.OAM_INSTALL_DIR, exe));
  const onPath = (process.env.PATH ?? "")
    .split(delimiter)
    .filter(Boolean)
    .map((dir) => join(dir, exe));
  const seen = new Set();
  const found = [];
  for (const candidate of [...installed, ...onPath]) {
    if (!existsSync(candidate)) continue;
    const key = pathKey(candidate);
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(candidate);
  }
  return found;
}

/**
 * Version text -> [major, minor, patch], or null when it holds no version.
 * A pre-release suffix (0.9.0-rc.1) truncates to its base version.
 *
 * Shared by the two places a version is read -- a discovered binary's
 * `oam --version` output ("oam 0.15.1") and the host's own
 * `process.versions.oam` ("0.15.1") -- so they cannot disagree about what a
 * version string means, or which floor it has to clear.
 */
function parseVersion(text) {
  const m = /(\d+)\.(\d+)\.(\d+)/.exec(text);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** `oam --version` -> [major, minor, patch], or null when it cannot be read. */
function oamVersion(cmd) {
  try {
    const out = execFileSync(cmd, ["--version"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: VERSION_PROBE_TIMEOUT_MS,
      windowsHide: true,
    });
    return parseVersion(out);
  } catch {
    // Not executable, wrong arch, wedged, or deleted since the stat. Caller degrades.
    return null;
  }
}

/** True when `v` is at least `min`, comparing major/minor/patch in order. */
function atLeast(v, min) {
  if (!v) return false;
  for (let i = 0; i < min.length; i++) {
    if (v[i] > min[i]) return true;
    if (v[i] < min[i]) return false;
  }
  return true;
}

/**
 * The newest candidate at or above the floor, or null. `candidates` is
 * `{ path, version }[]` in search order, `version` null when unreadable.
 * Strictly-greater replaces, so a tie keeps the earlier candidate.
 *
 * Pure on purpose, like runtimePlan: the choice is testable without binaries.
 */
function pickNewest(candidates) {
  let best = null;
  for (const candidate of candidates) {
    if (!atLeast(candidate.version, OAM_MIN)) continue;
    if (!best || !atLeast(best.version, candidate.version)) best = candidate;
  }
  return best;
}

/**
 * Where the server runs, decided BEFORE any discovery:
 *   "in-process"   import it into THIS process
 *   "discover"     choose an oam and spawn it, or fall back (see fallBack)
 *   "handoff-node" hand it off to Node on PATH: THIS process is an oam and
 *                  ELECTRON_MCP_RUNTIME=node asked for Node
 *
 * `hostOam` is `process.versions.oam`: oam's own key, absent on Node. An oam
 * host whose version cannot be read is treated as below the floor -- it never
 * proved it is a supported oam. `sandbox` is whether a spawn would carry flags
 * only a fresh oam can apply; see ALREADY RUNNING ON OAM above for why that
 * alone forces the discovery path, and why discovery can still end in-process
 * without those flags. Under `node` it is moot: Node has no `--permission` to
 * apply. The floor is OAM_MIN itself, not a parameter, so a host oam and a
 * discovered one can never be held to different minimums.
 *
 * Pure on purpose: every input is passed in, so the whole decision is testable
 * without booting a runtime.
 */
function runtimePlan({ mode, hostOam, sandbox }) {
  const onOam = hostOam !== undefined;
  if (mode === "node") return onOam ? "handoff-node" : "in-process";
  if (sandbox) return "discover";
  return atLeast(parseVersion(hostOam ?? ""), OAM_MIN) ? "in-process" : "discover";
}

/**
 * Whether a fallback may serve in THIS process: on Node, or on an oam host at
 * the floor. The only host at the floor that ever reaches a fallback is one
 * that took the discovery path for ELECTRON_MCP_SANDBOX=1, and it serves
 * without `--permission`, as it always has. A host below the floor never
 * serves.
 *
 * Pure on purpose, like runtimePlan.
 */
function fallbackInProcess(hostOam) {
  return hostOam === undefined || atLeast(parseVersion(hostOam), OAM_MIN);
}

/**
 * How ELECTRON_MCP_SANDBOX reads: "on", "off", or "unrecognised" (set to
 * something that is neither). Case-insensitive, whitespace-trimmed, because a
 * security opt-in that fails OPEN on `true`, `Yes` or a trailing space -- with
 * nothing on stderr -- is the silent downgrade this launcher promises never to
 * make. An unrecognised value is treated as off AND named on stderr (see the
 * top-level `sandboxSetting` check below), never quietly honoured or quietly
 * ignored.
 *
 * Pure on purpose, like runtimePlan: the accepted spellings are testable
 * without booting anything.
 */
function parseSandboxSetting(value) {
  if (value === undefined) return "off";
  const v = value.trim().toLowerCase();
  if (v === "" || v === "0" || v === "false" || v === "no" || v === "off") return "off";
  if (v === "1" || v === "true" || v === "yes" || v === "on") return "on";
  return "unrecognised";
}

/**
 * How ELECTRON_MCP_RUNTIME reads: `{ mode, recognised }`. Trimmed and
 * case-insensitive; anything but auto / oam / node is `auto` with
 * `recognised: false`, which the caller names on stderr. Silence here would
 * let the fail-closed pairing (sandbox on + RUNTIME=oam) fall open on
 * `"oam "` -- the same class of downgrade parseSandboxSetting exists to stop.
 *
 * Pure on purpose, like parseSandboxSetting.
 */
function parseRuntimeSetting(value) {
  const v = (value ?? "").trim().toLowerCase();
  // Unset and empty both mean the default, as they do for the sandbox value.
  const mode = v === "" ? "auto" : v;
  if (mode === "auto" || mode === "oam" || mode === "node") return { mode, recognised: true };
  return { mode: "auto", recognised: false };
}

/**
 * The `--permission` grant list, or [] when the sandbox is not requested.
 *
 * These are oam's PROCESS-level flags: they belong before the `run` subcommand,
 * not after it. `oam run --permission file.js` is rejected outright, which is a
 * good failure but only because it is loud -- ordering here is load-bearing.
 *
 * There is no `--allow-*` at all. This server reads no file, spawns no
 * process, opens no socket and reads no environment variable (see THE
 * `--permission` SANDBOX above), so every grant is omitted rather than emitted
 * empty: under `--permission` an absent `--allow-fs-read` already denies
 * everything, and `--allow-fs-read=` would state the same thing in a form that
 * reads like an oversight.
 */
function sandboxFlags(setting) {
  return setting === "on" ? ["--permission"] : [];
}

/**
 * NODE_OPTIONS split the way oam splits it (crates/oam_cli split_node_options):
 * on whitespace, with single and double quotes grouping. Each token keeps its
 * `raw` text, quotes included, so the kept ones can be joined back unchanged,
 * and its unquoted `bare` text, which is what the flag tests look at. A plain
 * whitespace split would cut `--allow-fs-read="C:\Program Files\x"` in two and
 * leave a dangling `Files\x"` with an unbalanced quote behind.
 */
function splitNodeOptions(value) {
  const tokens = [];
  let raw = "";
  let bare = "";
  let quote = null;
  for (const ch of `${value}`) {
    if (quote) {
      raw += ch;
      if (ch === quote) quote = null;
      else bare += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      raw += ch;
    } else if (/\s/.test(ch)) {
      if (raw) tokens.push({ raw, bare });
      raw = "";
      bare = "";
    } else {
      raw += ch;
      bare += ch;
    }
  }
  if (raw) tokens.push({ raw, bare });
  return tokens;
}

/**
 * NODE_OPTIONS with every `--permission` / `--allow-*` token removed, or
 * undefined when nothing is left. oam appends a `--permission` host's
 * permission flags to a child's NODE_OPTIONS (see THE `--permission` SANDBOX),
 * and the value can also arrive already carrying them from a grandparent. Node
 * exits 9 on oam-only spellings there (`--allow-env=`, `--allow-net=`), and a
 * sandboxed oam child would read inherited grants back out of it -- re-measured
 * on oam 0.25.0: `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission`
 * reads the filesystem, and since 0.19.1 repeated grants accumulate, so an
 * inherited `--allow-fs-read=` widens an argv grant instead of being replaced
 * by it. Tokens are split as oam splits them (splitNodeOptions).
 *
 * Pure on purpose, like runtimePlan.
 */
function stripPermissionFlags(nodeOptions) {
  if (nodeOptions === undefined) return undefined;
  const kept = splitNodeOptions(nodeOptions)
    .filter(({ bare }) => bare !== "--permission" && !bare.startsWith("--allow-"))
    .map(({ raw }) => raw);
  return kept.length > 0 ? kept.join(" ") : undefined;
}

/**
 * Whether THIS process is an oam running under its permission model: the flag
 * on its own argv (process.execArgv), or inherited through NODE_OPTIONS, which
 * oam reads but does not list in execArgv (re-measured on 0.25.0). oam has no
 * `process.permission`. On Node it is always false -- a Node host's own
 * `--permission` is Node's business, and Node does not append to NODE_OPTIONS
 * an oam flag Node would then refuse.
 */
function hostUnderPermission() {
  if (process.versions.oam === undefined) return false;
  if ((process.execArgv ?? []).includes("--permission")) return true;
  return splitNodeOptions(process.env.NODE_OPTIONS ?? "").some(({ bare }) => bare === "--permission");
}

/**
 * A copy of process.env whose NODE_OPTIONS has the permission flags removed
 * (see stripPermissionFlags). Used for every Node child and for the sandboxed
 * oam spawn, whose own argv carries the only `--permission` it should have.
 * Never for a plain oam spawn, which inherits the host's grants by design.
 */
function childEnvWithoutPermissionFlags() {
  const env = { ...process.env };
  const stripped = stripPermissionFlags(env.NODE_OPTIONS);
  if (stripped === undefined) delete env.NODE_OPTIONS;
  else env.NODE_OPTIONS = stripped;
  return env;
}

/**
 * Write a diagnostic to stderr synchronously, so a following process.exit
 * cannot truncate it.
 *
 * Not a bare writeSync: that call can short-write (it returns a byte count) and
 * on macOS it can throw EAGAIN, because Node makes a piped stderr non-blocking
 * there rather than blocking the write. Loop over the remaining bytes, and if
 * stderr turns out to be unusable give up quietly -- failing to print a
 * diagnostic is not worth crashing a stdio server over.
 */
async function errSync(message) {
  const { writeSync } = await import("node:fs");
  const buf = Buffer.from(message);
  let off = 0;
  for (let attempts = 0; off < buf.length && attempts < 1000; attempts++) {
    try {
      off += writeSync(2, buf, off, buf.length - off);
    } catch (err) {
      if (err?.code !== "EAGAIN") return;
      // Pipe is full and the reader has not drained yet -- retry.
    }
  }
}

/**
 * An oam-named .cmd/.bat on PATH: a real install in a shape this launcher
 * cannot spawn. When no usable oam is found it is named on stderr rather than
 * ignored, because "no oam binary was found" reads as "install oam" -- the one
 * thing that will not help. When a usable oam IS found the shim goes
 * unmentioned. Windows only; there is no such shim concept on POSIX.
 */
function findOamShim() {
  if (!isWin) return null;
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    for (const ext of [".cmd", ".bat"]) {
      const candidate = join(dir, `oam${ext}`);
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

/** A Node binary on PATH, or null. Stat-only; used only when THIS process is oam. */
function findNodeOnPath() {
  const name = isWin ? "node.exe" : "node";
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, name);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

/**
 * Why a candidate was passed over, for stderr.
 *
 * Two different causes, and they need different remedies. A null `version` is
 * NOT "old": oamVersion returns null when the binary could not be run at all
 * (not executable, wrong arch, wedged, deleted between the stat and the probe)
 * or when its --version output did not parse. Telling that user to
 * `oam self-update` sends them after the one cause it definitely is not, so the
 * wording splits here, and so does the remedy in `remedyFor`.
 */
function unusableReason(path, version, label = path) {
  const min = OAM_MIN.join(".");
  return version
    ? `${label} is oam ${version.join(".")}, older than ${min}`
    : `${label} could not be run, or did not report a version this launcher understands`;
}

/**
 * What would get a usable oam, one clause per cause that was actually seen
 * (ported from ssh-mcp's remedyFor). Lower-case clauses with no final
 * punctuation, so the caller can print them as lines or splice them into a
 * sentence:
 *   passedOver     the `version` of every existing binary rejected (OAM_BIN
 *                  included): a readable one is outdated -> `oam self-update`;
 *                  a null one could not be run -> check the binary
 *   overrideMissing  OAM_BIN names a path that does not exist
 *   failedToStart  the path of a chosen oam whose spawn failed
 *   shim           an oam.cmd/.bat was found (its own note names the remedy)
 * Only when nothing was found at all is installing from oamjs.org the advice
 * -- and not even then on a Linux that is not x64: oam publishes darwin
 * arm64/x64, windows arm64/x64 and linux x64 (checked against the v0.25.0
 * release assets), so on an arm64 Linux box "install" is an impossible remedy.
 *
 * Pure on purpose, like runtimePlan: platform and arch are parameters.
 */
function remedyFor({ passedOver = [], overrideMissing = false, failedToStart = null, shim = null }, platform, arch) {
  const min = OAM_MIN.join(".");
  const clauses = [];
  if (failedToStart) clauses.push(`check that the oam at ${failedToStart} can be started, or set OAM_BIN=/path/to/oam`);
  if (passedOver.some((v) => v !== null)) clauses.push(`run \`oam self-update\` to get oam ${min} or newer`);
  if (passedOver.some((v) => v === null)) clauses.push("check that the oam found is an executable oam binary for this platform");
  if (overrideMissing) clauses.push("point OAM_BIN at an existing oam binary, or unset it");
  if (clauses.length === 0 && !shim) {
    clauses.push(
      platform === "linux" && arch !== "x64"
        ? `oam publishes no build for linux-${arch}, so there is nothing to install here; set OAM_BIN=/path/to/oam if you built one yourself`
        : `install oam (${min} or newer) from https://oamjs.org, or set OAM_BIN=/path/to/oam`,
    );
  }
  return clauses;
}

/** "run x" -> "Run x." for a remedy printed as its own line. */
function remedyLine(clause) {
  return `${clause[0].toUpperCase()}${clause.slice(1)}.\n`;
}

/**
 * The oam THIS process runs on, as a spawn candidate -- or null on Node.
 *
 * A host that launches `oam run <this file>` from an oam that is not on PATH
 * and not in an installed location (Yaw MCP ships its own, inside the app)
 * is the most common way to reach discovery from an oam host at all: the
 * sandbox needs a fresh oam, and the one binary guaranteed to exist is the
 * host's own. Without this, such a host reported "no usable oam was found"
 * while being one.
 *
 * The binary must report the version the host says it is. A wrapper or shim
 * on execPath, or a Node posing as oam (this launcher's own tests preload
 * `process.versions.oam` onto Node), is not an oam that can spawn a child, and
 * the one `--version` probe tells them apart.
 */
function hostOamCandidate() {
  if (process.versions.oam === undefined) return null;
  const version = oamVersion(process.execPath);
  const claimed = parseVersion(process.versions.oam);
  if (!version || !claimed || version.join(".") !== claimed.join(".")) return null;
  return { path: process.execPath, version };
}

/**
 * Choose the oam to spawn: a usable OAM_BIN, else the newest usable binary
 * among the host's own oam (first, so it wins ties) and discovery. Returns the
 * choice (or null) plus stderr notes: `overrideNote` about an unusable
 * OAM_BIN, and `skipped` describing what was found and rejected when nothing
 * was usable. `passedOver` (the version of every existing binary rejected,
 * OAM_BIN included, when none was chosen) and `overrideMissing` feed remedyFor.
 */
function chooseOam() {
  const override = process.env.OAM_BIN;
  let overrideNote = null;
  let overrideMissing = false;
  const passedOver = [];
  if (override) {
    if (!existsSync(override)) {
      overrideNote = `OAM_BIN=${override} does not exist`;
      overrideMissing = true;
    } else {
      const version = oamVersion(override);
      if (atLeast(version, OAM_MIN)) {
        return { chosen: { path: override, version }, overrideNote, skipped: [], passedOver, overrideMissing };
      }
      overrideNote = unusableReason(override, version, `OAM_BIN=${override}`);
      passedOver.push(version);
    }
  }
  const host = hostOamCandidate();
  const seen = new Set([override, host?.path].filter(Boolean).map(pathKey));
  const candidates = [
    ...(host ? [host] : []),
    ...discoverOamPaths()
      .filter((path) => !seen.has(pathKey(path)))
      .map((path) => ({ path, version: oamVersion(path) })),
  ];
  const chosen = pickNewest(candidates);
  const skipped = chosen ? [] : candidates.map((c) => unusableReason(c.path, c.version));
  if (!chosen) passedOver.push(...candidates.map((c) => c.version));
  return { chosen, overrideNote, skipped, passedOver, overrideMissing };
}

/**
 * What discovery saw, for the remedy in noteSandboxNotApplied: set once
 * chooseOam has run (and `failedToStart` once a chosen oam would not spawn).
 * Empty when no discovery ran -- then nothing is known about an installed oam.
 */
const oamFindings = { passedOver: [], overrideMissing: false, failedToStart: null, shim: null };

/** Run the server in THIS process. The zero-overhead fallback. */
async function runInProcess() {
  // A server may gate its bootstrap on being the process ENTRY POINT --
  // `import.meta.url === pathToFileURL(process.argv[1]).href` -- so that its own
  // test file can import the module for unit tests without connecting a stdio
  // transport. aws-mcp does exactly this. Importing the server here would leave
  // argv[1] pointing at THIS launcher, the guard would read false, and the
  // server would load but never serve: the MCP handshake just hangs.
  //
  // Point argv[1] at the server first, so the in-process path is
  // indistinguishable from having executed the file directly. The spawn path
  // needs no equivalent -- there argv[1] is already the server.
  process.argv[1] = SERVER_ENTRY;
  await import(SERVER_URL.href);
}

// ONE reporter for every failed in-process start, primary path or fallback.
// runInProcess() is a bare import() that rejects when dist/index.js is missing,
// and at ESM top level an unhandled rejection is an uncaught exception --
// replacing this launcher's diagnostic with a raw stack trace. Names the
// process it was starting in rather than "Node": under the sandbox an at-floor
// oam host falls back on itself.
const startFailed = (e) => {
  process.stderr.write(`electron-mcp: could not start the server in ${fallbackTarget(hostOam)} (${e?.message ?? e})\n`);
  process.exitCode = 1;
};

/**
 * Spawn the server in a child runtime and mirror its lifetime.
 *
 * `onLaunchFailed(err)` runs when the child could not be started at all; it is
 * never called once the child is running, which would double-start the server
 * on the same stdio. `env` defaults to process.env; a Node child and the
 * sandboxed oam spawn pass childEnvWithoutPermissionFlags().
 */
async function launchChild(cmd, args, onLaunchFailed, env = process.env) {
  // Every handoff from an oam host pipes; see ALREADY RUNNING ON OAM. That is a
  // host below the floor, one at the floor spawning a fresh oam for the
  // sandbox, or any oam under ELECTRON_MCP_RUNTIME=node. A below-floor oam's
  // `stdio: 'inherit'` does not hand over the fds, and piping is equally
  // correct from a current one.
  const piped = process.versions.oam !== undefined;
  let child = null;
  try {
    child = spawn(cmd, args, {
      // inherit keeps the SAME fds, so MCP's newline-delimited JSON framing on
      // stdin/stdout is untouched and the host's stdin-close still reaches the
      // server's shutdown path. Piping preserves both as well: bytes are copied
      // unchanged, and stdin's end propagates to the child.
      stdio: piped ? ["pipe", "pipe", "pipe"] : "inherit",
      env,
      windowsHide: true,
    });
  } catch (err) {
    // spawn() THROWS for some failures instead of emitting 'error', and the
    // 'error' listener is registered AFTER this call, so it can never observe
    // one -- an uncaught throw here kills the launcher with a raw stack trace
    // instead of falling back.
    await onLaunchFailed(err).catch(startFailed);
    return;
  }

  // If the runtime cannot be executed at all (deleted between the version probe
  // and the spawn, wrong arch, permission), fall back rather than failing the
  // whole server. `spawned` prevents falling back AFTER the child started.
  //
  // Everything that assumes a live child waits for 'spawn'. A failed spawn
  // still emits 'close' (after 'error', with the negative errno as its code), so
  // an unguarded close handler would process.exit() out from under the fallback
  // onLaunchFailed has just started. Stdin piped into a child that never ran
  // stalls the fallback's input as well: measured on a posed oam 0.9.0 host,
  // the Node handoff answered the host's first request and never read the
  // next one. Until 'spawn', process.stdin has no reader and simply stays
  // paused.
  let spawned = false;
  child.on("spawn", () => {
    spawned = true;
    if (piped) {
      process.stdin.pipe(child.stdin);
      child.stdout.pipe(process.stdout);
      child.stderr.pipe(process.stderr);
    }
    forwardSignals();
  });
  child.on("error", (err) => {
    if (spawned) return;
    onLaunchFailed(err).catch(startFailed);
  });
  // A child that exits before reading everything closes its stdin; the
  // resulting EPIPE is not worth crashing over.
  child.stdin?.on("error", () => {});

  // Forward termination so the server's own shutdown path runs in the child
  // rather than the child being orphaned.
  //
  // Registering ANY handler for these suppresses Node's default
  // terminate-on-signal, so the parent's exit has to be arranged explicitly.
  // `child.killed` only records that kill() was CALLED, never that the child
  // is gone, so gating on it swallows every signal after the first and wedges
  // the launcher with no escape hatch.
  //
  // Escalation is driven by a TIMER, not by counting signals. Counting is
  // ambiguous: a supervisor routinely sends SIGINT then SIGTERM milliseconds
  // apart, and a terminal Ctrl-C reaches the whole process group, so reading
  // "a second signal" as impatience hard-kills a child that is already
  // shutting down cleanly. A timer makes the count irrelevant -- ONE press is
  // enough, and a wedged child dies on schedule. setTimeout is monotonic, so
  // a wall-clock step cannot mis-gate the window either.
  //
  // POSIX vs Windows, and why we do NOT forward on Windows.
  // On POSIX child.kill(sig) delivers a real, catchable signal, so forwarding
  // is what lets the child run its shutdown. On Windows there are no POSIX
  // signals: child.kill IGNORES the name and calls TerminateProcess -- an
  // immediate hard kill (verified: a child with a SIGTERM handler never runs
  // it and dies with code=null, signal=SIGTERM). Forwarding there ABORTS the
  // graceful shutdown the console's own Ctrl-C just started, skipping the
  // child's process.on("exit") cleanup. The console has already notified the
  // child, so on Windows the timer below is the only kill we issue.
  const ESCALATE_AFTER_MS = 2000;
  let escalation = null;
  function forwardSignals() {
    for (const sig of ["SIGINT", "SIGTERM"]) {
      process.on(sig, () => {
        // No try/catch: kill() on an already-exited child returns false, it does
        // not throw. It throws only for a signal the platform does not know,
        // which SIGINT/SIGTERM/SIGKILL never are.
        if (!isWin) child.kill(sig);
        if (escalation) return; // already counting down; further signals are noise
        escalation = setTimeout(() => {
          // Still here after its grace window. Stop waiting on it.
          child.kill("SIGKILL");
          process.exit(128 + (constants.signals[sig] ?? 15));
        }, ESCALATE_AFTER_MS);
      });
    }
  }

  // Piped: wait for 'close', so the child's last stdout bytes are copied out
  // before this process exits. Inherited: 'exit' is enough, the fds were never
  // ours to drain. Either way, only for a child that actually ran -- see the
  // 'spawn' handler above.
  child.on(piped ? "close" : "exit", (code, signal) => {
    if (!spawned) return;
    if (escalation) clearTimeout(escalation);
    // Mirror the child's fate: a signal death becomes 128+n so callers see a
    // conventional shell exit status rather than a bare 0.
    if (signal) {
      process.exit(128 + (constants.signals[signal] ?? 15));
    }
    process.exit(code ?? 0);
  });
}

/**
 * Hand the server to Node on PATH. Only reachable when THIS process is oam --
 * one below the floor, or any oam under ELECTRON_MCP_RUNTIME=node -- so there
 * is no in-process option left. `reason` is printed before the handoff; empty
 * means Node was asked for, which is not news. `sandboxWhy`, when the sandbox
 * was requested, is printed only once Node has been found: a line saying the
 * server runs without `--permission` must not precede an exit that served
 * nothing.
 */
async function handOffToNode(reason, sandboxWhy) {
  const node = findNodeOnPath();
  if (!node) {
    // On an oam at the floor under ELECTRON_MCP_RUNTIME=node, the only
    // obstacle to serving is that setting: THIS process could serve. Say so.
    const onUsableOam = atLeast(parseVersion(process.versions.oam), OAM_MIN);
    const serveHere = onUsableOam ? `, or remove ELECTRON_MCP_RUNTIME=node to serve on this oam ${process.versions.oam}` : "";
    const remedy =
      mode === "node"
        ? `Put Node on PATH, launch this command with node${serveHere}.\n`
        : `Run \`oam self-update\` to get oam ${OAM_MIN.join(".")} or newer, or launch this command with node.\n`;
    const what = reason || `ELECTRON_MCP_RUNTIME=node on oam ${process.versions.oam}`;
    await errSync(`electron-mcp: ${what}, and no Node was found on PATH to run the server.\n${remedy}`);
    process.exit(1);
  }
  if (reason) await errSync(`electron-mcp: ${reason}; running on ${node} instead.\n`);
  // Under a `--permission` host, Node's argv must hold `--permission` itself:
  // that is the one thing that stops oam appending the host's flags to
  // Node's NODE_OPTIONS, where Node refuses oam-only ones and exits 9 having
  // served nothing. It also keeps the server under a permission model rather
  // than dropping it on the handoff. No grants: the server needs none.
  const nodePermission = hostUnderPermission();
  if (nodePermission) {
    await errSync(
      `electron-mcp: this oam ${process.versions.oam} process runs under --permission, so Node runs the server under --permission too (no grants; needs Node 22.13 or newer).\n`,
    );
  } else {
    await noteSandboxNotApplied(sandboxWhy);
  }
  await launchChild(
    node,
    [...(nodePermission ? ["--permission"] : []), SERVER_ENTRY, ...process.argv.slice(2)],
    async (err) => {
      await errSync(`electron-mcp: failed to launch Node at ${node} (${err?.message ?? err})\n`);
      process.exit(1);
    },
    childEnvWithoutPermissionFlags(),
  );
}

/** What a fallback serves on, for stderr. */
function fallbackTarget(hostOam) {
  return hostOam !== undefined && fallbackInProcess(hostOam) ? `this oam ${hostOam} process` : "Node";
}

/**
 * The "; using X instead" suffix for a fallback announcement -- only when the
 * fallback serves in THIS process, which cannot fail to be found. A handoff to
 * Node has not looked for Node yet; handOffToNode names it once it has, so an
 * announcement here cannot sit above "no Node was found on PATH".
 */
function fallbackSuffix(hostOam) {
  return fallbackInProcess(hostOam) ? `; using ${fallbackTarget(hostOam)} instead` : "";
}

/**
 * The one line that keeps a dropped sandbox from being silent. Printed on every
 * path that serves without `--permission` after it was asked for -- a fallback
 * (nothing usable to spawn, or the spawn failed), and ELECTRON_MCP_RUNTIME=node,
 * where there is no oam to apply it -- and printed only once that path is
 * committed to serving, so it never sits next to an exit that served nothing.
 * `why` is a clause; the line names the consequence, how to get the sandbox
 * applied, and how to make its absence fatal instead.
 */
async function noteSandboxNotApplied(why) {
  if (sandbox.length === 0) return;
  // The remedy follows what discovery actually saw (remedyFor): an outdated
  // oam gets `oam self-update`, not a trip to the website. A lone .cmd/.bat
  // shim yields no clause, since its own note already says what to do.
  const clauses = remedyFor(oamFindings, process.platform, process.arch);
  const how = clauses.length > 0 ? clauses.join("; ") : "install the native oam binary, or point OAM_BIN at one";
  const remedy =
    mode === "node"
      ? "Remove ELECTRON_MCP_RUNTIME=node to let the launcher use oam.\n"
      : `To apply it, ${how}; set ELECTRON_MCP_RUNTIME=oam to make this fatal instead.\n`;
  await errSync(
    `electron-mcp: ${sandboxAsSet} was not applied -- ${why}, so the server runs WITHOUT --permission.\n${remedy}`,
  );
}

/**
 * No usable oam, or it would not start, under a mode that allows a fallback.
 * `why` finishes the below-floor handoff note, so it can say which of the two
 * happened.
 */
async function fallBack(hostOam, why) {
  // "fresh" is the word that makes this line make sense on a host that IS an
  // oam at the floor: it just said "using this oam 0.25.0 process", and only a
  // freshly spawned oam can apply a process-level flag.
  const sandboxWhy = `a fresh oam (${OAM_MIN.join(".")} or newer) is needed to apply it and none could be spawned`;
  if (fallbackInProcess(hostOam)) {
    await noteSandboxNotApplied(sandboxWhy);
    await runInProcess();
    return;
  }
  await handOffToNode(`this process is oam ${hostOam}, older than ${OAM_MIN.join(".")}, and ${why}`, sandboxWhy);
}

const runtimeSetting = parseRuntimeSetting(process.env.ELECTRON_MCP_RUNTIME);
const mode = runtimeSetting.mode;
const hostOam = process.versions.oam;

// The sandbox is read off the grant list rather than ELECTRON_MCP_SANDBOX, so
// "would the spawn carry --permission" cannot drift from what the spawn below
// actually passes.
const sandboxSetting = parseSandboxSetting(process.env.ELECTRON_MCP_SANDBOX);
const sandbox = sandboxFlags(sandboxSetting);
// The value as the user wrote it (trimmed: an accepted "1 " should not print
// as a double space), so every line about it matches their config.
const sandboxAsSet = `ELECTRON_MCP_SANDBOX=${(process.env.ELECTRON_MCP_SANDBOX ?? "").trim()}`;

// Both settings: set to something, but nothing this launcher understands.
// The safe reading of an unknown value is the default (auto; sandbox off) --
// honouring a guess could sandbox a server whose operator meant to switch the
// sandbox off -- but the default must never be silent. These lines describe
// the READING only; whether the server then serves is not known yet, so they
// make no claim about it.
if (!runtimeSetting.recognised) {
  await errSync(
    `electron-mcp: ELECTRON_MCP_RUNTIME=${(process.env.ELECTRON_MCP_RUNTIME ?? "").trim()} is not recognised ` +
      "and is treated as auto; use auto, oam or node.\n",
  );
}
if (sandboxSetting === "unrecognised") {
  await errSync(
    `electron-mcp: ${sandboxAsSet} is not recognised and is treated as off; ` +
      "set it to 1 to enable the sandbox or 0 to disable it.\n",
  );
}
const plan = runtimePlan({ mode, hostOam, sandbox: sandbox.length > 0 });

// Only ELECTRON_MCP_RUNTIME=node reaches either non-discovery plan with the
// sandbox requested; a sandboxed `auto` or `oam` always discovers.
const SANDBOX_MOOT_ON_NODE = "ELECTRON_MCP_RUNTIME=node runs the server on Node, which has no oam sandbox";

if (plan === "in-process") {
  await noteSandboxNotApplied(SANDBOX_MOOT_ON_NODE);
  await runInProcess().catch(startFailed);
} else if (plan === "handoff-node") {
  const belowFloor = !atLeast(parseVersion(hostOam), OAM_MIN);
  await handOffToNode(
    belowFloor ? `this process is oam ${hostOam}, older than ${OAM_MIN.join(".")}` : "",
    SANDBOX_MOOT_ON_NODE,
  );
} else {
  const { chosen, overrideNote, skipped, passedOver, overrideMissing } = chooseOam();
  oamFindings.passedOver = passedOver;
  oamFindings.overrideMissing = overrideMissing;

  if (chosen) {
    if (overrideNote) {
      await errSync(`electron-mcp: ${overrideNote}; using ${chosen.path} (oam ${chosen.version.join(".")}).\n`);
    }
    // The sandbox flags go BEFORE `run` (see sandboxFlags), and `--` separates
    // oam's own flags from the script's argv, so `electron-mcp --version` and
    // any host-supplied flags survive the hop unchanged. The sandboxed spawn
    // drops inherited permission flags from NODE_OPTIONS, so its bare
    // `--permission` is not widened by grants oam would read back out of it.
    await launchChild(
      chosen.path,
      [...sandbox, "run", SERVER_ENTRY, "--", ...process.argv.slice(2)],
      async (err) => {
        if (mode === "oam") {
          await errSync(`electron-mcp: failed to launch oam at ${chosen.path} (${err?.message ?? err})\n`);
          process.exit(1);
        }
        await errSync(
          `electron-mcp: failed to launch oam at ${chosen.path} (${err?.message ?? err})${fallbackSuffix(hostOam)}.\n`,
        );
        oamFindings.failedToStart = chosen.path;
        await fallBack(hostOam, "the newer oam would not start");
      },
      sandbox.length > 0 ? childEnvWithoutPermissionFlags() : process.env,
    );
  } else {
    const shim = findOamShim();
    oamFindings.shim = shim;
    const notes = [
      ...(overrideNote ? [overrideNote] : []),
      ...skipped,
      ...(shim
        ? [
            `found ${shim}, but Node cannot execute a .cmd/.bat directly -- install the native oam binary, or point OAM_BIN at one`,
          ]
        : []),
    ];
    if (mode === "oam") {
      // With the sandbox requested, "use ELECTRON_MCP_RUNTIME=node" is not a
      // remedy but a trade: Node cannot apply it. Say so, or the advice loops --
      // the fallback note sends people to RUNTIME=oam, and this error would
      // send them straight back.
      const nodeOption =
        sandbox.length > 0
          ? `Or drop ${sandboxAsSet} and use ELECTRON_MCP_RUNTIME=node (Node cannot apply the sandbox).\n`
          : "Or use ELECTRON_MCP_RUNTIME=node.\n";
      // One remedy line per cause discovery actually saw (remedyFor): an
      // outdated oam is told to `oam self-update`, not sent to the website.
      await errSync(
        `electron-mcp: ELECTRON_MCP_RUNTIME=oam but no usable oam (${OAM_MIN.join(".")} or newer) was found` +
          `${sandbox.length > 0 ? `, and ${sandboxAsSet} needs one` : ""}.\n` +
          notes.map((note) => `  ${note}\n`).join("") +
          remedyFor(oamFindings, process.platform, process.arch)
            .map(remedyLine)
            .join("") +
          nodeOption,
      );
      process.exit(1);
    }
    // auto: falling back is correct, but silence is how someone never learns
    // their OAM_BIN is wrong or their oam is too old to use.
    if (notes.length > 0) {
      await errSync(`electron-mcp: ${notes.join("; ")}${fallbackSuffix(hostOam)}.\n`);
    }
    await fallBack(hostOam, "no newer oam was found").catch(startFailed);
  }
}
