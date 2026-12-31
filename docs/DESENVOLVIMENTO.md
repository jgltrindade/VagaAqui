# Desenvolvimento

Como preparar o ambiente, configurar, executar, testar e publicar. Para só experimentar o sistema, use a [demonstração](https://jgltrindade.github.io/VagaAqui/). [← README](../README.md)

## Banco de dados

### Opção A — MySQL instalado localmente

1. Copie o modelo. A cópia é ignorada pelo Git, então a senha nunca é versionada:

   ```powershell
   Copy-Item backend/scripts/setup-local-database.example.sql backend/scripts/setup-local-database.sql
   ```

2. Na cópia, troque `TROQUE_ESTA_SENHA` por uma senha sua e execute com um usuário administrador:

   ```powershell
   Get-Content backend/scripts/setup-local-database.sql | mysql -u root -p
   ```

   O script cria o usuário `vagaaqui` com acesso aos bancos `vagaaqui` (aplicação) e `vagaaqui_test` (testes de integração, recriado a cada execução).

### Opção B — MySQL via Docker

```powershell
Copy-Item .env.example .env   # depois edite as senhas no .env
docker compose up -d
```

O container expõe a porta **3307**. Use `port=3307` nas connection strings.

### Migrations e dados de exemplo

```powershell
cd backend
dotnet run --project src/VagaAqui.API -- --migrate   # só as migrations
dotnet run --project src/VagaAqui.API -- --seed      # migrations + dados fictícios (somente Development)
```

O seed é idempotente e incremental: pode ser executado de novo sem duplicar dados, e empresas acrescentadas a ele depois chegam também a bancos já populados (os dados existentes não são alterados). Ele cria:

- **15 empresas** fictícias com **29 estabelecimentos** espalhados pela Grande Florianópolis, a distâncias entre 1 e ~50 km do Centro (bairros da Ilha e do Continente, São José, Palhoça, Biguaçu, Santo Amaro da Imperatriz, Antônio Carlos, Governador Celso Ramos, Tijucas e Garopaba), para testar todos os raios;
- **51 vagas** em várias categorias, níveis (por cargo e por experiência), contratos e status: publicadas, rascunho, pausadas, encerrada e uma publicada com prazo vencido;
- **3 candidatos** com **6 candidaturas** em estágios diferentes e 2 vagas salvas.

Todos os e-mails usam o domínio reservado `.test`. **Senha de todas as contas: `VagaAqui@2026`.** As coordenadas são fixas: o seed não consulta o Nominatim.

| Perfil | E-mail |
|---|---|
| Empresa | `padaria@vagaaqui.test`, `mercado@vagaaqui.test`, `clinica@vagaaqui.test`, `techmar@vagaaqui.test`, `hotel@vagaaqui.test`, `logsul@vagaaqui.test`, `escola@vagaaqui.test`, `construtora@vagaaqui.test`, `farmacia@vagaaqui.test`, `autocenter@vagaaqui.test`, `contabil@vagaaqui.test`, `pousada@vagaaqui.test`, `academia@vagaaqui.test`, `alimentos@vagaaqui.test`, `restaurante@vagaaqui.test` |
| Candidato | `candidata.ana@vagaaqui.test`, `candidato.bruno@vagaaqui.test`, `candidata.carla@vagaaqui.test` |

As migrations também podem ser aplicadas com o `dotnet-ef` (ferramenta local): `dotnet tool restore` e `dotnet ef database update --project src/VagaAqui.Infrastructure --startup-project src/VagaAqui.API --connection "..."`.

## Configuração

Em desenvolvimento, os segredos ficam no **user-secrets** do .NET, fora do repositório. Substitua `SUA_SENHA` pela senha do banco:

```powershell
cd backend
dotnet user-secrets set "ConnectionStrings:Default" "server=localhost;port=3306;database=vagaaqui;user=vagaaqui;password=SUA_SENHA" --project src/VagaAqui.API
dotnet user-secrets set "ConnectionStrings:Test" "server=localhost;port=3306;database=vagaaqui_test;user=vagaaqui;password=SUA_SENHA" --project tests/VagaAqui.IntegrationTests
```

Gere a chave de assinatura dos tokens JWT, um valor aleatório de 384 bits:

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String($b)) --project src/VagaAqui.API
```

Em outros ambientes, use variáveis de ambiente no formato `Secao__Chave`, por exemplo `ConnectionStrings__Default`, `Jwt__SigningKey` e `Cors__AllowedOrigins__0`.

| Chave | Descrição |
|---|---|
| `ConnectionStrings:Default` | Banco da aplicação (**obrigatória**) |
| `Jwt:SigningKey` | Chave HMAC dos tokens, com no mínimo 32 caracteres (**obrigatória**, secreta) |
| `Jwt:Issuer`, `Jwt:Audience`, `Jwt:ExpirationMinutes` | Emissor, público e validade dos tokens (padrão: 60 min) |
| `App:FrontendBaseUrl` | Endereço do frontend usado nos links enviados por e-mail (**obrigatória**) |
| `Cors:AllowedOrigins` | Origens autorizadas a chamar a API. Em `Development`, qualquer `localhost` também é aceito |
| `Email:Smtp:*` | Servidor SMTP (`Host`, `Port`, `EnableSsl`, `UserName`, `Password`, `FromAddress`). **Obrigatório em produção.** Fora de produção, sem SMTP, os e-mails, inclusive o link de redefinição de senha, aparecem no log da API |
| `Storage:RootPath` | Pasta dos currículos e logotipos (padrão: `storage`, relativa à API e ignorada pelo Git) |
| `Geocoding:Nominatim:Contact` | Contato (URL ou e-mail) incluído no User-Agent enviado ao Nominatim, exigido pela política de uso. Configure em produção |
| `RateLimiting:*` | Limite de requisições por IP: login e cadastro (10/min), recuperação de senha (5 a cada 15 min), geocodificação (30/min) e buscas (120/min) |
| `ReverseProxy:Enabled`, `ReverseProxy:KnownProxies` | Atrás de proxy reverso: lê `X-Forwarded-For`/`X-Forwarded-Proto` apenas dos IPs listados, para que o limite por IP e o HTTPS funcionem corretamente |

## Executar

| | Comando | Endereço |
|---|---|---|
| API | `dotnet run --project backend/src/VagaAqui.API --launch-profile http` | <http://localhost:5080> · Swagger em `/swagger` (só em desenvolvimento) · health em `/api/health` |
| Frontend | `npm start` (em `frontend/`) | <http://localhost:4200> |

Em desenvolvimento, o rodapé do site mostra o estado da conexão com a API e o banco.

## Testes

```powershell
cd backend
dotnet test --solution VagaAqui.slnx
```

```powershell
cd frontend
npm test -- --watch=false   # testes unitários (npm run test:coverage mostra a cobertura)
npm run lint                # ESLint, com regras de acessibilidade nos templates

# Testes no navegador, contra a demonstração do GitHub Pages
npm run build:demo
npx playwright install chromium   # só na primeira vez; ou use um navegador instalado: $env:PW_CHANNEL = "msedge"
npm run test:e2e
```

- **Backend:** testes unitários (regras de vaga e candidatura, Haversine, validações, cliente do Nominatim) e testes de integração contra o MySQL real `vagaaqui_test`, que é **apagado e recriado** a cada execução. Sem `ConnectionStrings:Test`, os testes de integração aparecem como ignorados.
- **Frontend:** serviços, guards, interceptor, formulários, sincronização entre lista e mapa, candidatura, avaliação e a API simulada da demonstração.
- **Navegador (Playwright):** busca por mapa, candidatura completa (candidata → empresa → candidata), links diretos e restauração dos dados, em tela de computador e de celular.
- **Segurança:** `EndpointSecurityTests` mantém a lista de endpoints públicos e falha se um endpoint novo ficar sem autorização.
- **CI:** o workflow [`ci.yml`](../.github/workflows/ci.yml) roda a cada push e pull request: build e testes do backend contra um MySQL 8.4 em container (com `--fail-skips on`, para que nenhum teste de integração seja ignorado), ESLint, testes e build de produção do frontend, resumo da cobertura e verificação de dependências vulneráveis (`dotnet list package --vulnerable` e `npm audit`). O workflow [`pages.yml`](../.github/workflows/pages.yml) roda os testes no navegador e publica a demonstração.

## Demonstração no GitHub Pages

O GitHub Pages só serve arquivos estáticos. Por isso, o build `demo` (`npm run build:demo`) troca o arquivo [`api-backend.ts`](../frontend/src/app/core/config/api-backend.ts) por uma versão com um interceptor HTTP que responde às chamadas da API no próprio navegador ([`src/app/demo`](../frontend/src/app/demo)). As telas e os serviços são os mesmos do build de produção, que não contém nada da simulação.

- **Dados:** `demo-data.json` é gerado do seed do backend. O teste `DemoSnapshotTests` falha se os dois ficarem diferentes. Para atualizar o arquivo, na pasta `backend`: `$env:UPDATE_DEMO_DATA = "1"`, rode os testes de integração e depois `Remove-Item Env:UPDATE_DEMO_DATA`.
- **Persistência:** o que o visitante faz fica no `localStorage`; currículo e logotipo, só na memória. Os dados são recriados após 7 dias ou pelo botão "Restaurar dados de exemplo".
- **Limites:** as regras principais são reproduzidas em TypeScript, mas a referência é o backend .NET. A busca de endereços só conhece os bairros dos dados de exemplo, e não há envio de e-mails.
- **Rotas:** o Pages devolve o `404.html`, uma cópia do `index.html`, em caminhos sem arquivo. Links diretos funcionam, mas com status HTTP 404.

## Publicação

**Caminho pronto:** [`deploy/README.md`](../deploy/README.md) publica tudo num servidor gratuito (Always Free da Oracle Cloud) com Docker Compose: MySQL, API e Caddy (site, proxy para `/api` e HTTPS automático). Com `DEMO_ENABLED=true`, o sistema vira uma **demonstração pública**: dados de exemplo criados na inicialização, contas de exemplo na tela de login (entrar em um clique) e restauração diária dos dados. A CI sobe essa pilha a cada push e testa site, API e login pelo Caddy.

Para publicar de outra forma:

- **Frontend:** `npm run build` gera arquivos estáticos em `frontend/dist/vagaaqui/browser`. A configuração de produção chama a API em `/api` (mesmo domínio, via proxy reverso). Para outro domínio, ajuste `src/environments/environment.ts`. Configure o servidor para devolver `index.html` em rotas desconhecidas (SPA). A CSP usada no Caddy está em [`deploy/Caddyfile`](../deploy/Caddyfile).
- **API:** `dotnet publish backend/src/VagaAqui.API -c Release` (ou a imagem de `backend/Dockerfile`). Defina `ConnectionStrings__Default`, `Jwt__SigningKey`, `App__FrontendBaseUrl`, `Email__Smtp__*` e `Geocoding__Nominatim__Contact`. Atrás de proxy, habilite `ReverseProxy` com `KnownProxies` (IPs) ou `KnownNetworks` (CIDR). Aplique as migrations com `--migrate` antes de iniciar (no modo demonstração isso é automático). A pasta `Storage:RootPath` precisa ser persistente; em hospedagem sem disco, troque `IFileStorage` por armazenamento de objetos.
- **Mapas:** os tiles públicos do OpenStreetMap não suportam tráfego intenso; com volume real, use um provedor de tiles. O mesmo vale para o Nominatim público, que pode ser substituído por uma instância própria via `Geocoding:Nominatim:BaseUrl`.
