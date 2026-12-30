# Run on demand, then repeat the checks immediately before a destructive action.
# check/remove/restore <repository> <path> <branch> <oid> <merged-oid> <default-ref>
# free <repository> <path> <branch> <oid> <build directories...>
stop() { printf '%s\n' "$1"; exit 5; }
export LC_ALL=C GIT_OPTIONAL_LOCKS=0
if [ "$1" != restore ]; then
  cwd=$(lsof -nP -a -d cwd -Fn 2>/dev/null) || stop "Could not check for running processes."
  # In the C locale lsof escapes non-ASCII bytes and doubles literal backslashes.
  cwd=$(printf '%s\n' "$cwd" | /usr/bin/perl -ne '
    next unless m{^n/};
    s/\\\\|\\x([0-9a-fA-F]{2})/defined($1) ? chr(hex($1)) : "\\"/ge;
    print') || stop "Could not read process paths."
fi
# Return only matching worktree roots. Never send unrelated working directories to the page.
if [ "$1" = running ]; then
  { cat; printf '%s\n' "$cwd"; } | awk '
    /^\// { roots[$0] = 1 }
    /^n\// {
      dir = substr($0, 2)
      while (dir != "") {
        if (dir in roots) { print dir; delete roots[dir] }
        sub("/[^/]*$", "", dir)
      }
    }'
  exit $?
fi
action=$1 root=$2 path=$3 branch=$4 oid=$5
shift 5 || exit 2
cd -P "$root" || stop "Repository unavailable."
root=$PWD
if [ "$action" != restore ]; then
  running=$(printf '%s\n' "$cwd" | DIR="n$path" awk 'BEGIN {dir=ENVIRON["DIR"]} $0==dir || index($0,dir"/")==1 {n++} END {print n+0}') || stop "Could not count processes."
  if [ "$action" = inspect ]; then
    files=$(git -C "$path" status --porcelain=v1 --untracked-files=normal --ignored=matching --ignore-submodules=none) || stop "Could not verify files."
    printf 'CWD %s\n' "$running"
    printf '%s\n' "$files" | sed -n 's/^!! /ignored /p' | head -4
    exit 0
  fi
  [ "$running" = 0 ] || stop "A process is using this folder."
fi
[ -d .git ] && [ -n "$oid" ] || stop "Missing repository or commit."
[ "$(git rev-parse --verify --end-of-options "$oid^{commit}")" = "$oid" ] || stop "The commit has moved or is unavailable."
if [ -n "$branch" ]; then
  git check-ref-format "refs/heads/$branch" || stop "Invalid branch."
  head=$(git rev-parse -q --verify "refs/heads/$branch")
  if [ "$action" = restore ] && [ "$1" = recreate ] && [ -z "$head" ]; then
    [ ! -e "$path" ] && [ ! -L "$path" ] || stop "This path is already in use."
    git worktree add -b "$branch" -- "$path" "$oid" 2>&1 || stop "Git could not recreate this branch."
    exit 0
  fi
  [ "$head" = "$oid" ] || stop "The branch has moved. Refresh Worktrees."
elif [ "$action" != free ]; then
  git for-each-ref --contains="$oid" --count=1 --format='%(refname)' refs/heads refs/remotes | grep -q . || stop "Create a branch for this commit first."
fi
if [ "$action" = restore ]; then
  [ ! -e "$path" ] && [ ! -L "$path" ] || stop "This path is already in use."
  if [ -n "$branch" ]; then git worktree add -- "$path" "$branch" 2>&1
  else git worktree add --detach -- "$path" "$oid" 2>&1; fi || stop "Git could not restore this worktree."
  exit 0
fi
if [ "$1" = missing ]; then
  [ ! -e "$path" ] && [ ! -L "$path" ] || stop "Folder found. Refresh before clearing its record."
  admin=''
  for dir in "$root"/.git/worktrees/*; do
    [ "$(cat "$dir/gitdir")" = "$path/.git" ] || continue
    [ -z "$admin" ] || stop "Multiple records found."
    admin=$dir
  done
  [ -n "$admin" ] && [ ! -L "$admin" ] || stop "Git record unavailable."
  git --git-dir="$admin" diff --cached --quiet "$oid" -- || stop "The record has staged changes."
else
  cd -P "$path" || stop "Folder unavailable."
  [ "$PWD" = "$path" ] && [ -f .git ] && [ ! -L .git ] || stop "The worktree path changed."
  admin=$(git rev-parse --absolute-git-dir) || stop "Git metadata unavailable."
fi
case "$admin" in "$root"/.git/worktrees/*) ;; *) stop "The repository changed." ;; esac
[ "$(cat "$admin/gitdir")" = "$path/.git" ] || stop "Worktree registration changed."
[ ! -e "$admin/locked" ] || stop "Locked by Git."
expected=$oid
[ -z "$branch" ] || expected="ref: refs/heads/$branch"
[ "$(cat "$admin/HEAD")" = "$expected" ] || stop "The worktree changed."
for op in rebase-merge rebase-apply MERGE_HEAD CHERRY_PICK_HEAD REVERT_HEAD BISECT_START sequencer index.lock; do
  [ ! -e "$admin/$op" ] || stop "Finish the Git operation first."
done
# A nested worktree can be invisible to git status even with --ignored.
isolated() {
  # Bare repositories keep HEAD, objects and refs directly in their root.
  nested=$(find "$1" -mindepth "$2" \( -name .git -prune -o -name HEAD -exec sh -c '
    dir=${1%/*}
    [ -d "$dir/objects" ] && [ -d "$dir/refs" ]' sh {} \; \) -print) || stop "Some folders could not be inspected."
  [ -z "$nested" ] || stop "Contains another worktree or repository. Move it first."
}
if [ "$action" = free ]; then
  [ "$#" -gt 0 ] || exit 2
  for d in "$@"; do
    case "$d" in ./*) ;; *) exit 2 ;; esac
    case "$d" in *..*|*'/.git/'*) exit 2 ;; esac
    case "${d##*/}" in __BUILD_PATTERN__) ;; *) exit 2 ;; esac
    [ "$(cd -P "$d" && pwd)" = "$path/${d#./}" ] || stop "The build path changed."
    [ "$(git -C "$d" rev-parse --show-toplevel)" = "$path" ] || stop "The build folder belongs to another repository."
    git check-ignore -q -- "$d" || stop "This folder is no longer ignored."
    tracked=$(git --literal-pathspecs ls-files -- "$d") || stop "Could not check tracked files."
    [ -z "$tracked" ] || stop "This folder contains tracked files."
    isolated "$d" 1
  done
  git --literal-pathspecs clean -fdX -- "$@" 2>&1 || stop "Git could not clear the build folders."
  for d in "$@"; do [ ! -e "$d" ] || stop "Some files remain. Review the build folders."; done
  exit 0
fi
case "$action" in check|remove) ;; *) exit 2 ;; esac
if [ "$1" = missing ]; then
  if [ "$action" = check ]; then printf 'OK %s missing\n' "$oid"; exit 0; fi
  [ "$3" = missing ] && [ ! -e "$path" ] && [ ! -L "$path" ] || stop "Folder found. Refresh Worktrees."
  git worktree remove -- "$path" 2>&1 || stop "Git kept this record."
  exit 0
fi
same_default() {
  case "$1" in origin/*) ;; *) return 1 ;; esac
  [ "$(git symbolic-ref -q refs/remotes/origin/HEAD)" = "refs/remotes/$1" ]
}
if [ "$oid" != "$1" ] && [ "$1" != manual ]; then
  same_default "$2" || stop "Default branch changed or unavailable. Refresh Worktrees."
  git merge-base --is-ancestor "$oid" "refs/remotes/$2" || stop "Commit not found on the default branch."
fi
# Skip the root's own .git file.
isolated . 2
flags=$(git ls-files -v) || stop "Index unavailable."
if printf '%s\n' "$flags" | grep -q '^[a-zS] '; then stop "Git skips checks on some files."; fi
changes=$(git status --porcelain=v1 --untracked-files=normal --ignored=matching --ignore-submodules=none) || stop "Could not verify files."
copy=no
case "$changes" in
  '') ;;
  '!! local.properties')
    if [ ! -f local.properties ] || [ -L local.properties ] || [ ! -f "$root/local.properties" ] ||
      [ -L "$root/local.properties" ] || ! cmp -s local.properties "$root/local.properties"; then
      stop "Keep the local copy of local.properties."
    fi
    copy=yes ;;
  '!! '*) stop "Ignored files need review. $(printf '%s\n' "$changes" | head -1 | cut -c4-)" ;;
  *) stop "Commit or move local changes first." ;;
esac
if [ "$action" = check ]; then printf 'OK %s %s\n' "$oid" "$copy"; exit 0; fi
[ "$3" = "$copy" ] || stop "Ignored files changed. Review again."
cd "$root" || stop "Repository unavailable."
git worktree remove -- "$path" 2>&1 || stop "Git refused removal. Refresh and review the folder."
# Never delete the default branch, an unmerged commit, or a branch that moved.
if [ "$4" = delete ] && [ -n "$branch" ] && same_default "$2"; then
  if [ "$branch" != "${2#origin/}" ] && [ "$(git rev-parse --verify "refs/heads/$branch")" = "$oid" ] &&
     git merge-base --is-ancestor "$oid" "refs/remotes/$2" && git branch -d -- "$branch" >/dev/null 2>&1; then
    echo branch-deleted
  fi
fi
