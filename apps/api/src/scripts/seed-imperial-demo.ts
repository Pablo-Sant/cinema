import 'dotenv/config';
import { createHash } from 'node:crypto';
import { createPrismaClient } from '@repo/db';

const prisma = createPrismaClient();

const DEMO_TENANT = {
  slug: 'imperial-demo',
  cnpj: '00.000.000/0001-24',
};

const TEMPLATE_PROGRAM_DATES = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
const PROGRAM_START_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bahia',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

function addCalendarDays(dateKey: string, days: number) {
  const date = new Date(`${dateKey}T12:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const PROGRAM_DATES = Array.from({ length: 7 }, (_, index) =>
  addCalendarDays(PROGRAM_START_DATE, index),
);

function mapTemplateDateToProgramDate(templateDate: string) {
  const templateWeekday = new Date(`${templateDate}T12:00:00.000Z`).getUTCDay();
  return PROGRAM_DATES.find(
    (date) => new Date(`${date}T12:00:00.000Z`).getUTCDay() === templateWeekday,
  );
}

const THU_SUN = ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
const FRI_SUN = ['2026-12-18', '2026-12-19', '2026-12-20'];
const SAT_SUN = ['2026-12-19', '2026-12-20'];
const MON = ['2026-12-21'];
const TUE_WED = ['2026-12-22', '2026-12-23'];
const FRI_WED = ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'];
const WED = ['2026-12-23'];

const slot = (movie: string, time: string, projection: '2D Digital' | '3D Digital' = '2D Digital', audio: 'Dublado' | 'Legendado' = 'Dublado', dates: readonly string[] = TEMPLATE_PROGRAM_DATES, room = 1, price = projection === '3D Digital' ? 30 : 28) => {
  const [hour, minute] = time.split(':').map(Number);
  return { movie, hour, minute, projection, audio, price, dates, room };
};

const CINEMAS = [
  {
    name: 'Cine Geek',
    city: 'Alagoinhas',
    citySlug: 'alagoinhas',
    ibgeCode: '2900702',
    code: 'IMP-DEMO-CINE-GEEK',
    address: 'Rua Lauro de Freitas, 56A, Centro, Alagoinhas - BA, CEP 48005-015',
    capacity: 120,
    roomCount: 1,
    rows: 10,
    columns: 12,
    showtimes: [
      slot('vingadores-doutor-destino', '09:00', '2D Digital', 'Dublado', ['2026-12-17', '2026-12-19', '2026-12-20']),
      slot('vingadores-doutor-destino', '13:00', '3D Digital', 'Dublado', ['2026-12-17', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23']),
      slot('vingadores-doutor-destino', '16:30', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES.filter((date) => date !== '2026-12-18')),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Dublado', ['2026-12-17', '2026-12-19', '2026-12-20']),
      slot('vingadores-doutor-destino', '16:30', '2D Digital', 'Dublado', ['2026-12-18']),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Dublado', ['2026-12-18']),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Legendado', MON),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Dublado', TUE_WED),
    ],
  },
  {
    name: 'Cine Laguna',
    city: 'Alagoinhas',
    citySlug: 'alagoinhas',
    ibgeCode: '2900702',
    code: 'IMP-DEMO-CINE-LAGUNA',
    address: 'Shopping Laguna, Rua Doutor Dantas Bião, s/n, Jardim Petrolar, Alagoinhas - BA, CEP 48030-030',
    capacity: 60,
    roomCount: 2,
    rows: 6,
    columns: 10,
    showtimes: [
      slot('duna-parte-tres', '17:00', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, 1),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, 2),
    ],
  },
  {
    name: 'Cine Itaguari',
    city: 'Santo Antônio de Jesus',
    citySlug: 'santo-antonio-de-jesus',
    ibgeCode: '2928703',
    code: 'IMP-DEMO-CINE-ITAGUARI',
    address: 'Shopping Itaguari, Avenida Dois de Julho, 96, Ernesto Melo, Santo Antônio de Jesus - BA, CEP 44440-900',
    capacity: 60,
    roomCount: 2,
    rows: 6,
    columns: 10,
    showtimes: [
      slot('duna-parte-tres', '17:00'),
      ...['13:00', '15:30', '16:30', '18:50', '20:30'].map((time) => slot('vingadores-doutor-destino', time, '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, time === '13:00' || time === '15:30' || time === '16:30' ? 1 : 2)),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Dublado', ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'], 2),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Legendado', WED, 2),
    ],
  },
  {
    name: 'Cine Golden',
    city: 'Cruz das Almas',
    citySlug: 'cruz-das-almas',
    ibgeCode: '2909802',
    code: 'IMP-DEMO-CINE-GOLDEN',
    address: null,
    capacity: 60,
    roomCount: 2,
    rows: 6,
    columns: 10,
    showtimes: [
      slot('enfeiticadas-bem-vindos-a-hexe', '14:30', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, 1),
      slot('duna-parte-tres', '17:00', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, 2),
      ...['10:00', '13:30', '17:00', '20:00'].map((time) => slot('vingadores-doutor-destino', time, time === '13:30' ? '3D Digital' : '2D Digital', 'Dublado', THU_SUN, time === '10:00' || time === '13:30' ? 1 : 2)),
      ...['13:30', '17:00'].map((time) => slot('vingadores-doutor-destino', time, time === '13:30' ? '3D Digital' : '2D Digital', 'Dublado', MON, time === '13:30' ? 1 : 2)),
      slot('vingadores-doutor-destino', '20:00', '2D Digital', 'Legendado', MON, 2),
      ...['13:30', '17:00', '20:00'].map((time) => slot('vingadores-doutor-destino', time, time === '13:30' ? '3D Digital' : '2D Digital', 'Dublado', TUE_WED, time === '13:30' ? 1 : 2)),
    ],
  },
  {
    name: 'Cine Cariri',
    city: 'Serrinha',
    citySlug: 'serrinha',
    ibgeCode: '2930501',
    code: 'IMP-DEMO-CINE-CARIRI',
    address: 'Shopping Serrinha, Rua Lauro Mota, s/n, térreo, loja 136, Serrinha - BA, CEP 48700-000',
    capacity: 60,
    roomCount: 2,
    rows: 6,
    columns: 10,
    showtimes: [
      slot('duna-parte-tres', '17:00', '2D Digital', 'Dublado', TEMPLATE_PROGRAM_DATES, 1),
      ...['14:00', '17:30', '20:30', '21:00'].map((time) => slot('vingadores-doutor-destino', time, time === '14:00' ? '3D Digital' : '2D Digital', 'Dublado', ['2026-12-17', '2026-12-18', '2026-12-21', '2026-12-22', '2026-12-23'], time === '14:00' || time === '17:30' ? 1 : 2)),
      ...['09:00', '14:00', '17:30', '20:30', '21:00'].map((time) => slot('vingadores-doutor-destino', time, time === '14:00' ? '3D Digital' : '2D Digital', 'Dublado', SAT_SUN, time === '09:00' || time === '14:00' || time === '17:30' ? 1 : 2)),
    ],
  },
  {
    name: 'Cine Imperial - Center Lapa',
    city: 'Salvador',
    citySlug: 'salvador',
    ibgeCode: '2927408',
    code: 'IMP-DEMO-CINE-IMPERIAL-SALVADOR',
    address: 'Shopping Center Lapa, Rua Portão da Piedade, 155, piso L3, Barris, Salvador - BA',
    capacity: 80,
    roomCount: 2,
    rows: 8,
    columns: 10,
    showtimes: [
      slot('vingadores-doutor-destino', '12:30', '3D Digital', 'Dublado', FRI_WED, 1, 32),
      slot('vingadores-doutor-destino', '15:40', '2D Digital', 'Dublado', FRI_WED, 1, 30),
      slot('vingadores-doutor-destino', '18:40', '2D Digital', 'Dublado', FRI_WED, 1, 30),
      slot('vingadores-doutor-destino', '16:00', '3D Digital', 'Dublado', FRI_WED, 2, 32),
      slot('enfeiticadas-bem-vindos-a-hexe', '14:00', '2D Digital', 'Dublado', FRI_WED, 2, 30),
      slot('duna-parte-tres', '19:00', '2D Digital', 'Dublado', ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'], 2, 30),
    ],
  },
] as const;

const MOVIES = [
  {
    slug: 'duna-parte-tres',
    title: 'Duna: Parte Três',
    originalTitle: 'Dune: Part Three',
    duration: 151,
    year: 2026,
    rating: '14',
    releaseDate: '2026-12-17T00:00:00.000Z',
    genres: ['Aventura', 'Ação', 'Ficção Científica'],
    synopsis: 'Paul Atreides enfrenta as consequências de seu poder enquanto forças políticas e religiosas disputam o futuro de Arrakis.',
    shortSynopsis: 'Paul Atreides enfrenta uma nova disputa pelo futuro de Arrakis.',
    page: 'https://www.imperialcinemas.com.br/cinema/duna-parte-tres-3',
    poster: 'https://imperialcinemas.com.br/uploads/movies/posters/1796060164098-klm1v9shkyb.webp',
    directors: ['Denis Villeneuve'],
    cast: [['Timothée Chalamet', 'Paul Atreides'], ['Zendaya', 'Chani'], ['Florence Pugh', 'Irulan'], ['Jason Momoa', null], ['Rebecca Ferguson', null], ['Anya Taylor-Joy', null], ['Charlotte Rampling', null], ['Javier Bardem', null], ['Robert Pattinson', null]],
  },
  {
    slug: 'vingadores-doutor-destino',
    title: 'Vingadores: Doutor Destino',
    originalTitle: 'Avengers: Doomsday',
    duration: 150,
    year: 2026,
    rating: '14',
    releaseDate: '2026-12-17T00:00:00.000Z',
    genres: ['Aventura', 'Ação', 'Ficção Científica'],
    synopsis: 'Os Vingadores enfrentam uma ameaça que coloca diferentes universos em rota de colisão.',
    shortSynopsis: 'Os Vingadores se unem diante de uma ameaça multiversal.',
    page: 'https://www.imperialcinemas.com.br/cinema/vingadores-doutor-destino-1',
    poster: 'https://imperialcinemas.com.br/uploads/movies/posters/1796060369249-j7973vlhqr.webp',
    directors: ['Anthony Russo', 'Joe Russo'],
    cast: [['Robert Downey Jr.', 'Victor von Doom'], ['Chris Evans', null], ['Chris Hemsworth', null], ['Pedro Pascal', null], ['Paul Rudd', null], ['Anthony Mackie', null], ['Florence Pugh', null], ['Vanessa Kirby', null]],
  },
  {
    slug: 'enfeiticadas-bem-vindos-a-hexe',
    title: 'Enfeitiçadas: Bem-Vindos a Hexe',
    originalTitle: 'Hexed',
    duration: 106,
    year: 2026,
    rating: '10',
    releaseDate: '2026-11-26T00:00:00.000Z',
    genres: ['Animação', 'Fantasia'],
    synopsis: 'Billie, uma adolescente impulsiva que descobre possuir poderes mágicos, embarca com sua mãe Alice em uma aventura no reino de bruxas de Hexe.',
    shortSynopsis: 'Billie e sua mãe Alice descobrem um mundo de magia em Hexe.',
    page: 'https://www.imperialcinemas.com.br/cinema/enfeiticadas-bem-vindos-a-hexe-3',
    poster: 'https://imperialcinemas.com.br/uploads/movies/posters/poster_1797280140763_qh5g11bg.webp',
    directors: ['Fawn Veerasunthorn', 'Jason Hand', 'Josie Trinidad'],
    cast: [['Hailee Steinfeld', 'Billie'], ['Rashida Jones', 'Alice'], ['Jodie Foster', 'Rainha Celeste'], ['Walton Goggins', 'Beef Roger'], ['Letícia Spiller', 'Rainha Celeste (voz brasileira)']],
  },
] as const;

function stableUuid(value: string) {
  const chars = createHash('sha256').update(value).digest('hex').slice(0, 32).split('');
  chars[12] = '5';
  chars[16] = ((Number.parseInt(chars[16], 16) & 0x3) | 0x8).toString(16);
  const hex = chars.join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function ensureCompany() {
  return prisma.companies.upsert({
    where: { tenant_slug: DEMO_TENANT.slug },
    update: {
      corporate_name: 'Grupo Imperial - Dados de Demonstração',
      trade_name: 'Grupo Imperial (Demonstração)',
      website: 'https://www.imperialcinemas.com.br',
      city: 'Alagoinhas',
      state: 'BA',
      active: true,
      suspended: false,
    },
    create: {
      corporate_name: 'Grupo Imperial - Dados de Demonstração',
      trade_name: 'Grupo Imperial (Demonstração)',
      tenant_slug: DEMO_TENANT.slug,
      cnpj: DEMO_TENANT.cnpj,
      email: 'demo@imperialcinemas.local',
      website: 'https://www.imperialcinemas.com.br',
      city: 'Alagoinhas',
      state: 'BA',
      tax_regime: 'SIMPLES_NACIONAL',
      active: true,
      suspended: false,
    },
  });
}

async function ensureOperationLookups(companyId: string) {
  const projectionIds = new Map<string, string>();
  for (const [name, extra] of [['2D Digital', 0], ['3D Digital', 8]] as const) {
    const projection = await prisma.projection_types.upsert({
      where: { company_id_name: { company_id: companyId, name } },
      update: { additional_value: extra },
      create: { company_id: companyId, name, description: `Projeção ${name}`, additional_value: extra },
    });
    projectionIds.set(name, projection.id);
  }

  const audioIds = new Map<string, string>();
  const languageIds = new Map<string, string>();
  for (const [name, abbreviation] of [['Dublado', 'DUB'], ['Legendado', 'LEG']] as const) {
    const audio = await prisma.audio_types.upsert({
      where: { company_id_name: { company_id: companyId, name } },
      update: {},
      create: { company_id: companyId, name, description: `Áudio ${name.toLowerCase()}` },
    });
    const language = await prisma.session_languages.upsert({
      where: { company_id_name: { company_id: companyId, name } },
      update: { abbreviation },
      create: { company_id: companyId, name, abbreviation, description: `Sessão em áudio ${name.toLowerCase()}` },
    });
    audioIds.set(name, audio.id);
    languageIds.set(name, language.id);
  }

  const status = await prisma.session_status.upsert({
    where: { company_id_name: { company_id: companyId, name: 'Aberta para Vendas' } },
    update: { allows_modification: true },
    create: { company_id: companyId, name: 'Aberta para Vendas', description: 'Sessão de demonstração aberta para vendas', allows_modification: true },
  });
  const seatType = await prisma.seat_types.upsert({
    where: { company_id_name: { company_id: companyId, name: 'Padrão' } },
    update: {},
    create: { company_id: companyId, name: 'Padrão', description: 'Assento padrão de demonstração', additional_value: 0 },
  });

  const seatStatusIds = new Map<string, string>();
  for (const [name, isDefault] of [['Disponível', true], ['Vendido', false], ['Bloqueado', false], ['Reservado', false]] as const) {
    const seatStatus = await prisma.seat_status.upsert({
      where: { company_id_name: { company_id: companyId, name } },
      update: { is_default: isDefault, allows_modification: true },
      create: { company_id: companyId, name, description: `Estado de demonstração: ${name.toLowerCase()}`, is_default: isDefault, allows_modification: true },
    });
    seatStatusIds.set(name, seatStatus.id);
  }

  const supplierType = await prisma.supplier_types.upsert({
    where: { company_id_name: { company_id: companyId, name: 'Distribuidora' } },
    update: {},
    create: { company_id: companyId, name: 'Distribuidora', description: 'Distribuidora cadastrada para demonstração' },
  });
  const distributor = await prisma.suppliers.upsert({
    where: { company_id_cnpj: { company_id: companyId, cnpj: '00.000.000/0002-21' } },
    update: { corporate_name: 'Distribuidora de Demonstração', trade_name: 'Distribuidora Demo', active: true, is_film_distributor: true, supplier_type_id: supplierType.id },
    create: { company_id: companyId, corporate_name: 'Distribuidora de Demonstração', trade_name: 'Distribuidora Demo', cnpj: '00.000.000/0002-21', email: 'distribuidora@imperial-demo.local', active: true, is_film_distributor: true, supplier_type_id: supplierType.id },
  });

  return { projectionIds, audioIds, languageIds, statusId: status.id, seatTypeId: seatType.id, seatStatusIds, distributorId: distributor.id };
}

async function ensureMovies(companyId: string, distributorId: string) {
  const movieIds = new Map<string, string>();
  for (const definition of MOVIES) {
    const rating = await prisma.age_ratings.upsert({
      where: { company_id_code: { company_id: companyId, code: definition.rating } },
      update: { minimum_age: Number(definition.rating) },
      create: { company_id: companyId, code: definition.rating, name: `${definition.rating} anos`, minimum_age: Number(definition.rating) },
    });
    const categories = await Promise.all(definition.genres.map(async (name) => {
      const slug = slugify(name);
      return prisma.movie_categories.upsert({
        where: { company_id_slug: { company_id: companyId, slug } },
        update: { name, active: true },
        create: { company_id: companyId, name, slug, active: true },
      });
    }));

    const movie = await prisma.movies.upsert({
      where: { company_id_slug: { company_id: companyId, slug: definition.slug } },
      update: {
        distributor_id: distributorId,
        original_title: definition.originalTitle,
        brazil_title: definition.title,
        duration_minutes: definition.duration,
        production_year: definition.year,
        age_rating_id: rating.id,
        movie_categoriesId: categories[0]?.id ?? null,
        synopsis: definition.synopsis,
        short_synopsis: definition.shortSynopsis,
        worldwide_release_date: new Date(definition.releaseDate),
        original_language: 'en',
        website: definition.page,
        tmdb_genres_json: JSON.stringify(definition.genres),
        vote_average: null,
        vote_count: null,
        active: true,
      },
      create: {
        company_id: companyId,
        distributor_id: distributorId,
        original_title: definition.originalTitle,
        brazil_title: definition.title,
        duration_minutes: definition.duration,
        production_year: definition.year,
        age_rating_id: rating.id,
        movie_categoriesId: categories[0]?.id ?? null,
        synopsis: definition.synopsis,
        short_synopsis: definition.shortSynopsis,
        worldwide_release_date: new Date(definition.releaseDate),
        original_language: 'en',
        slug: definition.slug,
        website: definition.page,
        tmdb_genres_json: JSON.stringify(definition.genres),
        vote_average: null,
        vote_count: null,
        active: true,
        national: false,
      },
    });
    movieIds.set(definition.slug, movie.id);

    const posterType = await prisma.media_types.upsert({
      where: { company_id_name: { company_id: companyId, name: 'Pôster' } },
      update: { description: 'Pôster oficial do filme' },
      create: { company_id: companyId, name: 'Pôster', description: 'Pôster oficial do filme' },
    });
    await prisma.movie_media.deleteMany({ where: { movie_id: movie.id } });
    await prisma.movie_media.create({
      data: {
        id: stableUuid(`imperial-demo:${definition.slug}:poster`),
        movie_id: movie.id,
        media_type: posterType.id,
        media_url: definition.poster,
        title: `Pôster de ${definition.title}`,
        description: 'Pôster publicado no site oficial do Grupo Imperial.',
        active: true,
      },
    });

    const actorType = await prisma.cast_types.upsert({
      where: { company_id_name: { company_id: companyId, name: 'Elenco' } },
      update: { description: 'Elenco principal e vozes' },
      create: { company_id: companyId, name: 'Elenco', description: 'Elenco principal e vozes' },
    });
    const directorType = await prisma.cast_types.upsert({
      where: { company_id_name: { company_id: companyId, name: 'Direção' } },
      update: { description: 'Diretores e codiretores' },
      create: { company_id: companyId, name: 'Direção', description: 'Diretores e codiretores' },
    });
    await prisma.movie_cast.deleteMany({ where: { movie_id: movie.id } });
    const credits = [
      ...definition.directors.map((artist_name, credit_order) => ({ typeId: directorType.id, artist_name, character_name: null, credit_order })),
      ...definition.cast.map(([artist_name, character_name], credit_order) => ({ typeId: actorType.id, artist_name, character_name, credit_order })),
    ];
    await prisma.movie_cast.createMany({
      data: credits.map((credit) => ({
        id: stableUuid(`imperial-demo:${definition.slug}:${credit.typeId}:${credit.artist_name}`),
        movie_id: movie.id,
        cast_type: credit.typeId,
        artist_name: credit.artist_name,
        character_name: credit.character_name,
        credit_order: credit.credit_order,
        active: true,
      })),
    });

    for (const category of categories) {
      await prisma.movies_on_categories.upsert({
        where: { movie_id_category_id: { movie_id: movie.id, category_id: category.id } },
        update: { age_ratingsId: rating.id },
        create: { movie_id: movie.id, category_id: category.id, age_ratingsId: rating.id },
      });
    }
  }
  return movieIds;
}

async function ensureLocations(companyId: string, seatTypeId: string) {
  const created = [];
  for (const definition of CINEMAS) {
    const complex = await prisma.cinema_complexes.upsert({
      where: { code: definition.code },
      update: {
        company_id: companyId,
        name: definition.name,
        slug: slugify(definition.name),
        address: definition.address,
        city: definition.city,
        city_slug: definition.citySlug,
        state: 'BA',
        timezone: 'America/Bahia',
        ibge_municipality_code: definition.ibgeCode,
        active: true,
      },
      create: {
        company_id: companyId,
        name: definition.name,
        slug: slugify(definition.name),
        code: definition.code,
        address: definition.address,
        city: definition.city,
        city_slug: definition.citySlug,
        state: 'BA',
        timezone: 'America/Bahia',
        ibge_municipality_code: definition.ibgeCode,
        active: true,
      },
    });
    const rooms = [];
    for (let roomIndex = 0; roomIndex < definition.roomCount; roomIndex += 1) {
      const roomNumber = String(roomIndex + 1).padStart(2, '0');
      const room = await prisma.rooms.upsert({
        where: { cinema_complex_id_room_number: { cinema_complex_id: complex.id, room_number: roomNumber } },
        update: {
          name: `Sala ${roomIndex + 1}`,
          capacity: definition.capacity,
          active: true,
          total_rows: definition.rows,
          total_columns: definition.columns,
        },
        create: {
          cinema_complex_id: complex.id,
          room_number: roomNumber,
          name: `Sala ${roomIndex + 1}`,
          capacity: definition.capacity,
          active: true,
          total_rows: definition.rows,
          total_columns: definition.columns,
        },
      });

      const seatRows = [];
      for (let rowIndex = 0; rowIndex < definition.rows; rowIndex += 1) {
        const rowCode = String.fromCharCode(65 + rowIndex);
        for (let column = 1; column <= definition.columns; column += 1) {
          const seatCode = `${rowCode}${column}`;
          seatRows.push({
            room_id: room.id,
            seat_code: seatCode,
            row_code: rowCode,
            column_number: column,
            active: true,
            accessible: rowCode === 'A' && column <= 2,
            seat_type: seatTypeId,
          });
        }
      }
      await prisma.seats.createMany({ data: seatRows, skipDuplicates: true });
      rooms.push(room);
    }
    created.push({ ...definition, complexId: complex.id, roomIds: rooms.map((room) => room.id) });
  }
  return created;
}

async function ensureShowtimes(locations: Awaited<ReturnType<typeof ensureLocations>>, movieIds: Map<string, string>, operations: Awaited<ReturnType<typeof ensureOperationLookups>>) {
  const showtimeRows = [];
  const sessionSeatRows = [];
  for (const location of locations) {
    const seatsByRoom = new Map<string, { id: string; seat_code: string }[]>();
    for (const roomId of location.roomIds) {
      const seats = await prisma.seats.findMany({
        where: { room_id: roomId, active: true },
        select: { id: true, seat_code: true },
        orderBy: [{ row_code: 'asc' }, { column_number: 'asc' }],
      });
      seatsByRoom.set(roomId, seats);
    }

    for (const slot of location.showtimes) {
      const roomId = location.roomIds[slot.room - 1];
      if (!roomId) throw new Error(`Sala ${slot.room} não encontrada em ${location.name}.`);
      for (const templateDate of slot.dates) {
        const dateKey = mapTemplateDateToProgramDate(templateDate);
        if (!dateKey) continue;
        const seats = seatsByRoom.get(roomId) ?? [];
        const movieId = movieIds.get(slot.movie);
        const projectionId = operations.projectionIds.get(slot.projection);
        const audioId = operations.audioIds.get(slot.audio);
        const languageId = operations.languageIds.get(slot.audio);
        if (!movieId || !projectionId || !audioId || !languageId) {
          throw new Error(`Dados de demonstração ausentes para ${location.name} em ${slot.movie}.`);
        }

        const start = new Date(`${dateKey}T${String(slot.hour).padStart(2, '0')}:${String(slot.minute).padStart(2, '0')}:00-03:00`);
        const end = new Date(start);
        const movieDuration = MOVIES.find((movie) => movie.slug === slot.movie)?.duration ?? 150;
        end.setMinutes(end.getMinutes() + movieDuration);
        const showtimeId = stableUuid(`${DEMO_TENANT.slug}:${location.code}:${slot.movie}:${dateKey}:${slot.hour}:${slot.minute}:${slot.projection}`);
        const availableSeats = Math.max(seats.length - 5, 0);
        showtimeRows.push({
          id: showtimeId,
          cinema_complex_id: location.complexId,
          room_id: roomId,
          movie_id: movieId,
          projection_type: projectionId,
          audio_type: audioId,
          session_language: languageId,
          status: operations.statusId,
          start_time: start,
          end_time: end,
          base_ticket_price: slot.price,
          available_seats: availableSeats,
          sold_seats: Math.min(3, seats.length),
          blocked_seats: Math.min(2, Math.max(seats.length - 3, 0)),
        });

        const sessionSeats = [];
        for (let index = 0; index < seats.length; index += 1) {
          const status = index < 3 ? 'Vendido' : index < 5 ? 'Bloqueado' : 'Disponível';
          const statusId = operations.seatStatusIds.get(status);
          if (!statusId) throw new Error(`Status de assento ausente: ${status}`);
          sessionSeats.push({
            showtime_id: showtimeId,
            seat_id: seats[index].id,
            status: statusId,
            sale_id: null,
            reservation_uuid: null,
            reservation_date: null,
            expiration_date: null,
          });
        }
        sessionSeatRows.push(...sessionSeats);
      }
    }
  }
  await prisma.showtime_schedule.createMany({ data: showtimeRows, skipDuplicates: true });
  for (let index = 0; index < sessionSeatRows.length; index += 500) {
    await prisma.session_seat_status.createMany({
      data: sessionSeatRows.slice(index, index + 500),
      skipDuplicates: true,
    });
  }
  return showtimeRows.length;
}

async function clearPreviousDemoWeek(locations: Awaited<ReturnType<typeof ensureLocations>>) {
  const cinemaIds = locations.map((location) => location.complexId);
  const programEndDate = addCalendarDays(PROGRAM_DATES[6], 1);
  await prisma.showtime_schedule.deleteMany({
    where: {
      cinema_complex_id: { in: cinemaIds },
      start_time: {
        gte: new Date(`${PROGRAM_DATES[0]}T00:00:00-03:00`),
        lt: new Date(`${programEndDate}T00:00:00-03:00`),
      },
    },
  });
}

async function removeObsoleteRooms(locations: Awaited<ReturnType<typeof ensureLocations>>) {
  for (const location of locations) {
    const keepNumbers = Array.from({ length: location.roomCount }, (_, index) => String(index + 1).padStart(2, '0'));
    await prisma.rooms.deleteMany({
      where: {
        cinema_complex_id: location.complexId,
        room_number: { notIn: keepNumbers },
      },
    });
  }
}

async function main() {
  const company = await ensureCompany();
  const operations = await ensureOperationLookups(company.id);
  const movies = await ensureMovies(company.id, operations.distributorId);
  const locations = await ensureLocations(company.id, operations.seatTypeId);
  await clearPreviousDemoWeek(locations);
  await removeObsoleteRooms(locations);
  const showtimes = await ensureShowtimes(locations, movies, operations);

  console.log('Seed demonstrativo da Imperial concluído.');
  console.log(JSON.stringify({
    tenantSlug: DEMO_TENANT.slug,
    cities: [...new Set(locations.map((location) => location.city))],
    cinemas: locations.map((location) => location.name),
    movies: MOVIES.map((movie) => movie.title),
    showtimes,
    simulatedPricesAndSeatStatuses: true,
    scheduleDates: PROGRAM_DATES,
    programmingBasedOnResearchReport: true,
    inferredRoomAssignments: true,
  }, null, 2));
}

main()
  .catch((error) => {
    console.error('Falha ao criar o seed demonstrativo da Imperial:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
