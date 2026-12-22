# Optional: one image per service for Docker-based hosts (Railway, Koyeb, Fly.io...).
#   docker build --build-arg SERVICE=restaurants-service -t sufra-restaurants .
#   docker run -p 8080:8080 --env-file .env sufra-restaurants
FROM node:22-alpine
ARG SERVICE
ENV SERVICE=${SERVICE}
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY services ./services
RUN npm ci --include=dev && npm run build -w services/${SERVICE}
ENV NODE_ENV=production PORT=8080
EXPOSE 8080
CMD ["sh", "-c", "node services/${SERVICE}/dist/main.js"]
