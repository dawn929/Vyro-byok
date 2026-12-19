FROM node:22-slim

# python3 lets the backend syntax-check generated Python code
RUN apt-get update && apt-get install -y --no-install-recommends python3 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY vyro_backend.js Vyro_chat.html ./

ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787
EXPOSE 8787
USER node
CMD ["node", "vyro_backend.js"]
