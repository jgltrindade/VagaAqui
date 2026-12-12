# VagaAqui

![VagaAqui: vagas de emprego presenciais com busca por mapa](docs/images/capa.png)

[![CI](https://github.com/jgltrindade/VagaAqui/actions/workflows/ci.yml/badge.svg)](https://github.com/jgltrindade/VagaAqui/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-0f766e.svg)](LICENSE)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![Angular 22](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![MySQL 8.4](https://img.shields.io/badge/MySQL-8.4-4479A1?logo=mysql&logoColor=white)

Plataforma web de vagas de emprego **presenciais** com **busca geográfica**: o candidato informa um endereço, usa a localização atual ou clica no mapa e vê as oportunidades dentro do raio escolhido (1 a 50 km), ordenadas da mais próxima para a mais distante.

> **Status:** MVP concluído. As 7 etapas do plano foram entregues e o cenário de aceite (14 passos) é verificado automaticamente.
> Requisitos em [`docs/DOCUMENTACAO.md`](docs/DOCUMENTACAO.md); planejamento e registro de decisões técnicas em [`docs/PLANEJAMENTO.md`](docs/PLANEJAMENTO.md).

## Funcionalidades

**Para candidatos**
- Busca por mapa a partir de um endereço (geocodificado), da localização atual ou de um clique no mapa, com raio de 1 a 50 km. A lista e os marcadores ficam sincronizados.
- Cartão do local ao clicar num marcador: estabelecimento, distância e as vagas daquele ponto com salário e contrato. A lista destaca todas as vagas do local.
- Detalhes da vaga num painel sobre o mapa, ao lado da lista, sem sair da busca (tela cheia no celular). O link da busca guarda a vaga aberta.
- Busca tradicional por palavra-chave (ignora acentos), cargo, cidade, categoria, contratação, nível, faixa salarial e data.
- Perfil profissional com experiências, formação, habilidades e currículo em PDF.
- Candidatura com mensagem, acompanhamento do processo seletivo e vagas salvas.

**Para empresas**
- Perfil e logotipo, estabelecimentos com localização confirmada no mapa.
- Vagas com ciclo de vida completo: rascunho, publicada, pausada e encerrada.
- Candidatos por vaga, perfil completo, currículo e decisão do processo seletivo.
- Painel com indicadores de vagas e candidaturas.

## Telas

![Busca por mapa: lista de vagas, marcadores dentro do raio de 10 km e o cartão de um local com duas vagas](docs/images/mapa-resultados.png)

![Vaga aberta no painel sobre o mapa, ao lado da lista](docs/images/mapa-painel-vaga.png)

| Painel da empresa | Painel do candidato | Celular |
|---|---|---|
| ![Painel da empresa com indicadores de vagas e candidaturas](docs/images/painel-empresa.png) | ![Painel do candidato com perfil e últimas candidaturas](docs/images/painel-candidato.png) | ![Detalhes da vaga em tela cheia no celular](docs/images/celular-painel-vaga.png) |

<sub>Dados fictícios do seed de desenvolvimento.</sub>

## Stack

| Camada | Tecnologias |
|---|---|
| Frontend | Angular 22 (standalone, zoneless, signals), Angular Material 22 (Material 3), SCSS, Reactive Forms, Leaflet + OpenStreetMap |
| Backend | .NET 10 (LTS), ASP.NET Core Web API, Entity Framework Core 10, JWT, Swagger |
| Banco de dados | MySQL 8.4 (LTS) com o provider oficial `MySql.EntityFrameworkCore` |
| Geolocalização | Nominatim (geocodificação, via backend) e Haversine (distância) |
| Testes | xUnit v3 e testes de integração em MySQL real (backend), Vitest (frontend) |

## Arquitetura

```mermaid
flowchart LR
    U[Navegador<br/>Angular SPA] -- HTTPS + JWT --> API[ASP.NET Core API<br/>Controllers]
    U -- tiles --> OSM[(OpenStreetMap)]
    API --> APP[Application<br/>serviços e regras]
    APP --> DOM[Domain<br/>entidades e regras]
    APP --> INF[Infrastructure]
    INF -- EF Core --> DB[(MySQL 8.4)]
    INF -- 1 req/s + cache --> NOM[(Nominatim)]
    INF --> FS[(Arquivos<br/>currículos e logos)]
```

- O frontend **nunca** chama o Nominatim diretamente. A API centraliza a geocodificação, com cache em memória e no banco, fila de 1 requisição por segundo e identificação no User-Agent.
- As regras de negócio ficam no domínio e nos serviços. O Angular apenas reflete as regras; todas as permissões são verificadas na API.

```text
VagaAqui/
├── backend/                     # Solução .NET (VagaAqui.slnx)
│   ├── src/
│   │   ├── VagaAqui.API/            # Controllers, middlewares, configuração
│   │   ├── VagaAqui.Application/    # Serviços, DTOs, interfaces (por funcionalidade)
│   │   ├── VagaAqui.Domain/         # Entidades, enums, regras
│   │   └── VagaAqui.Infrastructure/ # EF Core, MySQL, migrations, Nominatim, arquivos, seed
│   ├── tests/                   # VagaAqui.UnitTests, VagaAqui.IntegrationTests
│   └── scripts/                 # SQL de preparação do MySQL
├── frontend/src/app/            # core/ (serviços, guards, interceptor), shared/, features/
├── docs/                        # Documentação do projeto e capturas de tela (docs/images)
├── .github/workflows/ci.yml     # Integração contínua (GitHub Actions)
└── docker-compose.yml           # MySQL opcional em container
```

## Início rápido

Pré-requisitos: [.NET SDK 10](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org/) 22.22+, 24.15+ ou 26+, e MySQL 8.4 (local ou via Docker).

```powershell
# 1. Banco: crie o usuário (veja "Banco de dados") e configure os segredos (veja "Configuração")
# 2. Backend: migrations + dados de exemplo, depois a API
cd backend
dotnet run --project src/VagaAqui.API -- --seed
dotnet run --project src/VagaAqui.API --launch-profile http
# 3. Frontend (em outro terminal)
cd frontend
npm install
npm start
```

Acesse <http://localhost:4200> e entre com uma conta de exemplo, por exemplo `candidata.ana@vagaaqui.test` ou `padaria@vagaaqui.test`, senha `VagaAqui@2026`.

## Roteiro de demonstração (cenário de aceite)

1. Na página inicial, clique em **Criar conta** → "Quero contratar" e cadastre uma empresa.
2. Em **Estabelecimentos → Novo**, preencha o endereço, clique em **Localizar endereço no mapa** e, se necessário, ajuste o marcador. Salve.
3. Em **Vagas → Nova vaga**, preencha a vaga, escolha o estabelecimento e clique em **Salvar e publicar**.
4. Saia e entre como candidato (ou crie uma conta de candidato).
5. Em **Mapa de vagas**, digite um endereço próximo, use **Usar minha localização** ou clique no mapa.
6. Escolha o raio. A lista e o mapa mostram as vagas do raio, com a distância de cada uma.
7. Clique num card (o mapa destaca o marcador) e no título da vaga: os detalhes abrem no painel ao lado da lista.
8. Clique em **Candidatar-me**.
9. Entre como a empresa: **Vagas → número de candidaturas → candidato**. Veja o perfil e o currículo e clique em **Chamar para o processo seletivo**.
10. Entre como o candidato: **Minhas candidaturas** mostra o status atualizado.

O mesmo cenário é executado automaticamente pelo teste `MvpAcceptanceScenarioTests` (backend).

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
npm test -- --watch=false
```

- **Backend:** testes unitários (regras de vaga e candidatura, Haversine, validações, cliente do Nominatim) e testes de integração contra o MySQL real `vagaaqui_test`, que é **apagado e recriado** a cada execução. Sem `ConnectionStrings:Test`, os testes de integração aparecem como ignorados.
- **Frontend:** serviços, guards, interceptor, formulários, sincronização entre lista e mapa, candidatura e avaliação.
- **Segurança:** `EndpointSecurityTests` mantém a lista de endpoints públicos e falha se um endpoint novo ficar sem autorização.
- **CI:** o workflow [`ci.yml`](.github/workflows/ci.yml) roda a cada push e pull request: build e testes do backend contra um MySQL 8.4 em container (com `--fail-skips on`, para que nenhum teste de integração seja ignorado), testes e build de produção do frontend e verificação de dependências vulneráveis (`dotnet list package --vulnerable` e `npm audit`).

## API

A documentação interativa completa fica no Swagger (`/swagger`). Visão geral:

### Autenticação

| Endpoint | Acesso | Descrição |
|---|---|---|
| `POST /api/auth/register` | Público | Cria conta de candidato (`fullName`) ou de empresa (`legalName`, `tradeName`) e já retorna o token |
| `POST /api/auth/login` | Público | Retorna o token JWT, válido por 60 min |
| `POST /api/auth/forgot-password` | Público | Envia o link de redefinição, válido por 30 min e de uso único. A resposta é a mesma, exista ou não a conta |
| `POST /api/auth/reset-password` | Público | Define a nova senha com o token do link |

### Busca

| Endpoint | Descrição |
|---|---|
| `GET /api/jobs` | Busca tradicional: `keyword`, `title` (cargo), `city`, `categoryId`, `contractTypes`, `experienceLevels`, `salaryFrom`, `salaryTo`, `publishedWithinDays`, `page`, `pageSize`. Ordena das mais recentes para as mais antigas |
| `GET /api/jobs/nearby` | Busca por proximidade: `latitude`, `longitude` e `radiusKm` (1, 3, 5, 10, 15, 25 ou 50), mais os mesmos filtros. Ordena pela menor distância |
| `GET /api/jobs/map` | Marcadores das vagas numa área visível do mapa (`minLatitude`, `maxLatitude`, `minLongitude`, `maxLongitude`), até 300 |
| `GET /api/jobs/{id}` | Detalhes da vaga (pública se publicada e no prazo). Para o candidato autenticado, informa favorito e candidatura |
| `GET /api/categories` | Categorias profissionais |
| `GET /api/geocoding/search?q=` | Busca de endereços (Brasil), com cache |

Exemplo: `GET /api/jobs/nearby?latitude=-27.595&longitude=-48.548&radiusKm=5&contractTypes=Clt`

**Como funciona a busca por raio**
1. A API valida as coordenadas e o raio.
2. Calcula o retângulo que envolve o círculo do raio e filtra no banco, usando o índice de latitude/longitude, apenas vagas publicadas, dentro do prazo e com localização válida.
3. Calcula a distância de Haversine (em linha reta) só para essas candidatas e descarta as que ficam fora do círculo, como as dos cantos do retângulo.
4. Ordena pela menor distância e pagina.

A palavra-chave ignora acentos e maiúsculas ("pao" encontra "Pão"). Curingas digitados (`%`, `_`) são tratados como texto comum.

### Empresa

| Endpoint | Descrição |
|---|---|
| `GET` / `PUT /api/companies/me` | Perfil. CNPJ opcional, validado pelos dígitos verificadores e único |
| `PUT` / `DELETE /api/companies/me/logo` | Logotipo: PNG, JPG ou WebP, até 2 MB, validado pelo conteúdo. Público em `GET /api/companies/{id}/logo` |
| `GET /api/companies/me/dashboard` | Indicadores do painel |
| `GET /api/companies/me/jobs` | Vagas da empresa em qualquer status, paginadas |
| `GET` / `POST /api/companies/establishments`, `PUT` / `DELETE …/{id}` | Estabelecimentos. Sem coordenadas, a API geocodifica o endereço. Não é possível excluir um estabelecimento com vagas |
| `POST /api/geocoding/address` | Localiza um endereço estruturado, com tentativas cada vez menos específicas |
| `POST /api/jobs`, `PUT /api/jobs/{id}`, `DELETE /api/jobs/{id}` | Cria (como rascunho), edita (exceto encerradas) e exclui (somente sem candidaturas) |
| `PATCH /api/jobs/{id}/status` | Rascunho → Publicada; Publicada ⇄ Pausada; qualquer → Encerrada (definitivo) |
| `GET /api/jobs/{id}/applications` | Candidaturas recebidas por uma vaga (filtro opcional `status`) |
| `GET /api/applications/{id}` | Perfil profissional completo do candidato e próximos status possíveis |
| `PATCH /api/applications/{id}/status` | Enviada → Em análise → Em processo seletivo → Aprovada ou Não selecionada |
| `GET /api/applications/{id}/resume` | Currículo enviado na candidatura (também acessível ao próprio candidato) |

### Candidato

| Endpoint | Descrição |
|---|---|
| `GET` / `PUT /api/candidates/me` | Perfil completo: experiências, formação e habilidades |
| `POST` / `GET` / `DELETE /api/candidates/me/resume` | Currículo em PDF, até 5 MB, armazenado fora da área pública |
| `POST /api/jobs/{id}/applications` | Candidatura com mensagem opcional; o currículo atual é vinculado |
| `GET /api/candidates/me/applications` | Candidaturas e andamento de cada processo |
| `DELETE /api/applications/{id}` | Cancela a própria candidatura enquanto o processo está aberto (o registro é mantido) |
| `POST` / `DELETE /api/jobs/{id}/favorite`, `GET /api/candidates/me/favorites` | Vagas salvas (idempotente) |

### Regras de negócio principais
- Toda vaga é presencial: ela pertence a um estabelecimento com coordenadas válidas. Não existe campo de modalidade.
- Para publicar, o prazo precisa estar vigente, a faixa salarial precisa ser coerente e o estabelecimento precisa ter localização. O último dia do prazo ainda é válido, no fuso de Brasília.
- Somente vagas publicadas e no prazo aparecem nas buscas.
- Não há candidatura duplicada para a mesma vaga, nem após o cancelamento. Vagas encerradas ou expiradas não recebem candidaturas.
- O processo seletivo só avança. Aprovada, não selecionada e cancelada são estados finais.
- Cada empresa só acessa os próprios estabelecimentos, vagas e candidaturas. Recursos de terceiros respondem 404.

## Segurança

| Item | Como é tratado |
|---|---|
| Senhas | PBKDF2 (HMAC-SHA512, 100 mil iterações, salt aleatório), política mínima de 8 caracteres com letra e número |
| Tokens | JWT HS256 com validação de assinatura, algoritmo, emissor, público e expiração (60 min); chave fora do código |
| Autorização | Política padrão exige autenticação; políticas por perfil (empresa/candidato); propriedade verificada nos serviços; teste que mantém a lista de endpoints públicos |
| Dados pessoais | Contato e currículo do candidato só para a empresa dona da vaga em que ele se candidatou; nenhuma rota pública expõe dados de candidatos |
| Arquivos | Validação pela assinatura binária (PDF, PNG, JPEG, WebP), limites de tamanho, nome aleatório, pasta fora da área pública, `nosniff` e CSP restritiva |
| Abuso | Limite de requisições por IP em login, cadastro, recuperação de senha, geocodificação e buscas; corpo das requisições limitado a 10 MB |
| Enumeração de contas | Login e recuperação de senha respondem igual para e-mails existentes ou não, inclusive no tempo de resposta |
| Cabeçalhos | `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`; HSTS e redirecionamento HTTPS fora de desenvolvimento |
| Frontend | Token enviado apenas para a API do VagaAqui; `returnUrl` limitado a caminhos internos; HTML dos popups do mapa escapado |
| Segredos | `user-secrets` em desenvolvimento e variáveis de ambiente em produção; nenhum segredo no Git |
| Dependências | Sem vulnerabilidades conhecidas (`dotnet list package --vulnerable` e `npm audit`, em 29/11/2026) |

## Publicação

**Caminho pronto:** [`deploy/README.md`](deploy/README.md) publica tudo num servidor gratuito (Always Free da Oracle Cloud) com Docker Compose: MySQL, API e Caddy (site, proxy para `/api` e HTTPS automático). Com `DEMO_ENABLED=true`, o sistema vira uma **demonstração pública**: dados de exemplo criados na inicialização, contas de exemplo na tela de login (entrar em um clique) e restauração diária dos dados. A CI sobe essa pilha a cada push e testa site, API e login pelo Caddy.

Para publicar de outra forma:

- **Frontend:** `npm run build` gera arquivos estáticos em `frontend/dist/vagaaqui/browser`. A configuração de produção chama a API em `/api` (mesmo domínio, via proxy reverso). Para outro domínio, ajuste `src/environments/environment.ts`. Configure o servidor para devolver `index.html` em rotas desconhecidas (SPA). A CSP usada no Caddy está em [`deploy/Caddyfile`](deploy/Caddyfile).
- **API:** `dotnet publish backend/src/VagaAqui.API -c Release` (ou a imagem de `backend/Dockerfile`). Defina `ConnectionStrings__Default`, `Jwt__SigningKey`, `App__FrontendBaseUrl`, `Email__Smtp__*` e `Geocoding__Nominatim__Contact`. Atrás de proxy, habilite `ReverseProxy` com `KnownProxies` (IPs) ou `KnownNetworks` (CIDR). Aplique as migrations com `--migrate` antes de iniciar (no modo demonstração isso é automático). A pasta `Storage:RootPath` precisa ser persistente; em hospedagem sem disco, troque `IFileStorage` por armazenamento de objetos.
- **Mapas:** os tiles públicos do OpenStreetMap não suportam tráfego intenso; com volume real, use um provedor de tiles. O mesmo vale para o Nominatim público, que pode ser substituído por uma instância própria via `Geocoding:Nominatim:BaseUrl`.

## Limitações conhecidas e próximos passos

- **Sessão:** sair da conta ou redefinir a senha não invalida um token já emitido (validade de até 60 min). Evolução: `SecurityStamp` validado a cada requisição ou refresh tokens.
- **Bloqueio de conta:** há limite de tentativas por IP, mas não bloqueio por conta após falhas repetidas.
- **Escala da busca:** a paginação da busca por raio é feita em memória após o pré-filtro. Para grandes volumes, evoluir para cálculo no SQL ou índice espacial (`POINT` + `SPATIAL INDEX`).
- **Notificações:** mudanças de status não geram e-mail; o candidato acompanha pelo painel (notificações avançadas estão fora do MVP).
- **Fora do escopo do MVP** (DOCUMENTACAO, seção 11): chat, IA, recomendações, pagamentos, assinaturas, avaliações de empresas, transporte público e tempo de deslocamento.

## Serviços externos

| Serviço | Uso | Observações |
|---|---|---|
| OpenStreetMap (tiles) | Mapa no frontend via Leaflet | Atribuição obrigatória; uso intenso exige provedor próprio de tiles |
| Nominatim | Geocodificação de endereços, sempre pelo backend | Política de uso: no máximo 1 req/s, cache obrigatório, sem autocomplete, User-Agent identificado |
| Google Fonts | Fontes Outfit e Material Symbols | Carregadas no `index.html` |

## Licença

Distribuído sob a licença MIT. Veja [`LICENSE`](LICENSE).
