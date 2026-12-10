#!/usr/bin/env bash
# React build ir kopijavimas i nginx aplanka. Naudoja setup.sh ir update.sh.
#   bash deploy/build-frontend.sh <APP_DIR> <APP_USER> <WEB_ROOT>
set -euo pipefail
APP_DIR="$1"; APP_USER="$2"; WEB_ROOT="$3"
as_app() { sudo -u "$APP_USER" -H bash -c "$1"; }

cd "$APP_DIR/frontend"
if ! as_app "cd '$APP_DIR/frontend' && npm install --no-audit --no-fund && npm run build"; then
  # package-lock.json sukurtas Windows gali neturėti Linux "rollup" paketo (npm klaida) - kuriam is naujo
  echo "Build nepavyko - perdiegiami node_modules..."
  as_app "cd '$APP_DIR/frontend' && rm -rf node_modules package-lock.json && npm install --no-audit --no-fund && npm run build"
fi

# nginx (www-data) negali skaityti /home/<user>, todel failai kopijuojami i /var/www
mkdir -p "$WEB_ROOT"
find "$WEB_ROOT" -mindepth 1 -delete
cp -r "$APP_DIR/frontend/dist/." "$WEB_ROOT/"
chmod -R a+rX "$WEB_ROOT"
echo "Frontend nukopijuotas i $WEB_ROOT"
