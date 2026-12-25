import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';

import { CreateCinemaComplexDto } from '../dto/create-cinema-complex.dto';
import { UpdateCinemaComplexDto } from '../dto/update-cinema-complex.dto';
import { cinema_complexes, Prisma } from '@repo/db';
import { SnowflakeService } from 'src/common/services/snowflake.service';

@Injectable()
export class CinemaComplexesRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly snowflake: SnowflakeService,
  ) {}

  async create(
    createCinemaComplexDto: CreateCinemaComplexDto & { company_id: string },
  ): Promise<cinema_complexes> {
    return this.prisma.cinema_complexes.create({
      data: {
        id: this.snowflake.generate(),
        created_at: new Date(),
        updated_at: new Date(),
        ...createCinemaComplexDto,
      },
    });
  }

  async findAll(): Promise<cinema_complexes[]> {
    return this.prisma.cinema_complexes.findMany();
  }

  async findById(id: string): Promise<cinema_complexes | null> {
    return this.prisma.cinema_complexes.findUnique({
      where: { id },
    });
  }

  async findByCode(
    code: string,
    company_id: string,
  ): Promise<cinema_complexes | null> {
    return this.prisma.cinema_complexes.findFirst({
      where: { code, company_id },
    });
  }

  async findAllByCompany(company_id: string): Promise<cinema_complexes[]> {
    return this.prisma.cinema_complexes.findMany({
      where: { company_id },
    });
  }

  async findActivePublicByCity(
    cityName: string,
    state?: string,
    cinemaQuery?: string,
  ) {
    const companies = await this.prisma.companies.findMany({
      where: { active: true, suspended: false },
      select: {
        id: true,
        tenant_slug: true,
        corporate_name: true,
        trade_name: true,
        logo_url: true,
      },
    });
    if (companies.length === 0) return [];

    const slugifiedCity = cityName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const normalizedCinemaQuery = cinemaQuery?.trim();
    const filters: Prisma.cinema_complexesWhereInput[] = [
      {
        OR: [
          { city: { equals: cityName.trim(), mode: 'insensitive' } },
          { city_slug: { equals: slugifiedCity, mode: 'insensitive' } },
        ],
      },
    ];
    if (normalizedCinemaQuery) {
      filters.push({
        OR: [
          { name: { contains: normalizedCinemaQuery, mode: 'insensitive' } },
          { slug: { contains: normalizedCinemaQuery, mode: 'insensitive' } },
          { code: { contains: normalizedCinemaQuery, mode: 'insensitive' } },
        ],
      });
    }

    const complexes = await this.prisma.cinema_complexes.findMany({
      where: {
        company_id: { in: companies.map((company) => company.id) },
        active: true,
        ...(state ? { state: state.trim().toUpperCase() } : {}),
        AND: filters,
      },
      select: {
        id: true,
        slug: true,
        code: true,
        name: true,
        address: true,
        city: true,
        city_slug: true,
        state: true,
        timezone: true,
        company_id: true,
      },
      orderBy: [{ state: 'asc' }, { city: 'asc' }, { name: 'asc' }],
    });

    const companiesById = new Map(
      companies.map((company) => [company.id, company]),
    );

    return complexes.map((complex) => {
      const company = companiesById.get(complex.company_id);
      return {
        id: complex.id,
        slug: complex.slug,
        code: complex.code,
        name: complex.name,
        address: complex.address,
        city: complex.city,
        city_slug: complex.city_slug || slugifiedCity,
        state: complex.state,
        timezone: complex.timezone,
        company: company
          ? {
              id: company.id,
              tenant_slug: company.tenant_slug,
              name: company.trade_name || company.corporate_name,
              logo_url: company.logo_url,
            }
          : null,
      };
    });
  }

  async update(
    id: string,
    updateCinemaComplexDto: UpdateCinemaComplexDto,
  ): Promise<cinema_complexes> {
    return this.prisma.cinema_complexes.update({
      where: { id },
      data: {
        updated_at: new Date(),
        ...updateCinemaComplexDto,
      },
    });
  }

  async remove(id: string): Promise<cinema_complexes> {
    return this.prisma.cinema_complexes.delete({
      where: { id },
    });
  }
}
