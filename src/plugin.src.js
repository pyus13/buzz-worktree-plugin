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
  const mtimes = new Map();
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
      mtimes.set(dir, Math.max(mtimes.get(dir) || 0, Number(f[1]) || 0));
    }
  }
  for (const f of rows) {
    const repo = repos.get(f[1]);
    if (!repo || !f[2]) continue;
    const flags = f[5] || "";
    repo.wts.push({
      path: f[2], name: f[2].split("/").pop(), common: f[1], branch: f[3] || "", sha: f[4] || "",
      locked: flags.includes("locked"), missing: flags.includes("prunable"), mtime: mtimes.get(f[6]) || 0,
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
        commitAt: Number(f[2]) || 0,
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
  const byBranch = {};
  const list = [];
  const checks = {};
  let ok = false;
  for (const chunk of text.split("\n")) {
    if (!chunk.trim()) continue;
    if (chunk.startsWith("K\t")) { const f = chunk.split("\t"); checks[f[1]] = checkState(f[2] || ""); continue; }
    try { const part = JSON.parse(chunk); if (Array.isArray(part)) { ok = true; list.push(...part); } } catch { /* one remote failed */ }
  }
  if (!ok) return null;
  const rank = { MERGED: 3, OPEN: 2, CLOSED: 1 };
  for (const pr of list) {
    const old = byBranch[pr.headRefName];
    if (!old || (rank[pr.state] || 0) > (rank[old.state] || 0) || (pr.state === old.state && pr.number > old.number))
      byBranch[pr.headRefName] = {
        number: pr.number, state: pr.state, url: pr.url, title: pr.title || "",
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

/** What a worktree is, from facts only. `now` is in seconds. */
export function derive(wt, facts, now, staleDays) {
  const { status, pr, work } = facts;
  const last = Math.max(wt.mtime || 0, wt.commitAt || 0, status?.changedAt || 0);
  const days = last ? Math.floor((now - last) / DAY) : null;
  const dirty = status ? status.n : null;
  const unpushed = !wt.branch ? (status && status.remoteless != null ? status.remoteless : null)
    : !wt.known ? null : !wt.upstream || wt.gone ? wt.ahead : wt.aheadUpstream;
  const base = { days, last, dirty, unpushed, pr: pr || null, ready: false, stale: false };
  if (wt.missing) return { ...base, state: "missing", label: "Folder deleted", ready: true };
  if (work && work.state === "working") return { ...base, state: "working", label: "Working" };
  if (work && work.state === "error") return { ...base, state: "error", label: "Error" };
  if (dirty === null) return { ...base, state: "idle", label: "" };
  if (dirty > 0) return { ...base, state: "dirty", label: `${dirty} uncommitted ${dirty === 1 ? "file" : "files"}` };
  if (!wt.locked && !(work && work.state === "waiting")) {
    // Ready only when nothing in it exists nowhere else: no changes and no unpushed commits.
    if (pr && pr.state === "MERGED" && unpushed === 0) return { ...base, state: "ready", label: "Ready to clean", ready: true };
    if (wt.known && wt.ahead === 0 && days !== null && days >= 1) return { ...base, state: "ready", label: "Ready to clean", ready: true };
    if (!wt.branch && unpushed === 0 && days !== null && days >= 1) return { ...base, state: "ready", label: "Ready to clean", ready: true };
  }
  if (days !== null && days >= staleDays) return { ...base, state: "stale", label: "Stale", stale: true };
  if (wt.locked) return { ...base, state: "idle", label: "Locked" };
  if (pr && pr.state === "OPEN") {
    if (pr.checks === "failing") return { ...base, state: "attention", label: "Checks failing" };
    if (pr.review === "CHANGES_REQUESTED") return { ...base, state: "attention", label: "Changes requested" };
    return { ...base, state: "open", label: pr.draft ? "Draft PR" : pr.review === "APPROVED" ? "Approved" : pr.checks === "running" ? "Checks running" : "In review" };
  }
  if (unpushed > 0) return { ...base, state: "idle", label: `${unpushed} unpushed` };
  return { ...base, state: "idle", label: "Clean" };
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

/** Detects which tool created a worktree from known folder paths or Buzz chat links. */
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
  if (/(?:^|\/)\.buzz\//.test(p) || primary) {
    const harness = primary?.kind ? (HARNESS[primary.kind] || "") : "";
    return { id: "buzz", name: harness ? `Buzz · ${harness}` : "Buzz", icon: "tool-buzz", row: false, mono: true };
  }
  return null;
}

/** Detail-pane label for a worktree's tool; notes Buzz continuation after handoff. */
export function toolDetailLabel(tool, chats) {
  if (!tool) return "";
  if (tool.id !== "buzz" && Array.isArray(chats) && chats.length > 0) return `${tool.name} · continued in Buzz`;
  return tool.name;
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
  let saved = { status: {}, size: {}, prs: {}, links: {}, linksAt: 0, lastApp: {}, repoOrder: [], closed: [], settings: {}, appIcons: {} };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; } catch { /* first run */ }
  if (!saved.appIcons || typeof saved.appIcons !== "object") saved.appIcons = {};
  const settings = () => ({ roots: DEFAULT_ROOTS, staleDays: 14, keepBranches: true, view: "repo", sort: "modified", openNew: true, preferredEditor: "auto", preferredTerminal: "auto", ...saved.settings });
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
  const state = { phase: "idle", error: "", repos: [], allRepos: [], rootsStatus: {}, apps: null, terminals: null, toolApps: {}, conductorIds: {}, conductorDbMtime: 0, scannedAt: 0, busy: 0, version: 0, sessions: null, toast: null, update: readUpdate(), updating: false, checkingUpdate: false };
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
    const proc = await ctx.host.spawn("wt", { args, onStdout: (d) => { out += d; } });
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

  const queueStatus = (wts) => {
    const now = nowSec();
    const need = wts.filter((wt) => {
      if (wt.missing) return false;
      const hit = saved.status[wt.path];
      if (!hit || hit.sig !== signature(wt)) return true;
      // Edits to files don't touch git's index, so recent worktrees are rechecked.
      const recent = now - Math.max(wt.mtime, wt.commitAt || 0, hit.changedAt || 0) < 2 * DAY;
      return now - hit.at > (recent ? 150 : DAY);
    }).sort((a, b) => b.mtime - a.mtime);
    for (let i = 0; i < need.length; i += 6) {
      const batch = need.slice(i, i + 6);
      enqueue(async () => {
        const { out } = await run(["status", ...batch.map((w) => (w.branch ? w.path : `d:${w.path}`))], { timeout: 120000 });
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

  const BRANCH_FACTS = ["known", "commitAt", "upstream", "gone", "aheadUpstream", "ahead", "behind"];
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
        repo.def = state.repos.find((r) => r.common === repo.common)?.def || repo.def;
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
      for (const repo of state.repos) {
        enqueue(async () => {
          const names = [...new Set(repo.wts.map((w) => w.branch).filter(Boolean))];
          if (!names.length) return;
          const res = await run(["branches", repo.common, repo.def, ...names]);
          const { def, branches } = parseBranches(res.out);
          repo.def = def;
          for (const wt of repo.wts) {
            const b = branches.get(wt.branch);
            if (b) Object.assign(wt, b, { known: true });
          }
        });
      }
      enqueue(async () => {
        queueLinks(force);
        queueStatus(allWts());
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
    try { for (const c of relay()?.session?.channels?.list?.().channels || []) if (c?.id) names.set(c.id, c.name || ""); } catch { /* not connected */ }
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
    } catch { return false; }
  };
  const remove = async (items, deleteBranches) => {
    const failed = [];
    for (const { wt, repo } of items) {
      const { code, out } = await run(["remove", repo.main, wt.path, wt.branch, deleteBranches ? "1" : "0"], { timeout: 120000 });
      if (code !== 0) failed.push({ name: wt.name, reason: out.trim().split("\n").pop() || "git refused" });
    }
    await rescan();
    return failed;
  };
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
    const tone = merged ? "var(--text-categorical-purple)" : pr.state === "CLOSED" || pr.checks === "failing" ? "var(--text-danger)" : pr.draft ? "var(--text-metadata)" : "var(--text-success)";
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
      "aria-label": decorative ? undefined : `Created in ${tool.name}`,
      title: decorative ? undefined : `Created in ${tool.name}`,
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
      const rows = [];
      for (const repo of state.repos) {
        const prs = saved.prs[repo.common];
        const app = defaultApp(repo);
        for (const wt of repo.wts) {
          const chats = (saved.links[wt.path] || []).map(describe);
          const tool = toolOf(wt, chats);
          const work = chats.find((c) => c.work?.state === "working")?.work || chats[0]?.work;
          const facts = { status: saved.status[wt.path], pr: prs?.byBranch?.[wt.branch], work };
          const row = { wt, repo, chats, tool, app, kb: saved.size[wt.path]?.kb ?? null, ...derive(wt, facts, now, stale) };
          row.when = row.last ? ago(now - row.last) : "";
          row.checking = !wt.missing && row.dirty === null;
          row.removable = row.state !== "working" && (wt.missing || row.dirty === 0);
          const chat = chats[0];
          const toolIconKey = tool ? (ICONS[tool.icon] ? "svg" : (saved.appIcons?.[tool.id]?.mtime || (saved.appIcons?.[tool.id]?.dataUrl ? "img" : ""))) : "";
          row.sig = [wt.branch, wt.sha, row.state, row.label, row.checking, row.when, row.kb, row.pr?.number, row.pr?.state, row.pr?.checks, row.pr?.review,
            tool?.id, tool?.name, toolIconKey, chats.length, chat?.channel, chat?.name, chat?.agentInfo?.picture, chat?.work?.state, app?.id].join("|");
          rows.push(row);
        }
      }
      return rows;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [version]);
  };
  const NATURAL = { modified: "desc", name: "asc", size: "desc" };
  const sorterFor = (sort, dir) => {
    const base = {
      modified: (a, b) => a.last - b.last,
      name: (a, b) => a.wt.name.localeCompare(b.wt.name),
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
      const ia = order.indexOf(a.common), ib = order.indexOf(b.common);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
      return (latest[b.common] || 0) - (latest[a.common] || 0);
    });
  };
  const moveRepo = (from, to, repos) => {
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
  const PREVIEW = 8;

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
    const [dialog, setDialog] = useState(null); // "cleanup" | "settings" | "new" | { remove: row }
    const [drag, setDrag] = useState(null); // { from, over }
    const [picked, setPicked] = useState(() => new Set());
    const lastPick = useRef(null);
    const listRef = useRef(null);
    const filterRef = useRef(null);
    const searchInputRef = useRef(null);
    const dragRef = useRef(null);
    const visibleRowsRef = useRef([]);
    useEffect(() => { if (document.activeElement === document.body) listRef.current?.focus({ preventScroll: true }); }, []);
    // Prevent macOS WKWebView autocorrect from rewriting the search term when clicking away to a worktree.
    useEffect(() => {
      const el = searchInputRef.current;
      if (!el) return;
      const blockAutocorrect = (e) => {
        if (e.inputType === "insertReplacementText") e.preventDefault();
      };
      el.addEventListener("beforeinput", blockAutocorrect);
      return () => el.removeEventListener("beforeinput", blockAutocorrect);
    }, []);
    const blurSearch = () => {
      const active = document.activeElement;
      if (active && filterRef.current?.contains(active)) active.blur?.();
    };

    const filters = [
      ["all", "All", () => true],
      ["working", "Working", (r) => r.state === "working"],
      ["changes", "Changes", (r) => r.dirty > 0],
      ["prs", "Open PRs", (r) => r.pr?.state === "OPEN"],
      ["stale", "Stale", (r) => r.stale],
      ["ready", "Ready to clean", (r) => r.ready],
    ].map(([id, label, test]) => ({ id, label, test, count: rows.filter(test).length })).filter((f) => f.id === "all" || f.count > 0 || f.id === filter);
    const pass = filters.find((f) => f.id === filter)?.test || (() => true);
    const q = query.trim().toLowerCase();
    const matches = (r) => pass(r) && (!q || r.wt.name.toLowerCase().includes(q) || r.wt.branch.toLowerCase().includes(q) || r.repo.name.toLowerCase().includes(q)
      || r.wt.path.toLowerCase().includes(q)
      || (r.tool && (r.tool.name.toLowerCase().includes(q) || r.tool.id.includes(q)))
      || (r.pr && (`#${r.pr.number}`.includes(q) || r.pr.title.toLowerCase().includes(q))) || r.chats.some((c) => c.name.toLowerCase().includes(q) || (c.agentInfo?.name || "").toLowerCase().includes(q)));
    const narrowed = filter !== "all" || !!q;
    const dir = s.dir || NATURAL[s.sort] || "desc";
    const shown = rows.filter(matches).sort(sorterFor(s.sort, dir));
    const sortBy = (id) => setSetting(s.sort === id ? { dir: dir === "asc" ? "desc" : "asc" } : { sort: id, dir: NATURAL[id] });
    const repos = orderRepos(state.repos, rows);
    const closed = new Set(saved.closed || []);
    const now = nowSec();
    let groups;
    if (s.view === "repo") {
      groups = repos.map((repo) => {
        const all = shown.filter((r) => r.repo === repo);
        const mine = rows.filter((r) => r.repo === repo);
        const open = narrowed || !closed.has(repo.common);
        const full = narrowed || expanded.has(repo.common) || all.length <= PREVIEW + 2;
        return { key: repo.common, repo, all, open, rows: !open ? [] : full ? all : all.slice(0, PREVIEW), more: open && !full ? all.length - PREVIEW : 0,
          fewer: open && !narrowed && expanded.has(repo.common) && all.length > PREVIEW + 2,
          kb: mine.reduce((sum, r) => sum + (r.kb || 0), 0),
          note: [[mine.filter((r) => r.state === "working").length, "working"], [mine.filter((r) => r.dirty > 0).length, "with changes"], [mine.filter((r) => r.ready).length, "ready to clean"]]
            .filter(([n]) => n).map(([n, word]) => `${n} ${word}`).join(" · ") };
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
    const ready = rows.filter((r) => r.ready);
    const measured = rows.filter((r) => r.kb != null);
    const total = measured.reduce((sum, r) => sum + r.kb, 0);
    const working = rows.filter((r) => r.state === "working").length;
    const detail = selected && rows.find((r) => r.wt.path === selected);
    // Selection only holds worktrees that still exist.
    const pickedRows = rows.filter((r) => picked.has(r.wt.path));
    const pick = (path, range) => {
      setPicked((old) => {
        const next = new Set(old);
        const list = visibleRowsRef.current;
        const from = range && lastPick.current ? list.findIndex((r) => r.wt.path === lastPick.current) : -1;
        const to = list.findIndex((r) => r.wt.path === path);
        if (from >= 0 && to >= 0) {
          const on = !old.has(path) || old.has(lastPick.current);
          for (const r of list.slice(Math.min(from, to), Math.max(from, to) + 1)) if (on) next.add(r.wt.path); else next.delete(r.wt.path);
        } else if (next.has(path)) next.delete(path); else next.add(path);
        return next;
      });
      lastPick.current = path;
    };
    const [copiedPaths, setCopiedPaths] = useState(false);
    const copyPaths = async () => { if (await copyText(pickedRows.map((r) => r.wt.path).join("\n"))) { setCopiedPaths(true); setTimeout(() => setCopiedPaths(false), 1500); } };
    const toggleGroup = (common) => {
      const next = new Set(saved.closed || []);
      if (next.has(common)) next.delete(common); else next.add(common);
      saved.closed = [...next]; save(); emit();
    };

    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey) return;
      if (e.target.closest("input, textarea, [role=dialog]")) { if (e.key === "Escape") e.target.blur?.(); return; }
      const i = visibleRows.findIndex((r) => r.wt.path === selected);
      const selectRow = (r) => { if (!r) return; setSelected(r.wt.path); listRef.current?.querySelector(`[data-path="${CSS.escape(r.wt.path)}"]`)?.scrollIntoView({ block: "nearest" }); };
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); selectRow(visibleRows[Math.min(visibleRows.length - 1, i + 1)]); }
      else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); selectRow(visibleRows[Math.max(0, i - 1)]); }
      else if (e.key === "Escape") { if (picked.size) setPicked(new Set()); else setSelected(null); }
      else if (e.key === "x" && selected) { e.preventDefault(); pick(selected, e.shiftKey); }
      else if (e.key === "/") { e.preventDefault(); searchInputRef.current?.focus(); }
      else if (e.key === "?") { e.preventDefault(); setDialog((d) => (d === "shortcuts" ? null : "shortcuts")); }
      else if (e.key === "n") { e.preventDefault(); setDialog("new"); }
      else if (!detail || detail.wt.missing) return;
      else if (e.key === "o") { if (detail.app) void openIn(detail.app, detail.wt, detail.repo); }
      else if (e.key === "c") { const chat = primaryChat(detail.chats); if (chat) openChat(chat); else setDialog({ handoff: detail }); }
      else if (e.key === "f") void finder(detail.wt);
      else if (e.key === "t") void terminal(detail.wt);
      else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); setDialog({ remove: picked.size ? pickedRows : [detail] }); }
    };

    // Drag a repo heading to reorder. Pointer events, because they work in every webview.
    const groupPointer = (repo) => ({
      onPointerDown: (e) => { if (e.button === 0) dragRef.current = { from: repo.common, x: e.clientX, y: e.clientY, moved: false }; },
      onPointerMove: (e) => {
        const d = dragRef.current;
        if (!d) return;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
        const over = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-repo]")?.getAttribute("data-repo") || null;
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

    const row = (r, flat) => h(Row, { key: r.wt.path, r, sig: r.sig, flat, compact: !!detail, selected: r.wt.path === selected,
      picked: picked.has(r.wt.path), onPick: pick, onSelect: setSelected, onRemove: (item) => setDialog({ remove: [item] }), onHandoff: (item) => setDialog({ handoff: item }) });

    return h("div", { className: "wtp", ref: rootRef, onKeyDown: onKey },
      h("style", null, STYLE),
      h("header", { className: "wtp-head" },
        h("div", { className: "wtp-head-left" },
          h("h1", null, "Worktrees"),
          h("span", { className: "wtp-meta" }, state.phase === "idle" ? "" : [`${rows.length}`, measured.length ? `${size(total)}${measured.length < rows.filter((r) => !r.wt.missing).length ? " so far" : ""}` : "", working ? `${working} working` : ""].filter(Boolean).join(" · "))),
        h("div", { className: "wtp-search", ref: filterRef },
          h(Icon, { name: "tabler-search", size: 15 }),
          h("input", {
            ref: searchInputRef,
            type: "text",
            role: "searchbox",
            name: "worktrees-filter",
            className: "wtp-search-input",
            value: query,
            placeholder: "Search worktrees…",
            "aria-label": "Filter worktrees",
            autoComplete: "off",
            autoCorrect: "off",
            autoCapitalize: "off",
            spellCheck: false,
            "data-1p-ignore": "true",
            "data-lpignore": "true",
            "data-form-type": "other",
            onChange: (e) => setQuery(e.target.value),
          }),
          query
            ? h(React.Fragment, null,
                h("span", { className: "wtp-search-count", "aria-live": "polite" }, `${shown.length}`),
                h("button", {
                  type: "button",
                  className: "wtp-search-clear",
                  "aria-label": "Clear search",
                  title: "Clear search",
                  onMouseDown: (e) => e.preventDefault(),
                  onClick: () => { setQuery(""); searchInputRef.current?.focus(); },
                }, h(Icon, { name: "tabler-x", size: 13 })))
            : h("kbd", { className: "wtp-search-key", "aria-hidden": true }, "/")),
        h("div", { className: "wtp-head-right", onMouseDown: blurSearch },
          state.busy > 0 && h("span", { className: "wtp-meta wtp-busy", role: "status" }, h("span", { className: "wtp-spin" }), "Checking"),
          state.update?.available && h("button", {
            type: "button",
            className: "wtp-update-pill",
            disabled: state.updating,
            title: "A newer version of Worktrees is available — click to review and update",
            onClick: () => void applyPluginUpdate(),
          }, h("span", { className: "wtp-update-dot", "aria-hidden": true }), state.updating ? "Updating…" : "Update"),
          h(IconButton, { icon: "tabler-refresh", label: "Check everything again", disabled: state.phase === "scanning", onClick: () => { void scan({ force: true }); void refreshPluginUpdates(false); } }),
          h(IconButton, { icon: "tabler-settings", label: "Folders & settings", onClick: () => setDialog("settings") }),
          h("button", { type: "button", className: "wtp-ib wtp-qmark", "aria-label": "Keyboard shortcuts (?)", title: "Keyboard shortcuts (?)", onClick: () => setDialog("shortcuts") }, "?"),
          ready.length > 0 && h(Button, { size: "sm", variant: "subtle", onClick: () => setDialog("cleanup") }, `Clean up ${ready.length}`),
          h(Button, { size: "sm", variant: "prominent", onClick: () => setDialog("new"), title: "New worktree (n)" }, "New"))),
      h("div", { className: "wtp-bar", onMouseDown: blurSearch },
        h("div", { className: "wtp-chips", role: "tablist", "aria-label": "Show" },
          filters.map((f) => h("button", { key: f.id, type: "button", role: "tab", "aria-selected": filter === f.id, className: "wtp-chip", onClick: () => setFilter(f.id) }, f.label, h("span", null, f.count)))),
        h("span", { className: "wtp-grow" }),
        h("div", { className: "wtp-seg", role: "group", "aria-label": "Layout" },
          [["repo", "By repo"], ["flat", "One list"]].map(([id, label]) => h("button", { key: id, type: "button", "aria-pressed": s.view === id, onClick: () => setSetting({ view: id }) }, label)))),
      h("div", { className: "wtp-body", onMouseDown: blurSearch },
        h("div", { className: picked.size ? "wtp-list wtp-picking" : "wtp-list", ref: listRef, role: "listbox", "aria-label": "Worktrees", "aria-multiselectable": true, tabIndex: -1 },
          h("div", { className: "wtp-cols" },
            h(SortHead, { id: "name", label: "Worktree", className: "wtp-c-name", s, dir, onSort: sortBy }),
            h("span", { className: "wtp-c-chat" }, "Chat"),
            !detail && h("span", { className: "wtp-c-status" }, "Status"),
            h(SortHead, { id: "modified", label: "Modified", className: "wtp-c-time", s, dir, onSort: sortBy }),
            !detail && h("span", { className: "wtp-pr" }),
            h(SortHead, { id: "size", label: "Size", className: "wtp-c-size", s, dir, onSort: sortBy })),
          state.phase === "error" ? h("div", { className: "wtp-empty", role: "alert" }, h("p", null, state.error), h(Button, { size: "sm", variant: "subtle", onClick: () => void scan({ force: true }) }, "Try again"))
            : state.phase !== "ready" && !rows.length ? h("p", { className: "wtp-empty" }, "Looking for worktrees…")
            : !rows.length ? h(EmptyOnboarding, { allRepos: state.allRepos, onNew: () => setDialog("new"), onSettings: () => setDialog("settings") })
            : !shown.length ? h("div", { className: "wtp-empty" }, h("p", null, "Nothing matches."), h(Button, { size: "sm", variant: "subtle", onClick: () => { setFilter("all"); setQuery(""); } }, "Show all"))
            : groups.map((g) => {
              if (!g.repo) return h("section", { key: g.key }, g.label && h("div", { className: "wtp-bucket" }, g.label, h("span", null, g.rows.length)), g.rows.map((r) => row(r, true)));
              const { repo } = g;
              const i = repos.indexOf(repo);
              return h("section", { key: g.key, "data-repo": repo.common, className: drag && drag.over === repo.common && drag.from !== repo.common ? "wtp-drop" : drag?.from === repo.common ? "wtp-dragging" : "" },
                h("div", { className: "wtp-group", title: `${tilde(repo.main)} — drag to reorder`, ...groupPointer(repo) },
                  h("span", { className: "wtp-grip", "aria-hidden": true }, "⋮⋮"),
                  h("button", { type: "button", className: "wtp-group-toggle", "aria-expanded": g.open,
                    onClick: () => { if (dragRef.current?.swallow) return; toggleGroup(repo.common); },
                    onKeyDown: (e) => {
                      if (!e.altKey) return;
                      if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i - 1].common, repos); }
                      if (e.key === "ArrowDown" && i < repos.length - 1) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i + 1].common, repos); }
                    } },
                    h(Icon, { name: g.open ? "tabler-chevron-down" : "tabler-chevron-right", size: 14 }), repo.name),
                  h("span", { className: "wtp-meta" }, [g.all.length, g.kb ? size(g.kb) : "", g.note].filter(Boolean).join(" · "))),
                g.rows.map((r) => row(r, false)),
                g.more > 0 && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => new Set(old).add(repo.common)) }, `Show ${g.more} more`),
                g.fewer && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => { const next = new Set(old); next.delete(repo.common); return next; }) }, "Show fewer"));
            }),
          pickedRows.length > 0 && h("div", { className: "wtp-selbar", role: "toolbar", "aria-label": "Selected worktrees" },
            h("span", null, `${pickedRows.length} selected`),
            h("span", { className: "wtp-grow" }),
            h("button", { type: "button", className: "wtp-selbtn", onClick: copyPaths }, copiedPaths ? "Copied" : "Copy paths"),
            h("button", { type: "button", className: "wtp-selbtn wtp-danger", onClick: () => setDialog({ remove: pickedRows }) }, "Remove…"),
            h(IconButton, { icon: "tabler-x", label: "Clear selection (Esc)", onClick: () => setPicked(new Set()) }))),
        detail && h(Detail, { key: detail.wt.path, r: detail, onClose: () => setSelected(null), onRemove: () => setDialog({ remove: [detail] }), onHandoff: () => setDialog({ handoff: detail }) })),
      dialog === "cleanup" && h(Cleanup, { rows, onClose: () => setDialog(null) }),
      dialog === "settings" && h(Settings, { onClose: () => setDialog(null) }),
      dialog === "shortcuts" && h(Shortcuts, { onClose: () => setDialog(null) }),
      dialog === "new" && h(NewWorktree, { repos: state.allRepos.length ? state.allRepos : repos, preferred: detail?.repo, onClose: () => setDialog(null), onCreated: (path) => { setFilter("all"); setQuery(""); setSelected(path); showToast(`Created ${path.split("/").pop()}`); } }),
      dialog?.handoff && h(HandoffDialog, { r: dialog.handoff, onClose: () => setDialog(null) }),
      dialog?.remove && h(ConfirmRemove, { rows: dialog.remove, onClose: () => setDialog(null), onDone: (gone) => {
        if (gone.includes(selected)) setSelected(null);
        setPicked((old) => { const next = new Set(old); for (const p of gone) next.delete(p); return next; });
      } }),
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
      ["o", "Open in editor"],
      ["c", "Open linked chat (or hand off to Buzz)"],
      ["t", `Open in ${preferredTerminal().name}`],
      ["f", "Reveal in Finder / file manager"],
      ["x", "Toggle checkbox selection"],
      ["⌫ / Delete", "Remove selected worktree(s)"],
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

  function SortHead({ id, label, className, s, dir, onSort }) {
    const on = s.sort === id;
    return h("button", { type: "button", className: `${className} wtp-sort`, "aria-sort": on ? (dir === "asc" ? "ascending" : "descending") : "none",
      title: on ? `Sorted by ${label.toLowerCase()}, ${dir === "asc" ? "ascending" : "descending"}` : `Sort by ${label.toLowerCase()}`, onClick: () => onSort(id) },
      label, on && h(Icon, { name: dir === "asc" ? "tabler-chevron-up" : "tabler-chevron-down", size: 12 }));
  }

  const Row = React.memo(function Row({ r, flat, compact, selected, picked, onPick, onSelect, onRemove, onHandoff }) {
    const { app } = r;
    const chat = primaryChat(r.chats);
    const acts = !compact && !r.wt.missing;
    const term = preferredTerminal();
    const more = [
      ...(!r.wt.missing ? [{ label: "Hand off to Buzz…", onSelect: () => onHandoff(r) }] : []),
      { label: `Open in ${term.name}`, onSelect: () => void terminal(r.wt) },
      ...(r.pr?.url ? [{ label: `Open PR #${r.pr.number} on GitHub`, onSelect: () => void openUrl(r.pr.url) }] : []),
      { label: "Copy path", onSelect: () => void copyText(r.wt.path, "path") },
      ...(r.wt.branch ? [{ label: "Copy branch name", onSelect: () => void copyText(r.wt.branch, "branch") }] : []),
      { label: "Remove…", tone: "destructive", disabled: !r.removable, onSelect: () => onRemove(r) },
    ];
    return h("div", { className: ["wtp-row", acts && "wtp-hasacts", picked && "wtp-picked"].filter(Boolean).join(" "), role: "option", tabIndex: 0,
      "aria-selected": selected, "data-state": r.state, "data-path": r.wt.path,
      onClick: (e) => { if (e.shiftKey || e.metaKey) { e.preventDefault(); onPick(r.wt.path, e.shiftKey); } else onSelect(r.wt.path); },
      onDoubleClick: () => app && !r.wt.missing && void openIn(app, r.wt, r.repo),
      onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(r.wt.path); } } },
      h("span", { className: "wtp-lead" },
        h("span", { className: "wtp-dot", "data-state": r.state, title: r.label }),
        h("span", { className: "wtp-cb wtp-rowcb", role: "checkbox", "aria-checked": picked, "aria-label": `Select ${r.wt.name}`, tabIndex: -1,
          onClick: (e) => { e.stopPropagation(); onPick(r.wt.path, e.shiftKey); } }, picked && h(Icon, { name: "tabler-check", size: 12 }))),
      h("span", { className: "wtp-c-name wtp-name" },
        h("span", { className: "wtp-name-line" },
          h("b", null, r.wt.name),
          r.tool?.row && h(ToolMark, { tool: r.tool })),
        h("span", { className: "wtp-branch" }, [flat ? r.repo.name : "", r.wt.branch || (r.wt.sha ? `detached ${r.wt.sha.slice(0, 7)}` : "")].filter(Boolean).join(" · "))),
      h("span", { className: "wtp-c-chat" },
        chat
          ? h("button", { type: "button", className: "wtp-chat", title: `Open ${chat.name}`, onClick: (e) => { e.stopPropagation(); openChat(chat); } },
              h(Avatar, { chat }), h("span", null, chat.name), r.chats.length > 1 && h("span", { className: "wtp-meta" }, `+${r.chats.length - 1}`))
          : !r.wt.missing
            ? h("button", { type: "button", className: "wtp-handoff-pill", title: "Hand off this worktree to a Buzz channel and agent", onClick: (e) => { e.stopPropagation(); onHandoff(r); } },
                h(Icon, { name: "tabler-message", size: 13 }), "Hand off")
            : null),
      !compact && h("span", { className: r.checking ? "wtp-c-status wtp-checking" : "wtp-c-status" }, r.checking ? "Checking…" : r.label),
      h("span", { className: "wtp-c-time", title: r.last ? `Modified ${exact(r.last)}` : "" }, r.when),
      !compact && h(PrMark, { pr: r.pr }),
      h("span", { className: "wtp-c-size" }, r.kb == null && !r.wt.missing ? h("span", { className: "wtp-checking" }, "…") : size(r.kb)),
      acts && h("span", { className: "wtp-acts", onClick: (e) => e.stopPropagation(), onDoubleClick: (e) => e.stopPropagation() },
        app && h(IconButton, { label: `Open in ${app.name}`, onClick: () => void openIn(app, r.wt, r.repo) }, h(AppIcon, { app, size: 18 })),
        h(IconButton, { icon: "tabler-folder", label: "Show in Finder", onClick: () => void finder(r.wt) }),
        Menu ? h(Menu, { items: more, "aria-label": `More for ${r.wt.name}`, align: "end" })
          : h(IconButton, { icon: "tabler-terminal-2", label: "Open in Terminal", onClick: () => void terminal(r.wt) })));
  }, (a, b) => a.sig === b.sig && a.selected === b.selected && a.picked === b.picked && a.compact === b.compact && a.flat === b.flat);

  function Detail({ r, onClose, onRemove, onHandoff }) {
    const { wt, repo, app } = r;
    const apps = state.apps || [];
    const [copied, setCopied] = useState("");
    const [build, setBuild] = useState(null);
    const [info, setInfo] = useState(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState("");
    const [confirmFree, setConfirmFree] = useState(false);
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);
    useEffect(() => {
      if (wt.missing) return;
      enqueue(async () => {
        const res = await run(["detail", wt.path], { timeout: 30000 });
        const [, commitsPart = "", changesPart = ""] = res.out.split(/@@commits\n|@@changes\n/);
        const commits = commitsPart.split("\n").filter(Boolean).map((l) => { const [sha, at, author, ...subject] = l.split("\t"); return { sha, at: Number(at), author, subject: subject.join("\t") }; });
        const changes = changesPart.split("\n").filter(Boolean).map((l) => ({ code: l.slice(0, 2).trim() || "?", path: l.slice(3) }));
        if (alive.current) setInfo({ commits, changes });
      }, { front: true, keep: true });
      enqueue(async () => {
        const res = await run(["build", wt.path], { timeout: 300000 });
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
      const res = await run(["free", wt.path, ...build.map((d) => d.path)], { timeout: 300000 });
      if (res.code !== 0) return "Couldn’t free build files";
      setBuild([]); queueSizes([wt], true);
      if (kbBefore) showToast(`Freed ${size(kbBefore)}`);
      return "";
    });
    const push = () => act("push", async () => {
      const res = await run(["push", wt.path], { timeout: 120000 });
      void scan({ quiet: true });
      if (res.code === 0) { showToast("Branch pushed"); return ""; }
      return res.out.trim().split("\n").pop() || "Push failed";
    });
    const now = nowSec();
    const why = wt.missing ? "Folder is gone; this clears git’s record"
      : r.state === "working" ? "Kept while an agent is working"
      : r.dirty ? "Commit or discard changes to remove"
      : r.dirty === null ? "Checking for changes…"
      : r.ready ? "Safe to remove"
      : r.unpushed ? "Branch stays, with its unpushed commits" : "Branch stays";
    const term = preferredTerminal();
    const toolLabel = toolDetailLabel(r.tool, r.chats);
    const toolAction = toolOpenAction(r.tool, wt, state.toolApps, state.conductorIds);
    const menuItems = [
      ...apps.filter((a) => a !== app).map((a) => ({ label: a.name, onSelect: () => void openIn(a, wt, repo) })),
      { label: term.name, onSelect: () => void terminal(wt) },
      { label: "Finder", onSelect: () => void finder(wt) },
    ];
    return h("aside", { className: "wtp-detail", "aria-label": wt.name },
      h("div", { className: "wtp-dh" }, h("h2", { title: wt.name }, wt.name),
        h(IconButton, { icon: "tabler-x", label: "Close (Esc)", onClick: onClose })),
      h("button", { type: "button", className: "wtp-copyline", title: "Copy path", onClick: () => copy("path", wt.path) },
        h("span", { className: "wtp-branch" }, tilde(wt.path)), h(Icon, { name: copied === "path" ? "tabler-check" : "tabler-copy", size: 13 })),
      (wt.branch || wt.sha) && h("button", { type: "button", className: "wtp-copyline", title: "Copy branch name", disabled: !wt.branch, onClick: () => copy("branch", wt.branch) },
        h(Icon, { name: "tabler-git-branch", size: 13 }), h("span", { className: "wtp-branch" }, wt.branch || `detached at ${wt.sha.slice(0, 7)}`),
        wt.branch && h(Icon, { name: copied === "branch" ? "tabler-check" : "tabler-copy", size: 13 })),
      h("div", { className: "wtp-facts" },
        r.tool && h("span", null, h(ToolMark, { tool: r.tool, decorative: true }), toolLabel),
        r.label && h("span", null, h("span", { className: "wtp-dot", "data-state": r.state }), r.label),
        r.last > 0 && h("span", { title: exact(r.last) }, `Modified ${r.when === "now" ? "just now" : `${r.when} ago`}`),
        r.kb != null && h("span", null, size(r.kb))),
      !wt.missing && h("div", { className: "wtp-open" },
        app && h(Button, { variant: "prominent", size: "sm", onClick: () => void openIn(app, wt, repo) }, h("span", { className: "wtp-inline" }, h(AppIcon, { app }), `Open in ${app.name}`)),
        Menu ? h(Menu, { items: menuItems, "aria-label": "Open in another app", align: "start" })
          : menuItems.map((item) => h(Button, { key: item.label, size: "sm", variant: "ghost", onClick: item.onSelect }, item.label))),
      r.pr && h("section", null, h("h3", null, "Pull request"),
        h("button", { type: "button", className: "wtp-card", onClick: () => void openUrl(r.pr.url) },
          h(PrMark, { pr: r.pr }),
          h("span", { className: "wtp-card-text" }, h("span", null, `#${r.pr.number} ${r.pr.title}`.trim()), h("span", { className: "wtp-meta" }, prSummary(r.pr))),
          h(Icon, { name: "tabler-external-link", size: 15 }))),
      h("section", null,
        h("div", { className: "wtp-sec-head" },
          h("h3", null, r.chats.length > 1 ? `Chats · ${r.chats.length}` : "Chat"),
          h("span", { className: "wtp-grow" }),
          !wt.missing && r.chats.length > 0 && h("button", { type: "button", className: "wtp-link", onClick: onHandoff }, "Hand off…")),
        r.chats.length ? r.chats.map((chat) => h("button", { key: `${chat.agent}:${chat.channel}:${chat.thread || ""}`, type: "button", className: "wtp-card", onClick: () => openChat(chat) },
          h(Avatar, { chat, px: 28 }),
          h("span", { className: "wtp-card-text" }, h("span", null, chat.name),
            h("span", { className: "wtp-meta" }, [chat.agentInfo?.name, chat.work?.state === "working" ? "Working now" : chat.at ? `active ${ago(now - chat.at)} ago` : ""].filter(Boolean).join(" · "))),
          h(Icon, { name: "tabler-message", size: 15 })))
          : !wt.missing
            ? h("button", { type: "button", className: "wtp-card", onClick: onHandoff },
                h("span", { className: "wtp-handoff-ic" }, h(Icon, { name: "tabler-message", size: 16 })),
                h("span", { className: "wtp-card-text" },
                  h("span", null, "Hand off to Buzz"),
                  h("span", { className: "wtp-meta" }, r.tool && r.tool.id !== "buzz" ? `Pick a channel & agent to continue from ${r.tool.name}` : "Pick a channel & agent to take over this worktree")),
                h(Icon, { name: "tabler-chevron-right", size: 15 }))
            : h("p", { className: "wtp-meta" }, "No Buzz chat has worked here."),
        !wt.missing && toolAction && (r.chats.length > 0 || !apps.some((a) => a.app === toolAction.app)) && h("div", { className: "wtp-chat-foot" },
          h(Button, { size: "sm", variant: "subtle", title: toolAction.title, onClick: () => void runOpen(toolAction.args, toolAction.appName) },
            h("span", { className: "wtp-inline", title: toolAction.title }, h(ToolMark, { tool: r.tool, decorative: true }), toolAction.label)))),
      info && info.changes.length > 0 && h("section", null, h("h3", null, `Changes · ${info.changes.length}${info.changes.length >= 60 ? "+" : ""}`),
        h("div", { className: "wtp-files" }, info.changes.slice(0, 10).map((c) => h("div", { key: c.path, className: "wtp-file" },
          h("span", { className: "wtp-code", "data-code": c.code[0] }, c.code), h("span", { className: "wtp-branch", title: c.path }, c.path))),
          info.changes.length > 10 && h("div", { className: "wtp-meta" }, `and ${info.changes.length - 10} more`))),
      info && info.commits.length > 0 && h("section", null, h("h3", null, "Recent commits"),
        info.commits.slice(0, 5).map((c) => h("div", { key: c.sha, className: "wtp-commit" },
          h("span", { className: "wtp-commit-subject", title: `${c.subject} — ${c.author}` }, c.subject),
          h("span", { className: "wtp-meta", title: exact(c.at) }, ago(now - c.at))))),
      h("section", null, h("h3", null, "Branch and space"),
        !wt.missing && wt.branch && (r.unpushed > 0 || (!wt.upstream && wt.known)) && h("div", { className: "wtp-line" },
          r.unpushed > 0 ? `${r.unpushed} unpushed ${r.unpushed === 1 ? "commit" : "commits"}` : "Not pushed", h("span", { className: "wtp-grow" }),
          h(Button, { size: "sm", variant: "subtle", loading: busy === "push", onClick: push }, "Push branch")),
        !wt.missing && h("div", { className: "wtp-line" }, "Build files", h("span", { className: "wtp-grow" }),
          h("span", { className: "wtp-meta" }, build === null ? "…" : buildKb ? size(buildKb) : "None"),
          buildKb > 0 && h("button", { type: "button", className: "wtp-selbtn wtp-danger", disabled: busy === "free" || r.state === "working", onClick: () => setConfirmFree(true) }, busy === "free" ? "Freeing…" : "Free…")),
        h("div", { className: "wtp-line" }, h("span", { className: r.ready ? "" : "wtp-meta" }, why), h("span", { className: "wtp-grow" }),
          h("button", { type: "button", className: "wtp-selbtn wtp-danger", disabled: !r.removable, onClick: onRemove }, "Remove…"))),
      note && h("p", { className: "wtp-note", role: "alert" }, note),
      h("p", { className: "wtp-keys" }, "o editor · c chat · t Terminal · f Finder · ⌫ remove · esc close"),
      confirmFree && h(Dialog, {
        open: true, size: "compact", onOpenChange: (open) => { if (!open) setConfirmFree(false); },
        title: `Free ${size(buildKb)}?`,
        description: "Deletes these git-ignored folders. Your code and commits stay; rebuild or reinstall to get them back.",
        actions: [h(Button, { key: "c", variant: "subtle", onClick: () => setConfirmFree(false) }, "Cancel"),
          h(Button, { key: "f", variant: "destructive", onClick: () => { setConfirmFree(false); free(); } }, "Free")],
      }, h("div", { className: "wtp-cands" }, build.map((d) => h("div", { key: d.path, className: "wtp-line" },
        h("span", { className: "wtp-branch" }, d.path.replace(/^\.\//, "")), h("span", { className: "wtp-grow" }), h("span", { className: "wtp-meta" }, size(d.kb)))))));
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
        `- Branch: \`${wt.branch || (wt.sha ? `detached at ${wt.sha.slice(0, 7)}` : "unknown")}\``,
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
      description: "Pick a channel and a team or agent(s) to take over this worktree. Any agent not yet in the channel will be added automatically.",
      actions: [
        h(Button, { key: "c", variant: "subtle", disabled: sending, onClick: onClose }, "Cancel"),
        h(Button, { key: "g", variant: "prominent", loading: sending, disabled: !canSend, onClick: go }, statusMsg || "Hand off & open chat"),
      ],
    },
      h("div", { className: "wtp-handoff" },
        h("div", { className: "wtp-handoff-wt" },
          h("div", { className: "wtp-line", style: { minHeight: 0 } },
            h("b", null, wt.name),
            h("span", { className: "wtp-tag" }, sourceTool || "External"),
            h("span", { className: "wtp-grow" }),
            r.label && h("span", { className: "wtp-meta" }, r.label)),
          h("span", { className: "wtp-branch" }, `${repo.name} · ${wt.branch || (wt.sha ? `detached ${wt.sha.slice(0, 7)}` : tilde(wt.path))}`),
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

  function ConfirmRemove({ rows: list, onClose, onDone }) {
    const [keep, setKeep] = useState(settings().keepBranches);
    const [working, setWorking] = useState(false);
    const [failed, setFailed] = useState(null);
    const ok = list.filter((r) => r.removable);
    const blocked = list.filter((r) => !r.removable);
    const kb = ok.reduce((sum, r) => sum + (r.kb || 0), 0);
    const why = (r) => r.state === "working" ? "an agent is working" : r.checking ? "still checking for changes" : `${r.dirty} uncommitted ${r.dirty === 1 ? "file" : "files"}`;
    const go = async () => {
      setWorking(true);
      if (keep !== settings().keepBranches) { saved.settings = { ...saved.settings, keepBranches: keep }; save(); }
      const result = await remove(ok.map((r) => ({ wt: r.wt, repo: r.repo })), !keep);
      setWorking(false);
      const bad = new Set(result.map((f) => f.name));
      onDone(ok.filter((r) => !bad.has(r.wt.name)).map((r) => r.wt.path));
      if (result.length) setFailed(result); else onClose();
    };
    const one = list.length === 1 ? list[0] : null;
    const title = one ? `Remove ${one.wt.name}?` : `Remove ${ok.length} ${ok.length === 1 ? "worktree" : "worktrees"}?`;
    const description = failed ? "Git kept these, so nothing was lost."
      : one?.wt.missing ? "The folder is already gone. This clears git’s record of it."
      : !ok.length ? "None of these can be removed yet."
      : `The ${ok.length === 1 ? "folder is" : "folders are"} deleted${kb ? ` (${size(kb)})` : ""}, with ignored files such as build output. Git refuses any with uncommitted files.`;
    return h(Dialog, {
      open: true, size: "compact", preventClose: working, onOpenChange: (open) => { if (!open && !working) onClose(); }, title, description,
      actions: failed ? h(Button, { variant: "prominent", onClick: onClose }, "Done") : [
        h(Button, { key: "c", variant: "subtle", disabled: working, onClick: onClose }, ok.length ? "Cancel" : "Close"),
        ok.length > 0 && h(Button, { key: "r", variant: "destructive", loading: working, onClick: go }, "Remove")],
    },
      failed ? h("div", { className: "wtp-cands" }, failed.map((f) => h("div", { key: f.name, className: "wtp-cand-text", style: { padding: "4px 0" } }, h("span", null, f.name), h("span", { className: "wtp-meta" }, f.reason))))
        : h("div", null,
          !one && ok.length > 0 && h("div", { className: "wtp-cands" }, ok.map((r) => h("div", { key: r.wt.path, className: "wtp-line wtp-tight" },
            h("span", null, r.wt.name), h("span", { className: "wtp-meta" }, r.repo.name), h("span", { className: "wtp-grow" }), h("span", { className: "wtp-meta" }, size(r.kb))))),
          blocked.length > 0 && h("div", { style: { marginTop: 10 } },
            h("h3", null, `Kept · ${blocked.length}`),
            blocked.slice(0, 6).map((r) => h("div", { key: r.wt.path, className: "wtp-line wtp-tight" }, h("span", null, r.wt.name), h("span", { className: "wtp-grow" }), h("span", { className: "wtp-meta" }, why(r)))),
            blocked.length > 6 && h("p", { className: "wtp-meta" }, `and ${blocked.length - 6} more`)),
          ok.length > 0 && !(one?.wt.missing) && h("div", { style: { marginTop: 12 } }, h(Switch, { checked: keep, onCheckedChange: setKeep, label: "Keep branches" }))));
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
        if (wt.missing || wt.path.includes("/conductor/workspaces/")) continue;
        const dir = wt.path.slice(0, wt.path.lastIndexOf("/"));
        counts[dir] = (counts[dir] || 0) + 1;
      }
      const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      return tilde(best || `${repo.main.slice(0, repo.main.lastIndexOf("/"))}/${repo.name}-worktrees`);
    }, [repo]);
    const name = branch.trim().split("/").pop().replace(/[^A-Za-z0-9._-]+/g, "-");
    const path = folder ?? (name ? `${parent}/${name}` : "");
    const app = repo && defaultApp(repo);
    const valid = repo && branch.trim() && !/\s/.test(branch.trim()) && path;
    const browseDest = async () => {
      setPickingDir(true);
      try {
        const picked = await pickFolders("single", "Choose parent folder for new worktree");
        if (picked[0]) setFolder(name ? `${picked[0]}/${name}` : picked[0]);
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
      if (!valid || working) return;
      setWorking(true); setError("");
      const res = await run(["add", repo.main, path, branch.trim()], { timeout: 180000 });
      if (res.code !== 0) { setWorking(false); setError(res.out.trim().split("\n").pop() || "Couldn’t create the worktree"); return; }
      setSetting({ openNew: openAfter });
      await rescan();
      const made = allWts().find((w) => w.branch === branch.trim() && w.common === repo.common);
      if (made) { onCreated(made.path); if (openAfter && app) void openIn(app, made, repo); }
      onClose();
    };
    return h(Dialog, {
      open: true, preventClose: working, dismissOnOutsideClick: false, onOpenChange: (open) => { if (!open && !working) onClose(); },
      title: "New worktree",
      description: repo ? `A new branch starts from the latest ${repo.def || "default branch"}. An existing branch is checked out as it is.` : "Choose a folder containing a git repository first.",
      actions: [h(Button, { key: "c", variant: "subtle", disabled: working, onClick: onClose }, "Cancel"),
        repo
          ? h(Button, { key: "n", variant: "prominent", loading: working, disabled: !valid, onClick: go }, "Create")
          : h(Button, { key: "p", variant: "prominent", loading: pickingDir, onClick: pickRepoRoot }, "Choose folder…")],
    },
      repo && h("div", { className: "wtp-form", onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); void go(); } } },
        h("div", { className: "wtp-line" }, h("span", { className: "wtp-meta" }, "Repository"), h("span", { className: "wtp-grow" }),
          Menu && sortedRepos.length > 1
            ? h(Menu, { label: repo.name, align: "end", items: [
                ...sortedRepos.map((item) => ({ label: item.name, onSelect: () => { setRepo(item); setFolder(null); } })),
                { label: "Add another folder…", onSelect: () => void pickRepoRoot() },
              ] })
            : h("span", { className: "wtp-inline" }, h("span", null, repo.name), h("button", { type: "button", className: "wtp-link", onClick: () => void pickRepoRoot() }, "Add folder…"))),
        h(Field, { label: "Branch", error: error || undefined }, h(Input, { value: branch, onValueChange: (v) => { setBranch(v); setError(""); }, placeholder: "name/short-description" })),
        h(Field, { label: "Folder" },
          h("div", { className: "wtp-input-row" },
            h("div", { className: "wtp-grow" }, h(Input, { value: path, onValueChange: setFolder, placeholder: `${parent}/…` })),
            h(Button, { size: "sm", variant: "subtle", loading: pickingDir, onClick: browseDest }, "Browse…"))),
        app && h("div", { style: { marginTop: 14 } }, h(Switch, { checked: openAfter, onCheckedChange: setOpenAfter, label: `Open in ${app.name} when ready` }))));
  }

  function Cleanup({ rows, onClose }) {
    const safe = rows.filter((r) => r.ready).sort((a, b) => a.last - b.last);
    const stale = rows.filter((r) => r.stale && r.dirty === 0).sort((a, b) => a.last - b.last);
    const [picked, setPicked] = useState(() => new Set(safe.map((r) => r.wt.path)));
    const [keep, setKeep] = useState(settings().keepBranches);
    const [working, setWorking] = useState(false);
    const [failed, setFailed] = useState(null);
    const chosen = [...safe, ...stale].filter((r) => picked.has(r.wt.path));
    const frees = chosen.reduce((sum, r) => sum + (r.kb || 0), 0);
    const toggle = (path) => setPicked((old) => { const next = new Set(old); if (next.has(path)) next.delete(path); else next.add(path); return next; });
    const reason = (r) => r.wt.missing ? "Folder already deleted"
      : [r.pr ? (r.pr.state === "MERGED" ? "Merged" : `PR ${r.pr.state.toLowerCase()}`) : "No PR",
        r.when ? (r.when === "now" ? "just now" : `${r.when} ago`) : "",
        r.unpushed ? `${r.unpushed} unpushed` : r.pr?.state === "MERGED" ? "clean" : !r.wt.branch ? "detached, on a remote" : r.wt.known && r.wt.ahead === 0 ? "no new commits" : "pushed"].filter(Boolean).join(" · ");
    const go = async () => {
      setWorking(true);
      saved.settings = { ...saved.settings, keepBranches: keep }; save();
      const result = await remove(chosen, !keep);
      setWorking(false);
      if (result.length) setFailed(result); else onClose();
    };
    const all = (list, on) => setPicked((old) => { const next = new Set(old); for (const r of list) if (on) next.add(r.wt.path); else next.delete(r.wt.path); return next; });
    const item = (r) => h("div", { key: r.wt.path, className: "wtp-cand", role: "checkbox", tabIndex: 0, "aria-checked": picked.has(r.wt.path),
      onClick: () => toggle(r.wt.path), onKeyDown: (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); toggle(r.wt.path); } } },
      h("span", { className: "wtp-cb" }, picked.has(r.wt.path) && h(Icon, { name: "tabler-check", size: 13 })),
      h("span", { className: "wtp-cand-text" }, h("span", null, r.wt.name, h("span", { className: "wtp-meta" }, `  ${r.repo.name}`)), h("span", { className: "wtp-meta" }, reason(r))),
      h("span", { className: "wtp-c-size" }, size(r.kb)));
    const head = (label, list) => h("div", { className: "wtp-cand-head" }, h("h3", null, label), h("span", { className: "wtp-grow" }),
      h("button", { type: "button", className: "wtp-link", onClick: () => all(list, !list.every((r) => picked.has(r.wt.path))) }, list.every((r) => picked.has(r.wt.path)) ? "None" : "All"));
    return h(Dialog, {
      open: true, onOpenChange: (open) => { if (!open && !working) onClose(); }, title: "Clean up worktrees",
      description: failed ? "Git kept these, so nothing was lost." : "Only ones with nothing to lose are selected. Git refuses any with uncommitted files.",
      preventClose: working,
      actions: failed ? h(Button, { variant: "prominent", onClick: onClose }, "Done") : [
        h(Button, { key: "c", variant: "subtle", disabled: working, onClick: onClose }, "Cancel"),
        h(Button, { key: "r", variant: "destructive", loading: working, disabled: !chosen.length, onClick: go }, `Remove ${chosen.length}`)],
    },
      failed ? h("div", { className: "wtp-cands" }, failed.map((f) => h("div", { key: f.name, className: "wtp-cand-text", style: { padding: "6px 0" } }, h("span", null, f.name), h("span", { className: "wtp-meta" }, f.reason))))
        : h("div", null,
          h("div", { className: "wtp-cands" },
            safe.length > 0 && head("Safe", safe), safe.map(item),
            stale.length > 0 && head(`Stale · ${settings().staleDays}+ days`, stale), stale.map(item),
            !safe.length && !stale.length && h("p", { className: "wtp-meta" }, "Nothing to clean up.")),
          h("div", { className: "wtp-line", style: { marginTop: 12 } }, h(Switch, { checked: keep, onCheckedChange: setKeep, label: "Keep branches" }),
            h("span", { className: "wtp-grow" }), frees > 0 && h("span", { className: "wtp-meta" }, `Frees ${size(frees)}`))));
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
          h("span", null, "Mark stale after"),
          h("span", { className: "wtp-grow" }),
          h("div", { className: "wtp-seg", role: "group", "aria-label": "Stale threshold" },
            [7, 14, 30, 60].map((d) => h("button", { key: d, type: "button", "aria-pressed": Number(days) === d, onClick: () => setDays(String(d)) }, `${d}d`))),
          h("input", {
            type: "number",
            min: 1,
            max: 365,
            className: "wtp-input wtp-days",
            value: days,
            "aria-label": "Custom stale days",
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
  const recentLinks = () => Object.entries(saved.links)
    .map(([path, chats]) => ({ path, chat: primaryChat(chats) }))
    .filter((r) => r.chat)
    .sort((a, b) => b.chat.at - a.chat.at)
    .slice(0, 6);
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
          const label = nameCounts[base] > 1 && parts.length ? `${parts[parts.length - 1]}/${base}` : base;
          const agent = agentOf(chat.agent);
          const status = workOf(chat)?.state === "working" ? "Working" : ago(now - chat.at);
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
      const key = JSON.stringify(recent.map((r) => [r.path, r.chat.thread || "", ago(now - r.chat.at), workOf(r.chat)?.state, agentOf(r.chat.agent)?.picture]));
      if (key === rowsKey) return rowsCache;
      rowsKey = key;
      rowsCache = recent.map(({ path, chat }) => {
        const agent = agentOf(chat.agent);
        return {
          id: path,
          label: path.split("/").pop(),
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
.wtp h1{margin:0;font-size:1rem;font-weight:500}
.wtp h2{margin:0;font-size:1.25rem;font-weight:500;letter-spacing:-.01em;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp h3{margin:0 0 6px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp p{margin:0}
.wtp-meta{color:var(--text-metadata);font-size:.8125rem}
.wtp-grow{flex:1}
.wtp-i{display:inline-flex;width:1em;height:1em;flex:none}
.wtp-i svg{width:1em;height:1em;display:block}
.wtp-mono svg{fill:currentColor}
.wtp-inline{display:inline-flex;align-items:center;gap:8px}
.wtp-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,360px) minmax(0,1fr);align-items:center;gap:12px;padding:16px 20px 8px 24px;flex:none}
.wtp-head-left{display:flex;align-items:center;gap:8px;min-width:0}
.wtp-head-left .wtp-meta{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wtp-head-right{display:flex;align-items:center;justify-content:flex-end;gap:8px;min-width:0}
.wtp-busy{display:inline-flex;align-items:center;gap:6px;margin-right:4px}
.wtp-spin{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--text-metadata);border-right-color:transparent;animation:wtp-spin .9s linear infinite}
@keyframes wtp-spin{to{transform:rotate(360deg)}}
.wtp-ib{width:32px;height:32px;border-radius:999px;border:0;background:transparent;color:var(--text-subtle);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-ib:hover:not(:disabled){background:var(--affordance-selected);color:var(--text-standard)}
.wtp-ib-danger:hover:not(:disabled){color:var(--text-danger)}
.wtp-ib:disabled{color:var(--text-unavailable);cursor:default}
.wtp-bar{display:flex;align-items:center;gap:8px;padding:0 20px 8px;flex:none;flex-wrap:wrap}
.wtp-chips{display:flex;gap:2px}
.wtp-chip{border:0;background:none;height:30px;padding:0 12px;border-radius:999px;color:var(--text-subtle);cursor:pointer;font:inherit;font-size:.8125rem;display:inline-flex;gap:6px;align-items:center}
.wtp-chip:hover{background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-chip span{color:var(--text-metadata)}
.wtp-chip[aria-selected=true]{background:var(--affordance-selected);color:var(--text-standard);font-weight:500}
.wtp-seg{display:inline-flex;background:var(--surface-inset);border-radius:999px;padding:2px}
.wtp-seg button{border:0;background:none;height:26px;padding:0 10px;border-radius:999px;color:var(--text-subtle);cursor:pointer;font:inherit;font-size:.8125rem}
.wtp-seg button[aria-pressed=true]{background:var(--surface-panel);color:var(--text-standard);font-weight:500;box-shadow:0 0 0 1px var(--border-standard)}
.wtp-search{display:flex;align-items:center;gap:8px;width:100%;max-width:360px;justify-self:center;height:34px;padding:0 8px 0 12px;border-radius:999px;background:var(--surface-inset);border:1px solid var(--border-standard);color:var(--text-metadata);transition:border-color .12s,background .12s}
.wtp-search:focus-within{background:var(--surface-panel);border-color:var(--border-focus,var(--text-standard));color:var(--text-standard)}
.wtp-search-input{flex:1;min-width:0;border:0;background:transparent;color:var(--text-standard);font:inherit;font-size:.8125rem;outline:none;padding:0;height:100%}
.wtp-search-input::placeholder{color:var(--text-metadata)}
.wtp-search-clear{width:22px;height:22px;border-radius:999px;border:0;background:transparent;color:var(--text-metadata);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-search-clear:hover{background:var(--affordance-selected);color:var(--text-standard)}
.wtp-search-key{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;line-height:1;padding:3px 6px;border-radius:6px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-metadata);flex:none;pointer-events:none}
.wtp-search:focus-within .wtp-search-key{opacity:0}
@container (max-width:1020px){
  .wtp-head{grid-template-columns:minmax(0,1fr) auto;row-gap:10px}
  .wtp-head-left{grid-column:1;grid-row:1}
  .wtp-head-right{grid-column:2;grid-row:1}
  .wtp-search{grid-column:1 / -1;grid-row:2;max-width:440px}
}
.wtp-body{flex:1;min-height:0;display:flex}
.wtp-list{flex:1;min-width:0;overflow:auto;padding:0 12px 24px;outline:none}
.wtp-empty{color:var(--text-metadata);padding:28px 12px;display:flex;flex-direction:column;gap:12px;align-items:flex-start}
.wtp-cols{display:flex;align-items:center;gap:14px;padding:4px 12px 4px 40px;position:sticky;top:0;background:var(--surface-panel);z-index:2;font-size:.75rem;color:var(--text-metadata);border-bottom:1px solid var(--border-standard)}
.wtp-group{display:flex;align-items:center;gap:6px;padding:14px 8px 4px 4px;cursor:grab;user-select:none;touch-action:none}
.wtp-grip{color:var(--text-unavailable);font-size:.6875rem;letter-spacing:-2px;width:12px;opacity:0;transition:opacity .15s}
.wtp-group:hover .wtp-grip{opacity:1}
.wtp-group-toggle{display:inline-flex;align-items:center;gap:6px;border:0;background:none;font:inherit;font-size:.8125rem;font-weight:500;color:var(--text-standard);cursor:pointer;padding:2px 6px 2px 4px;border-radius:8px}
.wtp-group-toggle:hover{background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-drop{box-shadow:inset 0 2px 0 var(--text-categorical-blue)}
.wtp-dragging{opacity:.45}
.wtp-dragging .wtp-group{cursor:grabbing}
.wtp-bucket{display:flex;gap:8px;padding:16px 12px 4px 40px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp-bucket span{font-weight:400}
.wtp-more{display:block;margin:2px 0 0 22px;border:0;background:none;font:inherit;font-size:.8125rem;color:var(--text-subtle);cursor:pointer;padding:6px 12px;border-radius:999px}
.wtp-more:hover{background:var(--affordance-sidebar-hover,var(--surface-inset));color:var(--text-standard)}
.wtp-row{display:flex;align-items:center;gap:14px;height:46px;padding:0 12px;border-radius:var(--radius-row,16px);cursor:default;position:relative;outline:none}
.wtp-row:hover{background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-row:focus-visible{box-shadow:inset 0 0 0 2px var(--border-focus,var(--text-standard))}
.wtp-row[aria-selected=true]{background:var(--affordance-selected)}
.wtp-c-name{flex:1 1 280px;min-width:0}
.wtp-c-chat{flex:0 1 230px;min-width:0;display:flex}
.wtp-c-status{flex:0 0 140px;color:var(--text-subtle);font-size:.8125rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wtp-cols .wtp-c-status{color:inherit}
.wtp-row[data-state=attention] .wtp-c-status,.wtp-row[data-state=error] .wtp-c-status{color:var(--text-danger)}
.wtp-c-time{flex:0 0 52px;text-align:right;color:var(--text-subtle);font-size:.8125rem;font-variant-numeric:tabular-nums}
.wtp-cols .wtp-c-time{color:inherit}
.wtp-cols .wtp-c-name{display:flex;justify-content:flex-start;flex:1 1 280px}
.wtp-c-size{flex:0 0 64px;text-align:right;color:var(--text-metadata);font-size:.8125rem;font-variant-numeric:tabular-nums}
.wtp-name{display:flex;flex-direction:column;justify-content:center;line-height:1.25}
.wtp-name-line{display:flex;align-items:center;gap:6px;min-width:0}
.wtp-name b{flex:0 1 auto;min-width:0;font-weight:400;color:var(--text-standard);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wtp-tool{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none;color:var(--text-standard)}
.wtp-tool svg,.wtp-tool img{width:14px;height:14px;display:block}
.wtp-tool img{object-fit:cover}
.wtp-tool-ring{border-radius:3.5px;overflow:hidden;box-shadow:0 0 0 .5px rgba(255,255,255,.28)}
.wtp-row[data-state=working] .wtp-name b{font-weight:500}
.wtp-row[data-state=stale] .wtp-name b,.wtp-row[data-state=missing] .wtp-name b,.wtp-row[data-state=stale] .wtp-tool,.wtp-row[data-state=missing] .wtp-tool{color:var(--text-metadata)}
.wtp-branch{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-metadata);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.wtp-chat{display:inline-flex;align-items:center;gap:8px;max-width:100%;border:0;background:none;font:inherit;font-size:.8125rem;color:var(--text-subtle);padding:3px 10px 3px 3px;border-radius:999px;cursor:pointer;min-width:0}
.wtp-chat>span:nth-child(2){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-chat:hover{background:var(--surface-panel);color:var(--text-standard);box-shadow:0 0 0 1px var(--border-standard)}
.wtp-pr{flex:0 0 18px;display:inline-grid;place-items:center}
.wtp-sort{border:0;background:none;font:inherit;color:inherit;padding:2px 0;cursor:pointer;display:inline-flex;align-items:center;gap:4px;border-radius:6px}
.wtp-sort.wtp-c-time,.wtp-sort.wtp-c-size{justify-content:flex-end}
.wtp-sort:hover,.wtp-sort[aria-sort=ascending],.wtp-sort[aria-sort=descending]{color:var(--text-standard)}
.wtp-checking{color:var(--text-unavailable)}
.wtp-lead{position:relative;width:18px;height:18px;flex:none;display:grid;place-items:center;margin-right:-4px}
.wtp-rowcb{position:absolute;inset:0;width:18px;height:18px;opacity:0;cursor:pointer;background:var(--surface-panel)}
.wtp-row:hover .wtp-rowcb,.wtp-picking .wtp-rowcb,.wtp-picked .wtp-rowcb{opacity:1}
.wtp-row:hover .wtp-dot,.wtp-picking .wtp-dot,.wtp-picked .wtp-dot{visibility:hidden}
.wtp-picked .wtp-rowcb{background:var(--text-standard);color:var(--surface-panel);box-shadow:none}
.wtp-picked{background:color-mix(in srgb,var(--affordance-selected) 70%,transparent)}
.wtp-selbar{position:sticky;bottom:12px;margin:12px auto 0;width:fit-content;min-width:340px;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 16px;border-radius:999px;background:var(--surface-inverse);color:var(--text-inverse);font-size:.8125rem;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:3}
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
.wtp-acts{position:absolute;right:10px;top:0;bottom:0;display:flex;align-items:center;gap:2px;opacity:0;pointer-events:none}
.wtp-hasacts:hover .wtp-acts,.wtp-hasacts:focus-within .wtp-acts{opacity:1;pointer-events:auto}
.wtp-hasacts:hover .wtp-c-status,.wtp-hasacts:hover .wtp-c-time,.wtp-hasacts:hover .wtp-pr,.wtp-hasacts:hover .wtp-c-size,
.wtp-hasacts:focus-within .wtp-c-status,.wtp-hasacts:focus-within .wtp-c-time,.wtp-hasacts:focus-within .wtp-pr,.wtp-hasacts:focus-within .wtp-c-size{visibility:hidden}
.wtp-dot{width:8px;height:8px;border-radius:50%;flex:none;background:var(--text-unavailable);display:inline-block}
.wtp-dot[data-state=working]{background:var(--status-online,var(--text-success));box-shadow:0 0 0 3px color-mix(in srgb,var(--status-online,var(--text-success)) 22%,transparent)}
.wtp-dot[data-state=error],.wtp-dot[data-state=attention]{background:var(--text-danger)}
.wtp-dot[data-state=dirty]{background:var(--text-categorical-purple)}
.wtp-dot[data-state=open]{background:var(--text-success)}
.wtp-dot[data-state=ready]{background:transparent;box-shadow:inset 0 0 0 1.5px var(--text-categorical-blue)}
.wtp-dot[data-state=missing]{background:transparent;box-shadow:inset 0 0 0 1.5px var(--text-danger)}
.wtp-av{border-radius:32%;flex:none;display:inline-grid;place-items:center;position:relative;background:var(--surface-inset);color:var(--text-subtle);font-size:.6875rem;font-weight:500}
.wtp-av img{width:100%;height:100%;border-radius:32%;object-fit:cover;display:block}
.wtp-av-live{position:absolute;right:-2px;bottom:-2px;width:8px;height:8px;border-radius:50%;background:var(--status-online,var(--text-success));box-shadow:0 0 0 2px var(--surface-panel)}
.wtp-av:hover::after{content:attr(data-name);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:var(--surface-inverse);color:var(--text-inverse);font-size:.75rem;line-height:1;padding:6px 9px;border-radius:10px;white-space:nowrap;z-index:5;font-weight:400;pointer-events:none}
.wtp-detail{width:420px;max-width:46%;flex:none;margin:0 12px 12px 0;padding:20px 22px;background:var(--surface-inset);border-radius:22px;overflow:auto}
.wtp-detail section{margin-top:20px}
.wtp-dh{display:flex;align-items:center;gap:4px;margin-bottom:2px}
.wtp-copyline{display:flex;align-items:center;gap:6px;max-width:100%;border:0;background:none;padding:2px 6px;margin-left:-6px;border-radius:8px;color:var(--text-metadata);cursor:pointer;font:inherit}
.wtp-copyline:hover:not(:disabled){background:var(--affordance-selected);color:var(--text-standard)}
.wtp-copyline:disabled{cursor:default}
.wtp-copyline .wtp-i:last-child{opacity:0}
.wtp-copyline:hover .wtp-i:last-child{opacity:1}
.wtp-facts{display:flex;gap:14px;margin-top:10px;color:var(--text-subtle);font-size:.8125rem;flex-wrap:wrap}
.wtp-facts>span{display:inline-flex;gap:6px;align-items:center}
.wtp-open{display:flex;gap:6px;margin-top:16px;align-items:center;flex-wrap:wrap}
.wtp-card{display:flex;align-items:center;gap:10px;width:100%;border:0;background:var(--surface-panel);border-radius:14px;padding:8px 12px 8px 10px;margin-bottom:6px;font:inherit;color:inherit;text-align:left;cursor:pointer}
.wtp-card:hover{box-shadow:0 0 0 1px var(--border-prominent,var(--border-standard))}
.wtp-chat-foot{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.wtp-detail .wtp-btn.wtp-subtle{background:var(--surface-panel);box-shadow:inset 0 0 0 1px var(--border-standard)}
.wtp-card>.wtp-i:last-child{color:var(--text-metadata)}
.wtp-card-text{flex:1;min-width:0;display:flex;flex-direction:column}
.wtp-card-text>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-files{display:flex;flex-direction:column;gap:2px}
.wtp-file{display:flex;gap:8px;align-items:center;min-width:0}
.wtp-code{flex:0 0 18px;font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-categorical-purple)}
.wtp-code[data-code="?"],.wtp-code[data-code=A]{color:var(--text-success)}
.wtp-code[data-code=D]{color:var(--text-danger)}
.wtp-commit{display:flex;gap:10px;align-items:baseline;padding:3px 0}
.wtp-commit-subject{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-line{display:flex;align-items:center;gap:8px;min-height:36px}
.wtp-note{margin:10px 0 0;color:var(--text-danger);font-size:.8125rem}
.wtp-keys{margin:20px 0 0;color:var(--text-unavailable);font-size:.75rem}
.wtp-form{margin-top:4px}
.wtp-cands{max-height:46vh;overflow:auto}
.wtp-cands h3{margin:0;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp-cand-head{display:flex;align-items:center;margin-top:12px}
.wtp-link{border:0;background:none;font:inherit;font-size:.75rem;color:var(--text-subtle);cursor:pointer;padding:2px 6px;border-radius:6px}
.wtp-link:hover{color:var(--text-standard);background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-cand{display:flex;gap:12px;align-items:center;padding:6px 8px;border-radius:var(--radius-row,16px);cursor:pointer;outline:none}
.wtp-cand:hover,.wtp-cand:focus-visible{background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-cand-text{flex:1;min-width:0;display:flex;flex-direction:column}
.wtp-cb{width:18px;height:18px;border-radius:6px;box-shadow:inset 0 0 0 1.5px var(--border-prominent,var(--text-metadata));flex:none;display:grid;place-items:center}
.wtp-cand[aria-checked=true] .wtp-cb{background:var(--text-standard);color:var(--surface-panel);box-shadow:none}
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
.wtp-handoff-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border-standard);background:var(--surface-inset);color:var(--text-subtle);font:inherit;font-size:.75rem;padding:3px 10px;border-radius:999px;cursor:pointer;opacity:.75;transition:opacity .12s,background .12s,color .12s}
.wtp-row:hover .wtp-handoff-pill,.wtp-row[aria-selected=true] .wtp-handoff-pill,.wtp-handoff-pill:hover{opacity:1}
.wtp-handoff-pill:hover{background:var(--surface-panel);color:var(--text-standard);border-color:var(--border-prominent,var(--border-standard))}
.wtp-handoff-ic{width:28px;height:28px;border-radius:32%;flex:none;display:grid;place-items:center;background:var(--surface-inset);color:var(--text-standard)}
.wtp-handoff{max-height:68vh;overflow:auto;display:flex;flex-direction:column;gap:12px;padding-right:2px}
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
.wtp-update-pill{height:30px;border:1px solid color-mix(in srgb,var(--text-categorical-blue) 35%,var(--border-standard));background:color-mix(in srgb,var(--text-categorical-blue) 12%,var(--surface-panel));color:var(--text-standard);border-radius:999px;padding:0 11px 0 9px;font:inherit;font-size:.8125rem;font-weight:500;display:inline-flex;align-items:center;gap:6px;cursor:pointer;flex:none}
.wtp-update-pill:hover:not(:disabled){background:color-mix(in srgb,var(--text-categorical-blue) 20%,var(--surface-panel))}
.wtp-update-pill:disabled{opacity:.6;cursor:default}
.wtp-update-dot{width:7px;height:7px;border-radius:50%;background:var(--text-categorical-blue);flex:none}
`;
