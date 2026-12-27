# First create development image to build the js code
FROM node:26.15.1-alpine AS development

WORKDIR /app

# needed for latest better-sqlite installations
RUN npm install -g npm@">=12"

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src src

RUN npm run build

FROM development AS test

COPY tests tests
COPY .jest .jest
COPY jest.config.js ./

RUN npm run test

# Now build the production image only containing the compiled js code
FROM node:26.15.1-alpine AS production

# Run in production by default
ARG NODE_ENV=production
ENV NODE_ENV=$NODE_ENV

WORKDIR /app

# needed for latest better-sqlite installations
RUN npm install -g npm@">=12"

RUN chown node:node ./
USER node

COPY package*.json ./
RUN npm ci --omit=dev

COPY --from=development /app/dist ./dist

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "const http = require('http');http.request({host:'localhost',port:4000,path:'/graphql',method:'POST',headers:{'Content-Type':'application/json'}},res=>{if(res.statusCode>=200&&res.statusCode<500)process.exit(0);else process.exit(1)}).on('error',()=>process.exit(1)).end(JSON.stringify({query:'query Health{health{success}}'}))"

CMD ["node", "dist/index.js"]
