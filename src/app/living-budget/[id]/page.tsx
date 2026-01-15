import { LivingBudgetBuilder } from '@/components/LivingBudgetBuilder';
import { createClient } from '@/lib/supabase/server';

interface PageProps {
  params: Promise<{ id: string }>;
}

interface BudgetWithProject {
  id: string;
  project_id: string;
  project: {
    id: string;
    name: string;
  } | null;
}

export default async function LivingBudgetPage({ params }: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  // Use any to bypass type checking for tables not yet in generated types
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as any;

  // Fetch budget to get project info
  const { data: budget } = await db
    .from('living_budgets')
    .select(`
      id,
      project_id,
      project:projects(id, name)
    `)
    .eq('id', id)
    .single() as { data: BudgetWithProject | null };

  return (
    <LivingBudgetBuilder
      budgetId={id}
      projectId={budget?.project?.id}
      projectName={budget?.project?.name}
    />
  );
}
