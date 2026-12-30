// What makes a worktree safe to remove. Run: node test/rules.mjs
import { derive, workTitle, matchesSearch, parseBranches } from "../plugin.js";
const now = 2e9, old = now - 30 * 86400;
const t = (name, wt, facts, want) => {
  const d = derive({ path: "/x", name: "x", branch: "b", oid: "abc", mtime: old, commitAt: old, known: true, ahead: 0, upstream: "origin/b", aheadUpstream: 0, ...wt }, facts, now, 14);
  console.log(d.state === want ? "ok  " : "FAIL", name, "->", d.state);
  if (d.state !== want) process.exitCode = 1;
};
t("merged, clean, pushed", { ahead: 3 }, { status: { n: 0 }, pr: { state: "MERGED", head: "abc" } }, "ready");
t("merged, 2 unpushed", { ahead: 3, aheadUpstream: 2 }, { status: { n: 0 }, pr: { state: "MERGED", head: "abc" } }, "idle");
t("merged, dirty", { ahead: 3 }, { status: { n: 4 }, pr: { state: "MERGED", head: "abc" } }, "dirty");
t("no new commits, old", {}, { status: { n: 0 } }, "ready");
t("no new commits, today", { mtime: now - 3600, commitAt: now - 3600 }, { status: { n: 0 } }, "idle");
t("4 commits, no upstream", { ahead: 4, upstream: "" }, { status: { n: 0 } }, "idle");
t("detached on remote", { branch: "", known: false }, { status: { n: 0, remoteless: 0 } }, "detached");
t("detached, local commits", { branch: "", known: false }, { status: { n: 0, remoteless: 2 } }, "detached");
t("status unknown", {}, {}, "idle");
t("missing folder", { missing: true }, {}, "missing");
t("locked", { locked: true }, { status: { n: 0 }, pr: { state: "MERGED", head: "abc" } }, "locked");
t("squash merge with missing upstream at the same commit", { ahead: 3, gone: true }, { status: { n: 0 }, pr: { state: "MERGED", head: "abc" } }, "ready");
t("reused branch has commits after merge", { ahead: 2 }, { status: { n: 0 }, pr: { state: "MERGED", head: "def" } }, "idle");
t("no commit identity", { oid: "" }, { status: { n: 0 } }, "idle");
t("old but active PR", {}, { status: { n: 0 }, pr: { state: "OPEN" } }, "open");
t("managed elsewhere", {}, { status: { n: 0 }, tool: { id: "conductor" } }, "managed");
t("agent waiting", {}, { status: { n: 0 }, work: { state: "waiting" } }, "working");
t("open PR, checks failing", { ahead: 2, mtime: now - 3600, commitAt: now - 3600 }, { status: { n: 0 }, pr: { state: "OPEN", checks: "failing" } }, "attention");
t("open PR, approved", { ahead: 2, mtime: now - 3600, commitAt: now - 3600 }, { status: { n: 0 }, pr: { state: "OPEN", review: "APPROVED", checks: "passing" } }, "open");
t("open PR with local edits shows the edits", { ahead: 2 }, { status: { n: 2 }, pr: { state: "OPEN" } }, "dirty");
t("agent working", {}, { status: { n: 0 }, pr: { state: "MERGED", head: "abc" }, work: { state: "working", at: now } }, "working");

import { parsePrs, checkState, prSummary, parseScan, parseDiscover, pluginUpdateState, toolOf, parseAppIcon, parseConductorIds, parseApps, toolOpenAction, isNavFailure } from "../plugin.js";
const prs = parsePrs([
  JSON.stringify([{ number: 7, state: "OPEN", headRefName: "a", url: "https://github.com/o/r/pull/7", title: "Add thing", isDraft: false, reviewDecision: "APPROVED" },
    { number: 3, state: "CLOSED", headRefName: "a", url: "https://github.com/o/r/pull/3" }, { number: 9, state: "MERGED", headRefName: "b", url: "u9" }]),
  "K\thttps://github.com/o/r/pull/7\tSUCCESS,IN_PROGRESS,SUCCESS",
].join("\n"));
const c = (name, ok) => { console.log(ok ? "ok  " : "FAIL", name); if (!ok) process.exitCode = 1; };
c("open PR wins over an older closed one", prs.a.number === 7 && prs.a.review === "APPROVED");
c("checks attach to their PR", prs.a.checks === "running" && prs.b.checks === "");
c("failing beats running", checkState("SUCCESS,FAILURE,IN_PROGRESS") === "failing" && checkState("SUCCESS,SKIPPED,NEUTRAL") === "passing" && checkState("") === "");
c("PR summary reads well", prSummary(prs.a) === "Approved · checks running" && prSummary(prs.b) === "Merged");
c("gh failure is not an empty list", parsePrs("") === null);

const scanned = parseScan([
  "F\t~/Development\t1",
  "F\t~/Missing\t0",
  "G\t/Users/me/Development/solo/.git\t/Users/me/Development/solo\torigin/main",
  "R\t/Users/me/Development/app/.git\t/Users/me/Development/app\torigin/main",
  "W\t/Users/me/Development/app/.git\t/Users/me/Development/app-wt/feat\tfeat\t\t\t/Users/me/Development/app/.git/worktrees/feat",
].join("\n"));
c("parseScan tracks root existence and repos without worktrees", scanned.roots["~/Development"] === true && scanned.roots["~/Missing"] === false && scanned.repos.length === 1 && scanned.allRepos.length === 2);

const discovered = parseDiscover([
  "D\t/Users/me/Projects\t0",
  "D\t/Users/me/Projects\t0",
  "D\t/Users/me/Development\t5",
  "D\t/Users/me/Development\t3",
  "D\t/Users/me/work\t1",
].join("\n"));
c("parseDiscover aggregates and ranks folders by worktree count", discovered.length === 3 && discovered[0].path === "/Users/me/Development" && discovered[0].repos === 2 && discovered[0].worktrees === 8 && discovered[2].path === "/Users/me/Projects" && discovered[2].repos === 2);

const upd = pluginUpdateState({ status: "fresh", checkedAt: 1796000000000, candidates: [{ id: "pyus13.worktrees", token: "tok1" }], errors: [] }, "pyus13.worktrees");
c("pluginUpdateState surfaces matching candidate and ignores unrelated errors", upd.available === true && upd.candidate?.token === "tok1" && upd.checkedAt === 1796000000 && pluginUpdateState(null, "pyus13.worktrees").status === "unavailable");

c("toolOf uses folder hints independently of chats",
  toolOf({ path: "/Users/me/conductor/workspaces/app/feat" }, [])?.id === "conductor"
  && toolOf({ path: "/Users/me/conductor/workspaces/app/feat" }, [{ channel: "c", kind: "codex" }])?.id === "conductor"
  && toolOf({ path: "/Users/me/.codex/worktrees/1a2b/app" }, [])?.id === "codex"
  && toolOf({ path: "/Users/me/code/app/.claude/worktrees/fix" }, [])?.id === "claude"
  && toolOf({ path: "/Users/me/.cursor/worktrees/app/x" }, [])?.id === "cursor"
  && toolOf({ path: "/Users/me/.gemini/antigravity/worktrees/app/y" }, [])?.id === "antigravity"
  && toolOf({ path: "/Users/me/.windsurf/worktrees/app/z" }, [])?.id === "windsurf"
  && toolOf({ path: "/Users/me/.buzz/app-wt/a" }, [{ channel: "c", kind: "codex" }])?.name === "Buzz · Codex"
  && toolOf({ path: "/Users/me/code/app-wt/a" }, [{ channel: "c", kind: "codex" }]) === null
  && toolOf({ path: "/Users/me/code/app-wt/manual" }, []) === null);

const identity = { name: "unrelated-folder", path: "/Users/me/code/work", branch: "feat/add-alerts", oid: "abc" };
c("manual titles win and old PRs cannot rename a reused branch",
  workTitle(identity, { title: "PR", state: "OPEN" }, "My work") === "My work"
  && workTitle(identity, { title: "PR", state: "OPEN" }) === "PR"
  && workTitle(identity, { title: "Old", state: "MERGED", head: "def" }) === "Add alerts");
c("search combines fields", matchesSearch({ wt: identity, repo: { name: "orbit" }, chats: [{ name: "mobile" }] }, "#mobile ORBIT ~/code"));
c("branch records include exact commit", parseBranches("B\tfeat\t100\t\t\t0 0\tabc").branches.get("feat")?.oid === "abc");
c("an open PR wins over a previous merge", parsePrs(JSON.stringify([
  { headRefName: "b", number: 1, state: "MERGED" }, { headRefName: "b", number: 2, state: "OPEN" },
])).b.number === 2);

c("parseAppIcon handles extracted icons, unchanged mtimes, missing apps, and invalid output",
  parseAppIcon("I\t1700000000\tiVBORw0KGgo=")?.dataUrl === "data:image/png;base64,iVBORw0KGgo="
  && parseAppIcon("I\t1700000000\tiVBORw0KGgo=")?.mtime === 1700000000
  && parseAppIcon("M\t1700000000")?.unchanged === true
  && parseAppIcon("") === null
  && parseAppIcon("I\t1700000000\tnot valid!base64") === null);

const cids = parseConductorIds([
  "M\t1700000100",
  "C\tws-1\t/Users/me/conductor/workspaces/app/one/",
  "C\tws-dup-a\t/Users/me/conductor/workspaces/app/dup",
  "C\tws-dup-b\t/Users/me/conductor/workspaces/app/dup",
  "C\tbad id!\t/Users/me/conductor/workspaces/app/bad",
].join("\n"));
c("parseConductorIds maps unique ready paths, drops duplicates/invalid IDs, and handles unchanged hits",
  cids?.mtime === 1700000100
  && cids.byPath["/Users/me/conductor/workspaces/app/one"] === "ws-1"
  && !("byPath" in (parseConductorIds("U\t1700000100") || {}))
  && parseConductorIds("U\t1700000100")?.unchanged === true
  && !("/Users/me/conductor/workspaces/app/dup" in cids.byPath)
  && !("/Users/me/conductor/workspaces/app/bad" in cids.byPath)
  && parseConductorIds("") === null);

const detected = parseApps([
  "/Applications/ChatGPT.app\tcom.openai.codex",
  "/Applications/Claude.app\tcom.anthropic.claudefordesktop",
  "/Applications/Conductor.app\tcom.conductor.app",
  "/Applications/Antigravity.app\tcom.google.antigravity",
  "/Applications/Antigravity IDE.app\tcom.google.antigravity-ide",
  "/Applications/Other Fork.app\tcom.todesktop.230313mzl4w4u92",
  "/Applications/Visual Studio Code.app",
].join("\n"));
c("parseApps matches by macOS bundle ID and falls back cleanly to app filename",
  detected.toolApps.codex?.app === "/Applications/ChatGPT.app"
  && detected.toolApps.claude?.app === "/Applications/Claude.app"
  && detected.toolApps.conductor?.app === "/Applications/Conductor.app"
  && detected.toolApps.antigravity?.app === "/Applications/Antigravity IDE.app"
  && detected.toolApps.antigravity?.openPath === true
  && !detected.toolApps.cursor
  && detected.apps.some((a) => a.id === "vscode" && a.app === "/Applications/Visual Studio Code.app")
  && detected.apps.some((a) => a.id === "antigravity" && a.app === "/Applications/Antigravity IDE.app"));

const condTool = toolOf({ path: "/Users/me/conductor/workspaces/app/one" }, []);
const claudeTool = toolOf({ path: "/Users/me/code/Orbit Demo & 42/.claude/worktrees/fix" }, []);
const codexTool = toolOf({ path: "/Users/me/.codex/worktrees/1a2b/Lumen Demo & 73" }, []);
const agTool = toolOf({ path: "/Users/me/.gemini/antigravity/worktrees/app/y" }, []);
const actMatched = toolOpenAction(condTool, { path: "/Users/me/conductor/workspaces/app/one" }, detected.toolApps, cids.byPath);
const actFallback = toolOpenAction(condTool, { path: "/Users/me/conductor/workspaces/app/archived" }, detected.toolApps, cids.byPath);
const actClaude = toolOpenAction(claudeTool, { path: "/Users/me/code/Orbit Demo & 42/.claude/worktrees/fix" }, detected.toolApps, {});
const actCodex = toolOpenAction(codexTool, { path: "/Users/me/.codex/worktrees/1a2b/Lumen Demo & 73" }, detected.toolApps, {});
const actAgIde = toolOpenAction(agTool, { path: "/Users/me/.gemini/antigravity/worktrees/app/y" }, detected.toolApps, {});
const actAgApp = toolOpenAction(agTool, { path: "/Users/me/.gemini/antigravity/worktrees/app/y" }, { antigravity: { id: "antigravity", name: "Antigravity", app: "/Applications/Antigravity.app", openPath: false } }, {});
c("toolOpenAction uses exact deep-link or folder path when available, and honest labels otherwise",
  actMatched?.label === "Open in Conductor"
  && actMatched.args[2] === "conductor://workspace?id=ws-1"
  && actFallback?.label === "Open Conductor"
  && actFallback.args.length === 2
  && actClaude?.label === "New Claude Code session here"
  && actClaude.args[2] === "claude://code/new?folder=%2FUsers%2Fme%2Fcode%2FOrbit%20Demo%20%26%2042%2F.claude%2Fworktrees%2Ffix&source=services"
  && actCodex?.label === "Open folder in Codex"
  && actCodex.args[1] === "/Applications/ChatGPT.app"
  && actCodex.args[2] === "/Users/me/.codex/worktrees/1a2b/Lumen Demo & 73"
  && actAgIde?.label === "Open in Antigravity IDE"
  && actAgIde.args[2] === "/Users/me/.gemini/antigravity/worktrees/app/y"
  && actAgApp?.label === "Open Antigravity"
  && actAgApp.args.length === 2
  && toolOpenAction(condTool, { path: "/Users/me/conductor/workspaces/app/one", missing: true }, detected.toolApps, cids.byPath) === null);

c("isNavFailure flags only explicit failed status, ignoring superseded/cancelled jumps",
  isNavFailure({ status: "failed" }) === true
  && isNavFailure({ status: "opened" }) === false
  && isNavFailure({ status: "superseded" }) === false
  && isNavFailure({ status: "cancelled" }) === false
  && isNavFailure(null) === false
  && isNavFailure(undefined) === false);

const freshIndex = parseScan("R\t/r/.git\t/r\nW\t/r/.git\t/w\ttask\t\t\t/a\nM\t" + old + "\t/a/HEAD\nM\t" + now + "\t/a/index").repos[0].wts[0];
const recent = facts => derive({ ...freshIndex, known: true, oid: "a", ahead: 0 }, { status: { n: 0 }, ...facts }, now, 10);
c("an index refresh alone keeps old work out of recent and delays removal", recent({}).last === old && recent({}).stale && !recent({}).ready);
c("a recent edit outside Buzz counts", recent({status: {n: 1, changedAt: now - 1}}).last === now - 1);
c("the activity window includes day nine and ends at ten days", !recent({linkedAt: now - 9 * 86400}).stale && recent({linkedAt: now - 10 * 86400}).stale);
c("a visible process blocks review", recent({running: true}).state === "running" && !recent({running: true}).ready);
c("live work never matches Inactive", !recent({running: true}).stale && !recent({work: {state: "working"}}).stale);

import { activityOf, previewCounts } from "../plugin.js";
const activity = patch => activityOf({ wt: {}, chats: [], last: old, stale: true, ...patch });
c("stale work moves to Older", activity({}).older && !activity({}).outside);
c("visible processes and working agents stay recent", activity({state: "running"}).recent && activity({state: "working"}).recent);
c("an error in another linked chat still needs attention", activity({state: "running", chats: [{}, {work: {state: "error"}}]}).needs);
c("failing open PRs remain visible", activity({pr: { state: "OPEN", checks: "failing" }}).needs);
c("unlinked local work is available for handoff", activity({stale: false}).outside && !activity({stale: false, chats: [{}]}).outside);
c("merged work with a fresh edit stays recent", activity({stale: false, merged: true, dirty: 2}).recent && activity({stale: false, merged: true, dirty: 0}).older);
const order = (a, b) => a - b;
c("a busy repository cannot crowd out the other nine", previewCounts([Array(300).fill(0), ...Array(9).fill([3])], 10, order).every(n => n === 1));
c("extra rows go to higher priority work first", String(previewCounts([[1, 3], [0, 1, 2]], 3, order)) === "1,2");
