FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production NODE_NO_WARNINGS=1
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
COPY public ./public
COPY brand ./brand
# data/ (SQLite) and secrets/ are mounted as volumes, never baked into the image.
VOLUME ["/app/data"]
EXPOSE 3000
HEALTHCHECK CMD node -e "fetch('http://localhost:3000/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
