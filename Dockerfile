FROM node:20-alpine AS build-tools
# npm 11 resolves the lockfile's dependency overrides on Node 20.
RUN npm install --global npm@11.19.0

FROM build-tools AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM build-tools AS production-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM node:20-alpine AS production
ENV NODE_ENV=production
ENV PORT=5000
WORKDIR /app
COPY package.json ./
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 5000
CMD ["/bin/sh", "-ec", "node dist/seed.js && exec node dist/app.js"]
