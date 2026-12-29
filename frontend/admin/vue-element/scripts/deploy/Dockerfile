FROM node:22-slim AS builder

# --max-old-space-size
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NODE_OPTIONS=--max-old-space-size=4096
ENV TZ=Asia/Shanghai

RUN corepack enable

WORKDIR /app

# copy package.json and pnpm-lock.yaml to workspace
COPY . /app

# 可选：生产构建时注入与后端 GOWIND_PASSWORD_RSA_PRIVATE_KEY 成对的口令信封公钥；
# 为空时不写入 .env.production.local，沿用仓库 .env 中的开发公钥。
ARG VITE_PASSWORD_RSA_PUB
RUN if [ -n "${VITE_PASSWORD_RSA_PUB:-}" ]; then \
      printf 'VITE_PASSWORD_RSA_PUB="%s"\n' "$VITE_PASSWORD_RSA_PUB" > .env.production.local; \
    fi

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm run build-only

RUN echo "Builder Success 🎉"

FROM nginx:stable-alpine AS production

RUN echo "types { application/javascript js mjs; }" > /etc/nginx/conf.d/mjs.conf
COPY --from=builder /app/dist /usr/share/nginx/html

COPY --from=builder /app/scripts/deploy/nginx.conf /etc/nginx/nginx.conf

EXPOSE 8080

# start nginx
CMD ["nginx", "-g", "daemon off;"]
