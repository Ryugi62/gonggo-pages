# 공고콕 팀 매칭 API — 의존성 0, node 내장 http + JSON 파일(/data/team.json). 빌드: deploy/api/ 에서 `docker build -t gonggo-team .`
FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY vendor ./vendor
COPY --chown=node:node data ./data
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8090 TEAM_DATA=/data/team.json DRAFT_CACHE=/data/draft-cache
USER node
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8090/api/team/health || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "src/server.mjs"]
