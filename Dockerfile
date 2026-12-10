FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY . .
RUN npm install --global pnpm@11.25.0 && pnpm install --frozen-lockfile && pnpm build

FROM python:3.12-slim-bookworm
WORKDIR /app/backend
COPY backend/ .
RUN pip install --no-cache-dir '.[postgres]'
COPY --from=frontend /app/dist /app/dist
CMD ["sh", "-c", "python -m app.cli init && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
