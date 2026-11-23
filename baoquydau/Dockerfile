# Website + trang quản trị Phòng khám Ngoại Hà Thành (NestJS + Prisma)
# Build: docker compose build   ·   Chạy: docker compose up -d

FROM node:24-alpine AS build
WORKDIR /app
# openssl cho Prisma schema engine (migrate)
RUN apk add --no-cache openssl
# prisma.config.ts cần DATABASE_URL khi generate; giá trị giả chỉ dùng lúc build
ENV DATABASE_URL=mysql://build:build@localhost:3306/build
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
COPY scripts ./scripts
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine AS runtime
WORKDIR /app
RUN apk add --no-cache openssl tini
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/src/generated ./src/generated
# prisma/seed.ts (chạy bằng tsx) cần file tạo kết nối DB này
COPY --from=build --chown=node:node /app/src/common/prisma/db-adapter.ts ./src/common/prisma/db-adapter.ts
COPY --from=build --chown=node:node /app/views ./views
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/prisma ./prisma
COPY --from=build --chown=node:node /app/package.json /app/prisma.config.ts ./
RUN mkdir -p /app/public/uploads && chown -R node:node /app/public/uploads
USER node
EXPOSE 3100
# Mỗi lần khởi động: áp migration mới (nếu có) rồi chạy app
ENTRYPOINT ["/sbin/tini", "--"]
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
