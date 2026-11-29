-- Executado automaticamente na primeira inicialização do container MySQL (docker-compose.yml).
-- O usuário "vagaaqui" é criado pela imagem oficial; aqui ele recebe acesso ao banco de testes.
GRANT ALL PRIVILEGES ON `vagaaqui\_test`.* TO 'vagaaqui'@'%';
FLUSH PRIVILEGES;
