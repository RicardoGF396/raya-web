import {
  Alert,
  AlertDescription,
  AlertTitle,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from 'rgf-ds';

/**
 * Shown when the deployment is missing its environment variables. It must not depend on
 * anything configurable, so it imports neither the API client nor Supabase.
 */
export function ConfigErrorScreen({ issues }: { issues: string[] }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader>
          {/* TODO(rgf-ds): CardTitle takes no `render` prop. See docs/design-system.md (DS-01). */}
          <CardTitle role="heading" aria-level={1}>
            Falta configurar Raya
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Alert variant="destructive">
            <AlertTitle>Estas variables de entorno no están definidas o no son válidas:</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {issues.map((issue) => (
                  <li key={issue}>
                    <code>{issue}</code>
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
          <p className="text-sm text-muted-foreground">
            Agrégalas en el proyecto (Settings → Environment Variables en Vercel, o el archivo .env
            en local) y vuelve a desplegar.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
