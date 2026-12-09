/**
 * Checks on release.sh's mcp-publisher pin, its registry-token gate and its
 * resume path. The shell helpers are exercised for real: each is cut out of
 * release.sh by name and run in bash, so a test reads the function that
 * ships, not a copy of it. Nothing here touches the network.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// One level below the repo root in both layouts (src/ and the compiled dist/).
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const releaseSh = readFileSync(resolve(repoRoot, "release.sh"), "utf-8");

/** The source of a top-level `name() {` ... `}` function in release.sh. */
function shellFunction(name: string): string {
  const start = releaseSh.indexOf(`\n${name}() {\n`);
  assert.ok(start >= 0, `release.sh no longer defines ${name}()`);
  const end = releaseSh.indexOf("\n}\n", start);
  assert.ok(end > start, `${name}() has no closing brace at column 0`);
  return releaseSh.slice(start + 1, end + 3);
}

// Git Bash, or any bash on PATH. On Windows the first `bash` can also be a
// WSL stub with no distribution; that is "no working bash", not a failure.
const bashWorks = (() => {
  const probe = spawnSync("bash", ["-c", "echo ok"], { encoding: "utf8", timeout: 30_000 });
  return probe.status === 0 && probe.stdout.trim() === "ok";
})();
const noBash = bashWorks ? false : "no working bash on PATH";

/** Run `script` in bash after defining the named release.sh functions. */
function runBash(
  functions: string[],
  script: string,
  opts: { cwd?: string; env?: Record<string, string> } = {},
): { status: number | null; stdout: string; stderr: string } {
  const prelude = [
    "set -uo pipefail",
    // release.sh's own helpers, reduced to what a test can read back.
    'fail() { echo "FAIL: $1" >&2; exit 1; }',
    'info() { echo "INFO: $1"; }',
    'warn() { echo "WARN: $1" >&2; }',
    ...functions.map(shellFunction),
  ].join("\n");
  const r = spawnSync("bash", ["-c", `${prelude}\n${script}`], {
    cwd: opts.cwd,
    env: { ...process.env, ...opts.env },
    encoding: "utf8",
    timeout: 120_000,
  });
  return { status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

describe("release.sh mcp-publisher pin", () => {
  it("pins mcp-publisher 1.8.23 by version, not latest", () => {
    assert.match(releaseSh, /^ {2}MCP_PUBLISHER_VERSION=1\.8\.23$/m);
    assert.doesNotMatch(releaseSh, /releases\/latest\/download/);
    assert.ok(
      releaseSh.includes(
        '"https://github.com/modelcontextprotocol/registry/releases/download/v${MCP_PUBLISHER_VERSION}/mcp-publisher_${OS}_${ARCH}.tar.gz"',
      ),
      "the download URL does not name the pinned version",
    );
  });

  it("embeds the official v1.8.23 tarball SHA-256 for each of the six platforms, and nothing else", () => {
    // From upstream's registry_1.8.23_checksums.txt.
    const expected: Record<string, string> = {
      darwin_amd64: "6f322f40c026617fa52d12fc759a180cb39a1b5faa4f6952d214985cb5dbb734",
      darwin_arm64: "8de65360d7f6334132f71418459eed525932f57f664bfaf1b9923b9df35c3a00",
      linux_amd64: "d338561760933e87af6dfce4673b0b9e76d2bb7b954f8d090a9285a77a2d449c",
      linux_arm64: "e51a5525015dafba9ec38a5a2efc624b9a224c0a5f6263332656b6e7ed53edf8",
      windows_amd64: "69addf31645af2fb8f2ca488efb5176237441f4b18e36f4fd55f9520a8980bcc",
      windows_arm64: "fb9ca557dcdcf13936b50f1ad06049c728d26c0682d99ce1ffc186bdcb2bbdd6",
    };
    const table = Object.fromEntries(
      [...releaseSh.matchAll(/^ {4}([a-z]+_[a-z0-9]+)\) +MP_SHA256=([0-9a-f]+) ;;$/gm)].map((m) => [m[1], m[2]]),
    );
    assert.deepEqual(table, expected);
    // Any other os/arch gets no hash, and no hash is a stop unless the
    // operator named their own binary.
    assert.match(releaseSh, /^ {4}\*\) MP_SHA256="" ;;$/m);
    assert.match(
      releaseSh,
      /\[ -n "\$MP_SHA256" \] \|\| fail "No pinned mcp-publisher checksum for \$\{OS\}\/\$\{ARCH\} -- set MCP_PUBLISHER/,
    );
  });

  it("verifies the tarball before installing it, and caches per version and os/arch with a sidecar", () => {
    const verify = releaseSh.indexOf('if [ "$MP_GOT_SHA" != "$MP_SHA256" ]; then');
    assert.ok(verify >= 0, "no tarball hash check");
    assert.ok(verify < releaseSh.indexOf('tar xzf "$MP_TMP/mp.tar.gz"'), "extracted before the hash check");
    assert.match(releaseSh, /refusing to install it"/);
    assert.match(
      releaseSh,
      /MP="\$HOME\/\.local\/bin\/mcp-publisher-v\$\{MCP_PUBLISHER_VERSION\}-\$\{OS\}_\$\{ARCH\}"/,
    );
    assert.match(releaseSh, /MP_SIDECAR="\$\{MP\}\.sha256"/);
    assert.match(releaseSh, /\[ "\$\(sed -n 's\/\^tarball=\/\/p' "\$MP_SIDECAR"\)" = "\$MP_SHA256" \]/);
    assert.match(releaseSh, /\[ "\$\(sed -n 's\/\^binary=\/\/p' "\$MP_SIDECAR"\)" = "\$\(mp_sha256 "\$MP"\)" \]/);
    // The sidecar is written only after the hash check, and last.
    assert.ok(verify < releaseSh.indexOf('> "$MP_SIDECAR"'), "sidecar written before the hash check");
    // The old unversioned cache path is never read again.
    assert.doesNotMatch(releaseSh, /\$HOME\/\.local\/bin\/mcp-publisher\}/);
    // Cached or fresh, the binary has to report the pin.
    assert.ok(releaseSh.includes('*"mcp-publisher ${MCP_PUBLISHER_VERSION} "*) ;;'));
  });

  it("takes ARCH from mcp_publisher_arch, never from uname -m alone", () => {
    assert.doesNotMatch(releaseSh, /^\s*ARCH=\$\(uname -m/m);
    assert.match(
      releaseSh,
      /ARCH=\$\(mcp_publisher_arch "\$OS" "\$\(uname -m\)" "\$\{PROCESSOR_ARCHITEW6432:-\}" "\$\{PROCESSOR_ARCHITECTURE:-\}" "\$\{PROCESSOR_IDENTIFIER:-\}"\)/,
    );
  });

  it("mcp_publisher_arch maps each host to its asset arch", { skip: noBash }, () => {
    const cases: Array<[string, string[], string]> = [
      // x64 Git Bash on ARM64 Windows: everything but PROCESSOR_IDENTIFIER says x64.
      [
        "x64 Git Bash under emulation on ARM64",
        ["windows", "x86_64", "", "AMD64", "ARMv8 (64-bit) Family 8 Model 1"],
        "arm64",
      ],
      ["native ARM64 Windows", ["windows", "x86_64", "", "ARM64", "ARMv8 (64-bit)"], "arm64"],
      ["WOW64 on ARM64", ["windows", "i686", "ARM64", "x86", "ARMv8 (64-bit)"], "arm64"],
      ["x64 Windows", ["windows", "x86_64", "", "AMD64", "Intel64 Family 6 Model 154"], "amd64"],
      ["linux aarch64", ["linux", "aarch64", "", "", ""], "arm64"],
      ["linux x86_64", ["linux", "x86_64", "", "", ""], "amd64"],
      ["darwin arm64", ["darwin", "arm64", "", "", ""], "arm64"],
      ["darwin x86_64", ["darwin", "x86_64", "", "", ""], "amd64"],
      // PROCESSOR_* are Windows-only; a stray one elsewhere must not count.
      ["linux x86_64 with a stray ARMv8 identifier", ["linux", "x86_64", "", "", "ARMv8"], "amd64"],
    ];
    const script = cases.map(([, args]) => `mcp_publisher_arch ${args.map((a) => `'${a}'`).join(" ")}`).join("\n");
    const r = runBash(["mcp_publisher_arch"], script);
    assert.equal(r.status, 0, r.stderr);
    const got = r.stdout.trim().split(/\r?\n/);
    cases.forEach(([label, , want], i) => assert.equal(got[i], want, label));
  });
});

describe("release.sh registry token gate", () => {
  // The token travels through the environment, so neither bash quoting nor a
  // CR in the value can be lost on the way in.
  function accepted(token: string): boolean {
    const r = runBash(["registry_token_accepted"], 'registry_token_accepted "$TOK" && echo yes || echo no', {
      env: { TOK: token },
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.trim() === "yes";
  }

  it("accepts a real-shaped classic PAT", { skip: noBash }, () => {
    assert.equal(accepted(`ghp_${"aB3".repeat(12)}`), true);
  });

  it("refuses a bare ghp_, a ghp_ token with a trailing CR, and a gho_ token", { skip: noBash }, () => {
    const pat = `ghp_${"aB3".repeat(12)}`;
    assert.equal(accepted("ghp_"), false, "bare ghp_");
    assert.equal(accepted(`${pat}\r`), false, "trailing CR from a CRLF ~/.bash_profile line");
    assert.equal(accepted(`gho_${"aB3".repeat(12)}`), false, "gho_ OAuth token");
    assert.equal(accepted(`github_pat_${"aB3".repeat(12)}`), false, "fine-grained PAT");
    assert.equal(accepted(""), false, "empty");
  });

  it("names a malformed ghp_ token as such, without printing it", { skip: noBash }, () => {
    const pat = `ghp_${"aB3".repeat(12)}`;
    const r = runBash(["registry_token_accepted", "resolve_registry_auth"], "resolve_registry_auth", {
      env: { MCP_REGISTRY_TOKEN: `${pat}\r` },
    });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /starts with ghp_ but is not a whole classic PAT/);
    assert.ok(!r.stderr.includes(pat), "the token was printed");
  });
});
