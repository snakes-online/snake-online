FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY server.js mail.js passkey.js ai-coach.js snake-egg.js ui-theme.js forum.js bugs.js newyear-sync.js cluster.js ./
COPY bot ./bot
COPY dist ./dist

ENV PORT=8000
EXPOSE 8000

CMD ["node", "server.js"]
