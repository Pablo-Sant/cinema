import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';

export function CustomerAuthFrame({
  eyebrow,
  title,
  description,
  homeHref,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  description: string;
  homeHref: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className="relative isolate overflow-hidden bg-background px-4 py-8 sm:px-6 sm:py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_14%,rgba(229,57,53,0.16),transparent_38%),radial-gradient(ellipse_at_90%_80%,rgba(187,143,52,0.09),transparent_32%)]"
      />
      <div className="page-shell relative grid min-h-[calc(100svh-11rem)] max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(24rem,0.82fr)]">
        <aside className="relative hidden min-h-[35rem] flex-col justify-between overflow-hidden rounded-[2rem] border border-white/10 bg-[#11100f] p-9 text-white shadow-[0_28px_80px_rgba(0,0,0,0.32)] lg:flex xl:p-12">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_72%_22%,rgba(229,57,53,0.36),transparent_30%),linear-gradient(145deg,rgba(255,255,255,0.05),transparent_48%)]"
          />
          <div
            aria-hidden="true"
            className="absolute -right-16 top-16 h-72 w-72 rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="absolute -right-5 top-28 h-52 w-52 rounded-full border border-white/10"
          />
          <Link
            href={homeHref}
            className="relative inline-flex w-fit items-baseline font-display text-2xl font-bold tracking-tight"
          >
            Frame<span className="text-accent-red-400">24</span>
          </Link>
          <div className="relative max-w-md space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent-red-300">
              Sua próxima sessão
            </p>
            <h2 className="font-display text-4xl font-semibold leading-[1.04] xl:text-5xl">
              Bons filmes merecem bons lugares.
            </h2>
            <p className="text-base leading-7 text-white/70">
              Entre para acompanhar seus pedidos, guardar seus ingressos e continuar a compra de
              onde parou.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {[
                ['ticket', 'Ingressos digitais'],
                ['timer', 'Compra rápida'],
              ].map(([icon, label]) => (
                <span
                  key={label}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-2 text-xs font-medium text-white/80"
                >
                  <Icon name={icon as 'ticket' | 'timer'} size="xs" />
                  {label}
                </span>
              ))}
            </div>
          </div>
          <p className="relative text-xs text-white/45">Uma noite de cinema começa por aqui.</p>
        </aside>

        <section className="mx-auto w-full max-w-[32rem]">
          <div className="rounded-[1.75rem] border border-border bg-surface-strong p-6 shadow-[var(--shadow-strong)] sm:p-9">
            <Link
              href={homeHref}
              className="mb-7 inline-flex items-baseline font-display text-xl font-bold tracking-tight text-foreground lg:hidden"
            >
              Frame<span className="text-accent-red-500">24</span>
            </Link>
            <header className="mb-7 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-red-400">
                {eyebrow}
              </p>
              <h1 className="font-display text-3xl font-semibold leading-tight text-foreground sm:text-4xl">
                {title}
              </h1>
              <p className="text-sm leading-6 text-foreground-muted">{description}</p>
            </header>
            {children}
            {footer ? <div className="mt-6 border-t border-border/70 pt-5">{footer}</div> : null}
          </div>
        </section>
      </div>
    </main>
  );
}
