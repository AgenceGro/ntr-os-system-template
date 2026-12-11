#!/usr/bin/env sh
# Pulls upstream improvements from the public NTR-OS System Template repository
# using safe 3-tier ownership rules (never overwrites your System application code).
#
# Usage:
#   ./scripts/sync-template.sh --check          # preview upstream commits & file tiers (read-only)
#   ./scripts/sync-template.sh                  # apply Tier 1 updates + stage Tier 2 diffs in .ntr-dev/template-sync/
#   ./scripts/sync-template.sh --mark-synced    # record upstream HEAD commit in .ntr-template.json after merging Tier 2
set -eu

REPO_ROOT="$(CDPATH='' cd -- "$(dirname -- "$0")/.." && pwd)"
META_FILE="${REPO_ROOT}/.ntr-template.json"
SYNC_DIR="${REPO_ROOT}/.ntr-dev/template-sync"

MODE="apply"
if [ "${1:-}" = "--check" ]; then
  MODE="check"
elif [ "${1:-}" = "--mark-synced" ]; then
  MODE="mark"
fi

if [ ! -f "$META_FILE" ]; then
  echo "ERROR: .ntr-template.json not found at $META_FILE" >&2
  exit 1
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "ERROR: python3 is required for sync-template.sh" >&2
  exit 1
fi

TEMPLATE_REPO="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["template_repo"])' "$META_FILE")"
TEMPLATE_BRANCH="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("branch","main"))' "$META_FILE")"
LAST_COMMIT="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("last_synced_commit",""))' "$META_FILE")"

if [ "$MODE" = "mark" ]; then
  UPSTREAM_SHA="${2:-}"
  if [ -z "$UPSTREAM_SHA" ] && [ -f "${SYNC_DIR}/upstream_sha.txt" ]; then
    UPSTREAM_SHA="$(cat "${SYNC_DIR}/upstream_sha.txt")"
  fi
  if [ -z "$UPSTREAM_SHA" ]; then
    echo "ERROR: no upstream SHA found. Run ./scripts/sync-template.sh first or pass a commit SHA." >&2
    exit 1
  fi
  python3 - "$META_FILE" "$UPSTREAM_SHA" <<'PY'
import datetime, json, sys
path, sha = sys.argv[1], sys.argv[2].strip()
with open(path, "r", encoding="utf-8") as f:
    data = json.load(f)
data["last_synced_commit"] = sha
data["last_synced_at"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
with open(path, "w", encoding="utf-8") as f:
    json.dump(data, f, indent=2)
    f.write("\n")
print(f"Updated .ntr-template.json -> last_synced_commit={sha}")
PY
  exit 0
fi

TMP_CLONE="$(mktemp -d)"
trap 'rm -rf "$TMP_CLONE"' EXIT

echo "Fetching upstream template: ${TEMPLATE_REPO} (branch=${TEMPLATE_BRANCH})..."
git clone --quiet --depth=50 --branch "$TEMPLATE_BRANCH" "$TEMPLATE_REPO" "$TMP_CLONE"
UPSTREAM_SHA="$(git -C "$TMP_CLONE" rev-parse HEAD)"

echo "Local last_synced_commit : ${LAST_COMMIT:-<initial>}"
echo "Upstream HEAD            : ${UPSTREAM_SHA}"

if [ -n "$LAST_COMMIT" ] && [ "$LAST_COMMIT" = "$UPSTREAM_SHA" ]; then
  echo "Already up to date with upstream template."
  exit 0
fi

if [ -n "$LAST_COMMIT" ] && git -C "$TMP_CLONE" cat-file -e "${LAST_COMMIT}^{commit}" 2>/dev/null; then
  echo ""
  echo "=== Upstream commits since ${LAST_COMMIT} ==="
  git -C "$TMP_CLONE" log --oneline "${LAST_COMMIT}..HEAD"
fi

mkdir -p "$SYNC_DIR"
printf '%s\n' "$UPSTREAM_SHA" > "${SYNC_DIR}/upstream_sha.txt"

python3 - "$REPO_ROOT" "$TMP_CLONE" "$META_FILE" "$SYNC_DIR" "$MODE" <<'PY'
import difflib, fnmatch, json, os, shutil, stat, sys

repo_root, upstream_root, meta_file, sync_dir, mode = sys.argv[1:6]
meta = json.load(open(meta_file, "r", encoding="utf-8"))
tier1 = meta.get("tier1_auto_update", [])
tier2 = meta.get("tier2_smart_merge", [])

def match_any(rel, patterns):
    for p in patterns:
        if p.endswith("/*"):
            if rel.startswith(p[:-1]):
                return True
        if fnmatch.fnmatch(rel, p) or rel == p:
            return True
    return False

upstream_files = []
for root, dirs, files in os.walk(upstream_root):
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules", ".ntr-dev")]
    for f in files:
        full = os.path.join(root, f)
        rel = os.path.relpath(full, upstream_root).replace(os.sep, "/")
        if rel == ".ntr-template.json":
            continue
        upstream_files.append(rel)
upstream_files.sort()

t1_changed, t2_changed, t3_changed = [], [], []
for rel in upstream_files:
    up_path = os.path.join(upstream_root, rel)
    loc_path = os.path.join(repo_root, rel)
    same = False
    if os.path.isfile(loc_path):
        with open(up_path, "rb") as a, open(loc_path, "rb") as b:
            same = a.read() == b.read()
    if same:
        continue
    if match_any(rel, tier1):
        t1_changed.append(rel)
    elif match_any(rel, tier2):
        t2_changed.append(rel)
    else:
        t3_changed.append(rel)

print(f"\nTier 1 (Platform-owned — safe auto-update): {len(t1_changed)} file(s)")
for rel in t1_changed:
    print(f"  [T1] {rel}")

print(f"\nTier 2 (Hybrid — smart merge needed): {len(t2_changed)} file(s)")
for rel in t2_changed:
    print(f"  [T2] {rel}")

print(f"\nTier 3 (App-owned — never overwritten): {len(t3_changed)} file(s)")
for rel in t3_changed[:20]:
    print(f"  [T3] {rel}")
if len(t3_changed) > 20:
    print(f"  ... and {len(t3_changed) - 20} more")

if mode == "check":
    print("\nDry-run check complete (no files modified). Run ./scripts/sync-template.sh to apply Tier 1 and stage Tier 2 diffs.")
    sys.exit(0)

# Apply Tier 1 directly
for rel in t1_changed:
    up_path = os.path.join(upstream_root, rel)
    loc_path = os.path.join(repo_root, rel)
    os.makedirs(os.path.dirname(loc_path), exist_ok=True)
    shutil.copy2(up_path, loc_path)
    st = os.stat(up_path)
    if st.st_mode & stat.S_IXUSR:
        os.chmod(loc_path, st.st_mode)

# Stage Tier 2 upstream copies + unified diffs for intelligent agent/human merge
up_stage = os.path.join(sync_dir, "upstream")
if os.path.exists(up_stage):
    shutil.rmtree(up_stage)
os.makedirs(up_stage, exist_ok=True)

diff_chunks = []
for rel in t2_changed:
    up_path = os.path.join(upstream_root, rel)
    loc_path = os.path.join(repo_root, rel)
    staged = os.path.join(up_stage, rel)
    os.makedirs(os.path.dirname(staged), exist_ok=True)
    shutil.copy2(up_path, staged)
    loc_lines = open(loc_path, "r", encoding="utf-8", errors="replace").readlines() if os.path.isfile(loc_path) else []
    up_lines = open(up_path, "r", encoding="utf-8", errors="replace").readlines()
    diff_chunks.extend(difflib.unified_diff(loc_lines, up_lines, fromfile=f"local/{rel}", tofile=f"upstream/{rel}"))

diff_file = os.path.join(sync_dir, "tier2.diff")
with open(diff_file, "w", encoding="utf-8") as f:
    f.writelines(diff_chunks)

t3_file = os.path.join(sync_dir, "tier3-summary.txt")
with open(t3_file, "w", encoding="utf-8") as f:
    for rel in t3_changed:
        f.write(rel + "\n")

print(f"\nApplied {len(t1_changed)} Tier 1 update(s).")
if t2_changed:
    print(f"Staged {len(t2_changed)} Tier 2 hybrid file(s) for intelligent merge:")
    print(f"  Diffs    : .ntr-dev/template-sync/tier2.diff")
    print(f"  Upstream : .ntr-dev/template-sync/upstream/")
    print("Review and merge Tier 2 changes (or ask your AI agent to merge them), then run:")
    print("  ./scripts/sync-template.sh --mark-synced")
else:
    print("No Tier 2 conflicts. Run ./scripts/sync-template.sh --mark-synced to update .ntr-template.json.")
PY
