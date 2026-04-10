#!/usr/bin/env bash
# backup.sh - پشتیبان‌گیری از PostgreSQL
set -euo pipefail

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.prod.yml}"
ENV_FILE="${ENV_FILE:-.env.prod}"
BACKUP_DIR="/var/backups/amline"
RETENTION_DAYS=30
TIMESTAMP=$(date '+%Y%m%d_%H%M%S')
BACKUP_FILE="$BACKUP_DIR/amline_db_$TIMESTAMP.sql.gz"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# بارگذاری متغیرهای محیطی
if [[ -f "$ENV_FILE" ]]; then
    set -a; source "$ENV_FILE"; set +a
fi

POSTGRES_USER="${POSTGRES_USER:-amline}"
POSTGRES_DB="${POSTGRES_DB:-amline_db}"

mkdir -p "$BACKUP_DIR"

log "Starting backup → $BACKUP_FILE"

docker compose -f "$COMPOSE_FILE" exec -T postgres \
    pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" \
    | gzip > "$BACKUP_FILE"

SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
log "Backup complete: $BACKUP_FILE ($SIZE)"

# حذف فایل‌های قدیمی
DELETED=$(find "$BACKUP_DIR" -name "amline_db_*.sql.gz" -mtime "+$RETENTION_DAYS" -print -delete | wc -l)
[[ "$DELETED" -gt 0 ]] && log "Deleted $DELETED old backup(s)"

log "✅ Backup done"
