FROM node:22-bookworm-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./
COPY contracts/package.json contracts/package.json
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci

COPY . .
RUN npm run build -w @companion/client && npm run build -w @companion/server

FROM node:22-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
ENV SERVE_CLIENT=1
ENV TRUST_PROXY=1
ENV PORT=8080

COPY package.json package-lock.json ./
COPY contracts/package.json contracts/package.json
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/client/dist ./client/dist
COPY --from=build /app/server/dist ./server/dist

EXPOSE 8080
CMD ["node", "server/dist/index.js"]
