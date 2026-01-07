import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function GET() {
  const results: {
    budgets: unknown[];
    sections: unknown[];
    items: unknown[];
    floorQuantities: unknown[];
    orphanedSections: unknown[];
    orphanedItems: unknown[];
    errors: string[];
  } = {
    budgets: [],
    sections: [],
    items: [],
    floorQuantities: [],
    orphanedSections: [],
    orphanedItems: [],
    errors: [],
  };

  try {
    // 1. Fetch all budgets
    console.log('Fetching all budgets...');
    const { data: budgets, error: budgetsError } = await supabase
      .from('budgets')
      .select('*')
      .order('created_at', { ascending: false });

    if (budgetsError) {
      results.errors.push(`Budgets error: ${budgetsError.message} (${budgetsError.code})`);
    } else {
      results.budgets = budgets || [];
    }

    // 2. Fetch all sections
    console.log('Fetching all sections...');
    const { data: sections, error: sectionsError } = await supabase
      .from('budget_sections')
      .select('*')
      .order('budget_id', { ascending: true });

    if (sectionsError) {
      results.errors.push(`Sections error: ${sectionsError.message} (${sectionsError.code})`);
    } else {
      results.sections = sections || [];
    }

    // 3. Fetch all items
    console.log('Fetching all items...');
    const { data: items, error: itemsError } = await supabase
      .from('budget_items')
      .select('*')
      .order('budget_id', { ascending: true });

    if (itemsError) {
      results.errors.push(`Items error: ${itemsError.message} (${itemsError.code})`);
    } else {
      results.items = items || [];
    }

    // 4. Fetch all floor quantities
    console.log('Fetching all floor quantities...');
    const { data: floorQty, error: floorQtyError } = await supabase
      .from('budget_item_quantities')
      .select('*');

    if (floorQtyError) {
      results.errors.push(`Floor quantities error: ${floorQtyError.message} (${floorQtyError.code})`);
    } else {
      results.floorQuantities = floorQty || [];
    }

    // 5. Find orphaned sections (sections with invalid budget_id)
    if (budgets && sections) {
      const budgetIds = new Set((budgets as { id: string }[]).map(b => b.id));
      results.orphanedSections = (sections as { id: string; budget_id: string }[]).filter(
        s => s.budget_id && !budgetIds.has(s.budget_id)
      );
    }

    // 6. Find orphaned items (items with invalid budget_id or section_id)
    if (budgets && sections && items) {
      const budgetIds = new Set((budgets as { id: string }[]).map(b => b.id));
      const sectionIds = new Set((sections as { id: string }[]).map(s => s.id));
      results.orphanedItems = (items as { id: string; budget_id: string; section_id: string }[]).filter(
        i => (i.budget_id && !budgetIds.has(i.budget_id)) || (i.section_id && !sectionIds.has(i.section_id))
      );
    }

    // 7. Build summary
    const summary = {
      totalBudgets: results.budgets.length,
      totalSections: results.sections.length,
      totalItems: results.items.length,
      totalFloorQuantities: results.floorQuantities.length,
      orphanedSectionsCount: results.orphanedSections.length,
      orphanedItemsCount: results.orphanedItems.length,
      errorsCount: results.errors.length,
    };

    // 8. Build detailed budget info
    const budgetDetails = (results.budgets as { id: string; name: string; project_id: string; budget_type: string; status: string }[]).map(budget => {
      const budgetSections = (results.sections as { id: string; budget_id: string; name: string }[])
        .filter(s => s.budget_id === budget.id);
      const sectionIds = budgetSections.map(s => s.id);
      const budgetItems = (results.items as { id: string; section_id: string }[])
        .filter(i => sectionIds.includes(i.section_id));

      return {
        id: budget.id,
        name: budget.name,
        project_id: budget.project_id,
        budget_type: budget.budget_type,
        status: budget.status,
        sectionsCount: budgetSections.length,
        itemsCount: budgetItems.length,
        sections: budgetSections.map(s => ({
          id: s.id,
          name: s.name,
          itemsCount: (results.items as { section_id: string }[]).filter(i => i.section_id === s.id).length,
        })),
      };
    });

    return NextResponse.json({
      success: true,
      summary,
      budgetDetails,
      raw: {
        budgets: results.budgets,
        sections: results.sections,
        items: results.items,
        floorQuantities: results.floorQuantities,
      },
      orphaned: {
        sections: results.orphanedSections,
        items: results.orphanedItems,
      },
      errors: results.errors,
    });
  } catch (error) {
    console.error('Debug endpoint error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      results,
    }, { status: 500 });
  }
}
