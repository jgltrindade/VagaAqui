# Publicação gratuita (demonstração para recrutadores)

Este guia publica o VagaAqui num único servidor gratuito do **Always Free da Oracle Cloud**, com
**Docker Compose**: MySQL, API e Caddy (que serve o site Angular, encaminha `/api` para a API e obtém o
certificado HTTPS do Let's Encrypt automaticamente).

No **modo demonstração** (`DEMO_ENABLED=true`, já definido no `.env.example`; sem a variável, ele fica desligado):

- a API cria os dados de exemplo ao iniciar (15 empresas, 51 vagas na Grande Florianópolis, 3 candidatos);
- a tela de login mostra **"Candidata de exemplo"** e **"Empresa de exemplo"** para entrar em um clique;
- todo dia, às 4h de Brasília (`DEMO_RESET_HOUR`), banco e arquivos enviados voltam ao estado inicial,
  desfazendo o que os visitantes criaram, alteraram ou apagaram;
- não é preciso SMTP: "Esqueci minha senha" some da tela e os e-mails vão só para o log do servidor.

```text
Internet ──443──▶ Caddy (site Angular + HTTPS) ──/api──▶ API .NET ──▶ MySQL
                                                           └──▶ volume de arquivos (currículos, logotipos)
```

> O mesmo `docker-compose.yml` serve para qualquer servidor Linux com Docker (x64 ou ARM). A CI sobe
> essa pilha a cada push e testa site, API, contas de exemplo e login pelo Caddy.

## 1. Criar a conta e a VM na Oracle Cloud

1. Crie a conta em <https://www.oracle.com/cloud/free/>. Pede cartão de crédito só para verificação; dentro
   dos recursos Always Free não há cobrança.
   - A **região inicial** (home region) não pode ser trocada depois. `Brazil East (São Paulo)` ou
     `Brazil Southeast (Vinhedo)` deixam o site mais rápido para quem está no Brasil.
2. Em **Compute → Instances → Create instance**:
   - **Image:** Canonical Ubuntu 24.04 (a variante `aarch64`, para ARM).
   - **Shape:** `VM.Standard.A1.Flex` (Ampere). 1 OCPU e 6 GB de RAM já bastam para a demonstração.
     Confira o limite gratuito vigente em [Always Free Resources](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)
     (em 2026 a Oracle reduziu o total gratuito de ARM para 2 OCPUs e 12 GB).
   - **Networking:** crie uma VCN nova com sub-rede pública e marque **Assign a public IPv4 address**.
   - **SSH keys:** envie a sua chave pública (ou baixe a par gerada pela Oracle).
   - Se aparecer "Out of capacity", tente outro *availability domain* ou mais tarde.
3. Anote o **IP público** da instância.

### Liberar as portas 80 e 443

São duas camadas de firewall:

1. **Na Oracle:** *Networking → Virtual Cloud Networks → (sua VCN) → Security Lists → Default Security List
   → Add Ingress Rules*: origem `0.0.0.0/0`, protocolo TCP, portas de destino `80` e `443`.
2. **Na própria VM:** as imagens Ubuntu da Oracle vêm com `iptables` bloqueando quase tudo. Conecte por SSH
   (`ssh ubuntu@IP_PUBLICO`) e execute:

   ```bash
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 80 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 443 -j ACCEPT
   sudo iptables -I INPUT 6 -m state --state NEW -p udp --dport 443 -j ACCEPT
   sudo netfilter-persistent save
   ```

> **Não abra a porta do MySQL.** No Compose ele só é acessível pela rede interna dos containers.

## 2. Apontar um domínio para a VM

O Let's Encrypt precisa de um nome de domínio (não emite certificado para IP).

- **Grátis:** crie um subdomínio em <https://www.duckdns.org> (ex.: `vagaaqui.duckdns.org`) apontando para o
  IP público da VM.
- **Próprio:** um `.com.br` custa cerca de R$ 40/ano no Registro.br; crie um registro `A` para o IP da VM.
  Para portfólio, um domínio próprio passa uma impressão melhor.

Confira com `nslookup seu-dominio` antes de seguir: o certificado só é emitido quando o nome já resolve
para o IP da VM.

## 3. Instalar o Docker

Na VM:

```bash
sudo apt-get update && sudo apt-get -y upgrade
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"   # depois saia e entre de novo no SSH
```

Atualizações de segurança automáticas (recomendado):

```bash
sudo apt-get install -y unattended-upgrades && sudo dpkg-reconfigure -plow unattended-upgrades
```

## 4. Configurar e subir

```bash
git clone https://github.com/jgltrindade/VagaAqui.git
cd VagaAqui/deploy
cp .env.example .env
nano .env
```

No `.env`:

| Variável | O que colocar |
|---|---|
| `DOMAIN` | O domínio do passo 2, sem `https://` |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `JWT_SIGNING_KEY` | Valores diferentes gerados com `openssl rand -hex 32` |
| `NOMINATIM_CONTACT` | Um contato para a [política de uso do Nominatim](https://operations.osmfoundation.org/policies/nominatim/): e-mail ou a URL do repositório |
| `DEMO_ENABLED` / `DEMO_RESET_HOUR` | `true` e a hora de Brasília da restauração diária. **Com dados reais, use `false`:** no modo demonstração o banco é apagado todo dia |

Suba tudo (o primeiro build leva alguns minutos em ARM):

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f api web    # Ctrl+C para sair
```

Acesse `https://SEU_DOMINIO`. Na tela **Entrar** aparecem as contas de exemplo.

## 5. Operação

| Tarefa | Comando (em `VagaAqui/deploy`) |
|---|---|
| Publicar uma versão nova | `git pull && docker compose up -d --build` |
| Restaurar os dados de exemplo agora | `docker compose exec api dotnet VagaAqui.API.dll --reset-demo` |
| Ver logs | `docker compose logs -f --tail 200 api` |
| Parar / iniciar | `docker compose stop` / `docker compose start` |
| Liberar espaço de imagens antigas | `docker image prune -f` |

Backup não é necessário na demonstração: os dados são fictícios e recriados todo dia. Se um dia usar com
`DEMO_ENABLED=false` (dados reais), configure o SMTP no `.env` e faça backup do banco, por exemplo com
`docker compose exec mysql sh -c 'mysqldump -u root -p"$MYSQL_ROOT_PASSWORD" vagaaqui' > backup.sql`.

## 6. Cuidados com o Always Free

- **Instâncias ociosas podem ser recuperadas.** Pela política da Oracle, uma VM gratuita pode ser considerada
  ociosa quando, por 7 dias, o uso de CPU fica baixo (percentil 95 abaixo de 20%), entre outros critérios.
  Uma demonstração com pouco acesso pode entrar nessa regra. Converter a conta para
  *Pay As You Go* (continuando só com recursos gratuitos) evita a recuperação; confira a regra atual em
  [Always Free Resources](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm) antes de decidir.
- **Evite surpresas na fatura:** em *Billing & Cost Management → Budgets*, crie um orçamento de US$ 1 com
  alerta por e-mail.
- **Mapas e geocodificação:** os tiles do OpenStreetMap e o Nominatim públicos aguentam bem o tráfego de
  uma demonstração (a API faz cache e respeita 1 requisição por segundo). Com tráfego real, use provedores
  próprios (veja o README principal).

## Testar a pilha localmente

Com Docker instalado, dá para subir a mesma pilha no seu computador:

```bash
cd deploy
cp .env.example .env    # DOMAIN=localhost e senhas quaisquer
docker compose up -d --build
```

Abra <https://localhost>. O navegador vai alertar sobre o certificado: com `DOMAIN=localhost` o Caddy usa
um certificado próprio, não confiável. Para encerrar e apagar os dados: `docker compose down -v`.
