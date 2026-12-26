import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantContextService } from 'src/common/services/tenant-context.service';
import { Prisma } from '@repo/db';
import { MovieRepository } from '../repositories/movie.repository';
import { CreateMovieDto } from '../dto/create-movie.dto';
import { UpdateMovieDto } from '../dto/update-movie.dto';
import { SupplierRepository } from 'src/modules/inventory/suppliers/repositories/supplier.repository';

@Injectable()
export class MoviesService {
  constructor(
    private readonly repository: MovieRepository,
    private readonly suppliers: SupplierRepository,
    private readonly tenantContext: TenantContextService,
  ) {}

  private async validateDistributor(
    distributorId: string,
    companyId: string,
  ): Promise<void> {
    const supplier = await this.suppliers.findById(distributorId);
    if (!supplier) throw new NotFoundException('Distribuidor não encontrado.');
    if (supplier.company_id !== companyId) {
      throw new BadRequestException('Distribuidor de outra empresa.');
    }
    if (!supplier.active || !supplier.is_film_distributor) {
      throw new BadRequestException('Distribuidor inativo ou inválido.');
    }
  }

  async create(dto: CreateMovieDto) {
    const companyId = this.tenantContext.getCompanyId();
    await this.validateDistributor(dto.distributor_id, companyId);

    const slug = await this.repository.uniqueSlugForTitle(
      dto.original_title,
      companyId,
    );

    const data: Prisma.moviesCreateInput = {
      company_id: companyId,
      distributor_id: dto.distributor_id,
      original_title: dto.original_title,
      brazil_title: dto.brazil_title,
      duration_minutes: dto.duration_minutes,
      country_of_origin: dto.country_of_origin,
      production_year: dto.production_year,
      national: dto.national ?? false,
      synopsis: dto.synopsis,
      short_synopsis: dto.short_synopsis,
      website: dto.website,
      original_language: dto.original_language,
      worldwide_release_date: dto.worldwide_release_date
        ? new Date(dto.worldwide_release_date)
        : undefined,
      slug,
      ...(dto.age_rating && {
        age_rating: { connect: { id: dto.age_rating } },
      }),
      category_links: dto.category_ids
        ? {
            create: dto.category_ids.map((id) => ({
              category: { connect: { id } },
            })),
          }
        : undefined,
      active: true,
    };

    const created = await this.repository.create(data);

    if (Array.isArray(dto.cast) && dto.cast.length > 0) {
      await this.repository.replaceCast(created.id, dto.cast);
    }
    if (Array.isArray(dto.media) && dto.media.length > 0) {
      await this.repository.replaceMedia(created.id, dto.media);
    }

    return this.repository.findByIdLite(created.id);
  }

  async findAll() {
    const companyId = this.tenantContext.getCompanyId();
    return this.repository.findByCompanyLite(companyId);
  }

  async findInTheaters(citySlug?: string) {
    const companyId = this.tenantContext.getCompanyId();
    const entries = await this.repository.findInTheatersByCompany(
      companyId,
      citySlug?.trim() || undefined,
    );

    return entries.map(({ movie, showtimes }) => {
      const mappedShowtimes = showtimes.map((showtime) => {
        const timezone = showtime.cinema_complexes.timezone || 'America/Bahia';
        return {
          id: showtime.id,
          start_time: showtime.start_time.toISOString(),
          end_time: showtime.end_time.toISOString(),
          date: new Intl.DateTimeFormat('en-CA', {
            timeZone: timezone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
          }).format(showtime.start_time),
          time: new Intl.DateTimeFormat('pt-BR', {
            timeZone: timezone,
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(showtime.start_time),
          cinema: {
            id: showtime.cinema_complexes.id,
            name: showtime.cinema_complexes.name,
            slug: showtime.cinema_complexes.slug,
            city: showtime.cinema_complexes.city,
            city_slug:
              showtime.cinema_complexes.city_slug ||
              this.slugifyCity(showtime.cinema_complexes.city || ''),
            state: showtime.cinema_complexes.state,
            timezone,
          },
          room: showtime.rooms,
          format: showtime.projection_types?.name || null,
          audio: showtime.audio_types?.name || null,
          language: showtime.session_languages?.name || null,
          status: showtime.session_status?.name || null,
          price_from: Number(showtime.base_ticket_price),
          available_seats: showtime.available_seats || 0,
          sold_seats: showtime.sold_seats || 0,
          blocked_seats: showtime.blocked_seats || 0,
        };
      });
      const poster =
        movie.movie_media.find((media) =>
          (media.media_types?.name || '').toLowerCase().includes('poster'),
        ) || movie.movie_media[0];
      const backdrop = movie.movie_media.find((media) =>
        (media.media_types?.name || '').toLowerCase().includes('backdrop'),
      );
      const citySlugs = [
        ...new Set(mappedShowtimes.map((showtime) => showtime.cinema.city_slug)),
      ];

      return {
        id: movie.id,
        slug: movie.slug || movie.id,
        title: movie.brazil_title || movie.original_title,
        original_title: movie.original_title,
        synopsis: movie.synopsis || movie.short_synopsis,
        short_synopsis: movie.short_synopsis,
        rating: movie.vote_average,
        vote_average: movie.vote_average,
        vote_count: movie.vote_count,
        runtime_minutes: movie.duration_minutes,
        age_rating: movie.age_rating?.code || null,
        genres: movie.category_links.map((link) => link.category.name),
        poster_url: poster?.media_url || movie.tmdb_poster_path || null,
        backdrop_url: backdrop?.media_url || poster?.media_url || null,
        movie_media: movie.movie_media,
        release_date: movie.worldwide_release_date?.toISOString() || null,
        cast: movie.movie_cast.map((cast) => cast.artist_name),
        movie_cast: movie.movie_cast,
        price_from: Math.min(
          ...mappedShowtimes.map((showtime) => showtime.price_from),
        ),
        session_count: mappedShowtimes.length,
        next_session: mappedShowtimes[0]?.start_time || null,
        city_slugs: citySlugs,
        showtimes: mappedShowtimes,
      };
    });
  }

  async findOne(id: string) {
    const movie = await this.repository.findByIdLite(id);
    if (!movie) throw new NotFoundException('Filme não encontrado');
    return movie;
  }

  async update(id: string, dto: UpdateMovieDto) {
    const companyId = this.tenantContext.getCompanyId();
    const existing = await this.repository.findByIdLite(id);
    if (!existing || existing.company_id !== companyId) {
      throw new NotFoundException('Filme não encontrado.');
    }

    if (dto.distributor_id) {
      await this.validateDistributor(dto.distributor_id, companyId);
    }

    let slugUpdate: string | undefined;
    if (
      typeof dto.original_title === 'string' &&
      dto.original_title !== existing.original_title
    ) {
      slugUpdate = await this.repository.uniqueSlugForTitle(
        dto.original_title,
        companyId,
        id,
      );
    }

    const data: Prisma.moviesUpdateInput = {
      ...(dto.distributor_id !== undefined && {
        distributor_id: dto.distributor_id,
      }),
      ...(dto.original_title !== undefined && {
        original_title: dto.original_title,
      }),
      ...(dto.brazil_title !== undefined && { brazil_title: dto.brazil_title }),
      ...(dto.duration_minutes !== undefined && {
        duration_minutes: dto.duration_minutes,
      }),
      ...(dto.country_of_origin !== undefined && {
        country_of_origin: dto.country_of_origin,
      }),
      ...(dto.production_year !== undefined && {
        production_year: dto.production_year,
      }),
      ...(dto.national !== undefined && { national: dto.national }),
      ...(dto.synopsis !== undefined && { synopsis: dto.synopsis }),
      ...(dto.short_synopsis !== undefined && {
        short_synopsis: dto.short_synopsis,
      }),
      ...(dto.website !== undefined && { website: dto.website }),
      ...(dto.tmdb_id !== undefined && { tmdb_id: dto.tmdb_id }),
      ...(dto.imdb_id !== undefined && { imdb_id: dto.imdb_id }),
      ...(dto.tags_json !== undefined && { tags_json: dto.tags_json }),
      ...(dto.original_language !== undefined && {
        original_language: dto.original_language,
      }),
      ...(dto.worldwide_release_date !== undefined && {
        worldwide_release_date: dto.worldwide_release_date
          ? new Date(dto.worldwide_release_date)
          : null,
      }),
      ...(slugUpdate !== undefined && { slug: slugUpdate }),
      ...(dto.age_rating !== undefined && {
        age_rating: dto.age_rating
          ? { connect: { id: dto.age_rating } }
          : { disconnect: true },
      }),
      ...(dto.active !== undefined && { active: dto.active }),
    };

    await this.repository.update(id, data);

    if (Array.isArray(dto.category_ids)) {
      await this.repository.setCategories(id, dto.category_ids);
    }
    if (Array.isArray(dto.cast)) {
      await this.repository.replaceCast(id, dto.cast);
    }
    if (Array.isArray(dto.media)) {
      await this.repository.replaceMedia(id, dto.media);
    }

    return this.repository.findByIdLite(id);
  }

  async delete(id: string) {
    return this.repository.delete(id);
  }

  async getCastTypes() {
    const companyId = this.tenantContext.getCompanyId();
    return this.repository.findCastTypes(companyId);
  }

  async getMediaTypes() {
    const companyId = this.tenantContext.getCompanyId();
    return this.repository.findMediaTypes(companyId);
  }

  async getAgeRatings() {
    const companyId = this.tenantContext.getCompanyId();
    return this.repository.findAgeRatings(companyId);
  }

  private slugifyCity(value: string) {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
}
