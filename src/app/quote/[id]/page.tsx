import { QuoteForm } from '@/components/QuoteForm';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function QuotePage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <QuoteForm projectId={id} />
    </div>
  );
}
