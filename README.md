# Frame-24

Plataforma de operação para cinemas, organizada como um monorepo. O projeto reúne a API principal, aplicações web, banco de dados compartilhado e um serviço independente de atendimento com IA.

Desenvolvido em equipe como projeto acadêmico de Banco de Dados na UNEB Campus 2. Os módulos estão em diferentes estágios de implementação. Consulte a documentação de cada parte antes de considerar um fluxo pronto para produção.

## Visão geral

```mermaid
flowchart LR
    Browser[Pessoa usuária] --> Web[Storefront Next.js\nporta 3000]
    Browser --> Admin[Admin Next.js\nporta 3004]
    Browser --> Chat[Chat Next.js\nporta 3005]
    Web --> API[API NestJS\nporta 4000]
    Admin --> API
    Chat --> Agent[Agente FastAPI\nporta 8001]
    Agent --> LLM[Anthropic API]
    Agent --> API
    API --> Pool[PgBouncer]
    Pool --> DB[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> MQ[RabbitMQ]
    API --> Storage[MinIO]
```

O agente e o frontend do chat são processos separados da API principal. O agente consulta os dados do cinema por HTTP e não acessa o PostgreSQL diretamente. Essa divisão permite executar e implantar os serviços separadamente.

## Aplicações e pacotes

| Caminho | Responsabilidade | Porta local |
| --- | --- | ---: |
| `apps/api` | API REST NestJS, documentação OpenAPI e regras de negócio | `4000` |
| `apps/web` | Aplicação web principal para clientes e operações | `3000` |
| `apps/admin` | Interface administrativa | `3004` |
| `apps/landing-page` | Site institucional | `3003` |
| `apps/agent-web` | Interface web do chat com o agente | `3005` |
| `agent` | API Python/FastAPI que orquestra o modelo e as ferramentas | `8001` |
| `packages/db` | Schema Prisma, migrations e cliente compartilhado | — |
| `packages/ui` | Componentes de interface reutilizáveis | — |

O workspace TypeScript usa pnpm e Turborepo. O serviço Python do agente fica no mesmo repositório, mas é executado separadamente.

## Principais tecnologias

- API em NestJS, TypeScript e Prisma.
- Frontends em Next.js, React e Tailwind CSS.
- Banco PostgreSQL, com Redis, RabbitMQ e MinIO usados pela infraestrutura da API.
- Agente em Python, FastAPI e LlamaIndex, integrado ao modelo Anthropic.
- pnpm workspaces e Turborepo para organizar e executar os projetos TypeScript.

## Pré-requisitos

- Git.
- Node.js `>= 18` e pnpm `10.33.0`.
- Python 3.11 ou compatível com as dependências em `agent/requirements.txt`.
- Docker Desktop com Docker Compose para a infraestrutura local.
- Chave da API Anthropic para usar o agente.

Instale pnpm se ainda não estiver disponível:

```powershell
npm install --global pnpm@10.33.0
```

## Preparar o ambiente

Clone o repositório e entre na pasta:

```powershell
git clone https://github.com/Lawtrel/frame-24.git
Set-Location frame-24
```

Crie os arquivos locais de configuração a partir dos exemplos:

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
Copy-Item apps/admin/.env.example apps/admin/.env
Copy-Item apps/landing-page/.env.example apps/landing-page/.env
Copy-Item apps/agent-web/.env.example apps/agent-web/.env.local
Copy-Item agent/.env.example agent/.env
```

Edite `agent/.env` e informe `ANTHROPIC_API_KEY`. Confira `FRAME24_API_URL` para garantir que o agente aponta para a API principal. Os arquivos `.env` locais não devem ser enviados ao Git.

Instale as dependências JavaScript e Python:

```powershell
pnpm install
py -3.11 -m venv agent/.venv
.\agent\.venv\Scripts\Activate.ps1
python -m pip install -r agent/requirements.txt
```

## Iniciar o sistema localmente

Na raiz do monorepo, inicie os serviços de infraestrutura definidos no Compose:

```powershell
docker compose up -d --build
docker compose ps
```

Gere o cliente Prisma e aplique as migrations disponíveis:

```powershell
pnpm --filter @repo/db db:generate
pnpm --filter @repo/db db:migrate:deploy
```

Inicie as aplicações TypeScript:

```powershell
pnpm dev
```

Inicie o agente em outro terminal, também na raiz do repositório:

```powershell
.\agent\.venv\Scripts\Activate.ps1
$env:PYTHONPATH = (Get-Location).Path
python -m uvicorn agent.main:app --host 0.0.0.0 --port 8001 --reload
```

O comando `pnpm dev` executa os projetos gerenciados pelo Turborepo. O agente Python é iniciado separadamente. Para rodar apenas um app TypeScript, use por exemplo `pnpm --filter api dev` ou `pnpm --filter agent-web dev`.

## Endereços locais

| Serviço | Endereço |
| --- | --- |
| API principal | `http://localhost:4000` |
| Documentação da API principal | `http://localhost:4000/api/docs` |
| Swagger do agente | `http://localhost:8001/docs` |
| Verificação de saúde do agente | `http://localhost:8001/health` |
| Aplicação web principal | `http://localhost:3000` |
| Landing page | `http://localhost:3003` |
| Admin | `http://localhost:3004` |
| Chat com o agente | `http://localhost:3005` |

O endpoint de conversa do agente é `POST /api/v1/chat`. O frontend do chat encaminha as mensagens para a API FastAPI através de `AGENT_API_URL`, configurada em `apps/agent-web/.env.local`.

## Agente de atendimento

O agente entende perguntas sobre cinemas, filmes, sessões e assentos. As ferramentas de reserva podem preparar, confirmar ou cancelar uma reserva temporária após confirmação explícita da pessoa. O prazo inicial da reserva é de 15 minutos. O fluxo atual não processa pagamento nem compra ingresso.

O contexto da conversa pode manter cidade, cinema, filme, opções de sessão e estado de uma reserva. O agente usa a API principal como fonte de dados para as ferramentas.

Consulte o [guia do agente](agent/README.md) para detalhes de configuração, ferramentas, logs e execução individual.

## Banco de dados

O schema Prisma e as migrations ficam em `packages/db`. Para abrir o Prisma Studio:

```powershell
pnpm --filter @repo/db db:studio
```

O Compose local fornece PostgreSQL e outros serviços de apoio. Para usar outro PostgreSQL, configure `DATABASE_URL` e `DIRECT_URL` conforme os exemplos de ambiente da API e do pacote de banco.

## Comandos úteis

| Comando | Ação |
| --- | --- |
| `pnpm dev` | Inicia os apps TypeScript em modo de desenvolvimento |
| `pnpm --filter api dev` | Inicia apenas a API principal |
| `pnpm --filter agent-web dev` | Inicia apenas o frontend do chat |
| `pnpm build` | Compila os projetos configurados no Turborepo |
| `pnpm lint` | Executa lint nos projetos configurados |
| `pnpm check-types` | Verifica tipos nos projetos configurados |
| `docker compose logs -f api` | Acompanha os logs do container da API |
| `docker compose down` | Para os serviços locais do Compose |

## Dados de demonstração

Há dados de demonstração relacionados à Imperial Cinemas. Parte da programação, dos preços e da disponibilidade pode ser simulada, portanto não representa necessariamente a programação oficial ou dados atualizados em tempo real. Para uso real, o cinema precisa fornecer uma integração autorizada e manter os dados operacionais atualizados.

## Documentação relacionada

- [Agente de atendimento](agent/README.md)
- [Frontend do agente](apps/agent-web/README.md)
- [Endpoints da API](API_ENDPOINTS.md)
- [Quick start existente](QUICK_START.md)
- [Modelagem e migrations](packages/db)

## Estado e contribuição

O repositório reúne módulos em estágios diferentes. A presença de uma tela, rota ou módulo não garante que todos os fluxos estejam prontos para produção. Integrações externas, pagamentos e operação comercial devem ser validados separadamente.

Para contribuir, crie uma branch, faça alterações pequenas e rode as verificações apropriadas ao projeto alterado antes de abrir um pull request.

```bash
git checkout -b feature/minha-alteracao
git commit -m "feat: descreve a alteração"
git push origin feature/minha-alteracao
```

Este repositório é privado e está marcado como `UNLICENSED`.
