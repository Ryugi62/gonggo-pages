# 공고콕 T3 연동(사용 기록 → T3n 테넌트 맵). 빌드: deploy/t3/ 에서 `docker build -t gonggo-t3 .`
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY src ./src
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8091 WATCH_DIR=/data/draft-cache STATE_FILE=/state/t3.json T3_ENV=sandbox NODE_OPTIONS=--max-old-space-size=160
USER node
EXPOSE 8091
HEALTHCHECK --interval=60s --timeout=5s CMD wget -qO- http://127.0.0.1:8091/health || exit 1
CMD ["node", "src/server.mjs"]
