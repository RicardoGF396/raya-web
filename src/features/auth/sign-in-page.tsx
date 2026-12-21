import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useLocation } from 'react-router';
import { Button, Label } from 'rgf-ds';
import { useAuth } from './auth-context';
import { RayaMark } from '@/components/raya-mark';
import { Input } from '@/components/input';
import { PasswordInput } from '@/components/password-input';

const signInSchema = z.object({
  email: z.string().min(1, 'Escribe tu correo.').email('Ese correo no parece válido.'),
  password: z.string().min(1, 'Escribe tu contraseña.'),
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
    const from = (location.state as { from?: string } | null)?.from ?? '/asistencia';
    return <Navigate to={from} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn(values.email, values.password);
    } catch {
      setFormError('Correo o contraseña incorrectos.');
    }
  });

  return (
    <main className="min-h-dvh bg-white lg:flex">
      <div className="flex min-h-dvh flex-1 flex-col justify-between gap-12 px-6 py-8">
        <div className="mx-auto flex w-full max-w-120 items-center gap-2">
          <RayaMark size={32} variant="raised" />
          <p className="text-xl font-semibold">Raya</p>
        </div>

        <div className="mx-auto flex w-full max-w-120 flex-col gap-12">
          <div className="text-center text-sm text-slate-600">
            <h1 className="text-xl font-medium tracking-tight text-slate-700">Iniciar sesión</h1>
            <p>Completa los siguientes datos para ingresar</p>
          </div>
          <form onSubmit={onSubmit} className="grid gap-4 w-full max-w-100 mx-auto" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="email">Correo</Label>
              <Input
                size="xl"
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                {...register('email')}
              />
              {errors.email ? (
                <p role="alert" className="text-sm text-destructive">
                  {errors.email.message}
                </p>
              ) : null}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="password">Contraseña</Label>
              <PasswordInput
                size="xl"
                id="password"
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

            <Button size="lg" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Entrando…' : 'Iniciar sesión'}
            </Button>
            <Link
              to="https://wa.me/524774122683"
              target="_blank"
              className="text-sm text-center text-slate-600 underline"
            >
              ¿Necesitas ayuda?
            </Link>
          </form>
        </div>

        <div className="mx-auto flex w-full max-w-120 flex-col items-center gap-4">
          <p className="max-w-90 text-center text-sm text-slate-600">
            Toda la información en Raya es confidencial. Si tienes problemas para iniciar sesión,
            contacta a tu administrador de Raya.
          </p>
          <ul className="flex flex-wrap justify-center gap-x-6 gap-y-1 text-center text-sm text-slate-600">
            <li>2027 Raya Software</li>
            <li>León, Guanajuato</li>
            <li>Aldama Agency</li>
          </ul>
        </div>
      </div>
      <div className="hidden shrink-0 p-4 lg:block lg:w-[40%] xl:w-[42%]">
        <img
          className="sticky top-4 h-[calc(100dvh-2rem)] w-full rounded-xl object-cover"
          src="/raya-banner.jpeg"
          alt=""
        />
      </div>
    </main>
  );
}
