'use client';

import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
  pdf,
} from '@react-pdf/renderer';
import type { Budget, BudgetSection } from '@/types/budget';
import { calculateBudgetTotals, calculateSectionTotals, calculateItemTotal, calculateFloorTotalQuantity } from '@/types/budget';

// TFP Brand Colors
const colors = {
  primary: '#285742', // TFP Green
  secondary: '#1a3d2e',
  bronze: '#CD7F32',
  silver: '#C0C0C0',
  gold: '#FFD700',
  text: '#333333',
  lightGray: '#f5f5f5',
  mediumGray: '#e0e0e0',
  darkGray: '#666666',
};

// Styles
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: 'Helvetica',
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 30,
    paddingBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  logo: {
    width: 120,
    height: 40,
  },
  headerRight: {
    textAlign: 'right',
  },
  documentTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.primary,
    marginBottom: 4,
  },
  budgetTitle: {
    fontSize: 14,
    color: colors.text,
    marginBottom: 2,
  },
  statusBadge: {
    fontSize: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: 4,
  },
  projectInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    padding: 15,
    backgroundColor: colors.lightGray,
    borderRadius: 4,
  },
  infoColumn: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 8,
    color: colors.darkGray,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  infoValue: {
    fontSize: 11,
    color: colors.text,
    fontWeight: 'bold',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 25,
  },
  summaryCard: {
    flex: 1,
    padding: 12,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.mediumGray,
  },
  summaryTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  summaryLabel: {
    fontSize: 9,
    color: colors.darkGray,
  },
  summaryValue: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  summaryTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.mediumGray,
  },
  summaryTotalLabel: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  summaryTotalValue: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  summaryMeta: {
    fontSize: 8,
    color: colors.darkGray,
    marginTop: 6,
  },
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    backgroundColor: colors.primary,
    padding: 10,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  sectionTotal: {
    fontSize: 11,
    color: '#ffffff',
    fontWeight: 'bold',
  },
  table: {
    borderWidth: 1,
    borderColor: colors.mediumGray,
    borderTopWidth: 0,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: colors.lightGray,
    borderBottomWidth: 1,
    borderBottomColor: colors.mediumGray,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.mediumGray,
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tableRowAlt: {
    backgroundColor: '#fafafa',
  },
  colTypology: { flex: 2.5, paddingRight: 8 },
  colCategory: { flex: 1.5, paddingRight: 8 },
  colQty: { width: 40, textAlign: 'right' },
  colBronze: { width: 55, textAlign: 'right', backgroundColor: '#fdf4e8' },
  colSilver: { width: 55, textAlign: 'right', backgroundColor: '#f5f5f5' },
  colGold: { width: 55, textAlign: 'right', backgroundColor: '#fffde7' },
  colHybrid: { width: 50, textAlign: 'center' },
  colTotal: { width: 70, textAlign: 'right', fontWeight: 'bold' },
  headerText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.darkGray,
    textTransform: 'uppercase',
  },
  cellText: {
    fontSize: 9,
    color: colors.text,
  },
  tableFooter: {
    flexDirection: 'row',
    backgroundColor: colors.lightGray,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  footerLabel: {
    flex: 1,
    fontSize: 9,
    fontWeight: 'bold',
    color: colors.text,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.mediumGray,
  },
  footerText: {
    fontSize: 8,
    color: colors.darkGray,
  },
  pageNumber: {
    fontSize: 8,
    color: colors.darkGray,
  },
});

// Format currency
function formatCurrency(value: number, currency: string = 'GBP'): string {
  const symbols: Record<string, string> = { GBP: '£', USD: '$', EUR: '€' };
  return `${symbols[currency] || '£'}${value.toLocaleString('en-GB', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

// Format date
function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Get status color
function getStatusColor(status: string): { bg: string; text: string } {
  const statusColors: Record<string, { bg: string; text: string }> = {
    draft: { bg: '#fef3c7', text: '#92400e' },
    issued: { bg: '#dbeafe', text: '#1e40af' },
    approved: { bg: '#d1fae5', text: '#065f46' },
  };
  return statusColors[status] || statusColors.draft;
}

// Get hybrid tier display
function getHybridTierDisplay(tier: string): { label: string; color: string } {
  const tierDisplay: Record<string, { label: string; color: string }> = {
    bronze: { label: 'B', color: colors.bronze },
    silver: { label: 'S', color: colors.silver },
    gold: { label: 'G', color: colors.gold },
  };
  return tierDisplay[tier] || tierDisplay.bronze;
}

// Section Component
function SectionTable({ section, currency, isMultiFloor }: { section: BudgetSection; currency: string; isMultiFloor: boolean }) {
  const sectionTotals = calculateSectionTotals(section);

  return (
    <View style={styles.section} wrap={false}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{section.name}</Text>
        <Text style={styles.sectionTotal}>
          {section.items.length} items | {formatCurrency(sectionTotals.hybrid, currency)}
        </Text>
      </View>
      <View style={styles.table}>
        {/* Table Header */}
        <View style={styles.tableHeader}>
          <View style={styles.colTypology}>
            <Text style={styles.headerText}>Typology</Text>
          </View>
          <View style={styles.colCategory}>
            <Text style={styles.headerText}>Category</Text>
          </View>
          <View style={styles.colQty}>
            <Text style={styles.headerText}>Qty</Text>
          </View>
          <View style={styles.colBronze}>
            <Text style={styles.headerText}>Bronze</Text>
          </View>
          <View style={styles.colSilver}>
            <Text style={styles.headerText}>Silver</Text>
          </View>
          <View style={styles.colGold}>
            <Text style={styles.headerText}>Gold</Text>
          </View>
          <View style={styles.colHybrid}>
            <Text style={styles.headerText}>Tier</Text>
          </View>
          <View style={styles.colTotal}>
            <Text style={styles.headerText}>Total</Text>
          </View>
        </View>

        {/* Table Rows */}
        {section.items.map((item, idx) => {
          const qty = isMultiFloor ? calculateFloorTotalQuantity(item) : item.quantity;
          const total = qty * item[item.hybridTier];
          const tierInfo = getHybridTierDisplay(item.hybridTier);

          return (
            <View key={item.id} style={[styles.tableRow, idx % 2 === 1 ? styles.tableRowAlt : {}]}>
              <View style={styles.colTypology}>
                <Text style={styles.cellText}>{item.typology || '-'}</Text>
              </View>
              <View style={styles.colCategory}>
                <Text style={styles.cellText}>{item.category || '-'}</Text>
              </View>
              <View style={styles.colQty}>
                <Text style={styles.cellText}>{qty}</Text>
              </View>
              <View style={styles.colBronze}>
                <Text style={styles.cellText}>{formatCurrency(item.bronze, currency)}</Text>
              </View>
              <View style={styles.colSilver}>
                <Text style={styles.cellText}>{formatCurrency(item.silver, currency)}</Text>
              </View>
              <View style={styles.colGold}>
                <Text style={styles.cellText}>{formatCurrency(item.gold, currency)}</Text>
              </View>
              <View style={styles.colHybrid}>
                <Text style={[styles.cellText, { color: tierInfo.color, fontWeight: 'bold' }]}>
                  {tierInfo.label}
                </Text>
              </View>
              <View style={styles.colTotal}>
                <Text style={[styles.cellText, { fontWeight: 'bold' }]}>
                  {formatCurrency(total, currency)}
                </Text>
              </View>
            </View>
          );
        })}

        {/* Table Footer */}
        <View style={styles.tableFooter}>
          <Text style={styles.footerLabel}>Section Total</Text>
          <View style={styles.colBronze}>
            <Text style={[styles.cellText, { fontWeight: 'bold' }]}>
              {formatCurrency(sectionTotals.bronze, currency)}
            </Text>
          </View>
          <View style={styles.colSilver}>
            <Text style={[styles.cellText, { fontWeight: 'bold' }]}>
              {formatCurrency(sectionTotals.silver, currency)}
            </Text>
          </View>
          <View style={styles.colGold}>
            <Text style={[styles.cellText, { fontWeight: 'bold' }]}>
              {formatCurrency(sectionTotals.gold, currency)}
            </Text>
          </View>
          <View style={styles.colHybrid} />
          <View style={styles.colTotal}>
            <Text style={[styles.cellText, { fontWeight: 'bold' }]}>
              {formatCurrency(sectionTotals.hybrid, currency)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

// PDF Document Component
interface BudgetPDFDocumentProps {
  budget: Budget;
  projectName?: string;
  clientName?: string;
}

function BudgetPDFDocument({ budget, projectName, clientName }: BudgetPDFDocumentProps) {
  const totals = calculateBudgetTotals(budget);
  const statusColor = getStatusColor(budget.status);
  const isMultiFloor = budget.type === 'multi-floor';

  const tiers: Array<{
    key: 'bronze' | 'silver' | 'gold' | 'hybrid';
    label: string;
    bgColor: string;
    textColor: string;
  }> = [
    { key: 'bronze', label: 'Bronze', bgColor: '#fdf4e8', textColor: '#92400e' },
    { key: 'silver', label: 'Silver', bgColor: '#f5f5f5', textColor: '#4b5563' },
    { key: 'gold', label: 'Gold', bgColor: '#fffde7', textColor: '#92400e' },
    { key: 'hybrid', label: 'Hybrid', bgColor: '#f0fdf4', textColor: '#166534' },
  ];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Image src="/tfp-logo.png" style={styles.logo} />
          </View>
          <View style={styles.headerRight}>
            <Text style={styles.documentTitle}>Budget Proposal</Text>
            <Text style={styles.budgetTitle}>{budget.title}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: statusColor.bg },
              ]}
            >
              <Text style={{ color: statusColor.text, fontWeight: 'bold' }}>
                {budget.status.toUpperCase()}
              </Text>
            </View>
          </View>
        </View>

        {/* Project Info */}
        <View style={styles.projectInfo}>
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Client</Text>
            <Text style={styles.infoValue}>{clientName || 'N/A'}</Text>
          </View>
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Project</Text>
            <Text style={styles.infoValue}>{projectName || 'N/A'}</Text>
          </View>
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Head Count</Text>
            <Text style={styles.infoValue}>{budget.headCount.toLocaleString()}</Text>
          </View>
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Area (Sq Ft)</Text>
            <Text style={styles.infoValue}>{budget.areaSqFt.toLocaleString()}</Text>
          </View>
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Date</Text>
            <Text style={styles.infoValue}>{formatDate(budget.updatedAt || budget.createdAt)}</Text>
          </View>
        </View>

        {/* Summary Cards */}
        <View style={styles.summaryGrid}>
          {tiers.map((tier) => {
            const tierTotals = totals[tier.key];
            return (
              <View key={tier.key} style={[styles.summaryCard, { backgroundColor: tier.bgColor }]}>
                <Text style={[styles.summaryTitle, { color: tier.textColor }]}>{tier.label}</Text>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Furniture</Text>
                  <Text style={styles.summaryValue}>{formatCurrency(tierTotals.furnitureTotal, budget.currency)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>D&I</Text>
                  <Text style={styles.summaryValue}>{formatCurrency(tierTotals.deliveryInstallation, budget.currency)}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Consultancy</Text>
                  <Text style={styles.summaryValue}>{formatCurrency(tierTotals.consultancy, budget.currency)}</Text>
                </View>
                <View style={styles.summaryTotal}>
                  <Text style={styles.summaryTotalLabel}>TOTAL</Text>
                  <Text style={[styles.summaryTotalValue, { color: tier.textColor }]}>
                    {formatCurrency(tierTotals.grandTotal, budget.currency)}
                  </Text>
                </View>
                <Text style={styles.summaryMeta}>
                  Per Head: {formatCurrency(tierTotals.costPerHead, budget.currency)} | Per Sq Ft: {formatCurrency(tierTotals.costPerSqFt, budget.currency)}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            The Furniture Practice | Budget Proposal | {formatDate(new Date().toISOString())}
          </Text>
          <Text
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>

      {/* Line Items Pages */}
      <Page size="A4" style={styles.page}>
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', color: colors.primary, marginBottom: 5 }}>
            Line Item Breakdown
          </Text>
          <Text style={{ fontSize: 10, color: colors.darkGray }}>
            {budget.title} | {isMultiFloor ? 'Multi-Floor Budget' : 'Standard Budget'}
          </Text>
        </View>

        {/* Sections */}
        {budget.sections.map((section) => (
          <SectionTable key={section.id} section={section} currency={budget.currency} isMultiFloor={isMultiFloor} />
        ))}

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text style={styles.footerText}>
            The Furniture Practice | Budget Proposal | {formatDate(new Date().toISOString())}
          </Text>
          <Text
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </Page>
    </Document>
  );
}

// Export function to generate and download PDF
export async function exportBudgetToPDF(
  budget: Budget,
  projectName?: string,
  clientName?: string
): Promise<void> {
  const blob = await pdf(
    <BudgetPDFDocument budget={budget} projectName={projectName} clientName={clientName} />
  ).toBlob();

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${budget.title.replace(/\s+/g, '_')}_Budget_${new Date().toISOString().split('T')[0]}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
