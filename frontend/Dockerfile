# ---- AUTH-HUB Frontend (React + Vite) ----
FROM node:22-alpine

# pnpm vía corepack
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile || pnpm install

COPY . .

EXPOSE 5173
# Servidor de desarrollo Vite accesible desde fuera del contenedor
CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173"]
