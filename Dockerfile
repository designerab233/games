FROM node:22-alpine
WORKDIR /app
COPY --chown=node:node . .
ENV NODE_ENV=production PORT=8080 TRUST_PROXY=1 COOKIE_SECURE=1
# Persist these with a volume: /app/data  /app/uploads  (and games-data.js, see DEPLOY.md)
EXPOSE 8080
USER node
CMD ["node", "server.js"]
