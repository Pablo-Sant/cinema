# Resumo dos dados populados

Este documento descreve os dados de demonstração configurados pelo seed `seed:agent-demo`. Ele é baseado no script do projeto e não é uma consulta ao banco em tempo real; o banco pode conter dados adicionais ou ter sido alterado depois da execução do seed.

## Escopo

O seed do agente usa a empresa/tenant `lawtrel-admin` e popula dados para testar buscas públicas de cinemas, filmes, sessões, preços e assentos. As sessões são criadas com datas futuras relativas ao momento em que o seed roda. Ao executar o seed novamente, os registros de demonstração são atualizados (upsert) e as datas futuras são recalculadas.

Comando, a partir da raiz do monorepo:

```powershell
pnpm --filter api run seed:agent-demo
```

## Cidades e cinemas

Os dez cinemas de demonstração ficam na Bahia. Cada cidade tem dois cinemas, cada um com uma sala cadastrada.

| Cidade | Cinema | Capacidade da sala |
| --- | --- | ---: |
| Salvador | Cine Litoral Salvador | 50 lugares |
| Salvador | Cine Avenida Salvador | 40 lugares |
| Feira de Santana | Cine Sertão Feira | 24 lugares |
| Feira de Santana | Cine Boulevard Feira | 40 lugares |
| Alagoinhas | Cine Agreste Alagoinhas | 32 lugares |
| Alagoinhas | Cine Nordeste | 40 lugares |
| Camaçari | Cine Costa Camaçari | 50 lugares |
| Camaçari | Cine Atlântico Camaçari | 48 lugares |
| Vitória da Conquista | Cine Conquista | 60 lugares |
| Vitória da Conquista | Cine Sudoeste | 48 lugares |

As cidades têm nomes e slugs cadastrados; os cinemas têm endereço demonstrativo, UF `BA`, fuso `America/Bahia` e código municipal IBGE. Os endereços `Av. Demonstracao` das três cidades adicionais são dados fictícios de teste.

## Filmes

O seed cadastra **11 filmes**: dez títulos de demonstração e um título usado nos testes E2E da vitrine.

### Catálogo de demonstração do agente

| Título | Duração | Classificação | Gêneros |
| --- | ---: | --- | --- |
| Duna: Parte Dois | 166 min | 14 anos | Ficção científica, aventura, drama |
| Homem-Aranha: Sem Volta para Casa | 148 min | 12 anos | Ação, aventura, fantasia |
| Batman | 176 min | 14 anos | Ação, crime, drama |
| Divertida Mente 2 | 96 min | Livre | Animação, família, comédia |
| Pantera Negra: Wakanda Para Sempre | 161 min | 12 anos | Ação, aventura, drama |
| Gladiador II | 148 min | 16 anos | Ação, aventura, drama |
| Jogos Vorazes: A Cantiga dos Pássaros e das Serpentes | 157 min | 14 anos | Ação, drama, ficção científica |
| Oppenheimer | 181 min | 16 anos | Drama, história |
| Barbie | 114 min | 12 anos | Comédia, aventura, fantasia |
| Kung Fu Panda 4 | 94 min | Livre | Animação, comédia, aventura |

Esses dez filmes têm título original, sinopse e sinopse curta, ano e data de lançamento, idioma original, classificação indicativa, gêneros, identificador TMDB e URLs de pôster e imagem de fundo. O seed não define nota numérica (`vote_average`/`vote_count`) nem elenco para esses títulos; esses campos podem vir vazios, a menos que existam dados cadastrados por outra fonte.

### Filme de teste E2E

`Aventuras no Atlântico` é um filme fictício de teste, com o título original `Atlantic Adventures`, 118 minutos, classificação 12 anos, gênero Aventura, sinopses e imagens demonstrativas do Unsplash. Ele tem uma sessão básica em Salvador e outra em Feira de Santana.

## Sessões e preços

O seed cria **34 sessões futuras**, todas configuradas como abertas para venda:

- Salvador: 8 sessões, com Duna: Parte Dois, Homem-Aranha: Sem Volta para Casa, Batman, Divertida Mente 2, Barbie e Aventuras no Atlântico.
- Feira de Santana: 8 sessões, com Pantera Negra: Wakanda Para Sempre, Gladiador II, Jogos Vorazes, Duna: Parte Dois, Batman, Oppenheimer e Aventuras no Atlântico.
- Alagoinhas: 6 sessões, com Duna: Parte Dois, Oppenheimer, Barbie, Kung Fu Panda 4 e Batman.
- Camaçari: 6 sessões, com Barbie, Oppenheimer, Batman, Kung Fu Panda 4, Duna: Parte Dois e Divertida Mente 2.
- Vitória da Conquista: 6 sessões, com Duna: Parte Dois, Oppenheimer, Divertida Mente 2, Barbie, Kung Fu Panda 4 e Batman.

O preço-base dos ingressos de demonstração varia de **R$ 25 a R$ 37**. Os horários são distribuídos pelos próximos dias; não são uma grade fixa de calendário. O seed também configura tipo de projeção, áudio, idioma da sessão e sala.

## Assentos

As dez salas têm assentos cadastrados e estados por sessão para possibilitar consultas de disponibilidade. As salas adicionais usam capacidades de 40 a 48 lugares nas cinco cidades. Os primeiros assentos da fileira A são marcados como acessíveis nas salas adicionais. Nas sessões adicionais, o seed inicia os assentos como disponíveis.

## Dados auxiliares

O seed também garante registros auxiliares necessários para essas consultas, como empresa, distribuidoras, gêneros, classificações indicativas, tipos de mídia (pôster e fundo), salas, assentos, status de sessão e tipos de projeção, áudio e idioma.

## Script de origem

Os dados acima estão definidos em [`apps/api/src/scripts/seed-web-e2e.ts`](../apps/api/src/scripts/seed-web-e2e.ts), no fluxo executado com a opção `--agent-only`.
