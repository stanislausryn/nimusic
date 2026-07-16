FROM node:22-alpine AS builder

# Enable corepack for pnpm
RUN corepack enable && corepack prepare pnpm@9 --activate

# Set working directory
WORKDIR /app

# Copy configuration files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY tsconfig.base.json ./

# Copy packages and apps
COPY packages ./packages
COPY apps/server ./apps/server
COPY apps/web-admin ./apps/web-admin

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build shared packages
RUN pnpm --filter "@nimusic/*" build

# Build the Web Admin
RUN pnpm --filter "@nimusic/web-admin" build

# Build the Server
RUN pnpm --filter "@nimusic/server" build

# --- Production Image ---
FROM node:22-alpine

# Install FFmpeg, PostgreSQL, Redis, and su-exec
RUN apk add --no-cache ffmpeg postgresql postgresql-contrib redis su-exec

# Enable corepack for pnpm
RUN corepack enable && corepack prepare pnpm@9 --activate

WORKDIR /app

# Copy package configurations
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY tsconfig.base.json ./

# Copy packages and apps source/dist from builder
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/apps/server ./apps/server

# Install only production dependencies
RUN pnpm install --prod --frozen-lockfile

# Copy entrypoint script
COPY entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

# Set environment variables
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=3000
ENV DATABASE_URL=postgres://nimusic:nimusic@localhost:5432/nimusic
ENV REDIS_URL=redis://localhost:6379

# Expose ports (3000 for App)
EXPOSE $PORT

# Start via entrypoint
CMD ["/app/entrypoint.sh"]
