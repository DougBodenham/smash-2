import { ProjectHub } from '@/components/ProjectHub';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <ProjectHub projectId={id} />
    </div>
  );
}
