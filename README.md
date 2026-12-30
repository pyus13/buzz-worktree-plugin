<p align="center">
  <img src="icon.png" width="88" alt="Worktrees icon">
</p>

<h1 align="center">Worktrees for Buzz</h1>

<p align="center">
  Find a Git worktree by project, task, branch, folder, pull request or Buzz conversation. Continue in your editor, hand off to a Buzz agent or review finished work.
</p>

<p align="center">
  <img src="assets/poster.png" width="760" alt="Worktrees plugin overview">
</p>

## Install in Buzz

1. Open **Buzz → Settings → Plugins → Manage plugins → Add → Git or GitHub repository**.
2. Enter:
   - **Repository:** `pyus13/buzz-worktree-plugin`
   - **Folder:** *(leave blank)*
3. Review the local helper access and click **Install**.
4. Open **Worktrees** and click **Choose folder…** or **Auto-detect** to scan your repositories.

## Find your work

Select **All** from **All projects** to see Buzz work and outside folders together, including older and finished branches. Use the two layout buttons beside the disk total.

- **By project** groups worktrees into columns that fit the window. Drag a project name or focus it and press **Alt + ↑ / ↓** to reorder it. Large groups can fold. Use **Show more** to expand one. Hover over a row or focus it with the keyboard for **Hand off** or a linked chat.
- **One list** shows every matching worktree in a single scrollable list. Click **Name**, **Project**, **Size** or **Activity** to sort. Click again to reverse the order. Use the filter button beside search for the same sort options when space is tight.

With 15 or more worktrees or six or more projects, **Automatic** opens the compact **Overview**. Each project gets a row before a second branch appears. Click a project name to see its other branches and use **Keep at top** for the projects you switch between most. Large projects have page controls below the list. Smaller workspaces keep the collapsible project list. Choose **Filters and sorting → Layout** to switch views at any size.

- **Recent** shows work from the last 10 days, plus active agents, detected processes and items that need attention. Change the window in **… → Folders & settings → Keep in Recent for**. An existing custom interval is preserved.
- **Needs you** finds agent errors, failing checks and open pull requests with approvals or requested changes. Approval alone does not establish mergeability.
- **Not in Buzz** shows recent work with no known chat link. Use **Hand off** directly on a worktree from another tool or a local folder.
- **Older** holds the remaining work, including finished branches. Moving out of Recent never deletes anything. Cleanup follows explicit search and filters across dates, independently of the activity tabs.

Press **/** to search all dates, including hidden branches. Inside a project, search stays in that project. Combine words like `compass offline` to match a project and task. Open **All projects** to broaden the search.

Activity is estimated from the worktree HEAD, commit dates, sampled local edits and linked session updates. A session can cover multiple tasks. The Git index alone never promotes work. Process detection only sees accessible working directories. Use **… → Refresh worktrees** to refresh cached file and chat checks.

Open a row to follow the linked Buzz conversations, copy the exact path or branch, check the PR and see recent changes. **Rename** changes the display name on this device. The default title uses a matching PR, a readable branch name or the folder. A tool name is inferred from the folder. A linked chat alone cannot establish who created the worktree.

Open the folder in a supported editor, terminal or the original tool. **Hand off** lets you review a prompt and choose a Buzz channel and agents before sending. When a linked worktree has unfinished changes, **Ask to wrap up** opens an editable request. Check the channel or thread before sending. The request leaves removal up to you.

Scanning, disk usage and transcript matching run locally. GitHub status uses the signed-in user's recent PRs through `gh`. Fetch and push contact your Git remote.

## Before removing a worktree

1. Open **Clean up** for finished work. Nothing starts selected. Choose individual candidates or **Select all**. A matching merged PR commit or an older commit included in the locally known default branch may qualify. For a clean unmerged worktree, choose **Review cleanup** on its row or select the specific rows first. Unmerged branches stay.
2. Review the paths. The plugin checks the repository, branch, commit, working files, Git operations, nested repositories and processes using a directory inside the worktree. The process check requires `lsof` and only sees processes visible to the current user. Close editors and stop background work first.
3. Confirm removal. The helper checks again before each removal. **Keep branches** starts on. You can turn it off for eligible merged branches. The helper verifies the commit against the local remote-tracking default branch before trying `git branch -d`.

For a missing folder, check for a moved worktree or a disconnected drive first. **Review Git record** targets only the selected registration and blocks staged changes. Manage recognized Conductor workspaces in Conductor.

Ignored files block removal except a root `local.properties` that matches a regular file in the main folder byte for byte. The confirmation calls out that copy before deleting it. Clearing ignored build folders is separate and permanent, including any local files inside them. Inspect their contents first.

The results page offers **Restore worktree** for every successful removal in the current batch. **Recently removed** keeps the last 30 records locally. Restore requires the original path to be free and the commit to be available. A retained branch must still point at that commit. If Worktrees deleted a merged branch, restore can recreate it there. Restore cannot recover ignored files or build folders.

## Screenshots

| Worktrees list | Hand off to Buzz |
|---|---|
| ![Worktrees list](assets/screenshots/1-worktrees.png) | ![Hand off to Buzz](assets/screenshots/3-hand-off.png) |

| Details & actions | Folders & settings |
|---|---|
| ![Details](assets/screenshots/2-detail.png) | ![Folders & settings](assets/screenshots/5-folders-and-settings.png) |

## Develop

```sh
node build.mjs          # builds manifest.json and plugin.js from src/ and icons-dl/
node test/rules.mjs     # unit tests for status derivation, PRs, scan & discovery
node test/links.mjs     # unit tests for agent session & transcript linking
node test/cleanup.mjs   # packaged helper checks in disposable Git repositories
```

`manifest.json` and `plugin.js` are committed at the repository root so GitHub installs work without a build step. Edit `src/`, not the generated files.

## License

[MIT](LICENSE). Bundled SVG icon attributions are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
