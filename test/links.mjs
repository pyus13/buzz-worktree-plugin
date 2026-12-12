// How Buzz's agent state and transcripts map worktrees to chats. Run: node test/links.mjs
import { parseSessions, parseLinks, mergeLinks, primaryChat, selectSidebarPath } from "../plugin.js";

const pk = (c) => c.repeat(64);
const chat = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const sessions = parseSessions([
  `F\tbuzz.claude-code.sessions.v1%3A${pk("a")}\t${JSON.stringify({ [`${chat}/${pk("e")}`]: { id: "11111111-1111-1111-1111-111111111111", at: 1 } })}`,
  `F\tlocal.claude-acp%2Fclaude-acp%2F${pk("b")}\t${JSON.stringify({ v: 1, conversations: { [`${other}/x`]: { sessionId: "22222222-2222-2222-2222-222222222222" } } })}`,
  `F\tbuzz.codex.sessions.v20%3Ahttps%3A%2F%2Fexample.buzz.xyz%3A${pk("o")}%3A${pk("c")}\t${JSON.stringify({
    [JSON.stringify([chat, "channel"])]: { threadId: "33333333-3333-3333-3333-333333333333" },
    [JSON.stringify(["@community", "channel"])]: { threadId: "44444444-4444-4444-4444-444444444444" },
  })}`,
].join("\n"));

let failed = 0;
const check = (name, ok) => { console.log(ok ? "ok  " : "FAIL", name); if (!ok) failed++; };
check("Claude session maps to its chat, agent, and thread", sessions.claude["11111111-1111-1111-1111-111111111111"]?.channel === chat && sessions.claude["11111111-1111-1111-1111-111111111111"]?.agent === pk("a") && sessions.claude["11111111-1111-1111-1111-111111111111"]?.thread === pk("e"));
check("Claude (ACP) session maps to its chat", sessions.claude["22222222-2222-2222-2222-222222222222"]?.channel === other);
check("Codex thread keeps its community", sessions.codex["33333333-3333-3333-3333-333333333333"]?.origin === "https://example.buzz.xyz");
check("community-wide Codex session is not a chat", !sessions.codex["44444444-4444-4444-4444-444444444444"]);

const wt = "/Users/me/conductor/workspaces/app/cebu";
const links = parseLinks([
  `L\t/x/projects/-Users-me--buzz/11111111-1111-1111-1111-111111111111.jsonl\t${wt}\t40`,
  `L\t/x/codex/sessions/2026/01/01/rollout-2026-01-01T00-00-00-33333333-3333-3333-3333-333333333333.jsonl\t${wt}\t1`,
  `L\t/x/state/local.cursor-acp%2Fcursor-acp.transcript.v1%3A${pk("d")}%3A${other}%2F${pk("f")}\t${wt}\t9`,
  `L\t/x/state/local.antigravity-acp%2Fantigravity-acp.transcript.v1%3A${pk("e")}%3A${chat}\t${wt}\t12\t${pk("9")}`,
  `L\t/x/projects/-Users-me--buzz/unknown.jsonl\t${wt}\t99`,
  "T\t1796000000\t/x/projects/-Users-me--buzz/11111111-1111-1111-1111-111111111111.jsonl",
].join("\n"), sessions);
const list = links[wt] || [];
check("the chat that did the most work comes first", list[0]?.channel === chat && list[0]?.kind === "claude" && list[0]?.actions === 40);
check("Antigravity ACP transcript names its chat, harness, and per-turn thread", list.some((c) => c.kind === "antigravity" && c.channel === chat && c.agent === pk("e") && c.thread === pk("9")));
check("Cursor transcript names its chat and thread", list.some((c) => c.kind === "cursor" && c.channel === other && c.thread === pk("f")));
check("a chat that only touched it once drops out", !list.some((c) => c.kind === "codex"));
check("a transcript Buzz doesn't own is ignored", list.length === 3);
check("last activity comes from the transcript time", list[0]?.at === 1796000000);
check("primaryChat inherits a thread from another chat in the same channel", primaryChat([{ channel: chat, agent: pk("e") }, { channel: chat, agent: pk("a"), thread: pk("e") }])?.thread === pk("e"));
const sbItems = [
  { path: "/a", chat: { channel: chat, thread: pk("e") } },
  { path: "/b", chat: { channel: chat, thread: pk("e") } },
  { path: "/c", chat: { channel: chat } },
];
const threadTarget = { kind: "conversation", channelId: chat, messageId: pk("e"), threadRootId: pk("e") };
const chanTarget = { kind: "conversation", channelId: chat };
check("sidebar selects at most one row, preferring the clicked row when multiple share a thread",
  selectSidebarPath(sbItems, threadTarget) === "/a"
  && selectSidebarPath(sbItems, threadTarget, "/b") === "/b");
check("sidebar selects channel-scoped row only when viewing channel root",
  selectSidebarPath(sbItems, chanTarget) === "/c"
  && selectSidebarPath([{ path: "/c", chat: { channel: chat } }], threadTarget) === null);

const handoffLinks = {
  [wt]: [{ agent: pk("a"), channel: chat, thread: pk("e"), at: 1796000010, actions: 10, kind: "handoff" }],
  "/Users/me/code/other": [{ agent: pk("b"), channel: other, at: 1796000001, actions: 5, kind: "claude" }],
};
const afterFullScan = mergeLinks(handoffLinks, {}, false);
const afterReply = mergeLinks(afterFullScan, { [wt]: [{ agent: pk("a"), channel: chat, at: 1796000099, actions: 12, kind: "claude" }] }, false);
check("mergeLinks preserves handoff links across full rescans and upgrades them when the real transcript arrives",
  afterFullScan[wt]?.length === 1
  && afterFullScan[wt][0].kind === "handoff"
  && !afterFullScan["/Users/me/code/other"]
  && afterReply[wt]?.length === 1
  && afterReply[wt][0].kind === "claude"
  && afterReply[wt][0].thread === pk("e")
  && afterReply[wt][0].at === 1796000099);
process.exitCode = failed ? 1 : 0;
