import { ResourceSchedule } from '@/components/ResourceSchedule';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ResourcesPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <div className="max-w-[95vw] mx-auto">
        <ResourceSchedule projectId={id} />
      </div>
    </div>
  );
}
