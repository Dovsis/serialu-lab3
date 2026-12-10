# =============================================================================
# Vienas konteineris: React build + FastAPI (naudoja Render).
# 1 etapas - Node: sukompiliuoja React i statinius failus (frontend/dist)
# 2 etapas - Python: FastAPI servuoja API ir tuos failus vienu adresu
# =============================================================================
FROM node:20-slim AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund || npm install --no-audit --no-fund
COPY frontend/ ./
# package-lock.json is Windows kartais neturi Linux "rollup" paketo - tada diegiam is naujo
RUN npm run build || (rm -rf node_modules package-lock.json && npm install --no-audit --no-fund && npm run build)


FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    FRONTEND_DIST=/app/frontend/dist
WORKDIR /app/backend

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist

# Ne root naudotojas (saugumas)
RUN useradd --create-home app && chown -R app /app
USER app

# seed.py be --reset: uzpildo tik tuscia DB (kiti paleidimai duomenu neliecia).
# Render nurodo porta per $PORT.
CMD ["sh", "-c", "python seed.py && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips '*'"]
