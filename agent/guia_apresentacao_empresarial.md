# Guia de apresentação do agente Frame24

Material de apoio para apresentar o protótipo a um cinema e entender se vale construir um piloto.

## O que o agente faz hoje

O chat recebe perguntas em linguagem natural e usa ferramentas para consultar dados do sistema. As ferramentas atuais permitem:

- Buscar cinemas por cidade.
- Listar filmes em cartaz por cidade e cinema.
- Buscar sessões, horários, preço informado e quantidade de assentos disponíveis.
- Buscar informações cadastradas de um filme, como sinopse, duração, classificação, elenco e pôster quando disponíveis.
- Reaproveitar cidade, cinema e filme mencionados anteriormente na mesma conversa.

O fluxo técnico é:

```text
Frontend do chat (Next.js)
        → API do agente (FastAPI e LlamaIndex)
        → modelo de linguagem Claude Haiku 5.5 pela API Anthropic
        → tools Python
        → API pública do cinema (NestJS)
        → banco PostgreSQL
```

O agente decide qual ferramenta usar. As tools fazem chamadas HTTP à API do cinema e devolvem os dados para o modelo montar uma resposta. O contexto atual guarda cidade, estado, cinema e filme. Os logs registram perguntas, respostas, tools chamadas, duração, uso de tokens e custo estimado das chamadas à LLM.

## Limites atuais

- Os dados usados na demonstração são dados de teste. Parte dos horários, preços e assentos foi simulada. Não apresente isso como programação ou disponibilidade atual do cinema.
- A API já tem a rota pública `GET /v1/public/showtimes/{showtime_id}/seats`, que retorna o mapa de assentos. Ainda não existe uma tool do agente ligada a essa rota, então o chat informa a quantidade disponível retornada pela busca de sessões, mas não enumera cadeiras específicas.
- O agente ainda não conclui reserva nem compra de ingresso pelo chat.
- O chat apresentado é uma interface web. Integração com WhatsApp e transferência para atendimento humano ainda precisam ser combinadas e implementadas para cada operação.
- A resposta depende da disponibilidade da API e do banco. Em uma demonstração recente, as consultas concluíram normalmente após a conexão voltar a funcionar.

Apresente como um protótipo funcional de atendimento e consulta. Explique os limites quando perguntarem sobre compra, reserva, WhatsApp ou dados oficiais.

## Roteiro breve para a conversa

### Abertura

> “Estou desenvolvendo um assistente para cinemas que responde perguntas sobre filmes e sessões usando os dados do sistema. Queria entender como vocês recebem esse tipo de pergunta hoje e mostrar uma demonstração curta.”

Se a pessoa não for responsável pela decisão:

> “Quem cuida do atendimento, da programação ou dos canais digitais? Gostaria de conversar com essa pessoa sobre um possível piloto.”

### Demonstração

Use perguntas curtas e mostre o resultado na tela:

1. “Quais cinemas existem em Alagoinhas?”
2. “Quais filmes estão em cartaz no Cine Laguna?”
3. “Quais sessões de Duna há no Laguna?”
4. “Traga mais informações sobre Duna.”

Na sequência, observe que o chat mantém a cidade, o cinema e o filme para perguntas relacionadas. Use somente os dados de demonstração e avise isso antes de mostrar horários e preços.

### Fechamento

> “Para avaliar se isso seria útil aqui, eu precisaria entender de onde vêm os horários e preços, com que frequência mudam e qual canal vocês gostariam de atender. Se fizer sentido, podemos definir um piloto usando dados oficiais e validar as respostas com vocês.”

O objetivo da primeira conversa é descobrir o processo atual, quem decide e qual seria um próximo passo viável. Não é necessário negociar preço antes de saber escopo, canal, volume e integrações.

## Perguntas que o empresário pode fazer

### “O que isso melhora para o cinema?”

O protótipo responde perguntas repetidas sobre filmes, sessões e informações do catálogo. Um piloto pode medir se isso reduz o tempo gasto no atendimento e ajuda o cliente a encontrar uma sessão. Ainda é preciso validar o benefício com o volume e o processo do cinema.

### “Os horários e preços são os nossos dados atuais?”

Na demonstração, não. São dados de teste, com alguns valores e disponibilidades simulados. Para um piloto, o agente precisa consultar uma fonte oficial atualizada e o cinema precisa validar os resultados.

### “Ele consegue mostrar as cadeiras livres?”

A API tem uma rota que retorna o mapa de assentos de uma sessão. Essa rota ainda não está conectada ao agente. Hoje o chat pode informar a quantidade de assentos que a busca de sessões retornar.

### “Ele consegue reservar ou vender o ingresso?”

O fluxo de reserva e compra pelo chat ainda não está implementado. O escopo atual é consulta. Essa etapa exigiria integrar seleção de assentos, reserva temporária, pagamento e confirmação, além de tratar concorrência e falhas.

### “Funciona no WhatsApp?”

O protótipo demonstrado é web. A integração com WhatsApp ainda não foi feita. Antes de estimar essa etapa, é preciso saber qual conta, provedor e fluxo de atendimento o cinema usa.

### “Como o agente sabe qual ferramenta chamar?”

O modelo recebe descrições das ferramentas e escolhe a adequada à pergunta. Por exemplo, usa uma busca de sessões para horários e uma busca de informações para sinopse ou elenco. Os logs permitem revisar a ferramenta, os argumentos e a duração de cada chamada.

### “E se ele errar ou a API ficar fora do ar?”

O sistema registra as falhas e o agente deve informar quando não consegue consultar. Antes de usar com clientes, o piloto precisa testar consultas sem resultado, indisponibilidade e dados incompletos, além de definir quando encaminhar a conversa para uma pessoa.

### “Quanto custa?”

Não dê um valor sem conhecer o escopo. Primeiro pergunte sobre volume de conversas, canais, fonte dos dados, necessidade de reserva e pagamento, integrações, suporte e metas do piloto. Com essas respostas, dá para preparar uma proposta realista.

### “Como os dados são atualizados?”

Hoje as tools leem a API do sistema. Para o piloto, é necessário decidir com o cinema qual sistema será a fonte oficial e como mudanças de programação, preço e assentos chegarão à API.

## Perguntas para fazer ao cinema

- Quais são as dúvidas mais frequentes que chegam por WhatsApp, telefone, redes sociais e bilheteria?
- Em quais horários o atendimento fica mais sobrecarregado?
- Onde a programação, os preços e a disponibilidade de assentos são mantidos?
- Com que frequência esses dados mudam?
- O cliente precisa escolher cidade, unidade, sessão e assento em qual sistema hoje?
- Quais perguntas precisam obrigatoriamente de uma pessoa?
- Quem seria responsável por validar um piloto e os dados exibidos?
- Qual resultado faria o teste valer a pena para o cinema?

## Preparação antes de demonstrar

- Inicie o backend do cinema, o agente e o frontend do chat.
- Faça uma pergunta de teste sobre filmes e outra sobre sessões antes da conversa.
- Deixe o chat aberto e uma captura da demonstração disponível caso a conexão falhe.
- Avise que os dados são simulados antes de exibir preços, horários ou assentos.
- Não prometa reserva, compra, integração com WhatsApp ou redução comprovada de custos.
- Anote as ferramentas e integrações que o cinema pedir. Use isso para definir o escopo de um piloto.

## Próximas etapas possíveis

1. Conectar a tool do agente à rota do mapa de assentos.
2. Integrar uma fonte oficial de programação e preços e validar a atualização dos dados.
3. Definir se reserva e compra entram no piloto e integrar os serviços necessários.
4. Implementar canal desejado, como WhatsApp, com encaminhamento para atendimento humano.
5. Medir taxa de resposta correta, falhas, tempo de resposta e perguntas resolvidas sem intervenção humana.

Essas etapas devem ser priorizadas com o cinema. Não é necessário construir tudo antes de validar o interesse e o processo operacional.
