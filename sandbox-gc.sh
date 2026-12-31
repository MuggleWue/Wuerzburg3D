#!/usr/bin/env bash
# sandbox-gc.sh - Garbage Collector fuer Sandbox-Sitzungs-UEberreste
#
# Räumt auf:
#   1. Verwaiste .vibe-harness-process-group-* Dateien in $TMPDIR (deren PGID tot ist)
#   2. Meldet Zombie-Prozesse (koennen nur von PID 1 ge-reaped werden)
#   3. Alte sandbox-helpers Verzeichnisse (aelter als --max-age Stunden)
#
# Usage:
#   ./sandbox-gc.sh              # Trockenlauf + Cleanup (Standard: 24h Alter fuer Helper)
#   ./sandbox-gc.sh --dry-run    # Nur anzeigen, nichts loeschen
#   ./sandbox-gc.sh --max-age 1  # Helper aelter als 1 Stunde loeschen
#   ./sandbox-gc.sh --quiet      # Nur Fehler ausgeben

set -euo pipefail

DRY_RUN=false
QUIET=false
MAX_AGE_HOURS=24
TMPDIR="${TMPDIR:-/tmp}"

log()  { $QUIET || echo "[gc] $*"; }
warn() { echo "[gc] WARN: $*" >&2; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run)  DRY_RUN=true;  shift ;;
    --quiet)    QUIET=true;    shift ;;
    --max-age)  MAX_AGE_HOURS="$2"; shift 2 ;;
    -h|--help)  sed -n '2,15p' "$0"; exit 0 ;;
    *) warn "Unbekannte Option: $1"; exit 2 ;;
  esac
done

cleanup_count=0

# ── 1. Verwaiste Process-Group-Marker-Dateien ──────────────────────────────
log "Pruefe $TMPDIR/.vibe-harness-process-group-* ..."
shopt -s nullglob
for f in "$TMPDIR"/.vibe-harness-process-group-*; do
  pgid=$(cat "$f" 2>/dev/null || true)
  [[ -z "$pgid" ]] && continue
  if ! kill -0 "$pgid" 2>/dev/null; then
    log "  verwaist: $f (PGID $pgid ist tot)"
    if ! $DRY_RUN; then
      rm -f "$f" && ((++cleanup_count))
    fi
  fi
done

# ── 2. Zombie-Prozesse melden ───────────────────────────────────────────────
log "Pruefe Zombie-Prozesse ..."
zombies=$(ps -eo pid,ppid,stat,comm | awk '$3 ~ /^Z/ {print}')
if [[ -n "$zombies" ]]; then
  while IFS= read -r line; do
    warn "  Zombie: $line (muss von PID 1 ge-reaped werden)"
  done <<< "$zombies"
else
  log "  keine Zombies gefunden"
fi

# ── 3. Alte sandbox-helpers Verzeichnisse ───────────────────────────────────
helper_base="$TMPDIR/sandbox-helpers-$(id -u)"
if [[ -d "$helper_base" ]]; then
  log "Pruefe $helper_base (Alter > ${MAX_AGE_HOURS}h) ..."
  while IFS= read -r -d '' dir; do
    if [[ -n $(find "$dir" -maxdepth 0 -mmin +$((MAX_AGE_HOURS * 60)) -print -quit 2>/dev/null) ]]; then
      log "  alt: $dir"
      if ! $DRY_RUN; then
        rm -rf "$dir" && ((++cleanup_count))
      fi
    fi
  done < <(find "$helper_base" -mindepth 1 -maxdepth 1 -type d -print0 2>/dev/null)
fi

# ── 4. Verwaiste vibefs daemon.running / exit Marker ────────────────────────
vibefs_dir="$TMPDIR/vibefs"
if [[ -f "$vibefs_dir/daemon.exit" && ! -f "$vibefs_dir/daemon.running" ]]; then
  log "vibefs Daemon ist beendet (exit-Marker vorhanden, kein running-Marker)"
fi

echo ""
if $DRY_RUN; then
  log "Trockenlauf abgeschlossen. Es wurde nichts geloescht."
else
  log "Fertig. $cleanup_count Element(e) aufgeraeumt."
fi
