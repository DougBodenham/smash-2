import React from 'react';
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from '@react-pdf/renderer';
import { PurchaseOrder, PO_CURRENCY_SYMBOLS, formatPODate } from '@/types/purchaseOrder';

// Styles
const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontFamily: 'Helvetica',
    fontSize: 9,
    color: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  companyInfo: {
    flex: 1,
  },
  companyName: {
    fontSize: 14,
    fontFamily: 'Helvetica-Bold',
    color: '#285742',
    marginBottom: 4,
  },
  companyAddress: {
    fontSize: 8,
    color: '#666',
    lineHeight: 1.4,
  },
  logo: {
    width: 80,
    height: 'auto',
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: '#285742',
    marginVertical: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: 'Helvetica-Bold',
    color: '#285742',
    marginBottom: 16,
  },
  infoSection: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  infoColumn: {
    flex: 1,
    paddingRight: 15,
  },
  infoLabel: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#285742',
    marginBottom: 2,
    marginTop: 8,
  },
  infoValue: {
    fontSize: 9,
    lineHeight: 1.4,
  },
  sectionHeading: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    color: '#285742',
    marginTop: 10,
    marginBottom: 4,
    textDecoration: 'underline',
  },
  table: {
    marginTop: 15,
    marginBottom: 15,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#285742',
    color: '#ffffff',
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  tableHeaderCell: {
    fontSize: 8,
    fontFamily: 'Helvetica-Bold',
    color: '#ffffff',
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: '#e0e0e0',
    paddingVertical: 6,
    paddingHorizontal: 4,
    minHeight: 24,
  },
  tableRowAlt: {
    backgroundColor: '#f9f9f9',
  },
  tableCell: {
    fontSize: 8,
    lineHeight: 1.4,
  },
  colProductCode: {
    width: '15%',
  },
  colDescription: {
    width: '45%',
  },
  colQty: {
    width: '10%',
    textAlign: 'right',
  },
  colUnit: {
    width: '15%',
    textAlign: 'right',
  },
  colTotal: {
    width: '15%',
    textAlign: 'right',
  },
  totalsSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 15,
  },
  acknowledgement: {
    width: '55%',
    fontSize: 8,
    fontStyle: 'italic',
    color: '#666',
    lineHeight: 1.4,
  },
  totalsBox: {
    width: '35%',
    alignItems: 'flex-end',
  },
  totalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 4,
  },
  totalsLabel: {
    fontSize: 9,
    width: '50%',
    textAlign: 'right',
    paddingRight: 10,
  },
  totalsValue: {
    fontSize: 9,
    fontFamily: 'Helvetica-Bold',
    width: '50%',
    textAlign: 'right',
  },
  totalsFinal: {
    borderTopWidth: 1,
    borderTopColor: '#285742',
    paddingTop: 4,
    marginTop: 4,
  },
  fscBox: {
    marginTop: 30,
    padding: 10,
    borderWidth: 1,
    borderColor: '#285742',
    backgroundColor: '#f5f9f7',
  },
  fscText: {
    fontSize: 7,
    color: '#285742',
    lineHeight: 1.4,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    borderTopWidth: 0.5,
    borderTopColor: '#ccc',
    paddingTop: 8,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  footerText: {
    fontSize: 6,
    color: '#888',
    textAlign: 'center',
  },
  pageNumber: {
    fontSize: 7,
    color: '#666',
    textAlign: 'center',
    marginBottom: 6,
  },
});

// Format currency value
const formatCurrency = (value: number, currency: string): string => {
  const symbol = PO_CURRENCY_SYMBOLS[currency as keyof typeof PO_CURRENCY_SYMBOLS] || '£';
  return `${symbol}${value.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

interface PurchaseOrderPDFProps {
  po: PurchaseOrder;
}

export function PurchaseOrderPDF({ po }: PurchaseOrderPDFProps) {
  const currencySymbol = PO_CURRENCY_SYMBOLS[po.currency] || '£';

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.companyInfo}>
            <Text style={styles.companyName}>THE FURNITURE PRACTICE LTD</Text>
            <Text style={styles.companyAddress}>
              31 Pear Tree Street, London EC1V 3AG, United Kingdom
            </Text>
          </View>
          {/* Logo placeholder - would be Image component with actual logo */}
          <View style={{ width: 80, height: 40, backgroundColor: '#285742', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 10, fontFamily: 'Helvetica-Bold' }}>TFP</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Title */}
        <Text style={styles.title}>Purchase Order</Text>

        {/* Info Section - Two Columns */}
        <View style={styles.infoSection}>
          {/* Left Column */}
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Job:</Text>
            <Text style={styles.infoValue}>{po.jobNumber} - {po.jobDescription}</Text>

            <Text style={styles.infoLabel}>Job Description:</Text>
            <Text style={styles.infoValue}>{po.jobDescription}</Text>

            <Text style={styles.infoLabel}>Order Date:</Text>
            <Text style={styles.infoValue}>{formatPODate(po.orderDate)}</Text>

            <Text style={styles.sectionHeading}>Supplier Delivery</Text>
            <Text style={styles.infoValue}>{po.vendorAddress.name}</Text>
            {po.vendorAddress.addressLine1 && <Text style={styles.infoValue}>{po.vendorAddress.addressLine1}</Text>}
            {po.vendorAddress.addressLine2 && <Text style={styles.infoValue}>{po.vendorAddress.addressLine2}</Text>}
            {po.vendorAddress.city && <Text style={styles.infoValue}>{po.vendorAddress.city}</Text>}
            {po.vendorAddress.postcode && <Text style={styles.infoValue}>{po.vendorAddress.postcode}</Text>}
            {po.vendorAddress.country && <Text style={styles.infoValue}>{po.vendorAddress.country}</Text>}
            {po.vendorAddress.contactName && (
              <Text style={styles.infoValue}>Attn: {po.vendorAddress.contactName}</Text>
            )}
            {po.vendorAddress.tel && <Text style={styles.infoValue}>Tel: {po.vendorAddress.tel}</Text>}
            {po.vendorAddress.mobile && <Text style={styles.infoValue}>Mobile: {po.vendorAddress.mobile}</Text>}
            {po.vendorAddress.email && <Text style={styles.infoValue}>Email: {po.vendorAddress.email}</Text>}
          </View>

          {/* Right Column */}
          <View style={styles.infoColumn}>
            <Text style={styles.infoLabel}>Order:</Text>
            <Text style={styles.infoValue}>{po.poReference}</Text>

            <Text style={styles.infoLabel}>Required W/E:</Text>
            <Text style={styles.infoValue}>{formatPODate(po.requiredWeekEnding)}</Text>

            <Text style={styles.sectionHeading}>Delivery Address</Text>
            <Text style={styles.infoValue}>{po.deliveryAddress.company}</Text>
            {po.deliveryAddress.addressLine1 && <Text style={styles.infoValue}>{po.deliveryAddress.addressLine1}</Text>}
            {po.deliveryAddress.addressLine2 && <Text style={styles.infoValue}>{po.deliveryAddress.addressLine2}</Text>}
            {po.deliveryAddress.city && <Text style={styles.infoValue}>{po.deliveryAddress.city}</Text>}
            {po.deliveryAddress.postcode && <Text style={styles.infoValue}>{po.deliveryAddress.postcode}</Text>}
            {po.deliveryAddress.country && <Text style={styles.infoValue}>{po.deliveryAddress.country}</Text>}

            <Text style={{ ...styles.infoLabel, marginTop: 12 }}>TFP Contact:</Text>
            <Text style={styles.infoValue}>Order Confirmations</Text>
            <Text style={styles.infoValue}>Tel: {po.tfpContactTel}</Text>
            <Text style={styles.infoValue}>Email: {po.tfpContactEmail}</Text>
            <Text style={styles.infoValue}>Finance Email: {po.financeEmail}</Text>
          </View>
        </View>

        {/* Line Items Table */}
        <View style={styles.table}>
          {/* Table Header */}
          <View style={styles.tableHeader}>
            <Text style={[styles.tableHeaderCell, styles.colProductCode]}>Product Code</Text>
            <Text style={[styles.tableHeaderCell, styles.colDescription]}>Description</Text>
            <Text style={[styles.tableHeaderCell, styles.colQty]}>QTY</Text>
            <Text style={[styles.tableHeaderCell, styles.colUnit]}>Unit ({currencySymbol})</Text>
            <Text style={[styles.tableHeaderCell, styles.colTotal]}>Total ({currencySymbol})</Text>
          </View>

          {/* Table Rows */}
          {po.lineItems.map((item, index) => (
            <View key={item.id} style={[styles.tableRow, index % 2 === 1 ? styles.tableRowAlt : {}]}>
              <Text style={[styles.tableCell, styles.colProductCode]}>{item.productCode}</Text>
              <Text style={[styles.tableCell, styles.colDescription]}>{item.description}</Text>
              <Text style={[styles.tableCell, styles.colQty]}>{item.quantity}</Text>
              <Text style={[styles.tableCell, styles.colUnit]}>
                {item.unitPrice.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
              <Text style={[styles.tableCell, styles.colTotal]}>
                {item.total.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </Text>
            </View>
          ))}
        </View>

        {/* Acknowledgement and Totals */}
        <View style={styles.totalsSection}>
          <Text style={styles.acknowledgement}>
            Please acknowledge receipt of this Purchase Order ASAP to the same email in order to avoid miscommunication
          </Text>

          <View style={styles.totalsBox}>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>Total Ex VAT:</Text>
              <Text style={styles.totalsValue}>{formatCurrency(po.totalExVat, po.currency)}</Text>
            </View>
            <View style={styles.totalsRow}>
              <Text style={styles.totalsLabel}>VAT ({po.vatRate}%):</Text>
              <Text style={styles.totalsValue}>{formatCurrency(po.vatAmount, po.currency)}</Text>
            </View>
            <View style={[styles.totalsRow, styles.totalsFinal]}>
              <Text style={styles.totalsLabel}>Total Inc VAT:</Text>
              <Text style={styles.totalsValue}>{formatCurrency(po.totalIncVat, po.currency)}</Text>
            </View>
          </View>
        </View>

        {/* FSC Box */}
        <View style={styles.fscBox}>
          <Text style={styles.fscText}>
            Only the products identified with an asterisk * on this document are FSC® certified
            (FSC Mix 70% TT-COC-007787/ licence number FSC-C175566)
          </Text>
        </View>

        {/* Footer */}
        <View style={styles.footer} fixed>
          <Text
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
          <Text style={styles.footerText}>
            The Furniture Practice Ltd | t: 020 75495454 | 31 Pear Tree Street, London, EC1V 3AG, United Kingdom | finance@thefurniturepractice.com
          </Text>
          <Text style={styles.footerText}>
            Registered in England and Wales. Reg 03470956 | VAT No: 707330755 | EORI No: GB707330755000
          </Text>
          <Text style={styles.footerText}>
            Please refer to the following link for our current terms and conditions: https://www.thefurniturepractice.com/terms/the-furniture-practice-ltd
          </Text>
        </View>
      </Page>
    </Document>
  );
}
