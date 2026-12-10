#!/usr/bin/env bash
# =============================================================================
# Pirminis diegimas Azure VM (Ubuntu 24.04). Paleisti VIENA karta:
#   sudo bash deploy/setup.sh <domenas> <el.pastas>
# pvz.:
#   sudo bash deploy/setup.sh serialai-dovydas.northeurope.cloudapp.azure.com vardas@example.com
#
# Ka daro: PostgreSQL + Python backend (systemd) + React build + nginx + HTTPS (Let's Encrypt).
# Skriptas idempotentiskas - ji galima paleisti dar karta, jei kazkas nepavyko.
# =============================================================================
set -euo pipefail

DOMAIN="${1:-}"
EMAIL="${2:-}"
if [[ -z "$DOMAIN" || -z "$EMAIL" ]]; then
  echo "Naudojimas: sudo bash deploy/setup.sh <domenas> <el.pastas>"
  exit 1
fi
if [[ $EUID -ne 0 ]]; then
  echo "Paleiskite su sudo: sudo bash deploy/setup.sh $DOMAIN $EMAIL"
  exit 1
fi

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_USER="${SUDO_USER:-azureuser}"
DB_NAME="serialai3"
DB_USER="serialai"
WEB_ROOT="/var/www/serialai"

step() { echo -e "\n\033[1;34m==> $*\033[0m"; }
as_app() { sudo -u "$APP_USER" -H bash -c "$1"; }

# -----------------------------------------------------------------------------
step "1/8 Swap failas (2 GB) - kad mazam serveriui uztektu atminties frontend build'ui"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
  grep -q '^/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# -----------------------------------------------------------------------------
step "2/8 Sistemos paketai (PostgreSQL, Python, Node.js, nginx, certbot)"
apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -y -q \
  postgresql python3-venv python3-pip nodejs npm nginx certbot python3-certbot-nginx git openssl

# -----------------------------------------------------------------------------
step "3/8 Duomenu baze ir .env (slaptazodziai sugeneruojami atsitiktinai)"
ENV_FILE="$APP_DIR/backend/.env"
if [[ ! -f "$ENV_FILE" ]] || ! grep -q "^SECRET_KEY=" "$ENV_FILE"; then
  DB_PASS="$(openssl rand -hex 24)"
  SECRET_KEY="$(openssl rand -base64 48 | tr -d '\n/+=')"
  sudo -u postgres psql -v ON_ERROR_STOP=1 -q <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASS}';
  ELSE
    ALTER ROLE ${DB_USER} PASSWORD '${DB_PASS}';
  END IF;
END
\$\$;
SQL
  cat > "$ENV_FILE" <<ENV
DATABASE_URL=postgresql+psycopg://${DB_USER}:${DB_PASS}@localhost:5432/${DB_NAME}
SECRET_KEY=${SECRET_KEY}
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=7
COOKIE_SECURE=true
ENV
  chown "$APP_USER:$APP_USER" "$ENV_FILE"
  chmod 600 "$ENV_FILE"   # skaityti gali tik aplikacijos naudotojas
  echo "Sukurtas $ENV_FILE"
else
  echo ".env jau yra - paliekamas"
fi
if ! sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
  echo "Sukurta DB $DB_NAME"
fi

# -----------------------------------------------------------------------------
step "4/8 Backend: virtuali aplinka, paketai, pradiniai duomenys"
as_app "cd '$APP_DIR/backend' && python3 -m venv .venv && .venv/bin/pip install -q --upgrade pip && .venv/bin/pip install -q -r requirements.txt"
as_app "cd '$APP_DIR/backend' && .venv/bin/python seed.py"   # be --reset: uzpildo tik tuscia DB

# -----------------------------------------------------------------------------
step "5/8 systemd servisas (FastAPI paleidziamas automatiskai)"
sed -e "s|__APP_DIR__|$APP_DIR|g" -e "s|__APP_USER__|$APP_USER|g" \
  "$APP_DIR/deploy/serialai-api.service" > /etc/systemd/system/serialai-api.service
systemctl daemon-reload
systemctl enable --now serialai-api
systemctl restart serialai-api
for _ in {1..20}; do
  curl -fs http://127.0.0.1:8000/health >/dev/null && break
  sleep 1
done
curl -fs http://127.0.0.1:8000/health && echo " <- API veikia"

# -----------------------------------------------------------------------------
step "6/8 Frontend build (React -> statiniai failai)"
bash "$APP_DIR/deploy/build-frontend.sh" "$APP_DIR" "$APP_USER" "$WEB_ROOT"

# -----------------------------------------------------------------------------
step "7/8 nginx"
sed "s|__DOMAIN__|$DOMAIN|g" "$APP_DIR/deploy/nginx.conf" > /etc/nginx/sites-available/serialai
ln -sf /etc/nginx/sites-available/serialai /etc/nginx/sites-enabled/serialai
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# -----------------------------------------------------------------------------
step "8/8 HTTPS sertifikatas (Let's Encrypt)"
if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect; then
  URL="https://$DOMAIN"
else
  URL="http://$DOMAIN"
  echo -e "\033[1;33mHTTPS nepavyko. Patikrinkite, ar Azure atidarytas 80 ir 443 portas ir ar domenas teisingas,"
  echo -e "tada paleiskite: sudo certbot --nginx -d $DOMAIN --redirect\033[0m"
  echo "Be HTTPS prisijungimas neislieka perkrovus puslapi (refresh cookie turi Secure veliavele)."
fi

echo -e "\n\033[1;32mBaigta! Svetaine: $URL\033[0m"
echo "API dokumentacija: $URL/docs"
echo "Atnaujinti po pakeitimu: sudo bash deploy/update.sh"
