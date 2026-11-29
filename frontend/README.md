# VagaAqui — Frontend

Aplicação Angular 22 do VagaAqui. Instruções completas de execução no [README principal](../README.md).

```powershell
npm install
npm start                   # http://localhost:4200 (API esperada em http://localhost:5080)
npm test -- --watch=false   # testes unitários (Vitest)
npm run build               # build de produção em dist/
```

## Organização

```text
src/app/
├── core/       # Configuração, serviços singleton, modelos, guards e interceptors
├── shared/     # Componentes reutilizáveis (layout, logo, indicadores)
└── features/   # Páginas por funcionalidade, com lazy loading
```

A URL da API fica em `src/environments/` (`environment.development.ts` em desenvolvimento).
