FROM node:22-alpine
WORKDIR /app
COPY dist/ ./dist/
COPY serve.mjs ./
ENV PORT=8080
USER node
CMD ["node","serve.mjs"]
