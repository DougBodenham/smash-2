'use client';

import { Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import { QuoteData } from '@/types/quote';

const colors = {
  primary: '#1a1a1a',
  secondary: '#666666',
  accent: '#2563eb',
  border: '#e5e7eb',
  headerBg: '#f8fafc',
  tableBg: '#fafafa',
};

const styles = StyleSheet.create({
  page: {
    padding: 50,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: colors.primary,
  },

  // Header with logo placeholder
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 40,
    paddingBottom: 20,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  logoPlaceholder: {
    width: 120,
    height: 50,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 8,
    color: colors.secondary,
  },
  companyInfo: {
    textAlign: 'right',
  },
  companyName: {
    fontSize: 20,
    fontWeight: 'bold',
    letterSpacing: 2,
  },
  companyTagline: {
    fontSize: 9,
    color: colors.secondary,
    marginTop: 2,
  },

  // Quote title and reference
  titleSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
  },
  quoteTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.primary,
  },
  referenceBox: {
    backgroundColor: colors.headerBg,
    padding: 12,
    borderRadius: 4,
  },
  referenceLabel: {
    fontSize: 8,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  referenceNumber: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.accent,
    marginTop: 2,
  },

  // Client details
  detailsSection: {
    flexDirection: 'row',
    marginBottom: 30,
    gap: 60,
  },
  detailsColumn: {
    flex: 1,
  },
  detailsTitle: {
    fontSize: 8,
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detailsLabel: {
    fontSize: 8,
    color: colors.secondary,
    marginTop: 8,
  },
  detailsValue: {
    fontSize: 11,
    marginTop: 2,
  },

  // Table
  table: {
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 10,
  },
  tableHeaderText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 12,
    paddingHorizontal: 10,
    minHeight: 40,
    alignItems: 'center',
  },
  tableRowAlt: {
    backgroundColor: colors.tableBg,
  },
  colNum: {
    width: '8%',
  },
  colProduct: {
    width: '42%',
  },
  colQuantity: {
    width: '15%',
    textAlign: 'right',
  },
  colUnitPrice: {
    width: '17%',
    textAlign: 'right',
  },
  colTotal: {
    width: '18%',
    textAlign: 'right',
  },

  // Totals section
  totalsSection: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  totalsBox: {
    width: 220,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  totalsDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  totalsLabel: {
    fontSize: 10,
    color: colors.secondary,
  },
  totalsValue: {
    fontSize: 10,
    textAlign: 'right',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  grandTotalValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'right',
  },

  // Terms & Conditions footer
  termsSection: {
    position: 'absolute',
    bottom: 80,
    left: 50,
    right: 50,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  termsTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.secondary,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
  },
  termsText: {
    fontSize: 8,
    color: colors.secondary,
    lineHeight: 1.5,
  },

  // Page footer
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 50,
    right: 50,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerText: {
    fontSize: 8,
    color: colors.secondary,
  },
  footerPage: {
    fontSize: 8,
    color: colors.secondary,
  },
});

interface QuotePDFProps {
  data: QuoteData;
}

export function QuotePDF({ data }: QuotePDFProps) {
  const calculateLineTotal = (quantity: number, unitPrice: number) => {
    return quantity * unitPrice;
  };

  const calculateSubtotal = () => {
    return data.lineItems.reduce(
      (sum, item) => sum + calculateLineTotal(item.quantity, item.unitPrice),
      0
    );
  };

  const formatCurrency = (amount: number) => {
    return `£${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const subtotal = calculateSubtotal();
  const vat = subtotal * 0.2; // 20% VAT
  const grandTotal = subtotal + vat;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header with Logo */}
        <View style={styles.header}>
          <View style={styles.logoPlaceholder}>
            <Text style={styles.logoText}>TFP LOGO</Text>
          </View>
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>TFP</Text>
            <Text style={styles.companyTagline}>The Furniture Practice</Text>
            <Text style={styles.companyTagline}>Global Furniture Consultancy</Text>
          </View>
        </View>

        {/* Quote Title and Reference */}
        <View style={styles.titleSection}>
          <Text style={styles.quoteTitle}>QUOTE</Text>
          <View style={styles.referenceBox}>
            <Text style={styles.referenceLabel}>Reference Number</Text>
            <Text style={styles.referenceNumber}>{data.referenceNumber}</Text>
          </View>
        </View>

        {/* Client and Project Details */}
        <View style={styles.detailsSection}>
          <View style={styles.detailsColumn}>
            <Text style={styles.detailsTitle}>Bill To</Text>
            <Text style={styles.detailsLabel}>Client</Text>
            <Text style={styles.detailsValue}>{data.clientName || '-'}</Text>
            <Text style={styles.detailsLabel}>Project</Text>
            <Text style={styles.detailsValue}>{data.projectName || '-'}</Text>
          </View>
          <View style={styles.detailsColumn}>
            <Text style={styles.detailsTitle}>Quote Details</Text>
            <Text style={styles.detailsLabel}>Date Issued</Text>
            <Text style={styles.detailsValue}>{data.quoteDate || '-'}</Text>
            <Text style={styles.detailsLabel}>Valid Until</Text>
            <Text style={styles.detailsValue}>30 days from issue</Text>
          </View>
        </View>

        {/* Line Items Table */}
        <View style={styles.table}>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colNum]}>#</Text>
            <Text style={[styles.tableHeaderText, styles.colProduct]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colQuantity]}>Qty</Text>
            <Text style={[styles.tableHeaderText, styles.colUnitPrice]}>Unit Price</Text>
            <Text style={[styles.tableHeaderText, styles.colTotal]}>Total</Text>
          </View>

          {/* Table Rows */}
          {data.lineItems.map((item, index) => (
            <View
              key={item.id}
              style={[
                styles.tableRow,
                index % 2 === 1 ? styles.tableRowAlt : {}
              ]}
            >
              <Text style={styles.colNum}>{index + 1}</Text>
              <Text style={styles.colProduct}>{item.productName || '-'}</Text>
              <Text style={styles.colQuantity}>{item.quantity}</Text>
              <Text style={styles.colUnitPrice}>{formatCurrency(item.unitPrice)}</Text>
              <Text style={styles.colTotal}>
                {formatCurrency(calculateLineTotal(item.quantity, item.unitPrice))}
              </Text>
            </View>
          ))}
        </View>

        {/* Totals */}
        <View style={styles.totalsSection}>
          <View style={styles.totalsBox}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Subtotal</Text>
              <Text style={styles.totalsValue}>{formatCurrency(subtotal)}</Text>
            </View>
            <View style={[styles.totalsRow, styles.totalsDivider]}>
              <Text style={styles.totalsLabel}>VAT (20%)</Text>
              <Text style={styles.totalsValue}>{formatCurrency(vat)}</Text>
            </View>
            <View style={styles.grandTotalRow}>
              <Text style={styles.grandTotalLabel}>Grand Total</Text>
              <Text style={styles.grandTotalValue}>{formatCurrency(grandTotal)}</Text>
            </View>
          </View>
        </View>

        {/* Terms & Conditions */}
        <View style={styles.termsSection}>
          <Text style={styles.termsTitle}>Terms & Conditions</Text>
          <Text style={styles.termsText}>
            1. This quote is valid for 30 days from the date of issue.{'\n'}
            2. Payment terms: 50% deposit required upon order confirmation, balance due before delivery.{'\n'}
            3. Delivery lead times will be confirmed upon order placement.{'\n'}
            4. Prices are exclusive of delivery and installation unless otherwise stated.{'\n'}
            5. All goods remain the property of TFP until payment is received in full.
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            The Furniture Practice Ltd | info@tfp.com | +44 (0)20 1234 5678
          </Text>
          <Text style={styles.footerPage}>Page 1 of 1</Text>
        </View>
      </Page>
    </Document>
  );
}
