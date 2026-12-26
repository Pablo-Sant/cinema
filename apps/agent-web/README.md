# Frame24 Agent Web

Frontend separado do storefront para conversar com o agente Frame24.

## Desenvolvimento

```bash
pnpm --filter agent-web dev
```

A interface fica em `http://localhost:3005`. Ela chama a API do agente através de uma rota Next.js do próprio app. O endereço é configurado por `AGENT_API_URL`; o fallback do código é `http://localhost:8000`.

Neste ambiente, a porta `8000` já estava ocupada por outra API. Para iniciar o agente Frame24 na porta `8001`, rode na raiz do monorepo:

```powershell
.\agent\.venv\Scripts\python.exe -m uvicorn agent.main:app --host 127.0.0.1 --port 8001 --reload
```

E configure `AGENT_API_URL=http://localhost:8001` em `apps/agent-web/.env.local`. O frontend local usa essa configuração.

Para integrar o storefront, configure `NEXT_PUBLIC_AGENT_WEB_URL` em `apps/web/.env.local`. O padrão local é `http://localhost:3005`.

Hoje o agente está conectado às buscas de cinemas, filmes em cartaz e sessões. Outras capacidades podem ser ligadas ao adicionar novas tools no serviço Python.
