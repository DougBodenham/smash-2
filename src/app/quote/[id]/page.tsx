import { QuoteForm } from '@/components/QuoteForm';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuotePage({ params }: PageProps) {
  const { id } = await params;

  // The id can be either a quote ID (UUID) or a project ID
  // Pass it as quoteId to load the quote directly
  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <QuoteForm quoteId={id} />
    </div>
  );
}
