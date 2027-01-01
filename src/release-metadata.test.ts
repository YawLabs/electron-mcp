import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

// Resolve via import.meta.url so this works regardless of process.cwd(). The
// file lives one level below the repo root in both layouts -- src/ under vitest,
// dist/ for the compiled node:test run -- so the same hop reaches the root.
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(rel: string): Record<string, unknown> {
  return JSON.parse(readFileSync(resolve(repoRoot, rel), "utf-8")) as Record<string, unknown>;
}

describe("release metadata", () => {
  // server.json is what the Official MCP Registry reads at publish time. It
  // carries the version twice (top-level + packages[].version) and release.sh
  // bumps it separately from package.json. Without this, an edit that updates
  // one but not the other ships a desynced registry entry -- and the failure
  // only surfaces to users, never to the release.
  //
  // Ported from tailscale-mcp, which was the only server that had it. It earned
  // its keep immediately: it caught a version skew during the 0.15.0 release
  // that every other repo would have published silently.
  it("server.json top-level version matches package.json", () => {
    const pkg = readJson("package.json");
    const server = readJson("server.json");
    assert.equal(
      server.version,
      pkg.version,
      `server.json version (${String(server.version)}) must match package.json version (${String(pkg.version)})`,
    );
  });

  it("server.json packages[].version all match package.json", () => {
    const pkg = readJson("package.json");
    const server = readJson("server.json");
    const packages = server.packages as Array<{ version: string; identifier?: string }> | undefined;
    assert.ok(Array.isArray(packages) && packages.length > 0, "server.json must declare at least one package");
    for (const entry of packages ?? []) {
      assert.equal(
        entry.version,
        pkg.version,
        `server.json packages entry (${entry.identifier ?? "<unnamed>"}) version (${entry.version}) must match package.json version (${String(pkg.version)})`,
      );
    }
  });

  it("mcpName in package.json matches server.json name", () => {
    // A different drift mode: the registry keys the package by `name`, the npm
    // consumer reads `mcpName`. Disagreement puts discovery and install on
    // different identifiers.
    const pkg = readJson("package.json");
    const server = readJson("server.json");
    // Both must be present, or the equality below passes vacuously when a
    // refactor drops both fields.
    assert.ok(
      typeof pkg.mcpName === "string" && (pkg.mcpName as string).length > 0,
      "package.json must declare a non-empty `mcpName`",
    );
    assert.ok(
      typeof server.name === "string" && (server.name as string).length > 0,
      "server.json must declare a non-empty `name`",
    );
    assert.equal(pkg.mcpName, server.name, "package.json mcpName must equal server.json name");
  });

  // The MCP Registry schema caps `description` at 100 code points and
  // constrains `name`; release.sh publishes to the registry only AFTER npm,
  // so an over-long description fails a release half-way through. The same
  // limits yaw-mcp's release.sh pre-flight enforces, checked here instead so
  // every `npm test` (and therefore release.sh's test step) catches them.
  it("server.json description is 1..100 code points", () => {
    const server = readJson("server.json");
    assert.equal(typeof server.description, "string", "server.json must declare a string `description`");
    const length = [...(server.description as string)].length;
    assert.ok(
      length >= 1 && length <= 100,
      `server.json description is ${length} code points; the MCP Registry allows 1..100`,
    );
  });

  it("server.json name matches the io.github namespace pattern", () => {
    const server = readJson("server.json");
    assert.match(String(server.name), /^io\.github\.[A-Za-z0-9-]+\/[a-z0-9-]+$/);
  });
});

describe("release.sh MCP Registry calls", () => {
  const releaseSh = readFileSync(resolve(repoRoot, "release.sh"), "utf-8");

  it("the MCP Registry token must be a classic PAT, checked in pre-flight and again at step 7", () => {
    // aws-mcp v2.7.6: `gh auth token` gave a gho_ token, the registry answered
    // 401 "This type of token is not accepted" -- after npm and the GitHub
    // release. The interactive device-flow login cannot publish an org
    // namespace (403), so a classic PAT in MCP_REGISTRY_TOKEN is the one
    // supported route.
    const preflight = releaseSh.indexOf("if [ -f server.json ]; then\n  resolve_registry_auth\n");
    assert.ok(preflight >= 0, "pre-flight no longer resolves the registry credential");
    assert.ok(releaseSh.indexOf("resolve_registry_auth() {") < preflight, "called before it is defined");
    assert.ok(preflight < releaseSh.indexOf('step 1 "Lint"'), "resolved after step 1");
    assert.match(releaseSh, /if ! registry_token_accepted "\$MCP_REGISTRY_LOGIN_TOKEN"; then/);
    assert.ok(
      releaseSh.includes('[[ "$1" =~ ^ghp_[A-Za-z0-9]+$ ]]'),
      "registry_token_accepted is not the anchored ghp_ match",
    );
    // Re-resolved at step 7 (house rule: re-read at each step boundary).
    const step7 = releaseSh.indexOf('step 7 "Publish to MCP Registry"');
    assert.ok(releaseSh.indexOf("\n  resolve_registry_auth\n", step7) > step7, "step 7 does not re-resolve");
    // No gh-token fallback: it yields a refused credential.
    assert.doesNotMatch(releaseSh, /=\$\(gh auth token/);
    assert.doesNotMatch(releaseSh, /MCP_REGISTRY_TOKEN:=/);
    assert.doesNotMatch(releaseSh, /^\s*MCP_REGISTRY_TOKEN=/m);
    // Every login, first and on retry, uses the checked token -- handed over in
    // MCP_GITHUB_TOKEN (mcp-publisher reads it when -token is empty), never on
    // the command line, where it would show in the process list.
    const logins = [...releaseSh.matchAll(/^[^\n]*"\$MP" login github[^\n]*/gm)].map((m) => m[0]);
    assert.equal(logins.length, 2);
    for (const login of logins) {
      assert.match(
        login,
        /^\s*MCP_GITHUB_TOKEN="\$MCP_REGISTRY_LOGIN_TOKEN" mcp_bounded "\$MP" login github >\/dev\/null \\$/,
      );
      assert.doesNotMatch(login, /-token/);
    }
    // No executable line or operator hint passes -token (comments may name the flag).
    const code = releaseSh.split("\n").filter((line) => !line.trimStart().startsWith("#"));
    assert.deepEqual(
      code.filter((line) => /login github[^\n]*-token/.test(line)),
      [],
    );
  });

  // mcp-publisher waits for the registry's answer with no limit of its own, so
  // release.sh runs each call to it -- every login and every publish attempt --
  // through mcp_bounded, its time limit. A call added or edited without it
  // would hang the release on a registry that never answers.
  it("runs every mcp-publisher login and publish through mcp_bounded", () => {
    const calls = releaseSh
      .split("\n")
      .filter((line) => !line.trimStart().startsWith("#") && /"\$MP" (login|publish)\b/.test(line));
    assert.ok(
      calls.filter((line) => line.includes('"$MP" login')).length >= 2,
      "release.sh: fewer than two mcp-publisher logins found -- has the call shape changed?",
    );
    assert.ok(
      calls.some((line) => line.includes('"$MP" publish')),
      "release.sh: no mcp-publisher publish found -- has the call shape changed?",
    );
    for (const line of calls) {
      assert.match(
        line,
        /mcp_bounded "\$MP" (login|publish)\b/,
        `release.sh runs mcp-publisher without its time limit: ${line.trim()}`,
      );
    }
  });

  // A first login the limit stopped is the registry not answering, not a bad
  // token: mcp_login_fail says so, where a bare fail would blame the token.
  it("fails a first login through mcp_login_fail", () => {
    assert.match(releaseSh, /^mcp_login_fail\(\) \{$/m);
    assert.match(releaseSh, /mcp_login_fail "mcp-publisher login failed/);
    assert.doesNotMatch(releaseSh, /\bfail "mcp-publisher login failed/);
    // The registry decides the namespace grant at login but refuses only at
    // publish, so a login failure that names a token scope blames something
    // that cannot cause it.
    assert.doesNotMatch(releaseSh, /mcp_login_fail "[^"]*read:org/);
  });

  // A proxy's refusal is matched right after the quoted URL, so a reason
  // phrase with a colon counts and a server's bytes echoed inside Go's quotes
  // do not; and a publish refused with a 403 gets its note, from a flag taken
  // before the publish log is removed.
  it("matches a proxy's refusal after the URL, and notes a 403 on publish", () => {
    assert.ok(releaseSh.includes('error sending request: [A-Z][a-z]+ "[^"]*": ('), "anchored proxy pattern");
    assert.match(releaseSh, /MCP_REFUSED_NAMESPACE=true; fi\n\s*rm -f "\$MCP_PUBLISH_LOG"/);
    assert.ok(releaseSh.includes("A 403 on publish is the registry refusing the io.github.YawLabs namespace"));
  });

  // The workstation is the only publisher: there is no workflow to hand off
  // to, so a CI-mode branch is dead code that can only mislead a reader.
  it("has no CI-mode or workflow hand-off path", () => {
    assert.doesNotMatch(releaseSh, /\bIS_CI\b|GITHUB_REF_NAME|release\.yml|--provenance|gh run (watch|list)/);
  });

  // The first mcp_bounded call sets the limit up; a flag inherited from the
  // environment must not stand in for that.
  it("sets the time limit up itself, whatever the environment carries", () => {
    assert.match(releaseSh, /^MCP_TIMEOUT_READY=""$/m);
  });
});

describe("server.json against the MCP Registry's field limits", () => {
  // v0.18.0 of postgres-mcp hit this in production: the registry checks these
  // fields at publish, which runs AFTER npm publish, so a violation leaves the
  // version live on npm with no registry entry until a re-run. release.sh
  // checks the same fields before the version bump; this keeps `npm test`
  // honest about them too. Numbers from the 2025-12-11 schema server.json
  // declares; lengths are CODE POINTS, which is what JSON Schema maxLength
  // counts.
  const pkg = readJson("package.json");
  const server = readJson("server.json");
  const releaseSh = readFileSync(resolve(repoRoot, "release.sh"), "utf-8");

  it("has a 1-100 code point title when it declares one", () => {
    if (server.title === undefined) return;
    const length = typeof server.title === "string" ? [...server.title].length : -1;
    assert.ok(length >= 1 && length <= 100, `server.json title is ${length} code points; the registry allows 1-100`);
  });

  it("declares the npm package by its package.json name, over stdio", () => {
    const packages = server.packages as Array<{
      identifier?: string;
      registryType?: string;
      transport?: { type?: string };
    }>;
    assert.equal(packages[0]?.registryType, "npm");
    assert.equal(packages[0]?.identifier, pkg.name);
    assert.equal(packages[0]?.transport?.type, "stdio");
  });

  it("release.sh checks these limits before the version bump", () => {
    const guard = releaseSh.indexOf("REGISTRY_FIELD_ERRS=$(node -e");
    assert.ok(guard > 0, "release.sh: no MCP Registry field-limit guard found");
    const bumpAt = releaseSh.indexOf('npm version "$VERSION" --no-git-tag-version');
    assert.ok(bumpAt > 0, "release.sh: version bump not found");
    assert.ok(guard < bumpAt, "the field-limit guard must run before the version bump dirties the tree");
    assert.match(releaseSh, /dLen > 100/, "the guard must enforce the 100-code-point description cap");
    assert.match(releaseSh, /tLen > 100/, "the guard must enforce the 100-code-point title cap");
    assert.match(releaseSh, /registryType !== "npm"/, "the guard must check packages[0].registryType");
    assert.match(releaseSh, /server\.json violates the MCP Registry schema/, "the guard must fail the release");
  });
});
