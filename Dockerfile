# Build Stage
FROM node:22-alpine AS builder

WORKDIR /app

# Install build dependencies and ffmpeg
RUN apk add --no-cache ffmpeg

# Install all dependencies (including dev tools like vite, esbuild)
COPY package*.json ./
RUN npm ci

# Copy the rest of the application code
COPY . .

# Pass Vite build-time environment variables
ARG VITE_TURNSTILE_SITE_KEY
ENV VITE_TURNSTILE_SITE_KEY=$VITE_TURNSTILE_SITE_KEY

# Run the build script defined in package.json
RUN npm run build

# Runtime Stage
FROM node:22-alpine

WORKDIR /app

# Install ffmpeg and ffprobe runtime binaries
RUN apk add --no-cache ffmpeg

# Only install production dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Copy compiled outputs from the builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/dist-server ./dist-server
COPY --from=builder /app/migrations ./migrations

# Create the uploads and database directory for the volume mount and set permissions
RUN mkdir -p /app/uploads /app/database && chown -R node:node /app

# Switch to the non-root 'node' user for security
USER node

# Expose the application port
EXPOSE 3000
ENV PORT=3000
ENV NODE_ENV=production

# Start the application using the package.json start script
CMD ["node", "dist-server/server.cjs"]
