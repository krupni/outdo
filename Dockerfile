# Static build of OutDo served by nginx (docs/self-hosting.md).

FROM node:26-slim AS build
WORKDIR /app
ENV CI=true
# Keep in step with "packageManager" in package.json.
RUN npm install -g pnpm@12.23.0
COPY . .
RUN pnpm install --frozen-lockfile

# Public values that Vite puts into the bundle; see .env.example. Never pass
# secrets here: everything ends up in the files visitors download.
ARG VITE_MS_CLIENT_ID
ARG VITE_GOOGLE_CLIENT_ID
ARG VITE_CF_ANALYTICS_TOKEN
ARG VITE_SOURCE_URL
ARG VITE_SITE_URL
ARG VITE_CONTACT_EMAIL
ARG VITE_AUTHOR_URL
RUN pnpm build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
