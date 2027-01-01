# Changelog

All notable changes to `@yawlabs/electron-mcp` will be documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- **Release tooling only: `release.sh` checks `server.json` against the MCP Registry's schema field limits
  before the version bump** (step 3, before `npm version` dirties the tree and long before the tag
  and publish). The registry validates these at the publish step (step 7), after the irreversible npm
  publish in step 5: a violation left the version live on npm with no registry entry until a re-run,
  which is what postgres-mcp v0.18.0 hit (a 140-code-point description, refused with HTTP 422
  "expected length <= 100"). The check covers the description (1-100 code points) and optional title
  (1-100), the name length and namespace pattern, `name` matching `package.json`'s `mcpName`,
  `registryType` npm, the npm identifier and the stdio transport. `src/release-metadata.test.ts` asserts the same fields on
  every `npm test`.

## [1.8.5] — 2026-12-23

### Changed
- **The oam floor is now 0.29.0** (`OAM_MIN` in `bin/electron-mcp.mjs`), the latest
  oam release. 0.29.0 changes no runtime behavior: the v0.28.0..v0.29.0 diff is
  conformance-harness only (`xtask/` -- the #546 watchdog-probe distinction and
  two HTTP/2 GOAWAY cases), with every `crates/` runtime file byte-identical
  between the tags (measured on the local oam checkout), so nothing in the
  launcher calls anything new. The hostable node-flag tables are likewise
  unchanged between the tags. Verified on the installed oam 0.29.0
  (`oam --version` -> "oam 0.29.0", Node 26.15.1) hosted as `oam run dist/index.js`:
  a full MCP handshake listing all 18 tools, typecheck clean, suite green. The
  `--permission` / `NODE_OPTIONS` notes were re-measured on 0.29.0 and hold (a
  `--permission` host's plain Node child still gets `--allow-env=` in its
  `NODE_OPTIONS` and Node still exits 9 on it; `NODE_OPTIONS="--permission
  --allow-fs-read=*" oam --permission` still reads the filesystem; a
  `--permission` arriving through `NODE_OPTIONS` is still applied without being
  listed in `process.execArgv`). 0.28.0 and older are now below the floor and
  passed over. Launcher notes, README and the launcher/yaw-mcp-floor test
  fixtures moved to the new floor.
- **The Yaw MCP floor is now 1.2.13** (`YAW_MCP_MIN` in
  `scripts/check-yaw-mcp-floor.mjs`, and the README's "Tested with" line).
  1.2.13 still pins `@yawlabs/mcp-compliance` `0.21.5` exactly, so
  `YAW_MCP_COMPLIANCE_RANGE` is unchanged and this repo has no such devDependency
  change. 1.2.13's changes are the gateway's own oam floor moving to 0.29.0 plus
  re-measured 0.29.0 notes: nothing in the server-repo contract changes.

## [1.8.4] — 2026-12-21

### Changed
- **The oam floor moves from 0.27.0 to 0.28.0, so the `electron-mcp` launcher no longer serves on oam 0.27.0.** 0.28.0 is runtime and package-manager fixes: `process.execArgv` now records the eval flag and its source as node does and `process._eval` carries the eval source (`child_process.fork()` strips an inherited eval pair), `Hash#update` on a detached or out-of-bounds ArrayBufferView hashes as empty, `child_process` reads `options.windowsVerbatimArguments` once per spawn, `fs.open` / `fs.openSync` with a writing flag drops the resolver's layout memos, the code-cache sweep keeps the newest-written blob even when it alone exceeds `OAM_CODE_CACHE_MAX_BYTES`, the HTTP pool's idle reaper checks live origins in O(1) and the proven-origin `FRESH_GATE` gets the review rework, `oam update` no longer fetches a missing optional peer, `oam install` prunes extraneous lockfile entries, and an `OAM_TRUST_FILE` naming a missing file reports `OAM-PKG0007`. Nothing here uses those surfaces (this launcher calls `oam --version` and `oam --permission run <entry>`, and the server spawns nothing), so no launcher code changed beyond `OAM_MIN` in `bin/electron-mcp.mjs`, the messages and the fixtures. The hostable node-flag tables are unchanged: `NODE_STYLE_FLAGS` and `SPACED_VALUE_FLAGS` in `crates/oam_cli/src/main.rs` are byte-identical between tags v0.27.0 and v0.28.0 (measured). Verified on the installed oam 0.28.0 (`oam --version` -> "oam 0.28.0", Node 26.15.1): `oam run dist/index.js` completes a full MCP handshake listing all 18 tools; the `npm test` real-oam sandbox differential ran on 0.28.0 (not skipped); and the `NODE_OPTIONS` / `--permission` notes were re-measured on 0.28.0 and are unchanged (a `--permission` host's Node child still gets `--allow-env=` in its `NODE_OPTIONS` and Node still exits 9 on it; `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` still reads the filesystem; a `--permission` arriving through `NODE_OPTIONS` is still applied without being listed in `process.execArgv`). oam v0.28.0 publishes the same five platform assets as v0.27.0 (still no linux-arm64), so the `remedyFor` note stands. Launcher, README, `scripts/check-oam-floor.mjs` (no drift) and `src/launcher.test.ts` moved to the new floor: an at-floor host is 0.28.0, a just-below host is 0.27.x, and a newer release is 0.29.x.
- **The Yaw MCP floor moves from 1.2.11 to 1.2.12, so README.md now says "Tested with Yaw MCP 1.2.12 or newer."** `scripts/check-yaw-mcp-floor.mjs` follows (`YAW_MCP_MIN` 1.2.12; `YAW_MCP_COMPLIANCE_RANGE` stays 0.21.5 -- @yawlabs/mcp 1.2.12 still pins `@yawlabs/mcp-compliance` 0.21.5 exactly, and this repo has no such devDependency, so nothing to install), and `src/yaw-mcp-floor.test.ts` fixtures moved with it. 1.2.12 is `yaw-mcp logs --follow`'s rotation-gap fix (the inode is cleared when a poll sees no file, so a re-created ledger is read from the top once instead of twice) plus its own oam floor move to 0.28.0: nothing in the server contract changes and no server-side change was needed.
- **TypeScript is already ^7.1.2 (7.1.2 installed) -- unchanged; re-verified.** `npx tsc --noEmit` clean, `npm run lint:fix` 25 files no fixes, `npm test` 365/365 passing across 56 suites with 0 skipped (the real-oam sandbox differential included), both offline floor checkers exit 0 with no drift.

## [1.8.3] — 2026-12-20

### Changed
- **The oam floor moves from 0.25.0 to 0.27.0, so the `electron-mcp` launcher no longer serves on oam 0.25.0 through 0.26.x.** 0.26.0 re-sizes the HTTP/1 `FRESH_GATE` reuse wait to 250 us and routes Windows arm64 SHA-1/256/384/512 through ring; 0.27.0 makes `process.execArgv` list node flags in argv order and as spelled, adds `--pending-deprecation` and `--process-timeout` to the hostable flag tables, honors `child.unref()`/`ref()` and `windowsVerbatimArguments`, starts a POSIX `detached: true` child in a new session (`setsid`, so `process.kill(-pid)` reaches its group), gates an unreadable trust file as `OAM-PKG0007`, caps the V8 bytecode cache at `OAM_CODE_CACHE_MAX_BYTES` (512 MiB), and narrows the proven-origin `FRESH_GATE` skip to idempotent methods proved by idle survival. The rest of 0.27.0 is `oam install` / `add` / `update` lifecycle-script trust (`--allow-scripts`, `OAM_TRUST_FILE`, `--strict-scripts`) and perf-only hashing/resolver work. None of it changes what this launcher calls (`oam --version`, `oam --permission run <entry>`), and nothing here uses oam's package commands or the old `detached`/verbatim shape, so no launcher code changed beyond the floor, the messages and the fixtures. Verified on the installed oam 0.27.0 (aarch64-pc-windows-msvc, `oam --version` -> "oam 0.27.0") hosted as `oam run dist/index.js`: a full MCP handshake listing all 18 tools and `electron_explain_concept` served; the `NODE_OPTIONS` / `--permission` notes re-measured on 0.27.0 / Node 26.15.1 and unchanged (a `--permission` host still appends `--allow-env=` to a child's `NODE_OPTIONS` and Node still exits 9 on it; oam still reads but does not list NODE_OPTIONS in execArgv), and `oam check .` still writes nothing into the working directory. oam v0.27.0 publishes the same five platform assets (still no linux-arm64). Launcher, README and `src/launcher.test.ts` moved to the new floor: an at-floor host is 0.27.0, a just-below host is 0.26.x, and a newer release is 0.28.x.
- **The Yaw MCP floor moves from 1.2.10 to 1.2.11, so README.md now says "Tested with Yaw MCP 1.2.11 or newer."** `scripts/check-yaw-mcp-floor.mjs` follows (`YAW_MCP_MIN` 1.2.11; `YAW_MCP_COMPLIANCE_RANGE` stays 0.21.5, which @yawlabs/mcp 1.2.11 still pins exactly, so the devDependency is unchanged), and `src/yaw-mcp-floor.test.ts` fixtures moved with it. 1.2.11's changes are to the gateway's own oam launch surface (its oam floor moves to 0.27.0, `--pending-deprecation` and `--process-timeout` join the hostable node flags, `--enable-source-maps` is reclassified, `--report-on-process-timeout` is refused by oam, and the Windows `npx` verbatim rewrite is gated on the host oam version): nothing in the server contract changes and no server-side change was needed. The 1.2.8-1.2.10 tool-policy tiers still read `tools/list` annotations; all 18 tools here declare `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true` and `openWorldHint: false` as recorded at 1.2.10, so none is refused under a `readOnly: true` policy.
- **TypeScript 7.1.2 (was ^5.8.3).** Two things the 7.x compiler changed for this repo, both fixed minimally: (1) TS 7 no longer auto-includes `@types/node` -- the 99 `TS2591` errors for `node:*` and `process` went away with `"types": ["node"]` in `tsconfig.json`, matching the sibling repos already on TS 7; the same include also surfaced 32 `TS18047` + 2 `TS18048` (possibly-null/undefined) and 9 `TS7006` (implicit any) test-only errors that the old config had been masking, all from `@types/node` actually loading. (2) The classic in-process compiler API (`import ts from "typescript"`, `createSourceFile` / `isX` / `forEachChild`) is gone in TS 7 -- the root export is a version stub -- so `src/bundle-surface.test.ts`'s AST walk now uses one `typescript/sync` API session (`createSourceFile`, closed in `after`) walked with `typescript/ast`'s `getChildren`; measured on the built bundle: 393,428 nodes in ~0.9 s, 0 `process.env` reads, 1 `createRequire` call, and the control cases unchanged. `npx tsc --noEmit` clean, `npm run lint:fix` 25 files no fixes, `npm run build` (tsc + esbuild) clean, `npm test` 365/365 passing across 56 suites.

## [1.8.2] — 2026-12-16

### Fixed
- **`NODE_OPTIONS` is split the way oam splits it: quoted values stay whole.** `stripPermissionFlags` and `hostUnderPermission` now tokenize on whitespace with single/double quotes grouping, so a quoted `--allow-fs-read=` path with a space is removed as one token instead of leaving a dangling fragment, and a quoted `--permission` is still recognised.

## [1.8.1] — 2026-12-16

### Security
- **The MCP Registry token no longer shows in the process list.** `release.sh` hands it to `mcp-publisher login github` in the `MCP_GITHUB_TOKEN` environment variable instead of `-token`, on the first login and on every retry refresh.

### Changed
- **The oam floor moves from 0.22.0 to 0.25.0, so the `electron-mcp` launcher no longer runs the server on oam 0.22.0 through 0.24.x.** oam 0.25.0 is a package-manager release: every change between 0.24.0 and 0.25.0 is inside the package commands (`add` / `install` / `update`, lockfile writing, the registry client, `.npmrc` handling) plus an `oam_pkg` / `oam_explain` rework. `oam run`, `oam compile`, `oam check`, the node-flag tables and `oam self-update` are unchanged, which is the whole path this launcher uses (spawn `oam --version`, `oam --permission run <entry>`), so no launcher workaround was made removable and nothing in this repo calls oam's package commands. The launcher's fixture hosts and messages move with the floor: an at-floor host is 0.25.0, a just-below-floor host is 0.24.x, and a newer release is 0.26.x. **If the launcher finds only an oam older than 0.25.0, it falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`.** Run `oam self-update`.
- **The Yaw MCP floor moves from 1.1.18 to 1.2.10, so README.md now says "Tested with Yaw MCP 1.2.10 or newer."** `scripts/check-yaw-mcp-floor.mjs` follows: `YAW_MCP_MIN` 1.2.10 and `YAW_MCP_COMPLIANCE_RANGE` 0.21.5 (the exact `@yawlabs/mcp-compliance` pin @yawlabs/mcp 1.2.10 carries; this repo has no such devDependency, so nothing to install), with the checker's fixture tests moved to match. Yaw MCP 1.2.8 reads tool annotations from `tools/list` for its tool policy tiers: a `readOnly: true` policy refuses a tool whose `readOnlyHint` is not exactly true, and `confirmDestructive` prompts for `destructiveHint: true`. All 18 tools here declare `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true` and `openWorldHint: false`, so the server needs no change: every tool is admitted under a read-only policy and none is a destructive write. Nothing else in Yaw MCP 1.2.0 through 1.2.10 requires a server-side change (1.2.8 tool-surface pinning, mcp_connect_exec v2, call ledger and layered config are client-side; 1.2.10's oam floor and .npmrc parser fix are yaw-mcp internal), and the mcp-compliance 0.20.4 to 0.21.5 checker changes touch neither this repo's code nor its grading.

## [1.8.0] — 2026-11-29

### Added
- **The embedded Electron knowledge covers Electron 42 through 45 (45 is stable; it stopped at 41, last verified 2026-04-13).** Taken from the official breaking-changes list on 2026-11-29. `electron_migrate_version` accepts targets up to v45 and lists each major's changes. The v45 ones: sandboxed preloads lose `Buffer`, `setImmediate` / `clearImmediate` and the `events` / `timers` / `url` shims; `window.open()` children of unsandboxed windows get their own sandboxed process with no opener; screen capture reaches permission handlers as `display-capture`; Perfetto-only `contentTracing`; ASAR file descriptors. The v44 ones: the renderer `clipboard` module is removed and `clipboard` moves to the async W3C shape; macOS 12 is dropped; ia32 / armv7l builds are no longer published. The v43 ones: dialogs default to Downloads, Linux rounded corners / WCO layout, `toBitmap()` sRGB. The v42 ones: the binary downloads on first run instead of in `postinstall`, which drops `ELECTRON_SKIP_BINARY_DOWNLOAD`; UNNotification needs a signed app; the OSR scale factor defaults to 1.0. The official v41 items (in-process PDFs, the new cookie change causes) are added beside the existing v41 entry. The platform section gains the v44 macOS 13 minimum and the 64-bit-only builds. `electron_check_deprecated_apis` now flags the removed `clipboard` format helpers (`readHTML`, `writeImage`, `readBuffer`, ...), `app.isUnityRunning()`, `contentTracing.enableHeapProfiling()`, the array-only `hslShift` form of `nativeImage.createFromNamedImage()` and the synchronous `safeStorage` methods (deprecated in 45, removal planned for 46), and reports renderer `clipboard` as removed in v44. `electron_explain_process_model` (preload-scripts, sandbox) and `electron_explain_concept` (sandbox) no longer list `Buffer` and timers as sandboxed-preload globals on v45. `KNOWLEDGE_VERSION` is now `2026-11-29` / v45, so the security audit's supported-version check (#13) passes v43 to v45.

### Changed
- **The oam floor moves from 0.20.2 to 0.22.0, so the `electron-mcp` launcher no longer runs the server on oam 0.20.2 through 0.21.x.** 0.22.0 is verified through the launcher with `OAM_BIN` pointing at it. Every session below completes a full MCP handshake (protocol 2025-06-18) listing all 18 tools, and `tools/list` and `electron_scaffold_ipc_channel` return identical output in each: `ELECTRON_MCP_RUNTIME=oam`, the same with `ELECTRON_MCP_SANDBOX=1` added, `auto`, `node`, in-process on an oam 0.22.0 host, and from that host with the sandbox or a Node handoff. The real-oam sandbox differential in `npm test` ran on 0.22.0 rather than skipping. The `NODE_OPTIONS` behaviors were re-measured on 0.22.0 / Node 26.13.1, and all still hold, so the stripping stays:
  - A `--permission` host still appends its `--permission` / `--allow-*` flags to a child's `NODE_OPTIONS`, and Node still exits 9 on them (`node: --allow-env is not allowed in NODE_OPTIONS`).
  - `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` still reads the filesystem, and an inherited `--allow-fs-read=` still adds to an argv grant.
  - A `--permission` that arrives through `NODE_OPTIONS` is still applied without being listed in `process.execArgv`.

  `ELECTRON_MCP_RUNTIME=node oam --permission --allow-env --allow-child-process --allow-fs-read=* run bin/electron-mcp.mjs -- --version` prints the version and exits 0. No oam workaround in this repo was made removable by 0.21.x or 0.22.0. **If the launcher finds only an oam older than 0.22.0, it falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`.** Run `oam self-update`.
- Dev dependencies: @types/node 22.19.17 to 22.20.7 and esbuild 0.28.1 to 0.28.2 (semver-compatible ranges raised to match). `npm audit` reports 0 vulnerabilities. The bundled MCP SDK stays at ^1.32.2, the range Yaw MCP 1.1.18 pins.
- The release pre-flight checks the Yaw MCP floor: `scripts/check-yaw-mcp-floor.mjs` (`npm run check:yaw-mcp-floor`) fails on drift between `YAW_MCP_MIN` 1.1.18 and the README's "Yaw MCP 1.1.18 or newer" (and on any `@yawlabs/mcp-compliance` devDependency not on `^0.20.4`, the range Yaw MCP 1.1.18 pins; this repo has none), and warns without failing when a newer @yawlabs/mcp is published. Release tooling and docs only.

## [1.7.3] — 2026-11-15

### Changed
- **The oam floor moves from 0.19.5 to 0.20.2, so the `electron-mcp` launcher no longer runs the server on oam 0.19.5 through 0.20.1.** 0.20.2 is verified through the launcher with `OAM_BIN` pointing at it: a full MCP handshake (protocol 2025-06-18) listing all 18 tools, with `tools/list` and `electron_scaffold_ipc_channel` returning identical output under `ELECTRON_MCP_RUNTIME=oam`, with `ELECTRON_MCP_SANDBOX=1` added (`oam --permission run`, no `WITHOUT --permission` line), in-process on an oam 0.20.2 host, from that host with the sandbox or a Node handoff, and on Node. The `NODE_OPTIONS` behaviors were re-measured on 0.20.2 / Node 22.22.2, and all still hold, so the stripping stays:
  - A `--permission` host still appends its `--permission` / `--allow-*` flags to a child's `NODE_OPTIONS`, and Node still exits 9 on them.
  - `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` still reads the filesystem, and an inherited `--allow-fs-read=` still adds to an argv grant.
  - A `--permission` that arrives through `NODE_OPTIONS` is still applied without being listed in `process.execArgv`.

  `ELECTRON_MCP_RUNTIME=node oam --permission --allow-env --allow-child-process --allow-fs-read=* run bin/electron-mcp.mjs -- --version` prints the version and exits 0. **If the launcher finds only an oam older than 0.20.2, it falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`.** Run `oam self-update`.
- The bundled MCP SDK moves from 1.32.1 to 1.32.2, the range Yaw MCP 1.1.13 pins (`^1.32.2`). `npm audit` reports 0 vulnerabilities.

## [1.7.2] — 2026-11-11

### Changed
- **The oam floor moves from 0.19.1 to 0.19.5, so the `electron-mcp` launcher no longer runs the server on oam 0.19.1 through 0.19.4.** 0.19.5 is verified through the launcher with `OAM_BIN` pointing at it: a full MCP handshake listing all 18 tools, with `electron_scaffold_ipc_channel` returning identical output under `ELECTRON_MCP_RUNTIME=oam`, with `ELECTRON_MCP_SANDBOX=1` added, in-process on an oam 0.19.5 host, and on Node. Two `NODE_OPTIONS` behaviors were re-measured on 0.19.5 / Node 22.22.2:
  - A `--permission` host still appends its `--allow-*` flags to a child's `NODE_OPTIONS`, and Node still exits 9 on them.
  - `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` still reads the filesystem, so the stripping stays.

  `ELECTRON_MCP_RUNTIME=node oam --permission --allow-env --allow-child-process --allow-fs-read=* run bin/electron-mcp.mjs -- --version` prints the version and exits 0. **If the launcher finds only an oam older than 0.19.5, it falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`.** Run `oam self-update`.

### Security
- **zod moves from 3.25 to 4.6, which fixes GHSA-mrhx-c7xc-m3w5** (zod < 4.6.6 can run out of memory while validating oversized constrained collections). zod is bundled into `dist/index.js` and validates every tool call, so this one reaches users. 3.x has no patched release. The tool schemas move over unchanged: all 327 tests pass, including the real-oam sandbox differential. The only visible change is in `tools/list`: the advertised input schemas no longer carry `additionalProperties: false`. Runtime behavior is the same, because zod 3 and zod 4 both drop unknown keys silently rather than rejecting them.
- **The bundled fast-uri moves from 3.1.8 to 3.1.9**, which fixes four advisories: scheme spoofing via percent-encoded scheme decoding, improper path equivalence in relative-reference normalization, scheme injection via an unescaped first-segment colon, and host confusion via unchecked WHATWG host canonicalization (Dependabot #47, #51, #52, #53). The only call into fast-uri in the bundle is the SDK's elicitation path, which this server never uses.
- Dev-graph overrides, none of which ship in the bundle: hono to ^4.13.11 and @hono/node-server to ^2.1.3 (the `serveStatic` double-decode middleware bypass, Dependabot #46 and #55; @hono/node-server has no fixed 1.x, and the SDK accepts `^2.0.5`), qs to ^6.16.1 (the `stringify` comma-format DoS, Dependabot #54), body-parser to ^2.4.0 (GHSA-27r3-jxmh-p828), and ip-address to ^10.7.4 (GHSA-rxp7-6hxx-x8q5). `npm audit` reports 0 vulnerabilities.

## [1.7.1] — 2026-10-30

### Changed
- **The oam floor moves from 0.18.0 to 0.19.1, so the `electron-mcp` launcher no longer runs the server on oam 0.18.x or 0.19.0.** 0.19.1 is verified through the launcher with `OAM_BIN` pointing at it: a full MCP handshake listing all 18 tools, and `electron_scaffold_ipc_channel` answering byte-for-byte as it does on Node, under `ELECTRON_MCP_RUNTIME=oam`, with `ELECTRON_MCP_SANDBOX=1` added (`oam --permission run`, no `WITHOUT --permission` line), and in-process on an oam 0.19.1 host. The `NODE_OPTIONS` handling from 1.7.0 was re-measured on 0.19.1 / Node 22.22.2: a `--permission` host still appends its `--permission` / `--allow-*` flags to a child's `NODE_OPTIONS` (Node still exits 9 on them), `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` still reads the filesystem, and since 0.19.1 repeated grants accumulate, so the stripping stays. `ELECTRON_MCP_RUNTIME=node oam --permission --allow-env --allow-child-process --allow-fs-read=* run bin/electron-mcp.mjs -- --version` prints the version and exits 0. **If the launcher finds only an oam older than 0.19.1, it falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`**, as it did for older releases at the 0.18.0 bump. Run `oam self-update`.

### Fixed
- `scripts/check-oam-floor.mjs` compares `process.argv[1]` and its own module path by real path, so run from a junctioned or symlinked checkout it now checks instead of exiting 0 having printed nothing (Node realpaths the main module's URL but not argv[1]). Same fix as yaw-mcp 1.1.2. `src/oam-floor.test.ts` runs it through a junction. Release tooling only.

## [1.7.0] — 2026-10-09

### Fixed
- **A Node handoff from an oam host started with `--permission` and grants now serves instead of dying with exit 9.** oam 0.18.0 appends a `--permission` host's `--permission` / `--allow-*` flags to a child's `NODE_OPTIONS` unless the child's own argv holds `--permission`, and Node refuses oam-only ones there (`node.exe: --allow-env= is not allowed in NODE_OPTIONS`, exit 9, nothing served). Measured on oam 0.18.0 / Node 22.22.2 with `ELECTRON_MCP_RUNTIME=node oam --permission --allow-env=... --allow-child-process --allow-fs-read=* run bin/electron-mcp.mjs -- --version`, which now prints the version and exits 0. Under such a host the launcher runs `node --permission <entry>` (Node's permission model, no grants; this server needs none) and prints one `electron-mcp:` line saying so. Every Node child, and the sandboxed oam spawn, also gets a `NODE_OPTIONS` with inherited `--permission` / `--allow-*` tokens removed. Without that, `ELECTRON_MCP_SANDBOX=1` under such a host could pass grants into the "bare" `--permission` oam (measured: `NODE_OPTIONS="--permission --allow-fs-read=*" oam --permission` reads the filesystem). A plain, unsandboxed oam spawn keeps `NODE_OPTIONS` as it is and still inherits the host's grants. Node's `--permission` needs Node 22.13 or newer. The launcher header and README, which said only that a `--permission` host reads an empty environment (true only for bare `--permission`), now describe both cases.
- **The "no usable oam" remedy names the cause the launcher actually saw** (ported from ssh-mcp's `remedyFor`). An outdated oam gets `` Run `oam self-update` ``. One that could not be run gets "check that it is an executable oam binary". A missing `OAM_BIN` gets "point OAM_BIN at an existing oam binary", and a chosen oam that would not start is named. Only when no oam was found at all does the launcher say to install from oamjs.org, and on a Linux other than x64, for which oam publishes no build, it says so instead of suggesting an impossible install. This covers both the `ELECTRON_MCP_RUNTIME=oam` startup error, which used to print "Install or update from https://oamjs.org" for every cause, and the `ELECTRON_MCP_SANDBOX=1` not-applied note.
- **Discovery honours `OAM_INSTALL_DIR`.** oam's installer and `oam self-update` treat it as the install directory, so `<OAM_INSTALL_DIR>/oam` is now searched before the default install locations and `PATH`. An oam installed to a custom directory and not on `PATH` used to go unfound. The sandbox differential test searches it too.

### Added
- **The server sends MCP `instructions`**: about 1 KB of plain-ASCII routing guidance covering which tools review existing code, which write new code or config, which handle Electron upgrades, build failures and concepts, and that every tool is pure over its string arguments. `src/instructions.test.ts` pins it under the 2000-byte ceiling hosts such as Yaw MCP render, checks that it is ASCII, and checks that it names every registered tool and no other.
- **`scripts/check-oam-floor.mjs`** (ported from aws-mcp, `npm run check:oam-floor`) checks that `OAM_MIN` agrees with every floor claim in the launcher, README and launcher test, and that it is not behind the latest oam release. The drift half runs offline in every `npm test` (`src/oam-floor.test.ts`). `release.sh` runs the online half after the tests: a stale floor fails the release unless `ELECTRON_MCP_ALLOW_STALE_OAM=1`, and having no network is reported, not failed. Release tooling only.
- `src/release-metadata.test.ts` checks that server.json's `description` is 1 to 100 code points and that its `name` matches the registry's `io.github.<owner>/<name>` pattern. The MCP Registry publish runs after npm, so an over-long description (today it is 92) used to fail a release halfway through. Release tooling only.

## [1.6.5] — 2026-10-07

### Fixed
- `scripts/update-manifests.mjs` now also runs the formula's `url`, `sha256` and command-name strings through `rubyString()`. 1.6.4 escaped only the package.json values, but a `url` carries the `--version` argument (through the release tag) and a `sha256` is the text of a downloaded `.sha256` sidecar, so either could still put a raw `"` or `#{...}` into the formula. The class name, a Ruby constant that cannot be escaped, must now be a plain CamelCase word. Release tooling only; the server itself is unchanged.

## [1.6.4] — 2026-10-06

### Security
- **The bundled MCP SDK moves from 1.30.0 to 1.32.1** (GHSA-6qxp-vccf-f47h, high: the SDK's OAuth client could send credentials to an authorization server chosen by the MCP server; this server does not import that client, but the bundled SDK version changes). esbuild bundles the SDK into `dist/index.js`, so the dependency floor is now `^1.32.1`. Its `fast-uri`, also bundled through ajv, moves from 3.1.7 to 3.1.8 (GHSA-hrr3-gc8f-f4qj). Development-scope only: `proxy-addr` 2.0.8 (GHSA-jqcg-44mw-7w3h), `ip-address` 10.7.3 (GHSA-j6r3-76f7-8jcv, GHSA-h3mg-xc3c-68pw) and `express-rate-limit` 8.7.1. The `overrides` floors for `fast-uri` and `ip-address` move to the patched versions. `npm audit` reports 0 vulnerabilities.

### Changed
- **The oam floor moves from 0.15.2 to 0.18.0, so the `electron-mcp` launcher no longer runs the server on an older oam.** This server is verified on one oam release at a time, and the floor keeps the launcher off anything older than that release. 0.18.0 is verified on the published aarch64-pc-windows-msvc binary, checksum matched against the release SHA256SUMS, through the launcher with `OAM_BIN` pointing at it: a full MCP handshake listing all 18 tools (the same 18 as on Node), `electron_scaffold_ipc_channel` answering byte-for-byte as it does on Node, and the server process confirmed as that binary (`oam run .../dist/index.js` as the launcher's child; `process.versions.oam` reads 0.18.0). The opt-in sandbox the README documents was re-measured on it: with `ELECTRON_MCP_SANDBOX=1 ELECTRON_MCP_RUNTIME=oam` the launcher spawns `oam --permission run`, `--version` prints the version with no `WITHOUT --permission` line, the tools answer as they do on Node, and a one-line `readFileSync` under the same flag is refused with `ERR_ACCESS_DENIED`. **If the launcher finds only an oam from 0.15.2 to 0.17.x, it now falls back to Node under the default `ELECTRON_MCP_RUNTIME=auto`, and exits with an error under `ELECTRON_MCP_RUNTIME=oam`** -- it says so on stderr, naming the version it found and the floor (measured with oam 0.17.0: `is oam 0.17.0, older than 0.18.0; using Node instead.`). On Node every tool answers the same; what is lost is `ELECTRON_MCP_SANDBOX=1`, which needs a fresh oam at the floor, so under `auto` the server then runs without `--permission` and says so, and under `ELECTRON_MCP_RUNTIME=oam` it does not start. A client that runs `oam run /path/to/electron-mcp/dist/index.js` (or `oam --permission run ...`) directly bypasses the launcher and keeps the oam it names. Run `oam self-update`, or set `ELECTRON_MCP_RUNTIME=node` to make the choice explicit.

### Fixed
- `scripts/update-manifests.mjs` escapes every package.json value it writes into a Ruby double-quoted string in the Homebrew formula (`desc`, `homepage`, `version`, `license`) with an exported `rubyString()`: backslash first, then `"`, `#` where it starts an interpolation (`#{`, `#@`, `#$`; a plain `#` such as "C#" stays, since `brew style` flags a redundant `\#`), and CR / LF, which the inline escaper added in #28 left raw, so a multi-line description could break out of the one-line `desc` stanza (CodeQL js/incomplete-sanitization). The script body moved into `main()`, which runs only when the file is executed directly -- compared by real path, so a junction or symlink still reaches it -- and the formula and Scoop manifest are built by exported `renderFormula()` / `renderScoopManifest()`. `src/update-manifests.test.ts` round-trips hostile strings through a Ruby double-quoted literal reader and checks the rendered formula's stanzas. For the real package.json both generated files are byte-identical to the old script's. Release tooling only; the server itself is unchanged.
- `release.sh` waits up to 600 s, not 300, for npm to serve a new version before the MCP Registry step, gives the post-publish `npx` smoke 60 attempts 10 s apart, not 30, and polls npm up to 120 times 5 s apart in its final check instead of reading once after 3 s. On 2026-09-29 the @yawlabs/fetch-mcp 0.8.2 release spent 295 s of its 300 s gate waiting for npm to serve the new version, and `npx` needed 313 s, 24 of its 30 attempts, to install @yawlabs/lemonsqueezy-mcp 1.0.1. Release tooling only; the server itself is unchanged.
- `release.sh` runs every mcp-publisher call to the MCP Registry, each login and each publish attempt, under coreutils `timeout` (`MCP_PUBLISH_TIMEOUT_S`, default 90 s) where one (or Homebrew's `gtimeout`) is on PATH -- without one the call runs unbounded, and a warning says so -- because mcp-publisher waits for the registry's answer with no limit of its own and a registry that never answered would have hung the release. A publish attempt that gets no answer is retried on the same 30, 60 and 90 s clock as the registry's own 429-504: one the limit stopped, which used to hang the step, and one whose connection failed or dropped (the client's `error sending request` or `error reading response`), which used to fail it at once. A login the limit stopped says the registry did not answer; one that failed any other way says how to read mcp-publisher's output (a 401 is the registry refusing the token exchange; a 429, a 5xx or a connection error is the registry or the network) instead of naming token scopes, which never fail a login: the registry reads the org role at login and refuses only at publish. A publish refused with a 403 says what the io.github.YawLabs namespace takes: a YawLabs org Owner whose token can read org roles. Release tooling only; the server itself is unchanged.

## [1.6.3] — 2026-09-29

### Fixed
- `release.sh` asks npm whether the version exists by reading its per-version document (`registry.npmjs.org/@yawlabs%2Felectron-mcp/<version>`, served uncached) instead of `npm view`, whose packument Cloudflare caches for up to 5 minutes. A re-run right after a failed later step could miss the version, publish again, and die on npm's E403 "cannot publish over the previously published versions" with a misleading token message; that E403 now counts as already published. The MCP Registry publish is tried up to four times (three retries, 30/60/90 s apart) when the registry says it cannot see the version on npm yet, calls the failure transient, or answers HTTP 429, 502, 503 or 504 itself (with a fresh registry login before each retry), and a duplicate version counts as done. Release tooling only; the published package is unchanged.

### Documentation
- **The README's Add to Yaw MCP button now sits directly under the title, and the follow badge links to @YawLabs.** The one-click install button and its one-line caption moved up from further down the page, so they are the first thing under the name on npm and GitHub, and the X badge at the bottom points at [@YawLabs](https://x.com/YawLabs) instead of @TokenLimitNews. npm shows the README from the published package, which is why it takes a release to carry this there; the package's code is unchanged from 1.6.2.

## [1.6.2] — 2026-09-15

### Fixed
- **The MCP SDK devDependency moves from `^1.29.0` to `^1.30.0`, and `npm audit` goes from 7 findings (3 high) to 0.** Every advisory arrived transitively through the SDK: `fast-uri` 3.1.2 -> 3.1.7, `hono` 4.12.26 -> 4.13.7, `@hono/node-server` 1.19.13 -> 1.19.17, `ip-address` 10.2.0 -> 10.7.0 (`express-rate-limit`, flagged only through it, stays at 8.3.2 and clears), `qs` 6.15.2 -> 6.16.0, and `body-parser` 2.2.2 -> 2.3.0; the existing `overrides` floors are raised to each advisory's first patched version so a lockfile refresh cannot slide back into the advised ranges. Only `fast-uri` (via `ajv`, the SDK's default JSON Schema validator) is inlined into the published `dist/index.js`, and the 1.6.1 bundle carried 3.1.2, inside the advised range of its host-confusion and SSRF advisories, so this reaches `npx` users only through a release; the other packages are not in the bundle. README and CLAUDE.md claimed the bundle ships none of these devDependencies; they now say which one it does, and CLAUDE.md records that `release.sh` never reinstalls, so `npm ci` must precede a release of a dependency fix.

## [1.6.1] — 2026-09-14

### Changed
- Maintenance release; no changes since v1.6.0.

## [1.6.0] — 2026-09-14

### Added
- **Opt-in oam sandbox: `ELECTRON_MCP_SANDBOX=1`.** The launcher spawns oam under `--permission` with no grants at all: filesystem, child-process and network access are refused at runtime with `ERR_ACCESS_DENIED`, and the environment reads as empty. This server needs none of them, so the sandbox costs no capability and turns anything the server merely happens not to use into a refusal. Two tests keep that true rather than asserted: `src/bundle-surface.test.ts` pins the shipped bundle's built-in imports to exactly `node:process` and `node:module` and its executable code to zero `process.env` reads (the environment leg has to be static, since a hidden variable does not throw), and `src/sandbox.test.ts`, wherever an oam at the floor is reachable (`OAM_BIN`, the installed locations, or `PATH`), calls every tool under bare `--permission` and requires the results to match a plain Node run tool for tool -- and `release.sh` refuses to release when that differential was skipped. Off by default, because `--permission` is a behaviour change. A host already running on oam spawns a fresh one, since only a fresh oam can apply a process-level flag; the host's own binary is a candidate, so a bundled oam that is on neither `PATH` nor an installed location (Yaw MCP's) can still sandbox. That adds one runtime boot there, plus a `--version` probe per oam binary found. Never dropped silently: when the sandbox was requested but is not applied, the launcher prints a line saying so and how to get it applied -- under `ELECTRON_MCP_RUNTIME=node`, to remove that setting; otherwise (no usable oam, or the spawn failed), that `ELECTRON_MCP_RUNTIME=oam` makes its absence a startup error instead -- printed only once the launcher is committed to serving, so it never sits above an exit that served nothing. `true` / `yes` / `on` enable it as well as `1`, `0` / `false` / `no` / `off` disable it; that value and `ELECTRON_MCP_RUNTIME` are both trimmed and case-insensitive, and an unrecognised value of either is treated as the default and named on stderr, so a typo cannot quietly turn the fail-closed pairing (`ELECTRON_MCP_SANDBOX=1` + `ELECTRON_MCP_RUNTIME=oam`) into a fail-open one. README gains a "Runtime and sandbox" section with the fail-closed config, how to confirm the sandbox took, and the launcher's environment variables. (#25)

### Changed
- Under `ELECTRON_MCP_RUNTIME=node` on an oam host with no Node on `PATH`, the error now names its cause (`ELECTRON_MCP_RUNTIME=node on oam <version>`; it used to start with an empty subject) and says to put Node on `PATH` instead of suggesting `oam self-update`, which would not help.
- The `ELECTRON_MCP_RUNTIME=oam` "no usable oam" error, when the sandbox is also requested, says the sandbox needs one and qualifies the `ELECTRON_MCP_RUNTIME=node` suggestion (Node cannot apply it), so the advice no longer loops back to the setting the fallback note just recommended.
- Under `ELECTRON_MCP_RUNTIME=node` on an oam host at the floor with no Node on `PATH`, the error now also offers the zero-install fix: remove that setting and serve on the oam already running.
- A fallback announcement names its target ("using Node instead") only when that target is this process; a handoff to Node names it once Node has actually been found, so the line can no longer sit above "no Node was found on PATH".
- A missing `dist/index.js` on the primary in-process path now prints an `electron-mcp:` diagnostic instead of a raw stack trace.
- `electron_audit_security` strips HTML comments from `htmlContent` the way a browser reads them: a comment closes at the first `-->` or `--!>`, `<!-->` and `<!--->` are complete empty comments, and an unterminated comment runs to the end of the input. The previous `replace(/<!--[\s\S]*?-->/g)` did not know the alternative closer or the unterminated case, so a CSP meta tag or `<webview>` after one of those was audited as if rendered. Also the shape CodeQL flagged as `js/incomplete-multi-character-sanitization`.
- `scripts/update-manifests.mjs` escapes every value it writes into a Ruby double-quoted string in the Homebrew formula -- backslash, `"`, and the `#{` / `#$` / `#@` interpolation openers -- instead of the quote alone. A package description containing `#{...}` was an interpolation in the generated formula, not text. (CodeQL `js/incomplete-sanitization`.)
- `release.sh` writes a `## [x.y.z]` changelog entry for every release -- promoting `[Unreleased]` when it has content, otherwise generating one from the commit subjects since the previous tag -- keeps the Keep-a-Changelog link references current when the file has them, and takes the GitHub release notes from that entry instead of from `git log` subjects. Before this, a release with nothing under `[Unreleased]` got no entry at all, and every GitHub release page showed raw commit subjects (1.5.0 and 1.5.1 shipped that way; their notes have been rewritten from the entries below).
- package.json keywords: the core discoverability terms (claude-code, cursor, ai-agents) now come before the topic-specific ones, so they survive GitHub's 20-topic cap when topics are synced from keywords.

## [1.5.1] — 2026-09-13

### Changed
- npm and MCP Registry listing metadata: bugs URL, core keywords, and server.json title/repository/websiteUrl

### Fixed
- **The launcher header's `NO SANDBOX HERE` rationale now describes this server.** `--permission` is simply not wired up; it is not that the server would need wide-open grants. The tools compute in-process over their arguments and return markdown. Outside its test files, `src/` spawns no process, opens no socket, makes no network request, and reads no caller-supplied path; the one filesystem touch is its own `package.json`, on the tsc-only path the esbuild bundle never takes. The oam floor now carries the same reason as the other `@yawlabs/*-mcp` launchers. Comments only, no behavior change. (#16)

## [1.5.0] — 2026-09-13

### Changed
- `release.sh` waits for npm to serve the new version before publishing to the MCP Registry, whose validator reads the package from npm. A fresh release no longer fails that step with `version ... was not found (status: 404)` and needs a re-run. `SKIP_NPM_WAIT=1` bypasses the wait; `NPM_WAIT_TIMEOUT_S` retunes its 300s cap. Release tooling only; the published package is unchanged.
- README: the X follow badge moved to the bottom.

## [1.4.4] — 2026-09-13

### Fixed
- **The launcher always uses the newest oam, and the minimum is now the latest release, 0.15.2.** It used to take the FIRST oam binary it found and only then check its version, so a stale copy in an earlier location hid a current one: with oam 0.9.0 in `~/.oam/bin` and 0.15.2 on `PATH`, it ran 0.9.0. Every oam binary it can see is now asked for its version, and the newest at or above 0.15.2 wins; on a tie the installed copy keeps priority.
- **An oam host older than the floor no longer serves the server itself.** When a client ran `oam run bin/electron-mcp.mjs` with an old oam and discovery found nothing usable, or the oam it found would not start, the server ran on that old oam. When a newer oam WAS found, the handoff inherited stdio, which an oam older than 0.9.0 does not honor, so the MCP handshake never answered. An old host now hands off with piped stdio to the newest usable oam, or to Node on `PATH`, or exits with an error when there is neither.
- **A bad `OAM_BIN` no longer ends the search for oam.** A path that does not exist (previously a silent fall back to Node), an oam below the floor, or a binary that will not run is named on stderr, and discovery carries on instead of dropping straight to Node.
- **`ELECTRON_MCP_RUNTIME=node` now always means Node.** Launched under `oam run`, it hands off to Node on `PATH` rather than staying on oam.
- **An oam that fails to launch under `auto` is named on stderr.** When the chosen oam passed its version check but could not be spawned (deleted or replaced in between), the launcher fell back without a word; it now prints `failed to launch oam at <path> (<error>); using Node instead.` first. Stdio piping, signal forwarding and mirroring the child's exit all start only once the child has spawned, so a launch that fails still falls back.
- Each `oam --version` probe is bounded at 5s, so a wedged binary on `PATH` cannot hang the launch.
- The launcher header no longer claims this server shells out to a CLI or needs broad sandbox grants; its `src/` has no process spawn, project-directory read, or network client. No behavior change: oam is still run with no `--permission` flags.

## [1.4.3] — 2026-09-12

### Fixed
- **The launcher no longer spawns a nested oam when it is already running on oam.** A host that resolves this package's `bin` and launches `oam run bin/electron-mcp.mjs` — Yaw MCP does, and so does oam's sidecar regression matrix — got a second runtime underneath the first, because the launcher discovered and spawned oam without asking what it was already hosted on: measured on Windows as `oam.exe` -> a nested `oam.exe` + `conhost.exe`, two runtime boots for one server. When `process.versions.oam` clears the same 0.9.0 floor a discovered binary must, the server is now imported into the host process, exactly as the Node fallback is — no discovery, no `oam --version` probe, and `OAM_BIN` is not consulted, since the host has already chosen which oam runs. A host oam below the floor keeps the discovery path unchanged. Nothing is lost by staying in the host: this launcher wires up no `--permission` sandbox, so there is no flag a fresh oam could apply. `ELECTRON_MCP_RUNTIME=oam` is satisfied by the host oam. The decision is a pure `runtimePlan()` covered by unit tests, and the wiring by running the real bin under a preloaded `process.versions.oam`.

## [1.4.1] — 2026-08-23

### Fixed
- **The launcher no longer dies with a raw stack trace when `spawn` fails.** Node throws synchronously rather than emitting `error` for some unexecutable targets — notably a `.cmd`/`.bat` on Windows — and the `error` listener is registered *after* the `spawn` call, so it could never observe that throw. Both failure modes now route through one handler.
- **Windows `PATH` discovery accepts `oam.exe` only**, instead of walking every `PATHEXT` entry and returning an `oam.cmd` Node cannot execute. A skipped shim is still **named** in the diagnostic, so an npm-style install no longer reports as "no oam binary was found".
- **A failing in-process fallback no longer escapes as an unhandled rejection.** `void runInProcess()` discarded the promise, replacing the launcher's own diagnostic with a raw stack trace.
- **Diagnostics that precede `process.exit` are written synchronously.** stderr is async for TTYs and pipes on Windows, so the exit could truncate them. They route through one helper that also handles short writes and macOS `EAGAIN` on a non-blocking piped stderr.
- Removed a literal backspace byte (`U+0008`) from the runtime-discovery comment, which made git treat the file as binary so its diff could not be reviewed.
- **An oam that cannot be *run* is no longer reported as an *outdated* one.** The version probe returns null for several distinct causes — not executable, wrong architecture, a shim Node refuses, deleted since the stat, unparseable `--version` output — and every one produced "older than oam 0.9.0 … run `oam self-update`", pointing at the single cause it definitely was not. The two cases now carry separate wording and remedies, and the outdated message reports the version actually detected.
- **Windows: the launcher no longer hard-kills the server on the first Ctrl-C.** There are no POSIX signals on Windows — `child.kill(sig)` ignores the name and calls `TerminateProcess`, an immediate hard kill (verified: a child with a `SIGTERM` handler never runs it and dies with `code=null`). The launcher forwarded anyway, on the stated assumption that this was a "no-op on Windows", so it aborted the graceful shutdown the console's own Ctrl-C had just started and skipped the server's `process.on("exit")` cleanup. The console already delivers the event to the whole process group, so on Windows the launcher now forwards nothing.
- **A wedged server no longer leaves the launcher hanging.** Forwarding was gated on `child.killed`, which records only that `kill()` was *called* — never that the child is gone — so every signal after the first was swallowed and there was no escape hatch. Escalation is now armed by a timer on the first signal: one press is enough, and a child still alive after a 2s grace window is killed. Using a timer rather than counting signals also stops the ordinary supervisor sequence (`SIGINT` then `SIGTERM` milliseconds apart) from being misread as impatience.
- **The test suite is bounded by `--test-timeout`, so a hang cannot wedge a release.** `node:test` has no default per-test timeout, so a test awaiting an event that never arrives runs forever -- and `npm test` runs unattended inside `release.sh`, which turns a wedged release rather than a failed one. 300000ms is deliberately generous (files measure ~7.5s worst case) and converts an infinite hang into a reported failure. Note the flag is per-FILE until Node 24, and requires Node >= 20.11.0.
- **`engines.node` now declares `>=20.11.0`**, matching what the test tooling actually requires (`--test-timeout` landed in Node 20.11.0). The previous `>=20` admitted 20.0-20.10, where the flag does not exist. README updated to match.


## [1.4.0] — 2026-08-08

### Changed

- **The launcher pins an oam floor of 0.9.0**, probing `oam --version` before it hands off. Below that floor oam's `child_process` diverged from Node's: `execFile` ran its arguments through a **shell**, so an argument carrying shell metacharacters was re-split and executed; `exec` accepted a `timeout` and ignored it; `spawnSync` truncated at `maxBuffer` while reporting success; and `stdio: 'inherit'`/`'ignore'` both behaved as `'pipe'`. The floor is the same `[0, 9, 0]` every launcher in the fleet carries; this server's own `src/` issues no `child_process` calls, so what it buys here is a guarantee about the runtime underneath rather than a bug this server was hitting. Under the default `ELECTRON_MCP_RUNTIME=auto` an old oam is *not* an error — the launcher falls back to Node and **says so on stderr**, because a silent downgrade is how someone keeps running an oam they meant to update (stderr is safe; MCP frames travel on stdout). `ELECTRON_MCP_RUNTIME=oam` makes it a hard exit instead, naming both remedies (`oam self-update`, or `ELECTRON_MCP_RUNTIME=node`). A *missing* oam under `auto` still falls back with no message, unchanged from 1.3.0.
- **The version probe is the launcher's first subprocess, and it is not on the miss path.** Discovery stays stat-only, so a machine with no oam still costs nothing; the probe runs only once the launcher has already decided to spawn oam anyway — the header records 26ms median (n=12, windows-arm64), paid once per MCP session. Parsing takes the first `major.minor.patch` in the output, so a pre-release (`0.9.0-rc.1`) reads as its base version. A probe that cannot be read at all — not executable, wrong architecture, deleted between the stat and the exec — is treated as below the floor and degrades down the same path, sharing the outdated-oam wording (1.4.1 separates the two).
- **The launcher header now documents that no `--permission` sandbox is wired up**, rather than leaving the omission to look like an oversight. The rationale it records — spawning arbitrary app binaries, reading project directories, talking to whatever host:port a DevTools endpoint lands on — describes more than this server does: its tools take code and config as string input and return generated code or findings, with no process spawn, project-directory read, or network client anywhere in `src/`. No behavior change; the oam spawn argv is untouched.

### Infrastructure

- **`server.json` and `package.json` can no longer drift apart without failing the release.** `server.json` is what the Official MCP Registry reads at publish time, and it carries the version twice — top-level and `packages[].version`. `release.sh` syncs it with `jq` separately from the `npm version` bump, so an edit that updates one and not the other ships a desynced registry entry: visible to users, invisible to the release. Three assertions now live in `src/release-metadata.test.ts` — top-level version parity, per-package version parity (the jq sync writes only `packages[0]`; the assertion covers every entry and first requires the array to be non-empty), and `mcpName` == `server.json` `name`. That last one is a different drift mode: the registry keys the package by `name` while npm consumers read `mcpName`, so disagreement puts discovery and install on different identifiers. It asserts both fields are non-empty *first*, so it cannot pass vacuously if a refactor drops both. Ported from tailscale-mcp, where the check originated in May, as part of a same-day rollout across the `@yawlabs` servers. Its one live firing so far was tailscale-mcp's 0.15.0 run, which aborted at the test gate because `server.json` had been bumped ahead of `package.json` — `release.sh` bumps at step 3 and syncs `server.json` from it, so pre-syncing makes the two disagree at test time in step 2. The suite runs twice per release: `release.sh` runs `npm test` before the bump, and `prepublishOnly` re-runs it on `npm publish`, so the gate also fires *after* the bump, against the files actually being published. Test paths resolve from `import.meta.url` rather than `process.cwd()` — load-bearing, since `npm test` is `cd dist && node --test` — and `tsc` compiles the file into `dist/`, so discovery picks it up with no manifest edit.

## [1.3.0] — 2026-08-07

### Added
- Runtime launcher at `bin/electron-mcp.mjs`: the published `electron-mcp` command now prefers the [oam](https://oamjs.org) runtime and falls back to Node. `ELECTRON_MCP_RUNTIME` selects (`auto` / `oam` / `node`) and `OAM_BIN` overrides discovery. Both paths verified against the MCP surface — handshake plus all 18 tools — and behave identically. The fallback does **not** re-exec Node: npm has already started Node to run the launcher, so it is an in-process `import()` with no extra spawn.

### Changed
- `.gitignore` excludes `bin/*` rather than `bin/`, so the launcher can be re-included with a negation. A negation cannot undo a directory-level exclusion — that trap shipped a broken `bin` in postgres-mcp, where the launcher was untracked and absent from every fresh clone.
- `scripts/build-binary.mjs` pins the CLI source entry instead of deriving it from `bin`'s value, which would have resolved to `bin/electron-mcp.ts` once `bin` moved to the launcher — the breakage postgres-mcp shipped in its 0.9.0.

## [1.2.11] - 2026-05-19

### Documentation

- Carries the CHANGELOG entries for 1.2.9 and 1.2.10, which were tagged and published without their release notes. The `dist/index.js` artifact is unchanged from 1.2.10; this release exists so the npm `latest` pointer and the MCP Registry's `isLatest` flag advance past the docs-update commit, and so the GitHub Release body picks up the CHANGELOG diff.

## [1.2.10] - 2026-05-19

### Infrastructure

- `release.sh` adds an `npm whoami` pre-flight check before any mutating step (skipped when `CI=true`, which authenticates via `NODE_AUTH_TOKEN`). Without it, a local run with a stale npm session would lint, build, test, bump, commit, tag, and push -- then error at step 5 with an `E404` from the registry, leaving the tag on origin and a half-shipped state. The check fails fast with an actionable message naming both fix paths (`npm login --auth-type=web` locally, or push the tag and let `release.yml` publish). Observed on the 1.2.9 release.
- `release.yml` wraps `mcp-publisher login github-oidc` in a 3-attempt retry with linear backoff (10s, 20s). The OIDC token endpoint is GitHub's own service and occasionally returns 504 -- one such timeout failed the 1.2.9 release even though the publish step, smoke test, and `mcp-publisher` install all succeeded. A bounded retry absorbs that transient class.

## [1.2.9] - 2026-05-19

### Fixed

- `electron_lint_security` will-navigate / setWindowOpenHandler findings no longer fire on type-only references to `BrowserWindow`. The gate previously substring-matched `BrowserWindow|new BaseWindow`, so an `import type { BrowserWindow } from "electron"` or a typedef parameter triggered MEDIUM findings even when the file constructed no windows. Now requires `new BrowserWindow(...)` or `new BaseWindow(...)`, matching the gate `electron_audit_security` uses for checks #17/#18.
- `electron_audit_security` check #1 (HTTPS) excludes IPv6 loopback (`[::1]`) and the IPv4 wildcard-bind (`0.0.0.0`) in addition to `localhost` and `127.0.0.1`. electron-vite's `--host` default binds `0.0.0.0` and IPv6 dev setups emit URLs like `http://[::1]:5173` -- both are dev addresses, not security failures. A complementary regression test confirms the exclusion is not so greedy that `http://example.com` PASSes when `localhost` also appears in the file.

### Changed

- `electron_configure_csp` dropped its `framework` input. The parameter was declared in the schema (`react | vue | svelte | vanilla`) but the handler never referenced it; framework-specific CSP needs (Vue template compiler requiring `'unsafe-eval'`) are already expressible through `needsEval`. zod strips unknown keys silently, so callers still passing `framework` see no behavior change.

### Infrastructure

- `package.json` `test` and `prepublishOnly` switched to `cd dist && node --test` for test discovery. New `*.test.ts` files in `src/` are picked up automatically; previously a hardcoded four-file list silently missed any new test file. The `cd dist` CWD-walk form sidesteps the `node --test dist/` issue documented in the 1.2.3 entry (Node 22 treating `dist/index.js` as a test entry) -- auto-discovery from the CWD does not include `index.js` because it does not match the `*.test.*` / `*.spec.*` naming convention.
- `build.mjs` dropped the redundant `external: ["node:*"]`. `platform: "node"` already externalizes both bare and `node:`-prefixed built-ins, so the explicit list was a no-op.
- 35 new regression and coverage tests across previously untested branches:
  - `electron_audit_security`: IPv6 / `0.0.0.0` / `localhost` HTTPS exclusions (positive + negative), checks #5/#7/#8/#9 (webSecurity, allowRunningInsecureContent, experimentalFeatures, enableBlinkFeatures), #11/#12 (preload direct `window.*` assignment, `@electron/remote`), CSP `'unsafe-eval'`-only WARN.
  - `electron_audit_ipc_security`: "no inputs" contract message, listener-without-cleanup LOW.
  - `electron_lint_security`: type-only `BrowserWindow` does not fire; construction-with-no-guard still does.
  - `electron_diagnose_build_error`: node-gyp/MSBuild, NODE_MODULE_VERSION mismatch, EPERM, icon-format diagnoses.
  - `electron_configure_auto_update`: generic provider.
  - `electron_configure_csp`: webpack dev `'unsafe-eval'` on script-src.
  - `electron_audit_performance`: BrowserWindow count > 2, heavy preload (>10 imports), CDN-loaded resources.
  - `electron_scaffold_ipc_channel`: bidirectional code path emits both invoke/handle and on* listener.
  - `electron_generate_preload_bridge`: send-type method emits `ipcRenderer.send` with void return.
  - `electron_configure_fuses`: strict-level title labeling and value-parity with recommended (today they emit identical fuse values; the test surfaces divergence if it ever becomes intentional).
  - `electron_scaffold_project`: vue / svelte / vanilla framework branches, auto-update feature wires `electron-updater`.
  - `electron_check_deprecated_apis`: `@electron/remote` require, `runningUnderARM64Translation`.
  - `static-analysis.ts`: unterminated-string-literal handling for both `stripComments` and `stripCommentsAndStrings`.
- Full suite: 181/181.

## [1.2.8] - 2026-05-16

### Fixed

- `electron_generate_window_manager` `url` schema now blocks U+2028 (LINE SEPARATOR) and U+2029 (PARAGRAPH SEPARATOR) in addition to LF/CR. Pre-ES2019 these were string-literal line terminators that could close an emitted template literal early; ES2019+ removed that, so on Node 20+ (the engines field minimum) this is belt-and-braces.

### Changed

- `electron_generate_window_manager` schema validation messages trimmed -- dropped the "(used in generated code)" parentheticals on `id` and `url`. The messages now name what's allowed/blocked without leaking codegen internals to the MCP client.
- `scripts/smoke-published.mjs` now treats `SMOKE_VERSION=""` (a common shell typo from an unexpanded variable) identically to unset -- falls back to the local `package.json` version with a clear log instead of erroring out with a confusing "Invalid SMOKE_VERSION".

### Infrastructure

- New brittleness-resistant title-escape regression test: round-trips a title containing U+2028 / U+2029 through the generator and parses the emitted configs object via `new Function("return ({" + body + "});")`. Catches any future generator change that misses these code points, regardless of which escaper is used.
- Full suite: 146/146.

## [1.2.7] - 2026-05-16

### Fixed

- `electron_generate_window_manager` window `title` is now JSON-escaped before being interpolated into the generated config object. The previous form (`title: "${w.title}",`) broke or could smuggle code if the title contained `"`, `\`, or `\n`. JSON.stringify preserves the user's text verbatim.
- `electron_generate_window_manager` `url` field now constrained at the schema layer to reject `"`, backtick, `\`, `$`, and newlines. The url is interpolated unescaped into two places in the emitted `loadCases` -- once inside a template literal (`\`${DEV_URL}${url}\``) and once inside a string literal (`"../renderer${url}"`); the schema constraint closes both injection paths.

### Changed

- `scripts/smoke-published.mjs` SMOKE_VERSION regex tightened from `/^[\w.+-]+$/` to `/^[\w.+][\w.+-]*$/`. The earlier form allowed leading-dash values like `--registry=http://attacker` -- still a single argv token, but a flag-shaped one that `npm install` would parse as an argument rather than a version spec.

### Infrastructure

- 3 new regression tests. Full suite: 145/145.

## [1.2.6] - 2026-05-16

### Fixed

- `electron_generate_window_manager` now validates each window's `id` against `/^[A-Za-z_][\w-]*$/` at the schema layer. The id is interpolated unescaped into three places in the generated code (configs object key, parent lookup, `loadCases` switch); an id with quotes, backslashes, or newlines could have broken the output or smuggled code. The schema constraint closes all three sites in one shot.
- `electron_diagnose_build_error` Squirrel boundary tightened from `(?:[\\/]|^)Squirrel[.:\\/-]` to `[\\/]Squirrel[.:\\/-]|^Squirrel:`. The earlier form's `^` alternative + `-` suffix still matched a `squirrel-helpers` line at start-of-line; the new boundary requires an actual path separator, and the start-of-line case is reserved for the runtime's `Squirrel:` log prefix.
- `electron_audit_security` check #19 and `electron_audit_ipc_security` sender-validation regex appends `\b` after `url|origin` so properties like `senderFrame.urlPath` / `senderFrame.originX` don't false-PASS the check.

### Changed

- `scripts/smoke-published.mjs` validates `SMOKE_VERSION` against `/^[\w.+-]+$/` before interpolating into the `npm install` argv. With `shell: true`, a value like `1.0.0; rm -rf ~` would have executed the rm half.

### Added

- `scripts/smoke-published.mjs` (run via `npm run smoke:published`) installs the npm package into a fresh tempdir, connects to the MCP server over stdio, and asserts a handful of representative behaviors (tool count + prefixing, `audit_security` flags `nodeIntegration: true`, knowledge footer injection, `knowledge_version` advertises the v28-v41 range, `check_deprecated_apis` respects `electronVersion`). Goes beyond release.yml's `--version` smoke -- if a tool file is dropped by esbuild or the SDK wire contract breaks, this catches it. `SMOKE_VERSION` env var lets you smoke an older release.

### Infrastructure

- 3 new regression tests covering items above. Full suite: 142/142.

## [1.2.5] - 2026-05-16

### Fixed

- `electron_audit_security` check #19 (IPC sender validation) no longer reports PASS when code merely mentions `event.sender` -- the old regex matched `event.sender.send(...)`, which is the opposite of validation. Now requires an actual origin read (`senderFrame.url`, `senderFrame.origin`, or `sender.getURL()`). `electron_audit_ipc_security` has the same tightening.
- `electron_audit_performance` unbundled-deps check no longer false-positives on Electron Forge setups. Forge's Vite and webpack plugins (`@electron-forge/plugin-vite`, `@electron-forge/plugin-webpack`) bundle main + preload under the hood but weren't recognized as bundler signals; rollup and parcel were also missed. All four are now accepted.
- `electron_lint_security` with `fileType: "preload"` now references `electron_audit_ipc_security` in its report. The lint only checks one preload pattern (full-module exposure via `contextBridge`); the richer preload checks (raw `ipcRenderer`, missing sender validation, listener leaks, direct `window.*` assignment) live in the IPC audit tool. A CLEAN here is no longer mistaken for a comprehensive preload bill of health.
- `electron_check_deprecated_apis` now filters by `electronVersion`. A v28 user calling `session.loadExtension()` (deprecated v36) no longer gets flagged for an API that's still supported on their version.
- `electron_diagnose_build_error` no longer false-matches the bare word `squirrel` in unrelated identifiers like a `squirrel-helpers` npm package. The Squirrel signal now requires path-context (`/Squirrel.`, `\Squirrel\`, `Squirrel.exe`) or the runtime's log prefix (start-of-string `Squirrel:`).
- `electron_generate_window_manager` modal windows no longer default to a parent of `this.windows.get("main")`. Configs without a window literally named `main` (or where `main` itself is the modal) previously got parent-less modals. The generator now picks the first non-modal window's id at codegen time; when every window is modal, it emits an explicit no-parent comment instead of a broken lookup.
- `electron_audit_performance` `heavyModules` detector extended to cover ML and additional native-bindings packages: `onnxruntime-node`, `@tensorflow/tfjs-node`, `@napi-rs/canvas`, `node-canvas-prebuilt`. Eager top-level imports of these now flag as expected.
- `electron_migrate_version` breaking-changes data refreshed against electronjs.org/docs/latest/breaking-changes: v28 `setTrafficLightPosition` corrected from "renamed" to "removed (replaced by `setWindowButtonPosition`)" with severity bumped MEDIUM; misplaced v28 `WebContentsView replaces BrowserView` entry removed (deprecation actually landed in v30, already present); renderer-clipboard deprecation moved from v38 to v40 (the real deprecation version); v40 entry wording corrected from "fully removed" to "deprecated (will be removed in a future version)"; matching update to the `deprecatedApis` table.
- `electron_diagnose_build_error` recommended Visual Studio Build Tools workload directly instead of `npm install --global windows-build-tools`. The npm package was deprecated by its author years ago and emits a deprecation warning on install.

### Changed

- `src/version.ts` extracted from `src/index.ts`. The tsc-path version fallback (`createRequire(import.meta.url)("../package.json")`) is now unit-tested via `src/version.test.ts`. Previously the fallback was dead from a test perspective because the integration test always loads the esbuild bundle where `__VERSION__` is defined.

### Infrastructure

- 14 new regression tests across the changes above. Full suite: 139/139 across `static-analysis.test.js`, `integration.test.js`, `version.test.js`, and `tools/tools.test.js`.

## [1.2.4] - 2026-05-15

### Added

- Automatic publishing to the Official MCP Registry (registry.modelcontextprotocol.io) via OIDC on every release. `server.json` + `mcpName` metadata added; `release.yml` gains four steps (resolve npm publisher, mint OIDC token, push to the registry, verify) that fire after the npm publish succeeds.

### Infrastructure

- `release.yml` smoke test reworked. The previous form gated on `npm view` then ran `npx -y --version`; the two calls hit different CDN paths so `npm view` could clear while `npx` still ETARGETed on a stale mirror. Now retries the actual `npx -y @yawlabs/electron-mcp@${VERSION} --version` call directly with 30 x 10s budget (~5 min upper bound, typical < 30s). Pattern mirrors aws-mcp / tailscale-mcp.
- New `.github/workflows/deprecate.yml` (manually triggered). Uses the org `NPM_TOKEN` exactly like `release.yml` so deprecation runs don't depend on a local WebAuthn session. Inputs pass through env vars (not `${{ }}` interpolation in the run script) to prevent argv injection. Shares the `release-npm` concurrency group with `release.yml` so a deprecate run can't collide with a concurrent publish. Verify step retries `npm view` for ~3 min to outlast CDN propagation.
- `package.json` overrides bumped to clear Dependabot CVEs in transitive `@modelcontextprotocol/sdk` dependencies: `hono` 4.12.14 -> 4.12.18 (JWT NumericDate, JSX SSR CSS injection, cache Vary handling), `fast-uri` pinned `>=3.1.2` (host confusion via percent-encoded authority, path traversal via percent-encoded dot segments), `ip-address` pinned `>=10.2.0` (XSS in Address6 HTML-emitting methods). End users via `npx` are unaffected -- `dist/index.js` ships zero runtime deps and uses only the stdio transport; this is dev-graph hygiene.

### Documentation

- README "all 20 official security recommendations" tightened to "19 of the 20 that can be verified from static inputs"; the 20th (session permission handling) needs runtime context and is already flagged in the report footer. Updated in tagline, Tools list, and Examples block.
- README "Zero runtime dependencies" bullet expanded to explain that the published package's `dependencies` is `{}` and any open Dependabot alerts are against devDependencies (the SDK's optional HTTP transport surface) which the bundle does not include. Preempts the "I see 7 high CVEs" question on the repo page.

## [1.2.3] - 2026-05-13

> Note: 1.2.2 was bumped locally but never tagged or published -- the test-script issue below was caught before the tag push, so 1.2.3 shipped both the full-pass audit follow-ups originally intended for 1.2.2 AND the test-script fix.

### Fixed

- `electron_audit_ipc_security` and `electron_lint_security` `shell.openExternal` checks now reject backtick template literals containing `${...}` interpolations. The previous `SAFE_HTTPS_LITERAL` regex used `[^'"`]*` for the body, which silently accepted `` `https://example.com/${userInput}` `` -- exactly the "URL composed from user input" pattern the audit is meant to catch.
- `electron_audit_security` check #6 (CSP) now treats `session.*.webRequest.onHeadersReceived` writing a `Content-Security-Policy` header in main code as a valid CSP source. Previously the check only inspected HTML; projects following this MCP's own `electron_configure_csp` recommendation (which uses the session approach) were failing the check whenever HTML wasn't also provided.
- `electron_diagnose_build_error` packaging-issue gate extended to Linux install paths. A `MODULE_NOT_FOUND` from a deb-installed app (`/opt/<app>/`, `/usr/lib/<app>/`), snap (`/snap/`), or AppImage (`/tmp/.mount_*/` or the `AppImage` keyword) is now classified as packaging instead of the generic fallback.
- `index.ts` now rejects unknown subcommands with a non-zero exit and a usage message. A typo like `electron-mcp versoin` previously fell through to the MCP server, which blocks on stdio and looks indistinguishable from a hang.

### Changed

- `migration.ts` schema bounds and the `electron_check_deprecated_apis` default version now derive from `KNOWLEDGE_VERSION.supportedRange` / `.electronStable` instead of hardcoded 28/41. Bumping the knowledge constant in one place propagates to both the migration tool's accepted version range and the deprecated-API scanner's default.
- `electron_scaffold_project` now emits a `## Note on __dirname` section in the generated main-process file explaining the bundler-vs-raw-ESM caveat (`__dirname` is provided by the bundler but does not exist in raw ESM). Heads off a common scaffold-then-strip-the-bundler confusion.

### Infrastructure

- `unsafeOpenExternalCallSites()` and `hasUnsafeOpenExternal()` extracted to `src/static-analysis.ts`. Both `electron_audit_ipc_security` and `electron_lint_security` previously had their own copies of the safe-URL detection logic; the dedup prevents the two from drifting (which is how the template-literal `${...}` bug above existed in both places).
- Test scripts switched from `node --test dist/` to an explicit file list (`dist/static-analysis.test.js dist/integration.test.js dist/tools/tools.test.js`). Node 22's directory-mode test runner discovers any `.test.*`-suffixed file AND treats `index.js` as a discoverable test entry, so on Node 22 the package's own `dist/index.js` was being spawned during the test run and hung waiting for stdio. The explicit list pins exactly what runs and works identically across Node 20 and 22.
- Regression tests for every fix in this release, plus a new `static-analysis.test.ts` describe block pinning the safe/unsafe contract of `hasUnsafeOpenExternal` (8 cases: hardcoded https double / single / template literal, template with interpolation, non-https literal, bare variable, concatenated expression, mirror against the call-sites variant).

## [1.2.1] - 2026-05-06

### Infrastructure

This release is CI/release-pipeline only -- no source-code or tool-behavior changes.

- `release.yml` now `needs: ci` -- the ci.yml workflow is reused via `workflow_call` so a release tag can't publish unless the matrix CI run on the same ref passed first. Previously release.yml ran no pre-publish checks at the workflow level (release.sh did its own lint/test internally, but failures were buried inside the Release step's log).
- `release.yml` adds a post-publish smoke test step. Once npm view sees the new version, the runner `npx`'s the freshly published package from a temp dir and asserts `--version` matches the tag. Catches packaging regressions (missing bin shebang, bad `"files"` entry, broken esbuild output) before they hit real users. `release.sh` step 7 gains a matching provenance-attestation check.
- `release.yml` adds a top-level `concurrency` block. Group key is the literal `release-npm` so back-to-back tag pushes serialize their publish jobs through one queue instead of racing on npm. `cancel-in-progress: false` so a queued run waits its turn (losing a tag's release event is worse than waiting a minute).
- `release.sh` step 4 creates an annotated tag (`git tag -a "v${VERSION}" -m "v${VERSION}"`) instead of a lightweight one. Carries metadata (tagger, date, message) and is signing-ready. Both pushes are still explicit (`git push origin main` then `git push origin "v${VERSION}"`) so a resumed run with main already on origin still lands the tag.
- `release.sh` step 5 idempotency check queries the specific version (`npm view "@yawlabs/electron-mcp@${VERSION}" version`) rather than the package's `latest` dist-tag. The bare query returns whichever version is latest on the registry, so an out-of-band higher version would have made the script try to re-publish the current one and fail with "cannot publish over previously published version". The versioned form returns the version when it exists and empty otherwise -- correct idempotency semantics.
- `release.sh` step 6 `PREV_TAG` lookup uses `git describe --tags --abbrev=0 "v${VERSION}^"` instead of sort+grep+tail on tag names. Walks the commit graph via ancestry, so a stray future tag (e.g. someone pre-tagging v2.0.0 ahead of an actual v1.x release) sorts above the current one and corrupts a name-based "previous" lookup; ancestry isn't fooled.
- `release.sh` skips its own lint and build+test passes when `CI=true`. ci.yml's `workflow_call` gate already runs them on every supported Node version, and `prepublishOnly` rebuilds + retests inside `npm publish`, so the artifact is still verified before reaching the registry. Saves ~2 min per CI release run; local invocations still gate on lint + build + test.
- `release.sh` step 2 renamed "Build & test" (it was labeled "Test" but ran build+test); the pre-flight summary mirrors the rename.
- ci.yml matrix drops Node 18 (end-of-life on 2025-04-30) and now covers Node 20 + 22. `package.json` engines field bumps to `>=20` so the supported-version contract matches what we actually test.

## [1.2.0] - 2026-05-04

### Fixed

- `electron_audit_ipc_security` and `electron_lint_security` no longer flag `shell.openExternal("https://example.com")` as unvalidated. The previous heuristic was `!/^https?:\/\//.test(code)` which anchored to start-of-string and so never matched real source -- every call site was reported. Both tools now examine each `shell.openExternal(arg)` call individually and treat it as safe iff the first argument is a complete `https://` string literal.
- `electron_lint_security` `shell.openExternal` validation no longer false-negatives when an unrelated `path.startsWith('https://')` exists elsewhere in the file. Validation status is now computed per call site, not by file-wide trace.
- `electron_lint_security` `eval()` and `innerHTML` checks no longer fire on text inside comments or string literals (`// avoid eval()` or `"don't use eval()"`). Both checks now run against a comment-and-string-stripped copy of the input.
- `electron_audit_performance` polyfill detection no longer fires on substring matches in comments (`// core-js is bad`). The check now matches an actual `import`/`require` of the package against a comment-stripped copy.
- `electron_audit_performance` heavy-module check no longer flags the recommended lazy-load pattern -- a `require("sharp")` inside a function body. Detection is anchored to column 0, so only top-level `import ... from "sharp"` and `const ... = require("sharp")` count as eager. `await import("sharp")` (the dynamic-import lazy form) was already correctly skipped.
- `electron_audit_performance` synchronous-operation finding no longer drops the second match. The previous loop broke after the first matched pattern and emitted a single generic finding; it now collects every matched pattern (`fs *Sync calls`, `child_process *Sync`) into one consolidated finding listing all of them.
- `electron_diagnose_build_error` ASAR/packaging diagnosis now fires on Windows packaged-app paths. The packaging-issue gate was missing `\AppData\Local\`, `\Program Files\`, NSIS-style `app-X.Y.Z\` subdirectories, and `Squirrel`; a Windows `MODULE_NOT_FOUND` from inside a packaged app was previously misdiagnosed as a missing devDep.
- `electron_configure_deep_linking` generated `handleDeepLink` no longer drops the host segment of `myapp://foo/bar`. The previous form `parsed.pathname || parsed.host` returned `/bar` (host lost) for two-segment URLs and `settings` (no leading slash) for `myapp://settings`. Generated code now combines host and pathname into a single leading-slash path so route matching is consistent across all four URL shapes (`myapp://foo`, `myapp://foo/bar`, `myapp:foo`, `myapp:/foo`).
- `electron_configure_csp` dev `style-src` now honors `needsInlineStyles: false` when the bundler is `none`. Previously dev mode hardcoded `'unsafe-inline'` regardless of input. Vite and webpack still emit `'unsafe-inline'` because their HMR style injection requires it.
- `index.ts` knowledge-footer injection now appends only to string handler returns. A future tool that returns structured (object/array) data would have produced `JSON.stringify(...) + footer` -- broken JSON. All current tools return strings; the guard is preventive.

### Added

- `electron_audit_security` covers six additional checks from the official Electron security checklist: shell.openExternal validation (#14), file:// protocol usage (#15), `<webview>` tag presence (#16), will-navigate handler (#17), setWindowOpenHandler (#18), and IPC sender validation (#19). Total static-input coverage moves from 13 items to 19. The audit footer now explicitly names the items that require runtime/packaging context (session permission handling, fuse configuration) so callers know what static analysis cannot reach.
- New `src/static-analysis.ts` utility with `stripComments` and `stripCommentsAndStrings` lexical scrubbers shared by every static-analysis tool. Eliminates the recurring failure mode where regex pattern matches false-positive on text inside comments or string literals.
- `src/static-analysis.test.ts` pinning the scrubber contract: comment removal, string preservation (or stripping), `//` inside `https://` URLs not treated as a comment start, escapes don't terminate strings, multi-line strings preserve newlines for line-number alignment, unterminated block comments don't infinite-loop.
- Regression tests for every fix in this release: hardcoded-https openExternal not flagged, dynamic openExternal flagged with or without unrelated `startsWith('https')` elsewhere, eval-in-comment / eval-in-string not flagged, lazy require not flagged, `await import` not flagged, polyfill-in-comment not flagged, sync-pattern finding consolidates all matches, Windows AppData path triggers ASAR diagnosis, Squirrel keyword triggers ASAR diagnosis, deep-link path normalization, dev CSP honors `needsInlineStyles:false` for `bundler: "none"`, dev CSP keeps `'unsafe-inline'` for Vite, six new audit checks with their expected pass/warn statuses.

### Changed

- `electron_audit_security` description rewritten to honestly enumerate the 19 covered items rather than claiming "all 20 official security recommendations." The two omitted items (session permissions, fuses) are surfaced in the report footer with pointers to where they live.
- Inputs to `electron_audit_security`, `electron_audit_ipc_security`, `electron_audit_performance`, and `electron_lint_security` are run through `stripComments` (preserving string contents) before pattern matching. Checks that should ignore string content too (eval, innerHTML) additionally use `stripCommentsAndStrings`.
- Integration test for the validation-error path is now SDK-version-tolerant. It accepts any of the field name, the offending value, or the words `invalid`/`validation`/`expected` -- so a minor SDK formatting change won't break the test even though the assertion still proves the error is actionable.

### Infrastructure

- Restored CI release workflow (`.github/workflows/release.yml`) that fires on `v*` tags and publishes via the org-level `NPM_TOKEN` secret with `--provenance`. Local `release.sh <version>` still works for direct releases; the script is now dual-mode (CI vs local) so the same code path runs in both. The 1.1.1 entry below explains why CI was removed; experience showed the local-only path runs into npm WebAuthn-session expiry on every release, which CI publishing avoids entirely.
- Added `.github/workflows/ci.yml` for build + lint + test on every push and pull request to main. Matrix covers Node 18 / 20 / 22.

## [1.1.1] - 2026-04-24

### Infrastructure

- Removed `.github/workflows/release.yml` and `.github/workflows/ci.yml`. Releases are now cut exclusively via `./release.sh <version>` from a maintainer's machine; lint, build, and test gates still run inside the script before publish. No behavior change in the published package.
- `release.sh` trimmed of dead CI branches (`IS_CI`, `GITHUB_REF_NAME`, `--provenance`). Tag is now pushed explicitly so lightweight tags work alongside annotated ones.

## [1.1.0] - 2026-04-24

### Fixed
- `electron_generate_window_manager` modal windows were never actually modal: the scaffolded code put `parent: this.windows.get('main')` inside a class-field initializer, which evaluates at construction time when no windows exist yet, so the `parent` option was frozen at `undefined`. Generated `createWindow` now resolves the parent at call time from the live windows map.
- `electron_audit_security` and `electron_explain_process_model` no longer emit "Electron NaN" when `electronVersion` is unparseable. `parseInt` results are guarded with `Number.isFinite` and fall back to `KNOWLEDGE_VERSION.electronStable`.
- `electron_audit_security` check #1 (HTTPS) was running against `browserWindowConfig`, which almost never contains URLs -- the check rarely fired in practice. It now scans whichever code inputs are provided and catches `http://` in main-process `loadURL`/`loadFile` calls.
- `electron_diagnose_build_error` no longer attributes every `MODULE_NOT_FOUND` to ASAR packaging. A bare "cannot find module 'foo'" (from a missed devDep) is not diagnosed; the packaging diagnosis now requires a packaging-specific signal (`app.asar`, `resourcesPath`, `extraResources`, `.app/Contents`).
- `electron_configure_deep_linking` exported `handleDeepLinkOnLaunch` but never showed the caller where to invoke it, so cold-start deep links on Windows and Linux were silently broken for anyone following the scaffold. Output now includes a "Wire into the Main Entry Point" section calling it inside `app.whenReady()`.

### Added
- `mainCode` input on `electron_audit_security`. Scanned by the HTTPS check so insecure URLs in `loadURL`/`loadFile` are caught.
- Regression tests covering every fix in this release (modal parent resolution, NaN fallback, `http://` in mainCode, bare MODULE_NOT_FOUND not misattributed, packaging-signal MODULE_NOT_FOUND is attributed, `handleDeepLinkOnLaunch` call site shown).

### Changed
- Unified severity taxonomy across every audit tool to `CRITICAL | HIGH | MEDIUM | LOW`. Previously `electron_audit_ipc_security` used `WARNING` for listener-without-cleanup and `sendSync`; both are now `LOW`. Output is markdown (no structured severity field), so downstream consumers that render the report as text are unaffected.
- Replaced Unicode punctuation in tool output with ASCII equivalents (em-dashes -> `--`, en-dashes -> `-`, arrows `-> <- <->`, `!=` for `≠`, `*` for bullets) to prevent Windows ConPTY mojibake. Box-drawing characters in ASCII-art diagrams are intentionally preserved.
- `electron_diagnose_build_error` CSP check in `electron_audit_security` dropped a redundant case-sensitive regex branch (the `/i` flag already covers both cases).
- Test suite now derives `EXPECTED_TOOL_COUNT` from the per-category tool arrays instead of hard-coding `18`, so adding a tool only requires updating one place.

### Infrastructure
- Documented the `hono` / `@hono/node-server` overrides in `CLAUDE.md`. They pin transitive dependencies of `@modelcontextprotocol/sdk`'s HTTP transport.
- Added a comment in `migration.ts` explaining why deprecated-API entries with `deprecated < 28` (e.g., `@electron/remote` deprecated v14) are intentionally kept -- the scanner reports them regardless of current version, while the migration tool filters by the v28-v41 range.

## [1.0.0] - 2026-04-20

First stable release. The tool surface is frozen: 18 tools across IPC, security, build, migration, performance, and reference categories. Future breaking changes will bump the major.

### Changed
- **Breaking:** `electron_migrate_version` now accepts `currentVersion`/`targetVersion` in the range v28–v41, matching the actual coverage of the embedded breaking-changes table. Previously the schema accepted v20–v41 but silently returned "no changes recorded" for anything below v28. Callers migrating from very old Electron should consult the official release notes directly.
- `KNOWLEDGE_VERSION.supportedRange` narrowed from `{min: 20, max: 41}` to `{min: 28, max: 41}` to reflect the truth. README updated to match.

### Added
- Per-field length caps on every code-scanning input (`preloadCode`, `mainCode`, `rendererCode`, `packageJson`, `htmlContent`, `browserWindowConfig`, `errorOutput`, `code`) so pathological inputs cannot stall regex analysis or exhaust memory. Maximum 500 KB per field.
- Length caps on scaffolder identifier/type fields (`channelName`, `args`, `returnType`, `apiNamespace`, bridge `methods[]`) so template interpolation can't be abused to produce huge outputs. Bridge `methods` array capped at 50 entries.
- Regression test: a 500 KB benign input to `electron_lint_security` must return in under a second (guards against regex-backtracking regressions).
- Integration test now asserts validation errors include the offending field name so MCP clients and their agents can act on the message.
- `electron_knowledge_version` test now pins the supported range string so a future drift between schema and advertised range is caught by CI.

## [0.2.1] — 2026-04-16

### Fixed
- `electron_scaffold_ipc_channel` no longer emits a syntactically-invalid preload bridge with a leading comma when the channel direction is `main-to-renderer`. The template now assembles method entries from an array and joins them, so only directions that produce a method contribute a member to the exposed object.
- `electron_audit_ipc_security` now catches method-reference exposure like `contextBridge.exposeInMainWorld("api", { send: ipcRenderer.send })` in addition to bare `ipcRenderer` exposure. The previous regex only matched when the object contained a bare `ipcRenderer` value.
- `electron_configure_deep_linking` generated main-process code that called `path.resolve(...)` without importing `node:path`. The scaffolded snippet now imports `path` alongside `app` and `BrowserWindow`.
- `electron_diagnose_build_error` now respects its `platform` and `buildTool` inputs — previously the schema accepted them and they were silently ignored, so a Linux/webpack caller would still get macOS-signing and electron-builder sections in the output. The report header also records the scoping.
- `electron_audit_security` (CSP check) now flags `unsafe-inline` on its own, not only when paired with `unsafe-eval`. The previous logic only surfaced `unsafe-inline` inside a message gated by the `unsafe-eval` branch.
- `electron_audit_security` version-support guidance no longer hardcodes a specific Electron version window. The supported-range floor is now derived from `KNOWLEDGE_VERSION.electronStable` so the advice stays accurate after knowledge bumps.
- `electron_audit_security` raw-`ipcRenderer`-exposure regex now uses the same bounded pattern as `electron_audit_ipc_security`, fixing false negatives on nested-brace preload objects.

### Infrastructure
- Added `.gitattributes` enforcing LF line endings for all text files so Windows contributors don't produce CRLF-tainted commits that trip Biome formatter checks.
- `release.sh` now pushes with `--follow-tags` instead of `--tags`, matching the documented YawLabs release workflow.
- Added regression tests for every bug fixed in this release.

## [0.2.0] — 2026-04-13

### Added
- New tool `electron_knowledge_version` returning metadata about the embedded Electron knowledge (last-verified date, Electron stable at verification, supported version range, source URLs).
- Knowledge-freshness footer appended to every knowledge-bearing tool response so AI consumers always know the vintage of embedded advice.
- `KNOWLEDGE.md` documenting the embedded-knowledge update checklist when Electron ships a new major.
- Integration test suite that spawns the built binary and exercises it through the real MCP SDK stdio client (tool list, tool call, error path, version subcommand, footer injection).
- Behavioral tests for every tool (previously only 4 of 17 tools had behavioral coverage). Total tests grew from 11 to 55.

### Fixed
- `electron_audit_ipc_security` no longer produces a false-positive "raw ipcRenderer exposure" finding when the preload wraps `ipcRenderer.invoke`/`.on`/`.send` inside a closure. The detection regex now only matches `ipcRenderer` when it's a bare value in the exposed object, not when it's a call target.

## [0.1.0] — 2026-04-12

### Added
- Initial release with 17 tools: IPC scaffolding (5), security auditing (4), build & distribution (4), version migration (2), performance (1), reference (1).
- Zero runtime dependencies (single bundled `dist/index.js`).
- CI release workflow on `v*` tags using org-scoped `NPM_TOKEN`.
