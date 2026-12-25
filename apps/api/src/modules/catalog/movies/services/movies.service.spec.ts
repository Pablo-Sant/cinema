import { ForbiddenException } from '@nestjs/common';
import { TenantContextService } from 'src/common/services/tenant-context.service';
import { SupplierRepository } from 'src/modules/inventory/suppliers/repositories/supplier.repository';
import { MovieRepository } from '../repositories/movie.repository';
import { MoviesService } from './movies.service';

describe('MoviesService', () => {
  const repository = {
    findByCompanyLite: jest.fn(),
    findInTheatersByCompany: jest.fn(),
    findCastTypes: jest.fn(),
    findMediaTypes: jest.fn(),
    findAgeRatings: jest.fn(),
  } as unknown as jest.Mocked<MovieRepository>;

  const suppliers = {
    findById: jest.fn(),
  } as unknown as jest.Mocked<SupplierRepository>;

  const cls = {
    getCompanyId: jest.fn(),
    getUserId: jest.fn(),
    getRequiredUserId: jest.fn(),
    getCustomerId: jest.fn(),
    getSessionContext: jest.fn(),
  } as unknown as jest.Mocked<TenantContextService>;

  const service = new MoviesService(repository, suppliers, cls);

  beforeEach(() => {
    jest.clearAllMocks();
    cls.getCompanyId.mockReturnValue('company-123');
  });

  it('deve listar filmes da empresa do contexto', async () => {
    repository.findByCompanyLite.mockResolvedValue([{ id: 'movie-1' }] as any);

    const result = await service.findAll();

    expect(repository.findByCompanyLite).toHaveBeenCalledWith('company-123');
    expect(result).toEqual([{ id: 'movie-1' }]);
  });

  it('deve listar apenas filmes com sessoes futuras e mapear seus dados para consulta', async () => {
    const startTime = new Date(Date.now() + 60 * 60 * 1000);
    repository.findInTheatersByCompany.mockResolvedValue([
      {
        movie: {
          id: 'movie-1',
          slug: 'filme-1',
          original_title: 'Movie 1',
          brazil_title: 'Filme 1',
          synopsis: 'Sinopse',
          short_synopsis: 'Resumo',
          vote_average: 7.8,
          vote_count: 342,
          duration_minutes: 110,
          worldwide_release_date: new Date('2026-01-01T00:00:00.000Z'),
          tmdb_poster_path: null,
          age_rating: { code: '12' },
          category_links: [{ category: { name: 'Aventura' } }],
          movie_media: [
            {
              media_url: 'https://example.com/poster.jpg',
              media_types: { name: 'Poster' },
            },
          ],
          movie_cast: [{ artist_name: 'Atriz 1' }],
        },
        showtimes: [
          {
            id: 'showtime-1',
            start_time: startTime,
            end_time: new Date(startTime.getTime() + 2 * 60 * 60 * 1000),
            base_ticket_price: 30,
            available_seats: 24,
            sold_seats: 2,
            blocked_seats: 1,
            cinema_complexes: {
              id: 'cinema-1',
              name: 'Cinema 1',
              slug: 'cinema-1',
              city: 'Feira de Santana',
              city_slug: 'feira-de-santana',
              state: 'BA',
              timezone: 'America/Bahia',
            },
            rooms: { id: 'room-1', name: 'Sala 1', room_number: '1' },
            projection_types: { name: '2D' },
            audio_types: { name: 'Dublado' },
            session_languages: { name: 'Português' },
            session_status: { name: 'Aberta para Vendas' },
          },
        ],
      },
    ] as any);

    const result = await service.findInTheaters('feira-de-santana');

    expect(repository.findInTheatersByCompany).toHaveBeenCalledWith(
      'company-123',
      'feira-de-santana',
    );
    expect(result).toEqual([
      expect.objectContaining({
        id: 'movie-1',
        title: 'Filme 1',
        synopsis: 'Sinopse',
        rating: 7.8,
        vote_average: 7.8,
        vote_count: 342,
        movie_media: [
          expect.objectContaining({ media_url: 'https://example.com/poster.jpg' }),
        ],
        movie_cast: [expect.objectContaining({ artist_name: 'Atriz 1' })],
        price_from: 30,
        session_count: 1,
        next_session: startTime.toISOString(),
        city_slugs: ['feira-de-santana'],
        showtimes: [
          expect.objectContaining({
            id: 'showtime-1',
            price_from: 30,
            available_seats: 24,
            time: expect.any(String),
          }),
        ],
      }),
    ]);
  });

  it('deve buscar catálogos auxiliares usando company_id do contexto', async () => {
    repository.findCastTypes.mockResolvedValue([{ id: 'cast-1' }] as any);
    repository.findMediaTypes.mockResolvedValue([{ id: 'media-1' }] as any);
    repository.findAgeRatings.mockResolvedValue([{ id: 'age-1' }] as any);

    await service.getCastTypes();
    await service.getMediaTypes();
    await service.getAgeRatings();

    expect(repository.findCastTypes).toHaveBeenCalledWith('company-123');
    expect(repository.findMediaTypes).toHaveBeenCalledWith('company-123');
    expect(repository.findAgeRatings).toHaveBeenCalledWith('company-123');
  });

  it('deve lançar erro quando company_id não existe no contexto', async () => {
    cls.getCompanyId.mockImplementation(() => {
      throw new ForbiddenException('Contexto da empresa não encontrado.');
    });

    await expect(service.findAll()).rejects.toBeInstanceOf(ForbiddenException);
  });
});
