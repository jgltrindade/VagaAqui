/**
 * Configuração de produção. A API é servida no mesmo domínio (via proxy reverso) em `/api`.
 * Ajuste `apiUrl` no momento do deploy caso a API fique em outro domínio.
 */
export const environment = {
  production: true,
  apiUrl: '/api',
};
