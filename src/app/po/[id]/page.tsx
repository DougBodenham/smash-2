import { PODetail } from '@/components/PODetail';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function POPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <PODetail poId={id} />
    </div>
  );
}
