FROM node:24-slim
WORKDIR /app
# fonts for the PNG social-preview cards
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=8080 DATABASE_PATH=/data/united-tfi.db
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 8080
# /data must be a persistent volume; migrations run automatically at startup
CMD ["node", "--no-warnings", "src/server.js"]
