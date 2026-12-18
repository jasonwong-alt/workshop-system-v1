FROM node:24-slim

ENV NODE_ENV=production
WORKDIR /app

# Install dependencies first so this layer is cached when only code changes.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src

# Run as the unprivileged user that ships with the node image.
USER node

ENV PORT=3002
EXPOSE 3002

HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

# Run node directly (not via npm) so it receives SIGTERM from `docker stop`.
CMD ["node", "src/server.js"]
