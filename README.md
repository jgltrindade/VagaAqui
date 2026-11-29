# VagaAqui

Plataforma web de vagas de emprego **presenciais** com **busca geográfica**: o candidato informa um endereço, usa a localização atual ou clica no mapa e vê as oportunidades dentro do raio escolhido.

> **Status:** em desenvolvimento. Etapas 2 a 6 concluídas: estrutura e banco, autenticação, empresas/vagas/perfis, busca geográfica e candidaturas/favoritos. O fluxo completo do MVP funciona de ponta a ponta. Próxima: Etapa 7 (finalização).
> Planejamento e decisões técnicas em [`docs/PLANEJAMENTO.md`](docs/PLANEJAMENTO.md); requisitos em [`docs/DOCUMENTACAO.md`](docs/DOCUMENTACAO.md).

## Stack

| Camada | Tecnologias |
|---|---|
| Frontend | Angular 22 (standalone, zoneless, signals), Angular Material 22 (Material 3), SCSS, Reactive Forms, Leaflet + OpenStreetMap |
| Backend | .NET 10 (LTS), ASP.NET Core Web API, Entity Framework Core 10, JWT, Swagger |
| Banco de dados | MySQL 8.4 (LTS) com o provider oficial `MySql.EntityFrameworkCore` |
| Geolocalização | Nominatim (geocodificação, via backend) e Haversine (distância) |
| Testes | xUnit v3 (backend), Vitest (frontend) |

## Estrutura

```text
VagaAqui/
├── backend/                     # Solução .NET (VagaAqui.slnx)
│   ├── src/
│   │   ├── VagaAqui.API/            # Controllers, middlewares, configuração
│   │   ├── VagaAqui.Application/    # Serviços, DTOs, interfaces
│   │   ├── VagaAqui.Domain/         # Entidades, enums, regras
│   │   └── VagaAqui.Infrastructure/ # EF Core, MySQL, migrations, integrações
│   ├── tests/                   # VagaAqui.UnitTests, VagaAqui.IntegrationTests
│   └── scripts/                 # SQL de preparação do MySQL
├── frontend/                    # Aplicação Angular
├── docs/                        # Documentação do projeto
└── docker-compose.yml           # MySQL opcional em container
```

## Pré-requisitos

- [.NET SDK 10](https://dotnet.microsoft.com/download) (10.0.100 ou superior)
- [Node.js](https://nodejs.org/) 22.22+, 24.15+ ou 26+
- MySQL 8.4 local **ou** Docker (veja a opção B)

## 1. Banco de dados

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

O container expõe a porta **3307**. Use `port=3307` nas connection strings abaixo.

## 2. Configuração da API (segredos fora do código)

Em desenvolvimento, as connection strings ficam no **user-secrets** do .NET, armazenado fora do repositório. Substitua `SUA_SENHA` pela senha definida no passo anterior:

```powershell
cd backend
dotnet user-secrets set "ConnectionStrings:Default" "server=localhost;port=3306;database=vagaaqui;user=vagaaqui;password=SUA_SENHA" --project src/VagaAqui.API
dotnet user-secrets set "ConnectionStrings:Test" "server=localhost;port=3306;database=vagaaqui_test;user=vagaaqui;password=SUA_SENHA" --project tests/VagaAqui.IntegrationTests
```

Gere também a chave de assinatura dos tokens JWT, um valor aleatório de 384 bits que nunca vai para o Git:

```powershell
$b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String($b)) --project src/VagaAqui.API
```

Em outros ambientes, use variáveis de ambiente, como `ConnectionStrings__Default`, `Jwt__SigningKey` e `Cors__AllowedOrigins__0`.

| Chave | Descrição |
|---|---|
| `ConnectionStrings:Default` | Banco da aplicação (**obrigatória**) |
| `Jwt:SigningKey` | Chave HMAC dos tokens, com no mínimo 32 caracteres (**obrigatória**, secreta) |
| `Jwt:Issuer`, `Jwt:Audience`, `Jwt:ExpirationMinutes` | Emissor, público e validade dos tokens (padrão: 60 min) |
| `App:FrontendBaseUrl` | Endereço do frontend usado nos links enviados por e-mail (**obrigatória**) |
| `Cors:AllowedOrigins` | Origens autorizadas a chamar a API. Em `Development`, qualquer `localhost` também é aceito |
| `Email:Smtp:*` | Servidor SMTP (`Host`, `Port`, `EnableSsl`, `UserName`, `Password`, `FromAddress`). **Obrigatório em produção.** Fora de produção, sem SMTP, os e-mails, inclusive o link de redefinição de senha, aparecem no log da API |
| `RateLimiting:*` | Limite de requisições por IP: login e cadastro (10/min), recuperação de senha (5 a cada 15 min), geocodificação (30/min) e buscas (120/min) |
| `Storage:RootPath` | Pasta dos currículos e logotipos (padrão: `storage`, relativa à API e ignorada pelo Git) |
| `Geocoding:Nominatim:Contact` | Contato (URL ou e-mail) incluído no User-Agent enviado ao Nominatim, exigido pela política de uso. Configure em produção |

## 3. Executar o backend

```powershell
cd backend
dotnet run --project src/VagaAqui.API -- --migrate      # cria o banco e aplica as migrations
dotnet run --project src/VagaAqui.API --launch-profile http
```

- API: <http://localhost:5080>
- Swagger: <http://localhost:5080/swagger>
- Health check: <http://localhost:5080/api/health>

### Dados de desenvolvimento (seed)

```powershell
dotnet run --project src/VagaAqui.API -- --seed     # aplica as migrations e insere os dados fictícios
```

O seed roda apenas no ambiente `Development` e só uma vez (se os dados já existem, não faz nada). Ele cria:

- **8 empresas** fictícias com **14 estabelecimentos** espalhados pela Grande Florianópolis, a distâncias entre 1 e ~50 km do Centro (Centro, Trindade, Estreito, Itacorubi, Lagoa, Campeche, Canasvieiras, Ingleses, São José, Palhoça, Biguaçu, Tijucas e Garopaba), para testar todos os raios de busca;
- **23 vagas** em várias categorias e status: publicadas, rascunho, pausada, encerrada e uma publicada com prazo vencido;
- **3 candidatos** de teste, com **6 candidaturas** em estágios diferentes e 2 vagas salvas. Essa parte é aplicada também em bancos que já tinham o seed anterior.

Os e-mails usam o domínio reservado `.test`, que nunca corresponde a contas reais. **Senha de todas as contas: `VagaAqui@2026`.**

| Perfil | E-mail |
|---|---|
| Empresa | `padaria@vagaaqui.test`, `mercado@vagaaqui.test`, `clinica@vagaaqui.test`, `techmar@vagaaqui.test`, `hotel@vagaaqui.test`, `logsul@vagaaqui.test`, `escola@vagaaqui.test`, `construtora@vagaaqui.test` |
| Candidato | `candidata.ana@vagaaqui.test`, `candidato.bruno@vagaaqui.test`, `candidata.carla@vagaaqui.test` |

As coordenadas do seed são fixas: ele não consulta o serviço de geocodificação.

### Migrations com dotnet-ef

As migrations também podem ser aplicadas com o `dotnet-ef`, instalado como ferramenta local:

```powershell
dotnet tool restore
dotnet ef database update --project src/VagaAqui.Infrastructure --startup-project src/VagaAqui.API --connection "server=...;database=vagaaqui;..."
```

## 4. Executar o frontend

```powershell
cd frontend
npm install
npm start
```

Aplicação em <http://localhost:4200>. Em desenvolvimento, o rodapé mostra o estado da conexão com a API e o banco.

## 5. Testes

```powershell
cd backend
dotnet test --solution VagaAqui.slnx
```

Os testes de integração rodam contra o banco real `vagaaqui_test`, que é **apagado e recriado** a cada execução. Sem `ConnectionStrings:Test` configurada, eles aparecem como ignorados.

```powershell
cd frontend
npm test -- --watch=false
```

## Autenticação e perfis

| Endpoint | Acesso | Descrição |
|---|---|---|
| `POST /api/auth/register` | Público | Cria conta de candidato (`fullName`) ou de empresa (`legalName`, `tradeName`) e já retorna o token |
| `POST /api/auth/login` | Público | Retorna o token JWT, válido por 60 min |
| `POST /api/auth/forgot-password` | Público | Envia o link de redefinição, válido por 30 min e de uso único. A resposta é a mesma, exista ou não a conta |
| `POST /api/auth/reset-password` | Público | Define a nova senha com o token do link |
- Todo endpoint exige autenticação por padrão. Os públicos são marcados explicitamente.
- Senhas são guardadas com PBKDF2 (HMAC-SHA512, 100 mil iterações, salt aleatório). Os tokens de redefinição são guardados só como hash SHA-256.
- O frontend guarda a sessão no `localStorage`, envia o token apenas para a API do VagaAqui e encerra a sessão sozinho quando o token expira ou é recusado.

## Busca de vagas

| Endpoint | Descrição |
|---|---|
| `GET /api/jobs` | Busca tradicional: `keyword`, `title` (cargo), `city`, `categoryId`, `contractTypes`, `experienceLevels`, `salaryFrom`, `salaryTo`, `publishedWithinDays`, `page`, `pageSize`. Ordena das mais recentes para as mais antigas |
| `GET /api/jobs/nearby` | Busca por proximidade: `latitude`, `longitude` e `radiusKm` (1, 3, 5, 10, 15, 25 ou 50), mais os mesmos filtros. Ordena pela menor distância |
| `GET /api/jobs/map` | Marcadores das vagas numa área visível do mapa (`minLatitude`, `maxLatitude`, `minLongitude`, `maxLongitude`), até 300. Usado no mapa da página inicial |

Exemplo: `GET /api/jobs/nearby?latitude=-27.595&longitude=-48.548&radiusKm=5&contractTypes=Clt`

**Como funciona a busca por raio**
1. A API valida as coordenadas e o raio.
2. Calcula o retângulo que envolve o círculo do raio e filtra no banco, usando o índice de latitude/longitude, apenas vagas publicadas, dentro do prazo e com localização válida.
3. Calcula a distância de Haversine (em linha reta) só para essas candidatas e descarta as que ficam fora do círculo, como as dos cantos do retângulo.
4. Ordena pela menor distância e pagina.

A palavra-chave ignora acentos e maiúsculas: "pao" encontra "Pão". Curingas digitados (`%`, `_`) são tratados como texto comum.

**No frontend** (`/mapa`), o ponto de referência pode vir de um endereço (geocodificado pela API), da localização atual (com permissão do navegador) ou de um clique no mapa. A lista e os marcadores do mapa vêm da mesma coleção de resultados. Clicar num card centraliza e destaca o marcador; clicar num marcador destaca o card. A busca fica na URL, então pode ser compartilhada e o "voltar" do navegador a restaura. No celular, um botão alterna entre lista e mapa.

## Empresas, vagas e candidatos

| Endpoint | Acesso | Descrição |
|---|---|---|
| `GET` / `PUT /api/companies/me` | Empresa | Perfil da empresa. CNPJ opcional, validado pelos dígitos verificadores e único |
| `PUT` / `DELETE /api/companies/me/logo` | Empresa | Logotipo: PNG, JPG ou WebP, até 2 MB, validado pelo conteúdo do arquivo |
| `GET /api/companies/{id}/logo` | Público | Logotipo da empresa |
| `GET /api/companies/me/dashboard` | Empresa | Indicadores do painel |
| `GET /api/companies/me/jobs` | Empresa | Vagas da empresa em qualquer status, paginadas |
| `GET` / `POST /api/companies/establishments` | Empresa | Estabelecimentos. Sem coordenadas, a API geocodifica o endereço |
| `PUT` / `DELETE /api/companies/establishments/{id}` | Empresa | Não é possível excluir um estabelecimento com vagas |
| `GET /api/jobs/{id}` | Público | Vaga publicada e no prazo. A empresa dona vê a vaga em qualquer status |
| `POST /api/jobs` | Empresa | Cria a vaga como rascunho |
| `PUT /api/jobs/{id}` | Empresa | Edita a vaga. Vagas encerradas não podem ser editadas |
| `PATCH /api/jobs/{id}/status` | Empresa | Rascunho → Publicada; Publicada ⇄ Pausada; qualquer → Encerrada (definitivo) |
| `DELETE /api/jobs/{id}` | Empresa | Somente vagas sem candidaturas |
| `GET /api/categories` | Público | Categorias profissionais |
| `GET /api/geocoding/search?q=` | Público | Busca de endereços (Brasil), com cache e limite de 30 requisições/min por IP |
| `POST /api/geocoding/address` | Empresa | Localiza um endereço estruturado, com tentativas cada vez menos específicas |
| `GET` / `PUT /api/candidates/me` | Candidato | Perfil completo: experiências, formação e habilidades |
| `POST` / `GET` / `DELETE /api/candidates/me/resume` | Candidato | Currículo em PDF, até 5 MB, armazenado fora da área pública |

**Regras principais**
- Toda vaga é presencial: ela pertence a um estabelecimento com coordenadas válidas. Não existe campo de modalidade.
- Para publicar, o prazo de candidatura precisa estar vigente, a faixa salarial precisa ser coerente e o estabelecimento precisa ter localização. O último dia do prazo ainda é válido, no fuso de Brasília.
- Cada empresa só acessa e altera os próprios estabelecimentos e vagas. Recursos de outras empresas respondem 404.
- Arquivos enviados são validados pela assinatura binária, gravados com nome aleatório em `Storage:RootPath` (fora do `wwwroot`) e servidos com `X-Content-Type-Options: nosniff`.

## Candidaturas e favoritos

| Endpoint | Acesso | Descrição |
|---|---|---|
| `POST /api/jobs/{id}/applications` | Candidato | Candidatura com mensagem opcional. O currículo atual é vinculado à candidatura |
| `GET /api/candidates/me/applications` | Candidato | Candidaturas e andamento de cada processo |
| `DELETE /api/applications/{id}` | Candidato | Cancela a própria candidatura enquanto o processo está aberto. O registro é mantido como "Cancelada" |
| `GET /api/jobs/{id}/applications` | Empresa | Candidaturas recebidas por uma vaga da empresa (filtro opcional `status`) |
| `GET /api/applications/{id}` | Empresa | Detalhe com o perfil profissional completo do candidato e os próximos status possíveis |
| `PATCH /api/applications/{id}/status` | Empresa | Avança o processo: Enviada → Em análise → Em processo seletivo → Aprovada ou Não selecionada |
| `GET /api/applications/{id}/resume` | Empresa dona da vaga ou o candidato | Currículo enviado naquela candidatura |
| `POST` / `DELETE /api/jobs/{id}/favorite` | Candidato | Salva ou remove a vaga dos favoritos (idempotente) |
| `GET /api/candidates/me/favorites` | Candidato | Vagas salvas, indicando as que não aceitam mais candidaturas |

**Regras**
- Não há candidatura duplicada para a mesma vaga, nem após o cancelamento. Há índice único no banco, além da validação.
- Vagas encerradas ou com prazo vencido não recebem candidaturas. Rascunhos e vagas pausadas não existem para o candidato.
- O processo só avança. Aprovada, não selecionada e cancelada são estados finais. Só o candidato cancela; só a empresa muda o status.
- Os dados pessoais do candidato (e-mail, telefone, currículo) só ficam visíveis para a empresa dona da vaga em que ele se candidatou.
- Trocar o currículo do perfil não altera o currículo já enviado em candidaturas anteriores.

O teste `MvpAcceptanceScenarioTests` executa pela API os 14 passos do critério de conclusão do MVP, de ponta a ponta e com persistência real.

## Serviços externos

| Serviço | Uso | Observações |
|---|---|---|
| OpenStreetMap (tiles) | Mapa no frontend via Leaflet | Atribuição obrigatória; uso intenso exige provedor próprio de tiles |
| Nominatim | Geocodificação de endereços, sempre pelo backend | Política de uso: no máximo 1 req/s, cache obrigatório, sem autocomplete, User-Agent identificado |
| Google Fonts | Fontes Plus Jakarta Sans e Material Symbols | Carregadas no `index.html` |
