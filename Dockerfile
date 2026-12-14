# syntax=docker/dockerfile:1
#
# ModelDeck in one container: the Fastify API and the built studio, served
# from the same origin. Render mounts its persistent disk at /var/modeldeck,
# which holds both the account data and the generated media.

# ── Studio ────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ── API ───────────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS backend-build
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# ── Runtime ───────────────────────────────────────────────────────────────
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/backend

# Only production dependencies ship in the final image.
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=backend-build /app/backend/dist ./dist
# Seed for the template catalogue: copied onto the disk on first boot when
# the data directory is empty (see seedTemplates in src/server.ts).
COPY --from=backend-build /app/backend/data/character-templates.json ./data/character-templates.json
COPY --from=frontend-build /app/frontend/dist /app/frontend/dist

# Data dirs live under the disk mount so a redeploy keeps accounts and media.
# STORAGE_DIR holds media; the JSON stores sit in its sibling `data` dir.
ENV STORAGE_DIR=/var/modeldeck/storage
ENV FRONTEND_DIR=/app/frontend/dist
ENV HOST=0.0.0.0
# Render injects PORT (default 10000); this is the fallback for `docker run`.
ENV PORT=10000

RUN mkdir -p /var/modeldeck/storage /var/modeldeck/data

EXPOSE 10000
CMD ["node", "dist/server.js"]
