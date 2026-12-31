# VagaAqui

**Português** · [English](README.en.md)

![VagaAqui: vagas de emprego presenciais com busca por mapa](docs/images/capa.png)

[![CI](https://github.com/jgltrindade/VagaAqui/actions/workflows/ci.yml/badge.svg)](https://github.com/jgltrindade/VagaAqui/actions/workflows/ci.yml)
[![Demonstração](https://github.com/jgltrindade/VagaAqui/actions/workflows/pages.yml/badge.svg)](https://jgltrindade.github.io/VagaAqui/)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-0f766e.svg)](LICENSE)
![.NET 10](https://img.shields.io/badge/.NET-10-512BD4?logo=dotnet&logoColor=white)
![Angular 22](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![MySQL 8.4](https://img.shields.io/badge/MySQL-8.4-4479A1?logo=mysql&logoColor=white)

Plataforma web de vagas de emprego **presenciais** com **busca geográfica**: o candidato informa um endereço, usa a localização atual ou clica no mapa e vê as oportunidades dentro do raio escolhido (1 a 50 km), da mais próxima para a mais distante.

### ▶ [Abrir a demonstração](https://jgltrindade.github.io/VagaAqui/)

Entre com um clique como candidata ou como empresa. Na demonstração, a API é simulada no navegador, com dados fictícios. O sistema completo, com .NET e MySQL, roda localmente ou com Docker.

## Em resumo

**Problema.** Em trabalho presencial, a distância até o emprego pesa tanto quanto o salário, mas as buscas costumam filtrar só por cidade. Aqui a distância é o critério principal.

**Desafios técnicos**

- **Busca por raio:** o banco filtra por um retângulo usando o índice de latitude/longitude, e a distância exata (Haversine) é calculada só para as vagas que sobram. [Detalhes](docs/API.md#busca)
- **Geocodificação dentro das regras do Nominatim:** fila de 1 requisição por segundo e cache em memória e no banco, sempre pelo backend.
- **Permissões:** cada empresa só acessa os próprios dados, e um teste falha se um endpoint novo ficar sem autorização. [Segurança](docs/SEGURANCA.md)
- **Recuperação de senha:** o pedido vai para uma fila, para que nem o tempo de resposta revele se um e-mail tem conta.
- **Demonstração sem servidor:** as mesmas telas rodam no GitHub Pages com a API simulada, e um teste garante que os dados são os mesmos do backend. [Como funciona](docs/DESENVOLVIMENTO.md#demonstração-no-github-pages)

**Qualidade.** Testes unitários, de integração em MySQL real e no navegador (Playwright), executados na CI com ESLint, cobertura e auditoria de dependências.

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
| Testes | xUnit v3 e testes de integração em MySQL real (backend), Vitest (frontend), Playwright (navegador) |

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
├── frontend/src/app/            # core/ (serviços, guards, interceptor), shared/, features/, demo/ (API simulada)
├── frontend/e2e/                # Testes no navegador (Playwright)
├── docs/                        # Documentação do projeto e capturas de tela (docs/images)
├── deploy/                      # Publicação com Docker Compose e Caddy
├── .github/workflows/           # ci.yml (integração contínua) e pages.yml (demonstração)
└── docker-compose.yml           # MySQL opcional em container
```

## Início rápido

Pré-requisitos: [.NET SDK 10](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org/) 22.22+, 24.15+ ou 26+, e MySQL 8.4 (local ou via Docker).

```powershell
# 1. Banco: crie o usuário e configure os segredos (veja docs/DESENVOLVIMENTO.md)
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

## Documentação

| Documento | Conteúdo |
|---|---|
| [Desenvolvimento](docs/DESENVOLVIMENTO.md) | Banco de dados, configuração, testes, demonstração e publicação |
| [API](docs/API.md) | Endpoints, busca por raio e regras de negócio |
| [Segurança](docs/SEGURANCA.md) | Como cada risco é tratado |
| [Deploy](deploy/README.md) | Publicação com Docker Compose e HTTPS |
| [Requisitos](docs/DOCUMENTACAO.md) e [planejamento](docs/PLANEJAMENTO.md) | Escopo do MVP e registro de decisões técnicas |

## Uso de IA

Este projeto foi desenvolvido com o apoio do Claude Code, e os commits feitos em conjunto trazem a coautoria registrada. O pedido que deu origem ao MVP está em [`docs/PROMPT_MVP.md`](docs/PROMPT_MVP.md), e as decisões técnicas, em [`docs/PLANEJAMENTO.md`](docs/PLANEJAMENTO.md).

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
