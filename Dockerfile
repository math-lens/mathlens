# syntax=docker/dockerfile:1

# ── 1. deps: 의존성 설치 ────────────────────────────────────────────────────
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ── 2. builder: Next.js 빌드 ────────────────────────────────────────────────
FROM node:22-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# 빌드 시점 더미 값 (실제 비밀값 금지)
# 런타임에 주입해야 할 실제 환경변수:
#   DATABASE_URL          – PostgreSQL 연결 문자열 (pg 라이브러리, lib/db.ts)
#   JWT_SECRET            – JWT 서명/검증 키 (jsonwebtoken, lib/auth.ts)
#   CLAUDE_API_KEY        – Anthropic Claude API 키 (lib/claude.ts)
#   DAILY_ANALYSIS_LIMIT  – 1일 문서 분석 한도 (기본값 10, app/api/.../route.ts)
ENV DATABASE_URL=postgresql://ci:ci@localhost:5432/ci \
    JWT_SECRET=build-dummy \
    CLAUDE_API_KEY=build-dummy \
    NEXT_TELEMETRY_DISABLED=1

# package.json의 build 스크립트: "next build --webpack"
RUN npm run build

# ── 3. runner: 프로덕션 이미지 ──────────────────────────────────────────────
# output: 'standalone' 미설정 → 일반 방식 (.next + node_modules)
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000

# serverExternalPackages(pdf-parse, pdfjs-dist)를 포함한 node_modules 전체 복사
COPY --from=builder --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/next.config.ts ./

# 런타임 파일 업로드 디렉토리 (컨테이너 내 쓰기 가능하도록 소유자 설정)
RUN mkdir -p uploads && chown node:node uploads

USER node
EXPOSE 3000

# PORT 환경변수를 따름 (Render 호환)
CMD ["sh", "-c", "npm start -- -p ${PORT:-3000}"]
