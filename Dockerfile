# syntax=docker/dockerfile:1

FROM node:22-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY catalog /app/catalog
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim AS backend
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock backend/.python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY catalog /app/catalog
COPY backend/app ./app
COPY --from=frontend /app/frontend/out /app/frontend/out
ENV PATH="/app/backend/.venv/bin:$PATH" \
    PYTHONUNBUFFERED=1
# Listen on $PORT, as hosting platforms set it. 8000 is only the local default.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
