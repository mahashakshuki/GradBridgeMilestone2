# Builds the React app, then runs the Express API and serves the built site from one container.
FROM node:22 AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.js ./
COPY public public
COPY src src
RUN npm run build

FROM node:22-slim
WORKDIR /app
COPY Backend/package.json Backend/package-lock.json Backend/
RUN npm ci --omit=dev --prefix Backend
COPY Backend Backend
# The API shares its scoring rules with the frontend.
COPY package.json ./
COPY src/utils src/utils
COPY --from=web /app/dist dist
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 STATIC_DIR=../dist
WORKDIR /app/Backend
EXPOSE 8080
# Apply migrations, create the demo accounts once, then start the server.
CMD ["sh", "-c", "node migrate.js && node seed.js --if-missing && node index.js"]
