'use client';

import { Document, Page, Text, View, StyleSheet, Image } from '@react-pdf/renderer';
import { QuoteData, QuoteRow, HeadingRow, SubheadingRow, LineItemRow, Address } from '@/types/quote';

// TFP Brand Colors
const colors = {
  darkGreen: '#285742',
  black: '#100c08',
  grey: '#6b7280',
  lightGrey: '#e5e5e5',
  white: '#FFFFFF',
};

const styles = StyleSheet.create({
  page: {
    padding: 40,
    paddingBottom: 80, // Space for fixed footer
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: colors.black,
    backgroundColor: colors.white,
  },

  // Header with logo - smaller logo (60% of original 140 = 84)
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 25,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  logo: {
    width: 84,
    height: 'auto',
    objectFit: 'contain',
  },
  headerRight: {
    textAlign: 'right',
  },
  quoteTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.darkGreen,
  },
  referenceNumber: {
    fontSize: 10,
    color: colors.grey,
    marginTop: 4,
  },
  quoteDate: {
    fontSize: 9,
    color: colors.grey,
    marginTop: 2,
  },

  // Project info row
  projectRow: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 40,
  },
  projectColumn: {
    flex: 1,
  },
  projectLabel: {
    fontSize: 7,
    color: colors.grey,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  projectValue: {
    fontSize: 11,
    fontWeight: 'bold',
    color: colors.black,
    marginTop: 2,
  },

  // Address section
  addressSection: {
    flexDirection: 'row',
    marginBottom: 20,
    gap: 30,
  },
  addressColumn: {
    flex: 1,
    padding: 12,
    backgroundColor: '#fafafa',
    borderRadius: 4,
  },
  addressTitle: {
    fontSize: 8,
    fontWeight: 'bold',
    color: colors.darkGreen,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingBottom: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  addressLabel: {
    fontSize: 7,
    color: colors.grey,
    marginTop: 4,
  },
  addressValue: {
    fontSize: 9,
    color: colors.black,
    marginTop: 1,
  },

  // TFP Contact
  tfpContactSection: {
    marginBottom: 15,
    padding: 10,
    backgroundColor: '#f0f7f4',
    borderRadius: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.darkGreen,
  },
  tfpContactTitle: {
    fontSize: 7,
    fontWeight: 'bold',
    color: colors.darkGreen,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  tfpContactRow: {
    flexDirection: 'row',
    gap: 20,
  },
  tfpContactItem: {
    fontSize: 8,
    color: colors.black,
  },

  // Table
  table: {
    marginBottom: 15,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#f5f5f5',
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
  },
  tableHeaderText: {
    color: colors.black,
    fontSize: 7,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.lightGrey,
    paddingVertical: 8,
    paddingHorizontal: 6,
    minHeight: 50,
    alignItems: 'flex-start',
  },
  tableRowAlt: {
    backgroundColor: '#fafafa',
  },
  // Column widths - adjusted for product and fabric images
  colImages: {
    width: '18%',
    paddingRight: 8,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'flex-start',
  },
  colNum: {
    width: '5%',
    color: colors.black,
    fontSize: 8,
    paddingTop: 2,
  },
  colProduct: {
    width: '27%',
    color: colors.black,
    fontSize: 8,
    paddingRight: 6,
    paddingTop: 2,
  },
  colQuantity: {
    width: '10%',
    textAlign: 'right',
    color: colors.black,
    fontSize: 8,
    paddingTop: 2,
  },
  colUnitPrice: {
    width: '18%',
    textAlign: 'right',
    color: colors.black,
    fontSize: 8,
    paddingTop: 2,
  },
  colTotal: {
    width: '18%',
    textAlign: 'right',
    color: colors.black,
    fontSize: 8,
    fontWeight: 'bold',
    paddingTop: 2,
  },
  colJobNumber: {
    width: '10%',
    color: colors.grey,
    fontSize: 7,
    paddingTop: 2,
  },

  // Heading row
  headingRow: {
    flexDirection: 'row',
    backgroundColor: colors.darkGreen,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginTop: 8,
    marginBottom: 2,
  },
  headingText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: 'bold',
  },
  headingJobNumber: {
    color: colors.white,
    fontSize: 9,
    width: 60,
    marginRight: 10,
  },

  // Subheading row
  subheadingRow: {
    flexDirection: 'row',
    backgroundColor: '#e4e4ce',
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginBottom: 2,
  },
  subheadingText: {
    color: '#263c56',
    fontSize: 9,
    fontWeight: 'bold',
  },

  // Product and fabric thumbnails - smaller to fit both side by side
  imageContainer: {
    width: 45,
    height: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productImage: {
    maxWidth: 45,
    maxHeight: 45,
    objectFit: 'contain',
  },
  imagePlaceholder: {
    width: 45,
    height: 45,
    backgroundColor: '#f3f4f6',
    borderRadius: 3,
  },

  // Description text with line breaks
  descriptionText: {
    fontSize: 8,
    color: colors.black,
    lineHeight: 1.4,
  },

  // Totals section
  totalsSection: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  totalsBox: {
    width: 200,
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  totalsDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.lightGrey,
  },
  totalsLabel: {
    fontSize: 9,
    color: colors.grey,
  },
  totalsValue: {
    fontSize: 9,
    color: colors.black,
    textAlign: 'right',
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.darkGreen,
    paddingVertical: 10,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  grandTotalLabel: {
    fontSize: 11,
    fontWeight: 'bold',
    color: colors.white,
  },
  grandTotalValue: {
    fontSize: 12,
    fontWeight: 'bold',
    color: colors.white,
    textAlign: 'right',
  },

  // Standard Considerations (Terms)
  termsSection: {
    marginTop: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.lightGrey,
  },
  termsTitle: {
    fontSize: 7,
    fontWeight: 'bold',
    color: colors.darkGreen,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  termsText: {
    fontSize: 6,
    color: colors.grey,
    lineHeight: 1.5,
  },

  // Fixed footer on every page
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 40,
    right: 40,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.lightGrey,
  },
  footerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  footerLeft: {
    flex: 1,
  },
  footerLine1: {
    fontSize: 6,
    color: colors.grey,
    marginBottom: 2,
  },
  footerLine2: {
    fontSize: 6,
    color: colors.grey,
  },
  footerRight: {
    marginLeft: 20,
  },
  pageNumber: {
    fontSize: 7,
    color: colors.grey,
  },
});

// Helper to format address
function formatAddress(address: Address): string[] {
  const lines: string[] = [];
  if (address.contactName) lines.push(address.contactName);
  if (address.addressLine1) lines.push(address.addressLine1);
  if (address.addressLine2) lines.push(address.addressLine2);
  const cityPostcode = [address.city, address.postcode].filter(Boolean).join(' ');
  if (cityPostcode) lines.push(cityPostcode);
  if (address.country) lines.push(address.country);
  return lines;
}

// Helper to render multi-line text
function MultiLineText({ text, style }: { text: string; style: typeof styles.descriptionText }) {
  const lines = text.split('\n');
  return (
    <View>
      {lines.map((line, index) => (
        <Text key={index} style={style}>
          {line || ' '}
        </Text>
      ))}
    </View>
  );
}

interface QuotePDFProps {
  data: QuoteData;
}

export function QuotePDF({ data }: QuotePDFProps) {
  const calculateLineTotal = (quantity: number, unitPrice: number) => {
    return quantity * unitPrice;
  };

  const calculateSubtotal = () => {
    return data.rows
      .filter((row): row is LineItemRow => row.type === 'lineItem')
      .reduce((sum, item) => sum + calculateLineTotal(item.quantity, item.unitPrice), 0);
  };

  const formatCurrency = (amount: number) => {
    return `£${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const subtotal = calculateSubtotal();
  const vat = subtotal * 0.2;
  const grandTotal = subtotal + vat;

  // Fixed footer component that appears on every page
  const PageFooter = () => (
    <View style={styles.footer} fixed>
      <View style={styles.footerContent}>
        <View style={styles.footerLeft}>
          <Text style={styles.footerLine1}>
            The Furniture Practice Ltd | t: 020 75495454 | 31 Pear Tree Street, London, EC1V 3AG, United Kingdom | finance@thefurniturepractice.com
          </Text>
          <Text style={styles.footerLine2}>
            Registered in England and Wales. Reg 03470956 | VAT No: 707330755 | EORI No: GB707330755000
          </Text>
        </View>
        <View style={styles.footerRight}>
          <Text
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>
      </View>
    </View>
  );

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Fixed footer on every page */}
        <PageFooter />

        {/* Header with Logo and Quote Info */}
        <View style={styles.header}>
          <Image style={styles.logo} src="/tfp-logo.png" />
          <View style={styles.headerRight}>
            <Text style={styles.quoteTitle}>QUOTATION</Text>
            <Text style={styles.referenceNumber}>{data.referenceNumber}</Text>
            <Text style={styles.quoteDate}>Date: {data.quoteDate}</Text>
          </View>
        </View>

        {/* Client and Project Info */}
        <View style={styles.projectRow}>
          <View style={styles.projectColumn}>
            <Text style={styles.projectLabel}>Client</Text>
            <Text style={styles.projectValue}>{data.clientName || '-'}</Text>
          </View>
          <View style={styles.projectColumn}>
            <Text style={styles.projectLabel}>Project</Text>
            <Text style={styles.projectValue}>{data.projectName || '-'}</Text>
          </View>
        </View>

        {/* TFP Contact */}
        {data.tfpContact.name && (
          <View style={styles.tfpContactSection}>
            <Text style={styles.tfpContactTitle}>Your TFP Contact</Text>
            <View style={styles.tfpContactRow}>
              <Text style={styles.tfpContactItem}>{data.tfpContact.name}</Text>
              {data.tfpContact.tel && <Text style={styles.tfpContactItem}>Tel: {data.tfpContact.tel}</Text>}
              {data.tfpContact.mobile && <Text style={styles.tfpContactItem}>Mobile: {data.tfpContact.mobile}</Text>}
              {data.tfpContact.email && <Text style={styles.tfpContactItem}>{data.tfpContact.email}</Text>}
            </View>
          </View>
        )}

        {/* Invoice and Delivery Addresses */}
        <View style={styles.addressSection}>
          <View style={styles.addressColumn}>
            <Text style={styles.addressTitle}>Invoice Address</Text>
            {formatAddress(data.invoiceAddress).map((line, i) => (
              <Text key={i} style={styles.addressValue}>{line}</Text>
            ))}
            {data.invoiceAddress.tel && (
              <>
                <Text style={styles.addressLabel}>Tel</Text>
                <Text style={styles.addressValue}>{data.invoiceAddress.tel}</Text>
              </>
            )}
            {data.invoiceAddress.mobile && (
              <>
                <Text style={styles.addressLabel}>Mobile</Text>
                <Text style={styles.addressValue}>{data.invoiceAddress.mobile}</Text>
              </>
            )}
            {data.invoiceAddress.email && (
              <>
                <Text style={styles.addressLabel}>Email</Text>
                <Text style={styles.addressValue}>{data.invoiceAddress.email}</Text>
              </>
            )}
          </View>
          <View style={styles.addressColumn}>
            <Text style={styles.addressTitle}>Delivery Address</Text>
            {formatAddress(data.deliveryAddress).map((line, i) => (
              <Text key={i} style={styles.addressValue}>{line}</Text>
            ))}
            {data.deliveryAddress.tel && (
              <>
                <Text style={styles.addressLabel}>Tel</Text>
                <Text style={styles.addressValue}>{data.deliveryAddress.tel}</Text>
              </>
            )}
            {data.deliveryAddress.mobile && (
              <>
                <Text style={styles.addressLabel}>Mobile</Text>
                <Text style={styles.addressValue}>{data.deliveryAddress.mobile}</Text>
              </>
            )}
            {data.deliveryAddress.email && (
              <>
                <Text style={styles.addressLabel}>Email</Text>
                <Text style={styles.addressValue}>{data.deliveryAddress.email}</Text>
              </>
            )}
          </View>
        </View>

        {/* Quote Items Table */}
        <View style={styles.table}>
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderText, styles.colJobNumber]}>Job #</Text>
            <View style={styles.colImages}>
              <Text style={styles.tableHeaderText}>Images</Text>
            </View>
            <Text style={[styles.tableHeaderText, styles.colNum]}>#</Text>
            <Text style={[styles.tableHeaderText, styles.colProduct]}>Description</Text>
            <Text style={[styles.tableHeaderText, styles.colQuantity]}>Qty</Text>
            <Text style={[styles.tableHeaderText, styles.colUnitPrice]}>Unit Price</Text>
            <Text style={[styles.tableHeaderText, styles.colTotal]}>Total</Text>
          </View>

          {(() => {
            let lineItemIndex = 0;
            return data.rows.map((row) => {
              // Render HEADING
              if (row.type === 'heading') {
                return (
                  <View key={row.id} style={styles.headingRow} wrap={false}>
                    {row.jobNumber && <Text style={styles.headingJobNumber}>{row.jobNumber}</Text>}
                    <Text style={styles.headingText}>{row.title || 'Section'}</Text>
                  </View>
                );
              }

              // Render SUBHEADING
              if (row.type === 'subheading') {
                return (
                  <View key={row.id} style={styles.subheadingRow} wrap={false}>
                    <Text style={styles.subheadingText}>{row.title || 'Subsection'}</Text>
                  </View>
                );
              }

              // Render LINE ITEM
              const item = row;
              lineItemIndex++;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.tableRow,
                    lineItemIndex % 2 === 0 ? styles.tableRowAlt : {}
                  ]}
                  wrap={false}
                >
                  <Text style={styles.colJobNumber}>{item.jobNumber || ''}</Text>
                  <View style={styles.colImages}>
                    {/* Product Image */}
                    {item.image ? (
                      <View style={styles.imageContainer}>
                        <Image style={styles.productImage} src={item.image} />
                      </View>
                    ) : (
                      <View style={styles.imagePlaceholder} />
                    )}
                    {/* Fabric/Finish Image */}
                    {item.fabricImage ? (
                      <View style={styles.imageContainer}>
                        <Image style={styles.productImage} src={item.fabricImage} />
                      </View>
                    ) : (
                      <View style={styles.imagePlaceholder} />
                    )}
                  </View>
                  <Text style={styles.colNum}>{lineItemIndex}</Text>
                  <View style={styles.colProduct}>
                    <MultiLineText text={item.productName || '-'} style={styles.descriptionText} />
                  </View>
                  <Text style={styles.colQuantity}>{item.quantity}</Text>
                  <Text style={styles.colUnitPrice}>{formatCurrency(item.unitPrice)}</Text>
                  <Text style={styles.colTotal}>
                    {formatCurrency(calculateLineTotal(item.quantity, item.unitPrice))}
                  </Text>
                </View>
              );
            });
          })()}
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

        {/* Standard Considerations */}
        <View style={styles.termsSection} wrap={false}>
          <Text style={styles.termsTitle}>Standard Considerations</Text>
          <Text style={styles.termsText}>
            All prices are in GBP and are exclusive of VAT{'\n'}
            Costs may vary according to final quantities, layout and specification{'\n'}
            Delivery and installation is based on our full use of passenger/goods lift during normal working hours{'\n'}
            4 Weeks notice will be required on any start date delays{'\n'}
            The Furniture Practice terms and conditions apply{'\n'}
            Standard payment terms: 70% deposit on order, 30% balance 14 days from the date of invoice{'\n'}
            For quotes below £3,000, 100% deposit will apply{'\n'}
            This quotation is valid for 30 days from date of quotation.{'\n'}
            E & OE.{'\n'}
            Only the products identified with an asterisk * on this document are FSC® certified (FSC Mix 70% TT-COC-007787/ licence number FSC-C175566)
          </Text>
        </View>
      </Page>
    </Document>
  );
}
