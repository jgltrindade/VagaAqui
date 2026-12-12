# VagaAqui — Planejamento técnico (ETAPA 1)

**Data:** 28/11/2026
**Status:** aprovado em 28/11/2026, com as propostas 7.1 a 7.4 aceitas. MVP concluído (Etapas 1 a 7).
**Referência principal:** `docs/DOCUMENTACAO.md`

---

## 1. Análise do diretório e do ambiente

### Diretório

O projeto contém apenas documentação (`README.md`, `docs/DOCUMENTACAO.md`, `docs/PROMPT_MVP.md`). Não há código, solução .NET, projeto Angular nem repositório Git inicializado. Nada será sobrescrito.

### Ferramentas instaladas

| Ferramenta | Versão encontrada | Observação |
|---|---|---|
| .NET SDK | 10.0.404 (runtime 10.0.15) | .NET 10 é LTS (suporte até nov/2028) |
| Node.js | 26.13.1 | Versão LTS par, compatível com Angular 22 (`>=26.0.0`) |
| npm | 11.20.0 | — |
| Angular CLI | não instalada globalmente | Será usada via `npx @angular/cli@22` |
| MySQL Server | 8.4.9 (serviço `MySQL84` em execução) | MySQL 8.4 é LTS |
| Docker / Compose | 29.9.3 / v5.7.0 | Disponível como alternativa opcional |
| Git | 2.56.1 | Repositório ainda não inicializado |
| dotnet-ef | não instalado | Será instalado como ferramenta local (`dotnet tool`) |

### Versões definidas

| Pacote | Versão | Motivo |
|---|---|---|
| .NET / ASP.NET Core | 10 (LTS) | Instalado e LTS. O .NET 11 é STS e não está instalado |
| Entity Framework Core | 10.0.x | Acompanha o .NET 10 |
| Provider MySQL | `MySql.EntityFrameworkCore` 10.0.12 (Oracle) | **O Pomelo só chega ao EF Core 9** (ver riscos) |
| JWT | `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.x | Padrão do ASP.NET Core |
| Hash de senhas | `PasswordHasher<T>` (`Microsoft.Extensions.Identity.Core`) | PBKDF2 com salt e iterações, sem adotar o Identity completo |
| Swagger | `Swashbuckle.AspNetCore` | Interface Swagger UI, pedida no prompt |
| Testes backend | xUnit + `Microsoft.AspNetCore.Mvc.Testing` | Padrão do ecossistema .NET |
| Angular / Angular Material | 22.3.x | Versão estável mais recente |
| Leaflet | 1.9.4 | Estável; a 2.0 ainda está em beta |
| Testes frontend | Vitest (padrão do Angular CLI atual) | Não acrescenta ferramenta extra |

---

## 2. Arquitetura geral

```text
┌──────────────────────────┐     HTTPS/JSON + JWT     ┌──────────────────────────────┐
│ Angular 22 (SPA)         │ ───────────────────────► │ ASP.NET Core 10 Web API      │
│ Material + SCSS          │                          │  Controllers (finos)         │
│ Leaflet + tiles OSM ─────┼──► tile.openstreetmap.org│  Application (serviços/DTOs) │
└──────────────────────────┘                          │  Domain (entidades/regras)   │
                                                      │  Infrastructure (EF, arquivos,│
                                                      │   Nominatim, cache) ─────────┼──► nominatim.openstreetmap.org
                                                      └──────────────┬───────────────┘
                                                                     │ EF Core
                                                                ┌────▼────┐
                                                                │ MySQL 8.4│
                                                                └──────────┘
```

- O frontend nunca chama o Nominatim diretamente. Toda geocodificação passa pela API, que faz o cache, o controle de taxa e envia a identificação da aplicação.
- Os tiles do mapa são carregados direto do OpenStreetMap pelo Leaflet, com a atribuição obrigatória.
- Todas as regras de negócio e permissões ficam na API. O Angular só reflete essas regras na interface.

---

## 3. Estrutura de diretórios

```text
VagaAqui/
├── README.md
├── .gitignore
├── docker-compose.yml                  # opcional: MySQL em container
├── docs/
│   ├── DOCUMENTACAO.md
│   ├── PROMPT_MVP.md
│   └── PLANEJAMENTO.md
├── backend/
│   ├── VagaAqui.sln
│   ├── .config/dotnet-tools.json       # dotnet-ef local
│   ├── src/
│   │   ├── VagaAqui.API/
│   │   │   ├── Controllers/
│   │   │   ├── Middlewares/            # tratamento global de erros → ProblemDetails
│   │   │   ├── Extensions/             # registro de serviços, auth, CORS, Swagger
│   │   │   ├── appsettings.json        # sem segredos
│   │   │   ├── appsettings.Development.example.json
│   │   │   └── Program.cs
│   │   ├── VagaAqui.Application/
│   │   │   ├── DTOs/                   # por funcionalidade (Auth, Jobs, Companies…)
│   │   │   ├── Interfaces/             # IAppDbContext, IGeocodingService, IFileStorage, ICurrentUser…
│   │   │   ├── Services/               # AuthService, JobService, JobSearchService…
│   │   │   ├── Geo/                    # Haversine, BoundingBox (funções puras)
│   │   │   └── Common/                 # PagedResult, exceções de aplicação
│   │   ├── VagaAqui.Domain/
│   │   │   ├── Entities/
│   │   │   ├── Enums/
│   │   │   └── Exceptions/             # DomainException, BusinessRuleException
│   │   └── VagaAqui.Infrastructure/
│   │       ├── Data/                   # AppDbContext, Migrations, Seed
│   │       ├── Configurations/         # IEntityTypeConfiguration<T>
│   │       └── Services/               # NominatimGeocodingService, LocalFileStorage, JwtTokenService
│   └── tests/
│       ├── VagaAqui.UnitTests/
│       └── VagaAqui.IntegrationTests/
└── frontend/
    └── src/app/
        ├── core/        (guards, interceptors, services, models)
        ├── shared/      (components, pipes, directives)
        ├── features/    (auth, home, jobs, map-search, candidate, company, applications)
        ├── app.routes.ts
        └── app.config.ts
```

**Sem repositório genérico.** A Application define a interface `IAppDbContext`, com os `DbSet<T>`, e os serviços usam LINQ sobre ela. A Infrastructure implementa essa interface. Assim evitamos uma camada de repositórios redundante, mantemos as regras fora dos controllers e preservamos a testabilidade. Em troca, a Application passa a referenciar o pacote base do EF Core, sem referenciar o provider.

---

## 4. Modelagem do banco

### Entidades

| Entidade | Campos principais | Restrições e índices |
|---|---|---|
| **User** | Id, Email, PasswordHash, Role (`Candidate`/`Company`), IsActive, CreatedAt, UpdatedAt, LastLoginAt | `Email` único |
| **Candidate** | Id, UserId, FullName, Phone, City, State (UF), ProfessionalSummary, CreatedAt, UpdatedAt | `UserId` único (1:1) |
| **Company** | Id, UserId, LegalName, TradeName, Cnpj?, Description, LogoFileName?, Website?, Phone | `UserId` único; `Cnpj` único (aceita vários NULL) |
| **Establishment** | Id, CompanyId, Name, ZipCode, Street, Number, Complement?, Neighborhood, City, State, Latitude, Longitude, CreatedAt, UpdatedAt | Lat/Lng `DECIMAL(9,6)` (precisão de ~0,11 m); índice `(Latitude, Longitude)` |
| **Category** | Id, Name, Slug, Icon | `Name` e `Slug` únicos (dados fixos via seed) |
| **Job** | Id, CompanyId, EstablishmentId, CategoryId, Title, Description, Responsibilities, Requirements, DesirableRequirements?, SalaryMin?, SalaryMax?, ContractType, WorkSchedule, Benefits?, ExperienceLevel, Status, PublishedAt?, ApplicationDeadline, CreatedAt, UpdatedAt | Salários `DECIMAL(10,2)`; índices `(Status, ApplicationDeadline)`, `CategoryId`, `CompanyId`, `EstablishmentId`, `PublishedAt` |
| **Application** | Id, CandidateId, JobId, ResumeId?, Message?, Status, AppliedAt, StatusUpdatedAt | **Único `(CandidateId, JobId)`** |
| **Resume** | Id, CandidateId, OriginalFileName, StoredFileName (GUID), SizeBytes, UploadedAt, IsCurrent | Índice `(CandidateId, IsCurrent)` |
| **Experience** | Id, CandidateId, CompanyName, Position, StartDate, EndDate?, Description? | — |
| **Education** | Id, CandidateId, Institution, Course, Level, StartDate, EndDate? | — |
| **Skill** | Id, Name, NormalizedName | `NormalizedName` único |
| **CandidateSkill** | CandidateId, SkillId | PK composta |
| **Favorite** | CandidateId, JobId, CreatedAt | PK composta |
| **GeocodeCacheEntry** *(técnica)* | Id, QueryKey, ResultJson, CreatedAt | `QueryKey` único: evita geocodificar de novo endereços já conhecidos |
| **PasswordResetToken** *(depende da decisão 7.1)* | Id, UserId, TokenHash, ExpiresAt, UsedAt? | — |

Os enums são gravados como texto (`varchar`) para manter o banco legível e as migrations estáveis.

### Relacionamentos

```text
User 1──0..1 Candidate          User 1──0..1 Company   (o perfil é coerente com User.Role)
Company 1──N Establishment       Company 1──N Job
Establishment 1──N Job           Category 1──N Job
Candidate 1──N Application       Job 1──N Application
Candidate 1──N Resume            Application N──0..1 Resume (currículo usado na candidatura)
Candidate 1──N Experience        Candidate 1──N Education
Candidate N──N Skill (CandidateSkill)
Candidate N──N Job (Favorite)
```

- **Exclusões:** Establishment → Job usa `Restrict`, ou seja, não é possível excluir um estabelecimento com vagas. Job → Application usa `Restrict`. Os demais filhos do candidato usam `Cascade`.
- **Sem dados de autenticação duplicados:** o e-mail fica só em `User`. Os perfis o exibem por meio da navegação.
- **`Job.CompanyId`** é mantido conforme a modelagem pedida. O serviço valida que `Establishment.CompanyId == Job.CompanyId`.

---

## 5. Principais decisões técnicas

### Backend

1. **Remoto e híbrido impossíveis por construção.** Não existe campo de modalidade. Toda vaga exige um `EstablishmentId` com coordenadas.
2. **Estados da vaga:** `Draft → Published`, `Published ⇄ Paused` e qualquer estado `→ Closed` (terminal). Ao publicar, a API valida o estabelecimento com coordenadas válidas, o prazo futuro e `SalaryMin ≤ SalaryMax`. `DELETE` só vale para vagas sem candidaturas. Nos outros casos, a vaga deve ser encerrada.
3. **Expiração calculada, sem job em background.** A vaga está expirada quando `ApplicationDeadline < hoje` (data local de `America/Sao_Paulo`). As consultas públicas filtram `Status = Published AND ApplicationDeadline >= hoje`.
4. **Busca geográfica (`/api/jobs/nearby`):**
   - valida lat ∈ [-90, 90], lng ∈ [-180, 180] e raio ∈ {1, 3, 5, 10, 15, 25, 50};
   - calcula o *bounding box* (Δlat = r/111,32; Δlng = r/(111,32·cos lat));
   - no SQL, filtra vagas publicadas e não expiradas, estabelecimento dentro do bounding box (usando o índice de lat/lng) e os filtros adicionais, projetando apenas os campos necessários;
   - em memória, calcula Haversine (R = 6371 km), descarta os itens fora do raio (os cantos do retângulo), ordena por distância e pagina;
   - o Haversine fica numa função pura em `Application/Geo`, testada isoladamente.

   O pré-filtro mantém o conjunto pequeno. A paginação em memória depois do Haversine é aceitável no MVP e fica documentada como ponto de evolução (ver riscos).
5. **`/api/jobs/map`:** retorna marcadores compactos (id, título, empresa, lat, lng, distância), sem paginação e com limite de segurança, para os **mesmos filtros e raio**. A tela de mapa usa o *mesmo* conjunto de resultados para a lista e os marcadores (ver item 10), o que garante a sincronização.
6. **Geocodificação (Nominatim), encapsulada em `IGeocodingService`:**
   - identificação por `User-Agent: VagaAqui/1.0 (+contato configurável)`, com `accept-language=pt-BR` e `countrycodes=br`;
   - fila global de no máximo 1 requisição por segundo (`SemaphoreSlim` + intervalo);
   - cache em dois níveis: `IMemoryCache` e a tabela `GeocodeCacheEntry`, com chave = consulta normalizada;
   - rate limiting por IP no endpoint público (`Microsoft.AspNetCore.RateLimiting`, nativo do framework);
   - estabelecimentos: a API geocodifica o endereço ao salvar e o frontend mostra o ponto no mapa para **confirmar ou ajustar manualmente**, porque o Nominatim é impreciso para numeração no Brasil.
7. **Erros:** um middleware global converte exceções em `ProblemDetails` (RFC 7807). Mapeamento: não encontrado → 404, sem permissão → 403, conflito/duplicidade → 409, regra de negócio → 422, validação → 400.
8. **Validação:** DataAnnotations nos DTOs mais validações de negócio nos serviços. Não haverá FluentValidation, para não adicionar dependência sem necessidade.
9. **JWT:** HS256 com chave de no mínimo 256 bits vinda de configuração. Validação de issuer, audience, assinatura e expiração (60 min, clock skew de 1 min). Claims: `sub`, `email`, `role`. Logout no MVP é do lado do cliente (descarta o token). Refresh token fica fora do MVP.
10. **Autorização:** políticas `CandidateOnly` e `CompanyOnly`. A posse do registro é sempre verificada nos serviços, filtrando pelo id do usuário autenticado (resposta 404 para recursos de terceiros, para não revelar que existem).
11. **Currículos:**
    - armazenados em disco fora de `wwwroot`, num caminho configurável, com nome GUID;
    - validação de extensão `.pdf`, *magic bytes* `%PDF-` e tamanho máximo de 5 MB;
    - download só por endpoint autorizado: o próprio candidato, ou uma empresa que tenha candidatura desse candidato em vaga dela;
    - currículos antigos são mantidos enquanto estiverem referenciados por candidaturas;
    - `IFileStorage` permite trocar por armazenamento em nuvem depois.
12. **Logotipo:** PNG, JPEG ou WebP, até 2 MB, servido publicamente.
13. **Candidaturas:**
    - `DELETE /api/applications/{id}` = candidato **cancela** (status `Cancelled`, sem exclusão física, preservando o histórico);
    - a empresa altera entre `UnderReview`, `InSelection`, `Approved` e `Rejected`;
    - `Approved`, `Rejected` e `Cancelled` são terminais;
    - o índice único `(CandidateId, JobId)` bloqueia duplicidade também no banco, inclusive após cancelamento;
    - a empresa vê dados pessoais **apenas** de candidatos que se candidataram às vagas dela.
14. **Configuração e segredos:** `dotnet user-secrets` em desenvolvimento e variáveis de ambiente em produção. Os arquivos `*.example.json` são versionados e nenhuma senha ou chave real entra no Git. O CORS lê as origens permitidas da configuração.
15. **Seed:** executado por `dotnet run -- --seed`, apenas em `Development`. Inclui categorias, empresas fictícias com estabelecimentos espalhados pela Grande Florianópolis (Centro, Trindade, Estreito, Coqueiros, Itacorubi, Lagoa, Campeche, Ingleses, Canasvieiras, São José, Palhoça, Biguaçu), de modo a cobrir de 1 a 50 km, além de vagas variadas e candidatos de teste com credenciais documentadas no README.

### Frontend

1. **Angular 22 com o modelo atual:** standalone components, zoneless, signals para estado local e dos serviços, nova sintaxe de control flow (`@if`/`@for`), `inject()`, rotas com lazy loading (`loadComponent`/`loadChildren`) por feature. Sem SSR, porque o Leaflet depende do DOM.
2. **Reactive Forms tipados** em todos os formulários, com validações espelhando as da API. As mensagens de erro da API (`ProblemDetails`) são exibidas nos formulários.
3. **Autenticação:**
   - o `AuthService` guarda o token em `localStorage` e expõe o usuário atual como signal;
   - o interceptor funcional inclui o Bearer e trata 401 com logout e redirecionamento;
   - guards funcionais `authGuard` e `roleGuard('Candidate' | 'Company')`.
4. **Leaflet sem wrapper de terceiros:** um `MapComponent` em `shared` encapsula a instância, os ícones (corrigindo o caminho dos assets), os marcadores, o círculo do raio, o ponto de referência e os eventos. A sincronização lista ↔ mapa é feita por um *signal* `selectedJobId` compartilhado num serviço de estado da tela (`MapSearchStore`).
5. **Tela de busca geográfica:**
   - desktop: lista lateral (cerca de 380 px) e mapa ocupando o restante;
   - mobile: alternância Mapa/Lista;
   - endereço: busca disparada ao confirmar (Enter/botão), com debounce de 500 ms e mínimo de 3 caracteres, sem autocomplete agressivo;
   - clique no mapa define o ponto de referência; o botão "Usar minha localização" usa a Geolocation API (localhost já conta como contexto seguro);
   - o seletor de raio e os filtros reexecutam a busca;
   - clique no marcador abre o popup com o resumo; clique no item da lista centraliza o mapa e destaca o marcador;
   - vagas do mesmo estabelecimento são agrupadas num único marcador com lista no popup, para evitar marcadores sobrepostos sem adicionar plugin de cluster;
   - lista e marcadores vêm da **mesma resposta**: a lista mostra os resultados paginados com "carregar mais" e o mapa exibe exatamente os itens já carregados.
6. **Identidade visual:**
   - tema Material 3 customizado em SCSS: identidade "Orla", com fundos de areia, primária verde-mar e toque coral. Versões anteriores usaram verde-azulado e depois grafite + coral (ver registro de decisões);
   - tipografia legível e espaçamentos com escala de 4/8 px;
   - cards de vaga com distância em destaque;
   - estados de carregamento (skeleton/spinner), estados vazios ilustrados e `MatSnackBar` para sucesso e erro.

### Rotas do frontend

| Rota | Página | Acesso |
|---|---|---|
| `/` | Página inicial | Público |
| `/entrar`, `/cadastro` | Login, cadastro (escolha Candidato/Empresa) | Visitante |
| `/esqueci-senha`, `/redefinir-senha` | Recuperação de senha | Visitante (ver 7.1) |
| `/vagas` | Busca tradicional | Público |
| `/mapa` | Busca geográfica | Público |
| `/vagas/:id` | Detalhes da vaga | Público (candidatar-se e favoritar exigem login de candidato) |
| `/candidato` | Painel do candidato | Candidate |
| `/candidato/perfil` | Perfil e currículo | Candidate |
| `/candidato/candidaturas` | Minhas candidaturas | Candidate |
| `/candidato/favoritos` | Vagas salvas | Candidate |
| `/empresa` | Painel da empresa | Company |
| `/empresa/perfil` | Perfil da empresa | Company |
| `/empresa/estabelecimentos` | Estabelecimentos (com mapa de confirmação) | Company |
| `/empresa/vagas` | Gerenciamento de vagas | Company |
| `/empresa/vagas/nova`, `/empresa/vagas/:id/editar` | Formulário de vaga | Company |
| `/empresa/vagas/:id/candidaturas` | Gerenciamento de candidaturas | Company |

---

## 6. Plano de implementação

| Etapa | Entregas | Verificação |
|---|---|---|
| **2. Estrutura e banco** | `git init` + `.gitignore`; solução .NET com 4 projetos e 2 de testes; entidades, configurações e migration inicial; Swagger, CORS e middleware de erros; projeto Angular com Material, tema, layout, rotas e `environment` | `dotnet build`, `dotnet ef database update` no MySQL local, `ng build`, front chamando `/health` |
| **3. Autenticação** | Registro (Candidate/Company), login, JWT, hash, políticas, recuperação de senha (conforme 7.1); login/cadastro no front, interceptor e guards | Testes de integração de auth e autorização; fluxo manual no navegador |
| **4. Empresas e vagas** | Perfil e logotipo da empresa; estabelecimentos com geocodificação e confirmação no mapa; CRUD de vagas e transições de status; painel da empresa; perfil do candidato com experiências, formação, habilidades e currículo; seed | Testes de criação, edição e publicação de vagas; cadastro real de estabelecimento geocodificado |
| **5. Busca geográfica** *(prioridade)* | `/nearby`, `/map`, geocodificação com cache e controle de taxa; busca tradicional paginada; tela de mapa completa e responsiva | Testes de Haversine, filtro por raio e expiração; testes de sincronização lista ↔ mapa; verificação manual nos raios de 1 a 50 km com o seed |
| **6. Candidaturas e favoritos** | Candidatar-se, cancelar, listar, atualizar status pela empresa, download autorizado do currículo, favoritos, painel do candidato | Testes de duplicidade, vaga encerrada ou expirada e posse do registro |
| **7. Finalização** | Revisão de segurança, ajustes de UI e responsividade, README completo, credenciais de desenvolvimento, roteiro do cenário de aceite | Execução ponta a ponta dos 14 passos do critério de conclusão |

Cada etapa termina com build e testes passando. Ao fim de cada uma, apresento o que foi feito antes de seguir para a próxima.

---

## 7. Pontos que precisam da sua decisão

### 7.1. Recuperação de senha (`POST /api/auth/forgot-password`)

Para funcionar de verdade, o fluxo precisa de:

- um token de uso único, guardado com hash e com expiração de 30 minutos;
- um endpoint extra, `POST /api/auth/reset-password`;
- uma forma de entregar o link.

Proposta: uma interface `IEmailSender` com implementação SMTP via `System.Net.Mail` (nativo, sem dependência nova), configurável. Em desenvolvimento, quando não houver SMTP configurado, o link é registrado no log da API, apenas no ambiente `Development`. Isso não é simulação: o token e a redefinição funcionam de ponta a ponta, só o canal de entrega muda.

### 7.2. Endpoints adicionais necessários

Sem estes endpoints, as funcionalidades obrigatórias não fecham:

| Endpoint | Necessário para |
|---|---|
| `POST /api/auth/reset-password` | Concluir a recuperação de senha |
| `GET /api/geocoding/search?q=` | Busca por endereço via backend (exigido pelo prompt) |
| `GET /api/geocoding/reverse?lat=&lng=` | Mostrar o nome do ponto clicado no mapa (opcional; pode ficar fora) |
| `GET /api/categories` | Filtros e formulário de vaga |
| `POST`/`GET /api/candidates/me/resume` | Upload e download do próprio currículo |
| `GET /api/applications/{id}/resume` | Empresa baixar o currículo da candidatura (com autorização) |
| `PUT /api/companies/me/logo` e `GET /api/companies/{id}/logo` | Logotipo opcional |
| `GET /api/companies/me/jobs` | Gestão de vagas da empresa, incluindo rascunhos e pausadas (o `GET /api/jobs` é público) |
| `GET /api/companies/me/dashboard` | Indicadores do painel da empresa (RF11) |
| `GET /api/health` | Verificação de execução |

Experiências, formação e habilidades serão enviadas dentro do `PUT /api/candidates/me`, sem endpoints próprios.

### 7.3. Banco de dados local

Proposta: usar o **MySQL 8.4 já instalado e em execução**. Você cria um usuário `vagaaqui` com permissão nos bancos `vagaaqui` e `vagaaqui_test` e informa a senha via `user-secrets`. Eu nunca digito nem gravo a senha no código. Também deixo um `docker-compose.yml` opcional para quem clonar o projeto sem MySQL instalado.

### 7.4. Testes de integração

Proposta: rodar os testes de integração contra um banco MySQL real de teste (`vagaaqui_test`), em vez de SQLite ou InMemory. O motivo é detectar diferenças de comportamento do provider Oracle (risco R1), o que é mais fiel ao ambiente real. A contrapartida é que os testes exigem MySQL em execução.

---

## 8. Riscos e pontos de atenção

| # | Risco | Mitigação |
|---|---|---|
| R1 | **Provider MySQL:** o Pomelo (mais usado) não tem versão para EF Core 10. O provider oficial da Oracle é menos maduro e tem histórico de limitações em traduções LINQ e migrations | LINQ simples e cálculo geográfico em C#; testes de integração no MySQL real; validar a migration logo na Etapa 2. Plano B: .NET 9 + Pomelo 9, que não é LTS |
| R2 | **Política do Nominatim:** limite de 1 req/s, proibição de autocomplete e de uso pesado, risco de bloqueio | Controle de taxa global, cache em memória e banco, busca só ao confirmar, User-Agent identificado; o seed usa coordenadas fixas e não chama o Nominatim |
| R3 | **Precisão da geocodificação no Brasil:** números de endereço e CEPs costumam falhar | Fallback para rua, bairro e cidade; confirmação e ajuste manual do pino pela empresa |
| R4 | **Paginação em memória após Haversine** não escala para volumes muito grandes | O bounding box indexado limita o volume; caminho de evolução documentado (cálculo no SQL ou tipo espacial `POINT` com índice `SPATIAL`) |
| R5 | **Uso dos tiles do OSM:** a política proíbe uso intenso e exige atribuição | Atribuição visível; para produção com tráfego, documentar a troca por um provedor de tiles |
| R6 | **Leaflet em SPA moderna:** caminhos dos ícones no bundler e mapa em aba oculta no mobile, que exige `invalidateSize` | Tratado no `MapComponent` |
| R7 | **Geolocalização** exige contexto seguro (HTTPS ou localhost) e permissão do usuário | Mensagens claras quando negada; alternativas de endereço e clique no mapa |
| R8 | **Fuso horário do prazo das vagas** | `ApplicationDeadline` como data, comparada com a data local de `America/Sao_Paulo` |
| R9 | **Dados pessoais (LGPD):** currículos e contatos | Acesso restrito por posse e candidatura, DTOs sem campos sensíveis em rotas públicas, arquivos fora da área pública |
| R10 | **Hospedagem futura:** currículos em disco local não funcionam em hospedagem sem disco persistente | Abstração `IFileStorage`; documentado no README |
| R11 | **Ecossistema recente** (Angular 22, Node 26) com bibliotecas de terceiros | Poucas dependências: apenas Material e Leaflet no front |

---

## 9. Fora do escopo (mantido conforme a documentação)

Chat, IA, recomendações, pagamentos, assinaturas, avaliações, transporte público, tempo de deslocamento, notificações avançadas, refresh token, painel administrativo e CRUD de categorias (as categorias vêm do seed).

---

## 10. Registro de decisões durante a implementação

| Etapa | Decisão | Motivo |
|---|---|---|
| 2 | Entidade `Application` renomeada para **`JobApplication`**. A tabela continua `Applications` | O nome `Application` colide com o namespace `VagaAqui.Application`, o que quebra a resolução de tipos em C# |
| 2 | Solução no formato **`.slnx`** (`VagaAqui.slnx`) | Formato padrão do .NET 10 SDK, mais legível que o `.sln` |
| 2 | Versões NuGet centralizadas em `Directory.Packages.props` e opções comuns em `Directory.Build.props` (`TreatWarningsAsErrors`) | Mantém versões consistentes entre os projetos |
| 2 | **xUnit v3** com Microsoft.Testing.Platform (`global.json`) | O `dotnet test` do .NET 10 não executa mais o xUnit v3 pelo VSTest |
| 2 | Aplicação de migrations via `dotnet run -- --migrate`, além do `dotnet ef` | Quem clona o projeto não precisa instalar o `dotnet-ef` para preparar o banco |
| 2 | `IDesignTimeDbContextFactory` com connection string fictícia | `migrations add` não precisa de banco nem de segredos |
| 2 | Categorias inseridas via `HasData`, dentro da migration | São dados de referência necessários em todos os ambientes, não dados fictícios |
| 2 | Check constraints no MySQL (faixa de latitude/longitude, `SalaryMin ≤ SalaryMax`, salários ≥ 0) | Defesa em profundidade além da validação nos serviços |
| 2 | CORS em `Development` também aceita qualquer porta de `localhost` | O `ng serve` muda de porta quando a 4200 está ocupada. Em produção valem apenas as origens configuradas |
| 2 | Frontend: Vitest (padrão do Angular 22), tema Material 3 gerado pelo schematic `theme-color` (primária `#0F766E`, terciária `#F26B4F`), ícones Material Symbols, locale `pt-BR` e moeda `BRL` | Seguir o padrão atual do Angular, com a identidade visual definida no plano |
| 2 | Testes de integração ignorados (skip) quando `ConnectionStrings:Test` não está configurada; o banco de testes precisa conter "test" no nome | Evita falsos negativos e protege o banco de desenvolvimento contra o drop |
| 2 | **R1 confirmado:** o provider Oracle grava `DateOnly` como `date`, mas falha ao ler (`InvalidCastException`). Corrigido com `DateOnlyConverter` (`DateOnly ↔ DateTime`) aplicado por convenção, sem alterar o schema | Coberto por teste de integração que inclui `DateOnly?` e filtro LINQ por data (consulta de vagas não expiradas) |
| 2 | Script de banco dividido em modelo versionado (`setup-local-database.example.sql`) e cópia local ignorada pelo Git | Evita que a senha do banco seja versionada |
| 3 | Application organizada **por funcionalidade** (`Auth/`, `Candidates/`, `Companies/`), cada uma com DTOs, interface e serviço | Mantém juntos os arquivos que mudam juntos; a estrutura `DTOs/Services/Interfaces` da documentação era sugestão |
| 3 | **Política de autorização padrão** (`FallbackPolicy`): todo endpoint exige autenticação, salvo `[AllowAnonymous]` | Seguro por padrão: esquecer um `[Authorize]` não expõe dados |
| 3 | Hash de senha com `PasswordHasher` do ASP.NET Core Identity (PBKDF2), sem adotar o Identity completo | Algoritmo testado e mantido pela Microsoft, sem trazer tabelas e conceitos desnecessários |
| 3 | Login com resposta idêntica para e-mail inexistente e senha errada, inclusive no tempo de resposta (hash fictício) | Evita a enumeração de contas |
| 3 | Rate limiting nativo (`Microsoft.AspNetCore.RateLimiting`) por IP em login, cadastro e recuperação de senha, configurável | Proteção contra força bruta e abuso de envio de e-mails. Atrás de proxy reverso será preciso habilitar `ForwardedHeaders` |
| 3 | `GET /api/candidates/me` e `GET /api/companies/me` (somente leitura) antecipados da Etapa 4 | Necessários para testar a autorização por perfil e alimentar os painéis iniciais |
| 3 | Sem revogação de JWT no MVP: o logout descarta o token no cliente e a redefinição de senha não invalida tokens já emitidos (validade de 60 min) | Mantém a API stateless. Evolução possível: `SecurityStamp` no usuário validado a cada requisição |
| 3 | Sessão no `localStorage`, com o token enviado apenas a URLs da própria API e encerramento automático na expiração ou em respostas 401 | Simplicidade no SPA. O risco de XSS é mitigado pelo escape padrão do Angular e pela ausência de HTML dinâmico |
| 3 | `returnUrl` aceito apenas para caminhos internos (`/…`, nunca `//…`) | Evita *open redirect* após o login |
| 4 | Regras da vaga no domínio (`Job.ChangeStatus`, `EnsureCanBePublished`, `IsPubliclyVisible`) | Regras centrais testáveis sem banco e usadas por todos os fluxos |
| 4 | Datas de negócio no fuso `America/Sao_Paulo` (`BrazilTime`) | Prazo e expiração não podem depender do fuso do servidor. Um teste pegou exatamente essa diferença entre UTC e Brasília |
| 4 | Geocodificação em duas camadas: `NominatimGeocodingProvider` (HTTP, fila global de 1 req/s, User-Agent) e `CachedGeocodingService` (cache em memória e no banco, 90 dias) | Separa a política de uso do serviço público da lógica de cache. Os testes substituem só o provider |
| 4 | Endereço estruturado com tentativas cada vez menos específicas (com CEP → sem CEP → sem número) e confirmação manual no mapa | O Nominatim é impreciso para números e CEPs no Brasil (risco R3) |
| 4 | Endpoint extra `POST /api/geocoding/address` (somente empresas) | O frontend localiza o endereço antes de salvar, sem chamar o Nominatim diretamente |
| 4 | Arquivos validados pela assinatura binária (`%PDF-`, PNG, JPEG, WebP), nome GUID, `X-Content-Type-Options: nosniff` | Extensão e Content-Type podem ser falsificados; evita execução de conteúdo enviado |
| 4 | Currículos antigos são apagados ao substituir, **exceto** os vinculados a candidaturas | A empresa continua vendo o currículo enviado na candidatura (Etapa 6) |
| 4 | Perfil do candidato atualizado em uma única requisição (`PUT /api/candidates/me`), com as listas substituindo as anteriores | Menos endpoints e operação atômica. Habilidades reaproveitadas por nome normalizado |
| 4 | Mapa com Leaflet sem wrapper e marcadores em SVG (`divIcon`) | Evita dependência extra e o problema conhecido dos caminhos de ícones do Leaflet em bundlers |
| 4 | Orçamento do bundle inicial ajustado para 700 kB (aviso) | Angular Material e CDK no cabeçalho e nas notificações somam ~230 kB, necessários em toda página. Transferência real: ~133 kB |
| 4 | Seed com coordenadas fixas e domínio `.test` | Não consome a cota do Nominatim e não usa e-mails que possam existir |
| 5 | Busca por raio: pré-filtro com retângulo envolvente no SQL (índice de lat/lng) e Haversine em memória só para as candidatas | Conforme o plano. A função `RankByDistance` é pura e testada de forma isolada, inclusive para os cantos do retângulo, que precisam ser descartados |
| 5 | **Provider MySQL (R1), dois achados:** `string.Contains` vira `LOCATE()`, que diferencia acentos, e `EF.Functions.Like` com escape `\` gera SQL inválido. Solução: `LIKE` com escape `!` | O `LIKE` respeita a collation `utf8mb4_0900_ai_ci` ("pao" encontra "Pão"). Coberto por testes de integração com acentos e curingas |
| 5 | Lista e mapa vêm da mesma coleção (`MapSearchStore.items`). Os marcadores são derivados dela e agrupados por estabelecimento, e "carregar mais" atualiza os dois | Garante que mapa e listagem mostram sempre os mesmos resultados, sem marcadores sobrepostos no mesmo endereço |
| 5 | `GET /api/jobs/map` usado no mapa de exploração da página inicial (vagas da área visível, até 300), com recarga por debounce ao mover o mapa | Visitantes veem as vagas no mapa sem precisar definir ponto ou raio |
| 5 | Estado da busca na URL (`/mapa?lat&lng&raio&…`), em português | Links compartilháveis, botão "voltar" do navegador e chegada a partir da página inicial e dos detalhes da vaga |
| 5 | Geocodificação no frontend só ao confirmar (Enter/botão), com cache por sessão e remoção de lugares duplicados. Filtros e palavra-chave com debounce | Política de uso do Nominatim (sem autocomplete). O Nominatim devolve o mesmo bairro duas vezes (bairro e limite administrativo) |
| 5 | Enquadramento do mapa adiado quando ele está oculto (visão "Lista" no celular) | Encontrado na verificação no navegador: com tamanho zero, o Leaflet calculava um zoom errado |
| 5 | Rate limiting das buscas públicas (120/min por IP) | Proteção contra abuso, já que as buscas não exigem login |
| 6 | Regras de candidatura no domínio (`JobApplication.ChangeStatusByCompany`, `Cancel`, `CompanyTransitionsFrom`): o processo só avança, há estados finais e cada ator tem suas próprias ações | Regras testáveis sem banco. A API devolve os próximos status possíveis, e a interface só mostra ações válidas |
| 6 | Cancelamento como mudança de status (não exclusão) e índice único (candidato, vaga) mantido | Preserva o histórico para a empresa e cumpre a RN08 também após o cancelamento |
| 6 | `JobDetailsResponse.Viewer` (favorito, candidatura e status) para o candidato autenticado | A página da vaga mostra o estado certo sem requisições extras. Quem já se candidatou continua vendo a vaga após o encerramento |
| 6 | Endpoint extra `GET /api/applications/{id}` (detalhe para a empresa) | Necessário para consultar o perfil profissional do candidato (perfil Empresa, seção 4.3) |
| 6 | Rótulo "Não selecionada" para o status `Rejected` | Linguagem mais cuidadosa para o candidato, sem mudar o contrato da API |
| 6 | Seed de candidaturas como etapa separada e idempotente | Bancos que já tinham o seed recebem os dados novos sem duplicação. Um teste reproduz o cenário com um contexto novo, o que revelou um erro de carregamento do e-mail que passava despercebido |
| 6 | Cenário de aceite do MVP (14 passos) automatizado como teste de integração | O critério de conclusão vira uma verificação contínua, não apenas manual |
| 7 | Teste que mantém a lista de endpoints públicos (`EndpointSecurityTests`) e confere as políticas por área | Um endpoint novo sem autorização falha no build de testes, não em produção |
| 7 | CSP `default-src 'none'` nas respostas da API (exceto Swagger em desenvolvimento) e limite global de 10 MB no corpo das requisições | Defesa em profundidade para arquivos enviados e contra requisições grandes demais (o padrão do Kestrel é 30 MB) |
| 7 | Suporte opcional a proxy reverso (`ReverseProxy:*`), com lista obrigatória de proxies confiáveis | Sem isso, atrás de um proxy o limite por IP bloquearia todos os usuários juntos; aceitar o cabeçalho de qualquer origem permitiria falsificar o IP |
| 7 | Cabeçalho compacto em celulares de 360 px (sem "Criar conta", que segue acessível pela tela de login) | A auditoria automática em todas as telas encontrou rolagem horizontal de 18 px causada pelo cabeçalho |
| Pós-MVP | Detalhes da vaga num painel sobre o mapa, ao lado da lista, em vez de navegar para outra página; vaga aberta guardada na URL (`?vaga=`) | O candidato compara vagas sem perder a busca, a lista nem o enquadramento do mapa |
| Pós-MVP | Paleta trocada de verde-azulado para **grafite + coral**: tema regenerado pelo schematic `theme-color` (primária `#334155`, terciária `#E8573A`, neutra `#64748B`), primária do Material fixada na cor-base e cores fixas trocadas por tokens (`--va-brand-ink`, `--va-brand-dark`) | Escolha de identidade visual. Com os tokens, uma nova troca de paleta exige mudar só `styles.scss`, o tema gerado e a `theme-color` do `index.html` |
| Pós-MVP | Header em **cápsula de vidro** flutuante nas telas cheias (mapa), no lugar da barra; rodapé omitido nessas telas. Painel da vaga, controles e enquadramento do mapa começam abaixo da cápsula (`--va-map-top-inset`) | O mapa ganha a altura total da tela sem que nada fique escondido sob o header |
| Pós-MVP | Raio de busca em **slider** com paradas fixas (1 a 50 km), buscando só ao soltar | Os botões quebravam em duas linhas no painel; o slider ocupa uma linha e evita uma busca por parada durante o arraste |
| Pós-MVP | **Cartão do local** (vidro) no lugar do popup simples: empresa, bairro, distância e uma linha por vaga com salário e contrato; a lista destaca todas as vagas do local escolhido no mapa | O popup antigo repetia a empresa em cada vaga e não mostrava salário nem contrato. O vidro ficou só no cartão: no painel da vaga, com muito texto, o fundo sólido lê melhor |
| Pós-MVP | Nível da vaga com nomenclatura **por cargo** (Auxiliar, Assistente, Técnico, Analista, Supervisor, Coordenador, Gerente) além da **por experiência** (júnior, pleno, sênior...), num campo único com grupos nos seletores | Júnior/pleno/sênior não serve à maioria das profissões. Campo único: sem migration (o enum já é gravado como texto) e sem mudar filtros e API; uma vaga tem um nível só |
| Pós-MVP | Seed **incremental por conta** e ampliado para 15 empresas, 29 estabelecimentos e 51 vagas na Grande Florianópolis | Empresas novas chegam a bancos já populados com `--seed`, sem alterar dados existentes |
| Pós-MVP | **Publicação em um servidor gratuito** (Always Free da Oracle Cloud) com Docker Compose: MySQL, API e Caddy (site, proxy de `/api` e HTTPS automático) | As opções gratuitas de MySQL gerenciado estão acabando (a Aiven encerra a sua em 12/2026); uma VM com Docker mantém a arquitetura sem trocar banco nem armazenamento de arquivos |
| Pós-MVP | **Modo demonstração** (`Demo:Enabled`): dados de exemplo na inicialização, contas de exemplo expostas em `GET /api/demo` para login em um clique, restauração diária (banco recriado e uploads apagados) e e-mail só em log | Recrutadores testam sem cadastro; o que visitantes alteram não se acumula. Senhas das contas de exemplo são públicas de propósito e só existem nesse modo |
| Pós-MVP | Critical CSS inlining do Angular desligado no build de produção | Ele injeta um script inline que uma CSP sem `unsafe-inline` bloquearia, deixando o site sem estilos |
| Pós-MVP | Identidade visual **Orla** (escolhida entre mock-ups de redesign que mantinham a estrutura da busca por mapa): areia nos fundos e linhas, verde-mar `#0F766E` para ação e seleção, tinta `#1F2A2E` em textos e marcadores e coral `#E86A3A` só no contador do marcador; fonte Outfit; botões e cápsula do header em pílula, cartões brancos com borda de areia e cantos de 16 a 22 px. Tema regenerado pelo schematic `theme-color` (primária `#0F766E`, terciária `#E86A3A`, neutra `#86807A`) | O grafite deixava a busca sóbria demais para um produto de bairro; a paleta quente com verde-mar ficou mais acolhedora sem perder contraste. A troca ficou restrita aos tokens, ao tema gerado e aos componentes compartilhados |
