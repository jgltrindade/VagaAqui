# API

[← README](../README.md)

A documentação interativa completa fica no Swagger (`/swagger`). Visão geral:

## Autenticação

| Endpoint | Acesso | Descrição |
|---|---|---|
| `POST /api/auth/register` | Público | Cria conta de candidato (`fullName`) ou de empresa (`legalName`, `tradeName`) e já retorna o token |
| `POST /api/auth/login` | Público | Retorna o token JWT, válido por 60 min |
| `POST /api/auth/forgot-password` | Público | Envia o link de redefinição, válido por 30 min e de uso único. A resposta é a mesma, exista ou não a conta |
| `POST /api/auth/reset-password` | Público | Define a nova senha com o token do link |

## Busca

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

## Empresa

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

## Candidato

| Endpoint | Descrição |
|---|---|
| `GET` / `PUT /api/candidates/me` | Perfil completo: experiências, formação e habilidades |
| `POST` / `GET` / `DELETE /api/candidates/me/resume` | Currículo em PDF, até 5 MB, armazenado fora da área pública |
| `POST /api/jobs/{id}/applications` | Candidatura com mensagem opcional; o currículo atual é vinculado |
| `GET /api/candidates/me/applications` | Candidaturas e andamento de cada processo |
| `DELETE /api/applications/{id}` | Cancela a própria candidatura enquanto o processo está aberto (o registro é mantido) |
| `POST` / `DELETE /api/jobs/{id}/favorite`, `GET /api/candidates/me/favorites` | Vagas salvas (idempotente) |

## Regras de negócio principais
- Toda vaga é presencial: ela pertence a um estabelecimento com coordenadas válidas. Não existe campo de modalidade.
- Para publicar, o prazo precisa estar vigente, a faixa salarial precisa ser coerente e o estabelecimento precisa ter localização. O último dia do prazo ainda é válido, no fuso de Brasília.
- Somente vagas publicadas e no prazo aparecem nas buscas.
- Não há candidatura duplicada para a mesma vaga, nem após o cancelamento. Vagas encerradas ou expiradas não recebem candidaturas.
- O processo seletivo só avança. Aprovada, não selecionada e cancelada são estados finais.
- Cada empresa só acessa os próprios estabelecimentos, vagas e candidaturas. Recursos de terceiros respondem 404.
