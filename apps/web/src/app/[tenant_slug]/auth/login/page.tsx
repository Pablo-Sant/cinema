'use client';

import { use, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { extractErrorMessage } from '@/lib/error-utils';
import { authClient } from '@/lib/auth-client';
import { resolveCustomerProfile } from '@/lib/api-client';
import { toTenantAuthEmail } from '@/lib/tenant-auth-email';
import { CustomerAuthFrame } from '@/components/layout/customer-auth-frame';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';

export default function LoginPage({ params }: { params: Promise<{ tenant_slug: string }> }) {
  const { tenant_slug } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const returnUrl = searchParams.get('returnUrl') || `/${tenant_slug}/perfil`;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const result = await authClient.signIn.email({
        email: toTenantAuthEmail(tenant_slug, email),
        password,
      });

      if (result.error) {
        setError(result.error.message || 'Falha ao autenticar. Verifique seus dados.');
        return;
      }

      const profile = await resolveCustomerProfile(tenant_slug);
      if (!profile) {
        const activateUrl = `/${tenant_slug}/auth/register?intent=activate&returnUrl=${encodeURIComponent(returnUrl)}`;
        router.push(activateUrl);
        return;
      }

      router.push(returnUrl);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Erro ao realizar login. Tente novamente.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <CustomerAuthFrame
      eyebrow="Acesso do cliente"
      title="Bem-vindo de volta"
      description="Entre para consultar seus pedidos ou continuar a compra dos seus ingressos."
      homeHref={`/${tenant_slug}`}
      footer={
        <p className="text-center text-sm text-foreground-muted">
          Ainda não tem conta?{' '}
          <Link
            href={`/${tenant_slug}/auth/register?returnUrl=${encodeURIComponent(returnUrl)}`}
            className="font-semibold text-accent-red-400 hover:text-accent-red-300"
          >
            Criar conta
          </Link>
        </p>
      }
    >
      {error ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-[var(--radius-md)] border border-danger/35 bg-danger/10 p-4 text-sm text-danger"
        >
          <Icon name="error" size="sm" className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="tenant-login-email" className="text-sm font-medium text-foreground">
            E-mail
          </label>
          <Input
            id="tenant-login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="voce@email.com"
            required
          />
        </div>

        <div className="space-y-2">
          <label htmlFor="tenant-login-password" className="text-sm font-medium text-foreground">
            Senha
          </label>
          <Input
            id="tenant-login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Sua senha"
            required
          />
        </div>

        <Button className="w-full" disabled={isLoading} size="lg" type="submit">
          {isLoading ? 'Entrando...' : 'Entrar na conta'}
          {!isLoading ? <Icon name="arrowRight" size="sm" /> : null}
        </Button>
      </form>
    </CustomerAuthFrame>
  );
}
