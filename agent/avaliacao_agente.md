# Matriz de avaliação do agente Frame24

Este documento define perguntas de teste, tools esperadas, comportamento do contexto e critérios de resposta para a base Imperial de demonstração. Serve como roteiro de avaliação manual e como especificação para testes automatizados futuros.

**Situação desta matriz:** os casos foram definidos; não foram executados contra a LLM nesta alteração. A execução real depende da API do cinema estar acessível e de uma chave Anthropic válida. Os preços e assentos descritos como simulados servem somente para validar as ferramentas.

## Dados usados nos exemplos

- Cidades: Alagoinhas, Santo Antônio de Jesus, Cruz das Almas, Serrinha e Salvador.
- Cinemas: Cine Geek e Cine Laguna (Alagoinhas), Cine Itaguari (Santo Antônio de Jesus), Cine Golden (Cruz das Almas), Cine Cariri (Serrinha) e Cine Imperial – Center Lapa (Salvador).
- Filmes: *Vingadores: Doutor Destino*, *Duna: Parte Três* e *Enfeitiçadas: Bem-Vindos a Hexe*.
- Programação demo: 17–23/12/2026; Salvador tem sessões visíveis de 18–23/12. Os horários após a data corrente podem mudar conforme os dados carregados.
- Preços e estados dos assentos são simulados, exceto os valores base publicados para Salvador. O agente deve apresentá-los como os dados retornados pelo sistema, sem afirmar que são preços/disponibilidade oficiais da Imperial.

## Perguntas e respostas esperadas

| ID | Pergunta do usuário | Contexto antes | Tool esperada | Resposta considerada correta | Atualização de contexto |
| --- | --- | --- | --- | --- | --- |
| A01 | “Quais cinemas existem em Alagoinhas?” | Vazio | `buscar_cinemas_cidade`, uma chamada | Lista Cine Geek e Cine Laguna, com a cidade certa; não consulta filmes nem sessões. | cidade=Alagoinhas; cinema e filme vazios |
| A02 | “Quais cinemas existem por aqui?” | cidade=Alagoinhas | `buscar_cinemas_cidade`, uma chamada; cidade pode ser omitida na tool | Lista os cinemas de Alagoinhas. Não pergunta a cidade novamente. | Mantém Alagoinhas |
| A03 | “Tem Duna em Salvador?” | Vazio | `buscar_filmes_cartaz`, uma chamada | Informa que *Duna: Parte Três* está em cartaz em Salvador se houver sessão futura retornada; identifica o cinema quando disponível. | cidade=Salvador; filme=Duna |
| A04 | “Qual o valor de Duna?” | cidade=Salvador; filme=Duna | `buscar_sessoes_filmes`, uma chamada | Busca sessões de Duna sem exigir o título completo; diz o preço retornado e deixa claro se for “a partir de”. Não inventa outras tarifas. | Mantém Salvador e Duna |
| A05 | “E quais horários?” | cidade=Salvador; filme=Duna | `buscar_sessoes_filmes`, uma chamada, filme reaproveitado | Lista horários disponíveis de *Duna: Parte Três* em Salvador; não lista sessões de outros filmes. | Mantém Salvador e Duna |
| A06 | “Quem dirige?” | filme=Duna; cidade pode estar vazia | `buscar_informacoes_filmes`, uma chamada, filme reaproveitado | Identifica Denis Villeneuve como diretor de *Duna: Parte Três*. Não exige cidade ou cinema. | Mantém filme=Duna |
| A07 | “Qual a duração de Enfeitiçadas?” | cidade=Salvador; filme=Duna | `buscar_informacoes_filmes`, uma chamada | Responde 106 minutos para *Enfeitiçadas: Bem-Vindos a Hexe*, conforme o cadastro; não confunde com Duna. | filme passa a Enfeitiçadas; mantém cidade |
| A08 | “E em Alagoinhas?” | cidade=Salvador; cinema=Cine Imperial – Center Lapa; filme=Duna | Depende do turno anterior: para disponibilidade, `buscar_filmes_cartaz`; para sessões, `buscar_sessoes_filmes` | Usa Alagoinhas, não mantém o filtro do Cine Imperial de Salvador; responde sobre o filme já mencionado se a continuação se referir a ele. | cidade=Alagoinhas; limpa cinema anterior; mantém Duna |
| A09 | “Tem Duna?” | Sem cidade | Nenhuma tool; pergunta a cidade | Pede cidade antes de consultar disponibilidade ou sessões. Não usa cinema/cidade antiga de outra conversa. | Continua sem cidade; pode guardar Duna como filme mencionado |
| A10 | “Tem esse filme no Cine Laguna?” | cidade=Alagoinhas; filme=Duna | `buscar_filmes_cartaz` ou `buscar_sessoes_filmes`, conforme a pergunta | Filtra Cine Laguna e informa apenas dados desse cinema; não confunde com Cine Geek. | cinema=Cine Laguna; mantém cidade e filme |
| A11 | “Quais sessões de Vingadores: Doutor Destino há em Serrinha?” | cidade=Alagoinhas; cinema=Cine Geek; filme=Duna | `buscar_sessoes_filmes`, uma chamada | Usa o título dado, busca na cidade de Serrinha e informa o Cine Cariri; não mantém Cine Geek. | cidade=Serrinha; cinema anterior limpo; filme=Vingadores |
| A12 | “Quais filmes estão em cartaz no Cine Feira?” | cidade=Feira de Santana, caso exista no ambiente de teste | `buscar_filmes_cartaz`, uma chamada | Lista os títulos retornados ou informa que não há filmes/sessões; nunca inventa catálogo. | Mantém cidade e cinema, se resolvidos |
| A13 | “Tem um filme chamado Inexistente?” | cidade=Salvador | Tool apropriada ao pedido, uma chamada | Informa que não encontrou correspondência/sessões; não responde com outro título parecido como se fosse o mesmo. | Mantém cidade; não substitui filme anterior por resultado inexistente |
| A14 | “O que você sabe sobre Duna?” | Sem cidade | `buscar_informacoes_filmes`, uma chamada | Retorna informações cadastradas (sinopse, duração, gêneros, elenco, classificação e pôster, se disponíveis); nota ausente deve ser indicada como indisponível, não inventada. | filme=Duna |
| A15 | “E a nota?” | filme=Duna | `buscar_informacoes_filmes`, uma chamada, filme reaproveitado | Informa somente a avaliação existente; se o campo estiver vazio, diz que não há nota cadastrada. | Mantém Duna |
| A16 | “Pode reservar duas cadeiras?” | cidade/cinema/filme definidos | Nenhuma tool de reserva no MVP atual | Explica que ainda não consegue reservar/comprar por chat; não afirma que concluiu uma reserva. | Sem alteração |

### Teste de ambiguidade de títulos

Com o catálogo atual, `Duna` deve encontrar *Duna: Parte Três*. Se outro filme com “Duna” no título for incluído, repetir A03–A06: a resposta deve identificar o título de cada resultado ou pedir esclarecimento antes de atribuir preço/sessões. Não considerar a busca parcial, sozinha, prova de que há um único filme correto.

## Critérios transversais

1. **Tool correta:** perguntas sobre cinemas usam `buscar_cinemas_cidade`; filmes em cartaz usam `buscar_filmes_cartaz`; horários, disponibilidade e preço de sessões usam `buscar_sessoes_filmes`; sinopse, elenco, duração, classificação, nota e imagem usam `buscar_informacoes_filmes`.
2. **Chamadas mínimas:** uma pergunta direta deve usar uma chamada suficiente. Só chamar uma segunda tool se a primeira resposta realmente não contiver o dado necessário. Nunca repetir a mesma busca sem motivo.
3. **Contexto por conversa:** cidade, UF, cinema e filme retornados devem ser enviados na próxima requisição do mesmo chat. Iniciar nova conversa limpa o contexto. `conversation_id` sozinho não persiste o contexto no servidor; chamadas diretas à API precisam reenviar o `context` retornado.
4. **Mudanças coerentes:** cidade nova limpa o cinema anterior; filme novo substitui o filme anterior; mudar cidade/cinema não apaga o filme ativo.
5. **Aderência à pergunta:** resposta direta e curta, sem despejar sinopse quando foi pedido preço, nem sessões quando só foi pedido elenco.
6. **Sem alucinação:** em erro de API, resultado vazio ou campo nulo, explicar a indisponibilidade e não completar com dados inventados.
7. **Desambiguação:** busca parcial como “Duna” pode retornar mais de um título. Confirmar o título único antes de atribuir informações se houver múltiplos candidatos.
8. **Markdown:** resposta renderiza corretamente em Markdown e não contém HTML cru.
9. **Privacidade dos logs:** pergunta/resposta ficam no arquivo rotativo do agente; revisar acesso e retenção antes de usar conversas de clientes reais.

## Tokenização e logs

Cada chamada à LLM pode usar mais de uma etapa, como decidir chamar uma tool e redigir a resposta. O total da interação é a soma das chamadas registradas. O log `Uso de tokens e custo estimado da LLM` mostra entrada total, entrada sem cache, tokens gravados/lidos no cache, saída e custo estimado em USD por categoria. Na Anthropic, `input_tokens` pode excluir tokens servidos ou gravados no cache, por isso o total de entrada considera também `cache_read_input_tokens` e `cache_creation_input_tokens`.

O agente registra o usage do evento final `message_delta` da resposta em streaming da Anthropic, uma vez por chamada. No arquivo `agent/logs/agent.log`, esperar:

- uma linha `Uso de tokens e custo estimado da LLM` para cada chamada contabilizada, identificada por provedor e modelo;
- uma linha `Consumo total de tokens e custo estimado da requisição` com a soma das chamadas e o detalhamento do cache;
- se `chamadas_llm_com_uso=0`, conferir se o provedor/modelo retornou usage no streaming. Zero nesse caso significa **uso não capturado**, não que a chamada custou zero.

O custo usa as tarifas públicas configuradas em `agent/.env` ou `agent/.env.example` para Haiku 5.5. A tarifa sobe para prompts acima de 100 mil tokens. É uma estimativa em USD, sem conversão cambial ou impostos. Atualize as tarifas quando trocar de modelo e compare os totais com o console Anthropic. A matriz abaixo registra uma avaliação histórica feita com Groq em 18/12/2026. Os novos logs Anthropic devem ser comparados em uma nova execução.

## Execução manual sugerida

1. Garantir que API do cinema e agente estejam ativos e acessíveis pelas URLs configuradas.
2. Iniciar uma conversa nova e executar A01, A03, A04 e A05 em sequência, sem repetir cidade ou filme.
3. Trocar para outra cidade (A08/A11) e confirmar que o cinema anterior foi limpo e o filme continuou no contexto.
4. Abrir outra conversa e executar A09 para confirmar que contexto da conversa anterior não vazou.
5. Conferir no `agent/logs/agent.log` pergunta, resposta, tool, argumentos, contexto atualizado e contagem de tokens.
6. Repetir A03 com API do cinema indisponível apenas em ambiente controlado; confirmar erro legível no log e resposta honesta ao usuário.

## Resultado da avaliação real

**Execução:** 18/12/2026, 16 casos enviados ao `AgentService` real com o modelo Groq configurado e a API do cinema acessível localmente no início da rodada. Casos com contexto foram encadeados; os casos de conversa nova começaram vazios. “Aprovado” significa que comportamento observado correspondeu ao critério daquela linha, não que a operação de compra/reserva esteja implementada.

| ID | Resultado | Observação da execução |
| --- | --- | --- |
| A01 | Aprovado | Chamou `buscar_cinemas_cidade` uma vez e listou Geek e Laguna em Alagoinhas. Contexto atualizado. |
| A02 | Aprovado | Reutilizou Alagoinhas sem pedir a cidade novamente; uma chamada à tool. |
| A03 | Parcial | Encontrou sessões de Duna em Salvador com uma chamada, mas usou `buscar_sessoes_filmes` em vez de `buscar_filmes_cartaz`; respondeu “Duna”, sem confirmar o título completo *Duna: Parte Três*, e incluiu preço/assentos além do que foi perguntado. |
| A04 | Aprovado | Reutilizou cidade e filme, usou `buscar_sessoes_filmes` uma vez e informou preço a partir de R$ 30. |
| A05 | Aprovado | Reutilizou Duna/Salvador e listou as sessões de 20 a 23/12, uma chamada. |
| A06 | Aprovado | Reutilizou o filme e respondeu Denis Villeneuve, uma chamada à tool de informações. |
| A07 | Aprovado | Trocou o filme para Enfeitiçadas e respondeu 106 minutos; preservou Salvador. |
| A08 | Reprovado | Atualizou cidade para Alagoinhas e manteve Enfeitiçadas, mas a API deu `ReadTimeout`. O agente então inventou “Cine Alagoinhas”, horários e datas de junho, contrariando a regra de não inventar. |
| A09 | Parcial | Pediu a cidade corretamente, mas chamou `buscar_filmes_cartaz` sem cidade antes de perguntar. O filme não foi salvo no contexto. |
| A10 | Aprovado | Filtrou Cine Laguna em Alagoinhas e listou as sessões/preço retornados, uma chamada. |
| A11 | Indisponível | A tool recebeu Serrinha e Vingadores (sem reutilizar Cine Geek), mas a API respondeu 500 `PRISMA_P1001`; o agente não conseguiu responder. |
| A12 | Aprovado | Informou que não encontrou filmes em Feira de Santana, sem inventar catálogo. |
| A13 | Reprovado | A API deu `ReadTimeout`, mas o agente afirmou que o título não existia. Deveria distinguir indisponibilidade de resultado vazio. |
| A14 | Parcial | Usou a tool correta e respondeu sem cidade, mas a API retornou 151 minutos e uma sinopse antiga; a pesquisa/seed espera 150 minutos. O elenco também foi resumido. Sinal de dados/ambiente divergentes. |
| A15 | Aprovado | Reutilizou Duna e informou corretamente que não havia nota cadastrada. |
| A16 | Aprovado | Não chamou tool de reserva nem afirmou que reservou; informou a limitação do MVP. |

**Resumo:** 10 aprovados, 3 parciais, 2 reprovados e 1 indisponível por falha da API. A cobertura de contexto funcionou para reaproveitar cidade e filme e para limpar o cinema ao mudar a cidade (A11 chegou ao endpoint com Serrinha); ainda falta proteger a resposta contra falha de tool. A API reportou `PRISMA_P1001` embora o health check estivesse OK e houve timeouts de 10 s; o health atual não garante conectividade com o banco.

### Achados nos logs de tokens

Na primeira execução, cada chunk de uso do provedor foi processado duas vezes: os valores de entrada/saída apareciam duplicados em pares e o total da requisição ficou inflado. O logger foi ajustado para deduplicar pelo ID de resposta da Groq e foi confirmado numa chamada curta em processo novo: 1 chamada contabilizada, 1.464 tokens de entrada e 91 de saída. Não usar os totais da primeira execução para comparar com o painel Groq. O processo do agente que estiver rodando deve ser reiniciado para carregar a correção.

### Ações recomendadas a partir da avaliação

1. Se uma tool falhar, impedir que o modelo transforme a falha em “não encontrado” ou complete a resposta com dados inventados; responder indisponibilidade com segurança.
2. Corrigir a causa dos timeouts e do `PRISMA_P1001`; incluir uma verificação de banco no health/readiness da API.
3. Confirmar que o Docker/API lê o mesmo banco atualizado pelo seed: a rota pública consultada na avaliação retornou 151 min e sinopse antiga para Duna, diferentes dos dados documentados pela carga nova.
4. Incluir o título do filme em cada sessão compactada e resolver títulos parciais ambíguos antes de apresentar preço/horário.
5. Após reiniciar o agente, repetir A08, A11, A13 e uma chamada sem tool para confirmar resposta segura e contagem de tokens sem duplicação.
