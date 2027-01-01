# syntax=docker/dockerfile:1

# --- Stage 1: Build React + TypeScript Dashboard ---
FROM node:22-slim AS frontend
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- Stage 2: Build .NET 11 Linux-Monitor-API ---
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS backend
ARG API_REPO=https://github.com/Tools-Linux/Linux-Monitor-API.git
ARG API_BRANCH=main
WORKDIR /api
RUN apt-get update -qq \
    && apt-get install -y --no-install-recommends git ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 --branch "${API_BRANCH}" "${API_REPO}" /api
RUN dotnet publish /api/Linux-Monitor-API/Linux-Monitor-API.csproj -c Release -o /out

# --- Stage 3: Lightweight Runtime Image ---
FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
LABEL org.opencontainers.image.source="https://github.com/Tools-Linux/Linux-Monitor-Dashboard"
LABEL org.opencontainers.image.description="Self-hosted Linux & Multi-Node monitoring and administration panel"
LABEL org.opencontainers.image.licenses="MIT"

RUN apt-get update -qq \
    && apt-get install -y --no-install-recommends ca-certificates curl iproute2 procps \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=backend /out ./
COPY --from=frontend /src/dist ./wwwroot

RUN mkdir -p /data && chmod 700 /data

ENV ASPNETCORE_URLS=http://0.0.0.0:5000 \
    FRONTEND_DIST_PATH=/app/wwwroot \
    DATA_DIR=/data \
    TZ=UTC

EXPOSE 5000
VOLUME ["/data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:5000/api/auth/status >/dev/null || exit 1

ENTRYPOINT ["dotnet", "Linux-Monitor-API.dll"]
