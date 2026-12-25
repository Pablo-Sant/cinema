import { PrismaService } from 'src/prisma/prisma.service';
import { MovieRepository } from './movie.repository';

describe('MovieRepository.findInTheatersByCompany', () => {
  const cinemaComplexesFindMany = jest.fn();
  const showtimesFindMany = jest.fn();
  const moviesFindMany = jest.fn();
  const prisma = {
    cinema_complexes: { findMany: cinemaComplexesFindMany },
    showtime_schedule: { findMany: showtimesFindMany },
    movies: { findMany: moviesFindMany },
  } as unknown as PrismaService;
  const repository = new MovieRepository(
    prisma,
    {} as never,
    {} as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('filters open future showtimes by tenant and city, then groups them by active movie', async () => {
    cinemaComplexesFindMany.mockResolvedValue([
      { id: 'cinema-feira', city: 'Feira de Santana', city_slug: null },
      { id: 'cinema-salvador', city: 'Salvador', city_slug: 'salvador' },
    ]);
    const showtime = {
      id: 'showtime-1',
      movie_id: 'movie-1',
      cinema_complex_id: 'cinema-feira',
      start_time: new Date(Date.now() + 60 * 60 * 1000),
      base_ticket_price: 30,
    };
    showtimesFindMany.mockResolvedValue([showtime]);
    moviesFindMany.mockResolvedValue([{ id: 'movie-1', brazil_title: 'Filme 1' }]);

    const result = await repository.findInTheatersByCompany(
      'company-1',
      'feira-de-santana',
    );

    expect(cinemaComplexesFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { company_id: 'company-1', active: true },
      }),
    );
    expect(showtimesFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          cinema_complex_id: { in: ['cinema-feira'] },
          start_time: { gte: expect.any(Date) },
          available_seats: { gt: 0 },
          session_status: { name: 'Aberta para Vendas' },
        }),
      }),
    );
    expect(moviesFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          company_id: 'company-1',
          active: true,
          id: { in: ['movie-1'] },
        },
        include: expect.objectContaining({
          movie_media: expect.objectContaining({
            where: { active: true },
            include: { media_types: true },
          }),
          movie_cast: expect.objectContaining({
            where: { active: true },
            include: { cast_types: true },
          }),
        }),
      }),
    );
    expect(result).toEqual([
      {
        movie: { id: 'movie-1', brazil_title: 'Filme 1' },
        showtimes: [showtime],
      },
    ]);
  });

  it('returns an empty list without querying sessions when the city has no active cinema', async () => {
    cinemaComplexesFindMany.mockResolvedValue([
      { id: 'cinema-salvador', city: 'Salvador', city_slug: 'salvador' },
    ]);

    const result = await repository.findInTheatersByCompany(
      'company-1',
      'feira-de-santana',
    );

    expect(result).toEqual([]);
    expect(showtimesFindMany).not.toHaveBeenCalled();
    expect(moviesFindMany).not.toHaveBeenCalled();
  });
});
