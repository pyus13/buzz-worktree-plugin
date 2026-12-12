# Worktrees helper. Buzz runs it as `sh -c <this> wt <command> <args...>`.
# Starting a process is slow on some machines, so discovery reads git's own files
# with shell built-ins, and the commands that need git take many paths at once.
# Nothing here writes to a repository except remove, push, prune and free.
cmd=$1
shift

OS=$(uname -s)

# Background work runs at the lowest priority so it never competes with the app.
background() { [ "$OS" = Darwin ] && /usr/sbin/taskpolicy -b -p $$ >/dev/null 2>&1; renice 19 $$ >/dev/null 2>&1; }

expand() { case "$1" in "~") printf '%s' "$HOME" ;; "~/"*) printf '%s/%s' "$HOME" "${1#\~/}" ;; *) printf '%s' "$1" ;; esac; }
TAB=$(printf '\t')

first_line() { IFS= read -r line < "$1" 2>/dev/null && printf '%s' "$line"; }

case "$cmd" in
scan)
  # F <root> <exists: 1|0>
  # R <common> <main> <default-ref>   (repo with worktrees)
  # G <common> <main> <default-ref>   (git repo without worktrees yet)
  # W <common> <path> <branch> <detached-sha> <flags: locked,prunable> <admin-dir>
  # M <mtime> <file>   (index and HEAD of every worktree, from one stat)
  seen=' '
  files=''
  for raw in "$@"; do
    r=$(expand "$raw")
    if [ -d "$r" ]; then
      printf 'F\t%s\t1\n' "$raw"
    else
      printf 'F\t%s\t0\n' "$raw"
      continue
    fi
    for d in "$r" "$r"/*; do
      if [ -d "$d/.git" ]; then
        c="$d/.git"
      elif [ -f "$d/.git" ]; then
        g=$(first_line "$d/.git"); g=${g#gitdir: }
        case "$g" in */worktrees/*) c=${g%/worktrees/*} ;; *) continue ;; esac
      else
        continue
      fi
      case "$seen" in *" $c "*) continue ;; esac
      seen="$seen$c "
      def=''
      h=$(first_line "$c/refs/remotes/origin/HEAD")
      case "$h" in "ref: refs/remotes/"*) def=${h#ref: refs/remotes/} ;; esac
      if [ ! -d "$c/worktrees" ]; then
        printf 'G\t%s\t%s\t%s\n' "$c" "${c%/.git}" "$def"
        continue
      fi
      printf 'R\t%s\t%s\t%s\n' "$c" "${c%/.git}" "$def"
      for w in "$c"/worktrees/*; do
        [ -d "$w" ] || continue
        gd=$(first_line "$w/gitdir")
        p=${gd%/.git}
        flags=''
        [ -e "$w/locked" ] && flags="locked"
        [ -e "$gd" ] || flags="$flags,prunable"
        head=$(first_line "$w/HEAD")
        case "$head" in
          "ref: refs/heads/"*) br=${head#ref: refs/heads/}; sha='' ;;
          *) br=''; sha=$head ;;
        esac
        printf 'W\t%s\t%s\t%s\t%s\t%s\t%s\n' "$c" "$p" "$br" "$sha" "$flags" "$w"
        [ -e "$w/index" ] && files="$files
$w/index"
        files="$files
$w/HEAD"
      done
    done
  done
  if [ -n "$files" ]; then
    if [ "$OS" = Darwin ]; then
      printf '%s\n' "$files" | sed '/^$/d' | tr '\n' '\0' | xargs -0 stat -f 'M	%m	%N' 2>/dev/null
    else
      printf '%s\n' "$files" | sed '/^$/d' | tr '\n' '\0' | xargs -0 stat -c 'M	%Y	%n' 2>/dev/null
    fi
  fi
  ;;
discover)
  # Finds folders under $HOME that hold git repos and counts their worktrees.
  # Emits D <folder> <worktree-count>
  background
  find "$HOME" -maxdepth 4 \( \
    -path "$HOME/Library" -o -path "$HOME/Applications" -o -path "$HOME/Movies" \
    -o -path "$HOME/Music" -o -path "$HOME/Pictures" -o -path "$HOME/Public" \
    -o -path "$HOME/Downloads" -o -path "$HOME/fvm" \
    -o -name node_modules -o -name build -o -name target -o -name Pods -o -name DerivedData \
    -o \( -name '.*' ! -name .git ! -path "$HOME/.buzz" \) \
  \) -prune -o -name .git -prune -print 2>/dev/null | while IFS= read -r g; do
    [ -d "$g" ] || continue
    repo=${g%/.git}
    parent=${repo%/*}
    [ "$parent" = "$HOME" ] && parent="$repo"
    wtc=0
    if [ -d "$g/worktrees" ]; then
      for w in "$g"/worktrees/*; do [ -d "$w" ] && wtc=$((wtc + 1)); done
    fi
    printf 'D\t%s\t%s\n' "$parent" "$wtc"
  done
  ;;
pick-folder)
  # Native OS folder picker. First arg: "single" or "multi" (default), second arg: prompt.
  mode=${1:-multi}
  prompt=${2:-Choose a folder}
  if [ "$OS" = Darwin ]; then
    if [ "$mode" = single ]; then
      osascript -e 'on run argv' -e 'try' -e 'return POSIX path of (choose folder with prompt (item 1 of argv))' -e 'on error' -e 'return ""' -e 'end try' -e 'end run' "$prompt" 2>/dev/null | sed 's#\(.\)/$#\1#'
    else
      osascript -e 'on run argv' -e 'try' -e 'set picked to choose folder with prompt (item 1 of argv) with multiple selections allowed' -e 'set out to ""' -e 'repeat with f in picked' -e 'set out to out & POSIX path of f & linefeed' -e 'end repeat' -e 'return out' -e 'on error' -e 'return ""' -e 'end try' -e 'end run' "$prompt" 2>/dev/null | sed 's#\(.\)/$#\1#'
    fi
  elif command -v zenity >/dev/null 2>&1; then
    if [ "$mode" = single ]; then
      zenity --file-selection --directory --title="$prompt" 2>/dev/null || true
    else
      zenity --file-selection --directory --multiple --separator='
' --title="$prompt" 2>/dev/null || true
    fi
  elif command -v kdialog >/dev/null 2>&1; then
    kdialog --getexistingdirectory "$HOME" --title "$prompt" 2>/dev/null || true
  else
    exit 6
  fi
  ;;
branches)
  # B <branch> <commit-time> <upstream> <track> <ahead behind vs default>
  # Only the branches named after the first two arguments, so big repos stay quick.
  c=$1 def=$2
  shift 2
  background
  if [ -z "$def" ]; then
    for b in main master develop trunk; do
      if git --git-dir="$c" rev-parse -q --verify "refs/remotes/origin/$b" >/dev/null 2>&1; then def="origin/$b"; break; fi
    done
  fi
  printf 'D\t%s\n' "$def"
  if [ -n "$def" ]; then
    git --git-dir="$c" for-each-ref --format="B%09%(refname:short)%09%(committerdate:unix)%09%(upstream:short)%09%(upstream:track,nobracket)%09%(ahead-behind:$def)" $(for b in "$@"; do printf 'refs/heads/%s ' "$b"; done) 2>/dev/null
  else
    git --git-dir="$c" for-each-ref --format='B%09%(refname:short)%09%(committerdate:unix)%09%(upstream:short)%09%(upstream:track,nobracket)%09' $(for b in "$@"; do printf 'refs/heads/%s ' "$b"; done) 2>/dev/null
  fi
  ;;
status)
  # S <changed-file-count> <commits-on-no-remote, detached only> <newest change time> <path>
  # A path given as d:/path is a detached HEAD, which has no branch to compare.
  background
  for a in "$@"; do
    p=${a#d:}
    n='' u='' m=''
    if o=$(git --no-optional-locks -C "$p" status --porcelain=v1 --untracked-files=normal 2>/dev/null); then
      if [ -n "$o" ]; then
        n=$(printf '%s\n' "$o" | wc -l | tr -d ' ')
        if [ "$OS" = Darwin ]; then
          m=$(cd "$p" && printf '%s\n' "$o" | cut -c4- | sed 's/.* -> //; s/^"//; s/"$//; s#/$##' | head -200 | tr '\n' '\0' | xargs -0 stat -f %m 2>/dev/null | sort -n | tail -1)
        else
          m=$(cd "$p" && printf '%s\n' "$o" | cut -c4- | sed 's/.* -> //; s/^"//; s/"$//; s#/$##' | head -200 | tr '\n' '\0' | xargs -0 stat -c %Y 2>/dev/null | sort -n | tail -1)
        fi
      else
        n=0
      fi
      [ "$a" != "$p" ] && u=$(git -C "$p" rev-list --count HEAD --not --remotes 2>/dev/null)
    fi
    printf 'S\t%s\t%s\t%s\t%s\n' "$n" "$u" "$m" "$p"
  done
  ;;
size)
  # <kb> <path>
  background
  du -sk "$@" 2>/dev/null
  ;;
build)
  # Ignored build and dependency folders inside a worktree, with their KB.
  cd "$1" || exit 3
  background
  find . -maxdepth 4 -type d \( -name node_modules -o -name build -o -name .gradle -o -name target \
    -o -name .dart_tool -o -name Pods -o -name .next -o -name dist -o -name DerivedData \) -prune -print 2>/dev/null > /tmp/.buzz-worktrees-build.$$
  if [ -s /tmp/.buzz-worktrees-build.$$ ]; then
    git check-ignore --stdin < /tmp/.buzz-worktrees-build.$$ 2>/dev/null | tr '\n' '\0' | xargs -0 du -sk 2>/dev/null
  fi
  rm -f /tmp/.buzz-worktrees-build.$$
  ;;
free)
  # Deletes only git-ignored folders inside the worktree, given as ./paths.
  cd "$1" || exit 3
  shift
  for p in "$@"; do
    case "$p" in ./*) ;; *) exit 2 ;; esac
    case "$p" in *..*) exit 2 ;; esac
    git check-ignore -q "$p" || exit 4
  done
  rm -rf -- "$@"
  ;;
apps)
  if [ "$OS" = Darwin ]; then
    for a in /Applications/*.app /Applications/*/*.app "$HOME"/Applications/*.app "$HOME"/Applications/*/*.app /System/Applications/Utilities/Terminal.app; do
      [ -d "$a" ] || continue
      b=$(plutil -extract CFBundleIdentifier raw -o - "$a/Contents/Info.plist" 2>/dev/null)
      printf '%s\t%s\n' "$a" "$b"
    done
  else
    for b in code cursor zed windsurf subl idea studio ghostty kitty wezterm alacritty; do
      command -v "$b" >/dev/null 2>&1 && printf '%s\n' "$b"
    done
  fi
  true
  ;;
app-icon)
  # app-icon <cached-mtime> <app1> [app2...]: extracts a 42px PNG icon from a macOS .app bundle.
  [ "$OS" = Darwin ] || exit 0
  want=$1; shift
  for raw in "$@"; do
    a=$(expand "$raw")
    [ -d "$a" ] || continue
    mt=$(stat -f %m "$a/Contents/Info.plist" 2>/dev/null || stat -f %m "$a" 2>/dev/null)
    if [ -n "$mt" ] && [ "$mt" = "$want" ]; then printf 'M\t%s\n' "$mt"; exit 0; fi
    ic=$(defaults read "$a/Contents/Info" CFBundleIconFile 2>/dev/null)
    case "$ic" in *.icns) ;; ?*) ic="$ic.icns" ;; esac
    f="$a/Contents/Resources/$ic"
    if [ ! -f "$f" ]; then
      f=''
      for c in "$a"/Contents/Resources/*.icns; do [ -f "$c" ] && { f=$c; break; }; done
    fi
    [ -f "$f" ] || exit 0
    t="/tmp/.buzz-wt-ic.$$.png"
    if sips -s format png -Z 42 "$f" --out "$t" >/dev/null 2>&1 && [ -s "$t" ]; then
      printf 'I\t%s\t%s\n' "$mt" "$(base64 < "$t" | tr -d '\n\r')"
    fi
    rm -f "$t"
    exit 0
  done
  ;;
conductor-ids)
  # conductor-ids <cached-mtime>: maps ready Conductor workspace paths to deep-link IDs (read-only).
  [ "$OS" = Darwin ] || exit 0
  db="$HOME/Library/Application Support/com.conductor.app/conductor.db"
  [ -f "$db" ] && command -v sqlite3 >/dev/null 2>&1 || exit 0
  mt=$(stat -f %m "$db" "$db-wal" 2>/dev/null | sort -n | tail -1)
  if [ -n "$mt" ] && [ "$mt" = "$1" ]; then printf 'U\t%s\n' "$mt"; exit 0; fi
  printf 'M\t%s\n' "$mt"
  sqlite3 -readonly -noheader -separator "$TAB" -cmd '.timeout 500' "$db" "SELECT 'C', id, workspace_path FROM workspaces WHERE state = 'ready' AND COALESCE(DEPRECATED_archived, 0) = 0 AND id IS NOT NULL AND id != '' AND workspace_path IS NOT NULL AND workspace_path != '';" 2>/dev/null
  true
  ;;
detail)
  # Recent commits and changed files of one worktree.
  cd "$1" || exit 3
  echo '@@commits'
  git log -8 --format='%h%x09%ct%x09%an%x09%s' 2>/dev/null
  echo '@@changes'
  git --no-optional-locks status --porcelain=v1 --untracked-files=normal 2>/dev/null | head -60
  ;;
sessions)
  # F <state file name> <its JSON on one line>: which agent session belongs to which chat.
  d=$(expand "$1")
  set --
  for f in "$d"/buzz.claude-code.sessions.v1%3A* "$d"/local.claude-acp%2Fclaude-acp%2F* "$d"/buzz.codex.sessions.v*%3A*; do
    [ -f "$f" ] && set -- "$@" "$f"
  done
  [ $# -gt 0 ] && awk 'FNR == 1 { if (NR > 1) printf "\n"; n = FILENAME; sub(/.*\//, "", n); printf "F\t%s\t", n } { printf "%s", $0 } END { if (NR) printf "\n" }' "$@"
  true
  ;;
links)
  # stdin: worktree paths. Prints L <transcript> <worktree> <actions> for each
  # agent transcript whose agent acted in a worktree, then T <mtime> <transcript>.
  mode=$1
  shift
  background
  cache="$HOME/Library/Caches/pyus13.worktrees"
  mkdir -p "$cache" 2>/dev/null
  t="$cache/paths.$$"
  cat > "$t"
  for x in "$@"; do
    x=$(expand "$x")
    [ -e "$x" ] && find "$x" -type f \( -name '*.jsonl' -o -name '*.transcript.v*' \) -print0 2>/dev/null
  done | xargs -0 /usr/bin/perl -e '
    my ($pf, $of, $mode) = splice(@ARGV, 0, 3);
    open(P, "<", $pf) or exit 3; my %w; while (<P>) { chomp; $w{$_} = 1 if length } close P;
    my %off; if ($mode && open(O, "<", $of)) { while (<O>) { chomp; my ($n, $f) = split /\t/, $_, 2; $off{$f} = $n } close O }
    my $home = $ENV{HOME}; my %seen;
    for my $f (@ARGV) {
      my $size = -s $f; next unless defined $size; $seen{$f} = $size;
      my $from = $off{$f} // 0; $from = 0 if $from > $size; next if $from == $size;
      my $acp = index($f, ".transcript.v") >= 0;
      local $/ = $acp ? "\"type\":\"" : "\n";
      open(F, "<", $f) or next; seek(F, $from, 0) if $from; my %hit; my $th = "";
      while (<F>) {
        if (/(?:Thread root:\s*|"threadRootId":"|reply(?:\\?")?:\s*\\?")([0-9a-f]{64})/i) { $th = lc($1); }
        next if index($_, $home) < 0;
        if ($acp) { next if /^(?:system|prompt)"/ }
        else { next unless index($_, "\"role\":\"assistant\"") >= 0 || /"payload":\{"type":"(?:custom_tool_call|function_call|local_shell_call)",/ }
        my %line;
        while (m{\Q$home\E(/[A-Za-z0-9._~@+=/-]*)}g) {
          my $p = $home . $1;
          while (length $p > length $home) { if ($w{$p}) { $line{$p} = 1; last } $p =~ s{/[^/]*$}{} or last; }
        }
        next if keys %line > 3;
        $hit{"$_\t$th"}++ for keys %line;
      }
      close F;
      if (%hit) { my $m = (stat $f)[9]; for my $k (sort keys %hit) { my ($p, $t) = split /\t/, $k, 2; print "L\t$f\t$p\t$hit{$k}\t$t\n"; } print "T\t$m\t$f\n"; }
    }
    if (open(O, ">", "$of.tmp")) { print O "$seen{$_}\t$_\n" for keys %seen; close O; rename("$of.tmp", $of); }
  ' "$t" "$cache/transcript-offsets-v3.tsv" "$mode"
  rm -f "$t"
  ;;
open-app)
  if [ "$OS" = Darwin ]; then open -a "$1" ${2:+"$2"}; else "$1" ${2:+"$2"} >/dev/null 2>&1 & fi
  ;;
reveal)
  if [ "$OS" = Darwin ]; then open "$1"; else xdg-open "$1" >/dev/null 2>&1 & fi
  ;;
remove)
  # repo, worktree, branch, delete-branch (1 or 0). Never forces: git refuses
  # a worktree with uncommitted or untracked files.
  cd "$1" || exit 3
  if [ -d "$2" ]; then git worktree remove "$2" 2>&1 || exit 5; else git worktree prune 2>&1 || exit 5; fi
  if [ "$4" = 1 ] && [ -n "$3" ]; then git branch -d "$3" >/dev/null 2>&1 || echo 'branch-kept'; fi
  ;;
add)
  # repo, new folder, branch. A new branch starts from the freshly fetched
  # default branch and tracks nothing, so its commits count as unpushed.
  cd "$1" || exit 3
  p=$(expand "$2")
  [ -e "$p" ] && { echo "That folder already exists"; exit 5; }
  mkdir -p "$(dirname "$p")" || exit 5
  if git show-ref --verify --quiet "refs/heads/$3"; then
    git worktree add "$p" "$3" 2>&1 || exit 5
  else
    base=$(git symbolic-ref --short refs/remotes/origin/HEAD 2>/dev/null)
    [ -n "$base" ] && git fetch --quiet origin "${base#origin/}" >/dev/null 2>&1
    git worktree add --no-track -b "$3" "$p" $base 2>&1 || exit 5
  fi
  ;;
prune)
  cd "$1" || exit 3
  git worktree prune 2>&1
  ;;
push)
  cd "$1" || exit 3
  git push -u origin HEAD 2>&1
  ;;
prs)
  # One JSON list per GitHub remote, since a fork and its upstream both hold PRs.
  cd "$1" || exit 3
  command -v gh >/dev/null 2>&1 || exit 6
  background
  git remote -v 2>/dev/null | while read -r name url kind; do
    [ "$kind" = "(fetch)" ] || continue
    case "$url" in
      https://github.com/*) slug=${url#https://github.com/} ;;
      git@github.com:*) slug=${url#git@github.com:} ;;
      ssh://git@github.com/*) slug=${url#ssh://git@github.com/} ;;
      *) continue ;;
    esac
    slug=${slug%.git}
    o=$(gh pr list --repo "$slug" --state all --author @me --limit 300 --json number,state,headRefName,url,title,isDraft,reviewDecision 2>/dev/null </dev/null) || continue
    printf '%s\n' "$o"
    # K <pr url> <its checks' results>, only when there is an open PR to check.
    case "$o" in *'"state":"OPEN"'*)
      gh pr list --repo "$slug" --state open --author @me --limit 50 --json url,statusCheckRollup \
        --jq '.[] | "K\t" + .url + "\t" + ([.statusCheckRollup[]? | (if (.conclusion // "") != "" then .conclusion elif (.state // "") != "" then .state else (.status // "") end)] | join(","))' 2>/dev/null </dev/null ;;
    esac
  done
  ;;
*)
  exit 2
  ;;
esac
