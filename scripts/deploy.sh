#!/usr/bin/env bash
# deploy.sh - استقرار دستی روی سرور
set -euo pipefail

COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env.prod"
LOG_FILE="/var/log/amline/deploy.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" | tee -a "$LOG_FILE"; }

# ─── بررسی پیش‌نیازها ────────────────────────────────────────────────────────
check_requirements() {
    for cmd in docker git curl; do
        command -v "$cmd" &>/dev/null || { log "ERROR: $cmd not found"; exit 1; }
    done
    [[ -f "$ENV_FILE" ]] || { log "ERROR: $ENV_FILE not found. Copy .env.prod.example and fill values."; exit 1; }
}

# ─── پشتیبان‌گیری قبل از استقرار ─────────────────────────────────────────────
pre_deploy_backup() {
    log "Running pre-deploy backup..."
    bash "$(dirname "$0")/backup.sh" || log "WARNING: backup failed, continuing..."
}

# ─── استقرار ─────────────────────────────────────────────────────────────────
deploy() {
    log "Pulling latest code..."
    git pull origin main

    log "Pulling Docker images..."
    docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" pull

    log "Running migrations..."
    docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
        run --rm backend alembic upgrade head

    log "Restarting services..."
    docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" \
        up -d --no-deps --remove-orphans backend nginx

    log "Cleaning up old images..."
    docker image prune -f
}

# ─── بررسی سلامت بعد از استقرار ─────────────────────────────────────────────
post_deploy_check() {
    log "Waiting for backend to be ready..."
    for i in $(seq 1 12); do
        if curl -sf http://localhost/health | grep -q '"status":"ok"'; then
            log "✅ Deploy successful!"
            return 0
        fi
        sleep 5
    done
    log "❌ Health check failed after deploy!"
    exit 1
}

mkdir -p "$(dirname "$LOG_FILE")"
log "=== Deploy started ==="
check_requirements
pre_deploy_backup
deploy
post_deploy_check
log "=== Deploy finished ==="
