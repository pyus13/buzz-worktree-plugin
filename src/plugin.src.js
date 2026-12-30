// Worktrees for Buzz. Built from src/ by build.mjs; edit the sources, not plugin.js.
//
// Performance rules this file keeps:
// - `apply` only registers things. It starts no process and reads no repository.
// - Git, du, gh and the transcript search run only while the Worktrees page is
//   open, one process at a time, at low priority (see helper.sh).
// - Everything learned is cached on this device, so reopening is instant, and
//   transcripts are searched again only where they changed.
export const inject = ["react", "pages", "host", "agents", "navigation", "relay"];

const PLUGIN_ID = "pyus13.worktrees";
const STORE_KEY = "pyus13.worktrees.v2";
const VIEW_KEY = "pyus13.worktrees.view.v1";
const ICONS = "__ICONS__";
const DAY = 86400;
const DEFAULT_ROOTS = ["~/Development", "~/Developer", "~/Projects", "~/projects", "~/Code", "~/code", "~/src", "~/dev", "~/workspace", "~/repos", "~/conductor/repos"];
const AGENT_STATE = "~/Library/Application Support/xyz.block.buzz.desktop/agents/state";
const CODEX_SESSIONS = "~/Library/Application Support/Buzz/codex-home/sessions";
const APPS = [
  { id: "android-studio", name: "Android Studio", match: /^(Android Studio|studio$)/, icon: "app-androidstudio" },
  { id: "vscode", name: "VS Code", match: /^(Visual Studio Code|code)$/, icon: "app-vscode" },
  { id: "vscode-insiders", name: "VS Code Insiders", match: /^Visual Studio Code - Insiders$/, icon: "app-vscode" },
  { id: "cursor", name: "Cursor", match: /^(Cursor|cursor)$/, icon: "app-cursor", mono: true },
  { id: "windsurf", name: "Windsurf", match: /^(Windsurf|windsurf)$/, bundleIds: ["com.exafunction.windsurf"], icon: "tabler-terminal-2", mono: true },
  { id: "antigravity", name: "Antigravity IDE", match: /^Antigravity IDE$/, bundleIds: ["com.google.antigravity-ide"], icon: "tool-antigravity" },
  { id: "xcode", name: "Xcode", match: /^Xcode$/, icon: "app-xcode" },
  { id: "intellij", name: "IntelliJ IDEA", match: /^(IntelliJ IDEA|idea$)/, icon: "app-intellij" },
  { id: "webstorm", name: "WebStorm", match: /^WebStorm/, icon: "tabler-terminal-2", mono: true },
  { id: "pycharm", name: "PyCharm", match: /^PyCharm/, icon: "tabler-terminal-2", mono: true },
  { id: "goland", name: "GoLand", match: /^GoLand/, icon: "tabler-terminal-2", mono: true },
  { id: "zed", name: "Zed", match: /^(Zed|zed)$/, icon: "app-zedindustries", mono: true },
  { id: "sublime", name: "Sublime Text", match: /^(Sublime Text|subl)$/, icon: "tabler-terminal-2", mono: true },
];
const TERMINALS = [
  { id: "terminal", name: "Terminal", match: /^Terminal$/ },
  { id: "iterm", name: "iTerm", match: /^iTerm/ },
  { id: "ghostty", name: "Ghostty", match: /^(Ghostty|ghostty)$/ },
  { id: "warp", name: "Warp", match: /^Warp$/ },
  { id: "wezterm", name: "WezTerm", match: /^(WezTerm|wezterm)$/ },
  { id: "kitty", name: "Kitty", match: /^(kitty|Kitty)$/ },
  { id: "alacritty", name: "Alacritty", match: /^(Alacritty|alacritty)$/ },
];
// External agent tools that can be opened from the Detail pane alongside a Buzz chat.
// Ordered by preference per `id`: folder-capable apps come before focus-only apps.
// `bundleIds` match macOS CFBundleIdentifier reliably even when the .app filename differs (e.g. ChatGPT.app -> com.openai.codex).
const TOOL_APPS = [
  { id: "conductor", name: "Conductor", match: /^Conductor$/, bundleIds: ["com.conductor.app"], mode: "conductor" },
  { id: "claude", name: "Claude Code", match: /^Claude$/, bundleIds: ["com.anthropic.claudefordesktop"], mode: "claude-folder" },
  { id: "codex", name: "Codex", match: /^Codex$/, bundleIds: ["com.openai.codex"], mode: "codex-folder" },
  { id: "cursor", name: "Cursor", match: /^(Cursor|cursor)$/, openPath: true },
  { id: "windsurf", name: "Windsurf", match: /^(Windsurf|windsurf)$/, bundleIds: ["com.exafunction.windsurf"], openPath: true },
  { id: "antigravity", name: "Antigravity IDE", match: /^Antigravity IDE$/, bundleIds: ["com.google.antigravity-ide"], openPath: true },
  { id: "antigravity", name: "Antigravity", match: /^Antigravity$/, bundleIds: ["com.google.antigravity"], openPath: false },
];
// Tools whose icons are read from the user's installed macOS .app bundle rather than bundled.
const RUNTIME_TOOL_ICONS = {
  conductor: ["/Applications/Conductor.app", "~/Applications/Conductor.app"],
};
const HARNESS = { claude: "Claude Code", codex: "Codex", cursor: "Cursor", antigravity: "Antigravity", "claude-acp": "Claude" };

// ---------- pure helpers (also used by the tests) ----------

export function parseScan(text) {
  const repos = new Map();
  const allRepos = new Map();
  const roots = {};
  const mtimes = new Map(), heads = new Map();
  const rows = [];
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "F" && f[1]) roots[f[1]] = f[2] === "1";
    else if (f[0] === "R" || f[0] === "G") {
      const repo = { common: f[1], main: f[2], name: f[2].split("/").pop(), def: f[3] || "", wts: [] };
      allRepos.set(f[1], repo);
      if (f[0] === "R") repos.set(f[1], repo);
    } else if (f[0] === "W") rows.push(f);
    else if (f[0] === "M") {
      const dir = f[2].slice(0, f[2].lastIndexOf("/"));
      if (f[2].endsWith("/HEAD")) heads.set(dir, Number(f[1]) || 0);
      mtimes.set(dir, Math.max(mtimes.get(dir) || 0, Number(f[1]) || 0));
    }
  }
  for (const f of rows) {
    const repo = repos.get(f[1]);
    if (!repo || !f[2]) continue;
    const flags = f[5] || "";
    repo.wts.push({
      path: f[2], name: f[2].split("/").pop(), common: f[1], branch: f[3] || "", sha: f[4] || "",
      locked: flags.includes("locked"), missing: flags.includes("prunable"), mtime: mtimes.get(f[6]) || 0, headAt: heads.get(f[6]) || 0,
    });
  }
  return { repos: [...repos.values()].filter((r) => r.wts.length), allRepos: [...allRepos.values()], roots };
}

export function parseDiscover(text) {
  const byDir = new Map();
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] !== "D" || !f[1]) continue;
    const path = f[1];
    const wts = Number(f[2]) || 0;
    const cur = byDir.get(path) || { path, repos: 0, worktrees: 0 };
    cur.repos += 1;
    cur.worktrees += wts;
    byDir.set(path, cur);
  }
  return [...byDir.values()].sort((a, b) => b.worktrees - a.worktrees || b.repos - a.repos || a.path.localeCompare(b.path));
}

export function parseBranches(text) {
  const out = { def: "", branches: new Map() };
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "D") out.def = f[1] || "";
    else if (f[0] === "B") {
      const track = f[4] || "";
      const ab = (f[5] || "").trim().split(/\s+/);
      const aheadUp = /ahead (\d+)/.exec(track);
      out.branches.set(f[1], {
        commitAt: Number(f[2]) || 0, oid: f[6] || "",
        upstream: f[3] || "",
        gone: track.includes("gone"),
        aheadUpstream: aheadUp ? Number(aheadUp[1]) : 0,
        ahead: ab.length === 2 ? Number(ab[0]) : null,
        behind: ab.length === 2 ? Number(ab[1]) : null,
      });
    }
  }
  return out;
}

export function parsePrs(text) {
  const byBranch = Object.create(null);
  const list = [];
  const checks = {};
  let ok = false;
  for (const chunk of text.split("\n")) {
    if (!chunk.trim()) continue;
    if (chunk.startsWith("K\t")) { const f = chunk.split("\t"); checks[f[1]] = checkState(f[2] || ""); continue; }
    try { const part = JSON.parse(chunk); if (Array.isArray(part)) { ok = true; list.push(...part); } } catch { /* one remote failed */ }
  }
  if (!ok) return null;
  const rank = { OPEN: 2, MERGED: 1, CLOSED: 1 };
  for (const pr of list) {
    const old = byBranch[pr.headRefName];
    if (!old || (rank[pr.state] || 0) > (rank[old.state] || 0) || (pr.state === old.state && pr.number > old.number))
      byBranch[pr.headRefName] = {
        number: pr.number, head: pr.headRefOid || "", state: pr.state, url: pr.url, title: pr.title || "",
        draft: !!pr.isDraft, review: pr.reviewDecision || "", checks: checks[pr.url] || "",
      };
  }
  return byBranch;
}

/** One word for a PR's checks: failing beats running beats passing. */
export function checkState(csv) {
  const results = csv.split(",").filter(Boolean);
  if (!results.length) return "";
  if (results.some((r) => /^(FAILURE|TIMED_OUT|CANCELLED|ACTION_REQUIRED|ERROR|STARTUP_FAILURE)$/.test(r))) return "failing";
  if (results.some((r) => /^(IN_PROGRESS|QUEUED|PENDING|EXPECTED|WAITING|REQUESTED)$/.test(r))) return "running";
  return "passing";
}

/** A short line about an open or finished PR. */
export function prSummary(pr) {
  if (!pr) return "";
  if (pr.state === "MERGED") return "Merged";
  if (pr.state === "CLOSED") return "Closed";
  return [pr.draft ? "Draft" : pr.review === "APPROVED" ? "Approved" : pr.review === "CHANGES_REQUESTED" ? "Changes requested" : "In review",
    pr.checks ? `checks ${pr.checks}` : ""].filter(Boolean).join(" · ");
}

const HEX64 = /^[0-9a-f]{64}$/i;
const threadIdOf = (value) => (typeof value === "string" && HEX64.test(value) ? value.toLowerCase() : undefined);

/** Which chat each agent session belongs to, from Buzz's agent state files. */
export function parseSessions(text) {
  const claude = {};
  const codex = {};
  for (const line of text.split("\n")) {
    const tab = line.indexOf("\t", 2);
    if (!line.startsWith("F\t") || tab < 0) continue;
    const name = decodeURIComponent(line.slice(2, tab));
    let data;
    try { data = JSON.parse(line.slice(tab + 1)); } catch { continue; }
    const parts = name.split(":");
    if (name.startsWith("buzz.claude-code.sessions.v1:")) {
      const agent = parts[1];
      for (const [key, value] of Object.entries(data || {})) {
        const [channel, rawThread] = key.split("/");
        const thread = threadIdOf(rawThread);
        if (value?.id) claude[value.id] = { agent, channel, ...(thread ? { thread } : {}), kind: "claude" };
      }
    } else if (name.startsWith("local.claude-acp/claude-acp/")) {
      const agent = name.split("/").pop();
      for (const [key, value] of Object.entries(data?.conversations || {})) {
        const [channel, rawThread] = key.split("/");
        const thread = threadIdOf(rawThread);
        if (value?.sessionId) claude[value.sessionId] = { agent, channel, ...(thread ? { thread } : {}), kind: "claude-acp" };
      }
    } else if (name.startsWith("buzz.codex.sessions.v")) {
      // buzz.codex.sessions.vN:<https>:<//host>:<owner>:<agent>
      const origin = `${parts[1]}:${parts[2]}`;
      const agent = parts[parts.length - 1];
      for (const [key, value] of Object.entries(data || {})) {
        let parsed;
        try { parsed = JSON.parse(key); } catch { continue; }
        const channel = Array.isArray(parsed) ? parsed[0] : "";
        // Community-wide sessions ("@community") aren't a chat.
        if (!/^[0-9a-f-]{36}$/.test(channel)) continue;
        const thread = threadIdOf(Array.isArray(parsed) ? parsed[1] : undefined);
        if (value?.threadId) codex[value.threadId] = { agent, channel, ...(thread ? { thread } : {}), origin, kind: "codex" };
      }
    }
  }
  return { claude, codex };
}

/** Chats per worktree path, newest first, from the transcript search. */
export function parseLinks(text, sessions) {
  const times = {};
  const hits = [];
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "T") times[f[2]] = Number(f[1]) || 0;
    else if (f[0] === "L" && f[1] && f[2]) hits.push(f);
  }
  const byPath = {};
  for (const [, file, path, count, rawThread] of hits) {
    const baseChat = chatOf(file, sessions);
    if (!baseChat) continue;
    const thread = baseChat.thread || threadIdOf(rawThread);
    const chat = thread && !baseChat.thread ? { ...baseChat, thread } : baseChat;
    const at = times[file] || 0;
    const actions = Number(count) || 1;
    const list = (byPath[path] ||= []);
    const same = list.find((c) => c.channel === chat.channel && (c.thread || "") === (chat.thread || "") && c.agent === chat.agent);
    if (same) { same.at = Math.max(same.at, at); same.actions += actions; }
    else list.push({ ...chat, at, actions });
  }
  for (const [path, list] of Object.entries(byPath)) byPath[path] = rankChats(list);
  return byPath;
}

/** Merges parsed transcript links into saved links.
 *  Preserves optimistic `kind: "handoff"` links across full rescans (`incremental = false`)
 *  and upgrades them in place once a real transcript entry arrives for the same chat. */
export function mergeLinks(existing, found, incremental) {
  const merged = {};
  for (const [path, list] of Object.entries(existing || {})) {
    const keep = incremental ? list : list.filter((c) => c.kind === "handoff");
    if (keep.length) merged[path] = keep.map((c) => ({ ...c }));
  }
  for (const [path, chats] of Object.entries(found || {})) {
    const list = merged[path] || [];
    for (const chat of chats) {
      const same = list.find((c) => c.channel === chat.channel && c.agent === chat.agent
        && ((c.thread || "") === (chat.thread || "") || (c.kind === "handoff" && (!chat.thread || !c.thread))));
      if (same) {
        same.at = Math.max(same.at || 0, chat.at || 0);
        same.actions = same.kind === "handoff" ? Math.max(same.actions || 1, chat.actions || 1) : (same.actions || 1) + (chat.actions || 1);
        if (same.kind === "handoff" && chat.kind) same.kind = chat.kind;
        if (!same.thread && chat.thread) same.thread = chat.thread;
        if (!same.origin && chat.origin) same.origin = chat.origin;
      } else {
        list.push({ ...chat });
      }
    }
    merged[path] = rankChats(list);
  }
  return merged;
}

/** Picks the primary chat for a worktree, inheriting a thread ID from another chat in the same channel if the top session is channel-scoped. */
export function primaryChat(chats) {
  const top = chats?.[0];
  if (!top) return null;
  if (top.thread) return top;
  const threaded = chats.find((c) => c.channel === top.channel && c.thread);
  return threaded ? { ...top, thread: threaded.thread } : top;
}

/** Checks if a sidebar worktree chat matches the currently open Buzz target. */
export function sidebarChatMatchesTarget(chat, target) {
  if (!chat || target?.kind !== "conversation" || target.channelId !== chat.channel) return false;
  const openThread = threadIdOf(target.threadRootId || target.messageId);
  return chat.thread ? openThread === chat.thread : !openThread;
}

/** Picks at most one selected worktree path for the sidebar card, preferring the row the user clicked when multiple worktrees share a chat. */
export function selectSidebarPath(items, target, preferredPath = "") {
  const matches = items.filter((item) => sidebarChatMatchesTarget(item.chat, target));
  if (!matches.length) return null;
  if (preferredPath && matches.some((item) => item.path === preferredPath)) return preferredPath;
  return matches[0].path;
}

/** The chats that did the work first; a chat that only touched it once in
 * passing drops out when another chat did most of the work. */
export function rankChats(list) {
  const top = Math.max(...list.map((c) => c.actions));
  return list.filter((c) => c.actions >= Math.max(2, top * 0.1) || c.actions === top)
    .sort((a, b) => b.actions - a.actions || b.at - a.at).slice(0, 8);
}

function chatOf(file, { claude, codex }) {
  const base = file.slice(file.lastIndexOf("/") + 1);
  if (base.endsWith(".jsonl")) {
    const id = base.slice(0, -6);
    if (claude[id]) return claude[id];
    const thread = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/.exec(base);
    if (thread && codex[thread[1]]) return codex[thread[1]];
    return null;
  }
  const name = decodeURIComponent(base);
  const m = /^([^:]+)\.transcript\.v\d+:([0-9a-f]{64}):([0-9a-f-]{36})(?:\/([0-9a-f]{64}))?(?:\/|$)/.exec(name);
  if (!m) return null;
  const kind = m[1].split("/").pop().replace(/-acp$/, "");
  const thread = threadIdOf(m[4]);
  return { agent: m[2], channel: m[3], ...(thread ? { thread } : {}), kind };
}

// A title describes the work. Paths and Git refs remain exact and searchable.
export function workTitle(wt, pr, nickname) {
  if (nickname) return nickname;
  if (pr?.title && (pr.state === "OPEN" || (pr.head && pr.head === wt.oid))) return pr.title;
  const branch = wt.branch?.replace(/^[^/]+\//, "");
  const raw = branch && !/^\d/.test(branch) ? branch : wt.branch || wt.name;
  const text = raw.replace(/[-_/]+/g, " ").trim().replace(/\bgraphql\b/gi, "GraphQL").replace(/\b(api|ui|ios|ci)\b/gi, word => word.toLowerCase() === "ios" ? "iOS" : word.toUpperCase());
  return text ? text[0].toUpperCase() + text.slice(1) : wt.name;
}

export function matchesSearch(r, query) {
  const text = [r.title, r.wt.name, r.wt.branch, r.wt.path, r.wt.path.replace(/^\/(Users|home)\/[^/]+/, "~"), r.wt.sha, r.repo.main, r.repo.name,
    r.source, r.tool?.id, r.label, r.pr && `#${r.pr.number} ${r.pr.title}`, ...r.chats.flatMap(c => [c.name, "#" + c.name, c.agentInfo?.name])]
    .join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

// Recent and older partition the inventory. Needs you and Not in Buzz are shortcuts.
export function activityOf(r) {
  const live = r.state === "working" || r.state === "running";
  const needs = r.state === "error" || r.chats.some(c => c.work?.state === "error") || (r.pr?.state === "OPEN" &&
    (r.pr.checks === "failing" || ["APPROVED", "CHANGES_REQUESTED"].includes(r.pr.review)));
  const recent = live || needs || (!r.wt.missing && (!r.merged || r.dirty > 0) && r.last > 0 && !r.stale);
  return { recent, needs, outside: recent && !r.wt.missing && !r.chats.length, older: !recent, priority: live ? 0 : needs ? 1 : 2 };
}

// Give every project a row before showing any project's second branch.
export function previewCounts(groups, capacity, order) {
  const counts = groups.map(() => 1);
  const extra = groups.flatMap((rows, index) => rows.slice(1, 8).map(row => ({ index, row })));
  extra.sort((a, b) => order(a.row, b.row));
  for (const { index } of extra.slice(0, Math.max(0, capacity - groups.length))) counts[index]++;
  return counts;
}

// Eligibility only opens review. The cleanup helper must still verify the files and HEAD twice.
export function derive(wt, facts, now, staleDays) {
  const { status, pr, work } = facts;
  // Index maintenance alone is not work. Keep its timestamp as an extra removal guard.
  const last = Math.max(wt.headAt || 0, wt.commitAt || 0, status?.changedAt || 0, facts.linkedAt || 0);
  const days = last ? Math.floor((now - last) / DAY) : null;
  const dirty = status?.n ?? null;
  const merged = pr?.state === "MERGED" && !!wt.oid && pr.head === wt.oid;
  const unpushed = !wt.branch ? status?.remoteless ?? null : !wt.known ? null
    : !wt.upstream || wt.gone ? (merged ? 0 : wt.ahead) : wt.aheadUpstream;
  const working = work?.state === "working" || work?.state === "waiting";
  const stale = !working && !facts.running && days !== null && days >= staleDays;
  const base = { days, last, dirty, unpushed, pr: pr || null, merged, ready: false, stale };
  const keep = (state, label, reason = label) => ({ ...base, state, label, reason });
  if (wt.missing) return keep("missing", "Folder missing", "Locate the folder before changing its Git record.");
  if (working) return keep("working", "Agent active", "A linked agent is still working.");
  if (facts.running) return keep("running", "In use", "A process is working in this folder.");
  if (work?.state === "error") return keep("error", "Agent error", "Check the linked chat first.");
  if (wt.locked) return keep("locked", "Locked", "Git has locked this worktree.");
  if (dirty === null) return keep("idle", "Status unknown", "Refresh to verify local files.");
  if (dirty > 0) return keep("dirty", `${dirty} local change${dirty === 1 ? "" : "s"}`, "Commit or move local changes first.");
  if (!wt.branch) return keep("detached", "No branch", "Create a branch to keep this commit.");
  if (pr?.state === "OPEN") {
    if (pr.checks === "failing") return keep("attention", "Checks failing", "Resolve the failing checks first.");
    if (pr.review === "CHANGES_REQUESTED") return keep("attention", "Changes requested", "The pull request needs changes.");
    return keep("open", prSummary(pr).split(" · ")[0], `Pull request #${pr.number} is open.`);
  }
  if (unpushed > 0) return keep("idle", `${unpushed} unpushed`, "Local commits need review.");
  if (!wt.oid || unpushed !== 0) return keep("idle", "Sync unknown", "Refresh to verify the branch and commit.");
  if (facts.tool?.id === "conductor") return keep("managed", "In Conductor", "Manage this workspace in Conductor.");
  if (merged || (wt.ahead === 0 && days !== null && days >= 1 && now - (wt.mtime || 0) >= DAY))
    return { ...base, state: "ready", label: merged ? "Merged" : "On default branch", ready: true,
      reason: merged ? `This commit was merged in #${pr.number}.` : "The default branch includes this commit." };
  return keep("idle", base.stale ? "Inactive" : "No changes", "No verified merge yet. Recent work stays here for at least a day.");
}

export function ago(seconds) {
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < DAY) return `${Math.round(seconds / 3600)}h`;
  if (seconds < 60 * DAY) return `${Math.floor(seconds / DAY)}d`;
  return `${Math.floor(seconds / (30 * DAY))}mo`;
}

export function size(kb) {
  if (kb == null) return "";
  if (kb >= 1048576) return `${(kb / 1048576).toFixed(1)} GB`;
  if (kb >= 1024) return `${Math.round(kb / 1024)} MB`;
  return `${kb} KB`;
}

/** Extracts this plugin's update state from Buzz's optional pluginInstaller.updates snapshot. */
export function pluginUpdateState(snapshot, pluginId) {
  if (!snapshot || typeof snapshot !== "object") return { status: "unavailable", available: false, candidate: null, error: "", checkedAt: 0 };
  const candidate = Array.isArray(snapshot.candidates) ? snapshot.candidates.find((c) => c?.id === pluginId) || null : null;
  const error = Array.isArray(snapshot.errors) ? snapshot.errors.find((e) => e?.id === pluginId)?.message || "" : "";
  const status = typeof snapshot.status === "string" ? snapshot.status : "unavailable";
  const checkedAt = typeof snapshot.checkedAt === "number" && snapshot.checkedAt > 0 ? Math.floor(snapshot.checkedAt / 1000) : 0;
  return { status, available: !!candidate, candidate, error, checkedAt };
}

/** Infers a tool from the folder. A linked conversation alone never proves origin. */
export function toolOf(wt, chats) {
  const p = String(wt?.path || "").replace(/\\/g, "/");
  if (/(?:^|\/)(?:conductor\/workspaces|\.conductor)\//.test(p))
    return { id: "conductor", name: "Conductor", icon: "tool-conductor", row: true, ring: true };
  if (/(?:^|\/)\.codex\/worktrees\//.test(p))
    return { id: "codex", name: "Codex", icon: "tool-codex", row: true };
  if (/(?:^|\/)(?:\.claude\/worktrees|claude-worktrees)\//.test(p))
    return { id: "claude", name: "Claude Code", icon: "tool-claude", row: true };
  if (/(?:^|\/)\.cursor\/worktrees\//.test(p))
    return { id: "cursor", name: "Cursor", icon: "tool-cursor", row: true, mono: true };
  if (/(?:^|\/)(?:\.gemini\/antigravity\/worktrees|\.antigravity\/worktrees)\//.test(p))
    return { id: "antigravity", name: "Antigravity", icon: "tool-antigravity", row: true };
  if (/(?:^|\/)\.windsurf\/worktrees\//.test(p))
    return { id: "windsurf", name: "Windsurf", icon: "tool-windsurf", row: true, mono: true };
  if (/(?:^|\/)\.superset\/worktrees\//.test(p))
    return { id: "superset", name: "Superset", icon: "", row: false };
  const primary = primaryChat(chats);
  if (/(?:^|\/)\.buzz\//.test(p)) {
    const harness = primary?.kind ? (HARNESS[primary.kind] || "") : "";
    return { id: "buzz", name: harness ? `Buzz · ${harness}` : "Buzz", icon: "tool-buzz", row: false, mono: true };
  }
  return null;
}

/** Parses helper `app-icon` output (`M\t<mtime>` if cached icon is current, `I\t<mtime>\t<base64>` if extracted). */
export function parseAppIcon(text) {
  for (const line of String(text || "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "M" && f[1]) return { mtime: Number(f[1]) || 0, unchanged: true };
    if (f[0] === "I" && f[2]) {
      const b64 = f[2].trim();
      if (/^[A-Za-z0-9+/=]+$/.test(b64)) return { mtime: Number(f[1]) || 0, dataUrl: `data:image/png;base64,${b64}` };
    }
  }
  return null;
}

/** Parses helper `conductor-ids` output (`U\t<mtime>` if unchanged, `M\t<mtime>` + `C\t<id>\t<path>` rows if refreshed).
 *  Duplicate paths are dropped so ambiguous matches fall back safely to focusing Conductor. */
export function parseConductorIds(text) {
  let mtime = 0;
  let fresh = false;
  const byPath = {};
  const ambiguous = new Set();
  for (const line of String(text || "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "U" && f[1]) return { mtime: Number(f[1]) || 0, unchanged: true };
    if (f[0] === "M") { mtime = Number(f[1]) || 0; fresh = true; }
    else if (f[0] === "C" && f[1] && f[2]) {
      const id = f[1].trim();
      const path = f[2].replace(/\/+$/, "");
      if (!path || !/^[A-Za-z0-9._-]+$/.test(id)) continue;
      if (ambiguous.has(path)) continue;
      if (path in byPath && byPath[path] !== id) { delete byPath[path]; ambiguous.add(path); }
      else byPath[path] = id;
    }
  }
  return fresh ? { mtime, unchanged: false, byPath } : null;
}

/** Parses helper `apps` output (`<path>\t<bundleId>` on macOS, `<binary>` on Linux). */
export function parseApps(text) {
  const entries = String(text || "").split("\n").filter(Boolean).map((line) => {
    const [path, bundleId = ""] = line.split("\t");
    return { path, name: path.split("/").pop().replace(/\.app$/, ""), bundleId: bundleId.trim() };
  });
  const findApp = (spec) =>
    (spec.bundleIds?.length ? entries.find((e) => e.bundleId && spec.bundleIds.includes(e.bundleId)) : null)
    || entries.find((e) => spec.match.test(e.name));
  const apps = APPS.map((a) => ({ ...a, app: findApp(a)?.path })).filter((a) => a.app);
  const terminals = TERMINALS.map((t) => ({ ...t, app: findApp(t)?.path })).filter((t) => t.app);
  const toolApps = {};
  for (const t of TOOL_APPS) {
    if (toolApps[t.id]) continue;
    const hit = findApp(t)?.path;
    if (hit) toolApps[t.id] = { ...t, app: hit };
  }
  return { apps, terminals, toolApps };
}

/** Resolves the Detail-pane return action for an external tool worktree.
 *  Uses exact deep-link or folder wording only when the worktree/workspace is targeted;
 *  falls back to honest focus-only or new-session wording otherwise. */
export function toolOpenAction(tool, wt, toolApps, conductorIds) {
  if (!tool || tool.id === "buzz" || !wt?.path || wt.missing) return null;
  const app = toolApps?.[tool.id];
  if (!app?.app) return null;
  if (app.mode === "conductor" || tool.id === "conductor") {
    const id = conductorIds?.[String(wt.path).replace(/\/+$/, "")];
    if (id) {
      return {
        app: app.app,
        appName: app.name,
        label: "Open in Conductor",
        title: "Open this workspace in Conductor",
        args: ["open-app", app.app, `conductor://workspace?id=${encodeURIComponent(id)}`],
      };
    }
    return {
      app: app.app,
      appName: app.name,
      label: "Open Conductor",
      title: "Brings Conductor to the front",
      args: ["open-app", app.app],
    };
  }
  if (app.mode === "claude-folder") {
    return {
      app: app.app,
      appName: app.name,
      label: "New Claude Code session here",
      title: "Start a new Claude Code session in this worktree",
      args: ["open-app", app.app, `claude://code/new?folder=${encodeURIComponent(wt.path)}&source=services`],
    };
  }
  if (app.mode === "codex-folder") {
    return {
      app: app.app,
      appName: app.name,
      label: "Open folder in Codex",
      title: "Open this worktree folder in Codex for new work",
      args: ["open-app", app.app, wt.path],
    };
  }
  if (app.openPath) {
    return {
      app: app.app,
      appName: app.name,
      label: `Open in ${app.name}`,
      title: `Open this worktree in ${app.name}`,
      args: ["open-app", app.app, wt.path],
    };
  }
  return {
    app: app.app,
    appName: app.name,
    label: `Open ${app.name}`,
    title: `Brings ${app.name} to the front`,
    args: ["open-app", app.app],
  };
}

/** True only when Buzz navigation explicitly failed; superseded/cancelled jumps are benign. */
export const isNavFailure = (res) => res?.status === "failed";

const exact = (seconds) => seconds ? new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
const originOf = (relay) => { try { return `https://${new URL(String(relay).replace(/^wss:/, "https:")).host.toLowerCase()}`; } catch { return undefined; } };
const slug = (path) => path.replace(/[/.]/g, "-");

// ---------- plugin ----------

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const { useState, useEffect, useMemo, useSyncExternalStore, useRef } = React;
  const hostUi = ctx.reflect?.get?.("ui");
  const installer = ctx.reflect?.get?.("pluginInstaller");
  const pluginUpdates = installer?.updates;
  const readUpdate = () => pluginUpdateState(pluginUpdates?.getSnapshot?.(), PLUGIN_ID);
  const installSource = () => { try { return installer?.getInstallationSource?.(PLUGIN_ID) || "unavailable"; } catch { return "unavailable"; } };
  const nowSec = () => Math.floor(Date.now() / 1000);

  // ----- saved state (small: a few hundred short entries) -----
  let saved = { names: {}, removed: [], status: {}, size: {}, prs: {}, links: {}, linksAt: 0, lastApp: {}, repoOrder: [], closed: [], settings: {}, appIcons: {} };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; } catch { /* first run */ }
  if (!saved.appIcons || typeof saved.appIcons !== "object") saved.appIcons = {};
  const settings = () => ({ roots: DEFAULT_ROOTS, staleDays: 10, view: "auto", sort: "modified", openNew: true, preferredEditor: "auto", preferredTerminal: "auto", ...saved.settings });
  let saveTimer;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch { /* storage full: keep working from memory */ } }, 400);
  };
  const setSetting = (patch) => { saved.settings = { ...saved.settings, ...patch }; save(); emit(); };
  ctx.effect(() => () => clearTimeout(saveTimer));

  // ----- view state (survives navigation between Buzz pages and plugin reloads) -----
  const loadView = () => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(VIEW_KEY) || "{}");
      return {
        filter: typeof raw.filter === "string" ? raw.filter : "all",
        query: typeof raw.query === "string" ? raw.query : "",
        selected: typeof raw.selected === "string" ? raw.selected : null,
        scope: raw.scope === "all" ? "all" : "recent",
        expanded: Array.isArray(raw.expanded) ? raw.expanded.filter((x) => typeof x === "string") : [],
      };
    } catch {
      return { filter: "all", query: "", selected: null, expanded: [] };
    }
  };
  const view = loadView();
  const saveView = () => {
    try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch { /* ignore */ }
  };

  // ----- store: many small updates become at most ten redraws a second -----
  const state = { running: new Set(), phase: "idle", error: "", repos: [], allRepos: [], rootsStatus: {}, apps: null, terminals: null, toolApps: {}, conductorIds: {}, conductorDbMtime: 0, scannedAt: 0, busy: 0, version: 0, sessions: null, toast: null, update: readUpdate(), updating: false, checkingUpdate: false };
  let toastTimer;
  const showToast = (text) => {
    clearTimeout(toastTimer);
    state.toast = { id: Date.now(), text };
    emit();
    toastTimer = setTimeout(() => { state.toast = null; emit(); }, 2600);
  };
  ctx.effect(() => () => clearTimeout(toastTimer));
  const listeners = new Set();
  let notifyTimer;
  const emit = () => {
    state.version++;
    notifyTimer ??= setTimeout(() => { notifyTimer = undefined; for (const l of listeners) l(); }, 100);
  };
  ctx.effect(() => () => clearTimeout(notifyTimer));
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  const relay = () => { try { return ctx.relay?.snapshot?.(); } catch { return undefined; } };

  // ----- processes: one at a time, and only while the page is on screen -----
  let visible = 0;
  let generation = 0;
  let current = null;
  let queue = [];
  const run = async (args, { timeout = 60000, input } = {}) => {
    if (typeof ctx.host.spawn !== "function") throw new Error("Worktrees needs the Buzz desktop app");
    let out = "";
    const guarded = ["check", "remove", "restore", "free", "inspect", "running"].includes(args[0]);
    const proc = await ctx.host.spawn(guarded ? "cleanup" : "wt", { args, onStdout: (d) => { out += d; } });
    current = proc;
    const timer = setTimeout(() => void proc.kill().catch(() => {}), timeout);
    try {
      await proc.end?.(input)?.catch?.(() => {});
      const code = await proc.exited;
      return { code, out };
    } finally {
      clearTimeout(timer);
      if (current === proc) current = null;
    }
  };
  let pumping = false;
  const pump = async () => {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length && visible > 0) {
        const job = queue.shift();
        if (!job.keep && job.generation !== generation) continue;
        state.busy = queue.length + 1;
        try { await job.run(); } catch { /* one failed job never stops the rest */ }
        emit();
      }
    } finally {
      state.busy = 0;
      pumping = false;
      emit();
    }
  };
  /** `keep` jobs belong to an open panel and survive a rescan. */
  const enqueue = (runJob, { front = false, keep = false } = {}) => {
    const job = { generation, run: runJob, keep };
    if (front) queue.unshift(job); else queue.push(job);
    void pump();
  };

  const allWts = () => state.repos.flatMap((r) => r.wts);
  const signature = (wt) => `${wt.mtime}:${wt.branch || wt.sha}`;

  const queueStatus = (wts, force) => {
    const now = nowSec();
    const need = wts.filter((wt) => {
      if (wt.missing) return false;
      const hit = saved.status[wt.path];
      if (force || !hit || hit.sig !== signature(wt)) return true;
      // Edits to files don't touch git's index, so recent worktrees are rechecked.
      const recent = now - Math.max(wt.mtime, wt.commitAt || 0, hit.changedAt || 0) < 2 * DAY;
      return now - hit.at > (recent ? 150 : DAY);
    }).sort((a, b) => b.mtime - a.mtime);
    for (let i = 0; i < need.length; i += 6) {
      const batch = need.slice(i, i + 6);
      enqueue(async () => {
        const { out } = await run(["status", ...batch.map((w) => (w.branch ? w.path : `d:${w.path}`))], { timeout: 120000 }).catch(() => ({ out: "" }));
        for (const w of batch) delete saved.status[w.path];
        const at = nowSec();
        for (const line of out.split("\n")) {
          const f = line.split("\t");
          if (f[0] !== "S" || f[1] === "") continue;
          const wt = batch.find((w) => w.path === f[4]);
          if (wt) saved.status[wt.path] = { n: Number(f[1]), remoteless: f[2] === "" ? null : Number(f[2]), changedAt: Number(f[3]) || 0, sig: signature(wt), at };
        }
        save();
      });
    }
  };
  const queueSizes = (wts, force = false) => {
    const now = nowSec();
    for (const wt of wts) {
      if (wt.missing) continue;
      const hit = saved.size[wt.path];
      if (!force && hit && now - hit.at < 7 * DAY) continue;
      enqueue(async () => {
        const { out } = await run(["size", wt.path], { timeout: 600000 });
        const kb = Number(out.split("\t")[0]);
        if (Number.isFinite(kb) && kb > 0) { saved.size[wt.path] = { kb, at: nowSec() }; save(); }
      }, { front: force, keep: force });
    }
  };
  const queuePrs = (repos, force = false) => {
    const now = nowSec();
    for (const repo of repos) {
      const hit = saved.prs[repo.common];
      if (!force && hit && now - hit.at < 600) continue;
      enqueue(async () => {
        const { code, out } = await run(["prs", repo.main], { timeout: 60000 });
        const byBranch = code === 0 ? parsePrs(out) : null;
        saved.prs[repo.common] = { at: nowSec(), ok: !!byBranch, byBranch: byBranch || {} };
        save();
      });
    }
  };
  // Chats: which agent conversation worked in which worktree. Transcripts are
  // read in full once; after that only the text added since.
  const queueLinks = (force = false) => {
    const now = nowSec();
    const needsUpgrade = saved.linksVersion !== 4;
    const hasUnlinked = allWts().some((w) => !w.missing && !saved.links[w.path]?.length);
    if (!force && !needsUpgrade && saved.linksAt && now - saved.linksAt < (hasUnlinked ? 30 : 300)) return;
    enqueue(async () => {
      const ses = await run(["sessions", AGENT_STATE], { timeout: 30000 });
      state.sessions = parseSessions(ses.out);
      const paths = allWts().filter((w) => !w.missing).map((w) => w.path);
      const home = /^(\/Users\/[^/]+|\/home\/[^/]+)/.exec(paths[0] || "")?.[1];
      if (!paths.length || !home) return;
      const since = saved.linksAt && !force && !needsUpgrade ? 1 : 0;
      const dirs = [`~/.claude/projects/${slug(`${home}/.buzz`)}`, CODEX_SESSIONS, AGENT_STATE];
      const res = await run(["links", String(since), ...dirs], { timeout: 900000, input: `${paths.join("\n")}\n` });
      if (res.code !== 0 && !res.out) return;
      const found = parseLinks(res.out, state.sessions);
      saved.links = mergeLinks(saved.links, found, !!since);
      saved.linksAt = now;
      saved.linksVersion = 4;
      save();
    });
  };
  // Runtime app icons (e.g. Conductor): extracted from the installed .app only when
  // matching worktrees exist, cached in localStorage, and re-read only if the app updated.
  let appIconsChecked = false;
  const queueAppIcons = (wts, force = false) => {
    if (appIconsChecked && !force) return;
    const needed = Object.entries(RUNTIME_TOOL_ICONS).filter(([id]) =>
      wts.some((wt) => !wt.missing && toolOf(wt, saved.links[wt.path])?.id === id),
    );
    if (!needed.length) return;
    appIconsChecked = true;
    for (const [id, paths] of needed) {
      enqueue(async () => {
        const cached = saved.appIcons?.[id];
        const mtime = cached?.dataUrl && cached?.mtime ? String(cached.mtime) : "0";
        const res = await run(["app-icon", mtime, ...paths], { timeout: 15000 });
        if (res.code !== 0) return;
        const parsed = parseAppIcon(res.out);
        if (!parsed) {
          if (saved.appIcons?.[id]) { delete saved.appIcons[id]; save(); }
          return;
        }
        if (parsed.unchanged) return;
        saved.appIcons = { ...saved.appIcons, [id]: { mtime: parsed.mtime, dataUrl: parsed.dataUrl } };
        save();
      });
    }
  };
  // Ready Conductor workspace IDs for exact `conductor://workspace?id=...` deep links.
  const queueConductorIds = (wts, force = false) => {
    if (!wts.some((wt) => !wt.missing && toolOf(wt, saved.links[wt.path])?.id === "conductor")) return;
    enqueue(async () => {
      const mtime = force ? "0" : String(state.conductorDbMtime || 0);
      const res = await run(["conductor-ids", mtime], { timeout: 15000 });
      if (res.code !== 0) return;
      const parsed = parseConductorIds(res.out);
      if (!parsed) { state.conductorIds = {}; state.conductorDbMtime = 0; return; }
      if (parsed.unchanged) return;
      state.conductorIds = parsed.byPath;
      state.conductorDbMtime = parsed.mtime;
    });
  };

  const BRANCH_FACTS = ["known", "oid", "commitAt", "upstream", "gone", "aheadUpstream", "ahead", "behind"];
  /** `force` reads everything again; a quiet scan refreshes without a loading state. */
  const scan = async ({ force = false, quiet = false } = {}) => {
    // A request during a scan runs once more when it ends, so nothing is missed.
    if (state.scanning) { state.again = { force: force || state.again?.force }; return; }
    state.scanning = true;
    const mine = ++generation;
    queue = queue.filter((job) => job.keep);
    if (!quiet || state.phase !== "ready") { state.phase = "scanning"; state.error = ""; emit(); }
    try {
      const { code, out } = await run(["scan", ...settings().roots]);
      if (mine !== generation) return;
      if (code !== 0) throw new Error("Couldn’t read your repositories");
      const parsed = parseScan(out);
      const repos = parsed.repos;
      // Keep what is already known about each branch, so nothing flickers while it is rechecked.
      const old = new Map(allWts().map((w) => [w.path, w]));
      for (const repo of repos) {
        if (!state.repos.some(r => r.common === repo.common && r.def === repo.def)) continue;
        for (const wt of repo.wts) {
          const before = old.get(wt.path);
          if (before && before.branch === wt.branch) for (const key of BRANCH_FACTS) if (before[key] !== undefined) wt[key] = before[key];
        }
      }
      state.repos = repos;
      state.allRepos = parsed.allRepos;
      state.rootsStatus = parsed.roots;
      state.phase = "ready";
      state.scannedAt = nowSec();
      emit();
      if (!state.apps) {
        enqueue(async () => {
          const res = await run(["apps"]);
          const detected = parseApps(res.out);
          state.apps = detected.apps;
          state.terminals = detected.terminals;
          state.toolApps = detected.toolApps;
        });
      }
      queueAppIcons(allWts(), force);
      queueConductorIds(allWts(), force);
      // One process snapshot per scan, regardless of the number of worktrees.
      if (repos.length) enqueue(async () => {
        const input = allWts().filter(w => !w.missing).map(w => w.path).join("\n") + "\n";
        const res = await run(["running"], { input, timeout: 10000 }).catch(() => null);
        if (mine === generation) state.running = new Set(res?.code === 0 ? res.out.split("\n").filter(Boolean) : []);
      });
      for (const repo of state.repos) {
        enqueue(async () => {
          const names = [...new Set(repo.wts.map((w) => w.branch).filter(Boolean))];
          if (!names.length) return;
          // Buzz allows 256 arguments including the command, repository and default ref.
          const batches = [];
          for (let i = 0; i < names.length; i += 253) {
            const res = await run(["branches", repo.common, repo.def, ...names.slice(i, i + 253)]).catch(() => null);
            if (mine !== generation) return;
            if (res?.code === 0) batches.push(res.out);
          }
          const { def, branches } = parseBranches(batches.join("\n"));
          repo.def = def;
          for (const wt of repo.wts) {
            const b = branches.get(wt.branch);
            if (b) Object.assign(wt, b, { known: true });
            else for (const key of BRANCH_FACTS) delete wt[key];
          }
        });
      }
      enqueue(async () => {
        queueStatus(allWts(), force);
        queueLinks(force);
        queuePrs(state.repos, force);
        queueSizes(allWts());
      });
      const live = new Set(allWts().map((w) => w.path));
      for (const key of ["status", "size", "links"]) for (const p of Object.keys(saved[key])) if (!live.has(p)) delete saved[key][p];
      save();
    } catch (error) {
      if (mine !== generation) return;
      state.phase = "error";
      state.error = String(error?.message || error);
      emit();
    } finally {
      state.scanning = false;
      if (state.again) { const next = state.again; state.again = null; void scan({ ...next, quiet: true }); }
    }
  };
  /** A fresh scan that has finished, for an action that needs its result. */
  const rescan = async () => {
    for (let i = 0; i < 40 && state.scanning; i++) await new Promise((r) => setTimeout(r, 250));
    state.again = null;
    await scan({ quiet: true });
  };

  // Agent activity can change many times a second; redraw at most once a second.
  let activityTimer;
  const activityChanged = () => { activityTimer ??= setTimeout(() => { activityTimer = undefined; emit(); }, 1000); };
  const watchActivity = (only) => {
    const offs = [];
    try {
      const activity = relay()?.session?.agentActivity;
      const channels = new Set(only || Object.values(saved.links).flatMap((list) => list.slice(0, 2).map((c) => c.channel)));
      for (const channel of [...channels].slice(0, 200)) offs.push(activity?.subscribe?.(activityChanged, channel));
    } catch { /* activity is optional */ }
    return () => { clearTimeout(activityTimer); activityTimer = undefined; for (const off of offs) try { off?.(); } catch { /* gone */ } };
  };

  // While the page is on screen: times tick each minute and facts refresh every
  // three. Hidden (another page, or Buzz in the background), nothing runs.
  let ticker;
  let ticks = 0;
  let unwatch = () => {};
  const show = () => {
    if (++visible !== 1) return;
    if (nowSec() - state.scannedAt > 90) void scan({ quiet: true }); else void pump();
    if (state.update.status === "stale") void refreshPluginUpdates(false);
    unwatch = watchActivity();
    ticker = setInterval(() => { if (++ticks % 3 === 0) void scan({ quiet: true }); else emit(); }, 60000);
  };
  const hide = () => {
    if (visible === 0 || --visible !== 0) return;
    clearInterval(ticker);
    unwatch();
  };
  ctx.effect(() => () => { clearInterval(ticker); if (current) void current.kill().catch(() => {}); });

  // ----- plugin updates (native Buzz GitHub updater, optional on older hosts) -----
  let stopUpdateQueue = null;
  let lastUpdateRefresh = 0;
  ctx.effect(() => {
    if (typeof pluginUpdates?.subscribe !== "function") return;
    const sync = () => { state.update = readUpdate(); emit(); };
    sync();
    const off = pluginUpdates.subscribe(sync);
    return () => { off?.(); stopUpdateQueue?.(); stopUpdateQueue = null; };
  });
  const refreshPluginUpdates = async (force = false) => {
    if (typeof pluginUpdates?.refresh !== "function") return state.update;
    const now = nowSec();
    if (!force && (state.update.status !== "stale" || now - lastUpdateRefresh < 900)) return state.update;
    lastUpdateRefresh = now;
    if (force) { state.checkingUpdate = true; emit(); }
    try {
      const snap = await pluginUpdates.refresh();
      state.update = pluginUpdateState(snap, PLUGIN_ID);
      return state.update;
    } catch {
      return state.update;
    } finally {
      if (force) state.checkingUpdate = false;
      emit();
    }
  };
  const applyPluginUpdate = async () => {
    if (typeof pluginUpdates?.queueUpdates !== "function" || state.updating) return;
    let info = readUpdate();
    if (!info.candidate) info = await refreshPluginUpdates(true);
    if (!info.candidate) { showToast("Worktrees is up to date"); return; }
    let q = pluginUpdates.queueUpdates([info.candidate.token]);
    if (!q) {
      info = await refreshPluginUpdates(true);
      if (info.candidate) q = pluginUpdates.queueUpdates([info.candidate.token]);
    }
    if (!q) { showToast("Open Buzz Settings → Plugins to finish updating"); return; }
    state.updating = true;
    emit();
    stopUpdateQueue?.();
    const finish = (snap) => {
      if (!snap || snap.status === "queued" || snap.status === "reviewing") return;
      state.updating = false;
      stopUpdateQueue?.();
      stopUpdateQueue = null;
      const item = snap.items?.find((x) => x.id === PLUGIN_ID);
      if (item?.error) showToast(item.error);
      state.update = readUpdate();
      emit();
    };
    if (typeof pluginUpdates.subscribeQueue === "function") {
      stopUpdateQueue = pluginUpdates.subscribeQueue(q.id, () => finish(pluginUpdates.getQueue?.(q.id)));
      finish(pluginUpdates.getQueue?.(q.id));
    } else {
      state.updating = false;
      emit();
    }
  };

  // ----- agents and chats -----
  let lookups = { at: -1 };
  const fresh = () => {
    if (lookups.at === state.version) return lookups;
    const agents = new Map();
    const names = new Map();
    try {
      const snap = ctx.agents.snapshot();
      for (const a of [...(snap.agents || []), ...(snap.running || [])])
        agents.set(a.pubkey, { name: a.name, picture: a.picture, owner: a.owner, origin: originOf(a.relay) });
    } catch { /* agents load later */ }
    try { for (const c of relay()?.session?.channels?.list?.().channels || []) if (c?.id && c.name) names.set(c.id, (c.channelType === "dm" || c.channelType === "solo" || c.name.startsWith("#") ? "" : "#") + c.name); } catch { /* not connected */ }
    lookups = { at: state.version, agents, names };
    return lookups;
  };
  const agentOf = (pubkey) => fresh().agents.get(pubkey);
  const chatName = (channel) => fresh().names.get(channel) || "";
  const workOf = (chat) => {
    try {
      const local = relay()?.session?.agentActivity?.snapshot?.(chat.channel)?.local || [];
      const mine = local.filter((w) => w.agent === chat.agent).sort((a, b) => b.startedAt - a.startedAt)[0];
      if (!mine) return undefined;
      return { state: mine.state === "working" || mine.state === "waiting" ? "working" : mine.state === "error" ? "error" : "done", at: Math.floor((mine.lastAction?.occurredAt || mine.startedAt) / 1000) };
    } catch { return undefined; }
  };
  const describe = (chat) => {
    const agent = agentOf(chat.agent);
    const harness = HARNESS[chat.kind] || (chat.kind ? chat.kind[0].toUpperCase() + chat.kind.slice(1) : "");
    return { ...chat, agentInfo: agent, name: chatName(chat.channel) || (agent ? `Chat with ${agent.name}` : "Agent chat"), work: workOf(chat), harness };
  };
  const chatTarget = (chat) => {
    const agent = agentOf(chat.agent);
    const snap = relay();
    const viewer = agent?.owner || snap?.viewer;
    const origin = chat.origin || agent?.origin || snap?.origin;
    if (!viewer || !origin || !chat.channel) return null;
    const thread = threadIdOf(chat.thread);
    return {
      version: 1,
      kind: "conversation",
      scope: { viewer, communityOrigin: origin },
      channelId: chat.channel,
      ...(thread ? { messageId: thread, threadRootId: thread } : {}),
    };
  };
  const openChat = async (chat) => {
    const target = chat && chatTarget(chat);
    if (!target) { showToast("Couldn’t open chat"); return; }
    try {
      const res = await ctx.navigation.open(target);
      if (isNavFailure(res)) showToast("Couldn’t open chat");
    } catch {
      showToast("Couldn’t open chat");
    }
  };

  // ----- actions -----
  const runOpen = async (args, label) => {
    try {
      const res = await run(args, { timeout: 15000 });
      if (res.code !== 0) showToast(`Couldn’t open ${label}`);
      return res;
    } catch {
      showToast(`Couldn’t open ${label}`);
      return { code: 1, out: "" };
    }
  };
  const openIn = (app, wt, repo) => {
    saved.lastApp[repo.common] = app.id;
    saved.lastApp["*"] = app.id;
    save();
    emit();
    return runOpen(["open-app", app.app, wt.path], app.name);
  };
  const defaultApp = (repo) => {
    const apps = state.apps || [];
    const pref = settings().preferredEditor;
    if (pref && pref !== "auto") {
      const fixed = apps.find((a) => a.id === pref);
      if (fixed) return fixed;
    }
    return apps.find((a) => a.id === saved.lastApp[repo.common]) || apps.find((a) => a.id === saved.lastApp["*"]) || apps[0];
  };
  const preferredTerminal = () => {
    const terms = state.terminals || [];
    const pref = settings().preferredTerminal;
    if (pref && pref !== "auto") {
      const found = terms.find((t) => t.id === pref);
      if (found) return found;
    }
    return terms.find((t) => t.id === "terminal") || terms[0] || { id: "terminal", name: "Terminal", app: "Terminal" };
  };
  const terminal = (wt) => { const term = preferredTerminal(); return runOpen(["open-app", term.app, wt.path], term.name); };
  const finder = (wt) => runOpen(["reveal", wt.path], "Finder");
  const openUrl = (url) => runOpen(["reveal", url], "link");
  const cleanRoot = (p) => tilde(String(p || "").trim()).replace(/(.+)\/+$/, "$1");
  const effectiveRoots = () => {
    if (Array.isArray(saved.settings.roots)) return saved.settings.roots;
    const keys = Object.keys(state.rootsStatus);
    if (!keys.length) return DEFAULT_ROOTS;
    const existing = DEFAULT_ROOTS.filter((r) => state.rootsStatus[r] === true);
    return existing.length ? existing : DEFAULT_ROOTS.slice(0, 3);
  };
  const pickFolders = async (mode = "multi", prompt = "Choose folder(s) with git repositories") => {
    try {
      const { code, out } = await run(["pick-folder", mode, prompt], { timeout: 300000 });
      if (code !== 0) return [];
      return [...new Set(out.split("\n").map(cleanRoot).filter(Boolean))];
    } catch { return []; }
  };
  const discoverFolders = async () => {
    try {
      const { code, out } = await run(["discover"], { timeout: 60000 });
      if (code !== 0) return [];
      return parseDiscover(out).map((d) => ({ ...d, path: cleanRoot(d.path) }));
    } catch { return []; }
  };
  const addRoots = (paths) => {
    const incoming = paths.map(cleanRoot).filter(Boolean);
    if (!incoming.length) return [];
    const base = effectiveRoots();
    const added = incoming.filter((p) => !base.includes(p));
    if (!added.length) { showToast("Folder already added"); return []; }
    saved.settings = { ...saved.settings, roots: [...base, ...added] };
    save();
    showToast(added.length === 1 ? `Added ${added[0]}` : `Added ${added.length} folders`);
    void scan({ force: true });
    return added;
  };
  const copyText = async (text, label) => {
    try {
      await (ctx.host.writeClipboardText ? ctx.host.writeClipboardText(text) : navigator.clipboard.writeText(text));
      if (label) showToast(`Copied ${label}`);
      return true;
    } catch { showToast("Couldn’t copy to clipboard"); return false; }
  };
  const worktreeArgs = (r) => [r.repo.main, r.wt.path, r.wt.branch, r.wt.oid || r.wt.sha];
  const reviewArgs = (r) => [...worktreeArgs(r), r.wt.missing ? "missing" : !r.ready ? "manual" : r.merged ? r.pr.head : "", r.repo.def || ""];
  const reviewReason = r => r.wt.missing ? "Clear only this Git record. Check for moved folders or disconnected drives first."
    : r.ready ? r.reason : !r.wt.branch ? "Git must find this commit on another branch."
    : "Merge unconfirmed. The branch stays, including any unpushed commits.";
  const errorLine = (out) => out.trim().split("\n").pop() || "Check failed. Refresh and try again.";
  const tilde = (path) => path.replace(/^\/(Users|home)\/[^/]+/, "~");

  // ----- view helpers -----
  const svg = (name) => ({ __html: ICONS[name] || "" });
  const Icon = ({ name, size: px = 16 }) => h("span", { className: "wtp-i", style: { fontSize: px }, "aria-hidden": true, dangerouslySetInnerHTML: svg(name) });
  const AppIcon = ({ app, size: px = 18 }) => h("span", { className: app.mono ? "wtp-i wtp-mono" : "wtp-i", style: { fontSize: px }, "aria-hidden": true, dangerouslySetInnerHTML: svg(app.icon) });
  const IconButton = ({ icon, label, onClick, disabled, children, tone }) =>
    h("button", { type: "button", className: tone ? `wtp-ib wtp-ib-${tone}` : "wtp-ib", "aria-label": label, title: label, disabled, onClick: (e) => { e.stopPropagation(); onClick?.(e); } }, children || h(Icon, { name: icon }));
  const Button = hostUi?.Button || (({ children, onClick, variant, disabled, loading, title }) =>
    h("button", { type: "button", className: `wtp-btn wtp-${variant || "subtle"}`, disabled: disabled || loading, title, onClick }, children));
  const Dialog = hostUi?.Dialog || (({ open, onOpenChange, title, description, children, actions }) =>
    !open ? null : h("div", { className: "wtp-scrim", onClick: () => onOpenChange(false) },
      h("div", { className: "wtp-dialog", role: "dialog", "aria-modal": true, onClick: (e) => e.stopPropagation() },
        h("h2", null, title), description && h("p", { className: "wtp-meta" }, description), children,
        h("div", { className: "wtp-actions" }, actions))));
  const Switch = hostUi?.Switch || (({ checked, onCheckedChange, label }) =>
    h("label", { className: "wtp-line" }, h("input", { type: "checkbox", checked, onChange: (e) => onCheckedChange(e.target.checked) }), label));
  const Input = hostUi?.Input || (({ value, onValueChange, placeholder, "aria-label": aria }) =>
    h("input", { className: "wtp-input", value, placeholder, "aria-label": aria, onChange: (e) => onValueChange(e.target.value) }));
  const Field = hostUi?.Field || (({ label, description, error, children }) =>
    h("label", { className: "wtp-field" }, h("span", null, label), children, (error || description) && h("span", { className: error ? "wtp-note" : "wtp-meta" }, error || description)));
  const Menu = hostUi?.Menu;
  const repoLabel = (repo, repos) => repos.some(o => o !== repo && o.name === repo.name) ? tilde(repo.main) : repo.name;
  const Choice = ({ name, value, options, change }) => hostUi?.Select
    ? h("div", { className: "wtp-choice" }, h("span", { className: "wtp-meta", "aria-hidden": true }, name),
        h(hostUi.Select, { label: name, variant: "compact", value, onValueChange: change,
          options: options.map(([value, label]) => ({ value, label })) }))
    : h("label", { className: "wtp-line" }, name,
        h("select", { value, onChange: e => change(e.target.value) },
          options.map(([key, label]) => h("option", { key, value: key }, label))));
  const Avatar = ({ chat, px = 22 }) => {
    const agent = chat.agentInfo;
    const label = [agent?.name || "Agent", chat.harness].filter(Boolean).join(" · ");
    return h("span", { className: "wtp-av", "data-name": label, "aria-label": label, style: { width: px, height: px } },
      agent?.picture ? h("img", { src: agent.picture, alt: "", loading: "lazy" }) : (agent?.name || "?").slice(0, 1).toUpperCase(),
      chat.work?.state === "working" && h("span", { className: "wtp-av-live" }));
  };
  const PrMark = ({ pr }) => {
    if (!pr) return h("span", { className: "wtp-pr" });
    const merged = pr.state === "MERGED";
    const tone = merged ? "var(--text-categorical-purple)" : pr.state === "CLOSED" || pr.checks === "failing" || pr.review === "CHANGES_REQUESTED" ? "var(--text-danger)" : pr.draft ? "var(--text-metadata)" : "var(--text-success)";
    return h("span", { className: "wtp-pr", style: { color: tone }, title: [`#${pr.number} ${pr.title}`.trim(), prSummary(pr)].filter(Boolean).join(" — ") },
      h(Icon, { name: merged ? "tabler-git-merge" : "tabler-git-pull-request", size: 15 }));
  };
  const ToolMark = ({ tool, decorative = false }) => {
    if (!tool) return null;
    const svgIcon = tool.icon ? ICONS[tool.icon] : "";
    const imgSrc = !svgIcon ? saved.appIcons?.[tool.id]?.dataUrl : "";
    if (!svgIcon && !imgSrc) return null;
    const cls = ["wtp-tool", tool.ring && "wtp-tool-ring"].filter(Boolean).join(" ");
    const props = {
      className: cls,
      role: decorative ? undefined : "img",
      "aria-hidden": decorative ? true : undefined,
      "aria-label": decorative ? undefined : `Folder matches ${tool.name}`,
      title: decorative ? undefined : `Folder matches ${tool.name}`,
    };
    if (svgIcon) return h("span", { ...props, dangerouslySetInnerHTML: { __html: svgIcon } });
    return h("span", props, h("img", { src: imgSrc, alt: "" }));
  };

  const useStore = () => useSyncExternalStore(subscribe, () => state.version);
  /** Every worktree with what is known about it now. `sig` changes only when what a row shows changes. */
  const useRows = () => {
    const version = useStore();
    return useMemo(() => {
      const now = nowSec();
      const stale = settings().staleDays;
      const paths = new Set(allWts().map(w => w.path));
      const parents = new Set();
      for (let path of paths) while (path.lastIndexOf("/") > 0) {
        path = path.slice(0, path.lastIndexOf("/"));
        if (paths.has(path)) parents.add(path);
      }
      const rows = [];
      for (const repo of state.repos) {
        const prs = saved.prs[repo.common];
        const app = defaultApp(repo);
        for (const wt of repo.wts) {
          const chats = (saved.links[wt.path] || []).map(describe);
          const tool = toolOf(wt, chats);
          const work = chats.find(c => c.work?.state === "working")?.work || chats.find(c => c.work?.state === "error")?.work;
          const hit = saved.status[wt.path];
          const linkedAt = Math.max(0, ...chats.map(c => c.at || 0));
          const facts = { status: hit?.sig === signature(wt) ? hit : null, pr: prs?.byBranch?.[wt.branch], work, tool,
            linkedAt, running: state.running.has(wt.path) };
          const row = { wt, repo, chats, tool, app, kb: saved.size[wt.path]?.kb ?? null, ...derive(wt, facts, now, stale) };
          row.quiet = row.ready || (row.stale && !["working", "running", "error", "attention", "open"].includes(row.state) && row.pr?.state !== "OPEN");
          row.linkedTime = linkedAt > 0 && linkedAt === row.last;
          row.when = row.last ? ago(now - row.last) : "";
          row.checking = !wt.missing && row.dirty === null;
          row.title = workTitle(wt, row.pr, saved.names[wt.path]);
          row.source = tool?.name || "Local folder";
          row.ref = wt.branch || `No branch · ${wt.sha.slice(0, 8)}`;
          if (row.ready && parents.has(wt.path)) {
            row.ready = false; row.state = "nested"; row.label = "Nested worktree"; row.reason = "Move the nested worktree first.";
          }
          row.canReview = !!(wt.oid || wt.sha) && !wt.locked && tool?.id !== "conductor" && !parents.has(wt.path)
            && (wt.missing || row.dirty === 0) && !["running", "working", "error"].includes(row.state);
          row.activity = activityOf(row);
          const chat = chats[0];
          const toolIconKey = tool ? (ICONS[tool.icon] ? "svg" : (saved.appIcons?.[tool.id]?.mtime || (saved.appIcons?.[tool.id]?.dataUrl ? "img" : ""))) : "";
          row.sig = [settings().sort, !!state.busy, row.title, row.source, wt.oid, wt.locked, wt.branch, wt.sha, row.state, row.label, row.checking, row.when, row.linkedTime, row.kb, row.pr?.number, row.pr?.state, row.pr?.checks, row.pr?.review,
            tool?.id, tool?.name, toolIconKey, chats.length, chat?.channel, chat?.thread, chat?.agentInfo?.name, chat?.name, chat?.agentInfo?.picture, chat?.work?.state, app?.id].join("|");
          rows.push(row);
        }
      }
      return rows;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [version]);
  };
  const NATURAL = { modified: "desc", name: "asc", project: "asc", size: "desc" };
  const sorterFor = (sort, dir) => {
    const base = {
      modified: (a, b) => a.last - b.last,
      name: (a, b) => a.title.localeCompare(b.title),
      project: (a, b) => a.repo.name.localeCompare(b.repo.name),
      size: (a, b) => (a.kb ?? -1) - (b.kb ?? -1),
    }[sort] || ((a, b) => a.last - b.last);
    const sign = dir === "asc" ? 1 : -1;
    // Newest first keeps working agents on top.
    if (sort === "modified" && dir !== "asc") return (a, b) => (b.state === "working") - (a.state === "working") || sign * base(a, b);
    return (a, b) => sign * base(a, b) || b.last - a.last;
  };
  const orderRepos = (repos, rows) => {
    const latest = {};
    for (const r of rows) latest[r.repo.common] = Math.max(latest[r.repo.common] || 0, r.last);
    const order = saved.repoOrder || [];
    return [...repos].sort((a, b) => {
      const pinned = saved.pinned || [];
      if (pinned.includes(a.common) !== pinned.includes(b.common)) return pinned.includes(a.common) ? -1 : 1;
      const ia = order.indexOf(a.common), ib = order.indexOf(b.common);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
      return (latest[b.common] || 0) - (latest[a.common] || 0);
    });
  };
  const moveRepo = (from, to, repos) => {
    const pinned = saved.pinned || [];
    if (pinned.includes(from) !== pinned.includes(to)) {
      showToast("Pinned projects stay at the top. Unpin to move them freely.");
      return;
    }
    const list = repos.map((r) => r.common);
    const i = list.indexOf(from), j = list.indexOf(to);
    if (i < 0 || j < 0 || i === j) return;
    list.splice(j, 0, list.splice(i, 1)[0]);
    saved.repoOrder = list;
    save();
    emit();
  };
  const bucketOf = (last, now) => {
    if (!last) return "Unknown";
    const start = new Date(now * 1000); start.setHours(0, 0, 0, 0);
    const today = start.getTime() / 1000;
    if (last >= today) return "Today";
    if (last >= today - DAY) return "Yesterday";
    if (last >= today - 6 * DAY) return "This week";
    if (last >= today - 29 * DAY) return "This month";
    return "Older";
  };
  const PREVIEW = 5;

  // ----- page -----
  function Page() {
    const rows = useRows();
    const rootRef = useRef(null);
    // Work only while this page is really on screen.
    useEffect(() => {
      let on = false;
      let seen = false;
      const update = () => {
        const next = seen && document.visibilityState === "visible";
        if (next === on) return;
        on = next;
        if (on) show(); else hide();
      };
      const observer = new IntersectionObserver((entries) => { seen = entries.some((e) => e.isIntersecting); update(); });
      if (rootRef.current) observer.observe(rootRef.current);
      document.addEventListener("visibilitychange", update);
      return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); if (on) hide(); };
    }, []);
    const s = settings();
    const [filter, setFilterState] = useState(() => view.filter);
    const [query, setQueryState] = useState(() => view.query);
    const [source, setSource] = useState("");
    const [project, setProject] = useState("");
    const [scope, changeScope] = useState(view.scope || "recent");
    const setScope = value => { view.scope = value; saveView(); changeScope(value); };
    const [page, setPage] = useState(0);
    const [listHeight, setListHeight] = useState(36);
    const [selected, setSelectedState] = useState(() => view.selected);
    const [expanded, setExpandedState] = useState(() => new Set(view.expanded));
    const setFilter = (next) => setFilterState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.filter = value; saveView(); return value;
    });
    const setQuery = (next) => setQueryState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.query = value; saveView(); return value;
    });
    const setSelected = (next) => setSelectedState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.selected = value; saveView(); return value;
    });
    const setExpanded = (next) => setExpandedState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.expanded = [...value]; saveView(); return value;
    });
    const [dialog, setDialog] = useState(null);
    const [drag, setDrag] = useState(null); // { from, over }
    const [picked, setPicked] = useState(() => new Set());
    const scroll = useRef(0);
    const lastPick = useRef(null);
    const listRef = useRef(null);
    const filterRef = useRef(null);
    const searchInputRef = useRef(null);
    const dragRef = useRef(null);
    const visibleRowsRef = useRef([]);
    // Prevent macOS WKWebView autocorrect from rewriting the search term when clicking away to a worktree.
    useEffect(() => {
      const el = searchInputRef.current;
      if (!el) return;
      const blockAutocorrect = (e) => {
        if (e.inputType === "insertReplacementText") e.preventDefault();
      };
      el.addEventListener("beforeinput", blockAutocorrect);
      return () => el.removeEventListener("beforeinput", blockAutocorrect);
    }, [!!rows.length, !!dialog]);
    const blurSearch = () => {
      const active = document.activeElement;
      if (active && filterRef.current?.contains(active)) active.blur?.();
    };

    const reset = () => { setFilter("all"); setQuery(""); setSource(""); setProject(""); setSelected(null); };
    const filters = [
      ["all", "All states", () => true],
      ["working", "Agent active", r => r.state === "working"],
      ["changes", "Local changes", r => r.dirty > 0],
      ["unpushed", "Unpushed", r => r.unpushed > 0],
      ["prs", "Open PRs", r => r.pr?.state === "OPEN"],
      ["linked", "Linked to Buzz", r => r.chats.length],
      ["detached", "No branch", r => !r.wt.branch],
      ["stale", "Inactive", r => r.stale],
      ["ready", "Cleanup candidates", r => r.ready],
    ];
    const pass = filters.find(([id]) => id === filter)?.[2] || (() => true);
    const narrowed = filter !== "all" || !!query.trim() || !!project || !!source;
    const matches = r => pass(r) && (!project || r.repo.common === project) && (!source || r.source === source)
      && (!query.trim() || matchesSearch(r, query));
    const dir = s.dir || NATURAL[s.sort] || "desc";
    const compact = s.view === "overview" || (s.view === "auto" && (rows.length >= 15 || state.repos.length >= 6));
    const overview = compact || scope === "all";
    const focused = overview && state.repos.find(r => r.common === project);
    const filtered = rows.filter(matches);
    const results = query.trim() || source || filter !== "all";
    const scopes = [["all", "All"], ...(compact ? [["recent", "Recent"], ["needs", "Needs you"], ["outside", "Not in Buzz"], ["older", "Older"]]
      : [["recent", s.view === "flat" ? "One list" : "By repo"]])];
    const inventory = scope === "all" && !focused && !results;
    const board = inventory && !s.listAll;
    const table = overview && !focused && (inventory && !board || !!results);
    const sort = sorterFor(s.sort, dir);
    const defaultOrder = s.sort === "modified" && dir === "desc";
    const shown = overview && scope !== "all" && !results ? filtered.filter(r => r.activity[scope]) : filtered;
    const order = overview && !table && defaultOrder ? (a, b) => a.activity.priority - b.activity.priority || sort(a, b) : sort;
    shown.sort(order);
    const sortBy = id => setSetting({ sort: id, dir: NATURAL[id] });
    const repos = orderRepos(state.repos, rows);
    const closed = new Set(saved.closed || []);
    const [quietOpen, setQuietOpen] = useState(new Set());
    const [collapsedResults, setCollapsedResults] = useState(new Set());
    useEffect(() => {
      setCollapsedResults(new Set()); setPicked(new Set()); lastPick.current = null; setPage(0);
      scroll.current = 0;
      if (listRef.current) listRef.current.scrollTop = 0;
    }, [filter, query, source, project, scope, s.view, s.listAll, s.sort, dir]);
    const now = nowSec();
    const showProject = key => {
      setProject(key); setSelected(null);
      requestAnimationFrame(() => {
        const el = key ? rootRef.current?.querySelector(".wtp-return")
          : listRef.current?.querySelector(`[data-group="${CSS.escape(project)}"] .wtp-project-name`);
        (el || listRef.current)?.focus({ preventScroll: true });
      });
    };
    const pagingRows = !!focused || repos.length === 1;
    // Row and project gap in rem, matching the overview CSS below.
    const rowHeight = 2.25, gap = .875;
    const room = listHeight - 1;
    const headings = focused && scope === "recent" && !results && defaultOrder;
    const limit = pagingRows ? Math.max(5, Math.floor((room - (headings ? 5.4 : 2.75)) / rowHeight))
      : Math.max(10, Math.floor((room + gap) / (rowHeight + gap)));
    let groups, pageCount = 1, currentPage = 0;
    if (table) {
      groups = [{ key: "inventory", rows: shown }];
    } else if (overview) {
      const byRepo = new Map();
      for (const r of shown) {
        if (!byRepo.has(r.repo)) byRepo.set(r.repo, []);
        byRepo.get(r.repo).push(r);
      }
      const items = repos.filter(repo => byRepo.has(repo));
      pageCount = board ? 1 : Math.ceil((pagingRows ? shown.length : items.length) / limit);
      currentPage = Math.max(0, Math.min(page, pageCount - 1));
      const start = currentPage * limit;
      const section = board || pagingRows ? items : items.slice(start, start + limit);
      const capacity = Math.floor((room - (pageCount > 1 ? 3 : 0) - Math.max(0, section.length - 1) * gap) / rowHeight);
      const counts = board || pagingRows ? [] : previewCounts(section.map(repo => byRepo.get(repo)), capacity, order);
      groups = section.map((repo, i) => {
        const all = byRepo.get(repo);
        const fold = board && items.length > 1 && shown.length > 60 && all.length > 12;
        const list = board ? fold && !expanded.has(repo.common) ? all.slice(0, 6) : all
          : pagingRows ? all.slice(start, start + limit) : all.slice(0, counts[i]);
        const chosen = selected && all.find(r => r.wt.path === selected);
        if (chosen && !list.includes(chosen) && !pagingRows) list[list.length - 1] = chosen;
        return { key: repo.common, repo, all, rows: list, fold };
      });
    } else if (s.view !== "flat") {
      groups = repos.map((repo) => {
        const all = shown.filter((r) => r.repo === repo);
        const open = narrowed ? !collapsedResults.has(repo.common) : !closed.has(repo.common);
        const fold = rows.length > 1 && !narrowed && s.sort === "modified" && dir === "desc";
        const quiet = fold ? all.filter(r => r.quiet) : [];
        const active = fold ? all.filter(r => !r.quiet) : all;
        const full = !fold || expanded.has(repo.common);
        const main = full ? active : active.slice(0, PREVIEW);
        const reveal = quietOpen.has(repo.common);
        const extras = quiet.filter(r => reveal || r.wt.path === selected);
        return { key: repo.common, repo, all, open, rows: open ? [...main, ...extras] : [],
          more: open ? active.length - main.length : 0, fewer: open && fold && full && active.length > PREVIEW,
          quiet: open ? quiet.length : 0, reveal,
          kb: all.reduce((sum, r) => sum + (r.kb || 0), 0),
        };
      }).filter((g) => g.all.length);
    } else if (s.sort === "modified" && dir === "desc") {
      const byBucket = new Map();
      for (const r of shown) { const b = bucketOf(r.last, now); if (!byBucket.has(b)) byBucket.set(b, []); byBucket.get(b).push(r); }
      groups = [...byBucket].map(([label, list]) => ({ key: label, label, rows: list, all: list, open: true, more: 0 }));
    } else {
      groups = [{ key: "all", rows: shown, all: shown, open: true, more: 0 }];
    }
    const visibleRows = groups.flatMap((g) => g.rows);
    visibleRowsRef.current = visibleRows;

    const disk = list => {
      const kb = list.filter(r => r.kb != null);
      return kb.length ? size(kb.reduce((sum, r) => sum + r.kb, 0)) + (kb.length < list.length ? "+" : "") : "";
    };
    const detail = selected && (overview ? shown : visibleRows).find(r => r.wt.path === selected);
    // Selection only holds worktrees that still exist.
    const pickedRows = visibleRows.filter((r) => picked.has(r.wt.path));
    const pick = (path, range) => {
      const anchor = lastPick.current;
      setPicked((old) => {
        const next = new Set(old);
        const list = visibleRowsRef.current;
        const from = range && anchor ? list.findIndex((r) => r.wt.path === anchor) : -1;
        const to = list.findIndex((r) => r.wt.path === path);
        if (from >= 0 && to >= 0) {
          const on = !old.has(path) || old.has(anchor);
          for (const r of list.slice(Math.min(from, to), Math.max(from, to) + 1)) if (on) next.add(r.wt.path); else next.delete(r.wt.path);
        } else if (next.has(path)) next.delete(path); else next.add(path);
        return next;
      });
      lastPick.current = path;
    };
    const [copiedPaths, setCopiedPaths] = useState(false);
    const copyPaths = async () => { if (await copyText(pickedRows.map((r) => r.wt.path).join("\n"))) { setCopiedPaths(true); setTimeout(() => setCopiedPaths(false), 1500); } };
    const toggleGroup = (common) => {
      const next = new Set(narrowed ? collapsedResults : saved.closed || []);
      if (next.has(common)) next.delete(common); else next.add(common);
      if (narrowed) return setCollapsedResults(next);
      saved.closed = [...next]; save(); emit();
    };

    const onKey = (e) => {
      if (dialog || e.metaKey || e.ctrlKey || !rootRef.current?.contains(e.target)) return;
      if (e.target.closest("input, textarea, select, [role=dialog], [role=menu], [role=listbox]")) { if (e.key === "Escape") e.target.blur?.(); return; }
      const i = visibleRows.findIndex((r) => r.wt.path === selected);
      const selectRow = (r) => { if (!r) return; setSelected(r.wt.path); listRef.current?.querySelector(`[data-path="${CSS.escape(r.wt.path)}"]`)?.scrollIntoView({ block: "nearest" }); };
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); selectRow(visibleRows[Math.min(visibleRows.length - 1, i + 1)]); }
      else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); selectRow(visibleRows[Math.max(0, i - 1)]); }
      else if (e.key === "Escape") { if (pickedRows.length) setPicked(new Set()); else if (detail) closeDetail(); else if (focused) showProject(""); }
      else if (e.key === "x" && detail) { e.preventDefault(); pick(selected, e.shiftKey); }
      else if (e.key === "/") { e.preventDefault(); searchInputRef.current?.focus(); }
      else if (e.key === "?") { e.preventDefault(); setDialog((d) => (d === "shortcuts" ? null : "shortcuts")); }
      else if (e.key === "n") { e.preventDefault(); setDialog("new"); }
      else if (!detail || detail.wt.missing) return;
      else if (e.key === "o") { if (detail.app) void openIn(detail.app, detail.wt, detail.repo); }
      else if (e.key === "c") { const chat = primaryChat(detail.chats); if (chat) openChat(chat); else setDialog({ handoff: detail }); }
      else if (e.key === "f") void finder(detail.wt);
      else if (e.key === "t") void terminal(detail.wt);
      else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); setDialog({ remove: pickedRows.length ? pickedRows : [detail] }); }
    };

    // Drag a repo heading to reorder. Pointer events, because they work in every webview.
    const groupPointer = (repo) => ({
      onPointerDown: (e) => { if (e.button === 0) dragRef.current = { from: repo.common, x: e.clientX, y: e.clientY, moved: false }; },
      onPointerMove: (e) => {
        const d = dragRef.current;
        if (!d) return;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-repo],[data-group]");
        const over = target?.dataset.repo || target?.dataset.group;
        setDrag((old) => (old?.from === d.from && old?.over === over ? old : { from: d.from, over }));
      },
      onPointerUp: () => {
        const d = dragRef.current;
        dragRef.current = null;
        if (!d?.moved) return;
        if (drag?.over) moveRepo(d.from, drag.over, repos);
        setDrag(null);
        d.swallow = true;
        dragRef.current = d;
        setTimeout(() => { if (dragRef.current === d) dragRef.current = null; }, 0);
      },
      onPointerCancel: () => { dragRef.current = null; setDrag(null); },
    });

    const row = (r, flat) => h(Row, { key: r.wt.path, r, sig: r.sig, flat, compact: overview, table, board, selected: r.wt.path === selected,
      picked: picked.has(r.wt.path), onPick: pick, onSelect: setSelected, onRemove: (item) => setDialog({ remove: [item] }), onHandoff: (item) => setDialog({ handoff: item }) });
    const returnTo = useRef(null);
    const closeDetail = () => {
      returnTo.current = listRef.current?.querySelector(`[data-path="${CSS.escape(selected)}"] .wtp-name`);
      setSelected(null);
    };
    useEffect(() => {
      if (selected === null && returnTo.current) {
        returnTo.current.focus({ preventScroll: true });
        returnTo.current = null;
      }
    }, [selected]);
    const sortOptions = [["modified", "Last activity"], ["name", "Name"], ["project", "Project"], ["size", "Disk size"]];
    const applied = [!overview && project && repos.find(r => r.common === project)?.name, source, filter !== "all" && filters.find(([id]) => id === filter)?.[1]].filter(Boolean);
    const review = dialog === "cleanup" || dialog?.remove;
    useEffect(() => {
      if (!review && listRef.current) {
        listRef.current.scrollTop = scroll.current;
        if (document.activeElement === document.body) listRef.current.focus({ preventScroll: true });
      }
    }, [!!review]);
    // Time tabs never silently narrow the cleanup review. Explicit search and filters do.
    const targets = dialog?.remove || (overview ? filtered : shown);
    React.useLayoutEffect(() => {
      const list = listRef.current;
      if (!overview || !list) return;
      const measure = () => {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        if (list.clientHeight) setListHeight(list.clientHeight / rem);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(list);
      return () => observer.disconnect();
    }, [overview, !!review]);
    const actions = [
      { label: "Refresh worktrees", disabled: state.phase === "scanning", onSelect: () => { void scan({ force: true }); void refreshPluginUpdates(false); } },
      { label: "Folders & settings", onSelect: () => setDialog("settings") },
      { label: "Keyboard shortcuts", onSelect: () => setDialog("shortcuts") },
    ];
    const sectionFor = r => r.activity.priority < 2 ? "Working now or needs you"
      : r.days === 0 ? "Last 24 hours" : r.days < 7 ? "Last 7 days" : "Earlier";
    const pinned = saved.pinned || [];
    const kept = pinned.includes(project);
    const pin = () => { saved.pinned = kept ? pinned.filter(key => key !== project) : [...pinned, project]; save(); emit(); };
    const header = h("header", { className: "wtp-top" },
      focused && h("button", { type: "button", className: "wtp-link wtp-return", onClick: () => showProject("") }, "← All projects"),
      h("h1", { title: focused ? focused.main : undefined }, focused ? repoLabel(focused, repos) : "Worktrees"),
      focused && h("button", { type: "button", className: "wtp-link wtp-keep", "aria-pressed": kept, onClick: pin }, h(Icon, { name: "tabler-pin", size: 15 }), kept ? "Kept at top" : "Keep at top"),
      state.busy > 0 && h("span", { className: "wtp-spin", role: "status", "aria-label": "Checking worktrees" }),
      state.update?.available && h(Button, { size: "sm", variant: "subtle", loading: state.updating, onClick: () => void applyPluginUpdate() }, "Update"),
      h("span", { className: "wtp-grow" }),
      rows.length > 0 && h("div", { className: "wtp-search", ref: filterRef },
          h(Icon, { name: "tabler-search", size: 15 }),
          h("input", {
            ref: searchInputRef,
            type: "text",
            role: "searchbox",
            name: "worktrees-filter",
            className: "wtp-search-input",
            value: query,
            placeholder: focused ? "Search this project" : "Search worktrees",
            "aria-label": "Filter worktrees",
            autoComplete: "off",
            autoCorrect: "off",
            autoCapitalize: "off",
            spellCheck: false,
            "data-1p-ignore": "true",
            "data-lpignore": "true",
            "data-form-type": "other",
            onChange: (e) => { setSelected(null); setQuery(e.target.value); },
          }),
          query
            ? h(React.Fragment, null,
                h("button", {
                  type: "button",
                  className: "wtp-search-clear",
                  "aria-label": "Clear search",
                  title: "Clear search",
                  onMouseDown: (e) => e.preventDefault(),
                  onClick: () => { setSelected(null); setQuery(""); searchInputRef.current?.focus(); },
                }, h(Icon, { name: "tabler-x", size: 13 })))
            : h("kbd", { className: "wtp-search-key", "aria-hidden": true }, "/")),
      rows.length > 0 && h(IconButton, { icon: "tabler-filter", label: applied.length ? `Filters (${applied.length})` : "Filters and sorting", onClick: () => setDialog("filters") }),
      (rows.length > 0 || saved.removed.length > 0) && h(Button, { variant: "subtle", onClick: () => setDialog("cleanup") }, "Clean up"),
      rows.length > 0 && h(Button, { variant: "prominent", onClick: () => setDialog("new"), title: "New worktree (n)", "aria-label": "New worktree" }, h("span", null, "New", h("span", { className: "wtp-long" }, " worktree"))),
      Menu ? h(Menu, { "aria-label": "Worktree options", align: "end", items: actions })
        : h("details", null, h("summary", null, "More"), actions.map(a => h(Button, { key: a.label, disabled: a.disabled, onClick: a.onSelect }, a.label))));
    return h("div", { className: "wtp", ref: rootRef, onKeyDown: onKey },
      h("style", null, STYLE),
      review ? h(Cleanup, { rows, targets, scoped: narrowed && !dialog?.remove, direct: !!dialog?.remove,
        onClose: r => {
          if (r) {
            if (!matches(r)) reset();
            if (overview) { setProject(r.repo.common); setScope(r.activity.recent ? "recent" : "older"); }
            if (narrowed) setCollapsedResults(new Set());
            saved.closed = saved.closed.filter(key => key !== r.repo.common);
            setExpanded(old => new Set(old).add(r.repo.common));
            setSelected(r.wt.path);
          }
          setPicked(new Set()); setDialog(null);
        } })
        : h(React.Fragment, null, header,
      dialog === "filters" && h(Dialog, {
        open: true, title: "Filters and sorting", description: "Last scan " + exact(state.scannedAt),
        onOpenChange: open => { if (!open) setDialog(null); },
        actions: [h(Button, { key: "reset", variant: "subtle", disabled: !narrowed, onClick: reset }, "Clear all"),
          h(Button, { key: "done", variant: "prominent", onClick: () => setDialog(null) }, `Show ${shown.length}`)],
      }, h("div", { className: "wtp-options" },
            h(Choice, { name: "Repository", value: project, change: setProject,
              options: [["", "All repos"], ...repos.map(repo => [repo.common, repoLabel(repo, repos)])] }),
            h(Choice, { name: "Tool", value: source, change: setSource,
              options: [["", "All tools"], ...Array.from(new Set(rows.map(r => r.source))).sort().map(t => [t, t])] }),
            h(Choice, { name: "Status", value: filter, change: setFilter, options: filters.map(([id, name, test]) => [id, `${name} (${rows.filter(test).length})`]) }),
            h(Choice, { name: "Layout", options: [["auto", "Automatic"], ["overview", "Overview"], ["repo", "By repo"], ["flat", "One list"]], value: s.view, change: value => { setScope("recent"); setSetting({ view: value }); } }),
            h(Choice, { name: "Sort by", value: s.sort, change: sortBy, options: sortOptions }),
            h(Choice, { name: "Order", value: dir, options: [["asc", "Ascending"], ["desc", "Descending"]], change: dir => setSetting({ dir }) }))),
      rows.length > 0 && h("div", { className: "wtp-views" },
        results ? h(React.Fragment, null, h("span", { role: "status" }, `${shown.length} result${shown.length === 1 ? "" : "s"} across all dates`),
            applied.length > 0 && h("button", { className: "wtp-applied", "aria-label": "Clear filters", onClick: () => { setFilter("all"); setSource(""); if (!overview) setProject(""); } },
              applied.join(" · "), h(Icon, { name: "tabler-x", size: 14 })))
          : h("div", { role: "group", "aria-label": "Activity" }, scopes.map(([id, label]) =>
            h("button", { key: id, type: "button", "aria-pressed": scope === id, title: compact && id === "recent" ? `Last ${s.staleDays} days and ongoing work` : undefined,
              onClick: () => { if (scope !== id) { setScope(id); setSelected(null); } } },
              label, (id === "all" || compact) && h("span", { className: id === "all" ? "wtp-total" : "" }, id === "all" ? filtered.length : filtered.filter(r => r.activity[id]).length)))),
        h("span", { className: "wtp-grow" }),
        inventory && h("div", { className: "wtp-modes" },
          h("span", { title: "Total measured disk usage" }, disk(shown)),
          h("div", { role: "group", "aria-label": "All worktrees layout", className: "wtp-seg" },
            [["By project", "tabler-layout-columns"], ["One list", "tabler-list"]].map(([label, icon], i) =>
              h("button", { key: label, type: "button", title: label, "aria-label": label, "aria-pressed": i ? table : board,
                onClick: () => setSetting({ listAll: !!i }) }, h(Icon, { name: icon, size: 16 }))))),
        !results && compact && scope === "recent" && h("span", { className: "wtp-scope-note" }, `Last ${s.staleDays} days + ongoing`)),
      h("div", { className: "wtp-body", onMouseDown: blurSearch },
        h("div", { className: ["wtp-list", pickedRows.length && "wtp-picking", overview && "wtp-overview", table && "wtp-table"].filter(Boolean).join(" "), ref: listRef, onScroll: e => { scroll.current = e.currentTarget.scrollTop; }, role: "region", "aria-label": "Worktrees", tabIndex: -1 },
          state.phase === "error" ? h("div", { className: "wtp-empty", role: "alert" }, h("p", null, state.error), h(Button, { size: "sm", variant: "subtle", onClick: () => void scan({ force: true }) }, "Try again"))
            : state.phase !== "ready" && !rows.length ? h("p", { className: "wtp-empty" }, "Looking for worktrees…")
            : !rows.length ? h(EmptyOnboarding, { allRepos: state.allRepos, onNew: () => setDialog("new"), onSettings: () => setDialog("settings") })
            : overview && !shown.length && !results ? h("div", { className: "wtp-empty", role: "status" },
                h("p", null, {recent: "No recent work here. Older worktrees are still available.", older: "No older or finished worktrees.", outside: "No recent worktrees without a linked chat.", needs: "No reviews, failing checks or agent errors to address."}[scope]),
                h(Button, { size: "sm", variant: "subtle", onClick: () => setScope(scope === "recent" ? "older" : "recent") }, scope === "recent" ? "See older worktrees" : "Back to recent"))
            : !shown.length ? h("div", { className: "wtp-empty" }, h("p", null, "No worktrees match these filters."), h(Button, { size: "sm", variant: "subtle", onClick: () => { reset(); setScope("all"); } }, "Show all worktrees"))
            : h("div", { className: board ? "wtp-inventory" : undefined },
              table && h("div", { className: "wtp-columns" }, [["name", "Name"], ["project", "Project"], ["size", "Size"], ["modified", "Activity"]].map(([id, label]) =>
                h("button", { type: "button", key: id, className: "wtp-sort-" + id,
                  title: s.sort === id ? `Sorted ${dir === "asc" ? "ascending" : "descending"}` : "Sort by " + label,
                  onClick: () => s.sort === id ? setSetting({ dir: dir === "asc" ? "desc" : "asc" }) : sortBy(id) },
                  label, s.sort === id && h(Icon, { name: dir === "asc" ? "tabler-chevron-up" : "tabler-chevron-down", size: 13 })))),
              groups.map((g) => {
              if (!g.repo) return h("section", { key: g.key }, g.label && h("div", { className: "wtp-bucket" }, g.label, h("span", null, g.rows.length)), g.rows.map((r) => row(r, true)));
              const { repo } = g;
              if (overview) return h("section", { key: g.key, className: focused ? "wtp-project" : board ? "wtp-tile" : "wtp-lane", "data-group": repo.common, "data-drop": drag?.over === repo.common || undefined, "data-large": board && g.rows.length > 15 || undefined },
                !focused && h("button", { type: "button", className: "wtp-project-name", title: tilde(repo.main) + " · Drag or use Alt + ↑ / ↓ to reorder",
                  ...groupPointer(repo), onKeyDown: e => {
                    if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
                    e.preventDefault(); e.stopPropagation();
                    const to = groups[groups.indexOf(g) + (e.key === "ArrowUp" ? -1 : 1)];
                    if (to) moveRepo(repo.common, to.repo.common, repos);
                  },
                  "aria-label": `Open ${repoLabel(repo, repos)}, ${g.all.length} worktree${g.all.length === 1 ? "" : "s"}`,
                  onClick: () => { if (!dragRef.current?.swallow) showProject(repo.common); } },
                  h("b", null, repoLabel(repo, repos)),
                  (board || g.all.length > g.rows.length) && h("span", null, g.all.length),
                  (pinned.includes(repo.common) || !board) && h(Icon, { name: pinned.includes(repo.common) ? "tabler-pin" : "tabler-chevron-right", size: 14 }),
                  board && h("span", { className: "wtp-disk" }, disk(g.all))),
                h("div", { className: "wtp-tasks" }, g.rows.map((r, i) => {
                  if (!headings) return row(r, false);
                  const heading = sectionFor(r);
                  return h(React.Fragment, { key: r.wt.path },
                    (!i || heading !== sectionFor(g.rows[i - 1])) && h("h3", null, heading), row(r, false));
                })), g.fold && h("button", { type: "button", className: "wtp-more", "aria-expanded": expanded.has(g.key),
                  onClick: () => setExpanded(old => { const next = new Set(old); if (next.has(g.key)) next.delete(g.key); else next.add(g.key); return next; }) },
                  expanded.has(g.key) ? "Show fewer" : `Show ${g.all.length - g.rows.length} more`));
              const i = repos.indexOf(repo);
              return h("section", { key: g.key, "data-repo": repo.common, className: drag && drag.over === repo.common && drag.from !== repo.common ? "wtp-drop" : drag?.from === repo.common ? "wtp-dragging" : "" },
                h("div", { className: "wtp-group", title: `${tilde(repo.main)} — drag to reorder`, ...groupPointer(repo) },
                  h("button", { type: "button", className: "wtp-group-toggle", "aria-expanded": g.open,
                    onClick: () => { if (dragRef.current?.swallow) return; toggleGroup(repo.common); },
                    onKeyDown: (e) => {
                      if (!e.altKey) return;
                      if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i - 1].common, repos); }
                      if (e.key === "ArrowDown" && i < repos.length - 1) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i + 1].common, repos); }
                    } },
                    h("span", { className: "wtp-root" }), repoLabel(repo, repos), !g.open && ` (${g.all.length})`),
                  h("span", { className: "wtp-grow" }),
                  s.sort === "size" && g.kb > 0 && h("span", { className: "wtp-meta" }, size(g.kb))),
                g.rows.map((r) => row(r, false)),
                g.more > 0 && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => new Set(old).add(repo.common)) }, `Show ${g.more} more`),
                g.fewer && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => { const next = new Set(old); next.delete(repo.common); return next; }) }, "Show fewer"),
                g.quiet > 0 && h("button", { type: "button", className: "wtp-more", "aria-expanded": g.reveal,
                  onClick: () => {
                    if (g.reveal && detail?.repo === repo && detail.quiet) setSelected(null);
                    setQuietOpen(old => { const next = new Set(old); if (g.reveal) next.delete(g.key); else next.add(g.key); return next; });
                  } }, h(Icon, { name: g.reveal ? "tabler-chevron-down" : "tabler-chevron-right", size: 14 }),
                  g.reveal ? "Hide finished and quiet" : `${g.quiet} finished or quiet`));
            })),
          pageCount > 1 && h("nav", { className: "wtp-pager", "aria-label": "Worktree pages" },
            [-1, 0, 1].map(step => step ? h(Button, { key: step, variant: "ghost", size: "sm",
              disabled: currentPage + step < 0 || currentPage + step >= pageCount,
              "aria-label": step < 0 ? "Previous page" : "Next page", onClick: () => {
                setPage(currentPage + step); setSelected(null); setPicked(new Set()); listRef.current.scrollTop = 0;
              } }, step < 0 ? "← Previous" : "Next →")
              : h("span", { key: "count", role: "status" }, `${currentPage + 1} of ${pageCount}`))),
          pickedRows.length > 0 && h("div", { className: "wtp-selbar", role: "toolbar", "aria-label": "Selected worktrees" },
            h("span", null, `${pickedRows.length} selected`),
            h("span", { className: "wtp-grow" }),
            h("button", { type: "button", className: "wtp-selbtn", onClick: copyPaths }, copiedPaths ? "Copied" : "Copy paths"),
            h("button", { type: "button", className: "wtp-selbtn", onClick: () => setDialog({ remove: pickedRows }) }, "Review cleanup"),
            h(IconButton, { icon: "tabler-x", label: "Clear selection (Esc)", onClick: () => setPicked(new Set()) }))),
        detail && h(Detail, { key: detail.wt.path, r: detail, onClose: closeDetail, onRemove: () => setDialog({ remove: [detail] }), onHandoff: () => setDialog({ handoff: detail }) })),
      ),
      dialog === "settings" && h(Settings, { onClose: () => setDialog(null) }),
      dialog === "shortcuts" && h(Shortcuts, { onClose: () => setDialog(null) }),
      dialog === "new" && h(NewWorktree, { repos: state.allRepos.length ? state.allRepos : repos,
        preferred: detail?.repo || repos.find(r => r.common === project), onClose: () => setDialog(null),
        onCreated: wt => {
          reset();
          if (overview) setScope("all");
          saved.closed = saved.closed.filter(key => key !== wt.common);
          setExpanded(old => new Set(old).add(wt.common));
          setSelected(wt.path);
          showToast(`Created ${wt.name}`);
        } }),
      dialog?.handoff && h(HandoffDialog, { r: dialog.handoff, onClose: () => setDialog(null) }),
      state.toast && h("div", { key: state.toast.id, className: "wtp-toast", role: "status", "aria-live": "polite" }, state.toast.text));
  }

  function EmptyOnboarding({ allRepos, onNew, onSettings }) {
    const [picking, setPicking] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [found, setFound] = useState(null);
    const [addedSet, setAddedSet] = useState(() => new Set());
    const choose = async () => {
      setPicking(true);
      try {
        const picked = await pickFolders("multi", "Choose folder(s) with git repositories");
        if (picked.length) addRoots(picked);
      } finally { setPicking(false); }
    };
    const autoDetect = async () => {
      setScanning(true);
      try {
        const list = await discoverFolders();
        const existing = new Set(effectiveRoots());
        setFound(list.filter((d) => !existing.has(d.path)).slice(0, 8));
      } finally { setScanning(false); }
    };
    const addOne = (path) => {
      addRoots([path]);
      setAddedSet((old) => new Set(old).add(path));
    };
    const hasRepos = allRepos.length > 0;
    return h("div", { className: "wtp-onboard" },
      h("div", { className: "wtp-onboard-icon" }, h(Icon, { name: hasRepos ? "tabler-git-branch" : "tabler-folder", size: 22 })),
      h("h2", null, hasRepos ? "Ready for your first worktree" : "Choose where your repositories live"),
      h("p", { className: "wtp-meta" }, hasRepos
        ? `Found ${allRepos.length} git ${allRepos.length === 1 ? "repository" : "repositories"} in your folders. Worktrees let you check out multiple branches side by side — no stashing, no switching.`
        : "Pick any folder with git repositories or worktrees, or scan your home folder automatically. Folder scanning runs locally on your device."),
      h("div", { className: "wtp-inline", style: { marginTop: 14, flexWrap: "wrap", justifyContent: "center" } },
        hasRepos
          ? [
              h(Button, { key: "new", size: "sm", variant: "prominent", onClick: onNew }, "Create your first worktree"),
              h(Button, { key: "add", size: "sm", variant: "subtle", loading: picking, onClick: choose }, "Choose folder…"),
              h(Button, { key: "set", size: "sm", variant: "subtle", onClick: onSettings }, "Manage folders"),
            ]
          : [
              h(Button, { key: "pick", size: "sm", variant: "prominent", loading: picking, onClick: choose }, "Choose folder…"),
              h(Button, { key: "auto", size: "sm", variant: "subtle", loading: scanning, onClick: autoDetect }, scanning ? "Scanning…" : "Auto-detect folders"),
              h(Button, { key: "set", size: "sm", variant: "subtle", onClick: onSettings }, "Settings"),
            ]),
      found && h("div", { className: "wtp-discover", style: { marginTop: 18, width: "100%" } },
        found.length === 0
          ? h("p", { className: "wtp-meta" }, "No additional git folders found under your home directory. Use Choose folder… to pick any location.")
          : [
              h("div", { key: "h", className: "wtp-cand-head", style: { marginTop: 0, marginBottom: 6 } },
                h("h3", null, `Found on your computer · ${found.length}`),
                h("span", { className: "wtp-grow" }),
                found.length > 1 && h("button", { type: "button", className: "wtp-link", onClick: () => { addRoots(found.map((d) => d.path)); setAddedSet(new Set(found.map((d) => d.path))); } }, "Add all")),
              ...found.map((d) => h("div", { key: d.path, className: "wtp-folder-row" },
                h(Icon, { name: "tabler-folder", size: 15 }),
                h("span", { className: "wtp-folder-info" },
                  h("span", { className: "wtp-folder-path" }, d.path),
                  h("span", { className: "wtp-meta" }, [d.repos ? `${d.repos} ${d.repos === 1 ? "repo" : "repos"}` : "", d.worktrees ? `${d.worktrees} ${d.worktrees === 1 ? "worktree" : "worktrees"}` : ""].filter(Boolean).join(" · "))),
                h(Button, { size: "sm", variant: "subtle", disabled: addedSet.has(d.path), onClick: () => addOne(d.path) }, addedSet.has(d.path) ? "Added" : "Add"))),
            ]));
  }

  function Shortcuts({ onClose }) {
    const items = [
      ["/", "Search worktrees"],
      ["n", "New worktree"],
      ["j / k  or  ↑ / ↓", "Move selection"],
      ["Alt + ↑ / ↓", "Reorder a focused project"],
      ["o", "Open in editor"],
      ["c", "Open linked chat (or hand off to Buzz)"],
      ["t", `Open in ${preferredTerminal().name}`],
      ["f", "Reveal in Finder / file manager"],
      ["x", "Toggle checkbox selection"],
      ["⌫ / Delete", "Review selected worktrees"],
      ["Esc", "Close detail or clear selection"],
      ["?", "Toggle shortcuts"],
    ];
    return h(Dialog, {
      open: true, size: "compact", onOpenChange: (open) => { if (!open) onClose(); },
      title: "Keyboard shortcuts",
      actions: h(Button, { variant: "prominent", onClick: onClose }, "Done"),
    },
      h("div", { className: "wtp-shortcuts" }, items.map(([k, desc]) =>
        h("div", { key: k, className: "wtp-shortcut-row" },
          h("span", null, desc),
          h("kbd", { className: "wtp-kbd" }, k)))));
  }

  const Row = React.memo(function Row({ r, flat, compact, board, table, selected, picked, onPick, onSelect, onRemove, onHandoff }) {
    const { app, wt, repo } = r;
    const chat = primaryChat(r.chats);
    const term = preferredTerminal();
    const more = [
      ...(chat ? [{ label: "Open linked chat", onSelect: () => openChat(chat) }] : []),
      ...(!wt.missing ? [
        { label: "Hand off to Buzz…", onSelect: () => onHandoff(r) },
        ...(app ? [{ label: `Open in ${app.name}`, onSelect: () => void openIn(app, wt, repo) }] : []),
        { label: `Open in ${term.name}`, onSelect: () => void terminal(wt) },
        { label: "Show in Finder", onSelect: () => void finder(wt) },
      ] : []),
      ...(r.pr?.url ? [{ label: `Open PR #${r.pr.number}`, onSelect: () => void openUrl(r.pr.url) }] : []),
      { label: "Copy path", onSelect: () => void copyText(wt.path, "path") },
      ...(wt.branch ? [{ label: "Copy branch name", onSelect: () => void copyText(wt.branch, "branch") }] : []),
      { label: "Review cleanup", onSelect: () => onRemove(r) },
    ];
    const pick = e => onPick(wt.path, e.shiftKey);
    const select = e => e.shiftKey || e.metaKey || e.ctrlKey ? pick(e) : onSelect(wt.path);
    const linked = chat && [chat.agentInfo?.name, chat.name].filter(Boolean).join(" in ");
    const hint = [r.title, repo.name, linked || r.source, r.ref, r.label, wt.path].join(" · ");
    const status = r.checking && state.busy ? "Checking…" : r.state === "managed" ? "No changes" : r.label;
    const decision = board && r.pr?.url && ({ "Checks failing": "Failing", "Changes requested": "Changes", "Approved": "Approved" })[status];
    const statusText = board ? ({ error: "Error", missing: "Missing", locked: "Locked", running: "In use" })[r.state]
      || (r.state === "dirty" ? r.dirty + (r.dirty === 1 ? " file" : " files") : r.state === "idle" && r.unpushed > 0 ? "↑ " + r.unpushed : "")
      : status === "No changes" || (compact && status === "In review" && r.pr?.url)
        || (table && ["Merged", "Inactive"].includes(status)) ? "" : status;
    return h("div", { className: ["wtp-row", picked && "wtp-picked"].filter(Boolean).join(" "),
      "data-current": selected, "data-state": r.state, "data-path": wt.path,
      onClick: e => { if (!e.target.closest("button,input")) select(e); } },
      h("label", { className: "wtp-lead", onClick: e => e.stopPropagation(), title: `Select ${r.title}` },
        h("input", { type: "checkbox", checked: picked, "aria-label": `Select ${r.title}`, onClick: pick, onChange: () => {} }),
        h("span", { className: "wtp-source", title: linked || r.source }, chat ? h(Avatar, { chat, px: board ? 20 : compact ? 24 : 36 }) : r.tool?.icon && (ICONS[r.tool.icon] || saved.appIcons[r.tool.id]?.dataUrl)
          ? h(ToolMark, { tool: r.tool }) : h(Icon, { name: "tabler-git-branch", size: 17 }))),
      h("div", { className: "wtp-task" },
        h("button", { type: "button", className: "wtp-name", "aria-pressed": selected, "aria-label": hint, title: hint, onClick: select,
          onDoubleClick: () => app && !wt.missing && void openIn(app, wt, repo) },
          h("b", null, r.title),
          !compact && h("span", { className: "wtp-row-ref" }, flat && h("span", null, repo.name),
            r.ref !== r.title && h("span", null, h(Icon, { name: "tabler-git-branch", size: 14 }), " ", r.ref))),
        r.pr?.url && h("button", { type: "button", className: "wtp-pr-link", title: r.pr.title + " · " + prSummary(r.pr), "aria-label": `Open pull request #${r.pr.number}`, onClick: () => void openUrl(r.pr.url) },
          decision && h("span", { className: "wtp-decision" }, decision), h(PrMark, { pr: r.pr }), !board && h("span", null, "#" + r.pr.number))),
      h("div", { className: "wtp-place" },
        chat ? h("button", { type: "button", className: "wtp-chat", "aria-label": "Open chat with " + linked, title: linked, onClick: () => openChat(chat) },
          h("span", null, chat.name || linked), r.chats.length > 1 && h("span", { title: "More chats in details" }, "+" + (r.chats.length - 1)))
          : !wt.missing && h("button", { type: "button", className: "wtp-pass", "aria-label": `Hand off ${r.title}`,
            title: "Hand off to a Buzz channel", onClick: () => onHandoff(r) }, h(Icon, { name: "tabler-message", size: 14 }), "Hand off")),
      h(table ? "div" : React.Fragment, table ? { className: "wtp-context" } : null,
        table && h("span", { className: "wtp-in", title: tilde(repo.main) }, repo.name),
        h("span", { className: "wtp-c-status", title: status + " · " + r.reason, "data-approved": status === "Approved" || undefined }, statusText)),
      table && h("span", { className: "wtp-c-size" }, size(r.kb) || "—"),
      h("span", { className: "wtp-c-time", title: [r.linkedTime ? "Linked session updated" : "Git or file activity", exact(r.last), size(r.kb)].filter(Boolean).join(" · ") },
        !table && settings().sort === "size" ? size(r.kb) || "—" : r.when || "—"),
      !wt.missing && h("div", { className: "wtp-quick" },
        app && h(IconButton, { label: "Open in " + app.name, onClick: () => void openIn(app, wt, repo) }, h(AppIcon, { app, size: 16 })),
        h(IconButton, { icon: "tabler-folder", label: "Show in Finder", onClick: () => void finder(wt) })),
      h("div", { className: "wtp-row-menu", onClick: e => e.stopPropagation() },
        Menu ? h(Menu, { items: more, "aria-label": `More for ${r.title}`, align: "end" })
          : h(IconButton, { icon: "tabler-chevron-right", label: "Show details", onClick: select })));
  }, (a, b) => a.sig === b.sig && a.selected === b.selected && a.picked === b.picked && a.flat === b.flat && a.compact === b.compact && a.table === b.table && a.board === b.board);

  function Detail({ r, onClose, onRemove, onHandoff }) {
    const { wt, repo, app } = r;
    const apps = state.apps || [];
    const [copied, setCopied] = useState("");
    const [build, setBuild] = useState(null);
    const [info, setInfo] = useState(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState("");
    const managed = r.tool?.id === "conductor";
    const [confirmFree, setConfirmFree] = useState(false);
    const [inspection, setInspection] = useState(null);
    useEffect(() => { setInspection(null); }, [wt.oid, state.scannedAt]);
    const [naming, setNaming] = useState(false);
    const [nickname, setNickname] = useState(saved.names[wt.path] || "");
    const rename = () => {
      if (nickname.trim()) saved.names[wt.path] = nickname.trim().slice(0, 100);
      else delete saved.names[wt.path];
      save(); emit(); setNaming(false);
    };
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
      if (wt.missing) return;
      enqueue(async () => {
        if (!alive.current) return;
        const res = await run(["detail", wt.path], { timeout: 30000 }).catch(() => ({ code: 1 }));
        if (res.code !== 0) { if (alive.current) setNote("Couldn’t load recent activity. Refresh and try again."); return; }
        const [, commitsPart = "", changesPart = ""] = res.out.split(/@@commits\n|@@changes\n/);
        const commits = commitsPart.split("\n").filter(Boolean).map((l) => { const [sha, at, author, ...subject] = l.split("\t"); return { sha, at: Number(at), author, subject: subject.join("\t") }; });
        const changes = changesPart.split("\n").filter(Boolean).map((l) => ({ code: l.slice(0, 2).trim() || "?", path: l.slice(3) }));
        if (alive.current) setInfo({ commits, changes });
      }, { front: true, keep: true });
      if (!managed) enqueue(async () => {
        if (!alive.current) return;
        const res = await run(["build", wt.path], { timeout: 300000 }).catch(() => ({ code: 1 }));
        if (res.code !== 0) { if (alive.current) setBuild(false); return; }
        const dirs = res.out.split("\n").filter(Boolean).map((l) => { const [kb, p] = l.split("\t"); return { kb: Number(kb) || 0, path: p }; });
        if (alive.current) setBuild(dirs);
      }, { keep: true });
      if (r.kb == null) queueSizes([wt], true);
    }, []);
    const buildKb = build ? build.reduce((sum, d) => sum + d.kb, 0) : null;
    const act = async (name, work) => {
      setBusy(name); setNote("");
      try { const message = await work(); if (alive.current && message) setNote(message); }
      catch (error) { if (alive.current) setNote(String(error?.message || error)); }
      finally { if (alive.current) setBusy(""); }
    };
    const copy = async (what, text) => { if (await copyText(text, what)) { setCopied(what); setTimeout(() => alive.current && setCopied(""), 1500); } };
    const free = () => act("free", async () => {
      const kbBefore = buildKb;
      const res = await run(["free", ...worktreeArgs(r), ...build.map((d) => d.path)], { timeout: 300000 });
      if (res.code !== 0) return errorLine(res.out);
      setInspection(null); setBuild([]); queueSizes([wt], true);
      if (kbBefore) showToast("Build folders cleared");
      return "";
    });
    const push = () => act("push", async () => {
      const res = await run(["push", wt.path], { timeout: 120000 });
      void scan({ quiet: true });
      if (res.code === 0) { showToast("Branch pushed"); return ""; }
      return res.out.trim().split("\n").pop() || "Push failed";
    });
    const now = nowSec();
    const term = preferredTerminal();
    const toolAction = toolOpenAction(r.tool, wt, state.toolApps, state.conductorIds);
    const originAction = toolAction && !apps.some(a => a.app === toolAction.app);
    const menuItems = [
      ...(r.chats.length ? [{ label: "Hand off to Buzz…", onSelect: onHandoff }] : []),
      ...apps.filter((a) => originAction || a !== app).map((a) => ({ label: a.name, onSelect: () => void openIn(a, wt, repo) })),
      { label: term.name, onSelect: () => void terminal(wt) },
      { label: "Finder", onSelect: () => void finder(wt) },
    ];
    const inspect = () => act("inspect", async () => {
      setInspection(null);
      const res = await run(["inspect", repo.main, wt.path, wt.branch || "", wt.oid || wt.sha || ""]);
      const [count, ...names] = res.out.trim().split("\n");
      if (res.code !== 0 || !/^CWD \d+$/.test(count)) return errorLine(res.out);
      const paths = names.map(n => n.slice(8));
      setInspection({ running: Number(count.slice(4)), hasIgnored: !!paths.length, ignored: paths.length ? paths.slice(0, 3).join(", ") + (paths.length > 3 ? " and more" : "") : "None found" });
    });
    // Navigation can infer a nearby thread. A request must use this agent's exact link.
    const chat = r.chats[0];
    const step = (key, icon, text, sub, click, label, end) => h("button",
      { key, type: "button", className: "wtp-step", onClick: click, title: label, "aria-label": label + " " + text },
      h("span", { className: "wtp-step-icon" }, icon),
      h("span", { className: "wtp-copy" }, text, sub && h("span", { className: "wtp-meta" }, sub)),
      h(Icon, { name: end || "tabler-copy", size: 15 }));
    const copyStep = (label, icon, text, sub, value) => step(label, h(Icon, { name: icon }), text, sub, () => copy(label, value), "Copy " + label, copied === label ? "tabler-check" : "");
    const [asking, setAsking] = useState(null);
    const blocked = !r.canReview || inspection?.running || inspection?.hasIgnored;
    const canFree = !managed && !busy && !wt.missing && !wt.locked && (wt.oid || wt.sha) && !["working", "running"].includes(r.state);
    const fact = (label, value, warn) => h("div", { className: warn ? "wtp-blocker" : "" }, h("dt", null, label), h("dd", null, value));
    return h("aside", { className: "wtp-detail", "aria-label": r.title, tabIndex: -1,
      ref: el => { if (el && !el.dataset.opened) { el.dataset.opened = "true"; el.focus({ preventScroll: true }); } } },
      h("div", { className: "wtp-dh" }, h("span", { className: "wtp-inline", title: repo.main }, h(Icon, { name: "tabler-folder" }), repo.name),
        h("span", { className: "wtp-grow" }),
        h("button", { type: "button", className: "wtp-link", onClick: () => { setNickname(saved.names[wt.path] || ""); setNaming(!naming); } }, naming ? "Cancel" : "Rename"),
        h(IconButton, { icon: "tabler-x", label: "Close (Esc)", onClick: onClose })),
      naming ? h("form", { onSubmit: e => { e.preventDefault(); rename(); } },
        h("label", null, "Display name on this device",
          h("input", { className: "wtp-input", autoFocus: true, maxLength: 100, placeholder: workTitle(wt, r.pr), value: nickname, onChange: e => setNickname(e.target.value) })),
        h("div", { className: "wtp-line" }, h("span", { className: "wtp-meta" }, "The folder and branch stay the same."), h("span", { className: "wtp-grow" }),
          h("button", { type: "submit", className: "wtp-selbtn" }, nickname.trim() ? "Save" : "Use default")))
        : h("h2", null, r.title),
      h("div", { className: "wtp-facts" },
        ["missing", "locked", "nested", "error", "detached"].includes(r.state) && h("span", null, r.label),
        r.last > 0 && h("span", { title: exact(r.last) }, r.when === "now" ? "Just now" : r.when + " ago"),
        r.kb != null && h("span", null, size(r.kb))),
      !wt.missing && h("div", { className: "wtp-open" },
        !chat && h(Button, { size: "sm", variant: "prominent", onClick: onHandoff }, "Hand off"),
        originAction ? h(Button, { size: "sm", variant: "subtle", title: toolAction.title, onClick: () => void runOpen(toolAction.args, toolAction.appName) },
          h("span", { className: "wtp-inline" }, h(ToolMark, { tool: r.tool, decorative: true }), r.tool.id === "claude" ? "New Claude session" : toolAction.label))
          : app && h(Button, { variant: "subtle", size: "sm", onClick: () => void openIn(app, wt, repo) }, `Open in ${app.name}`),
        Menu ? h(Menu, { items: menuItems, "aria-label": "Open in another app", align: "start" })
          : menuItems.map((item) => h(Button, { key: item.label, size: "sm", variant: "ghost", onClick: item.onSelect }, item.label))),
      h("div", { className: "wtp-location" },
        r.chats.map(c => step(c.channel + c.agent + c.thread, h(Avatar, { chat: c, px: 28 }),
          [c.agentInfo?.name, c.name].filter(Boolean).join(" in "), c.thread ? "Open thread" : "Open chat",
          () => openChat(c), "Open chat", "tabler-chevron-right")),
        copyStep("folder path", "tabler-folder", wt.name,
          h(React.Fragment, null, tilde(wt.path.slice(0, wt.path.lastIndexOf("/"))) || "/", r.tool && h("span", { className: "wtp-source-note" },
            h(ToolMark, { tool: r.tool, decorative: true }), state.conductorIds[wt.path] ? "Conductor workspace" : `Looks like a ${r.source} folder`)), wt.path),
        copyStep(wt.branch ? "branch" : "commit", "tabler-git-branch", r.ref,
          wt.branch ? (!wt.upstream || wt.gone ? "No tracking branch" : wt.upstream !== "origin/" + wt.branch && "Tracking " + wt.upstream) : "This worktree points directly to a commit.", wt.branch || wt.sha),
        r.pr && step("pr", h(PrMark, { pr: r.pr }), `Pull request #${r.pr.number}`, prSummary(r.pr), () => void openUrl(r.pr.url),
          "Open " + r.pr.title, "tabler-external-link")),
      h("section", { className: "wtp-verdict" },
        h("h3", null, "If you remove it"),
        h("p", { role: "status" }, busy === "inspect" || (r.checking && state.busy) ? "Checking…"
          : managed ? "Manage this workspace in Conductor."
          : blocked ? h("span", { className: "wtp-inline" }, h(Icon, { name: "tabler-alert-triangle" }), "Don’t remove this yet.")
          : r.ready ? "Removal deletes the folder. You can keep the branch." : reviewReason(r)),
        !managed && !r.canReview && !["running", "working"].includes(r.state) && !(r.checking && state.busy) && h("p", { className: "wtp-meta" }, r.reason),
        wt.missing && r.canReview && h(Button, { size: "sm", variant: "subtle", onClick: onRemove }, "Review Git record"),
        !wt.missing && !managed && h("dl", null,
          (r.unpushed == null || r.unpushed > 0) && fact("Commits", r.unpushed == null ? "Sync unknown" : `${r.unpushed} unpushed`, r.unpushed > 0),
          (r.dirty == null || r.dirty > 0) && fact("Local changes", r.dirty ?? "Unknown", r.dirty > 0),
          (!inspection || inspection.hasIgnored) && fact("Ignored files", busy === "inspect" ? "Checking…" : inspection?.ignored || "Unchecked", inspection?.hasIgnored),
          (!inspection || inspection.running > 0 || r.state === "working") && fact("Running here", r.state === "working" ? "Agent active" : busy === "inspect" ? "Checking…" : !inspection ? (r.state === "running" ? "In use" : "Unchecked") : inspection.running + (inspection.running === 1 ? " process" : " processes"), inspection?.running || ["working", "running"].includes(r.state))),
        inspection && !inspection.hasIgnored && !inspection.running && !["working", "running"].includes(r.state) &&
          h("p", { role: "status", className: "wtp-meta" }, "No ignored files or running processes detected."),
        !wt.missing && !managed && h("div", { className: "wtp-open" },
          h(Button, { size: "sm", variant: "subtle", loading: busy === "inspect", disabled: !!busy, onClick: inspect }, inspection ? "Check again" : "Check files and processes"),
          r.canReview && !busy && !inspection?.running && h(Button, { size: "sm", variant: "subtle", onClick: onRemove }, "Review cleanup"),
          chat?.agentInfo?.name && chatName(chat.channel) && (r.dirty > 0 || r.unpushed > 0) && r.state !== "working" &&
            h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => setAsking(chat) }, `Ask ${chat.agentInfo.name} to wrap up`)),
        note && h("p", { className: "wtp-note", role: "alert" }, note)),
      asking && h(WrapUp, { chat: asking, r, onClose: () => setAsking(null) }),
      info && info.changes.length > 0 && h("section", null, h("h3", null, "Changed files"),
        h("div", { className: "wtp-files" }, info.changes.slice(0, 10).map((c) => h("div", { key: c.path, className: "wtp-file" },
          h("span", { className: "wtp-code", "data-code": c.code[0] }, c.code), h("span", { className: "wtp-branch", title: c.path }, c.path))),
          info.changes.length > 10 && h("div", { className: "wtp-meta" }, `and ${info.changes.length - 10} more`))),
      info && info.commits.length > 0 && h("details", { className: "wtp-history" }, h("summary", null, "Recent commits"),
        info.commits.slice(0, 5).map((c) => h("div", { key: c.sha, className: "wtp-commit" },
          h("span", { className: "wtp-branch" }, c.sha), h("span", { className: "wtp-commit-subject", title: `${c.subject} — ${c.author}` }, c.subject),
          h("span", { className: "wtp-meta", title: exact(c.at) }, ago(now - c.at))))),
      !wt.missing && h("section", null, h("h3", null, "Git and storage"),
        wt.ahead != null && h("p", { className: "wtp-meta" }, `${wt.ahead} ahead · ${wt.behind} behind ${repo.def}`),
        !wt.missing && wt.branch && (r.unpushed > 0 || (!wt.upstream && wt.known && !r.merged)) && h("div", { className: "wtp-line" },
          r.unpushed > 0 ? `${r.unpushed} unpushed ${r.unpushed === 1 ? "commit" : "commits"}` : "Not pushed", h("span", { className: "wtp-grow" }),
          h(Button, { size: "sm", variant: "subtle", loading: busy === "push", disabled: !!busy || r.state === "working", onClick: push }, "Push branch")),
        !managed && h("div", { className: "wtp-line" }, "Build files", h("span", { className: "wtp-grow" }),
          h("span", { className: "wtp-meta" }, build === false ? "Unavailable" : build === null ? "…" : buildKb ? size(buildKb) : "None"),
          buildKb > 0 && h("button", { type: "button", className: "wtp-selbtn wtp-danger", disabled: !canFree, onClick: () => setConfirmFree(true) }, busy === "free" ? "Freeing…" : "Review…"))),
      confirmFree && h(Dialog, {
        open: true, size: "compact", onOpenChange: (open) => { if (!open) setConfirmFree(false); },
        title: `Free ${size(buildKb)}?`,
        description: "Permanently deletes the ignored folders below, including any local files inside. Review their contents before continuing.",
        actions: [h(Button, { key: "c", variant: "subtle", onClick: () => setConfirmFree(false) }, "Cancel"),
          h(Button, { key: "f", variant: "destructive", disabled: !canFree, onClick: () => { setConfirmFree(false); free(); } }, "Delete build files")],
      }, h("div", { className: "wtp-cands" }, build.map((d) => h("div", { key: d.path, className: "wtp-line" },
        h("span", { className: "wtp-branch" }, d.path.replace(/^\.\//, "")), h("span", { className: "wtp-grow" }), h("span", { className: "wtp-meta" }, size(d.kb)))))));
  }

  function WrapUp({ chat, r, onClose }) {
    const [draft, setDraft] = useState(`@${chat.agentInfo.name} Please check ${r.repo.name} (${r.ref}) before cleanup. What still needs saving or finishing? Leave the files and worktree in place.`);
    const [error, setError] = useState("");
    const thread = threadIdOf(chat.thread);
    const send = () => {
      const snap = relay();
      const target = chatTarget(chat);
      try {
        if (!target || target.scope.communityOrigin !== snap?.origin || target.scope.viewer !== snap.viewer ||
          !snap.session.channels.list().channels.some(c => c.id === chat.channel && !c.archived && !c.readOnly && !c.cached))
          return setError("Open the linked community and try again.");
        const messages = snap.session.messages;
        if (thread) messages.reply(chat.channel, thread, draft.trim(), [chat.agent]);
        else messages.send(chat.channel, draft.trim(), [chat.agent]);
        onClose();
        void openChat(chat);
      } catch { setError("Couldn’t queue the request. Check the conversation and try again."); }
    };
    return h(Dialog, { open: true, title: `Ask ${chat.agentInfo.name} to wrap up`,
      description: thread ? `Reply in the linked thread in ${chat.name}.` : `Post a new message in ${chat.name}.`,
      onOpenChange: open => { if (!open) onClose(); },
      actions: [h(Button, { key: "cancel", variant: "subtle", onClick: onClose }, "Cancel"),
        h(Button, { key: "send", variant: "prominent", disabled: !draft.trim(), onClick: send }, "Send request")] },
      h("textarea", { className: "wtp-textarea", "aria-label": "Request", rows: 5, value: draft, onChange: e => setDraft(e.target.value) }),
      error && h("p", { role: "alert", className: "wtp-note" }, error));
  }

  function HandoffDialog({ r, onClose }) {
    const { wt, repo } = r;
    const snap = relay();
    const session = snap?.session;
    const origin = snap?.origin;
    const viewer = snap?.viewer;
    const sourceTool = r.tool && r.tool.id !== "buzz" ? r.tool.name : "";

    const channels = useMemo(() => {
      try {
        const list = session?.channels?.list?.().channels || [];
        const profiles = session?.profiles?.snapshot?.();
        return list
          .filter((c) => c?.id && !c.archived && !c.readOnly && !c.cached && !c.huddle && c.channelType !== "system")
          .map((c) => {
            let label = c.name || "";
            if (!label && c.channelType === "dm" && c.participants?.length) {
              label = c.participants.map((pk) => profiles?.get?.(pk)?.name || agentOf(pk)?.name || pk.slice(0, 8)).join(", ");
            }
            return { ...c, label: label || c.id.slice(0, 8) };
          })
          .sort((a, b) => (b.lastActivityAt || b.updatedAt || 0) - (a.lastActivityAt || a.updatedAt || 0) || a.label.localeCompare(b.label));
      } catch { return []; }
    }, []);

    const { agents, teams } = useMemo(() => {
      try {
        const as = ctx.agents.snapshot();
        const byPk = new Map();
        for (const a of (as.agents || [])) {
          if (a?.pubkey && !a.deleting) byPk.set(a.pubkey, a);
        }
        if (!byPk.size) {
          for (const a of (as.running || [])) {
            if (a?.pubkey && !a.deleting && (!origin || originOf(a.relay) === origin)) byPk.set(a.pubkey, a);
          }
        }
        const agentList = [...byPk.values()].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        const teamList = (as.teams || [])
          .map((t) => ({ ...t, activeMembers: (t.members || []).filter((pk) => byPk.has(pk)) }))
          .filter((t) => t.activeMembers.length > 0);
        return { agents: agentList, teams: teamList };
      } catch { return { agents: [], teams: [] }; }
    }, []);

    const last = saved.lastHandoff || {};
    const defaultChannel = channels.find((c) => c.id === last.channelId) || channels[0] || null;
    const [channelId, setChannelId] = useState(defaultChannel?.id || "");
    const [chanQuery, setChanQuery] = useState("");
    const selectedChannel = channels.find((c) => c.id === channelId) || null;

    const sortedAgents = useMemo(() => {
      const mem = selectedChannel?.members;
      return [...agents].sort((a, b) => {
        const ia = mem?.includes(a.pubkey) ? 1 : 0;
        const ib = mem?.includes(b.pubkey) ? 1 : 0;
        return ib - ia || (a.name || "").localeCompare(b.name || "");
      });
    }, [agents, selectedChannel]);

    const initialPubkeys = useMemo(() => {
      const validSet = new Set(sortedAgents.map((a) => a.pubkey));
      const prev = Array.isArray(last.agentPubkeys) ? last.agentPubkeys.filter((pk) => validSet.has(pk))
        : last.agentPubkey && validSet.has(last.agentPubkey) ? [last.agentPubkey] : [];
      if (prev.length) return prev;
      return sortedAgents[0] ? [sortedAgents[0].pubkey] : [];
    }, []);
    const [selectedPubkeys, setSelectedPubkeys] = useState(initialPubkeys);
    const selectedAgents = sortedAgents.filter((a) => selectedPubkeys.includes(a.pubkey));

    const mentionPrefix = (list) => list.length ? `${list.map((a) => `@${a.name}`).join(" ")} ` : "";
    const buildDefaultPrompt = (list) => {
      const lines = [
        `${mentionPrefix(list)}Please take over work on this ${sourceTool ? `${sourceTool} ` : ""}worktree:`,
        `- Path: \`${wt.path}\``,
        `- Repo: \`${repo.name}\``,
        `- Branch: \`${r.ref}\``,
        ...(r.label ? [`- Status: ${r.label}`] : []),
        ...(r.pr ? [`- PR: #${r.pr.number} ${r.pr.title} (${r.pr.url})`] : []),
        "",
        `Start by inspecting \`git status\` and recent commits in \`${wt.path}\`, then continue from where the previous session left off.`,
      ];
      return lines.join("\n");
    };

    const [prompt, setPrompt] = useState(() => buildDefaultPrompt(selectedAgents));
    const [sending, setSending] = useState(false);
    const [statusMsg, setStatusMsg] = useState("");
    const [error, setError] = useState("");

    const syncPromptMentions = (prevList, nextList) => {
      const oldPrefix = mentionPrefix(prevList);
      const nextPrefix = mentionPrefix(nextList);
      setPrompt((old) => {
        if (oldPrefix && old.startsWith(oldPrefix)) return `${nextPrefix}${old.slice(oldPrefix.length)}`;
        if (!oldPrefix && nextPrefix) return `${nextPrefix}${old}`;
        return old;
      });
    };

    const toggleAgent = (agent) => {
      const prevList = selectedAgents;
      const nextPks = selectedPubkeys.includes(agent.pubkey)
        ? selectedPubkeys.filter((pk) => pk !== agent.pubkey)
        : [...selectedPubkeys, agent.pubkey];
      const nextList = sortedAgents.filter((a) => nextPks.includes(a.pubkey));
      setSelectedPubkeys(nextPks);
      syncPromptMentions(prevList, nextList);
    };

    const toggleTeam = (team) => {
      const prevList = selectedAgents;
      const allOn = team.activeMembers.every((pk) => selectedPubkeys.includes(pk));
      const nextPks = allOn
        ? selectedPubkeys.filter((pk) => !team.activeMembers.includes(pk))
        : [...new Set([...selectedPubkeys, ...team.activeMembers])];
      const nextList = sortedAgents.filter((a) => nextPks.includes(a.pubkey));
      setSelectedPubkeys(nextPks);
      syncPromptMentions(prevList, nextList);
    };

    const q = chanQuery.trim().toLowerCase();
    const filteredChannels = q ? channels.filter((c) => c.label.toLowerCase().includes(q)) : channels;

    const isInChannel = (pk) => !!(selectedChannel && (selectedChannel.members?.includes(pk) || selectedChannel.participants?.includes(pk)));
    const missingAgents = selectedAgents.filter((a) => !isInChannel(a.pubkey));
    const canAddMember = !!(selectedChannel && selectedChannel.channelType !== "dm" && typeof session?.memberAdditions?.add === "function");
    const canSend = !!(selectedChannel && selectedAgents.length > 0 && prompt.trim() && typeof session?.messages?.send === "function" && (missingAgents.length === 0 || canAddMember));

    const go = async () => {
      if (!canSend || sending) return;
      setSending(true);
      setError("");
      try {
        // Refresh channel & auto-add any selected agents not yet in the channel.
        let ch = session.channels.list().channels.find((c) => c.id === selectedChannel.id) || selectedChannel;
        const toAdd = selectedAgents.filter((a) => !(ch.members?.includes(a.pubkey) || ch.participants?.includes(a.pubkey)));
        if (toAdd.length) {
          if (!canAddMember) throw new Error(`${toAdd.map((a) => a.name).join(", ")} ${toAdd.length === 1 ? "is" : "are"} not in ${selectedChannel.label}`);
          setStatusMsg(toAdd.length === 1 ? `Adding ${toAdd[0].name}…` : `Adding ${toAdd.length} agents…`);
          await Promise.all(toAdd.map((a) => session.memberAdditions.add(selectedChannel.id, a.pubkey)));
          // Wait briefly for the relay-signed roster to confirm all added agents before mentioning.
          for (let i = 0; i < 25; i++) {
            const freshCh = session.channels.list().channels.find((c) => c.id === selectedChannel.id);
            if (freshCh && toAdd.every((a) => freshCh.members?.includes(a.pubkey))) { ch = freshCh; break; }
            await new Promise((res) => setTimeout(res, 200));
          }
        }
        setStatusMsg("Starting conversation…");
        const pks = selectedAgents.map((a) => a.pubkey);
        const messageId = session.messages.send(selectedChannel.id, prompt.trim(), pks);
        saved.lastHandoff = { channelId: selectedChannel.id, agentPubkeys: pks };
        // Optimistically link this worktree to the chosen chat so it shows immediately.
        const list = [...(saved.links[wt.path] || [])];
        const now = nowSec();
        const thread = threadIdOf(messageId);
        for (const agent of selectedAgents) {
          const same = list.find((c) => c.channel === selectedChannel.id && (c.thread || "") === thread && c.agent === agent.pubkey);
          if (same) { same.at = now; same.actions = (same.actions || 1) + 5; }
          else list.unshift({ agent: agent.pubkey, channel: selectedChannel.id, ...(thread ? { thread } : {}), origin, at: now, actions: 10, kind: "handoff" });
        }
        saved.links[wt.path] = list;
        save();
        emit();
        const chanTitle = selectedChannel.channelType === "dm" || selectedChannel.channelType === "solo" ? selectedChannel.label : `#${selectedChannel.label}`;
        const who = selectedAgents.length === 1 ? `@${selectedAgents[0].name}` : `${selectedAgents.length} agents`;
        showToast(`Handed off to ${who} in ${chanTitle}`);
        onClose();
        if (viewer && origin) {
          void Promise.resolve(ctx.navigation.open({
            version: 1,
            kind: "conversation",
            scope: { viewer, communityOrigin: origin },
            channelId: selectedChannel.id,
            ...(typeof messageId === "string" && /^[0-9a-f]{64}$/.test(messageId) ? { messageId } : {}),
          })).then((res) => {
            if (isNavFailure(res)) showToast("Handed off, but couldn’t open chat");
          }).catch(() => {
            showToast("Handed off, but couldn’t open chat");
          });
        }
      } catch (err) {
        setError(String(err?.message || err));
      } finally {
        setSending(false);
        setStatusMsg("");
      }
    };

    const channelPrefix = (c) => c.channelType === "dm" ? "DM" : c.channelType === "solo" ? "Solo" : "#";

    return h(Dialog, {
      open: true,
      preventClose: sending,
      dismissOnOutsideClick: false,
      onOpenChange: (open) => { if (!open && !sending) onClose(); },
      title: "Hand off worktree to Buzz",
      description: "Choose a channel and who should continue the work. Selected agents will join the channel if needed.",
      actions: [
        h(Button, { key: "c", variant: "subtle", disabled: sending, onClick: onClose }, "Cancel"),
        h(Button, { key: "g", variant: "prominent", loading: sending, disabled: !canSend, onClick: go }, statusMsg || "Hand off & open chat"),
      ],
    },
      h("div", { className: "wtp-handoff" },
        h("div", { className: "wtp-handoff-wt" },
          h("div", { className: "wtp-line", style: { minHeight: 0 } },
            h("b", null, r.title),
            h("span", { className: "wtp-tag" }, r.source),
            h("span", { className: "wtp-grow" }),
            r.label && h("span", { className: "wtp-meta" }, r.label)),
          h("span", { className: "wtp-branch" }, `${repo.name} · ${r.ref}`),
          h("span", { className: "wtp-branch" }, tilde(wt.path))),
        !channels.length
          ? h("p", { className: "wtp-note", role: "alert" }, "Connect to a Buzz community with writable channels to hand off this worktree.")
          : !agents.length
            ? h("p", { className: "wtp-note", role: "alert" }, "No agents found in the current community yet. Create or connect an agent in Buzz first.")
            : h(React.Fragment, null,
                h("div", { className: "wtp-ho-step" },
                  h("div", { className: "wtp-set-head" },
                    h("h3", null, "1. Channel"),
                    h("span", { className: "wtp-grow" }),
                    selectedChannel && h("span", { className: "wtp-meta" }, `${channelPrefix(selectedChannel) === "#" ? "#" : ""}${selectedChannel.label}`)),
                  channels.length > 6 && h("input", {
                    type: "text",
                    className: "wtp-input",
                    style: { marginBottom: 6 },
                    value: chanQuery,
                    placeholder: "Search channels…",
                    "aria-label": "Search channels",
                    autoComplete: "off",
                    autoCorrect: "off",
                    autoCapitalize: "off",
                    spellCheck: false,
                    onChange: (e) => setChanQuery(e.target.value),
                  }),
                  h("div", { className: "wtp-ho-list", role: "listbox", "aria-label": "Channels" },
                    filteredChannels.length === 0
                      ? h("p", { className: "wtp-meta", style: { padding: "6px 8px" } }, "No matching channels.")
                      : filteredChannels.slice(0, 40).map((c) => {
                          const on = c.id === selectedChannel?.id;
                          const pref = channelPrefix(c);
                          return h("button", {
                            key: c.id,
                            type: "button",
                            role: "option",
                            "aria-selected": on,
                            className: on ? "wtp-ho-item wtp-ho-on" : "wtp-ho-item",
                            onClick: () => setChannelId(c.id),
                          },
                            h("span", { className: "wtp-ho-pref" }, pref),
                            h("span", { className: "wtp-ho-name" }, c.label),
                            on && h(Icon, { name: "tabler-check", size: 14 }));
                        }))),
                h("div", { className: "wtp-ho-step" },
                  h("div", { className: "wtp-set-head" },
                    h("h3", null, teams.length ? "2. Team or agents" : "2. Agent(s)"),
                    h("span", { className: "wtp-grow" }),
                    h("span", { className: "wtp-meta" }, selectedAgents.length ? `${selectedAgents.length} selected` : "Select at least one")),
                  teams.length > 0 && h("div", { className: "wtp-ho-teams", role: "group", "aria-label": "Agent teams" },
                    teams.map((t) => {
                      const allOn = t.activeMembers.every((pk) => selectedPubkeys.includes(pk));
                      return h("button", {
                        key: t.id,
                        type: "button",
                        "aria-pressed": allOn,
                        className: allOn ? "wtp-ho-team wtp-ho-on" : "wtp-ho-team",
                        onClick: () => toggleTeam(t),
                      }, h("span", null, t.name), h("span", { className: "wtp-meta" }, `${t.activeMembers.length}`));
                    })),
                  h("div", { className: "wtp-ho-agents", role: "listbox", "aria-label": "Agents", "aria-multiselectable": true },
                    sortedAgents.map((a) => {
                      const on = selectedPubkeys.includes(a.pubkey);
                      const inCh = isInChannel(a.pubkey);
                      return h("button", {
                        key: a.pubkey,
                        type: "button",
                        role: "option",
                        "aria-selected": on,
                        className: on ? "wtp-ho-agent wtp-ho-on" : "wtp-ho-agent",
                        onClick: () => toggleAgent(a),
                      },
                        h("span", { className: "wtp-av", style: { width: 22, height: 22 } },
                          a.picture ? h("img", { src: a.picture, alt: "" }) : (a.name || "?").slice(0, 1).toUpperCase()),
                        h("span", { className: "wtp-ho-name" }, a.name),
                        h("span", { className: "wtp-meta" }, inCh ? "In channel" : selectedChannel?.channelType === "dm" ? "Not in DM" : "Will join"),
                        on && h(Icon, { name: "tabler-check", size: 13 }));
                    }))),
                h("div", { className: "wtp-ho-step" },
                  h("h3", null, "3. Handoff prompt"),
                  h("textarea", {
                    className: "wtp-textarea",
                    rows: 5,
                    value: prompt,
                    "aria-label": "Handoff prompt",
                    onChange: (e) => setPrompt(e.target.value),
                  }))),
        error && h("p", { className: "wtp-note", role: "alert" }, error)));
  }

  function NewWorktree({ repos, preferred, onClose, onCreated }) {
    const sortedRepos = useMemo(() => [...repos].sort((a, b) => (b.wts.length > 0) - (a.wts.length > 0) || a.name.localeCompare(b.name)), [repos]);
    const [repo, setRepo] = useState(preferred || sortedRepos[0]);
    const [branch, setBranch] = useState("");
    const [folder, setFolder] = useState(null); // null: follow the branch name
    const [openAfter, setOpenAfter] = useState(settings().openNew);
    const [working, setWorking] = useState(false);
    const [pickingDir, setPickingDir] = useState(false);
    const [error, setError] = useState("");
    const parent = useMemo(() => {
      if (!repo) return "";
      const counts = {};
      for (const wt of repo.wts) {
        if (wt.missing || toolOf(wt, [])) continue;
        const dir = wt.path.slice(0, wt.path.lastIndexOf("/"));
        counts[dir] = (counts[dir] || 0) + 1;
      }
      const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      return tilde(best || `${repo.main.slice(0, repo.main.lastIndexOf("/"))}/${repo.name}-worktrees`);
    }, [repo]);
    const name = branch.trim().split("/").pop().replace(/[^A-Za-z0-9._-]+/g, "-");
    const [destination, setDestination] = useState("");
    const path = folder ?? (name ? `${destination || parent}/${name}` : "");
    const app = repo && defaultApp(repo);
    const branchError = /\s|^-/.test(branch.trim()) ? "Remove spaces and any leading dash." :
      repo?.wts.some(w => w.branch && w.branch === branch.trim()) ? "This branch already has a worktree in this repository." : "";
    const folderError = path && !/^(\/|~\/)/.test(path) ? "Start the path with / or ~/." : "";
    const valid = repo && branch.trim() && path && !branchError && !folderError;
    const browseDest = async () => {
      setPickingDir(true);
      try {
        const picked = await pickFolders("single", "Choose parent folder for new worktree");
        if (picked[0]) { setDestination(picked[0]); setFolder(null); }
      } finally { setPickingDir(false); }
    };
    const pickRepoRoot = async () => {
      setPickingDir(true);
      try {
        const picked = await pickFolders("single", "Choose a folder containing a git repository");
        if (picked[0]) {
          addRoots([picked[0]]);
          onClose();
        }
      } finally { setPickingDir(false); }
    };
    const go = async () => {
      if (!valid || working || pickingDir) return;
      setWorking(true); setError("");
      const res = await run(["add", repo.main, path, branch.trim()], { timeout: 180000 }).catch(() => ({ code: 1, out: "Couldn’t start Git. Try again." }));
      if (res.code !== 0) { setWorking(false); setError(res.out.trim().split("\n").pop() || "Couldn’t create the worktree"); return; }
      setSetting({ openNew: openAfter });
      await rescan();
      const made = allWts().find((w) => w.branch === branch.trim() && w.common === repo.common);
      if (!made) { setWorking(false); setError("Created. Refresh Worktrees to locate it."); return; }
      onCreated(made);
      if (openAfter && app) void openIn(app, made, repo);
      onClose();
    };
    return h(Dialog, {
      open: true, preventClose: working, dismissOnOutsideClick: false, onOpenChange: (open) => { if (!open && !working) onClose(); },
      title: "New worktree",
      description: repo ? `New branches start from ${repo.def || "the current commit"}. Existing branches keep their commits.` : "Choose a folder containing a git repository first.",
      actions: [h(Button, { key: "c", variant: "subtle", disabled: working, onClick: onClose }, "Cancel"),
        repo
          ? h(Button, { key: "n", variant: "prominent", loading: working, disabled: !valid || pickingDir, onClick: go }, "Create")
          : h(Button, { key: "p", variant: "prominent", loading: pickingDir, onClick: pickRepoRoot }, "Choose folder…")],
    },
      repo && h("div", { className: "wtp-form", onKeyDown: (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT" && !e.nativeEvent.isComposing) { e.preventDefault(); void go(); } } },
        h("div", null, h("div", { className: "wtp-line" },
          h(Choice, { name: "Repository", value: repo.common, options: sortedRepos.map(item => [item.common, repoLabel(item, sortedRepos)]),
            change: key => { setRepo(sortedRepos.find(item => item.common === key)); setDestination(""); setFolder(null); setError(""); } }),
          h("span", { className: "wtp-grow" }),
          h(Button, { size: "sm", variant: "ghost", loading: pickingDir, onClick: pickRepoRoot }, "Add folder…")),
          h("div", { className: "wtp-branch", title: repo.main }, tilde(repo.main))),
        h(Field, { label: "Branch", error: branchError || error || undefined }, h(Input, { value: branch, onValueChange: (v) => { setBranch(v); setError(""); }, placeholder: "name/short-description" })),
        h(Field, { label: "Folder", error: folderError || undefined },
          h("div", { className: "wtp-input-row" },
            h("div", { className: "wtp-grow" }, h(Input, { value: path, onValueChange: value => { setFolder(value); setError(""); }, placeholder: `${destination || parent}/…` })),
            h(Button, { size: "sm", variant: "subtle", loading: pickingDir, onClick: browseDest }, "Browse…"))),
        app && h(Switch, { checked: openAfter, onCheckedChange: setOpenAfter, label: `Open in ${app.name} when ready` })));
  }

  function Cleanup({ rows, targets, direct, scoped, onClose }) {
    // Freeze the scope, never the safety facts. A refresh can revoke a choice but cannot add one.
    const identity = r => JSON.stringify([...reviewArgs(r), r.ready]);
    const [scope] = useState(() => new Map(targets.map(r => [r.wt.path, identity(r)])));
    const [picked, setPicked] = useState(new Set());
    const [checks, setChecks] = useState(null);
    const [outcomes, setOutcomes] = useState(null);
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState("");
    const [history, setHistory] = useState(false);
    const available = rows.filter(r => scope.has(r.wt.path));
    const eligible = r => (r.ready || direct && r.canReview) && scope.get(r.wt.path) === identity(r) && state.phase === "ready";
    const candidates = available.filter(eligible);
    const kept = available.filter(r => !eligible(r) && (r.quiet || direct || scoped));
    const [more, setMore] = useState(false);
    const [moreKept, setMoreKept] = useState(false);
    const chosen = candidates.filter(r => picked.has(r.wt.path));
    const checked = chosen.filter(r => checks?.get(r.wt.path)?.copy);
    const total = checked.reduce((sum, r) => sum + (r.kb || 0), 0);
    const valid = checked.length > 0 && checked.length === picked.size && !busy;
    const [keep, setKeep] = useState(true);
    const deletable = checked.length > 0 && checked.every(r => r.ready && r.wt.ahead === 0 &&
      r.repo.def?.startsWith("origin/") && r.repo.def !== "origin/" + r.wt.branch);
    const recordsOnly = checked.length > 0 && checked.every(r => r.wt.missing);
    const titleRef = useRef(null);
    useEffect(() => { titleRef.current?.focus(); }, [history, outcomes]);
    const toggle = path => setPicked(old => {
      const next = new Set(old);
      if (next.has(path)) next.delete(path); else next.add(path);
      return next;
    });
    const verify = async (r, action) => {
      if (state.phase !== "ready" || !allWts().some(w => w.path === r.wt.path && w.branch === r.wt.branch &&
          (w.oid || w.sha) === (r.wt.oid || r.wt.sha) && !w.locked && w.missing === r.wt.missing))
        return { error: "The worktree changed. Refresh and review it again." };
      if ((saved.links[r.wt.path] || []).some(chat => ["working", "waiting", "error"].includes(workOf(chat)?.state)))
        return { error: "A linked agent needs attention." };
      try {
        const args = [action, ...reviewArgs(r)];
        if (action === "remove") args.push(checks.get(r.wt.path).copy, deletable && !keep ? "delete" : "keep");
        const res = await run(args, { timeout: 120000 });
        if (res.code !== 0) return { error: errorLine(res.out) };
        if (action === "remove") return { removed: true, deleted: res.out.trim() === "branch-deleted" };
        const [ok, oid, flag] = res.out.trim().split(" ");
        return ok === "OK" && oid === (r.wt.oid || r.wt.sha) && (r.wt.missing ? flag === "missing" : ["yes", "no"].includes(flag))
          ? { copy: flag } : { error: "Could not verify this worktree." };
      } catch { return { error: "Couldn’t finish the check. Refresh before trying again." }; }
    };
    const review = async () => {
      if (!chosen.length || busy) return;
      const results = new Map();
      for (const r of chosen) {
        setBusy(`Checking ${results.size + 1} of ${chosen.length}…`);
        results.set(r.wt.path, await verify(r, "check"));
      }
      setKeep(true); setChecks(results); setBusy("");
    };
    const restoreArgs = entry => [entry.repo, entry.path, entry.branch, entry.oid, entry.deleted ? "recreate" : "keep"];
    const remove = async () => {
      if (!valid) return;
      const results = [];
      for (const r of checked) {
        setBusy(`Removing ${results.length + 1} of ${checked.length}…`);
        const result = await verify(r, "remove");
        const entry = { title: r.title, path: r.wt.path, repo: r.repo.main, branch: r.wt.branch, oid: r.wt.oid || r.wt.sha, ...result };
        if (entry.removed) {
          entry.nickname = saved.names[entry.path];
          entry.links = saved.links[entry.path];
          // Keep the existing on-disk format. The open results include the entire batch.
          const record = { title: entry.title, path: entry.path, nickname: entry.nickname, links: entry.links, args: restoreArgs(entry) };
          saved.removed = [record, ...saved.removed.filter(x => x.path !== entry.path)].slice(0, 30);
          delete saved.names[entry.path];
          save();
        }
        results.push(entry);
      }
      setOutcomes(results); setChecks(null); setPicked(new Set());
      await rescan(); setBusy("");
    };
    const restore = async entry => {
      setBusy("Restoring…"); setNotice("");
      try {
        const res = await run(["restore", ...restoreArgs(entry)], { timeout: 120000 });
        if (res.code !== 0) { setNotice(errorLine(res.out)); return; }
        saved.removed = saved.removed.filter(x => x.path !== entry.path);
        setOutcomes(items => items?.map(x => x === entry ? { ...x, restored: true } : x) || null);
        if (entry.nickname) saved.names[entry.path] = entry.nickname;
        if (entry.links) saved.links[entry.path] = entry.links;
        save(); setNotice(`Restored ${entry.path}`);
        await rescan();
      } catch { setNotice("Couldn’t verify the restore. Refresh Worktrees before retrying."); }
      finally { setBusy(""); }
    };
    const item = (r, enabled) => h(enabled ? "label" : "div", { key: r.wt.path, className: "wtp-review-row" },
      enabled ? h("input", { type: "checkbox", disabled: !!busy, checked: picked.has(r.wt.path), onChange: () => toggle(r.wt.path) })
        : h(Icon, { name: "tabler-git-branch" }),
      h("span", { className: "wtp-review-copy", title: r.wt.path },
        h("b", null, r.title),
        h("span", { className: "wtp-meta" }, r.repo.name + " · ",
          r.checking && state.busy ? "Still checking…" : enabled ? (r.ready ? (r.merged ? "Merged in #" + r.pr.number : "In default branch") : reviewReason(r)) : r.ready ? "Refresh and review again." : r.reason)),
      h("span", { className: "wtp-c-size" }, size(r.kb)),
      !enabled && h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => onClose(r) }, "Review"));
    const entries = outcomes || saved.removed.map(({ args: [repo, path, branch, oid, mode], ...entry }) =>
      ({ ...entry, repo, path, branch, oid, deleted: mode === "recreate" }));
    const back = () => { if (!busy && !checks) onClose(); };
    return h("div", { className: "wtp-review", onKeyDown: e => { if (e.key === "Escape" && !checks) back(); } },
      h("div", { className: "wtp-review-head" },
        h(Button, { variant: "ghost", size: "sm", onClick: back, disabled: !!busy }, "← Worktrees"),
        h("span", { className: "wtp-grow" }),
        !outcomes && (history || saved.removed.length > 0) && h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => { setHistory(!history); setNotice(""); } }, history ? "Back to review" : "Recently removed")),
      h("div", { className: "wtp-review-body" },
        h("h2", { tabIndex: -1, ref: titleRef }, outcomes ? "Cleanup results" : history ? "Recently removed" : "Clean up"),
        h("p", { className: "wtp-meta" }, outcomes || history
          ? "Restore needs the original commit and a free path. Ignored files won’t come back."
          : (scoped ? "Showing filtered worktrees. " : "") + "Choose worktrees to check. You’ll review the results before removal."),
        notice && h("p", { role: "status" }, notice),
        outcomes || history ? entries.map(entry => h("div", { className: "wtp-review-row", key: entry.path },
          h("span", { className: "wtp-review-copy" }, h("b", null, entry.title), h("span", { className: "wtp-branch" }, entry.path),
            h("span", { className: "wtp-meta" }, entry.error || (entry.restored ? "Restored"
              : entry.deleted ? "Removed · restore will recreate the local branch" : entry.branch ? "Removed · branch kept" : "Removed · commit kept"))),
          !entry.error && !entry.restored && h(Button, { variant: "subtle", size: "sm", disabled: !!busy, onClick: () => restore(entry) }, "Restore worktree")))
          : h(React.Fragment, null,
            h("div", { className: "wtp-line" }, h("h3", null, direct ? "Selected for review" : "Finished"),
              candidates.length > 1 && h(Button, { size: "sm", variant: "ghost", disabled: !!busy,
                onClick: () => setPicked(new Set(chosen.length === candidates.length ? [] : candidates.map(r => r.wt.path))) },
                chosen.length === candidates.length ? "Deselect all" : `Select all ${candidates.length}`)),
            candidates.length ? candidates.slice(0, more ? candidates.length : 8).map(r => item(r, true))
              : h("p", { className: "wtp-meta" }, "No worktrees qualify for removal in this view."),
            candidates.length > 8 && h(Button, { size: "sm", variant: "ghost", onClick: () => setMore(!more) }, more ? "Show fewer" : `Show ${candidates.length - 8} more`),
            h("div", { className: "wtp-review-foot" },
              candidates.length > 0 && h(Button, { variant: "prominent", disabled: !chosen.length || !!busy, onClick: review }, chosen.length ? `Review ${chosen.length}` : "Review selection"),
              h(Button, { variant: "subtle", disabled: !!busy, onClick: back }, "Cancel"),
              h("span", { role: "status", className: "wtp-meta" }, busy || (chosen.length ? `${chosen.length} selected` : "Nothing selected"))),
            kept.length > 0 && h(React.Fragment, null,
              h("h3", null, "Look at these first"),
              kept.slice(0, moreKept ? kept.length : 4).map(r => item(r, false)),
              kept.length > 4 && h(Button, { size: "sm", variant: "ghost", onClick: () => setMoreKept(!moreKept) }, moreKept ? "Show fewer" : `Show ${kept.length - 4} more`))),
      (history || outcomes) && h("div", { className: "wtp-review-foot" },
        h(Button, { variant: "subtle", disabled: !!busy, onClick: back }, "Done"), h("span", { role: "status" }, busy))),
      checks && h(Dialog, {
        open: true, preventClose: !!busy, onOpenChange: open => { if (!open && !busy) setChecks(null); },
        title: valid ? recordsOnly ? "Clear missing Git records?" : `Remove ${checked.length} worktree${checked.length === 1 ? "" : "s"}?` : busy || "Keep these worktrees",
        description: valid ? recordsOnly ? "The folders are missing. Git will forget only the listed paths. Branches stay."
          : `Deletes selected folders${total ? " (about " + size(total) + ")" : ""} after a final check. ${deletable && !keep ? "Git will also try to delete the merged local branches." : "Local branches stay."} Buzz chats stay.`
          : busy ? undefined : "One or more checks failed. No folders will be removed. Change the selection and try again.",
        actions: [h(Button, { key: "back", variant: "subtle", disabled: !!busy, onClick: () => setChecks(null) }, "Cancel"),
          !!valid && h(Button, { key: "remove", variant: "destructive", onClick: remove }, recordsOnly ? "Clear records" : `Remove ${checked.length}`)],
      }, h("div", { className: "wtp-cands" }, [...checks].map(([path, check]) => {
        const r = checked.find(x => x.wt.path === path);
        return h("div", { className: "wtp-review-copy", key: path },
          h("b", null, r?.title || "Kept"),
          r && h("span", { className: "wtp-meta" }, r.repo.name + " · " + r.ref),
          h("span", { className: "wtp-branch" }, path),
          h("span", { className: check.error || !r ? "wtp-note" : "wtp-meta" },
            check.error || (!r ? "The worktree changed." : r.wt.missing ? reviewReason(r) : `${reviewReason(r)} No local edits or nested worktrees found.`)),
          check.copy === "yes" && h("span", { className: "wtp-meta" }, "Deletes local.properties. The main folder has an identical copy."));
      }), valid && deletable && h(Switch, { label: "Keep branches", checked: keep, onCheckedChange: setKeep }))));
  }

  function Settings({ onClose }) {
    const s = settings();
    const initialRoots = useMemo(() => effectiveRoots(), []);
    const [roots, setRoots] = useState(initialRoots);
    const [manualPath, setManualPath] = useState("");
    const [picking, setPicking] = useState(false);
    const [discovering, setDiscovering] = useState(false);
    const [suggestions, setSuggestions] = useState(null);
    const [days, setDays] = useState(String(s.staleDays));
    const [prefEditor, setPrefEditor] = useState(s.preferredEditor || "auto");
    const [prefTerminal, setPrefTerminal] = useState(s.preferredTerminal || "auto");
    const apps = state.apps || [];
    const terms = state.terminals || [];

    const statsFor = (rootPath) => {
      const normalized = cleanRoot(rootPath);
      const exists = state.rootsStatus[rootPath] ?? state.rootsStatus[normalized];
      const matchingRepos = (state.allRepos || []).filter((repo) => {
        const m = tilde(repo.main);
        return m === normalized || m.startsWith(`${normalized}/`);
      });
      const wtCount = matchingRepos.reduce((sum, repo) => sum + repo.wts.length, 0);
      return { exists, repoCount: matchingRepos.length, wtCount };
    };

    const appendRoots = (incoming) => {
      const cleaned = incoming.map(cleanRoot).filter(Boolean);
      if (!cleaned.length) return;
      setRoots((old) => {
        const next = [...old];
        for (const p of cleaned) if (!next.includes(p)) next.push(p);
        return next;
      });
    };

    const removeRoot = (target) => setRoots((old) => old.filter((r) => r !== target));

    const browse = async () => {
      setPicking(true);
      try {
        const picked = await pickFolders("multi", "Choose folder(s) with git repositories");
        appendRoots(picked);
      } finally { setPicking(false); }
    };

    const runDiscover = async () => {
      setDiscovering(true);
      try {
        const found = await discoverFolders();
        setSuggestions(found);
      } finally { setDiscovering(false); }
    };

    const addManual = () => {
      const p = cleanRoot(manualPath);
      if (!p) return;
      appendRoots([p]);
      setManualPath("");
    };

    const visibleSuggestions = suggestions ? suggestions.filter((d) => !roots.includes(d.path)).slice(0, 8) : null;

    const done = () => {
      const list = [...new Set(roots.map(cleanRoot).filter(Boolean))];
      const n = Math.min(365, Math.max(1, parseInt(days, 10) || 14));
      const changed = JSON.stringify(list) !== JSON.stringify(initialRoots);
      saved.settings = {
        ...saved.settings,
        roots: list.length ? list : DEFAULT_ROOTS,
        staleDays: n,
        preferredEditor: prefEditor,
        preferredTerminal: prefTerminal,
      };
      save();
      emit();
      if (changed) void scan({ force: true });
      showToast("Settings saved");
      onClose();
    };

    const editorLabel = prefEditor === "auto" ? "Remember per repo" : (apps.find((a) => a.id === prefEditor)?.name || "Remember per repo");
    const terminalLabel = prefTerminal === "auto" ? `Auto (${preferredTerminal().name})` : (terms.find((t) => t.id === prefTerminal)?.name || "Terminal");

    return h(Dialog, {
      open: true, onOpenChange: (open) => { if (!open) onClose(); }, title: "Worktrees settings",
      actions: [h(Button, { key: "c", variant: "subtle", onClick: onClose }, "Cancel"), h(Button, { key: "s", variant: "prominent", onClick: done }, "Save")],
    },
      h("div", { className: "wtp-settings" },
        h("div", { className: "wtp-set-head" },
          h("h3", null, "Watched folders"),
          h("span", { className: "wtp-grow" }),
          h("button", { type: "button", className: "wtp-link", onClick: () => setRoots(DEFAULT_ROOTS.filter((r) => state.rootsStatus[r] === true)) }, "Reset defaults")),
        h("p", { className: "wtp-meta", style: { marginBottom: 8 } }, "Each folder and the repositories directly inside it are scanned."),
        h("div", { className: "wtp-folder-list" },
          roots.length === 0
            ? h("p", { className: "wtp-meta", style: { padding: "8px 4px" } }, "No folders selected yet. Choose a folder or click Auto-detect below.")
            : roots.map((r) => {
              const st = statsFor(r);
              const detailText = st.exists === false ? "Folder not found"
                : st.wtCount > 0 ? `${st.repoCount} ${st.repoCount === 1 ? "repo" : "repos"} · ${st.wtCount} ${st.wtCount === 1 ? "worktree" : "worktrees"}`
                : st.repoCount > 0 ? `${st.repoCount} ${st.repoCount === 1 ? "repo" : "repos"} · no worktrees yet`
                : "Watched";
              return h("div", { key: r, className: "wtp-folder-row" },
                h(Icon, { name: "tabler-folder", size: 15 }),
                h("span", { className: "wtp-folder-info" },
                  h("span", { className: "wtp-folder-path", title: r }, r),
                  h("span", { className: st.exists === false ? "wtp-meta wtp-danger" : "wtp-meta" }, detailText)),
                h(IconButton, { icon: "tabler-x", label: `Remove ${r}`, onClick: () => removeRoot(r) }));
            })),
        h("div", { className: "wtp-inline", style: { marginTop: 10, flexWrap: "wrap" } },
          h(Button, { size: "sm", variant: "prominent", loading: picking, onClick: browse }, "Choose folder…"),
          h(Button, { size: "sm", variant: "subtle", loading: discovering, onClick: runDiscover }, discovering ? "Scanning…" : "Auto-detect")),
        visibleSuggestions && h("div", { className: "wtp-discover" },
          visibleSuggestions.length === 0
            ? h("p", { className: "wtp-meta" }, "All detected git folders are already in your list.")
            : [
                h("div", { key: "h", className: "wtp-cand-head", style: { marginTop: 0, marginBottom: 4 } },
                  h("h3", null, `Found on your computer · ${visibleSuggestions.length}`),
                  h("span", { className: "wtp-grow" }),
                  visibleSuggestions.length > 1 && h("button", { type: "button", className: "wtp-link", onClick: () => appendRoots(visibleSuggestions.map((d) => d.path)) }, "Add all")),
                ...visibleSuggestions.map((d) => h("div", { key: d.path, className: "wtp-folder-row" },
                  h(Icon, { name: "tabler-folder", size: 15 }),
                  h("span", { className: "wtp-folder-info" },
                    h("span", { className: "wtp-folder-path" }, d.path),
                    h("span", { className: "wtp-meta" }, [d.repos ? `${d.repos} ${d.repos === 1 ? "repo" : "repos"}` : "", d.worktrees ? `${d.worktrees} ${d.worktrees === 1 ? "worktree" : "worktrees"}` : ""].filter(Boolean).join(" · "))),
                  h(Button, { size: "sm", variant: "subtle", onClick: () => appendRoots([d.path]) }, "Add"))),
              ]),
        h("div", { className: "wtp-input-row", style: { marginTop: 10 } },
          h("input", {
            type: "text",
            className: "wtp-input wtp-grow",
            value: manualPath,
            placeholder: "Or type a path (e.g. ~/work/repos)…",
            "aria-label": "Add folder path",
            autoComplete: "off",
            autoCorrect: "off",
            autoCapitalize: "off",
            spellCheck: false,
            onChange: (e) => setManualPath(e.target.value),
            onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); addManual(); } },
          }),
          h(Button, { size: "sm", variant: "subtle", disabled: !manualPath.trim(), onClick: addManual }, "Add")),
        h("div", { className: "wtp-set-divider" }),
        apps.length > 0 && h("div", { className: "wtp-line" },
          h("span", null, "Default editor"),
          h("span", { className: "wtp-grow" }),
          Menu
            ? h(Menu, { label: editorLabel, align: "end", items: [
                { label: "Remember per repo", onSelect: () => setPrefEditor("auto") },
                ...apps.map((a) => ({ label: a.name, onSelect: () => setPrefEditor(a.id) })),
              ] })
            : h("span", { className: "wtp-meta" }, editorLabel)),
        terms.length > 1 && h("div", { className: "wtp-line" },
          h("span", null, "Terminal app"),
          h("span", { className: "wtp-grow" }),
          Menu
            ? h(Menu, { label: terminalLabel, align: "end", items: [
                { label: "Auto", onSelect: () => setPrefTerminal("auto") },
                ...terms.map((t) => ({ label: t.name, onSelect: () => setPrefTerminal(t.id) })),
              ] })
            : h("span", { className: "wtp-meta" }, terminalLabel)),
        h("div", { className: "wtp-line", style: { marginTop: 4 } },
          h("span", null, "Keep in Recent for"),
          h("span", { className: "wtp-grow" }),
          h("div", { className: "wtp-seg", role: "group", "aria-label": "Inactivity threshold" },
            [3, 7, 10, 14, 30].map((d) => h("button", { key: d, type: "button", "aria-pressed": Number(days) === d, onClick: () => setDays(String(d)) }, `${d}d`))),
          h("input", {
            type: "number",
            min: 1,
            max: 365,
            className: "wtp-input wtp-days",
            value: days,
            "aria-label": "Custom inactivity days",
            onChange: (e) => setDays(e.target.value),
          })),
        pluginUpdates && (() => {
          const u = state.update;
          const src = installSource();
          const folderOnly = src === "folder";
          const canCheck = !folderOnly && u.status !== "disabled" && u.status !== "unavailable" && typeof pluginUpdates.refresh === "function";
          const statusLine = u.available ? "Update available on GitHub"
            : state.checkingUpdate || u.status === "checking" ? "Checking GitHub for updates…"
            : u.error ? u.error
            : folderOnly ? "Installed from a local folder (GitHub installs check automatically)"
            : u.status === "disabled" ? "Update checks are off in Buzz Settings → Plugins"
            : u.checkedAt ? `Up to date · checked ${ago(nowSec() - u.checkedAt)} ago`
            : "Checks GitHub automatically";
          const checkNow = async () => {
            const next = await refreshPluginUpdates(true);
            if (next.available) showToast("Update available for Worktrees");
            else if (!next.error) showToast("Worktrees is up to date");
          };
          return [
            h("div", { key: "ud", className: "wtp-set-divider" }),
            h("div", { key: "ur", className: "wtp-line" },
              h("div", { className: "wtp-folder-info" },
                h("span", null, "Plugin updates"),
                h("span", { className: u.error ? "wtp-meta wtp-danger" : "wtp-meta" }, statusLine)),
              u.available
                ? h(Button, { size: "sm", variant: "prominent", loading: state.updating, onClick: () => { onClose(); void applyPluginUpdate(); } }, "Update now")
                : canCheck && h(Button, { size: "sm", variant: "subtle", loading: state.checkingUpdate || u.status === "checking", onClick: () => void checkNow() }, "Check now")),
          ];
        })(),
        h("p", { className: "wtp-meta", style: { marginTop: 14 } },
          "Repository scanning and agent chat matching run locally on this device. PR status uses gh, pushes/fetches contact git remotes, and Hand off posts your prompt to the channel you pick.")));
  }

  // ----- sidebar: recent worktrees with chats, from what was already learned (no work) -----
  const sections = ctx.reflect?.get?.("sidebarSections");
  const small = (name) => h("span", { style: { display: "inline-flex", width: 16, height: 16 }, "aria-hidden": true, dangerouslySetInnerHTML: { __html: (ICONS[name] || "").replace("<svg", '<svg width="16" height="16"') } });
  const sidebarLabel = (path, fallback) => {
    for (const repo of state.repos) {
      const wt = repo.wts.find(w => w.path === path);
      if (wt) {
        return workTitle(wt, saved.prs[repo.common]?.byBranch?.[wt.branch], saved.names[path]);
      }
    }
    return saved.names[path] || fallback;
  };
  const recentLinks = () => Object.entries(saved.links)
    .map(([path, chats]) => ({ path, chat: primaryChat(chats) }))
    .filter((r) => r.chat)
    .sort((a, b) => b.chat.at - a.chat.at)
    .slice(0, 4);
  const NavItem = hostUi?.NavigationItem;
  if (typeof sections?.registerCard === "function") {
    function SidebarCard({ target, open }) {
      useSyncExternalStore(subscribe, () => state.version);
      const [preferredPath, setPreferredPath] = useState("");
      const recent = recentLinks();
      const channelKey = recent.map((r) => r.chat.channel).join(",");
      useEffect(() => watchActivity(recent.map((r) => r.chat.channel)), [channelKey]);
      if (!recent.length) return null;
      const now = nowSec();
      const selectedPath = selectSidebarPath(recent, target, preferredPath);
      const nameCounts = {};
      for (const r of recent) {
        const n = r.path.split("/").pop();
        nameCounts[n] = (nameCounts[n] || 0) + 1;
      }
      return h("div", { style: { display: "flex", flexDirection: "column", gap: 2 } },
        recent.map(({ path, chat }) => {
          const parts = path.split("/");
          const base = parts.pop() || path;
          const label = sidebarLabel(path, nameCounts[base] > 1 && parts.length ? `${parts[parts.length - 1]}/${base}` : base);
          const agent = agentOf(chat.agent);
          const status = workOf(chat)?.state === "working" ? "Active" : ago(now - chat.at);
          const dest = chatTarget(chat) || { version: 1, kind: "plugin", pluginId: PLUGIN_ID };
          const selected = path === selectedPath;
          const icon = agent?.picture
            ? h("img", { src: agent.picture, alt: "", style: { width: 18, height: 18, borderRadius: "32%", objectFit: "cover", flex: "none" } })
            : small("tabler-git-branch");
          const onSelect = () => { setPreferredPath(path); open(dest); };
          if (typeof NavItem === "function") {
            return h(NavItem, {
              key: path,
              label,
              icon,
              trailing: h("span", { style: { fontSize: "0.75rem", color: selected ? "inherit" : "var(--text-metadata)" } }, status),
              selected,
              onClick: onSelect,
            });
          }
          return h("button", {
            key: path,
            type: "button",
            onClick: onSelect,
            "aria-current": selected ? "page" : undefined,
            style: {
              display: "flex", alignItems: "center", gap: 8, width: "100%", height: 32, padding: "0 10px",
              border: 0, borderRadius: 999, font: "inherit", fontSize: "0.875rem", cursor: "pointer", textAlign: "left",
              background: selected ? "var(--affordance-selected)" : "transparent",
              color: selected ? "var(--text-standard)" : "var(--text-subtle)",
            },
          },
            icon,
            h("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, label),
            h("span", { style: { fontSize: "0.75rem", color: selected ? "inherit" : "var(--text-metadata)", flex: "none" } }, status));
        }));
    }
    sections.registerCard({
      id: "recent",
      title: "Worktrees",
      icon: small("tabler-git-branch"),
      component: SidebarCard,
    });
  } else if (typeof sections?.register === "function") {
    let rowsKey = "";
    let rowsCache = [];
    const snapshot = () => {
      const recent = recentLinks();
      const now = nowSec();
      const key = JSON.stringify(recent.map((r) => [r.path, sidebarLabel(r.path, ""), r.chat.thread || "", ago(now - r.chat.at), workOf(r.chat)?.state, agentOf(r.chat.agent)?.picture]));
      if (key === rowsKey) return rowsCache;
      rowsKey = key;
      rowsCache = recent.map(({ path, chat }) => {
        const agent = agentOf(chat.agent);
        return {
          id: path,
          label: sidebarLabel(path, path.split("/").pop()),
          icon: agent?.picture ? h("img", { src: agent.picture, alt: "", style: { width: 18, height: 18, borderRadius: "32%", objectFit: "cover" } }) : small("tabler-git-branch"),
          status: workOf(chat)?.state === "working" ? "Working" : ago(now - chat.at),
        };
      });
      return rowsCache;
    };
    sections.register({
      version: 1, id: "recent", title: "Worktrees", icon: small("tabler-git-branch"),
      rows: { snapshot, subscribe: (l) => {
        const off = subscribe(l);
        const stop = watchActivity(recentLinks().map((r) => r.chat.channel));
        return () => { off(); stop(); };
      } },
      select: (row) => chatTarget(primaryChat(saved.links[row.id]) || {}) || { version: 1, kind: "plugin", pluginId: PLUGIN_ID },
    });
  }

  ctx.pages.register({
    id: "main",
    title: "Worktrees",
    primary: true,
    layout: "workspace",
    icon: `data:image/svg+xml,${encodeURIComponent(ICONS["tabler-git-branch"])}`,
    component: Page,
  });
}

const STYLE = `
.wtp{height:100%;display:flex;flex-direction:column;min-height:0;container-type:inline-size;color:var(--text-standard);font-size:.875rem;line-height:1.43;letter-spacing:-.005em;outline:none}
.wtp *{box-sizing:border-box}
.wtp h1{margin:0;font-size:1.5rem;font-weight:500;letter-spacing:-.01em}
.wtp .wtp-detail h2,.wtp-review h2,.wtp-onboard h2{margin:0;font-size:1.25rem;font-weight:500;letter-spacing:-.01em;min-width:0}
.wtp h3{margin:0 0 6px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp p{margin:0}
.wtp-meta{color:var(--text-metadata);font-size:.8125rem}
.wtp-grow{flex:1}
.wtp-i{display:inline-flex;width:1em;height:1em;flex:none}
.wtp-i svg{width:1em;height:1em;display:block}
.wtp-mono svg{fill:currentColor}
.wtp-inline{display:inline-flex;align-items:center;gap:8px}
.wtp-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:32px 36px 12px 40px}
.wtp-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:18px 12px;min-width:0}
.wtp-choice{display:grid;min-width:0;gap:4px}
.wtp-choice>*{min-width:0;width:100%}
.wtp-spin{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--text-metadata);border-right-color:transparent;animation:wtp-spin .9s linear infinite}
@keyframes wtp-spin{to{transform:rotate(360deg)}}
.wtp-ib{width:32px;height:32px;border-radius:999px;border:0;background:transparent;color:var(--text-subtle);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-ib:hover:not(:disabled){background:var(--affordance-selected);color:var(--text-standard)}
.wtp-ib-danger:hover:not(:disabled){color:var(--text-danger)}
.wtp-ib:disabled{color:var(--text-unavailable);cursor:default}
.wtp-seg{display:inline-flex;background:var(--surface-inset);border-radius:999px;padding:2px}
.wtp-seg button{border:0;background:none;height:26px;padding:0 10px;border-radius:999px;color:var(--text-subtle);cursor:pointer;font:inherit;font-size:.8125rem}
.wtp-seg button[aria-pressed=true]{background:var(--surface-panel);color:var(--text-standard);font-weight:500;box-shadow:0 0 0 1px var(--border-standard)}
.wtp-search{display:flex;align-items:center;gap:8px;flex:0 1 15rem;min-width:10rem;height:40px;padding:0 8px 0 12px;border-radius:999px;background:var(--surface-inset);border:1px solid var(--border-standard);color:var(--text-metadata);transition:border-color .12s,background .12s}
.wtp-search:focus-within{background:var(--surface-panel);border-color:var(--border-focus,var(--text-standard));color:var(--text-standard)}
.wtp-search-input{flex:1;min-width:0;border:0;background:transparent;color:var(--text-standard);font:inherit;font-size:.8125rem;outline:none;padding:0;height:100%}
.wtp-search-input::placeholder{color:var(--text-metadata)}
.wtp-search-clear{width:22px;height:22px;border-radius:999px;border:0;background:transparent;color:var(--text-metadata);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-search-clear:hover{background:var(--affordance-selected);color:var(--text-standard)}
.wtp-search-key{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;line-height:1;padding:3px 6px;border-radius:6px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-metadata);flex:none;pointer-events:none}
.wtp-search:focus-within .wtp-search-key{opacity:0}
.wtp-body{flex:1;min-height:0;display:flex}
.wtp-list{container:worklist / inline-size;flex:1;min-width:0;overflow:auto;padding:0 28px 48px 40px;outline:none;scrollbar-width:thin}
.wtp-empty{color:var(--text-subtle);padding:48px 16px;display:flex;flex-direction:column;gap:12px;align-items:center}
.wtp-group{display:flex;align-items:center;gap:10px;padding:26px 8px 4px 0;cursor:grab;user-select:none;touch-action:none}
.wtp-group-toggle{display:inline-flex;align-items:center;gap:14px;border:0;background:none;font:inherit;font-weight:500;cursor:pointer;padding:4px 8px 4px 0;border-radius:8px;min-width:0;overflow-wrap:anywhere}
.wtp-group-toggle:hover{background:var(--surface-inset)}
.wtp-root{width:9px;height:9px;border-radius:50%;margin-left:3px;flex:none;background:currentColor}
.wtp-group-toggle[aria-expanded=false] .wtp-root{background:none;border:1.5px solid}
.wtp-drop{box-shadow:inset 0 2px 0 var(--text-categorical-blue)}
.wtp-dragging{opacity:.45}
.wtp-dragging .wtp-group{cursor:grabbing}
.wtp-bucket{display:flex;gap:8px;padding:16px 12px 4px 40px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp-bucket span{font-weight:400}
.wtp-more{display:flex;align-items:center;gap:8px;margin-left:28px;border:0;background:none;font:inherit;font-size:.8125rem;color:var(--text-subtle);cursor:pointer;min-height:36px;padding:6px 12px;border-radius:999px}
.wtp-more:hover{background:var(--surface-inset);color:var(--text-standard)}
.wtp-row{display:grid;grid-template-columns:36px minmax(0,1fr) minmax(9rem,28%) 4rem max-content;align-items:center;gap:14px;min-height:4.25rem;padding:10px 4px 10px 8px;border-radius:var(--radius-row,16px);cursor:pointer}
[data-repo]{--twig:color-mix(in srgb,var(--border-prominent) 60%,var(--surface-panel))}
[data-repo] :is(.wtp-row,.wtp-more){position:relative;margin-left:28px}
[data-repo] :is(.wtp-row,.wtp-more)::before{content:"";position:absolute;left:-21px;top:-8px;height:calc(50% + 8px);width:18px;border:solid var(--twig);border-width:0 0 1.5px 1.5px;border-radius:0 0 0 14px;pointer-events:none}
[data-repo] :is(.wtp-row,.wtp-more):not(:last-child)::after{content:"";position:absolute;top:calc(50% - 14px);bottom:0;left:-21px;border-left:1.5px solid var(--twig);pointer-events:none}
.wtp-row:hover,.wtp-row[data-current=true]{background:var(--surface-inset)}
.wtp-name{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;min-width:0;text-align:left;border-radius:6px;display:flex;flex-direction:column;gap:3px}
.wtp-name b,.wtp-row-ref>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.wtp-name b{font-weight:500}
.wtp-row-ref,.wtp-c-time,.wtp-c-size{font-size:.8125rem;color:var(--text-metadata)}
.wtp-row-ref{display:flex;align-items:center;gap:16px;max-width:100%}
.wtp-row-ref .wtp-i{vertical-align:-2px}
.wtp-c-time,.wtp-c-size{text-align:right;font-variant-numeric:tabular-nums}
.wtp-c-status{font-size:.8125rem;color:var(--text-subtle)}
.wtp-row[data-state=attention] .wtp-c-status,.wtp-row[data-state=error] .wtp-c-status{color:var(--text-danger)}
.wtp-row[data-state=working] .wtp-c-status,.wtp-c-status[data-approved]{color:var(--text-success)}
.wtp-row-menu{opacity:0}
.wtp-row:hover .wtp-row-menu,.wtp-row:focus-within .wtp-row-menu{opacity:1}
.wtp-lead,.wtp-source{position:relative;display:grid;place-items:center;color:var(--text-subtle);cursor:pointer;width:36px;height:36px}
.wtp-source{background:var(--surface-inset);border-radius:32%}
.wtp-row:is(:hover,[data-current=true]) :is(.wtp-source,.wtp-av){background:var(--surface-panel)}
.wtp-lead input{position:absolute;opacity:0;cursor:pointer}
.wtp-lead input,.wtp-review-row input{width:17px;height:17px;accent-color:var(--text-standard);flex:none}
.wtp-lead:hover input,.wtp-lead:focus-within input,.wtp-picking input{opacity:1}
.wtp-lead:hover .wtp-source,.wtp-lead:focus-within .wtp-source,.wtp-picking .wtp-source{visibility:hidden}
.wtp-source .wtp-tool,.wtp-source .wtp-tool>*{width:19px;height:19px}
.wtp-tool{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none;color:var(--text-standard)}
.wtp-tool svg,.wtp-tool img{width:14px;height:14px;display:block}
.wtp-tool img{object-fit:cover}
.wtp-tool-ring{border-radius:3.5px;overflow:hidden;box-shadow:0 0 0 .5px rgba(255,255,255,.28)}
.wtp-branch{font-family:var(--font-mono,ui-monospace,monospace);font-size:.75rem;color:var(--text-subtle);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.wtp-pr{flex:0 0 18px;display:inline-grid;place-items:center}
.wtp-picked{background:color-mix(in srgb,var(--affordance-selected) 70%,transparent)}
.wtp-selbar{position:sticky;bottom:12px;margin:12px auto 0;width:fit-content;max-width:100%;flex-wrap:wrap;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 16px;border-radius:999px;background:var(--surface-inverse);color:var(--text-inverse);font-size:.8125rem;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:3}
.wtp-selbar .wtp-ib{color:inherit;width:28px;height:28px}
.wtp-selbar .wtp-ib:hover{background:color-mix(in srgb,currentColor 14%,transparent);color:inherit}
.wtp-selbar .wtp-selbtn{color:inherit}
.wtp-selbar .wtp-selbtn:hover{background:color-mix(in srgb,currentColor 14%,transparent)}
.wtp-selbtn{height:28px;border:0;background:none;border-radius:999px;padding:0 12px;font:inherit;font-size:.8125rem;font-weight:500;color:var(--text-standard);cursor:pointer}
.wtp-selbtn:hover:not(:disabled){background:var(--affordance-selected)}
.wtp-selbtn:disabled{opacity:.45;cursor:default}
.wtp-danger,.wtp-selbar .wtp-danger{color:var(--text-danger)}
.wtp-selbar .wtp-danger{color:color-mix(in srgb,var(--text-danger) 55%,var(--text-inverse))}
.wtp-tight{min-height:28px}
.wtp-av{border-radius:32%;flex:none;display:inline-grid;place-items:center;position:relative;background:var(--surface-inset);color:var(--text-subtle);font-size:.6875rem;font-weight:500}
.wtp-av img{width:100%;height:100%;border-radius:32%;object-fit:cover;display:block}
.wtp-av-live{position:absolute;right:-2px;bottom:-2px;width:8px;height:8px;border-radius:50%;background:var(--status-online,var(--text-success));box-shadow:0 0 0 2px var(--surface-panel)}
.wtp-av:hover::after{content:attr(data-name);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:var(--surface-inverse);color:var(--text-inverse);font-size:.75rem;line-height:1;padding:6px 9px;border-radius:10px;white-space:nowrap;z-index:5;font-weight:400;pointer-events:none}
.wtp-detail{width:clamp(24rem,38%,29rem);flex:none;margin:10px 12px 12px 0;padding:18px 26px 36px;background:var(--surface-inset);border-radius:var(--corner-panel,28px);overflow:auto;scrollbar-width:thin;outline:none;overflow-wrap:anywhere}
.wtp-detail section,.wtp-history{margin-top:22px}
.wtp-dh{display:flex;align-items:center;gap:6px;margin-bottom:8px;color:var(--text-subtle)}
.wtp-dh .wtp-inline{min-width:0}
.wtp .wtp-detail h2,.wtp-review h2,.wtp-onboard h2{white-space:normal;line-height:1.3}
.wtp-detail h3,.wtp-review h3,.wtp-history summary,.wtp-review summary{font-size:.875rem;font-weight:500;color:var(--text-standard)}
.wtp-history summary,.wtp-review summary{cursor:pointer;padding-block:6px}
.wtp-location{margin-top:20px}
.wtp-step{width:100%;position:relative;display:flex;align-items:flex-start;gap:14px;text-align:left;font:inherit;min-width:0;border:0;padding:10px 0;cursor:pointer;border-radius:8px;background:none;color:inherit}
.wtp-step:not(:last-child)::before{content:"";position:absolute;left:14px;top:42px;bottom:-6px;width:1px;background:var(--border-prominent);opacity:.5}
.wtp-step-icon{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--surface-panel);flex:none}
.wtp-step:hover .wtp-copy{text-decoration:underline;text-underline-offset:3px}
.wtp-step>.wtp-i{color:var(--text-subtle);margin:6px}
.wtp-source-note{margin-top:3px;display:flex;align-items:center;gap:6px;font-size:.8125rem;color:var(--text-subtle)}
.wtp-copy{flex:1;display:grid;min-width:0;padding-top:3px;text-align:left;overflow-wrap:anywhere}
.wtp-detail .wtp-branch,.wtp-review-copy .wtp-branch,.wtp-handoff-wt .wtp-branch{white-space:normal;overflow-wrap:anywhere}
.wtp-verdict{padding:16px 18px;background:var(--surface-panel);border-radius:16px}
.wtp-verdict p{font-size:.8125rem}
.wtp-verdict dl{margin:12px 0 0;color:var(--text-subtle);font-size:.8125rem}
.wtp-verdict dl>div{display:flex;gap:12px;justify-content:space-between;padding:3px 0}
.wtp-verdict dt{flex:none}
.wtp-verdict dd{margin:0;text-align:right}
.wtp-verdict .wtp-blocker{font-weight:500;color:var(--text-standard)}
.wtp-verdict .wtp-inline{font-weight:500;margin:2px 0 4px}
.wtp-history .wtp-commit{padding:6px 0}
.wtp-detail>.wtp-open .buzz-button[data-variant=subtle]:not(:hover){background:var(--surface-panel)}
.wtp-facts{display:flex;gap:14px;margin-top:10px;color:var(--text-subtle);font-size:.8125rem;flex-wrap:wrap}
.wtp-facts>span{display:inline-flex;gap:6px;align-items:center}
.wtp-open{display:flex;gap:6px;margin-top:16px;align-items:center;flex-wrap:wrap}
.wtp-chat-foot{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.wtp-detail .wtp-btn.wtp-subtle{background:var(--surface-panel);box-shadow:inset 0 0 0 1px var(--border-standard)}
.wtp-files{display:flex;flex-direction:column;gap:2px}
.wtp-file{display:flex;gap:8px;align-items:center;min-width:0}
.wtp-code{flex:0 0 18px;font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-categorical-purple)}
.wtp-code[data-code="?"],.wtp-code[data-code=A]{color:var(--text-success)}
.wtp-code[data-code=D]{color:var(--text-danger)}
.wtp-commit{display:flex;gap:10px;align-items:baseline;padding:3px 0}
.wtp-commit-subject{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-line{display:flex;align-items:center;gap:8px;min-height:36px}
.wtp-note{margin:10px 0 0;color:var(--text-danger);font-size:.8125rem}
.wtp-form{display:grid;gap:18px;margin-top:4px}
.wtp-form>*,.wtp-form .wtp-grow{min-width:0}
.wtp-cands{max-height:46vh;overflow:auto}
.wtp-cand-head{display:flex;align-items:center;margin-top:12px}
.wtp-link{border:0;background:none;font:inherit;font-size:.75rem;color:var(--text-subtle);cursor:pointer;padding:2px 6px;border-radius:6px}
.wtp-link:hover{color:var(--text-standard);background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-btn{height:32px;border-radius:999px;border:0;padding:0 14px;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;background:var(--surface-inset);color:var(--text-standard)}
.wtp-btn.wtp-prominent{background:var(--text-standard);color:var(--surface-panel)}
.wtp-btn.wtp-destructive{background:var(--text-danger);color:#fff}
.wtp-btn:disabled{opacity:.5;cursor:default}
.wtp-scrim{position:fixed;inset:0;background:var(--bg-scrim,#00000060);display:grid;place-items:center;z-index:50}
.wtp-dialog{width:520px;max-width:90vw;background:var(--surface-panel);border-radius:28px;padding:24px;color:var(--text-standard)}
.wtp-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.wtp-field{display:flex;flex-direction:column;gap:4px;margin-top:12px}
.wtp-input{height:32px;border-radius:999px;border:1px solid var(--border-standard);background:transparent;color:inherit;font:inherit;font-size:.8125rem;padding:0 12px;width:100%}
.wtp-search-count{font-size:.75rem;color:var(--text-metadata);font-variant-numeric:tabular-nums;flex:none}
.wtp-qmark{font:inherit;font-size:.8125rem;font-weight:500}
.wtp-input-row{display:flex;align-items:center;gap:8px}
.wtp-settings{max-height:68vh;overflow:auto;padding-right:2px}
.wtp-set-head{display:flex;align-items:center;margin-bottom:2px}
.wtp-set-head h3{margin:0}
.wtp-set-divider{height:1px;background:var(--border-standard);margin:14px 0 8px}
.wtp-folder-list{display:flex;flex-direction:column;gap:4px}
.wtp-folder-row{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 10px;border-radius:12px;background:var(--surface-inset);color:var(--text-subtle)}
.wtp-folder-info{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25}
.wtp-folder-path{font-family:var(--font-mono,ui-monospace,monospace);font-size:.75rem;color:var(--text-standard);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-discover{margin-top:12px;padding:10px;border-radius:14px;border:1px solid var(--border-standard);display:flex;flex-direction:column;gap:4px;text-align:left}
.wtp-days{width:64px;text-align:center;flex:none}
.wtp-onboard{max-width:480px;margin:48px auto;padding:28px 24px;border-radius:22px;background:var(--surface-inset);display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.wtp-onboard .wtp-folder-row{background:var(--surface-panel)}
.wtp-onboard .wtp-btn.wtp-subtle{background:var(--surface-panel);box-shadow:inset 0 0 0 1px var(--border-standard)}
.wtp-onboard-icon{width:44px;height:44px;border-radius:14px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-standard);display:grid;place-items:center;margin-bottom:4px}
.wtp-onboard h2{flex:none;font-size:1.0625rem}
.wtp-shortcuts{display:flex;flex-direction:column;gap:4px}
.wtp-shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:5px 2px;font-size:.8125rem}
.wtp-kbd{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;padding:3px 7px;border-radius:6px;background:var(--surface-inset);border:1px solid var(--border-standard);color:var(--text-subtle)}
.wtp-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:var(--surface-inverse);color:var(--text-inverse);font-size:.8125rem;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.2);z-index:60;pointer-events:none}
.wtp-sec-head{display:flex;align-items:center;margin-bottom:6px}
.wtp-sec-head h3{margin:0}
.buzz-dialog-body:has(.wtp-handoff)+.buzz-dialog-actions{background:var(--surface-popover)}
.wtp-handoff{display:flex;flex-direction:column;gap:12px;padding-right:2px}
.wtp-handoff-wt{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:14px;background:var(--surface-inset)}
.wtp-tag{font-size:.6875rem;font-weight:500;padding:1px 7px;border-radius:999px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-subtle)}
.wtp-ho-step{display:flex;flex-direction:column;gap:4px}
.wtp-ho-step h3{margin:0 0 2px}
.wtp-ho-list{display:flex;flex-direction:column;gap:2px;max-height:132px;overflow:auto;padding:4px;border-radius:14px;background:var(--surface-inset)}
.wtp-ho-item{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:var(--text-subtle);font:inherit;font-size:.8125rem;padding:6px 10px;border-radius:10px;cursor:pointer;text-align:left}
.wtp-ho-item:hover{background:var(--affordance-sidebar-hover,var(--surface-panel));color:var(--text-standard)}
.wtp-ho-pref{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-metadata);flex:none}
.wtp-ho-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-ho-teams{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
.wtp-ho-team{display:inline-flex;align-items:center;gap:6px;border:1px dashed var(--border-prominent,var(--border-standard));background:var(--surface-panel);color:var(--text-subtle);font:inherit;font-size:.75rem;padding:4px 10px;border-radius:999px;cursor:pointer}
.wtp-ho-team:hover{color:var(--text-standard);background:var(--surface-inset)}
.wtp-ho-agents{display:flex;flex-wrap:wrap;gap:6px;max-height:116px;overflow:auto}
.wtp-ho-agent{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--border-standard);background:var(--surface-inset);color:var(--text-subtle);font:inherit;font-size:.8125rem;padding:4px 10px 4px 5px;border-radius:999px;cursor:pointer;max-width:100%}
.wtp-ho-agent:hover{background:var(--surface-panel);color:var(--text-standard)}
.wtp-ho-on{background:var(--affordance-selected)!important;color:var(--text-standard)!important;font-weight:500;border-color:var(--border-prominent,var(--border-standard))}
.wtp-textarea{width:100%;border-radius:14px;border:1px solid var(--border-standard);background:var(--surface-inset);color:var(--text-standard);font:inherit;font-size:.8125rem;line-height:1.45;padding:10px 12px;resize:vertical;outline:none}
.wtp-textarea:focus{background:var(--surface-panel);border-color:var(--border-focus,var(--text-standard))}
.wtp-review{flex:1;min-height:0;display:flex;flex-direction:column}
.wtp-review-head,.wtp-review-foot{display:flex;align-items:center;gap:10px;padding:16px 24px;flex-wrap:wrap}
.wtp-review-body .wtp-review-foot{padding:18px 0 8px}
.wtp-review-body{flex:1;overflow:auto;width:100%;padding:16px 40px 48px}
.wtp-review-body h2{margin-bottom:8px;outline:none}
.wtp-review-body>h3,.wtp-review-body>.wtp-line,.wtp-review-body details{margin-top:28px}
.wtp-review-body>.wtp-line{justify-content:space-between}
.wtp-review-body>.wtp-line h3{margin:0}
.wtp-review-body>.wtp-line button{margin-right:-16px}
.wtp-review-row{display:flex;align-items:center;gap:16px;padding:6px 12px;margin:0 -12px;color:var(--text-subtle)}
label.wtp-review-row{cursor:pointer}
label.wtp-review-row:hover{background:var(--surface-inset);border-radius:12px}
.wtp-review-copy{display:flex;flex-direction:column;flex:1;min-width:0;gap:4px;overflow-wrap:anywhere;padding-block:8px}
.wtp-review-copy b{font-weight:500;color:var(--text-standard)}
.wtp-meta{color:var(--text-subtle)}
.wtp-row-menu button,.wtp-ib{min-width:28px}
.wtp-row,.wtp-detail,.wtp-review-row{transition:background-color .12s}
@container worklist (width < 44rem){
 .wtp-row{grid-template-columns:36px minmax(0,1fr) auto max-content;gap:3px 10px}
 .wtp-lead,.wtp-row-menu{grid-row:1/3}
 .wtp-row-menu{grid-column:4}
 .wtp-c-status,.wtp-c-time{grid-column:3;text-align:right}
 .wtp-c-status{align-self:end}.wtp-c-time{align-self:start}
}
@container worklist (width < 33rem){
 [data-repo] .wtp-row{margin-left:0}
 [data-repo] .wtp-row::before,[data-repo] .wtp-row::after{display:none}
 .wtp-c-status{grid-row:3;grid-column:2/-1;text-align:left}
 .wtp-c-time{grid-row:1/3;align-self:center}
 .wtp-row-ref{flex-direction:column;gap:0;align-items:start}
}
@container (width < 60rem){
 .wtp-list:has(+.wtp-detail){display:none}
 .wtp-detail{width:calc(100% - 24px);margin:12px}
 .wtp-top{padding:20px 18px 8px}
 .wtp-list{padding:0 16px 32px 20px}
}
@container (width < 44rem){
 .wtp-top{padding:12px;gap:6px}
 .wtp-top h1{font-size:1.1rem}
 .wtp-search{order:5;flex-basis:100%}
 .wtp-review-head{padding-inline:0 16px}
 .wtp-review-body,.wtp-detail{padding:16px}
 .wtp-review-row{flex-wrap:wrap;gap:8px}
}
@container (width < 29rem){
 .wtp-top .wtp-long{display:none}
 .wtp-top>.buzz-button{padding-inline:14px}
 .wtp-applied{order:6}
}
/* Large workspaces. Reserve a place for each project, with branches alongside it. */
.wtp-top h1{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:40%}
.wtp-total{margin-left:0}
.wtp-top .wtp-return{flex:0 0 100%;text-align:left;padding:0;min-height:28px}
.wtp-top:has(.wtp-return){padding-top:12px}
.wtp-top .wtp-keep{display:flex;align-items:center;gap:5px;min-height:32px;font-size:.8125rem}
.wtp-top .wtp-keep[aria-pressed=true]{background:var(--surface-inset);color:var(--text-standard)}
.wtp-views,.wtp-views>div{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.wtp-views{margin:0 40px 12px 28px;color:var(--text-subtle);font-size:.875rem;min-height:36px}
.wtp-views>span:first-child{padding-left:12px}
.wtp-views button,.wtp-project-name{min-height:36px;display:inline-flex;align-items:center;gap:7px;background:none;border:0;padding:0 12px;border-radius:999px;color:inherit;cursor:pointer;font:inherit;white-space:nowrap}
.wtp-views button:hover:enabled,.wtp-views button[aria-pressed=true],.wtp-project-name:hover{background:var(--surface-inset);color:var(--text-standard)}
.wtp-views button[aria-pressed=true],.wtp-project-name b{font-weight:500}
.wtp-views button span,.wtp-project-name span,.wtp-overview .wtp-by,.wtp-scope-note{font-size:.8125rem;font-weight:400;color:var(--text-subtle);font-variant-numeric:tabular-nums}
.wtp-scope-note{margin-left:12px;margin-right:2rem}
.wtp-views button:disabled{color:var(--text-unavailable);cursor:default}
.wtp-overview{padding-bottom:12px;padding-top:4px;--twig:var(--border-standard)}
.wtp-lane{display:grid;grid-template-columns:clamp(8.5rem,17%,13rem) minmax(0,1fr);align-items:start;gap:12px}
.wtp-lane+.wtp-lane{margin-top:.875rem}
.wtp-project-name{justify-self:start;max-width:100%;min-height:2.25rem;margin-left:-10px;padding-inline:10px}
.wtp-project-name b,.wtp-by,.wtp-overview .wtp-c-status{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-project-name .wtp-i{width:14px;flex:none}
.wtp-tasks{min-width:0}
.wtp-pager{display:flex;align-items:center;gap:8px;min-height:36px;margin-top:6px;font-size:.8125rem;color:var(--text-subtle);font-variant-numeric:tabular-nums}
.wtp-project .wtp-tasks{margin-left:-6px}
.wtp-project h3{margin:10px 0 3px 6px;color:var(--text-subtle);font-size:.8125rem}
.wtp-project h3:first-child{margin-top:0}
.wtp-lane .wtp-tasks{padding-left:20px}
.wtp-lane .wtp-row{position:relative}
.wtp-lane .wtp-row:before,.wtp-lane .wtp-row:not(:last-child):after{content:"";position:absolute;pointer-events:none;left:-20px;width:16px;top:0;height:50%;border:solid var(--twig);border-width:0 0 1.5px 1.5px;border-radius:0 0 0 10px}
.wtp-lane .wtp-row:first-child:before{border-left:none;border-radius:0}
.wtp-lane .wtp-row:not(:last-child):after{border-width:0 0 0 1.5px;top:50%;border-radius:0}
.wtp-project-name{touch-action:none;user-select:none}
[data-drop=true]{box-shadow:0 -2px var(--border-focus)}
.wtp-task,.wtp-place,.wtp-quick,.wtp-chat,.wtp-pass,.wtp-pr-link,.wtp-modes{display:flex;align-items:center;min-width:0}
.wtp-task{gap:4px}
.wtp-task .wtp-name{flex:1;overflow:hidden}
.wtp-place button,.wtp-pr-link,.wtp-columns button{display:inline-flex;align-items:center;border:0;font:inherit;color:var(--text-subtle);font-size:.8125rem;background:none;gap:4px;border-radius:999px;cursor:pointer;padding:0 4px;min-height:28px;white-space:nowrap;min-width:0}
.wtp-chat span:first-child,.wtp-in,.wtp-applied{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-place .wtp-pass{color:var(--text-standard);background:var(--surface-inset);box-shadow:inset 0 0 0 1px var(--border-standard);padding:0 10px;font-size:.75rem;font-weight:500}
.wtp-place button:hover,.wtp-pr-link:hover,.wtp-quick button:hover{background:var(--surface-panel);color:var(--text-standard);box-shadow:inset 0 0 0 1px var(--border-prominent)}
.wtp-quick{position:absolute;right:36px;opacity:0;pointer-events:none;z-index:1;border-radius:20px;background:var(--surface-inset)}
.wtp-row:is(:hover,:focus-within) .wtp-quick{opacity:1;pointer-events:auto}
@container worklist (width >= 44rem){.wtp-row:is(:hover,:focus-within):has(.wtp-quick) .wtp-c-time{visibility:hidden}}
.wtp-quick button{width:28px;height:28px}
.wtp-row{position:relative;grid-template-columns:36px minmax(0,1fr) minmax(6rem,18%) minmax(9rem,20%) 4rem 2rem}
.wtp-overview .wtp-row,.wtp-columns{display:grid;grid-template-columns:24px minmax(0,1fr) minmax(6rem,19%) 8.7rem 3.75rem 2rem;gap:8px;min-height:2.25rem;align-items:center;padding:0 2px 0 6px;border-radius:12px}
.wtp-overview .wtp-name{justify-content:center;min-height:2.25rem}
.wtp-overview .wtp-lead,.wtp-overview .wtp-source{width:24px;height:24px}
.wtp-overview .wtp-source .wtp-tool,.wtp-overview .wtp-source .wtp-tool>*{width:15px;height:15px}
.wtp-overview .wtp-row>*{grid-row:1;grid-column:auto;align-self:center}
.wtp-overview .wtp-c-status{text-align:left}
.wtp-views .wtp-modes{gap:14px;font-size:.8125rem;font-variant-numeric:tabular-nums}
.wtp-modes .wtp-seg button{padding:0 9px;min-height:30px}
.wtp-modes .wtp-seg button[aria-pressed=true]{background:var(--surface-panel)}
.wtp-inventory,.wtp-tile[data-large] .wtp-tasks{columns:4 13.25rem;column-gap:1.25rem}
.wtp-tile{break-inside:avoid;display:inline-block;vertical-align:top;width:100%;margin-bottom:.875rem}
.wtp-tile[data-large]{display:block;column-span:all}
.wtp-tile .wtp-project-name{width:100%;padding-inline:0;margin:0;min-height:2rem}
.wtp-disk{margin-left:auto}
.wtp-inventory .wtp-row{display:flex;break-inside:avoid;gap:6px;min-height:1.875rem;padding-inline:0;border-radius:9px;font-size:.8125rem}
.wtp-inventory .wtp-task{display:contents}
.wtp-inventory .wtp-name{min-height:1.875rem}
.wtp-inventory .wtp-name b{font-weight:400}
.wtp-inventory .wtp-lead,.wtp-inventory .wtp-source{width:20px;height:20px}
.wtp-inventory :is(.wtp-c-time,.wtp-c-status){font-size:.75rem}
.wtp-inventory .wtp-c-time{min-width:1.85rem;order:2}
.wtp-inventory .wtp-place .wtp-pass .wtp-i{display:none}
.wtp-inventory .wtp-row .wtp-pass{padding-inline:8px}
.wtp-overview .wtp-row[data-state=ready] .wtp-name{color:var(--text-subtle)}
.wtp-table .wtp-av-live{display:none}
.wtp-context{display:contents}
.wtp-context .wtp-in{grid-area:1/3}
.wtp-context .wtp-c-status{grid-area:1/5;align-self:center}
.wtp-table .wtp-task{display:grid;grid-template-columns:minmax(0,1fr) 4.8rem}
.wtp-inventory .wtp-c-status:empty{display:none}
.wtp-inventory :is(.wtp-place,.wtp-quick,.wtp-row-menu){position:absolute;right:0;pointer-events:none;opacity:0}
.wtp-inventory .wtp-row:is(:hover,:focus-within) :is(.wtp-place,.wtp-row-menu){position:static;opacity:1;pointer-events:auto;max-width:6rem}
.wtp-inventory .wtp-row:is(:hover,:focus-within) :is(.wtp-c-time,.wtp-c-status){display:none}
.wtp-inventory .wtp-row .wtp-quick{display:none}
.wtp-inventory .wtp-row-menu button{height:28px;width:28px}
.wtp-inventory .wtp-pr-link{order:1;min-width:24px;justify-content:center;padding:0}
.wtp-decision{font-size:.75rem;color:var(--text-success)}
.wtp-row[data-state=attention] .wtp-decision{color:var(--text-danger)}
.wtp-decision+.wtp-pr{display:none}
.wtp-row:is(:hover,:focus-within) .wtp-pr-link:not(:hover,:focus-visible) .wtp-decision{display:none}
.wtp-row:is(:hover,:focus-within) .wtp-pr-link:not(:hover,:focus-visible) .wtp-decision+.wtp-pr{display:inline-grid}
.wtp-inventory .wtp-row-menu{order:3}
.wtp-inventory .wtp-more{margin-left:23px;min-height:30px;padding-block:0}
.wtp-table .wtp-row{scroll-margin-top:2.5rem}
.wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) minmax(6rem,14%) minmax(6rem,15%) 8.7rem 4.75rem 4.6rem 2rem}
.wtp-columns{position:sticky;top:0;background:var(--surface-panel);border-radius:0;z-index:2;align-items:center}
.wtp-columns button{justify-self:start;padding:0}
.wtp-columns button:hover,.wtp-columns button:focus-visible{color:var(--text-standard)}
.wtp-sort-name{grid-column:2}
.wtp-sort-project{grid-column:3}
.wtp-columns .wtp-sort-size{grid-column:6;justify-self:end}
.wtp-columns .wtp-sort-modified{grid-column:7;justify-self:end}
.wtp-in{color:var(--text-subtle);font-size:.8125rem}
@container worklist (width < 57rem){
 .wtp-overview .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 8.75rem 3.25rem 2rem;gap:5px}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 6rem 6rem 8.75rem 4rem 4.5rem 2rem;gap:5px}
 .wtp-pr-link>.wtp-pr+span{display:none}
 .wtp-table .wtp-task{grid-template-columns:minmax(0,1fr) 1.5rem}
 .wtp-lane{grid-template-columns:8.75rem minmax(0,1fr);gap:4px}
}
@container worklist (width < 48rem){
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 5rem 6rem 8rem 3.4rem 2rem}
 .wtp-table .wtp-c-size,.wtp-columns .wtp-sort-size{display:none}
 .wtp-columns .wtp-sort-modified{grid-column:6}
}
@container worklist (width < 44rem){
 .wtp-row:not(.wtp-overview *){grid-template-columns:32px minmax(0,1fr) 6rem 2rem;gap:2px 6px}
 .wtp-row:not(.wtp-overview *) :is(.wtp-lead,.wtp-task,.wtp-row-menu){grid-row:1/3}
 .wtp-row:not(.wtp-overview *) .wtp-place{grid-column:3;grid-row:1}
 .wtp-row:not(.wtp-overview *) .wtp-c-status{grid-column:3;grid-row:2;text-align:left}
 .wtp-row:not(.wtp-overview *) .wtp-c-time{display:none}
 .wtp-lane+.wtp-lane{margin-top:.625rem}
 .wtp-lane .wtp-tasks{padding-left:14px}
 .wtp-lane .wtp-row:before,.wtp-lane .wtp-row:not(:last-child):after{left:-14px;width:12px}
 .wtp-overview:not(.wtp-table) .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 8.75rem 2rem}
 .wtp-overview:not(.wtp-table) :is(.wtp-lane,.wtp-project) .wtp-c-time{display:none}
 .wtp-quick{display:none}
}
@container worklist (width < 38rem){
 .wtp-overview:not(.wtp-table) .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 2rem}
 :is(.wtp-lane,.wtp-project) .wtp-row:has(.wtp-c-status:not(:empty)){grid-template-rows:1.5rem 1.375rem;row-gap:0}
 :is(.wtp-lane,.wtp-project) .wtp-row:has(.wtp-c-status:not(:empty)) .wtp-name{min-height:1.5rem}
 :is(.wtp-lane,.wtp-project) .wtp-row :is(.wtp-place,.wtp-lead,.wtp-row-menu){grid-row:1/-1}
 :is(.wtp-lane,.wtp-project) .wtp-row .wtp-c-status{grid-area:2/2;align-self:start}
 :is(.wtp-lane,.wtp-project) .wtp-c-status:empty{display:none}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 6rem 3.5rem 2rem;row-gap:0}
 .wtp-table .wtp-row{grid-template-rows:1.5rem 1.375rem}
 .wtp-table .wtp-row>*{grid-row:1/3}
 .wtp-table .wtp-row .wtp-task{grid-column:2}
 .wtp-table .wtp-name{min-height:2.875rem;padding-bottom:1.2rem}
 .wtp-table .wtp-row .wtp-context{display:flex;align-self:start;grid-area:2/2;gap:10px;min-width:0;margin-right:1.75rem;position:relative}
 .wtp-context .wtp-c-status{flex-shrink:0}
 .wtp-columns .wtp-sort-project{display:none}
 .wtp-columns .wtp-sort-modified{grid-column:4}
 .wtp-table .wtp-task:not(:has(.wtp-pr-link)){display:flex}
}
@container worklist (width < 29rem){
 .wtp-lane{grid-template-columns:minmax(0,1fr);gap:0}
 .wtp-project-name{min-height:32px}
 .wtp-table .wtp-c-time,.wtp-columns .wtp-sort-modified{display:none}
 .wtp-table .wtp-row .wtp-context{margin-right:0}
 .wtp-table .wtp-pr-link{align-self:start}
 .wtp-table .wtp-pass .wtp-i{display:none}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 4.75rem 2rem}
}
@container (width < 60rem){.wtp-views{margin:0 20px 10px 8px}.wtp-scope-note{display:none}}
@container (width < 44rem){.wtp-views button{padding:0 8px;gap:4px}.wtp-views{font-size:.8125rem;margin-inline:8px}.wtp-top h1{max-width:70%}}
@media (hover:none){.wtp-row-menu{opacity:1}}
@media (prefers-reduced-motion:reduce){.wtp *{animation:none!important;transition:none!important}}
html[data-keyboard-navigation] .wtp :is(button,input,summary):focus-visible{outline:2px solid var(--border-focus,var(--text-standard));outline-offset:2px}
`;
