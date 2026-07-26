# Need for Commits — background worker (sessions + construction cycles)
# Build context must be the repository root:
#   docker build -f apps/worker/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@11.13.1 --activate
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/worker ./apps/worker

RUN pnpm install --frozen-lockfile --filter @nfc/worker...

ENV NODE_ENV=production

CMD ["sh", "-c", "pnpm --filter @nfc/worker exec tsx src/index.ts"]
