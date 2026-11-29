-- =====================================================================
-- VagaAqui — preparação do MySQL local (desenvolvimento e testes)
--
-- Este arquivo é um MODELO versionado. Não coloque senhas aqui.
-- 1. Copie para setup-local-database.sql (ignorado pelo Git):
--      Copy-Item backend/scripts/setup-local-database.example.sql backend/scripts/setup-local-database.sql
-- 2. Na cópia, troque TROQUE_ESTA_SENHA por uma senha de sua escolha (nas 2 linhas).
-- 3. Execute com um usuário administrador:
--      Get-Content backend/scripts/setup-local-database.sql | mysql -u root -p
-- 4. Registre a mesma senha nos user-secrets (veja o README).
--
-- Os bancos são criados pela própria aplicação ao aplicar as migrations.
-- =====================================================================

CREATE USER IF NOT EXISTS 'vagaaqui'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA';
ALTER USER 'vagaaqui'@'localhost' IDENTIFIED BY 'TROQUE_ESTA_SENHA';

-- Banco da aplicação
GRANT ALL PRIVILEGES ON `vagaaqui`.* TO 'vagaaqui'@'localhost';
-- Banco exclusivo dos testes de integração (recriado a cada execução)
GRANT ALL PRIVILEGES ON `vagaaqui\_test`.* TO 'vagaaqui'@'localhost';

FLUSH PRIVILEGES;
