'use client';

import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { QuoteData } from '@/types/quote';

// TFP Brand Colors
const colors = {
  darkGreen: '#285742',
  black: '#100c08',
  grey: '#6b7280',
  lightGrey: '#e5e5e5',
  white: '#ffffff',
};

const styles = StyleSheet.create({
  page: {
    padding: 50,
    fontFamily: 'Helvetica',
    fontSize: 10,
    color: colors.black,
    backgroundColor: colors.white,
  },

  // Header with logo
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 40,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  logo: {
    width: 140,
    height: 'auto',
    objectFit: 'contain',
  },
  companyInfo: {
    textAlign: 'right',
  },
  companyName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: colors.darkGreen,
    letterSpacing: 1,
  },
  companyTagline: {
    fontSize: 9,
    color: colors.grey,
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
    color: colors.black,
  },
  referenceBox: {
    padding: 12,
  },
  referenceLabel: {
    fontSize: 8,
    color: colors.grey,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  referenceNumber: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.darkGreen,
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
    color: colors.grey,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  detailsLabel: {
    fontSize: 8,
    color: colors.grey,
    marginTop: 8,
  },
  detailsValue: {
    fontSize: 11,
    color: colors.black,
    marginTop: 2,
  },

  // Table
  table: {
    marginBottom: 20,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: colors.darkGreen,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  tableHeaderText: {
    color: colors.white,
    fontSize: 8,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
    paddingVertical: 8,
    paddingHorizontal: 8,
    minHeight: 45,
    alignItems: 'center',
  },
  tableRowAlt: {
    backgroundColor: '#fafafa',
  },
  // Column widths with image
  colImage: {
    width: '10%',
    paddingRight: 8,
  },
  colNum: {
    width: '6%',
    color: colors.black,
  },
  colProduct: {
    width: '34%',
    color: colors.black,
    paddingRight: 8,
  },
  colQuantity: {
    width: '12%',
    textAlign: 'right',
    color: colors.black,
  },
  colUnitPrice: {
    width: '18%',
    textAlign: 'right',
    color: colors.black,
  },
  colTotal: {
    width: '20%',
    textAlign: 'right',
    color: colors.black,
  },

  // Product thumbnail
  productImage: {
    width: 35,
    height: 35,
    objectFit: 'cover',
    borderRadius: 2,
  },
  imagePlaceholder: {
    width: 35,
    height: 35,
    backgroundColor: '#f3f4f6',
    borderRadius: 2,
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
    borderTopColor: colors.lightGrey,
  },
  totalsLabel: {
    fontSize: 10,
    color: colors.grey,
  },
  totalsValue: {
    fontSize: 10,
    color: colors.black,
    textAlign: 'right',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.darkGreen,
    paddingVertical: 12,
    paddingHorizontal: 12,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.white,
  },
  grandTotalValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.white,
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
    borderTopColor: colors.lightGrey,
  },
  termsTitle: {
    fontSize: 7,
    fontWeight: 'bold',
    color: colors.grey,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 6,
  },
  termsText: {
    fontSize: 7,
    color: colors.grey,
    lineHeight: 1.4,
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
    borderTopColor: colors.lightGrey,
  },
  footerText: {
    fontSize: 7,
    color: colors.grey,
  },
  footerPage: {
    fontSize: 7,
    color: colors.grey,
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
  const vat = subtotal * 0.2;
  const grandTotal = subtotal + vat;

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header with Logo */}
        <View style={styles.header}>
          <Image style={styles.logo} src="/tfp-logo.png" />
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>THE FURNITURE PRACTICE</Text>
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
          <View style={styles.tableHeader}>
            <View style={styles.colImage} />
            <Text style={[styles.tableHeaderText, styles.colNum]}>#</Text>
            <Text style={[styles.tableHeaderText, styles.colProduct]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colQuantity]}>Qty</Text>
            <Text style={[styles.tableHeaderText, styles.colUnitPrice]}>Unit Price</Text>
            <Text style={[styles.tableHeaderText, styles.colTotal]}>Total</Text>
          </View>

          {data.lineItems.map((item, index) => (
            <View
              key={item.id}
              style={[
                styles.tableRow,
                index % 2 === 1 ? styles.tableRowAlt : {}
              ]}
            >
              <View style={styles.colImage}>
                {item.image ? (
                  <Image style={styles.productImage} src={item.image} />
                ) : (
                  <View style={styles.imagePlaceholder} />
                )}
              </View>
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
            The Furniture Practice Ltd | info@thefurniturepractice.com | +44 (0)20 1234 5678
          </Text>
          <Text style={styles.footerPage}>Page 1 of 1</Text>
        </View>
      </Page>
    </Document>
  );
}
