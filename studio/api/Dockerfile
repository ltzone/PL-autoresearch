FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-fund --no-audit
COPY *.mjs ./
USER node
CMD ["node","server.mjs"]
