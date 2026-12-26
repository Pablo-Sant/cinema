import { NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { MovieRepository } from 'src/modules/catalog/movies/repositories/movie.repository';
import { ProductRepository } from 'src/modules/catalog/products/repositories/product.repository';
import { CinemaComplexesRepository } from 'src/modules/operations/cinema-complexes/repositories/cinema-complexes.repository';
import { SeatsRepository } from 'src/modules/operations/seats/repositories/seats.repository';
import { SessionSeatStatusRepository } from 'src/modules/operations/session_seat_status/repositories/session-seat-status.repository';
import { ShowtimesRepository } from 'src/modules/operations/showtime_schedule/repositories/showtime.repository';
import { PublicService } from './public.service';

describe('PublicService', () => {
  let service: PublicService;
  let prisma: jest.Mocked<PrismaService>;
  let cinemaComplexesRepository: jest.Mocked<CinemaComplexesRepository>;
  let showtimesRepository: jest.Mocked<ShowtimesRepository>;
  let moviesRepository: jest.Mocked<MovieRepository>;
  let productsRepository: jest.Mocked<ProductRepository>;
  let seatsRepository: jest.Mocked<SeatsRepository>;
  let sessionSeatStatusRepository: jest.Mocked<SessionSeatStatusRepository>;
  let companiesFindUnique: jest.Mock;
  let companiesFindFirst: jest.Mock;
  let productPricesFindFirst: jest.Mock;
  let salesFindFirst: jest.Mock;

  beforeEach(() => {
    companiesFindUnique = jest.fn();
    companiesFindFirst = jest.fn();
    productPricesFindFirst = jest.fn();
    salesFindFirst = jest.fn();

    prisma = {
      companies: {
        findMany: jest.fn(),
        findUnique: companiesFindUnique,
        findFirst: companiesFindFirst,
      },
      showtime_schedule: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
      },
      movies: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
      },
      product_prices: { findFirst: productPricesFindFirst },
      ticket_types: { findMany: jest.fn() },
      payment_methods: { findMany: jest.fn() },
      sales: { findFirst: salesFindFirst },
      cinema_complexes: { findMany: jest.fn() },
      products: { findMany: jest.fn() },
    } as unknown as jest.Mocked<PrismaService>;

    cinemaComplexesRepository = {
      findAllByCompany: jest.fn(),
    } as unknown as jest.Mocked<CinemaComplexesRepository>;

    showtimesRepository = {
      findAll: jest.fn(),
      findById: jest.fn(),
    } as unknown as jest.Mocked<ShowtimesRepository>;

    moviesRepository = {
      findById: jest.fn(),
      findByIds: jest.fn(),
    } as unknown as jest.Mocked<MovieRepository>;

    productsRepository = {
      findAll: jest.fn(),
    } as unknown as jest.Mocked<ProductRepository>;

    seatsRepository = {
      findByRoomId: jest.fn(),
    } as unknown as jest.Mocked<SeatsRepository>;

    sessionSeatStatusRepository = {
      findByShowtimeId: jest.fn(),
    } as unknown as jest.Mocked<SessionSeatStatusRepository>;

    service = new PublicService(
      prisma,
      cinemaComplexesRepository,
      showtimesRepository,
      moviesRepository,
      productsRepository,
      seatsRepository,
      sessionSeatStatusRepository,
    );
  });

  it('should return only active complexes in getComplexesByCompany', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'c1', name: 'Complexo A', city: 'Salvador', active: true },
      { id: 'c2', name: 'Complexo B', active: false },
    ] as never);

    const result = await service.getComplexesByCompany('company-1');

    expect(result).toEqual([
      expect.objectContaining({
        id: 'c1',
        active: true,
        name: 'Complexo A',
        slug: 'complexo-a-c1',
        city_slug: 'salvador',
      }),
    ]);
  });

  it('should throw when company by slug is missing or inactive', async () => {
    companiesFindUnique.mockResolvedValue(null);
    await expect(service.getCompanyBySlug('tenant-a')).rejects.toThrow(
      NotFoundException,
    );

    companiesFindUnique.mockResolvedValue({ active: false, suspended: false });
    await expect(service.getCompanyBySlug('tenant-b')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should resolve tenant from configured subdomain host', async () => {
    const previousBaseDomain = process.env.TENANT_BASE_DOMAIN;
    process.env.TENANT_BASE_DOMAIN = 'frame24.com';
    companiesFindFirst.mockResolvedValue({
      id: 'company-a',
      corporate_name: 'Empresa A',
      trade_name: 'Empresa A',
      tenant_slug: 'empresa-a',
      website: 'https://empresa-a.frame24.com',
      logo_url: null,
      active: true,
      suspended: false,
    });

    const result = await service.resolveTenant({
      host: 'empresa-a.frame24.com',
      path: '/',
    });

    expect(companiesFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          OR: expect.arrayContaining([
            expect.objectContaining({ tenant_slug: 'empresa-a' }),
          ]),
        }),
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        company_id: 'company-a',
        tenant_slug: 'empresa-a',
      }),
    );
    process.env.TENANT_BASE_DOMAIN = previousBaseDomain;
  });

  it('should return empty list when company has no active movie showtimes', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'cx-1', active: true },
    ] as never);
    showtimesRepository.findAll.mockResolvedValue([] as never);

    const result = await service.getMoviesByCompany('company-1');

    expect(prisma.movies.findMany).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  it('should fetch unique movies from active showtimes', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'cx-1', active: true },
    ] as never);
    showtimesRepository.findAll.mockResolvedValue([
      { movie_id: 'm1', base_ticket_price: 20, start_time: new Date() },
      { movie_id: 'm1', base_ticket_price: 25, start_time: new Date() },
      { movie_id: 'm2', base_ticket_price: 30, start_time: new Date() },
    ] as never);
    (prisma.movies.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'm1',
        slug: 'movie-1',
        brazil_title: 'Filme 1',
        original_title: 'Movie 1',
        age_rating: null,
        movie_media: [],
        category_links: [],
        movie_cast: [],
      },
      {
        id: 'm2',
        slug: 'movie-2',
        brazil_title: 'Filme 2',
        original_title: 'Movie 2',
        age_rating: null,
        movie_media: [],
        category_links: [],
        movie_cast: [],
      },
    ] as never);

    const result = await service.getMoviesByCompany('company-1');

    expect(prisma.movies.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: { in: ['m1', 'm2'] },
          company_id: 'company-1',
          active: true,
        }),
      }),
    );
    expect(result).toEqual([
      expect.objectContaining({ id: 'm1', title: 'Filme 1' }),
      expect.objectContaining({ id: 'm2', title: 'Filme 2' }),
    ]);
  });

  it('should list upcoming city movies without scheduled showtimes', async () => {
    (prisma.cinema_complexes.findMany as jest.Mock).mockResolvedValue([
      { id: 'cx-1', city_slug: 'salvador', active: true },
    ]);
    (prisma.movies.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'm-upcoming',
        slug: 'filme-futuro',
        brazil_title: 'Filme Futuro',
        original_title: 'Future Film',
        worldwide_release_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        age_rating: null,
        movie_media: [],
        category_links: [],
        movie_cast: [],
      },
    ] as never);

    const result = await service.getMoviesByCity('company-1', 'salvador', {
      status: 'em-breve',
    });

    expect(prisma.showtime_schedule.findMany).not.toHaveBeenCalled();
    expect(result).toEqual([
      expect.objectContaining({
        id: 'm-upcoming',
        session_count: 0,
        city_slugs: ['salvador'],
      }),
    ]);
  });

  it('should return details for an upcoming movie without sessions', async () => {
    const upcomingMovie = {
      id: 'm-upcoming',
      slug: 'filme-futuro',
      brazil_title: 'Filme Futuro',
      original_title: 'Future Film',
      worldwide_release_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      age_rating: null,
      movie_media: [],
      category_links: [],
      movie_cast: [],
    };
    (prisma.cinema_complexes.findMany as jest.Mock).mockResolvedValue([
      { id: 'cx-1', city_slug: 'salvador', timezone: 'America/Bahia' },
    ]);
    (prisma.movies.findFirst as jest.Mock)
      .mockResolvedValueOnce(upcomingMovie)
      .mockResolvedValueOnce({ id: 'm-upcoming' });
    (prisma.showtime_schedule.findMany as jest.Mock).mockResolvedValue([]);

    const result = await service.getMovieBySlugForCity(
      'company-1',
      'salvador',
      'filme-futuro',
    );

    expect(result).toEqual(
      expect.objectContaining({
        id: 'm-upcoming',
        title: 'Filme Futuro',
        showtimes: [],
      }),
    );
  });

  it('should include session count, next session, and starting price in movie details', async () => {
    const movie = {
      id: 'm1',
      slug: 'filme-1',
      brazil_title: 'Filme 1',
      original_title: 'Movie 1',
      age_rating: null,
      movie_media: [],
      category_links: [],
      movie_cast: [],
    };
    const startTime = new Date(Date.now() + 60 * 60 * 1000);
    (prisma.cinema_complexes.findMany as jest.Mock).mockResolvedValue([
      { id: 'cx-1', city_slug: 'salvador', active: true },
    ]);
    (prisma.movies.findFirst as jest.Mock)
      .mockResolvedValueOnce(movie)
      .mockResolvedValueOnce({ id: 'm1' });
    (prisma.showtime_schedule.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'show-1',
        movie_id: 'm1',
        cinema_complex_id: 'cx-1',
        start_time: startTime,
        end_time: new Date(startTime.getTime() + 2 * 60 * 60 * 1000),
        base_ticket_price: 30,
        available_seats: 24,
        sold_seats: 0,
        blocked_seats: 0,
        cinema_complexes: {
          id: 'cx-1',
          name: 'Cinema 1',
          slug: null,
          address: null,
          city: 'Salvador',
          city_slug: 'salvador',
          state: 'BA',
          timezone: 'America/Bahia',
          active: true,
        },
        rooms: null,
        projection_types: null,
        audio_types: null,
        session_languages: null,
        session_status: { id: 'status-1', name: 'Aberta para Vendas' },
      },
    ] as never);

    const result = await service.getMovieBySlugForCity(
      'company-1',
      'salvador',
      'filme-1',
    );

    expect(result).toEqual(
      expect.objectContaining({
        price_from: 30,
        session_count: 1,
        next_session: startTime.toISOString(),
        showtimes: [expect.objectContaining({ id: 'show-1', price_from: 30 })],
      }),
    );
  });

  it('does not allow a public showtime query to escape its tenant complex list', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'company-cinema-1', active: true },
    ] as never);

    const result = await service.getShowtimesByCompanyPaginated('company-1', {
      complexId: 'another-company-cinema',
    });

    expect(result).toEqual({
      items: [],
      page: 1,
      limit: 50,
      total: 0,
      total_pages: 1,
    });
    expect(prisma.showtime_schedule.findMany).not.toHaveBeenCalled();
  });

  it('should return priced products only when complexId is provided', async () => {
    productsRepository.findAll.mockResolvedValue([
      { id: 'p1' },
      { id: 'p2' },
    ] as never);
    productPricesFindFirst
      .mockResolvedValueOnce({ sale_price: 10 } as never)
      .mockResolvedValueOnce(null as never);

    const result = await service.getProductsByCompany('company-1', 'complex-1');

    expect(result).toEqual([{ id: 'p1', price: 10 }]);
  });

  it('should throw not found when sale details are absent', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'cx-1', active: true },
    ] as never);
    salesFindFirst.mockResolvedValue(null);

    await expect(
      service.getSaleDetails('company-1', 'PUB-123'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should list future showtimes with movie enrichments', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'cx-1' },
    ] as never);
    const future = new Date(Date.now() + 60 * 60 * 1000);
    const futureEnd = new Date(future.getTime() + 120 * 60 * 1000);
    (prisma.showtime_schedule.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'show-1',
        movie_id: 'm1',
        start_time: future,
        end_time: futureEnd,
        cinema_complexes: { id: 'cx-1', name: 'Complexo', address: 'Rua A' },
        rooms: { id: 'room-1', name: 'Sala 1', room_number: 1 },
        projection_types: { id: 'p1', name: '2D' },
        audio_types: { id: 'a1', name: 'Dublado' },
        session_languages: { id: 'l1', name: 'PT-BR' },
        session_status: { id: 'ss1', name: 'Aberta para Vendas' },
      },
    ] as never);
    (prisma.showtime_schedule.count as jest.Mock).mockResolvedValue(1);
    (prisma.movies.findMany as jest.Mock).mockResolvedValue([
      {
        id: 'm1',
        brazil_title: 'Filme 1',
        original_title: 'Movie 1',
        duration_minutes: 120,
        age_rating: { code: '14' },
        movie_media: [{ media_url: 'poster.jpg' }],
      },
    ] as never);

    const result = await service.getShowtimesByCompany('company-1');

    expect(result).toHaveLength(1);
    expect(result[0].movie).toEqual(
      expect.objectContaining({
        id: 'm1',
        title: 'Filme 1',
        poster_url: 'poster.jpg',
      }),
    );
  });

  it('should throw not found when showtime is absent in seat map', async () => {
    showtimesRepository.findById.mockResolvedValue(null as never);

    await expect(service.getShowtimeSeatsMap('show-404')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('should assemble seat map details for a showtime', async () => {
    showtimesRepository.findById.mockResolvedValue({
      id: 'show-1',
      room_id: 'room-1',
      available_seats: 10,
      sold_seats: 5,
      base_ticket_price: 25,
    } as never);
    seatsRepository.findByRoomId.mockResolvedValue([
      {
        id: 'seat-1',
        seat_code: 'A1',
        row_code: 'A',
        column_number: 1,
        accessible: false,
        seat_types: { name: 'Padrão', additional_value: 0 },
      },
    ] as never);
    sessionSeatStatusRepository.findByShowtimeId.mockResolvedValue([
      {
        seat_id: 'seat-1',
        sale_id: null,
        reservation_uuid: 'res-1',
        expiration_date: new Date(Date.now() + 60000),
        seat_status: { name: 'Reservado' },
      },
    ] as never);
    (prisma.showtime_schedule.findUnique as jest.Mock).mockResolvedValue({
      id: 'show-1',
      movie_id: 'm1',
      start_time: new Date(),
      cinema_complexes: { id: 'cx-1', name: 'Complexo' },
      rooms: { name: 'Sala 1' },
    } as never);
    (prisma.movies.findUnique as jest.Mock).mockResolvedValue({
      brazil_title: 'Filme 1',
      original_title: 'Movie 1',
      movie_media: [{ media_url: 'poster.jpg' }],
    } as never);

    const result = await service.getShowtimeSeatsMap('show-1');

    expect(result.seats).toHaveLength(1);
    expect(result.seats[0]).toEqual(
      expect.objectContaining({
        seat_code: 'A1',
        status: 'Reservado',
        reserved: true,
      }),
    );
    expect(result.movie).toEqual(
      expect.objectContaining({ title: 'Filme 1', poster_url: 'poster.jpg' }),
    );
  });

  it('should report expired seat holds as available in the public map', async () => {
    showtimesRepository.findById.mockResolvedValue({
      id: 'show-1',
      room_id: 'room-1',
      available_seats: 10,
      sold_seats: 0,
      base_ticket_price: 25,
    } as never);
    seatsRepository.findByRoomId.mockResolvedValue([
      {
        id: 'seat-1',
        seat_code: 'A1',
        row_code: 'A',
        column_number: 1,
        active: true,
        accessible: false,
        seat_types: { name: 'Padrão', additional_value: 0 },
      },
    ] as never);
    sessionSeatStatusRepository.findByShowtimeId.mockResolvedValue([
      {
        seat_id: 'seat-1',
        sale_id: null,
        reservation_uuid: 'expired-reservation',
        expiration_date: new Date(Date.now() - 60_000),
        seat_status: { name: 'Reservado' },
      },
    ] as never);
    (prisma.showtime_schedule.findUnique as jest.Mock).mockResolvedValue({
      id: 'show-1',
      movie_id: 'm1',
      start_time: new Date(Date.now() + 60_000),
      cinema_complexes: { id: 'cx-1', name: 'Complexo' },
      rooms: { name: 'Sala 1' },
    } as never);
    (prisma.movies.findUnique as jest.Mock).mockResolvedValue(null);

    const result = await service.getShowtimeSeatsMap('show-1');

    expect(result.seats[0]).toEqual(
      expect.objectContaining({ status: 'Disponível', reserved: false }),
    );
  });

  it('should return detailed sale payload when sale exists', async () => {
    cinemaComplexesRepository.findAllByCompany.mockResolvedValue([
      { id: 'cx-1' },
    ] as never);
    salesFindFirst.mockResolvedValue({
      id: 'sale-1',
      tickets: [{ showtime_id: 'show-1', ticket_types: { name: 'Inteira' } }],
      concession_sales: [
        {
          concession_sale_items: [{ item_type: 'PRODUCT', item_id: 'prod-1' }],
        },
      ],
    } as never);
    (prisma.showtime_schedule.findUnique as jest.Mock).mockResolvedValue({
      id: 'show-1',
      movie_id: 'm1',
      rooms: { name: 'Sala 1' },
      cinema_complexes: { name: 'Complexo' },
    } as never);
    (prisma.movies.findUnique as jest.Mock).mockResolvedValue({
      id: 'm1',
      brazil_title: 'Filme 1',
    } as never);
    (prisma.products.findMany as jest.Mock).mockResolvedValue([
      { id: 'prod-1', name: 'Pipoca' },
    ] as never);

    const result = await service.getSaleDetails('company-1', 'PUB-1');

    expect(result.id).toBe('sale-1');
    expect(result.products_details).toEqual([{ id: 'prod-1', name: 'Pipoca' }]);
  });
});
