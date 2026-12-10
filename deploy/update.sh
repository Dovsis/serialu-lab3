#!/usr/bin/env bash
# =============================================================================
# Naujos versijos diegimas (po git push is savo kompiuterio):
#   cd ~/serialu-lab3 && sudo bash deploy/update.sh
# =============================================================================
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo "Paleiskite su sudo: sudo bash deploy/update.sh"; exit 1; }

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_USER="${SUDO_USER:-azureuser}"
as_app() { sudo -u "$APP_USER" -H bash -c "$1"; }

echo "==> git pull"
as_app "cd '$APP_DIR' && git pull --ff-only"

echo "==> Backend paketai ir perkrovimas"
as_app "cd '$APP_DIR/backend' && .venv/bin/pip install -q -r requirements.txt"
systemctl restart serialai-api

echo "==> Frontend"
bash "$APP_DIR/deploy/build-frontend.sh" "$APP_DIR" "$APP_USER" /var/www/serialai

sleep 2
curl -fs http://127.0.0.1:8000/health >/dev/null && echo "API veikia" || { echo "API neatsako! Ziurekite: sudo journalctl -u serialai-api -n 50"; exit 1; }
echo "Atnaujinta."
