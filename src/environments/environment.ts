// Em desenvolvimento: URL vazia + proxy (proxy.conf.json → localhost:5000).
// Assim /api no ng serve (ex.: :4200) não cai no dev server sem backend.
export const environment = {
  production: false,
  apiUrl: '',
};
