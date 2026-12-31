# Segurança

[← README](../README.md)

| Item | Como é tratado |
|---|---|
| Senhas | PBKDF2 (HMAC-SHA512, 100 mil iterações, salt aleatório), política mínima de 8 caracteres com letra e número |
| Tokens | JWT HS256 com validação de assinatura, algoritmo, emissor, público e expiração (60 min); chave fora do código |
| Autorização | Política padrão exige autenticação; políticas por perfil (empresa/candidato); propriedade verificada nos serviços; teste que mantém a lista de endpoints públicos |
| Dados pessoais | Contato e currículo do candidato só para a empresa dona da vaga em que ele se candidatou; nenhuma rota pública expõe dados de candidatos |
| Arquivos | Validação pela assinatura binária (PDF, PNG, JPEG, WebP), limites de tamanho, nome aleatório, pasta fora da área pública, `nosniff` e CSP restritiva |
| Abuso | Limite de requisições por IP em login, cadastro, recuperação de senha, geocodificação e buscas; corpo das requisições limitado a 10 MB |
| Enumeração de contas | Login e recuperação de senha respondem igual para e-mails existentes ou não, inclusive no tempo de resposta: o login confere uma senha mesmo sem conta, e o pedido de redefinição vai para uma fila, processada depois da resposta |
| Cabeçalhos | `X-Content-Type-Options`, `X-Frame-Options`, `Content-Security-Policy`, `Referrer-Policy`; HSTS e redirecionamento HTTPS fora de desenvolvimento |
| Frontend | Token enviado apenas para a API do VagaAqui; `returnUrl` limitado a caminhos internos; HTML dos popups do mapa escapado |
| Segredos | `user-secrets` em desenvolvimento e variáveis de ambiente em produção; nenhum segredo no Git |
| Dependências | Sem vulnerabilidades conhecidas (`dotnet list package --vulnerable` e `npm audit`, em 31/12/2026) |
