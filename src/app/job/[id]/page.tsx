import { JobHub } from '@/components/JobHub';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function JobPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <JobHub jobId={id} />
    </div>
  );
}
