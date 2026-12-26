# Dados demonstrativos do Grupo Imperial

O seed `seed:imperial-demo` mantém um tenant isolado (`imperial-demo`) com seis complexos em cinco cidades baianas. A cada execução, ele cadastra a grade demonstrativa para os próximos sete dias, seguindo o padrão de horários e dias da semana pesquisado para **17 a 23/12/2026**. Ele substitui as sessões dessas datas apenas nas seis unidades desse tenant; não altera outros tenants.

## Cinemas cadastrados

| Cinema | Cidade | Salas | Capacidade por sala |
| --- | --- | ---: | ---: |
| Cine Geek | Alagoinhas | 1 | 120 |
| Cine Laguna | Alagoinhas | 2 | 60 |
| Cine Itaguari | Santo Antônio de Jesus | 2 | 60 |
| Cine Golden | Cruz das Almas | 2 | 60 |
| Cine Cariri | Serrinha | 2 | 60 |
| Cine Imperial – Center Lapa | Salvador | 2 | 80 |

As cidades, nomes, endereços publicados, números de salas quando confirmados e grade vieram de `imperial-cinemas-pesquisa.md`. O endereço do Cine Golden não foi localizado. As duas salas dele são uma inferência baseada no total de 11 salas divulgado pela rede. Para outros conflitos de quantidade de salas, foi seguida a distribuição que fecha as 11 salas. Capacidades e mapas de assentos são dados de demonstração; a pesquisa só encontrou 120 lugares para o Cine Geek.

## Filmes e detalhes

| Filme | Duração | Classificação usada | Incluído na grade |
| --- | ---: | ---: | --- |
| Vingadores: Doutor Destino | 151 min | 14 anos | Todas as seis unidades |
| Duna: Parte Três | 150 min | 14 anos | Laguna, Itaguari, Golden, Cariri e Salvador |
| Enfeitiçadas: Bem-Vindos a Hexe | 106 min | 10 anos | Golden e Salvador |

O seed grava sinopses, gêneros, data de estreia, elenco/direção e pôster oficial em `movies`, `movie_cast` e `movie_media`. A classificação 14 de *Vingadores* foi escolhida por ser a classificação indicada pela ficha oficial e pela página de Salvador; há cards de outras unidades com indicação 12. As fichas da rede foram priorizadas para duração, embora outras fontes apresentem diferenças de alguns minutos.

Não foi encontrado um índice de avaliação consistente que pudesse ser atribuído aos filmes. `vote_average` e `vote_count` permanecem nulos, em vez de inventar uma nota como se fosse uma avaliação real.

## Programação e números

| Cinema | Sessões no padrão semanal |
| --- | ---: |
| Cine Geek | 23 |
| Cine Laguna | 14 |
| Cine Itaguari | 49 |
| Cine Golden | 39 |
| Cine Cariri | 37 |
| Cine Imperial – Center Lapa | 34 |
| **Total** | **196** |

A grade base veio do relatório. A cada execução, as combinações de dias da semana são aplicadas às datas dos próximos sete dias. Salvador só tinha programação visível de 18 a 23/12 na pesquisa; esse padrão é aplicado à semana demonstrativa. A ficha pública de Itaguari lista horários sobrepostos e a de Cariri contém linhas com data repetida. Quando a fonte não identifica a sala de forma confiável, o seed distribui os horários entre as salas cadastradas para que as rotas possam ser exercitadas; essa atribuição é simulada e não corrige a grade publicada. A programação futura gerada é demonstrativa e não confirma a agenda atual da Imperial.

## Preços e assentos

- Salvador: valores publicados na pesquisa, R$ 30 (2D) e R$ 32 (3D) como preço base integral. As regras de meia-entrada não são representadas no valor base da sessão.
- Unidades do interior: R$ 28 (2D) e R$ 30 (3D), valores inventados para demonstração porque a pesquisa não encontrou preços publicados.
- Cada sessão inicia com 3 assentos vendidos, 2 bloqueados e os demais disponíveis. Esses estados são inteiramente simulados.
- Salas, mapas, capacidade (exceto os 120 lugares reportados para Geek), atribuição das sessões a cada sala e preços do interior não devem ser apresentados como dados operacionais confirmados da Imperial.

## Rodar o seed

Na raiz do monorepo:

```powershell
pnpm --filter api run seed:imperial-demo
```

O seed usa IDs estáveis e pode ser executado novamente. Ele atualiza as unidades e filmes do tenant `imperial-demo`, remove e recria os créditos e pôsteres desses três filmes, e substitui as sessões do período de sete dias gerado na execução. O tenant e seus dados são demonstrativos, não uma integração oficial da empresa.

## Fontes de filmes

- [Ficha oficial de Vingadores: Doutor Destino](https://imperialcinemas.com.br/cinema/vingadores-doutor-destino-1)
- [Ficha oficial de Duna: Parte Três](https://imperialcinemas.com.br/cinema/duna-parte-tres-3)
- [Ficha oficial de Enfeitiçadas: Bem-Vindos a Hexe](https://imperialcinemas.com.br/cinema/enfeiticadas-bem-vindos-a-hexe-3)
- [Cine Imperial – Salvador](https://cineimperial.com.br/)
