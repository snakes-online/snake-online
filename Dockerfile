FROM node:22-alpine

WORKDIR /app

COPY package.json ./
COPY server.js mail.js passkey.js ai-coach.js forum.js ./
COPY bot ./bot
COPY dist ./dist

ENV PORT=8000
EXPOSE 8000

CMD ["node", "server.js"]
