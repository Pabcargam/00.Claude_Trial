# syntax=docker/dockerfile:1

# ---- dev: Vite dev server with hot reload -----------------------------------
FROM node:24-alpine AS dev

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN chown -R node:node /app
USER node

EXPOSE 5173
CMD ["npm", "run", "dev"]

# ---- build: the production bundle (dist/) -----------------------------------
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

# ---- prod: Nginx serves the bundle and proxies the API to gunicorn ----------
# Only the built files and the config: no Node, no source code.
FROM nginx:1.30-alpine AS prod

COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY nginx/security-headers.conf /etc/nginx/snippets/security-headers.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
