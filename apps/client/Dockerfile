# Need for Commits — web client (static build served by nginx)
# Build context must be the repository root:
#   docker build -f apps/client/Dockerfile .
FROM node:22-alpine AS build
RUN corepack enable && corepack prepare pnpm@11.13.1 --activate
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.base.json ./
COPY packages ./packages
COPY apps/client ./apps/client

RUN pnpm install --frozen-lockfile --filter @nfc/client...

# Hardcode same-origin API for nginx proxy (Compose / Azure).
# Do not leave this empty — an empty Vite define breaks demo login.
ENV VITE_API_URL=/api/v1

RUN pnpm --filter @nfc/client build

FROM nginx:alpine
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html
EXPOSE 80
