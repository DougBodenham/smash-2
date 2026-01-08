// Schedule PDF HTML Template for Puppeteer rendering

export interface ScheduleLineItem {
  itemNumber: number;
  heading: string;
  location: string;
  description: string;
  productImageUrl: string | null;
  fabricImageUrl: string | null;
  supplierName: string;
  leadTime: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface JobSummaryData {
  jobNumber: string;
  quoteReference: string;
  description: string;
  installCommence: string;
  installComplete: string;
  productTotal: number;
  diTotal: number;
  total: number;
  lineItems: ScheduleLineItem[];
}

export interface SchedulePDFData {
  logoBase64: string;
  projectName: string;
  clientName: string;
  clientAddress: string;
  clientContact: string;
  projectAddress: string;
  projectContact: string;
  tfpContactName: string;
  tfpContactEmail: string;
  tfpContactTel: string;
  currency: string;
  jobSummaries: JobSummaryData[];
  grandProductTotal: number;
  grandDITotal: number;
  grandTotal: number;
}

// Helper functions
function formatCurrency(amount: number, currency: string): string {
  const symbols: Record<string, string> = { GBP: '£', USD: '$', EUR: '€', INR: '₹' };
  const symbol = symbols[currency] || currency + ' ';
  return `${symbol}${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function escapeHtml(text: string): string {
  if (!text) return '';
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

export function generateScheduleHTML(data: SchedulePDFData): string {
  const lineItemRows = data.jobSummaries.map(job => `
    <div class="job-separator">Job number: ${escapeHtml(job.jobNumber)}</div>
    <table class="line-items-table">
      <thead>
        <tr>
          <th style="width: 4%">#</th>
          <th style="width: 8%">Heading</th>
          <th style="width: 10%">Location</th>
          <th style="width: 28%">Description</th>
          <th style="width: 5%">Image</th>
          <th style="width: 5%">Finish</th>
          <th style="width: 14%">Supplier</th>
          <th style="width: 6%">Lead Time</th>
          <th style="width: 5%">Qty</th>
          <th style="width: 7%" class="currency">Unit</th>
          <th style="width: 8%" class="currency">Total</th>
        </tr>
      </thead>
      <tbody>
        ${job.lineItems.map((item) => `
          <tr>
            <td>${item.itemNumber}</td>
            <td>${escapeHtml(item.heading)}</td>
            <td>${escapeHtml(item.location)}</td>
            <td class="description">${escapeHtml(item.description)}</td>
            <td>${item.productImageUrl ? `<img src="${item.productImageUrl}" class="thumbnail" onerror="this.style.display='none'" />` : '<div class="thumbnail-placeholder"></div>'}</td>
            <td>${item.fabricImageUrl ? `<img src="${item.fabricImageUrl}" class="thumbnail" onerror="this.style.display='none'" />` : '<div class="thumbnail-placeholder"></div>'}</td>
            <td>${escapeHtml(item.supplierName)}</td>
            <td>${escapeHtml(item.leadTime)}</td>
            <td>${item.quantity}</td>
            <td class="currency">${formatCurrency(item.unitPrice, data.currency)}</td>
            <td class="currency">${formatCurrency(item.lineTotal, data.currency)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        @page {
          size: A3 landscape;
          margin: 15mm;
        }

        * {
          box-sizing: border-box;
          font-family: 'Arial', 'Helvetica', sans-serif;
        }

        body {
          margin: 0;
          padding: 20px;
          font-size: 9px;
          color: #333;
          background: white;
        }

        /* Header */
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 20px;
          padding-bottom: 15px;
          border-bottom: 2px solid #0D5C4B;
        }

        .logo {
          height: 50px;
          max-width: 150px;
        }

        .project-info {
          text-align: right;
        }

        .project-name {
          font-size: 20px;
          font-weight: bold;
          color: #0D5C4B;
        }

        .date {
          font-size: 11px;
          color: #666;
          margin-top: 4px;
        }

        /* Address Section */
        .address-section {
          display: flex;
          justify-content: space-between;
          margin-bottom: 25px;
          gap: 30px;
        }

        .address-block {
          flex: 1;
        }

        .address-label {
          font-size: 8px;
          font-weight: bold;
          text-transform: uppercase;
          color: #0D5C4B;
          margin-bottom: 5px;
          border-bottom: 1px solid #0D5C4B;
          padding-bottom: 3px;
        }

        .address-text {
          font-size: 9px;
          line-height: 1.5;
          white-space: pre-line;
        }

        .attn {
          font-style: italic;
          margin-top: 8px;
          font-size: 9px;
          color: #666;
        }

        /* Section Title */
        .section-title {
          background: #0D5C4B;
          color: white;
          padding: 8px 12px;
          font-size: 11px;
          font-weight: bold;
          margin-top: 20px;
          margin-bottom: 0;
        }

        /* Tables */
        table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 15px;
        }

        th {
          background: #f0f0f0;
          padding: 8px 6px;
          text-align: left;
          font-size: 8px;
          font-weight: bold;
          border: 1px solid #ddd;
          text-transform: uppercase;
          color: #555;
        }

        td {
          padding: 6px;
          border: 1px solid #ddd;
          font-size: 9px;
          vertical-align: top;
        }

        tr:nth-child(even) {
          background: #fafafa;
        }

        .currency {
          text-align: right;
          font-family: 'Courier New', monospace;
        }

        .total-row {
          background: #e8e8e8 !important;
          font-weight: bold;
        }

        .total-row td {
          border-top: 2px solid #0D5C4B;
        }

        .grand-total-row {
          background: #0D5C4B !important;
          color: white;
          font-weight: bold;
        }

        .grand-total-row td {
          border-color: #0D5C4B;
        }

        /* Job Separator */
        .job-separator {
          background: #333;
          color: white;
          padding: 6px 12px;
          font-size: 10px;
          font-weight: bold;
          margin-top: 25px;
          margin-bottom: 0;
        }

        /* Line Items Table */
        .line-items-table th {
          background: #f5f5f5;
        }

        .line-items-table .description {
          max-width: 300px;
          line-height: 1.4;
        }

        .thumbnail {
          width: 35px;
          height: 35px;
          object-fit: contain;
          border: 1px solid #eee;
        }

        .thumbnail-placeholder {
          width: 35px;
          height: 35px;
          background: #f5f5f5;
          border: 1px solid #eee;
        }

        /* Terms Section */
        .terms-section {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 2px solid #0D5C4B;
          page-break-inside: avoid;
        }

        .terms-title {
          font-size: 11px;
          font-weight: bold;
          color: #0D5C4B;
          margin-bottom: 12px;
        }

        .terms-list {
          list-style: none;
          padding: 0;
          margin: 0;
          columns: 2;
          column-gap: 40px;
        }

        .terms-list li {
          font-size: 8px;
          color: #555;
          margin-bottom: 6px;
          padding-left: 12px;
          position: relative;
          break-inside: avoid;
        }

        .terms-list li:before {
          content: "•";
          position: absolute;
          left: 0;
          color: #0D5C4B;
        }

        /* Page breaks */
        .page-break {
          page-break-after: always;
        }

        .avoid-break {
          page-break-inside: avoid;
        }
      </style>
    </head>
    <body>
      <!-- Header -->
      <div class="header">
        ${data.logoBase64 ? `<img src="data:image/png;base64,${data.logoBase64}" class="logo" />` : '<div style="width: 150px;"></div>'}
        <div class="project-info">
          <div class="project-name">${escapeHtml(data.projectName)}</div>
          <div class="date">Date: ${formatDate(new Date())}</div>
        </div>
      </div>

      <!-- Address Section -->
      <div class="address-section">
        <div class="address-block">
          <div class="address-label">Client Address</div>
          <div class="address-text">${escapeHtml(data.clientName)}
${escapeHtml(data.clientAddress)}</div>
          ${data.clientContact ? `<div class="attn">Attn: ${escapeHtml(data.clientContact)}</div>` : ''}
        </div>
        <div class="address-block">
          <div class="address-label">Project Address</div>
          <div class="address-text">${escapeHtml(data.projectAddress)}</div>
          ${data.projectContact ? `<div class="attn">Attn: ${escapeHtml(data.projectContact)}</div>` : ''}
        </div>
        <div class="address-block">
          <div class="address-label">TFP Contact</div>
          <div class="address-text">${escapeHtml(data.tfpContactName)}
${data.tfpContactTel ? `Tel: ${escapeHtml(data.tfpContactTel)}` : ''}
${data.tfpContactEmail ? escapeHtml(data.tfpContactEmail) : ''}</div>
        </div>
      </div>

      <!-- Job Summary -->
      <div class="section-title">Job Summary</div>
      <table>
        <thead>
          <tr>
            <th style="width: 10%">Job Number</th>
            <th style="width: 12%">Quote Reference</th>
            <th style="width: 20%">Job Description</th>
            <th style="width: 10%">Install Commence</th>
            <th style="width: 10%">Install Complete</th>
            <th style="width: 12%" class="currency">Product Total</th>
            <th style="width: 12%" class="currency">D&I</th>
            <th style="width: 14%" class="currency">Total</th>
          </tr>
        </thead>
        <tbody>
          ${data.jobSummaries.map(job => `
            <tr>
              <td>${escapeHtml(job.jobNumber)}</td>
              <td>${escapeHtml(job.quoteReference)}</td>
              <td>${escapeHtml(job.description)}</td>
              <td>${escapeHtml(job.installCommence) || '-'}</td>
              <td>${escapeHtml(job.installComplete) || '-'}</td>
              <td class="currency">${formatCurrency(job.productTotal, data.currency)}</td>
              <td class="currency">${formatCurrency(job.diTotal, data.currency)}</td>
              <td class="currency">${formatCurrency(job.total, data.currency)}</td>
            </tr>
          `).join('')}
          <tr class="grand-total-row">
            <td colspan="5" style="text-align: right;">Total (ex VAT)</td>
            <td class="currency">${formatCurrency(data.grandProductTotal, data.currency)}</td>
            <td class="currency">${formatCurrency(data.grandDITotal, data.currency)}</td>
            <td class="currency">${formatCurrency(data.grandTotal, data.currency)}</td>
          </tr>
        </tbody>
      </table>

      <!-- Line Items by Job -->
      ${lineItemRows}

      <!-- Terms & Conditions -->
      <div class="terms-section">
        <div class="terms-title">Standard Considerations</div>
        <ul class="terms-list">
          <li>All prices are in ${data.currency} and are exclusive of VAT</li>
          <li>Costs may vary according to final quantities, layout and specification</li>
          <li>Delivery and installation is based on our full use of passenger/goods lift during normal working hours</li>
          <li>4 Weeks notice will be required on any start date delays</li>
          <li>The Furniture Practice terms and conditions apply</li>
          <li>Standard payment terms: 70% deposit on order, 30% balance 14 days from the date of invoice</li>
          <li>For quotes below £3,000, 100% deposit will apply</li>
          <li>This quotation is valid for 30 days from date of quotation</li>
          <li>E & OE</li>
        </ul>
      </div>
    </body>
    </html>
  `;
}
