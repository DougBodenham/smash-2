'use client';

import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import type { QuoteData, HeadingRow, SubheadingRow, LineItemRow, QuoteRow } from '@/types/quote';

// TFP Brand Colors
const colors = {
  darkGreen: '#285742',
  tfpGreen: '#0D5C4B',
  black: '#100c08',
  grey: '#6b7280',
  lightGrey: '#e5e5e5',
  white: '#FFFFFF',
  tableAlt: '#fafafa',
};

// Standard T&Cs content
const STANDARD_CONSIDERATIONS = [
  'All prices are in {currency} and are exclusive of VAT',
  'Costs may vary according to final quantities, layout and specification',
  'Delivery and installation is based on our full use of passenger/goods lift during normal working hours',
  '4 Weeks notice will be required on any start date delays',
  'The Furniture Practice terms and conditions apply',
  'Standard payment terms: 70% deposit on order, 30% balance 14 days from the date of invoice',
  'For quotes below £3,000, 100% deposit will apply',
  'This quotation is valid for 30 days from date of quotation.',
  'E & OE.'
];

const styles = StyleSheet.create({
  page: {
    padding: 40,
    paddingBottom: 60,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: colors.black,
    backgroundColor: colors.white,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  logo: {
    width: 100,
    height: 'auto',
    objectFit: 'contain',
  },
  headerRight: {
    textAlign: 'right',
  },
  projectTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.darkGreen,
  },
  date: {
    fontSize: 10,
    color: colors.grey,
    marginTop: 4,
  },

  // Address section
  addressSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  addressColumn: {
    width: '30%',
  },
  addressLabel: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  addressText: {
    fontSize: 9,
    lineHeight: 1.4,
    color: colors.black,
  },
  attn: {
    fontSize: 9,
    fontStyle: 'italic',
    marginTop: 8,
    color: colors.grey,
  },

  // Section title
  sectionTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    backgroundColor: colors.tfpGreen,
    color: colors.white,
    padding: 6,
    paddingLeft: 10,
    marginTop: 15,
    marginBottom: 0,
  },

  // Table styles
  table: {
    borderWidth: 1,
    borderColor: colors.lightGrey,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    minHeight: 22,
    alignItems: 'center',
  },
  tableRowAlt: {
    backgroundColor: colors.tableAlt,
  },
  cell: {
    padding: 4,
    fontSize: 8,
  },
  cellHeader: {
    padding: 4,
    fontSize: 7,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    color: colors.grey,
  },
  cellRight: {
    textAlign: 'right',
  },

  // Job separator
  jobSeparator: {
    backgroundColor: '#e8e8e8',
    padding: 6,
    paddingLeft: 10,
    fontSize: 9,
    fontWeight: 'bold',
    marginTop: 15,
    color: colors.darkGreen,
  },

  // Total row
  totalRow: {
    flexDirection: 'row',
    backgroundColor: '#f0f0f0',
    borderTopWidth: 2,
    borderTopColor: colors.tfpGreen,
    minHeight: 24,
    alignItems: 'center',
  },
  totalLabel: {
    padding: 4,
    fontSize: 8,
    fontWeight: 'bold',
  },
  totalValue: {
    padding: 4,
    fontSize: 8,
    fontWeight: 'bold',
    textAlign: 'right',
  },

  // Terms section
  termsSection: {
    marginTop: 25,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.lightGrey,
  },
  termsTitle: {
    fontSize: 10,
    fontWeight: 'bold',
    marginBottom: 10,
    color: colors.darkGreen,
  },
  termItem: {
    fontSize: 8,
    marginBottom: 3,
    color: '#444',
    lineHeight: 1.4,
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 25,
    left: 40,
    right: 40,
    textAlign: 'center',
    fontSize: 8,
    color: colors.grey,
  },

  // Thumbnail
  thumbnail: {
    width: 25,
    height: 25,
    objectFit: 'contain',
  },

  // Heading/subheading display in table
  headingRow: {
    flexDirection: 'row',
    backgroundColor: '#e8f4f0',
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
    minHeight: 20,
    alignItems: 'center',
  },
  subheadingRow: {
    flexDirection: 'row',
    backgroundColor: '#f5f9f7',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    minHeight: 18,
    alignItems: 'center',
  },
  headingText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.darkGreen,
    padding: 4,
  },
  subheadingText: {
    fontSize: 8,
    fontStyle: 'italic',
    color: colors.grey,
    padding: 4,
    paddingLeft: 12,
  },
});

// Helper functions
function formatCurrency(amount: number, currency: string): string {
  const symbols: Record<string, string> = { GBP: '£', USD: '$', EUR: '€', INR: '₹' };
  const symbol = symbols[currency] || currency + ' ';
  return `${symbol}${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(date: string | null): string {
  if (!date) return '-';
  const d = new Date(date);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getSafeImageUrl(value: string | undefined): string | null {
  if (!value) return null;
  if (value.startsWith('http://') || value.startsWith('https://')) {
    return value;
  }
  return null;
}

// Props interface
interface SchedulePDFProps {
  data: QuoteData;
  projectName: string;
  clientName: string;
  tfpContactName: string;
  tfpContactEmail: string;
  tfpContactTel: string;
  clientContactName: string;
  projectContactName: string;
  jobNumber: string;
  jobDescription: string;
  installDate?: string;
  deliveryInstallation?: number;
}

// Group rows by job number
function groupRowsByJob(rows: QuoteRow[]): Map<string, QuoteRow[]> {
  const jobGroups = new Map<string, QuoteRow[]>();
  let currentJobNumber = '';

  for (const row of rows) {
    if (row.type === 'heading') {
      currentJobNumber = row.jobNumber || 'Unknown';
    }

    if (!jobGroups.has(currentJobNumber)) {
      jobGroups.set(currentJobNumber, []);
    }
    jobGroups.get(currentJobNumber)!.push(row);
  }

  return jobGroups;
}

// Calculate totals for a job
function calculateJobTotal(rows: QuoteRow[]): number {
  return rows.reduce((sum, row) => {
    if (row.type === 'lineItem') {
      return sum + (row.quantity * row.unitPrice);
    }
    return sum;
  }, 0);
}

export const SchedulePDF = ({
  data,
  projectName,
  clientName,
  tfpContactName,
  tfpContactEmail,
  tfpContactTel,
  clientContactName,
  projectContactName,
  jobNumber,
  jobDescription,
  installDate,
  deliveryInstallation = 0,
}: SchedulePDFProps) => {
  const currency = data.sellingCurrency;
  const jobGroups = groupRowsByJob(data.rows);

  // Build job summaries
  const jobSummaries: Array<{
    jobNumber: string;
    quoteReference: string;
    description: string;
    installDate: string;
    productTotal: number;
    diTotal: number;
    total: number;
  }> = [];

  let grandProductTotal = 0;
  const grandDITotal = deliveryInstallation;

  for (const [jn, rows] of jobGroups) {
    if (!jn) continue;
    const firstHeading = rows.find((r): r is HeadingRow => r.type === 'heading');
    const productTotal = calculateJobTotal(rows);
    grandProductTotal += productTotal;

    jobSummaries.push({
      jobNumber: jn,
      quoteReference: data.referenceNumber,
      description: firstHeading?.title || '',
      installDate: installDate || '-',
      productTotal,
      diTotal: jn === jobNumber ? deliveryInstallation : 0,
      total: productTotal + (jn === jobNumber ? deliveryInstallation : 0),
    });
  }

  // If no jobs found, create default
  if (jobSummaries.length === 0) {
    const productTotal = calculateJobTotal(data.rows);
    grandProductTotal = productTotal;
    jobSummaries.push({
      jobNumber: jobNumber || '-',
      quoteReference: data.referenceNumber,
      description: jobDescription || '-',
      installDate: installDate || '-',
      productTotal,
      diTotal: deliveryInstallation,
      total: productTotal + deliveryInstallation,
    });
  }

  const grandTotal = grandProductTotal + grandDITotal;

  // Track item numbers across all jobs
  let itemNumber = 0;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <Image src="/tfp-logo.png" style={styles.logo} />
          <View style={styles.headerRight}>
            <Text style={styles.projectTitle}>{projectName || data.projectName}</Text>
            <Text style={styles.date}>Date: {formatDate(data.quoteDate)}</Text>
          </View>
        </View>

        {/* Address Section */}
        <View style={styles.addressSection}>
          <View style={styles.addressColumn}>
            <Text style={styles.addressLabel}>Client Address</Text>
            <Text style={styles.addressText}>{clientName || data.clientName}</Text>
            <Text style={styles.addressText}>{data.invoiceAddress.addressLine1}</Text>
            {data.invoiceAddress.addressLine2 && (
              <Text style={styles.addressText}>{data.invoiceAddress.addressLine2}</Text>
            )}
            <Text style={styles.addressText}>
              {data.invoiceAddress.city} {data.invoiceAddress.postcode}
            </Text>
            <Text style={styles.addressText}>{data.invoiceAddress.country}</Text>
            {clientContactName && (
              <Text style={styles.attn}>Attn: {clientContactName}</Text>
            )}
          </View>

          <View style={styles.addressColumn}>
            <Text style={styles.addressLabel}>Project Address</Text>
            <Text style={styles.addressText}>{data.deliveryAddress.addressLine1}</Text>
            {data.deliveryAddress.addressLine2 && (
              <Text style={styles.addressText}>{data.deliveryAddress.addressLine2}</Text>
            )}
            <Text style={styles.addressText}>
              {data.deliveryAddress.city} {data.deliveryAddress.postcode}
            </Text>
            <Text style={styles.addressText}>{data.deliveryAddress.country}</Text>
            {projectContactName && (
              <Text style={styles.attn}>Attn: {projectContactName}</Text>
            )}
          </View>

          <View style={styles.addressColumn}>
            <Text style={styles.addressLabel}>TFP Contact</Text>
            <Text style={styles.addressText}>{tfpContactName || data.tfpContact.name}</Text>
            {(tfpContactTel || data.tfpContact.tel) && (
              <Text style={styles.addressText}>Tel: {tfpContactTel || data.tfpContact.tel}</Text>
            )}
            {(tfpContactEmail || data.tfpContact.email) && (
              <Text style={styles.addressText}>{tfpContactEmail || data.tfpContact.email}</Text>
            )}
          </View>
        </View>

        {/* Job Summary Table */}
        <Text style={styles.sectionTitle}>Job Summary</Text>
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.cellHeader, { width: '12%' }]}>Job #</Text>
            <Text style={[styles.cellHeader, { width: '14%' }]}>Quote Ref</Text>
            <Text style={[styles.cellHeader, { width: '22%' }]}>Description</Text>
            <Text style={[styles.cellHeader, { width: '12%' }]}>Install</Text>
            <Text style={[styles.cellHeader, { width: '13%' }, styles.cellRight]}>Product</Text>
            <Text style={[styles.cellHeader, { width: '13%' }, styles.cellRight]}>D&I</Text>
            <Text style={[styles.cellHeader, { width: '14%' }, styles.cellRight]}>Total</Text>
          </View>
          {jobSummaries.map((job, idx) => (
            <View key={job.jobNumber} style={[styles.tableRow, idx % 2 ? styles.tableRowAlt : {}]}>
              <Text style={[styles.cell, { width: '12%' }]}>{job.jobNumber}</Text>
              <Text style={[styles.cell, { width: '14%' }]}>{job.quoteReference}</Text>
              <Text style={[styles.cell, { width: '22%' }]}>{job.description}</Text>
              <Text style={[styles.cell, { width: '12%' }]}>{job.installDate}</Text>
              <Text style={[styles.cell, { width: '13%' }, styles.cellRight]}>
                {formatCurrency(job.productTotal, currency)}
              </Text>
              <Text style={[styles.cell, { width: '13%' }, styles.cellRight]}>
                {formatCurrency(job.diTotal, currency)}
              </Text>
              <Text style={[styles.cell, { width: '14%' }, styles.cellRight]}>
                {formatCurrency(job.total, currency)}
              </Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { width: '60%' }]}>Total (ex VAT)</Text>
            <Text style={[styles.totalValue, { width: '13%' }]}>
              {formatCurrency(grandProductTotal, currency)}
            </Text>
            <Text style={[styles.totalValue, { width: '13%' }]}>
              {formatCurrency(grandDITotal, currency)}
            </Text>
            <Text style={[styles.totalValue, { width: '14%' }]}>
              {formatCurrency(grandTotal, currency)}
            </Text>
          </View>
        </View>

        {/* Line Items by Job */}
        {Array.from(jobGroups.entries()).map(([jn, rows]) => {
          if (!jn) return null;
          let currentHeading = '';
          let currentSubheading = '';

          return (
            <View key={jn} wrap={false}>
              <Text style={styles.jobSeparator}>Job number: {jn}</Text>
              <View style={styles.table}>
                <View style={styles.tableHeader}>
                  <Text style={[styles.cellHeader, { width: '5%' }]}>#</Text>
                  <Text style={[styles.cellHeader, { width: '12%' }]}>Heading</Text>
                  <Text style={[styles.cellHeader, { width: '12%' }]}>Location</Text>
                  <Text style={[styles.cellHeader, { width: '28%' }]}>Description</Text>
                  <Text style={[styles.cellHeader, { width: '5%' }]}>Img</Text>
                  <Text style={[styles.cellHeader, { width: '14%' }]}>Supplier</Text>
                  <Text style={[styles.cellHeader, { width: '6%' }]}>Qty</Text>
                  <Text style={[styles.cellHeader, { width: '9%' }, styles.cellRight]}>Unit</Text>
                  <Text style={[styles.cellHeader, { width: '9%' }, styles.cellRight]}>Total</Text>
                </View>
                {rows.map((row, idx) => {
                  if (row.type === 'heading') {
                    currentHeading = row.title;
                    currentSubheading = '';
                    return (
                      <View key={row.id} style={styles.headingRow}>
                        <Text style={[styles.headingText, { width: '100%' }]}>{row.title}</Text>
                      </View>
                    );
                  }

                  if (row.type === 'subheading') {
                    currentSubheading = row.title;
                    return (
                      <View key={row.id} style={styles.subheadingRow}>
                        <Text style={[styles.subheadingText, { width: '100%' }]}>{row.title}</Text>
                      </View>
                    );
                  }

                  if (row.type === 'lineItem') {
                    itemNumber++;
                    const imageUrl = getSafeImageUrl(row.image);
                    return (
                      <View key={row.id} style={[styles.tableRow, idx % 2 ? styles.tableRowAlt : {}]}>
                        <Text style={[styles.cell, { width: '5%' }]}>{itemNumber}</Text>
                        <Text style={[styles.cell, { width: '12%' }]}>{currentHeading}</Text>
                        <Text style={[styles.cell, { width: '12%' }]}>{currentSubheading}</Text>
                        <Text style={[styles.cell, { width: '28%' }]}>{row.productName}</Text>
                        <View style={[styles.cell, { width: '5%' }]}>
                          {imageUrl && <Image src={imageUrl} style={styles.thumbnail} />}
                        </View>
                        <Text style={[styles.cell, { width: '14%' }]}>{row.vendor}</Text>
                        <Text style={[styles.cell, { width: '6%' }]}>{row.quantity}</Text>
                        <Text style={[styles.cell, { width: '9%' }, styles.cellRight]}>
                          {formatCurrency(row.unitPrice, currency)}
                        </Text>
                        <Text style={[styles.cell, { width: '9%' }, styles.cellRight]}>
                          {formatCurrency(row.quantity * row.unitPrice, currency)}
                        </Text>
                      </View>
                    );
                  }

                  return null;
                })}
              </View>
            </View>
          );
        })}

        {/* Terms & Conditions */}
        <View style={styles.termsSection}>
          <Text style={styles.termsTitle}>Standard Considerations</Text>
          {STANDARD_CONSIDERATIONS.map((term, idx) => (
            <Text key={idx} style={styles.termItem}>
              • {term.replace('{currency}', currency)}
            </Text>
          ))}
        </View>

        {/* Footer with page numbers */}
        <Text
          style={styles.footer}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
};

export default SchedulePDF;
