FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

# The production container only serves static assets. All AI inference stays in the browser.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package.json ./package.json
COPY server.js ./server.js
COPY --from=build /app/dist ./dist
EXPOSE 10000
CMD ["node", "server.js"]
