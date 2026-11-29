# VagaAqui — Documentação do Projeto

**Versão:** 1.0  
**Tipo:** Aplicação Web  
**Categoria:** Plataforma de recrutamento e divulgação de empregos  
**Finalidade:** Projeto de aprendizado e portfólio profissional  
**Status:** MVP concluído (veja `README.md` e `docs/PLANEJAMENTO.md`)

---

# 1. Visão do produto

## 1.1. Descrição

O VagaAqui é uma plataforma web que conecta empresas que desejam divulgar oportunidades de emprego a candidatos que procuram uma colocação profissional.

Seu principal diferencial é a busca de oportunidades por localização geográfica. O candidato poderá informar um endereço, utilizar sua localização atual ou selecionar um ponto diretamente em um mapa interativo para encontrar oportunidades de trabalho nas proximidades.

A plataforma será exclusivamente voltada para oportunidades presenciais. Não serão permitidas vagas remotas ou híbridas.

## 1.2. Problema identificado

Os portais de emprego tradicionais geralmente oferecem filtros por cidade, estado ou região. Entretanto, esses filtros não necessariamente representam a distância real entre o candidato e o local de trabalho.

O VagaAqui pretende tornar a localização um dos principais critérios de pesquisa, permitindo que candidatos identifiquem oportunidades considerando a distância geográfica até o estabelecimento contratante.

## 1.3. Objetivos

- Facilitar a divulgação de oportunidades por empresas.
- Permitir que candidatos encontrem empregos próximos.
- Oferecer uma experiência de pesquisa baseada em mapas.
- Permitir o gerenciamento de vagas e candidaturas.
- Desenvolver uma aplicação web completa, escalável e responsiva.
- Demonstrar conhecimentos em desenvolvimento frontend, backend, banco de dados e integração com serviços externos.

## 1.4. Público-alvo

- **Candidatos:** pessoas procurando oportunidades de trabalho presencial e interessadas em encontrar empresas próximas de sua localização.
- **Empresas:** organizações que desejam divulgar vagas e encontrar profissionais para suas unidades físicas.

# 2. Stack tecnológica

## 2.1. Frontend

| Tecnologia | Finalidade |
|---|---|
| Angular | Framework frontend |
| TypeScript | Linguagem de programação |
| Angular Material | Componentes de interface |
| SCSS | Estilização |
| Angular Router | Navegação |
| Angular HttpClient | Comunicação com a API |
| Reactive Forms | Formulários e validações |
| Leaflet | Biblioteca de mapas |

A aplicação deverá utilizar a arquitetura moderna do Angular, priorizando standalone components, organização por funcionalidades e boas práticas de gerenciamento de estado.

## 2.2. Backend

| Tecnologia | Finalidade |
|---|---|
| C# | Linguagem de programação |
| ASP.NET Core Web API | Construção da API REST |
| Entity Framework Core | ORM |
| MySQL | Banco de dados |
| JWT | Autenticação |
| Swagger / OpenAPI | Documentação da API |

## 2.3. Serviços externos

| Serviço | Finalidade |
|---|---|
| OpenStreetMap | Dados cartográficos |
| Nominatim | Geocodificação de endereços |
| Leaflet | Exibição e interação com mapas |

## 2.4. Infraestrutura e ferramentas

- Git e GitHub para versionamento.
- Visual Studio / Visual Studio Code para desenvolvimento.
- Docker Compose para ambiente local, caso necessário.
- Vercel ou hospedagem equivalente para frontend.
- Hospedagem compatível com ASP.NET Core para backend.
- MySQL para persistência dos dados.

# 3. Arquitetura da aplicação

A aplicação será dividida em frontend, backend e banco de dados.

## 3.1. Frontend — Angular

Responsável pela interface dos candidatos e empresas, autenticação, formulários, pesquisa e filtros, exibição do mapa, apresentação dos resultados e gerenciamento das candidaturas.

Estrutura sugerida:

```text
frontend/
└── src/
    └── app/
        ├── core/
        │   ├── guards/
        │   ├── interceptors/
        │   ├── services/
        │   └── models/
        ├── shared/
        │   ├── components/
        │   ├── pipes/
        │   └── directives/
        ├── features/
        │   ├── auth/
        │   ├── home/
        │   ├── jobs/
        │   ├── map-search/
        │   ├── candidate/
        │   ├── company/
        │   └── applications/
        └── app.routes.ts
```

## 3.2. Backend — ASP.NET Core

Responsável pelas regras de negócio e processamento das requisições.

Estrutura sugerida:

```text
backend/
├── VagaAqui.API/
│   ├── Controllers/
│   ├── Middlewares/
│   ├── Extensions/
│   └── Program.cs
├── VagaAqui.Application/
│   ├── DTOs/
│   ├── Interfaces/
│   ├── Services/
│   └── Validators/
├── VagaAqui.Domain/
│   ├── Entities/
│   ├── Enums/
│   └── Exceptions/
└── VagaAqui.Infrastructure/
    ├── Data/
    ├── Repositories/
    ├── Configurations/
    └── Services/
```

A separação de responsabilidades deverá ser mantida sem introduzir complexidade desnecessária.

## 3.3. Comunicação

O Angular consumirá os endpoints REST disponibilizados pelo ASP.NET Core. As operações de persistência serão realizadas pelo Entity Framework Core utilizando MySQL. O frontend não deverá acessar diretamente o banco de dados.

# 4. Perfis de acesso

## 4.1. Visitante

Poderá acessar a página inicial, consultar vagas publicadas, pesquisar oportunidades, utilizar o mapa, visualizar detalhes das vagas e consultar informações públicas das empresas. Não poderá realizar candidaturas.

## 4.2. Candidato

Poderá criar uma conta, gerenciar seu perfil profissional, cadastrar experiências e formação, informar habilidades, cadastrar currículo em PDF, pesquisar oportunidades, salvar vagas favoritas, realizar candidaturas, consultar suas candidaturas e acompanhar o andamento dos processos seletivos.

## 4.3. Empresa

Poderá criar uma conta empresarial, gerenciar informações da empresa, cadastrar estabelecimentos, publicar oportunidades, editar e encerrar vagas, visualizar candidatos, consultar informações profissionais dos candidatos e atualizar o status das candidaturas.

# 5. Requisitos funcionais

## RF01 — Cadastro e autenticação

O sistema deverá permitir cadastro de candidatos e empresas e implementar login, logout, recuperação de senha, armazenamento seguro de senhas, autenticação JWT e controle de acesso por perfil.

## RF02 — Gerenciamento de candidatos

O candidato deverá poder manter um perfil contendo nome, e-mail, telefone, cidade, estado, resumo profissional, formação acadêmica, experiências profissionais, habilidades e currículo.

## RF03 — Gerenciamento de empresas

As empresas poderão cadastrar nome empresarial, nome fantasia, CNPJ (quando aplicável), descrição, logotipo, site, e-mail e telefone. Também poderão cadastrar diferentes estabelecimentos físicos.

## RF04 — Gerenciamento de estabelecimentos

Cada estabelecimento deverá possuir nome, CEP, logradouro, número, complemento, bairro, cidade, estado, latitude e longitude. As coordenadas serão necessárias para a pesquisa geográfica.

## RF05 — Gerenciamento de vagas

Cada vaga deverá conter título, descrição, responsabilidades, requisitos, requisitos desejáveis, salário mínimo e máximo (opcionais), tipo de contratação, jornada, benefícios, nível de experiência, categoria, estabelecimento, data de publicação, prazo para candidatura e status.

**Tipos de contratação:** CLT, PJ, estágio, aprendiz, temporário e autônomo.

**Níveis profissionais:** sem experiência, estágio, júnior, pleno, sênior e especialista.

**Regra obrigatória:** não deverão existir modalidades remotas ou híbridas.

## RF06 — Busca tradicional

O usuário poderá pesquisar oportunidades por palavra-chave, cargo, categoria, empresa, cidade, tipo de contratação, faixa salarial, experiência e data de publicação.

## RF07 — Busca geográfica

O sistema deverá permitir pesquisar um endereço, selecionar uma localização no mapa ou utilizar a localização atual do navegador. Após definir a localização, o candidato poderá escolher um raio de pesquisa.

Distâncias disponíveis: 1 km, 3 km, 5 km, 10 km, 15 km, 25 km e 50 km.

O backend deverá retornar apenas vagas publicadas, válidas e dentro do raio informado.

## RF08 — Visualização no mapa

A interface deverá apresentar mapa interativo, marcadores das vagas, listagem de oportunidades, distância aproximada, resumo da vaga ao selecionar um marcador e destaque do marcador ao selecionar uma vaga na listagem.

## RF09 — Candidaturas

Os candidatos poderão se candidatar às vagas disponíveis. Cada candidatura deverá armazenar candidato, vaga, data, currículo utilizado, mensagem opcional e status.

Status possíveis: enviada, em análise, em processo seletivo, aprovada, rejeitada e cancelada.

Não será permitido realizar mais de uma candidatura ativa para a mesma vaga pelo mesmo candidato.

## RF10 — Favoritos

O candidato poderá salvar vagas para consultar posteriormente.

## RF11 — Painel da empresa

Deverá apresentar total de vagas, vagas ativas, vagas encerradas, total de candidatos, candidaturas pendentes e gerenciamento das oportunidades.

## RF12 — Painel do candidato

Deverá apresentar informações do perfil, candidaturas realizadas, status das candidaturas e vagas favoritas.

# 6. Regras de negócio

| Código | Regra |
|---|---|
| RN01 | Todas as oportunidades deverão ser presenciais. |
| RN02 | Toda vaga publicada deverá estar vinculada a um estabelecimento. |
| RN03 | Estabelecimentos vinculados a vagas publicadas deverão possuir coordenadas válidas. |
| RN04 | Somente vagas publicadas poderão aparecer na pesquisa. |
| RN05 | Vagas encerradas ou expiradas não poderão receber novas candidaturas. |
| RN06 | Uma empresa só poderá gerenciar suas próprias vagas. |
| RN07 | Um candidato só poderá consultar e gerenciar suas próprias candidaturas. |
| RN08 | Um candidato não poderá se candidatar duas vezes à mesma vaga. |
| RN09 | A pesquisa geográfica deverá respeitar o raio selecionado. |
| RN10 | A distância deverá ser calculada a partir das coordenadas do candidato ou do ponto selecionado. |
| RN11 | Empresas poderão possuir vários estabelecimentos. |
| RN12 | Cada vaga deverá estar vinculada a um único estabelecimento. |

# 7. Busca geográfica — especificação técnica

## 7.1. Geocodificação

O Nominatim será utilizado para converter endereços em coordenadas.

Exemplo ilustrativo de entrada:

```text
Rua Felipe Schmidt, Centro, Florianópolis - SC
```

Formato esperado de resultado:

```json
{
  "latitude": -27.5949,
  "longitude": -48.5482
}
```

O exemplo representa apenas o formato esperado, não uma coordenada validada para esse endereço específico.

## 7.2. Cálculo de distância

O backend utilizará a fórmula de Haversine para calcular a distância entre dois pontos geográficos. A fórmula considera latitude e longitude dos dois pontos e o raio médio da Terra. O resultado será expresso em quilômetros.

O resultado representa distância geográfica em linha reta, não distância percorrida por ruas.

## 7.3. Exemplo de consulta

```http
GET /api/jobs/nearby?latitude=-27.595&longitude=-48.548&radiusKm=5
```

O backend deverá validar as coordenadas e o raio, buscar vagas publicadas e não expiradas, calcular a distância até cada estabelecimento, filtrar as vagas dentro do raio, ordenar pela menor distância e retornar os resultados paginados.

## 7.4. Estrutura de resposta

```json
{
  "items": [
    {
      "id": 1,
      "title": "Desenvolvedor Júnior",
      "companyName": "Empresa Exemplo",
      "latitude": -27.595,
      "longitude": -48.548,
      "distanceKm": 1.25,
      "salaryMin": 2500,
      "salaryMax": 3500
    }
  ],
  "totalCount": 1,
  "page": 1,
  "pageSize": 20
}
```

Os dados são ilustrativos.

## 7.5. Requisitos de desempenho

Para o MVP, poderá ser utilizado o cálculo de Haversine com uma pré-seleção geográfica baseada em limites de latitude e longitude, reduzindo a quantidade de registros que precisam ser calculados. O banco deverá possuir índices nos campos utilizados para filtragem.

# 8. Modelagem inicial do banco de dados

| Entidade | Descrição |
|---|---|
| User | Identidade e autenticação |
| Candidate | Perfil profissional |
| Company | Dados empresariais |
| Establishment | Endereços e coordenadas |
| Job | Oportunidades |
| Category | Categorias profissionais |
| Application | Candidaturas |
| Resume | Currículos |
| Experience | Experiências |
| Education | Formações |
| Skill | Habilidades |
| CandidateSkill | Relação entre candidatos e habilidades |
| Favorite | Vagas favoritas |

## Relacionamentos

- User 1:1 Candidate.
- User 1:1 Company.
- Company 1:N Establishment.
- Company 1:N Job.
- Establishment 1:N Job.
- Category 1:N Job.
- Candidate 1:N Application.
- Job 1:N Application.
- Candidate N:N Skill.
- Candidate N:N Job através de Favorite.

Os relacionamentos 1:1 entre User e Candidate/Company deverão respeitar o perfil de cada usuário. A modelagem deverá evitar duplicação de informações de autenticação e permitir evolução futura.

# 9. Endpoints da API

## Autenticação

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/forgot-password

## Candidatos

- GET /api/candidates/me
- PUT /api/candidates/me
- GET /api/candidates/me/applications
- GET /api/candidates/me/favorites

## Empresas

- GET /api/companies/me
- PUT /api/companies/me
- POST /api/companies/establishments
- GET /api/companies/establishments
- PUT /api/companies/establishments/{id}
- DELETE /api/companies/establishments/{id}

## Vagas

- GET /api/jobs
- GET /api/jobs/{id}
- POST /api/jobs
- PUT /api/jobs/{id}
- PATCH /api/jobs/{id}/status
- DELETE /api/jobs/{id}

## Pesquisa

- GET /api/jobs/nearby
- GET /api/jobs/map

## Candidaturas

- POST /api/jobs/{id}/applications
- GET /api/jobs/{id}/applications
- PATCH /api/applications/{id}/status
- DELETE /api/applications/{id}

## Favoritos

- POST /api/jobs/{id}/favorite
- DELETE /api/jobs/{id}/favorite

# 10. Requisitos não funcionais

### Segurança

- Senhas protegidas com hash apropriado.
- JWT com configuração segura.
- Autorização baseada em perfis.
- Validação de entrada.
- Proteção de dados pessoais.
- Proteção dos arquivos de currículo.
- Segredos armazenados em variáveis de ambiente.

### Desempenho

- Paginação.
- Consultas otimizadas.
- Índices no banco.
- Controle de chamadas externas.
- Evitar geocodificação repetitiva de endereços.

### Usabilidade

- Interface responsiva.
- Navegação intuitiva.
- Feedback visual.
- Formulários com validação.
- Mapa adaptado para dispositivos móveis.

### Manutenção

- Código organizado por responsabilidade.
- Componentização.
- DTOs para comunicação entre camadas.
- Documentação Swagger.
- Testes automatizados.
- Versionamento Git.

# 11. Escopo do MVP

O MVP deverá entregar uma plataforma funcional, sem implementar funcionalidades que não sejam essenciais à proposta principal.

## Funcionalidades obrigatórias

**Autenticação**
- Cadastro e login de candidatos.
- Cadastro e login de empresas.
- Controle de acesso.

**Empresas**
- Cadastro e edição do perfil.
- Cadastro de estabelecimentos.
- Geocodificação dos endereços.

**Vagas**
- Cadastro.
- Edição.
- Publicação.
- Encerramento.
- Listagem pública.
- Detalhes da oportunidade.

**Busca**
- Pesquisa textual.
- Pesquisa por endereço.
- Seleção de ponto no mapa.
- Localização atual.
- Filtro por raio.
- Marcadores no mapa.
- Listagem sincronizada com o mapa.

**Candidatos**
- Perfil básico.
- Currículo.
- Candidaturas.
- Histórico de candidaturas.

**Empresas**
- Painel básico.
- Visualização de candidaturas.
- Atualização dos status.

## Fora do MVP

- Chat.
- Inteligência artificial.
- Recomendações automáticas.
- Pagamentos.
- Assinaturas empresariais.
- Avaliação de empresas.
- Integração com transporte público.
- Estimativa de tempo de deslocamento.
- Notificações avançadas.

# 12. Roadmap

| Etapa | Entrega |
|---|---|
| 1 | Configuração e arquitetura |
| 2 | Banco de dados e autenticação |
| 3 | Cadastro de empresas e candidatos |
| 4 | Gerenciamento de estabelecimentos |
| 5 | Cadastro e publicação de vagas |
| 6 | Busca tradicional |
| 7 | Integração com mapas |
| 8 | Busca geográfica |
| 9 | Sistema de candidaturas |
| 10 | Painéis e finalização |
| 11 | Testes e publicação |

# 13. Critérios de aceite

O MVP será considerado concluído quando:

1. Um candidato conseguir criar uma conta e acessar a plataforma.
2. Uma empresa conseguir criar uma conta e cadastrar seu estabelecimento.
3. Uma empresa conseguir publicar uma vaga presencial.
4. A vaga possuir coordenadas geográficas válidas.
5. Um visitante conseguir visualizar vagas publicadas.
6. Um candidato conseguir pesquisar um endereço.
7. Um candidato conseguir selecionar um ponto diretamente no mapa.
8. O sistema conseguir retornar vagas dentro do raio escolhido.
9. Os marcadores corresponderem aos resultados apresentados na listagem.
10. O candidato conseguir realizar uma candidatura.
11. A empresa conseguir visualizar e atualizar as candidaturas.
12. Os controles de acesso impedirem operações não autorizadas.

# 14. Objetivo para o portfólio

O VagaAqui deverá demonstrar conhecimentos em Angular e TypeScript, ASP.NET Core, C#, Entity Framework Core, MySQL, APIs REST, autenticação e autorização, modelagem relacional, integração com serviços externos, geolocalização, algoritmos de cálculo de distância, desenvolvimento de interfaces interativas, testes e publicação de aplicações.

O principal destaque técnico deverá ser a implementação de uma busca geográfica real, integrada ao backend e ao banco de dados, e não apenas a exibição de um mapa estático.

**Resultado esperado:** uma plataforma de empregos presenciais funcional, na qual candidatos consigam descobrir oportunidades próximas de suas localizações e empresas consigam divulgar e administrar suas vagas.
