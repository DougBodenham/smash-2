import { QuoteForm } from '@/components/QuoteForm';

interface PageProps {
  params: Promise<{ jobId: string }>;
}

export default async function JobQuotePage({ params }: PageProps) {
  const { jobId } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <QuoteForm jobId={jobId} />
    </div>
  );
}
