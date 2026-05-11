// Em produção o Angular roda no Nginx que faz proxy para /api
// Então a URL base é vazia (usa o próprio host)
export const environment = {
  production: true,
  apiUrl: '', // string vazia — Nginx faz o proxy /api/* → backend
};
