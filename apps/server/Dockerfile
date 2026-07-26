# Need for Commits — API server
# Build context must be the repository root:
#   docker build -f apps/server/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.13.1 --activate
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/server ./apps/server

RUN pnpm install --frozen-lockfile --filter @nfc/server... --filter @nfc/db...

ENV NODE_ENV=production
EXPOSE 3000

# Migrations run first so the schema is always current, then the API starts.
CMD ["sh", "-c", "pnpm --filter @nfc/db migrate && pnpm --filter @nfc/server exec tsx src/index.ts"]
