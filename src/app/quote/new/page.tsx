import { QuoteForm } from '@/components/QuoteForm';

interface PageProps {
  searchParams: Promise<{ projectId?: string }>;
}

export default async function NewQuotePage({ searchParams }: PageProps) {
  const { projectId } = await searchParams;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <QuoteForm projectId={projectId} />
    </div>
  );
}
