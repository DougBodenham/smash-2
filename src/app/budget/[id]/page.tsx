import { BudgetBuilder } from '@/components/BudgetBuilder';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function BudgetPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <div className="min-h-screen py-8" style={{ backgroundColor: '#f8f8f6' }}>
      <BudgetBuilder budgetId={id} />
    </div>
  );
}
