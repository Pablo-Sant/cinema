import {
  Controller,
  Get,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  Req,
  Res,
} from '@nestjs/common';
import { ParseEntityIdPipe } from 'src/common/pipes/parse-entity-id.pipe';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Public } from 'src/common/decorators/public.decorator';
import { PublicService } from '../services/public.service';
import { PublicReadThrottle } from 'src/common/decorators/auth-throttle.decorator';
import { createHash } from 'crypto';
import type { Request, Response } from 'express';
import { StorefrontResponseDto } from '../dto/storefront-response.dto';

@ApiTags('Public')
@Controller({ path: 'public', version: '1' })
@PublicReadThrottle()
export class PublicController {
  constructor(private readonly publicService: PublicService) {}

  private buildWeakEtag(payload: unknown): string {
    const raw = JSON.stringify(payload);
    const digest = createHash('sha1').update(raw).digest('base64url');
    return `W/"${digest}"`;
  }

  @Get('companies')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar empresas públicas',
    description:
      'Retorna lista de todas as empresas ativas disponíveis para compra de ingressos',
  })
  @ApiResponse({
    status: 200,
    description: 'Histórico de compras retornado com sucesso',
  })
  async getCompanies() {
    return this.publicService.getCompanies();
  }

  @Get('cinemas')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar cinemas por cidade em todos os tenants públicos',
    description:
      'Retorna cinemas ativos de empresas públicas pela cidade. cinema_query filtra nome, slug ou código; state diferencia cidades homônimas.',
  })
  @ApiQuery({
    name: 'city',
    required: true,
    description: 'Nome ou slug da cidade, por exemplo Alagoinhas.',
  })
  @ApiQuery({
    name: 'state',
    required: false,
    description: 'UF opcional para desambiguar cidades, por exemplo BA.',
  })
  @ApiQuery({
    name: 'cinema_query',
    required: false,
    description: 'Filtra pelo nome, slug ou código do cinema.',
  })
  @ApiResponse({ status: 200, description: 'Cinemas encontrados na cidade.' })
  async getCinemasAcrossTenantsByCity(
    @Query('city') city: string,
    @Query('state') state?: string,
    @Query('cinema_query') cinemaQuery?: string,
  ) {
    return this.publicService.getCinemasAcrossTenantsByCity(
      city,
      state,
      cinemaQuery,
    );
  }

  @Get('movies')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar filmes em cartaz por cidade em todos os tenants',
    description:
      'Retorna filmes com sessões futuras abertas em cinemas ativos da cidade. A rede é resolvida internamente.',
  })
  @ApiQuery({ name: 'city', required: true })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({
    name: 'cinema_id',
    required: false,
    description: 'Limita a busca a um cinema da cidade.',
  })
  @ApiQuery({
    name: 'filme_query',
    required: false,
    description: 'Busca por título, título original ou slug do filme.',
  })
  @ApiQuery({
    name: 'cinema_query',
    required: false,
    description: 'Filtra pelo nome, slug ou código do cinema.',
  })
  @ApiResponse({ status: 200, description: 'Filmes em cartaz encontrados.' })
  async getMoviesAcrossTenantsByCity(
    @Query('city') city: string,
    @Query('state') state?: string,
    @Query('cinema_id') cinemaId?: string,
    @Query('cinema_query') cinemaQuery?: string,
    @Query('filme_query') filmeQuery?: string,
  ) {
    return this.publicService.getMoviesAcrossTenantsByCity(city, {
      state,
      cinemaId,
      cinemaQuery,
      filmeQuery,
    });
  }

  @Get('movie-information')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar informações de filmes pelo título, sem exigir cidade',
    description:
      'Pesquisa filmes ativos cadastrados e retorna informações como sinopse, elenco, classificação, avaliação e imagens. Retorna até 10 correspondências.',
  })
  @ApiQuery({
    name: 'filme_query',
    required: true,
    description: 'Parte do título em português, título original ou slug.',
  })
  @ApiResponse({ status: 200, description: 'Filmes correspondentes à busca.' })
  async searchMovieInformation(@Query('filme_query') filmeQuery: string) {
    return this.publicService.searchMovieInformation(filmeQuery);
  }

  @Get('showtimes')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar sessões por cidade em todos os tenants',
    description:
      'Retorna sessões futuras abertas com assentos disponíveis. Filme e cinema são filtros opcionais.',
  })
  @ApiQuery({ name: 'city', required: true })
  @ApiQuery({ name: 'state', required: false })
  @ApiQuery({ name: 'cinema_id', required: false })
  @ApiQuery({ name: 'cinema_query', required: false })
  @ApiQuery({ name: 'movie_id', required: false })
  @ApiQuery({ name: 'filme_query', required: false })
  @ApiQuery({ name: 'date', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'page', required: false, example: 1 })
  @ApiQuery({ name: 'limit', required: false, example: 50 })
  @ApiResponse({ status: 200, description: 'Sessões encontradas.' })
  async getShowtimesAcrossTenantsByCity(
    @Query('city') city: string,
    @Query('state') state?: string,
    @Query('cinema_id') cinemaId?: string,
    @Query('cinema_query') cinemaQuery?: string,
    @Query('movie_id') movieId?: string,
    @Query('filme_query') filmeQuery?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedPage =
      page && Number.isFinite(Number(page)) ? Math.max(1, Number(page)) : 1;
    const parsedLimit =
      limit && Number.isFinite(Number(limit))
        ? Math.min(100, Math.max(1, Number(limit)))
        : 50;

    return this.publicService.getShowtimesAcrossTenantsByCity(city, {
      state,
      cinemaId,
      cinemaQuery,
      movieId,
      filmeQuery,
      date,
      page: parsedPage,
      limit: parsedLimit,
    });
  }

  @Get('tenants/resolve')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resolver tenant público por host ou path',
    description:
      'Resolve a empresa atual por subdomínio, domínio cadastrado ou fallback /:tenant.',
  })
  @ApiQuery({ name: 'host', required: false })
  @ApiQuery({ name: 'path', required: false })
  async resolveTenant(
    @Query('host') host?: string,
    @Query('path') path?: string,
  ) {
    return this.publicService.resolveTenant({ host, path });
  }

  @Get('companies/:tenant_slug')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Buscar empresa por tenant slug',
    description: 'Retorna informações públicas de uma empresa específica',
  })
  @ApiResponse({
    status: 200,
    description: 'Empresa encontrada',
  })
  @ApiResponse({
    status: 404,
    description: 'Empresa não encontrada',
  })
  async getCompanyBySlug(@Param('tenant_slug') tenantSlug: string) {
    return this.publicService.getCompanyBySlug(tenantSlug);
  }

  @Get('companies/:tenant_slug/complexes')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar complexos de cinema de uma empresa',
    description: 'Retorna todos os complexos ativos de uma empresa específica',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de complexos retornada com sucesso',
  })
  async getComplexes(@Param('tenant_slug') tenantSlug: string) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getComplexesByCompany(company.id);
  }

  @Get('companies/:tenant_slug/cities')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar cidades públicas de um tenant',
    description:
      'Retorna cidades com cinemas ativos dentro do site de uma empresa.',
  })
  async getCities(@Param('tenant_slug') tenantSlug: string) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getCitiesByCompany(company.id);
  }

  @Get('companies/:tenant_slug/cities/:city_slug/cinemas')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Listar cinemas de uma cidade do tenant' })
  async getCinemasByCity(
    @Param('tenant_slug') tenantSlug: string,
    @Param('city_slug') citySlug: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getCinemasByCity(company.id, citySlug);
  }

  @Get('companies/:tenant_slug/cities/:city_slug/movies')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Listar filmes de uma cidade do tenant' })
  async getMoviesByCity(
    @Param('tenant_slug') tenantSlug: string,
    @Param('city_slug') citySlug: string,
    @Query('status') status?: string,
    @Query('date') date?: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getMoviesByCity(company.id, citySlug, {
      status,
      date,
    });
  }

  @Get('companies/:tenant_slug/cities/:city_slug/movies/:movie_slug')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Detalhar filme por cidade e tenant' })
  async getMovieBySlugForCity(
    @Param('tenant_slug') tenantSlug: string,
    @Param('city_slug') citySlug: string,
    @Param('movie_slug') movieSlug: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getMovieBySlugForCity(
      company.id,
      citySlug,
      movieSlug,
    );
  }

  @Get('companies/:tenant_slug/cities/:city_slug/movies/:movie_slug/showtimes')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Listar sessões de um filme por cidade' })
  async getShowtimesForMovieSlug(
    @Param('tenant_slug') tenantSlug: string,
    @Param('city_slug') citySlug: string,
    @Param('movie_slug') movieSlug: string,
    @Query('date') date?: string,
    @Query('format') format?: string,
    @Query('language') language?: string,
    @Query('cinema_id') cinemaId?: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getShowtimesForMovieSlug(
      company.id,
      citySlug,
      movieSlug,
      {
        date,
        format,
        language,
        cinemaId,
      },
    );
  }

  @Get('companies/:tenant_slug/search')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Buscar filmes, cinemas e cidades no tenant' })
  async searchTenantStorefront(
    @Param('tenant_slug') tenantSlug: string,
    @Query('q') query = '',
    @Query('city_slug') citySlug?: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.searchTenantStorefront(
      company.id,
      query,
      citySlug,
    );
  }

  @Get('companies/:tenant_slug/movies')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar filmes em exibição',
    description: 'Retorna todos os filmes ativos em exibição de uma empresa',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de filmes retornada com sucesso',
  })
  async getMovies(@Param('tenant_slug') tenantSlug: string) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getMoviesByCompany(company.id);
  }

  @Get('companies/:tenant_slug/showtimes')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar sessões disponíveis',
    description:
      'Retorna sessões disponíveis de uma empresa, com filtros opcionais',
  })
  @ApiQuery({
    name: 'complex_id',
    required: false,
    description: 'ID do complexo',
  })
  @ApiQuery({ name: 'movie_id', required: false, description: 'ID do filme' })
  @ApiQuery({
    name: 'date',
    required: false,
    description: 'Data das sessões (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    description: 'Página para paginação (padrão: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Itens por página (padrão: 50, máximo: 100)',
    example: 50,
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de sessões retornada com sucesso',
  })
  async getShowtimes(
    @Param('tenant_slug') tenantSlug: string,
    @Query('complex_id') complexId?: string,
    @Query('movie_id') movieId?: string,
    @Query('city_slug') citySlug?: string,
    @Query('date') date?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);

    const parsedPage =
      page && Number.isFinite(Number(page)) ? Math.max(1, Number(page)) : 1;
    const parsedLimit =
      limit && Number.isFinite(Number(limit))
        ? Math.min(100, Math.max(1, Number(limit)))
        : 50;

    return this.publicService.getShowtimesByCompany(company.id, {
      complexId,
      movieId,
      citySlug,
      date,
      page: parsedPage,
      limit: parsedLimit,
    });
  }

  @Get('showtimes/:id/seats')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Obter mapa de assentos de uma sessão',
    description:
      'Retorna o mapa completo de assentos com status (disponível, reservado, vendido)',
  })
  @ApiResponse({
    status: 200,
    description: 'Mapa de assentos retornado com sucesso',
  })
  @ApiResponse({
    status: 404,
    description: 'Sessão não encontrada',
  })
  async getSeatsMap(@Param('id', ParseEntityIdPipe) id: string) {
    return this.publicService.getShowtimeSeatsMap(id);
  }

  @Get('companies/:tenant_slug/products')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar produtos de concessão',
    description: 'Retorna produtos de concessão disponíveis para venda',
  })
  @ApiQuery({
    name: 'complex_id',
    required: false,
    description: 'ID do complexo para preços específicos',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de produtos retornada com sucesso',
  })
  async getProducts(
    @Param('tenant_slug') tenantSlug: string,
    @Query('complex_id') complexId?: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getProductsByCompany(company.id, complexId);
  }

  @Get('companies/:tenant_slug/ticket-types')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar tipos de ingresso',
    description: 'Retorna os tipos de ingresso disponíveis para uma empresa',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de tipos de ingresso retornada com sucesso',
  })
  async getTicketTypes(@Param('tenant_slug') tenantSlug: string) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getTicketTypes(company.id);
  }

  @Get('companies/:tenant_slug/payment-methods')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Listar métodos de pagamento',
    description: 'Retorna os métodos de pagamento ativos para uma empresa',
  })
  @ApiResponse({
    status: 200,
    description: 'Lista de métodos de pagamento retornada com sucesso',
  })
  async getPaymentMethods(@Param('tenant_slug') tenantSlug: string) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getPaymentMethods(company.id);
  }

  @Get('companies/:tenant_slug/storefront')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Obter dados agregados da vitrine pública',
    description:
      'Retorna em uma única requisição os dados mais usados na experiência pública (empresa, complexos, filmes, produtos, tipos de ingresso e métodos de pagamento). Opcionalmente inclui sessões filtradas.',
  })
  @ApiQuery({
    name: 'include_showtimes',
    required: false,
    description: 'Se true, inclui sessões no payload',
    example: 'false',
  })
  @ApiQuery({
    name: 'complex_id',
    required: false,
    description:
      'Filtro opcional de complexo para sessões e preços de produtos',
  })
  @ApiQuery({
    name: 'city_slug',
    required: false,
    description: 'Filtro opcional de cidade do tenant',
  })
  @ApiQuery({
    name: 'movie_id',
    required: false,
    description: 'Filtro opcional de filme para sessões',
  })
  @ApiQuery({
    name: 'date',
    required: false,
    description: 'Data opcional para filtrar sessões (YYYY-MM-DD)',
  })
  @ApiQuery({
    name: 'showtimes_page',
    required: false,
    description: 'Página das sessões quando include_showtimes=true (padrão: 1)',
    example: 1,
  })
  @ApiQuery({
    name: 'showtimes_limit',
    required: false,
    description:
      'Itens por página das sessões quando include_showtimes=true (padrão: 20, máximo: 100)',
    example: 20,
  })
  @ApiOkResponse({
    description: 'Dados agregados da vitrine retornados com sucesso',
    type: StorefrontResponseDto,
  })
  @ApiResponse({
    status: 304,
    description: 'Conteúdo não alterado desde o último ETag enviado',
  })
  async getStorefrontData(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @Param('tenant_slug') tenantSlug: string,
    @Query('include_showtimes') includeShowtimes?: string,
    @Query('complex_id') complexId?: string,
    @Query('movie_id') movieId?: string,
    @Query('city_slug') citySlug?: string,
    @Query('date') date?: string,
    @Query('showtimes_page') showtimesPage?: string,
    @Query('showtimes_limit') showtimesLimit?: string,
  ) {
    const parsedShowtimesPage =
      showtimesPage && Number.isFinite(Number(showtimesPage))
        ? Math.max(1, Number(showtimesPage))
        : 1;
    const parsedShowtimesLimit =
      showtimesLimit && Number.isFinite(Number(showtimesLimit))
        ? Math.min(100, Math.max(1, Number(showtimesLimit)))
        : 20;

    const data = await this.publicService.getStorefrontData(tenantSlug, {
      includeShowtimes: includeShowtimes === 'true',
      complexId,
      movieId,
      citySlug,
      date,
      showtimesPage: parsedShowtimesPage,
      showtimesLimit: parsedShowtimesLimit,
    });

    const payload = {
      company: data.company,
      cities: data.cities,
      complexes: data.complexes,
      movies: data.movies,
      products: data.products,
      ticket_types: data.ticket_types,
      payment_methods: data.payment_methods,
      showtimes: data.showtimes ? data.showtimes.items : null,
      showtimes_pagination: data.showtimes
        ? {
            page: data.showtimes.page,
            limit: data.showtimes.limit,
            total: data.showtimes.total,
            total_pages: data.showtimes.total_pages,
          }
        : null,
    };

    const etag = this.buildWeakEtag(payload);
    res.setHeader('ETag', etag);
    res.setHeader(
      'Cache-Control',
      'public, max-age=30, stale-while-revalidate=120',
    );

    const ifNoneMatch = req.headers['if-none-match'];
    if (typeof ifNoneMatch === 'string' && ifNoneMatch === etag) {
      res.status(HttpStatus.NOT_MODIFIED);
      return;
    }

    return {
      success: true,
      meta: {
        generated_at: new Date().toISOString(),
        include_showtimes: includeShowtimes === 'true',
      },
      data: payload,
    };
  }

  @Get('companies/:tenant_slug/sales/:reference')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Obter detalhes da venda',
    description:
      'Retorna os detalhes completos de uma venda (ingressos, produtos, sessão)',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalhes da venda retornados com sucesso',
  })
  @ApiResponse({
    status: 404,
    description: 'Venda não encontrada',
  })
  async getSaleDetails(
    @Param('tenant_slug') tenantSlug: string,
    @Param('reference') reference: string,
  ) {
    const company = await this.publicService.getCompanyBySlug(tenantSlug);
    return this.publicService.getSaleDetails(company.id, reference);
  }

  @Get('movies/:id')
  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Obter detalhes do filme',
    description: 'Retorna os detalhes completos de um filme',
  })
  @ApiResponse({
    status: 200,
    description: 'Detalhes do filme retornados com sucesso',
  })
  @ApiResponse({
    status: 404,
    description: 'Filme não encontrado',
  })
  async getMovie(@Param('id', ParseEntityIdPipe) id: string) {
    return this.publicService.getMovie(id);
  }
}
