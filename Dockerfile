# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Build stage: install all workspace deps and compile both packages.
# ---------------------------------------------------------------------------
FROM node:22-alpine AS build
WORKDIR /app

# Install dependencies first so the layer is cached unless the lockfile changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/package.json
RUN corepack enable && pnpm install --frozen-lockfile

# Build the React client (outputs ./dist) and the API (outputs ./server/dist).
COPY . .
RUN pnpm build && pnpm --dir server build

# ---------------------------------------------------------------------------
# Runtime stage: production deps + built output only. One container serves
# both the API (port 3000) and the React app (static files from client/dist).
# ---------------------------------------------------------------------------
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/package.json
RUN corepack enable && pnpm install --prod --frozen-lockfile

COPY --from=build /app/dist client/dist
COPY --from=build /app/server/dist server/dist

EXPOSE 3000

# Required env vars at runtime: ADMIN_API_KEY (and optionally TBD_COOKIES).
CMD ["node", "server/dist/index.js"]
