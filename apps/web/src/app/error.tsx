'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { getTenantSlugFromPathname } from '@/lib/tenant-routing';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const tenantSlug = getTenantSlugFromPathname(pathname);
  const homeHref = tenantSlug ? `/${tenantSlug}` : '/';

  return (
    <main className="page-shell flex min-h-[65svh] items-center justify-center py-12">
      <section
        aria-live="assertive"
        className="w-full max-w-2xl rounded-[var(--radius-xl)] border border-border bg-surface p-7 text-center shadow-[var(--shadow-soft)] sm:p-10"
        role="alert"
      >
        <Icon name="error" size="lg" className="mx-auto text-danger" />
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-accent-red-400">
          Algo saiu do esperado
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-foreground sm:text-4xl">
          Não foi possível carregar esta página
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-foreground-muted">
          A conexão com a programação do cinema falhou. Tente novamente ou volte ao início.
        </p>
        {error.digest ? (
          <p className="mt-3 text-xs text-foreground-muted">Referência: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
          <Button onClick={reset} size="lg">
            Tentar novamente
          </Button>
          <Button asChild size="lg" variant="secondary">
            <Link href={homeHref}>Voltar ao início</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
