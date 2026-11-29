# VagaAqui

Plataforma web de vagas de emprego **presenciais** com **busca geográfica**: o candidato informa um endereço, usa a localização atual ou clica no mapa e vê as oportunidades dentro do raio escolhido.

> **Status:** em desenvolvimento. Etapas 2 (estrutura e banco de dados) e 3 (autenticação) concluídas.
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
| `RateLimiting:*` | Limite de tentativas por IP: login e cadastro (10/min) e recuperação de senha (5 a cada 15 min) |

## 3. Executar o backend

```powershell
cd backend
dotnet run --project src/VagaAqui.API -- --migrate      # cria o banco e aplica as migrations
dotnet run --project src/VagaAqui.API --launch-profile http
```

- API: <http://localhost:5080>
- Swagger: <http://localhost:5080/swagger>
- Health check: <http://localhost:5080/api/health>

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
| `GET /api/candidates/me` | Candidato | Perfil do candidato autenticado |
| `GET /api/companies/me` | Empresa | Perfil da empresa autenticada |

- Todo endpoint exige autenticação por padrão. Os públicos são marcados explicitamente.
- Senhas são guardadas com PBKDF2 (HMAC-SHA512, 100 mil iterações, salt aleatório). Os tokens de redefinição são guardados só como hash SHA-256.
- O frontend guarda a sessão no `localStorage`, envia o token apenas para a API do VagaAqui e encerra a sessão sozinho quando o token expira ou é recusado.

## Serviços externos

| Serviço | Uso | Observações |
|---|---|---|
| OpenStreetMap (tiles) | Mapa no frontend via Leaflet | Atribuição obrigatória; uso intenso exige provedor próprio de tiles |
| Nominatim | Geocodificação de endereços, sempre pelo backend | Política de uso: no máximo 1 req/s, cache obrigatório, sem autocomplete, User-Agent identificado |
| Google Fonts | Fontes Plus Jakarta Sans e Material Symbols | Carregadas no `index.html` |
