import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

import { PageContainer } from '@/components/layout/app-shell';
import { Button, Card } from '@/components/ui/primitives';

/** Friendly fallback for unknown routes once the user is signed in. */
export function NotFoundPage() {
  return (
    <PageContainer>
      <Card className="flex flex-col items-center gap-3 p-16 text-center">
        <p className="font-serif text-5xl font-semibold text-moss-700">404</p>
        <p className="font-serif text-xl font-semibold text-ink">Página não encontrada</p>
        <p className="max-w-sm text-sm text-muted">
          O endereço acessado não existe ou foi movido. Volte ao painel para continuar.
        </p>
        <Button asChild className="mt-2">
          <Link to="/">
            <ArrowLeft className="size-4" /> Voltar ao painel
          </Link>
        </Button>
      </Card>
    </PageContainer>
  );
}
