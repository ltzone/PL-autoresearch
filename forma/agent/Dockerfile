FROM node:22-bookworm-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund && node_modules/.bin/codex --version
COPY *.mjs pl-design.md ./
COPY papers/ ./papers/
USER node
ENV CODEX_BIN=/app/node_modules/@openai/codex-linux-x64/vendor/x86_64-unknown-linux-musl/bin/codex
RUN test -x "$CODEX_BIN"
CMD ["node","service.mjs"]
