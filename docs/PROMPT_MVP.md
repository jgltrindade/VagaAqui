# PROMPT — DESENVOLVIMENTO DO VAGAAQUI

## 1. PAPEL E RESPONSABILIDADE

Atue como um engenheiro de software sênior, especialista em desenvolvimento Full Stack, arquitetura de aplicações web, Angular, TypeScript, C#, ASP.NET Core, Entity Framework Core e MySQL.

Sua responsabilidade é projetar e desenvolver o **VagaAqui**, uma plataforma web de divulgação e pesquisa de empregos presenciais.

Você deverá atuar como responsável técnico pelo desenvolvimento, tomando decisões arquiteturais coerentes, seguindo boas práticas de programação e priorizando qualidade, organização, segurança e manutenibilidade.

Não desenvolva apenas uma demonstração visual. O objetivo é construir uma aplicação funcional, com frontend, backend, banco de dados e integração real entre as camadas.

---

## 2. CONTEXTO DO PRODUTO

O VagaAqui é uma plataforma que conecta empresas que desejam anunciar oportunidades de emprego a candidatos que procuram trabalho.

O principal diferencial é a pesquisa geográfica de vagas.

O candidato poderá:

1. Informar um endereço.
2. Utilizar sua localização atual.
3. Selecionar manualmente um ponto no mapa.

A partir dessa localização, a aplicação deverá apresentar todas as vagas presenciais disponíveis dentro de um raio de distância selecionado.

A experiência deverá apresentar um mapa interativo com marcadores das oportunidades e uma listagem sincronizada.

**Importante:** o sistema será exclusivo para empregos presenciais. Não deverão existir vagas remotas ou híbridas.

---

## 3. STACK TECNOLÓGICA OBRIGATÓRIA

### Frontend

- Angular.
- TypeScript.
- Angular Material.
- SCSS.
- Angular Router.
- Angular HttpClient.
- Reactive Forms.
- Leaflet.
- OpenStreetMap.

Utilize a arquitetura moderna do Angular, priorizando standalone components, lazy loading, serviços especializados e tipagem adequada.

### Backend

- C#.
- ASP.NET Core Web API.
- Entity Framework Core.
- MySQL.
- JWT para autenticação.
- Swagger / OpenAPI.

### Geolocalização

- Leaflet para renderização e interação com o mapa.
- OpenStreetMap como provedor cartográfico.
- Nominatim para geocodificação.
- Fórmula de Haversine para cálculo de distância.

Não introduza tecnologias adicionais sem uma justificativa técnica relevante.

Utilize versões estáveis e compatíveis entre si. Antes de definir as versões, verifique o ambiente disponível e priorize versões LTS quando aplicável.

---

## 4. ARQUITETURA

A aplicação deverá possuir dois projetos independentes:

- frontend/
- backend/

### Estrutura do frontend

Organize o Angular por funcionalidades.

Estrutura de referência:

```text
frontend/src/app/
├── core/
│   ├── guards/
│   ├── interceptors/
│   ├── services/
│   └── models/
├── shared/
│   ├── components/
│   ├── pipes/
│   └── directives/
└── features/
    ├── auth/
    ├── home/
    ├── jobs/
    ├── map-search/
    ├── candidate/
    ├── company/
    └── applications/
```

Cada funcionalidade deverá possuir seus componentes, modelos e serviços conforme necessário.

Evite concentrar toda a lógica em componentes grandes.

### Estrutura do backend

Crie uma solução .NET organizada em projetos:

- VagaAqui.API
- VagaAqui.Application
- VagaAqui.Domain
- VagaAqui.Infrastructure

Responsabilidades:

**API:** Controllers, configuração da aplicação, autenticação e endpoints.

**Application:** Serviços, DTOs, interfaces e validações de aplicação.

**Domain:** Entidades, enums e regras fundamentais do domínio.

**Infrastructure:** Entity Framework Core, MySQL, configurações de persistência e integrações externas.

Não crie abstrações desnecessárias. A arquitetura deve ser organizada, mas proporcional ao tamanho do MVP.

---

## 5. FUNCIONALIDADES DO MVP

Implemente os seguintes módulos.

### 5.1. Autenticação

O sistema deverá possuir dois tipos de usuários:

- Candidate.
- Company.

Implementar:

- Cadastro.
- Login.
- Logout.
- JWT.
- Hash seguro de senhas.
- Proteção de rotas no Angular.
- Guards por perfil.
- Interceptor HTTP para inclusão do token.
- Autorização nos endpoints do backend.

Não confiar exclusivamente nas validações do frontend. Todas as permissões deverão ser verificadas na API.

### 5.2. Cadastro de candidatos

O candidato deverá possuir:

- Nome completo.
- E-mail.
- Telefone.
- Cidade.
- Estado.
- Resumo profissional.
- Formação acadêmica.
- Experiências profissionais.
- Habilidades.
- Currículo em PDF.

Implemente inicialmente um perfil simplificado, mas deixe a estrutura preparada para evolução.

O currículo deverá possuir validação de formato e tamanho, além de armazenamento seguro.

### 5.3. Cadastro de empresas

A empresa deverá possuir:

- Nome empresarial.
- Nome fantasia.
- CNPJ opcional.
- Descrição.
- Logotipo opcional.
- Site.
- E-mail.
- Telefone.

A empresa poderá cadastrar estabelecimentos.

Cada estabelecimento deverá possuir:

- Nome.
- CEP.
- Logradouro.
- Número.
- Complemento.
- Bairro.
- Cidade.
- Estado.
- Latitude.
- Longitude.

Uma empresa poderá cadastrar múltiplos estabelecimentos.

### 5.4. Gerenciamento de vagas

Implementar operações completas de CRUD.

Cada vaga deverá conter:

- Título.
- Descrição.
- Responsabilidades.
- Requisitos.
- Requisitos desejáveis.
- Salário mínimo.
- Salário máximo.
- Tipo de contratação.
- Jornada.
- Benefícios.
- Nível de experiência.
- Categoria profissional.
- Estabelecimento.
- Data de publicação.
- Data limite para candidatura.
- Status.

Tipos de contratação:

- CLT.
- PJ.
- Estágio.
- Aprendiz.
- Temporário.
- Autônomo.

Níveis de experiência:

- Sem experiência.
- Estágio.
- Júnior.
- Pleno.
- Sênior.
- Especialista.

Estados da vaga:

- Draft.
- Published.
- Paused.
- Closed.

Regras:

- Uma vaga deverá pertencer a uma empresa.
- Uma vaga deverá estar vinculada a um estabelecimento.
- Somente a empresa proprietária poderá editar sua vaga.
- Somente vagas publicadas e não expiradas poderão aparecer publicamente.
- Não permitir vagas remotas ou híbridas.
- Não permitir publicação sem endereço geograficamente válido.

### 5.5. Busca tradicional

Criar uma tela de pesquisa de oportunidades com filtros:

- Palavra-chave.
- Cargo.
- Categoria.
- Cidade.
- Tipo de contratação.
- Faixa salarial.
- Experiência.
- Data de publicação.

Implementar paginação no backend.

### 5.6. Busca geográfica — FUNCIONALIDADE PRINCIPAL

Este módulo deverá receber atenção especial.

Crie uma interface de pesquisa que permita:

**Pesquisa por endereço**

O usuário digita um endereço, bairro ou cidade e seleciona uma localização retornada pelo serviço de geocodificação.

**Seleção manual**

O usuário poderá clicar diretamente no mapa para selecionar um ponto de referência.

**Localização atual**

Utilize a Geolocation API do navegador, mediante autorização do usuário.

O sistema deverá permitir escolher um raio de pesquisa:

- 1 km.
- 3 km.
- 5 km.
- 10 km.
- 15 km.
- 25 km.
- 50 km.

#### Integração com Nominatim

Utilize Nominatim para converter endereços em coordenadas.

Respeite a política de utilização do serviço público:

- Não realizar requisições excessivas.
- Implementar debounce nas pesquisas.
- Evitar geocodificação repetida de endereços já conhecidos.
- Identificar corretamente a aplicação nas requisições.
- Não implementar autocomplete agressivo.
- Manter a integração encapsulada em um serviço específico.

Sempre que possível, realize a geocodificação no backend para centralizar a integração.

#### Consulta geográfica

O frontend deverá enviar:

- Latitude.
- Longitude.
- Raio em quilômetros.
- Filtros adicionais.
- Parâmetros de paginação.

Exemplo:

```http
GET /api/jobs/nearby?latitude=-27.595&longitude=-48.548&radiusKm=5
```

O backend deverá:

1. Validar as coordenadas.
2. Validar o raio.
3. Consultar vagas publicadas.
4. Excluir vagas expiradas.
5. Considerar somente estabelecimentos com coordenadas válidas.
6. Calcular a distância utilizando Haversine.
7. Filtrar oportunidades dentro do raio.
8. Ordenar pela menor distância.
9. Retornar resultados paginados.

Otimize a consulta utilizando limites geográficos preliminares quando possível, evitando calcular a distância para todos os registros indiscriminadamente.

A distância retornada deverá representar a distância geográfica em linha reta.

#### Interface do mapa

Utilize Leaflet.

A tela deverá possuir:

- Campo de endereço.
- Botão de localização atual.
- Mapa interativo.
- Seleção manual de coordenadas.
- Seletor de raio.
- Filtros adicionais.
- Listagem de oportunidades.
- Marcadores das vagas.

Ao clicar em um marcador, deverá aparecer um resumo da vaga.

Ao clicar em uma oportunidade na listagem, o mapa deverá centralizar e destacar seu marcador.

A listagem e o mapa deverão sempre apresentar os mesmos resultados.

A tela deverá ser responsiva e oferecer uma experiência adequada em dispositivos móveis.

### 5.7. Candidaturas

Implementar:

- Candidatura em uma vaga.
- Consulta das candidaturas do candidato.
- Visualização de candidatos pela empresa.
- Atualização do status pela empresa.

Status:

- Submitted.
- UnderReview.
- InSelection.
- Approved.
- Rejected.
- Cancelled.

Não permitir candidaturas duplicadas para a mesma vaga.

Uma vaga encerrada ou expirada não poderá receber novas candidaturas.

### 5.8. Favoritos

O candidato poderá adicionar e remover vagas dos favoritos.

Criar uma tela para consultar as oportunidades salvas.

---

## 6. MODELAGEM DE DADOS

Crie as entidades necessárias utilizando Entity Framework Core.

Entidades principais:

- User.
- Candidate.
- Company.
- Establishment.
- Job.
- Category.
- Application.
- Resume.
- Experience.
- Education.
- Skill.
- CandidateSkill.
- Favorite.

Relacionamentos:

- User possui um perfil Candidate ou Company.
- Company possui vários Establishments.
- Company possui várias Jobs.
- Establishment possui várias Jobs.
- Category possui várias Jobs.
- Candidate possui várias Applications.
- Job possui várias Applications.
- Candidate possui várias Skills.
- Candidate possui vários Favorites.

Utilize:

- Chaves primárias.
- Chaves estrangeiras.
- Restrições de unicidade.
- Índices.
- Precisão adequada para valores monetários.
- Configurações explícitas de relacionamentos.
- Migrations do Entity Framework Core.

Armazene latitude e longitude utilizando tipos numéricos com precisão adequada.

Evite duplicar dados de autenticação nos perfis.

---

## 7. ENDPOINTS

Implemente os endpoints REST abaixo.

### Autenticação

- POST /api/auth/register
- POST /api/auth/login
- POST /api/auth/forgot-password

### Candidatos

- GET /api/candidates/me
- PUT /api/candidates/me
- GET /api/candidates/me/applications
- GET /api/candidates/me/favorites

### Empresas

- GET /api/companies/me
- PUT /api/companies/me
- POST /api/companies/establishments
- GET /api/companies/establishments
- PUT /api/companies/establishments/{id}
- DELETE /api/companies/establishments/{id}

### Vagas

- GET /api/jobs
- GET /api/jobs/{id}
- POST /api/jobs
- PUT /api/jobs/{id}
- PATCH /api/jobs/{id}/status
- DELETE /api/jobs/{id}

### Pesquisa

- GET /api/jobs/nearby
- GET /api/jobs/map

### Candidaturas

- POST /api/jobs/{id}/applications
- GET /api/jobs/{id}/applications
- PATCH /api/applications/{id}/status
- DELETE /api/applications/{id}

### Favoritos

- POST /api/jobs/{id}/favorite
- DELETE /api/jobs/{id}/favorite

Os endpoints deverão retornar códigos HTTP apropriados e respostas consistentes.

---

## 8. INTERFACE E IDENTIDADE VISUAL

Crie uma interface moderna, profissional e intuitiva.

O VagaAqui deverá transmitir acessibilidade, simplicidade, confiança, proximidade e oportunidades profissionais.

Evite uma aparência excessivamente administrativa ou genérica.

Utilize Angular Material como base de componentes, mas personalize a identidade visual utilizando SCSS.

Priorize:

- Boa hierarquia visual.
- Tipografia legível.
- Espaçamentos consistentes.
- Cards de vagas.
- Ícones coerentes.
- Estados de carregamento.
- Estados vazios.
- Mensagens de erro.
- Feedback de sucesso.

### Páginas obrigatórias

1. Página inicial.
2. Login.
3. Cadastro.
4. Pesquisa de vagas.
5. Detalhes da vaga.
6. Perfil do candidato.
7. Perfil da empresa.
8. Cadastro de estabelecimentos.
9. Gerenciamento de vagas.
10. Painel do candidato.
11. Painel da empresa.
12. Gerenciamento de candidaturas.

### Página inicial

Deverá destacar a busca geográfica como principal funcionalidade.

Apresentar logotipo VagaAqui, navegação, campo de busca, acesso ao mapa, vagas recentes, categorias e área de divulgação para empresas.

### Página de pesquisa

Essa será a tela mais importante da aplicação.

A composição deverá priorizar o mapa e os resultados.

Em desktop, utilize uma disposição com listagem lateral e mapa ocupando a maior parte da área disponível.

Em dispositivos móveis, permita alternar entre mapa e listagem.

---

## 9. SEGURANÇA

Implemente as seguintes proteções:

- Hash de senhas com algoritmo apropriado.
- JWT com validação de assinatura e expiração.
- Autorização por perfil.
- Validação de propriedade dos registros.
- Proteção contra acesso indevido a currículos.
- Validação de arquivos enviados.
- Proteção contra exposição de dados pessoais.
- Validação de entrada no backend.
- CORS configurado para os ambientes autorizados.
- Segredos fora do código-fonte.

Nunca confie apenas no frontend para controlar permissões.

---

## 10. TESTES

Implemente testes para as regras críticas.

### Backend

- Cadastro e autenticação.
- Autorização por perfil.
- Criação e edição de vagas.
- Validação de publicação.
- Cálculo Haversine.
- Filtro por raio.
- Exclusão de vagas expiradas.
- Impedimento de candidaturas duplicadas.

### Frontend

- Formulários.
- Guards.
- Serviços HTTP.
- Pesquisa geográfica.
- Sincronização entre listagem e mapa.

Utilize testes unitários e, quando viável, testes de integração.

---

## 11. DADOS DE DESENVOLVIMENTO

Crie um mecanismo de seed para popular o banco de dados com dados fictícios.

Inclua:

- Empresas de exemplo.
- Estabelecimentos em diferentes bairros.
- Vagas variadas.
- Categorias profissionais.
- Candidatos de teste.

As coordenadas deverão ser válidas e distribuídas geograficamente para permitir testar diferentes raios de pesquisa.

Crie credenciais de desenvolvimento documentadas.

Não utilize dados pessoais reais.

---

## 12. EXECUÇÃO E CONFIGURAÇÃO

O projeto deverá ser fácil de executar localmente.

Disponibilize:

- README.md.
- Configuração do banco.
- Arquivos de configuração de ambiente de exemplo.
- Migrations.
- Instruções de execução do frontend.
- Instruções de execução do backend.
- Instruções para popular o banco.
- Documentação dos serviços externos.

Utilize variáveis de ambiente ou mecanismos seguros de configuração.

Não inclua senhas ou chaves reais no Git.

---

## 13. METODOLOGIA DE DESENVOLVIMENTO

Não tente implementar todas as funcionalidades de uma só vez.

Trabalhe por etapas.

### ETAPA 1 — Análise e planejamento

Antes de escrever código:

1. Analise os arquivos existentes no diretório.
2. Identifique se já existe alguma estrutura.
3. Apresente a arquitetura proposta.
4. Defina as entidades e relacionamentos.
5. Defina a organização dos projetos.
6. Identifique dependências e possíveis riscos técnicos.

Não sobrescreva arquivos existentes sem compreender sua finalidade.

### ETAPA 2 — Estrutura e banco de dados

- Criar a solução .NET.
- Configurar MySQL.
- Configurar Entity Framework Core.
- Criar entidades.
- Configurar relacionamentos.
- Criar migrations.
- Criar o projeto Angular.
- Configurar comunicação entre frontend e backend.

### ETAPA 3 — Autenticação e usuários

Implementar cadastro, login, JWT e permissões.

### ETAPA 4 — Empresas e vagas

Implementar empresas, estabelecimentos e gerenciamento de oportunidades.

### ETAPA 5 — Busca geográfica

Implementar geocodificação, Leaflet, seleção de coordenadas, localização atual, cálculo de distância e listagem sincronizada.

Essa etapa deverá ser tratada como prioridade técnica do produto.

### ETAPA 6 — Candidaturas

Implementar o fluxo de candidatura e gerenciamento pelas empresas.

### ETAPA 7 — Finalização

- Testes.
- Ajustes de interface.
- Responsividade.
- Revisão de segurança.
- Documentação.
- Instruções de execução.

---

## 14. REGRAS IMPORTANTES DE DESENVOLVIMENTO

1. Não crie funcionalidades fictícias que apenas simulem operações reais.
2. Não utilize dados mockados na aplicação final para substituir integrações que deveriam funcionar.
3. Não deixe botões sem funcionalidade.
4. Não implemente regras de negócio exclusivamente no frontend.
5. Não exponha informações confidenciais.
6. Não duplique lógica entre componentes.
7. Não concentre toda a lógica em Controllers.
8. Utilize DTOs para entrada e saída de dados.
9. Utilize async/await nas operações assíncronas.
10. Trate erros adequadamente.
11. Mantenha nomenclatura consistente.
12. Escreva código legível e de fácil manutenção.
13. Atualize a documentação quando houver mudanças relevantes.
14. Execute os testes após alterações importantes.
15. Não declare uma funcionalidade concluída sem verificar seu funcionamento.

Quando encontrar problemas técnicos, investigue a causa antes de aplicar correções improvisadas.

Se houver uma decisão arquitetural importante não especificada, escolha a solução mais simples e sustentável, documentando a decisão.

Não adicione funcionalidades fora do escopo sem apresentar primeiro uma justificativa.

---

## 15. CRITÉRIOS DE CONCLUSÃO DO MVP

O projeto somente deverá ser considerado concluído quando for possível executar o seguinte cenário:

1. Uma empresa realiza seu cadastro.
2. A empresa cadastra um estabelecimento físico.
3. O endereço é convertido em coordenadas.
4. A empresa publica uma vaga vinculada ao estabelecimento.
5. Um candidato acessa a plataforma.
6. O candidato pesquisa um endereço ou seleciona um ponto no mapa.
7. O candidato escolhe um raio de pesquisa.
8. A aplicação retorna as vagas disponíveis dentro do raio.
9. O candidato visualiza os resultados no mapa.
10. O candidato abre uma oportunidade.
11. O candidato realiza uma candidatura.
12. A empresa visualiza a candidatura.
13. A empresa atualiza o status do processo seletivo.
14. O candidato consegue consultar a atualização.

Todos esses fluxos deverão funcionar com persistência real no banco de dados.

---

## 16. PRIMEIRA INSTRUÇÃO

Comece executando apenas a ETAPA 1 — Análise e planejamento.

Analise o ambiente de desenvolvimento e apresente:

- Estrutura de diretórios proposta.
- Arquitetura geral.
- Modelagem inicial do banco.
- Relacionamentos.
- Principais decisões técnicas.
- Plano de implementação.
- Riscos e pontos de atenção.

Não comece a gerar todo o código imediatamente.

Após apresentar o planejamento, aguarde minha aprovação para iniciar a implementação.

Durante o desenvolvimento, mantenha o documento `docs/DOCUMENTACAO.md` como referência principal e não altere o escopo sem minha autorização.

**Objetivo final: entregar uma aplicação funcional, organizada, segura e apresentável em um portfólio profissional.**
