# Stage 1: build Angular
FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build -- --configuration production

# Stage 2: Nginx para servir os arquivos estáticos
FROM nginx:alpine AS runtime

# Copia os arquivos buildados
COPY --from=build /app/dist/fintrack-ai/browser /usr/share/nginx/html

# Configuração do Nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
