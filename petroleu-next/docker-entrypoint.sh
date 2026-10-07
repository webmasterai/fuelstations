#!/bin/sh
set -e

# If running as root, fix storage volume permissions and step down to non-root node user
if [ "$(id -u)" = "0" ]; then
  chown -R node:node /app/storage 2>/dev/null || true
  exec su -s /bin/sh node "$0" "$@"
fi

# Persistent CMS storage lives under /app/storage (Coolify volume).
# Seed may initialize empty storage or fill *missing* files only.
# Existing runtime JSON always wins — never overwrite live CMS edits/users/inquiries.
# CMS_FORCE_RESEED=true only fills missing files (never users.json / inquiries.json).
# Optional ONE-SHOT additive merge never replaces existing rows.
DATA_DIR="${CMS_DATA_DIR:-/app/storage/data}"
SEED_DIR="${CMS_SEED_DIR:-/app/storage-seed}"
UPLOAD_DIR="${CMS_UPLOAD_DIR:-/app/storage/uploads}"
BACKUP_ROOT="${CMS_BACKUP_ROOT:-/app/storage/backups}"
MARKER_FILE="$BACKUP_ROOT/.merge-seed-additive-done"

# --- Fail closed: JWT/session secret (never echo the value) ---
AUTH_SECRET_VALUE="${CMS_AUTH_SECRET:-${AUTH_SECRET:-}}"
if [ -z "$AUTH_SECRET_VALUE" ]; then
  echo "ERROR: CMS_AUTH_SECRET (or AUTH_SECRET) must be set to a strong random value (min 32 chars)."
  exit 1
fi
SECRET_LEN=$(printf '%s' "$AUTH_SECRET_VALUE" | wc -c | tr -d ' ')
if [ "$SECRET_LEN" -lt 32 ]; then
  echo "ERROR: CMS_AUTH_SECRET (or AUTH_SECRET) must be at least 32 characters."
  exit 1
fi
case "$AUTH_SECRET_VALUE" in
  dev-only-change-me-petroleu-cms|change-me-to-a-long-random-secret|change-me-to-a-long-random-string|replace-with-a-long-random-string)
    echo "ERROR: CMS_AUTH_SECRET (or AUTH_SECRET) is a known insecure placeholder. Set a unique secret."
    exit 1
    ;;
esac
unset AUTH_SECRET_VALUE

# Next standalone serves CSS/JS from .next/static. Without it, pages render as plain HTML.
if [ ! -d /app/.next/static ]; then
  echo "ERROR: /app/.next/static is missing. CSS/JS will 404 (unstyled HTML)."
  echo "Dockerfile must COPY --from=build /app/.next/static ./.next/static"
  exit 1
fi
if ! find /app/.next/static -type f \( -name '*.css' -o -name '*.js' \) 2>/dev/null | head -1 | grep -q .; then
  echo "ERROR: /app/.next/static has no .css/.js files — rebuild the image."
  exit 1
fi
if [ ! -d /app/public ]; then
  echo "ERROR: /app/public is missing."
  exit 1
fi

# Persistent storage tree (must be a Coolify/Docker volume mount at /app/storage).
if ! mkdir -p "$DATA_DIR" "$UPLOAD_DIR" "$BACKUP_ROOT" 2>/dev/null; then
  echo "ERROR: cannot create storage directories under /app/storage (check volume mount + permissions)."
  echo "Expected Coolify persistent volume mounted at: /app/storage"
  exit 1
fi

# Fail safely if the volume is not writable.
TOUCH_TEST="$DATA_DIR/.write-test-$$"
if ! touch "$TOUCH_TEST" 2>/dev/null; then
  echo "ERROR: $DATA_DIR is not writable. Mount a persistent volume at /app/storage."
  exit 1
fi
rm -f "$TOUCH_TEST"

echo "CMS storage: data=$DATA_DIR uploads=$UPLOAD_DIR backups=$BACKUP_ROOT"

count=$(find "$DATA_DIR" -maxdepth 1 -name '*.json' 2>/dev/null | wc -l | tr -d ' ')
if [ -d "$SEED_DIR" ]; then
  if [ "$count" = "0" ]; then
    echo "Empty CMS data dir — initializing safe seed JSON into $DATA_DIR"
    # shellcheck disable=SC2086
    cp "$SEED_DIR"/*.json "$DATA_DIR"/ 2>/dev/null || true
    count=$(find "$DATA_DIR" -maxdepth 1 -name '*.json' 2>/dev/null | wc -l | tr -d ' ')
    echo "Seed init complete ($count json files). Existing files will never be overwritten on later starts."
  elif [ "${CMS_FORCE_RESEED}" = "true" ]; then
    echo "CMS_FORCE_RESEED=true — filling MISSING seed files only (never overwriting existing JSON)"
    for f in "$SEED_DIR"/*.json; do
      [ -f "$f" ] || continue
      base=$(basename "$f")
      # Never seed/replace protected runtime files via force path
      if [ "$base" = "users.json" ] || [ "$base" = "inquiries.json" ]; then
        echo "skip protected: $base"
        continue
      fi
      if [ -f "$DATA_DIR/$base" ]; then
        echo "preserve existing: $base"
        continue
      fi
      cp "$f" "$DATA_DIR/$base"
      echo "filled missing: $base"
    done
  else
    echo "CMS data present ($count json files) — skip seed (runtime data preserved)"
  fi
else
  echo "WARNING: seed directory missing at $SEED_DIR"
fi

# --- Fail closed: bootstrap admin when users store is empty (no default password) ---
USERS_FILE="$DATA_DIR/users.json"
users_empty=0
if [ ! -f "$USERS_FILE" ]; then
  users_empty=1
else
  # Treat missing/empty array as needing bootstrap (do not print file contents)
  stripped=$(tr -d '[:space:]' < "$USERS_FILE" 2>/dev/null || echo "")
  if [ -z "$stripped" ] || [ "$stripped" = "[]" ]; then
    users_empty=1
  fi
fi
if [ "$users_empty" = "1" ]; then
  if [ -z "${CMS_ADMIN_PASSWORD:-}" ]; then
    echo "ERROR: users store is empty; CMS_ADMIN_PASSWORD must be set to bootstrap an admin (no default password)."
    exit 1
  fi
  if [ -z "${CMS_ADMIN_EMAIL:-}" ]; then
    echo "ERROR: users store is empty; CMS_ADMIN_EMAIL must be set to bootstrap an admin."
    exit 1
  fi
  case "${CMS_ADMIN_PASSWORD}" in
    PetroleuAdmin123!)
      echo "ERROR: CMS_ADMIN_PASSWORD is a known insecure default. Choose a unique strong password."
      exit 1
      ;;
  esac
  PW_LEN=$(printf '%s' "$CMS_ADMIN_PASSWORD" | wc -c | tr -d ' ')
  if [ "$PW_LEN" -lt 12 ]; then
    echo "ERROR: CMS_ADMIN_PASSWORD must be at least 12 characters."
    exit 1
  fi
fi

# Additive merge: insert missing content records from seed without overwriting production rows.
# One-shot only — leave CMS_MERGE_SEED_ADDITIVE unset/false in normal production.
if [ "${CMS_MERGE_SEED_ADDITIVE}" = "true" ]; then
  if [ -f "$MARKER_FILE" ] && [ "${CMS_MERGE_SEED_ADDITIVE_FORCE}" != "true" ]; then
    echo "CMS additive merge already applied ($MARKER_FILE) — skip"
  elif [ -f /app/scripts/merge-seed-content-additive.mjs ]; then
    echo "Running safe additive CMS content merge from $SEED_DIR → $DATA_DIR"
    echo "NOTE: never touches users.json / inquiries.json; never overwrites existing logical rows"
    CMS_DATA_DIR="$DATA_DIR" CMS_SEED_DIR="$SEED_DIR" CMS_BACKUP_ROOT="$BACKUP_ROOT" \
      node /app/scripts/merge-seed-content-additive.mjs
    date -u +"%Y-%m-%dT%H:%M:%SZ" > "$MARKER_FILE"
    echo "Additive merge complete; marker written to $MARKER_FILE"
    echo "IMPORTANT: unset CMS_MERGE_SEED_ADDITIVE after this deploy"
  else
    echo "WARNING: merge script missing at /app/scripts/merge-seed-content-additive.mjs"
  fi
fi

# Targeted pk/en-PK home stats cleanup (exactly 4) — does not overwrite whole storage.
STATS_MARKER="$BACKUP_ROOT/.cleanup-pk-home-stats-4-done"
if [ "${CMS_CLEANUP_PK_STATS_4}" = "true" ]; then
  if [ -f "$STATS_MARKER" ] && [ "${CMS_CLEANUP_PK_STATS_4_FORCE}" != "true" ]; then
    echo "PK stats-4 cleanup already applied ($STATS_MARKER) — skip"
  elif [ -f /app/scripts/cleanup-pk-home-stats-4.mjs ]; then
    echo "Running targeted pk/en-PK home stats cleanup → exactly 4"
    CMS_DATA_DIR="$DATA_DIR" CMS_BACKUP_ROOT="$BACKUP_ROOT" \
      node /app/scripts/cleanup-pk-home-stats-4.mjs
    date -u +"%Y-%m-%dT%H:%M:%SZ" > "$STATS_MARKER"
    echo "PK stats-4 cleanup complete; unset CMS_CLEANUP_PK_STATS_4 after this deploy"
  else
    echo "WARNING: cleanup-pk-home-stats-4.mjs missing"
  fi
fi

# Targeted pk/en-PK header nav cleanup (dedupe About/Contact etc.)
NAV_MARKER="$BACKUP_ROOT/.cleanup-pk-header-nav-done"
if [ "${CMS_CLEANUP_PK_HEADER_NAV}" = "true" ]; then
  if [ -f "$NAV_MARKER" ] && [ "${CMS_CLEANUP_PK_HEADER_NAV_FORCE}" != "true" ]; then
    echo "PK header-nav cleanup already applied ($NAV_MARKER) — skip"
  elif [ -f /app/scripts/cleanup-pk-header-nav.mjs ]; then
    echo "Running targeted pk/en-PK header navigation cleanup"
    CMS_DATA_DIR="$DATA_DIR" CMS_BACKUP_ROOT="$BACKUP_ROOT" \
      node /app/scripts/cleanup-pk-header-nav.mjs
    date -u +"%Y-%m-%dT%H:%M:%SZ" > "$NAV_MARKER"
    echo "PK header-nav cleanup complete; unset CMS_CLEANUP_PK_HEADER_NAV after this deploy"
  else
    echo "WARNING: cleanup-pk-header-nav.mjs missing"
  fi
fi

# Warn if FORCE flags are left on (operational safety — do not enable permanently).
if [ "${CMS_FORCE_RESEED}" = "true" ]; then
  echo "WARNING: CMS_FORCE_RESEED=true (fill-missing only). Unset after deploy; do not leave enabled."
fi
if [ "${CMS_MERGE_SEED_ADDITIVE}" = "true" ]; then
  echo "WARNING: CMS_MERGE_SEED_ADDITIVE=true (one-shot). Unset after successful deploy."
fi
if [ "${CMS_MERGE_SEED_ADDITIVE_FORCE}" = "true" ]; then
  echo "WARNING: CMS_MERGE_SEED_ADDITIVE_FORCE=true re-runs additive merge. Unset after use."
fi

exec "$@"
