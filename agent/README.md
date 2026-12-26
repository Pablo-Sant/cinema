# Agente de atendimento para cinema

Serviço de atendimento conversacional construído com Python, FastAPI e LlamaIndex. O agente entende perguntas em linguagem natural, consulta a API do sistema de cinema e mantém contexto durante a conversa. Ele roda como um serviço separado do sistema principal, então pode ser iniciado, atualizado ou ficar indisponível sem derrubar a API de cinema.

## O que o agente faz

- Encontra cinemas por cidade e, quando informado, pelo nome.
- Consulta filmes em cartaz e informações de filmes, como sinopse, elenco, avaliação e mídia disponível.
- Busca sessões, horários, formatos, preços e disponibilidade retornada pela API do cinema.
- Consulta assentos e conduz uma reserva temporária após confirmação explícita da pessoa.
- Reaproveita cidade, cinema e filme no contexto da conversa para evitar perguntas repetidas.
- Registra chamadas ao modelo e às ferramentas, duração, tokens e estimativa de custo nos logs.

A reserva temporária tem prazo inicial de 15 minutos. O fluxo atual não realiza pagamento nem compra de ingresso.

## Arquitetura

```mermaid
flowchart LR
    U[Pessoa usuária] --> W[Frontend do chat\nNext.js]
    W --> A[API do agente\nFastAPI]
    A --> L[Modelo Anthropic]
    A --> C[API do cinema\nNestJS]
    C --> D[(PostgreSQL)]
    C --> R[(Redis)]
```

O frontend e o agente são serviços separados. O frontend encaminha as mensagens para a API FastAPI; o agente usa o modelo para decidir quando chamar uma ferramenta; as ferramentas acessam os dados por meio da API do cinema. O agente não consulta o banco diretamente.

## Ferramentas disponíveis

| Ferramenta | Uso |
| --- | --- |
| `buscar_cinemas_cidade` | Localizar cinemas ativos em uma cidade. |
| `buscar_filmes_cartaz` | Listar filmes em cartaz e filtrar por cidade ou cinema. |
| `buscar_informacoes_filmes` | Consultar detalhes de um filme sem exigir uma cidade. |
| `buscar_sessoes_filmes` | Consultar sessões, horários e dados oferecidos pela API para a busca. |
| `buscar_assentos_disponiveis` | Consultar os assentos disponíveis para uma sessão. |
| `preparar_reserva_assentos` | Preparar uma reserva temporária dos assentos escolhidos. |
| `confirmar_reserva_assentos` | Confirmar a reserva depois da confirmação explícita da pessoa. |
| `cancelar_reserva_assentos` | Cancelar uma reserva ativa. |

O contexto mantém cidade, estado, cinema e filme, além das opções de sessão e do estado de uma reserva em andamento. A pessoa pode trocar esses valores ao informar uma nova escolha.

## Estrutura principal

```text
agent/
├── api/routes/       # Endpoints HTTP do agente
├── core/             # Configuração do modelo e instruções do agente
├── logs/             # Configuração e arquivos locais de log
├── schemas/          # Modelos de entrada, saída e contexto
├── service/          # Orquestração das conversas e ferramentas
├── tools/            # Integrações com a API pública do cinema
├── .env.example      # Exemplo de configuração local
└── main.py           # Aplicação FastAPI
```

## Requisitos

- Python 3.11 ou compatível com as dependências em `requirements.txt`.
- Node.js e pnpm para executar o frontend opcional.
- API do cinema acessível. No desenvolvimento local, o padrão é `http://localhost:4000`.
- Chave da API Anthropic.
- Para o fluxo de reservas, a API do cinema e os serviços que ela exige, incluindo Redis, precisam estar disponíveis.

## Executar a API do agente no Windows

Execute os comandos a partir da raiz do monorepo.

```powershell
py -3.11 -m venv agent/.venv
.\agent\.venv\Scripts\Activate.ps1
python -m pip install -r agent/requirements.txt
Copy-Item agent/.env.example agent/.env
```

Edite `agent/.env` e informe sua chave Anthropic. Confira também `FRAME24_API_URL` para apontar à API do cinema que está rodando na sua máquina.

```dotenv
ANTHROPIC_API_KEY=sua-chave-anthropic
FRAME24_API_URL=http://localhost:4000
```

Inicie o agente na porta 8001:

```powershell
$env:PYTHONPATH = (Get-Location).Path
python -m uvicorn agent.main:app --host 0.0.0.0 --port 8001 --reload
```

O arquivo `agent/.env` contém segredos e não deve ser enviado ao Git.

## Executar o frontend do chat

O frontend independente está em [`apps/agent-web`](../apps/agent-web). Com a API do agente rodando, configure `apps/agent-web/.env.local`:

```powershell
Copy-Item apps/agent-web/.env.example apps/agent-web/.env.local
```

Confirme que `AGENT_API_URL` aponta para `http://localhost:8001` e execute na raiz do monorepo:

```powershell
pnpm --filter agent-web dev
```

Abra `http://localhost:3005`. O frontend encaminha as mensagens ao agente por uma rota interna do Next.js.

## Endpoints

| Método | Caminho | Descrição |
| --- | --- | --- |
| `GET` | `/health` | Verifica se o processo do agente está respondendo. |
| `POST` | `/api/v1/chat` | Envia uma mensagem e recebe a resposta do agente. |
| `GET` | `/docs` | Abre a documentação Swagger da API FastAPI. |

Exemplo de corpo para conversar:

```json
{
  "message": "Quais filmes estão em cartaz no Cine Laguna?",
  "conversation_id": "c58af48a-4aee-4fc5-919e-768322f11a22",
  "context": {}
}
```

`conversation_id` e `context` permitem continuar uma conversa. A resposta inclui o texto do agente, o identificador da conversa e o contexto atualizado, conforme os schemas da API.

## Logs

Os logs aparecem no terminal e são gravados em `agent/logs/agent.log`. Eles incluem o início e o fim das requisições, pergunta e resposta, ferramentas chamadas, argumentos, latências, tokens e custo estimado. Os arquivos de log são locais e ficam fora do controle de versão.

## Dados de demonstração

Os dados usados na demonstração incluem informações levantadas sobre a Imperial Cinemas, mas sessões futuras, valores e disponibilidade de assentos podem ser dados simulados. Eles não devem ser apresentados como programação oficial ou disponibilidade em tempo real da rede. Em produção, as informações precisam vir de uma integração autorizada e atualizada pelo cinema.

## Próximos passos

- Integrar dados operacionais oficiais de cada cinema.
- Adicionar autenticação e associar reservas à conta da pessoa.
- Integrar pagamento e emissão de ingresso antes de oferecer compra pelo chat.
- Expandir a cobertura de testes para ferramentas, contexto e fluxo de reserva.

