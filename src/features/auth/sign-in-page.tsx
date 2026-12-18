import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Navigate, useLocation } from 'react-router';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from 'rgf-ds';
import { useAuth } from './auth-context';
import { t } from '@/i18n';

const signInSchema = z.object({
  email: z.string().min(1, t('auth.emailRequired')).email(t('auth.emailInvalid')),
  password: z.string().min(1, t('auth.passwordRequired')),
});

type SignInValues = z.infer<typeof signInSchema>;

export function SignInPage() {
  const { session, signIn } = useAuth();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignInValues>({ resolver: zodResolver(signInSchema) });

  if (session) {
    const from = (location.state as { from?: string } | null)?.from ?? '/buscar';
    return <Navigate to={from} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn(values.email, values.password);
    } catch {
      setFormError(t('auth.invalidCredentials'));
    }
  });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          {/* TODO(rgf-ds): CardTitle is a plain <div> and takes no `render` prop, so the page
              heading has to be announced by hand. See docs/design-system.md. */}
          <CardTitle role="heading" aria-level={1}>
            {t('auth.signInTitle')}
          </CardTitle>
          <CardDescription>{t('auth.signInSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="grid gap-4" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <Input id="email" type="email" autoComplete="email" autoFocus {...register('email')} />
              {errors.email ? (
                <p role="alert" className="text-sm text-destructive">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="password">{t('auth.password')}</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
              />
              {errors.password ? (
                <p role="alert" className="text-sm text-destructive">
                  {errors.password.message}
                </p>
              ) : null}
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
