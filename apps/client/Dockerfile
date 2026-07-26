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

# Leave unset so the SPA uses same-origin /api/v1 and /game via nginx.
# Do not set empty strings — Vite treats "" as a real value and breaks API paths.
ARG VITE_API_URL=/api/v1
ARG VITE_WS_URL=
ENV VITE_API_URL=$VITE_API_URL
# Only pass WS override when provided at build time
ENV VITE_WS_URL=$VITE_WS_URL

RUN pnpm --filter @nfc/client build

FROM nginx:alpine
COPY apps/client/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/client/dist /usr/share/nginx/html
EXPOSE 80
