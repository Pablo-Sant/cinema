'use client';

import { useState, use, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/auth-context';
import axios from 'axios';
import { useCompany } from '@/hooks/use-company';
import { extractErrorMessage } from '@/lib/error-utils';
import { authClient } from '@/lib/auth-client';
import { CustomerAuthFrame } from '@/components/layout/customer-auth-frame';

interface CompanySummary {
  id?: unknown;
}

const fieldClassName =
  'w-full rounded-[var(--radius-md)] border border-border/90 bg-surface px-4 py-3 text-sm text-foreground placeholder:text-foreground-muted focus-visible:border-accent-red-500/55 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent-red-500/45';
const passwordFieldClassName = `${fieldClassName} pr-12`;
const fieldLabelClassName = 'mb-1 block text-sm font-medium text-foreground';

export default function RegisterPage({ params }: { params: Promise<{ tenant_slug: string }> }) {
  const { tenant_slug } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, hasSession, isLoading: authLoading } = useAuth();
  const { data: session } = authClient.useSession();
  const { data: company } = useCompany(tenant_slug);
  const isActivationIntent = searchParams.get('intent') === 'activate';
  const returnUrl = searchParams.get('returnUrl') || `/${tenant_slug}`;
  const isActivationFlow = hasSession && !isAuthenticated;

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    cpf: '',
    phone: '',
    birthdate: '',
    password: '',
    confirmPassword: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const companyData = (company as CompanySummary | undefined) ?? undefined;
  const companyId = typeof companyData?.id === 'string' ? companyData.id : undefined;

  useEffect(() => {
    if (!session?.user) return;

    setFormData((prev) => ({
      ...prev,
      full_name: prev.full_name || session.user.name || '',
      email: prev.email || session.user.email || '',
    }));
  }, [session]);

  // Redirect if already logged in
  useEffect(() => {
    if (!authLoading && isAuthenticated) {
      router.push(`/${tenant_slug}`);
    }
  }, [authLoading, isAuthenticated, router, tenant_slug]);

  // Show loading while checking auth
  if (authLoading) {
    return (
      <CustomerAuthFrame
        eyebrow="Acesso do cliente"
        title="Preparando seu cadastro"
        description="Estamos verificando sua sessão para abrir o formulário correto."
        homeHref={`/${tenant_slug}`}
      >
        <div
          className="flex items-center justify-center gap-3 py-8 text-sm text-foreground-muted"
          role="status"
        >
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent-red-500" />
          Aguarde um instante
        </div>
      </CustomerAuthFrame>
    );
  }

  // Don't render register form if already authenticated
  if (isAuthenticated) {
    return null;
  }

  // Mask functions
  const formatCpf = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 11) {
      return numbers
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    }
    return value.slice(0, 14); // Max length with mask: 000.000.000-00
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 11) {
      return numbers.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
    }
    return value.slice(0, 15); // Max length with mask: (00) 00000-0000
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    let formattedValue = value;

    // Apply masks based on field name
    if (name === 'cpf') {
      formattedValue = formatCpf(value);
    } else if (name === 'phone') {
      formattedValue = formatPhone(value);
    }

    setFormData({ ...formData, [name]: formattedValue });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    if (
      !isActivationFlow &&
      !isActivationIntent &&
      formData.password !== formData.confirmPassword
    ) {
      setError('As senhas não coincidem');
      setIsLoading(false);
      return;
    }

    if (!companyId) {
      setError(
        'Não foi possível identificar a empresa deste link. Recarregue a página e tente novamente.',
      );
      setIsLoading(false);
      return;
    }

    try {
      if (isActivationFlow || isActivationIntent) {
        await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/v1/customer/auth/activate`,
          {
            full_name: formData.full_name,
            cpf: formData.cpf.replace(/\D/g, ''),
            phone: formData.phone.replace(/\D/g, ''),
            birth_date: formData.birthdate || undefined,
            company_id: companyId,
            accepts_marketing: true,
            accepts_email: true,
            accepts_sms: true,
          },
          { withCredentials: true },
        );
      } else {
        await axios.post(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/v1/customer/auth/register`,
          {
            full_name: formData.full_name,
            email: formData.email,
            cpf: formData.cpf.replace(/\D/g, ''),
            phone: formData.phone.replace(/\D/g, ''),
            birth_date: formData.birthdate || undefined,
            password: formData.password,
            company_id: companyId,
            tenant_slug,
            accepts_marketing: true,
            accepts_email: true,
            accepts_sms: true,
          },
        );
      }

      setSuccessMessage(
        isActivationFlow || isActivationIntent
          ? 'Validacao concluida! Seu acesso neste cinema foi ativado.'
          : 'Cadastro concluído! Agora faça login na central de acesso do Frame24 para acessar sua conta.',
      );

      setTimeout(() => {
        if (isActivationFlow || isActivationIntent) {
          router.push(returnUrl);
        } else {
          router.push(`/${tenant_slug}/auth/login?returnUrl=${encodeURIComponent(returnUrl)}`);
        }
      }, 1200);
    } catch (err: unknown) {
      const errorMessage = extractErrorMessage(err, 'Erro ao realizar cadastro. Tente novamente.');
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const isActivation = isActivationFlow || isActivationIntent;

  return (
    <CustomerAuthFrame
      eyebrow={isActivation ? 'Ativação da conta' : 'Acesso do cliente'}
      title={isActivation ? 'Ative seu acesso' : 'Crie sua conta'}
      description={
        isActivation
          ? 'Sua conta já existe. Confirme seus dados para liberar o acesso neste cinema.'
          : 'Cadastre seus dados para acompanhar pedidos e ter seus ingressos sempre à mão.'
      }
      homeHref={`/${tenant_slug}`}
      footer={
        <p className="text-center text-sm text-foreground-muted">
          {isActivation ? 'Quer trocar de conta? ' : 'Já tem uma conta? '}
          <Link
            href={`/${tenant_slug}/auth/login`}
            className="font-semibold text-accent-red-400 hover:text-accent-red-300"
          >
            {isActivation ? 'Entrar com outra conta' : 'Fazer login'}
          </Link>
        </p>
      }
    >
      {error && (
        <div
          role="alert"
          className="mb-5 rounded-[var(--radius-md)] border border-danger/35 bg-danger/10 p-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="mb-5 rounded-[var(--radius-md)] border border-success/30 bg-success/10 p-4 text-sm text-success"
        >
          {successMessage}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="register-full-name" className={fieldLabelClassName}>
            Nome Completo
          </label>
          <input
            id="register-full-name"
            name="full_name"
            type="text"
            autoComplete="name"
            value={formData.full_name}
            onChange={handleChange}
            className={fieldClassName}
            placeholder="Seu nome"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-cpf" className={fieldLabelClassName}>
              CPF
            </label>
            <input
              id="register-cpf"
              name="cpf"
              type="text"
              autoComplete="off"
              inputMode="numeric"
              value={formData.cpf}
              onChange={handleChange}
              className={fieldClassName}
              placeholder="000.000.000-00"
              maxLength={14}
              required
            />
          </div>
          <div>
            <label htmlFor="register-phone" className={fieldLabelClassName}>
              Telefone
            </label>
            <input
              id="register-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              value={formData.phone}
              onChange={handleChange}
              className={fieldClassName}
              placeholder="(00) 00000-0000"
              maxLength={15}
              required
            />
          </div>
        </div>

        {!isActivationFlow && !isActivationIntent && (
          <div>
            <label htmlFor="register-email" className={fieldLabelClassName}>
              Email
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              className={fieldClassName}
              placeholder="seu@email.com"
              required
            />
          </div>
        )}

        {!isActivationFlow && !isActivationIntent && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="register-password" className={fieldLabelClassName}>
                Senha
              </label>
              <div className="relative">
                <input
                  id="register-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={passwordFieldClassName}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-muted hover:text-foreground transition-colors"
                >
                  {showPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.5}
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.5}
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            <div>
              <label htmlFor="register-confirm-password" className={fieldLabelClassName}>
                Confirmar Senha
              </label>
              <div className="relative">
                <input
                  id="register-confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className={passwordFieldClassName}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground-muted hover:text-foreground transition-colors"
                >
                  {showConfirmPassword ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.5}
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88"
                      />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      strokeWidth={1.5}
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="register-birthdate" className={fieldLabelClassName}>
            Data de nascimento
          </label>
          <input
            id="register-birthdate"
            name="birthdate"
            type="date"
            autoComplete="bday"
            value={formData.birthdate}
            onChange={handleChange}
            className={fieldClassName}
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={isLoading || !companyId}
            className="w-full rounded-[var(--radius-md)] bg-accent-red-500 px-5 py-3.5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(229,57,53,0.22)] transition hover:bg-accent-red-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? (
              <span className="flex items-center justify-center gap-2">
                <svg
                  className="animate-spin h-5 w-5 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                {isActivationFlow || isActivationIntent
                  ? 'Validando acesso...'
                  : 'Criando conta...'}
              </span>
            ) : companyId ? (
              isActivationFlow || isActivationIntent ? (
                'Validar Acesso'
              ) : (
                'Criar Conta'
              )
            ) : (
              'Carregando empresa...'
            )}
          </button>
        </div>
      </form>
    </CustomerAuthFrame>
  );
}
