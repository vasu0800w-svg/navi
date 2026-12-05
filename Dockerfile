FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
COPY contracts/package.json contracts/package.json
COPY server/package.json server/package.json
COPY client/package.json client/package.json
RUN npm ci

COPY . .
RUN npm run build -w @companion/client

ENV SERVE_CLIENT=1
ENV PORT=8080
EXPOSE 8080

CMD ["npm", "run", "start", "--workspace", "@companion/server"]
