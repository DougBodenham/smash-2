'use client';

import { useParams } from 'next/navigation';
import OptionsBoard from '@/components/OptionsBoard';

export default function OptionsBoardPage() {
  const params = useParams();
  const budgetId = params.budgetId as string;

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f8f8f6' }}>
      <OptionsBoard budgetId={budgetId} />
    </div>
  );
}
