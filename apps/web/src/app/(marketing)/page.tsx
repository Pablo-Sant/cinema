import Link from 'next/link';
import { BlockbusterRail } from '@/components/cinema/blockbuster-rail';
import { CinemaStrip } from '@/components/cinema/cinema-strip';
import { ComingSoonRail } from '@/components/cinema/coming-soon-rail';
import { HeroSpotlight } from '@/components/cinema/hero-spotlight';
import { MovieCard } from '@/components/cinema/movie-card';
import { QuickFilterChips } from '@/components/cinema/quick-filter-chips';
import { ShowtimeCardV2 } from '@/components/cinema/showtime-card-v2';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { SectionHeading } from '@/components/ui/section-heading';
import { copy } from '@/lib/copy/catalog';
import { resolvePublicTenantSlug } from '@/lib/resolve-public-tenant';
import {
  getCinemasForCity,
  getDefaultCity,
  getMoviesForCity,
  getSessionsForCity,
} from '@/lib/storefront/service';

async function TenantHome({ tenantSlug }: { tenantSlug: string }) {
  const defaultCity = await getDefaultCity(tenantSlug);
  if (!defaultCity) {
    return (
      <main className="page-shell flex min-h-[65svh] items-center py-14">
        <Card className="mx-auto w-full max-w-3xl space-y-5 p-7 text-center sm:p-10">
          <Icon name="ticket" size="lg" className="mx-auto text-accent-red-400" />
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-red-400">
            Vitrine do cinema
          </p>
          <h1 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
            Estamos preparando a programação deste cinema
          </h1>
          <p className="mx-auto max-w-xl text-sm leading-6 text-foreground-muted">
            Assim que uma unidade publicar filmes e sessões, você poderá consultar horários e
            reservar seus assentos por aqui.
          </p>
          <Button asChild variant="secondary">
            <Link href={`/${tenantSlug}/auth/login`}>Entrar na minha conta</Link>
          </Button>
        </Card>
      </main>
    );
  }

  const [playingNow, comingSoon, cinemas, sessions] = await Promise.all([
    getMoviesForCity(defaultCity.slug, 'em-cartaz', tenantSlug),
    getMoviesForCity(defaultCity.slug, 'em-breve', tenantSlug),
    getCinemasForCity(defaultCity.slug, tenantSlug),
    getSessionsForCity(defaultCity.slug, undefined, tenantSlug),
  ]);
  const featuredMovie =
    [...playingNow].sort(
      (left, right) => right.recommendationScore - left.recommendationScore,
    )[0] ?? null;

  if (!featuredMovie) {
    return (
      <main className="space-y-12 pb-16">
        <section className="page-shell pt-10 sm:pt-14">
          <div className="rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-10">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-red-400">
              {defaultCity.name}
            </p>
            <h1 className="mt-3 max-w-3xl font-display text-3xl font-semibold leading-tight text-foreground sm:text-5xl">
              Ainda não há filmes em cartaz
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-6 text-foreground-muted sm:text-base">
              Consulte o catálogo para ver os próximos lançamentos e volte em breve para escolher
              uma sessão.
            </p>
            <Button asChild className="mt-6" size="lg">
              <Link href={`/${tenantSlug}/cidade/${defaultCity.slug}/filmes`}>
                Explorar catálogo
                <Icon name="arrowRight" size="sm" />
              </Link>
            </Button>
          </div>
        </section>
        {comingSoon.length > 0 ? (
          <section className="page-shell">
            <SectionHeading title={copy('homeComingSoonTitle')} />
            <ComingSoonRail
              citySlug={defaultCity.slug}
              movies={comingSoon}
              tenantSlug={tenantSlug}
            />
          </section>
        ) : null}
        {cinemas.length > 0 ? (
          <section className="page-shell space-y-6">
            <SectionHeading
              eyebrow={copy('homeCinemasEyebrow')}
              title={copy('homeCinemasTitle')}
              description={copy('homeCinemasDescription')}
            />
            <CinemaStrip cinemas={cinemas} tenantSlug={tenantSlug} />
          </section>
        ) : null}
      </main>
    );
  }

  const sessionMovies = [featuredMovie, ...playingNow, ...comingSoon];
  const blockbusterMovies = [...playingNow, ...comingSoon]
    .sort((left, right) => right.recommendationScore - left.recommendationScore)
    .slice(0, 3);

  return (
    <main className="space-y-16 pb-18">
      <HeroSpotlight city={defaultCity} movie={featuredMovie} tenantSlug={tenantSlug} />
      <section className="page-shell space-y-6">
        <SectionHeading
          eyebrow={copy('homeBlockbusterEyebrow')}
          title={copy('homeBlockbusterTitle')}
          description={copy('homeBlockbusterDescription')}
        />
        <BlockbusterRail
          citySlug={defaultCity.slug}
          movies={blockbusterMovies}
          tenantSlug={tenantSlug}
        />
      </section>
      <section className="page-shell space-y-6">
        <SectionHeading
          eyebrow={copy('homeQuickEyebrow')}
          title={copy('homeQuickTitle')}
          description={copy('homeQuickDescription')}
        />
        <QuickFilterChips citySlug={defaultCity.slug} tenantSlug={tenantSlug} />
      </section>
      <section className="page-shell space-y-6">
        <SectionHeading
          eyebrow={copy('homeSessionsEyebrow')}
          title={copy('homeSessionsTitle')}
          description={`Compare cinema, formato e preço em ${defaultCity.name}.`}
        />
        <ul
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
          aria-label={`Sessões encontradas em ${defaultCity.name}`}
        >
          {sessions.slice(0, 4).map((session) => {
            const cinema = cinemas.find((item) => item.id === session.cinemaId);
            const movie = sessionMovies.find((item) => item.id === session.movieId);
            if (!cinema || !movie) return null;
            return (
              <li key={session.id}>
                <ShowtimeCardV2
                  cinema={cinema}
                  citySlug={defaultCity.slug}
                  movie={movie}
                  session={session}
                  tenantSlug={tenantSlug}
                />
              </li>
            );
          })}
        </ul>
      </section>
      <section className="page-shell space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading title={copy('homeNowPlayingTitle')} />
          <Button asChild className="w-full sm:w-auto" size="lg" variant="secondary">
            <Link href={`/${tenantSlug}/cidade/${defaultCity.slug}/filmes`}>
              {copy('homeNowPlayingCtaAllMovies')}
              <Icon name="arrowRight" size="sm" />
            </Link>
          </Button>
        </div>
        <ul
          className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-4 2xl:grid-cols-5"
          aria-label="Filmes em cartaz"
        >
          {playingNow.slice(0, 4).map((movie) => (
            <li key={movie.id} className="h-full">
              <MovieCard citySlug={defaultCity.slug} movie={movie} tenantSlug={tenantSlug} />
            </li>
          ))}
        </ul>
      </section>
      <section className="page-shell space-y-6">
        <SectionHeading title={copy('homeComingSoonTitle')} />
        <ComingSoonRail citySlug={defaultCity.slug} movies={comingSoon} tenantSlug={tenantSlug} />
      </section>
      <section className="page-shell">
        <Card className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [copy('homeTrustRefundTitle'), copy('homeTrustRefundDescription')],
            [copy('homeTrustDigitalTitle'), copy('homeTrustDigitalDescription')],
            [copy('homeTrustSupportTitle'), copy('homeTrustSupportDescription')],
            [copy('homeTrustWalletTitle'), copy('homeTrustWalletDescription')],
          ].map(([title, description]) => (
            <article key={title} className="space-y-2">
              <p className="inline-flex items-center gap-2 text-lg font-semibold">
                <Icon
                  name={
                    title === copy('homeTrustRefundTitle')
                      ? 'timer'
                      : title === copy('homeTrustDigitalTitle')
                        ? 'ticket'
                        : title === copy('homeTrustSupportTitle')
                          ? 'info'
                          : 'wallet'
                  }
                  size="sm"
                  className="text-accent-red-500"
                />
                {title}
              </p>
              <p className="text-sm text-foreground-muted">{description}</p>
            </article>
          ))}
        </Card>
      </section>
      <section className="page-shell space-y-6">
        <SectionHeading
          eyebrow={copy('homeCinemasEyebrow')}
          title={copy('homeCinemasTitle')}
          description={copy('homeCinemasDescription')}
        />
        <CinemaStrip cinemas={cinemas} tenantSlug={tenantSlug} />
      </section>
    </main>
  );
}

function Frame24Home() {
  const tenants = [
    {
      title: 'Cinema Lawtrel',
      location: 'Feira de Santana, BA',
      href: '/lawtrel-admin',
      note: 'Filmes em cartaz, sessões e pré-vendas.',
    },
    {
      title: 'Empresa B',
      location: 'Consulte as unidades',
      href: '/empresa-b',
      note: 'Explore o catálogo e os cinemas disponíveis.',
    },
  ];

  return (
    <main className="pb-20">
      <section className="relative isolate overflow-hidden border-b border-border/60">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_15%_0%,rgba(229,57,53,0.18),transparent_42%),linear-gradient(135deg,var(--background-strong),var(--background))]"
        />
        <div className="page-shell grid gap-10 py-14 sm:py-20 lg:min-h-[34rem] lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)] lg:items-center lg:py-24">
          <div className="space-y-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-accent-red-500/25 bg-accent-red-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-accent-red-300">
              <Icon name="ticket" size="xs" />
              Frame 24 · cinema perto de você
            </p>
            <div className="space-y-4">
              <h1 className="max-w-3xl text-balance font-display text-5xl font-semibold leading-[1.02] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
                Sua próxima história começa na tela grande.
              </h1>
              <p className="max-w-xl text-base leading-7 text-foreground-muted sm:text-lg">
                Escolha um cinema para ver os filmes em cartaz, comparar horários e reservar seus
                assentos.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="#cinemas">
                  Escolher cinema
                  <Icon name="arrowRight" size="sm" />
                </Link>
              </Button>
              <p className="text-sm text-foreground-muted">Compra simples, ingresso digital.</p>
            </div>
          </div>

          <div
            aria-hidden="true"
            className="relative hidden min-h-[22rem] overflow-hidden rounded-[2rem] border border-white/10 bg-[#11100f] p-6 shadow-[0_32px_90px_rgba(0,0,0,0.35)] sm:block"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_22%,rgba(229,57,53,0.35),transparent_32%),linear-gradient(145deg,rgba(255,255,255,0.04),transparent_52%)]" />
            <div className="absolute -right-12 top-10 h-64 w-64 rounded-full border border-white/10" />
            <div className="absolute -right-3 top-20 h-44 w-44 rounded-full border border-white/10" />
            <div className="absolute inset-x-8 bottom-8 rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-red-300">
                No seu ritmo
              </p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs font-semibold text-white/80">
                {[
                  ['01', 'Encontre'],
                  ['02', 'Escolha'],
                  ['03', 'Assista'],
                ].map(([step, label]) => (
                  <div
                    key={step}
                    className="rounded-xl border border-white/10 bg-black/25 px-2 py-3"
                  >
                    <span className="block text-lg text-white">{step}</span>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 h-1 rounded-full bg-white/10">
                <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-accent-red-500 to-amber-300" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="cinemas" className="page-shell scroll-mt-28 space-y-8 py-14 sm:py-18">
        <SectionHeading
          eyebrow="Encontre sua sessão"
          title="Escolha onde assistir"
          description="Acesse o catálogo do cinema, confira os horários disponíveis e continue até a seleção de assentos."
        />
        <div className="grid gap-4 lg:grid-cols-2">
          {tenants.map((tenant) => (
            <article
              key={tenant.href}
              className="group relative overflow-hidden rounded-[var(--radius-xl)] border border-border bg-surface p-6 shadow-[var(--shadow-soft)] transition duration-200 hover:-translate-y-1 hover:border-accent-red-500/40 sm:p-8"
            >
              <div
                aria-hidden="true"
                className="absolute -right-14 -top-14 h-44 w-44 rounded-full bg-accent-red-500/10 blur-2xl transition group-hover:bg-accent-red-500/20"
              />
              <div className="relative flex h-full flex-col gap-7">
                <div className="flex items-center justify-between gap-4">
                  <span className="rounded-full border border-accent-red-500/20 bg-accent-red-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-accent-red-300">
                    Cinema parceiro
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm text-foreground-muted">
                    <Icon name="mapPin" size="xs" />
                    {tenant.location}
                  </span>
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-3xl font-semibold text-foreground sm:text-4xl">
                    {tenant.title}
                  </h2>
                  <p className="max-w-lg text-sm leading-6 text-foreground-muted">{tenant.note}</p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-4 border-t border-border/70 pt-5">
                  <p className="text-sm text-foreground-muted">Filmes · sessões · assentos</p>
                  <Button asChild variant="secondary">
                    <Link href={tenant.href}>
                      Explorar
                      <Icon name="arrowRight" size="sm" />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export default async function HomePage() {
  const tenantSlug = await resolvePublicTenantSlug();

  if (tenantSlug) {
    return <TenantHome tenantSlug={tenantSlug} />;
  }

  return <Frame24Home />;
}
