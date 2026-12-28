FROM node:24-slim AS client
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client ./
RUN npm run build

FROM node:24-slim
WORKDIR /app/server
ENV NODE_ENV=production PORT=4000 CLIENT_DIST=/app/client/dist
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund
COPY server/src ./src
COPY --from=client /app/client/dist /app/client/dist
USER node
EXPOSE 4000
CMD ["node", "src/index.ts"]
