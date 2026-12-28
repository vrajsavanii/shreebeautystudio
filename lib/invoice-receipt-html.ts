// lib/invoice-receipt-html.ts
// Ultra-High-Definition Receipt HTML Template for Shree Beauty Studio
// Exact layout matching reference invoice (niti.pdf, Inv. No 105)

import fs from 'fs';
import path from 'path';
import { Invoice, SalonData } from '@/types/salon';
import { format, parseISO } from 'date-fns';
import { formatSalonPhones, stripEstimatePrefix, cleanServiceNameForBill, formatBillServiceName } from './utils';
export { cleanServiceNameForBill, formatBillServiceName };
import { SHREE_INVOICE_THERMAL_LOGO_BASE64 } from './logo-base64';

export function formatIndianDate(dateStr?: string): string {
  if (!dateStr) return '';
  try {
    const d = parseISO(dateStr);
    if (isNaN(d.getTime())) {
      // Try dd-MM-yyyy or raw date
      return dateStr;
    }
    return format(d, 'dd-MM-yyyy');
  } catch {
    return dateStr;
  }
}

let cachedLogoBase64: string | null = null;

function getAssetsBase64() {
  if (!cachedLogoBase64) {
    try {
      const logoPath = path.join(process.cwd(), 'public', 'shree-logo-transparent.png');
      if (fs.existsSync(logoPath)) {
        cachedLogoBase64 = fs.readFileSync(logoPath).toString('base64');
      } else {
        const altLogoPath = path.join(process.cwd(), 'public', 'logo-with-name.png');
        if (fs.existsSync(altLogoPath)) {
          cachedLogoBase64 = fs.readFileSync(altLogoPath).toString('base64');
        }
      }
    } catch (e) {
      console.error('Error loading logo base64:', e);
    }
  }

  return {
    logoBase64: cachedLogoBase64 || '',
  };
}

export function buildReceiptHtml(
  inv: Invoice,
  salonData?: SalonData,
  options?: { thermalPrint?: boolean }
): string {
  const { logoBase64 } = getAssetsBase64();
  const useThermalLogo = Boolean(options?.thermalPrint);

  // Salon defaults matching reference exactly
  const salonAddress =
    salonData?.settings?.address ||
    '22, Radhika Society, Near Cancer Hospital, Katargam, Surat - 395004';
  const salonEmail = salonData?.settings?.email || 'shreebeauty.studio22@gmail.com';
  const salonPhone = formatSalonPhones(salonData?.settings);

  const invNo = stripEstimatePrefix(inv.no, '');
  const invDate = formatIndianDate(inv.date);
  const customerName = inv.customer || '';
  const customerPhone = inv.mobile || '';
  const linkedBridal = (salonData?.bridal || []).find(
    (b) =>
      (inv.bridalBookingId && b.id === inv.bridalBookingId) ||
      (b.invoiceId && b.invoiceId === inv.id)
  );
  const rawEventDate =
    inv.eventDate ||
    inv.appointmentDate ||
    linkedBridal?.weddingDate ||
    linkedBridal?.date ||
    '';
  const eventDate = rawEventDate ? formatIndianDate(rawEventDate) : '';
  const isEventOrBridal = Boolean(
    inv.bridalBookingId ||
    linkedBridal ||
    inv.id?.startsWith('booking-') ||
    inv.no?.startsWith('BK-')
  );

  // Lines
  const lines = inv.lines || [];
  const linesHtml = lines.map((l) => {
    const qty = Number(l.qty) || 1;
    const price = Number(l.price) || 0;
    const gross = qty * price;
    const disc = Number(l.discount) || 0;
    const discAmt = disc > 0 ? (l.discountType === '%' ? (gross * disc) / 100 : disc) : 0;
    const lineTotal = Math.max(0, gross - discAmt);
    const serviceName = formatBillServiceName(l, inv.includeUserNamesInBill !== false);

    return `
      <tr>
        <td class="col-service">${serviceName}</td>
        <td class="col-qty">${qty}</td>
        <td class="col-price">${price.toLocaleString('en-IN')}</td>
        <td class="col-total">${lineTotal.toLocaleString('en-IN')}</td>
      </tr>
    `;
  }).join('');

  // Totals
  const totalAmt = Number(inv.total || 0);
  const advanceAmt = Number(inv.advance || 0);
  const discountAmt = Number(inv.discount || 0);
  const paymentPaid = Number(inv.paid || 0);
  const balanceDue = Number(
    inv.balance !== undefined
      ? inv.balance
      : Math.max(0, totalAmt - advanceAmt)
  );

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }

  body {
    background: ${useThermalLogo ? '#ffffff' : '#f1f5f9'};
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
    color: #111111;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
    width: ${useThermalLogo ? '400px' : '440px'};
    margin: 0 auto;
  }

  #receipt-page-wrapper {
    width: ${useThermalLogo ? '400px' : '440px'};
    background: ${useThermalLogo ? '#ffffff' : '#f1f5f9'};
    padding: ${useThermalLogo ? '8px' : '14px'};
  }

  #receipt-container {
    width: 100%;
    background: #ffffff;
    border: 1px solid ${useThermalLogo ? '#000000' : '#cbd5e1'};
    border-radius: ${useThermalLogo ? '16px' : '20px'};
    padding: ${useThermalLogo ? '16px 16px 18px 16px' : '20px 20px 20px 20px'};
    margin: 0 auto;
  }

  /* Original Shree Beauty Studio Logo (Eyelash + Calligraphic Name) */
  .logo-img {
    width: 215px;
    max-width: 62%;
    height: auto;
    object-fit: contain;
    display: block;
    margin: 0 auto 6px auto;
  }

  /* Address: Centered, soft neutral grey text */
  .address-block {
    text-align: center;
    font-size: 11px;
    line-height: 1.4;
    color: #52525b;
    margin-bottom: 0;
  }

  .address-block p {
    margin: 1px 0;
  }

  .address-block p:last-child {
    margin-bottom: 0;
    color: ${useThermalLogo ? '#000000' : '#3f3f46'};
    font-weight: 500;
  }

  /* Solid horizontal line */
  .divider-line {
    border-top: 1px solid ${useThermalLogo ? '#000000' : '#334155'};
    margin: 11px 0 8px 0;
    width: 100%;
  }

  /* Info rows: 2-column, calm slate label, crisp value */
  .info-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-size: 12.5px;
    line-height: 1.4;
  }

  .info-table td {
    padding: 2px 0;
    vertical-align: top;
  }

  .info-table .label {
    width: 78px;
    white-space: nowrap;
    font-weight: 600;
    color: #475569;
  }

  .info-table .colon {
    width: 14px;
    text-align: center;
    font-weight: 600;
    color: #475569;
  }

  .info-table .value {
    padding-left: 16px;
    color: #111827;
    font-weight: 500;
  }

  /* Services table: clean horizontal rules only, zero cell walls */
  .items-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    border: none;
    margin-bottom: 4px;
    font-size: 12.5px;
  }

  .items-table th {
    background: #ffffff;
    border: none;
    border-top: 1px solid ${useThermalLogo ? '#000000' : '#334155'};
    border-bottom: 1px solid ${useThermalLogo ? '#000000' : '#334155'};
    padding: 7px 4px;
    font-weight: 600;
    color: #334155;
    font-size: 11px;
    line-height: 1;
    text-align: center;
    vertical-align: middle;
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }

  .items-table td {
    border: none;
    padding: 4.5px 4px;
    color: #111827;
    vertical-align: middle;
  }

  .col-service { text-align: left; font-weight: 500; }
  .items-table th.col-service { text-align: left; }
  .col-qty { text-align: center; width: 42px; color: #334155; }
  .col-price { text-align: center; width: 66px; color: #334155; }
  .col-total { text-align: right; width: 72px; font-weight: 600; }
  .items-table th.col-total { text-align: right; }

  /* Summary table: clean borderless 2-column ledger */
  .summary-table {
    width: 100%;
    border-collapse: collapse;
    border: none;
    border-top: 1px solid ${useThermalLogo ? '#000000' : '#334155'};
    margin-top: 2px;
    margin-bottom: 10px;
    font-size: 12.5px;
  }

  .summary-table td {
    border: none;
    padding: 3.5px 4px;
    color: #111827;
  }

  .summary-table .sum-label {
    background: transparent;
    text-align: right;
    padding-right: 6px;
    color: #475569;
  }

  .summary-table .sum-colon {
    width: 12px;
    text-align: center;
    padding-left: 0;
    padding-right: 0;
    color: #475569;
    font-weight: 500;
  }

  .summary-table .sum-value {
    text-align: right;
    font-weight: 500;
    width: 84px;
    white-space: nowrap;
  }

  .summary-table tr.sum-due td {
    border: none;
    padding-top: 4.5px;
    padding-bottom: 2px;
    font-size: 13px;
    font-weight: 700;
    color: #111827;
  }

  /* Footer centered */
  .footer-block {
    text-align: center;
    padding-top: 2px;
  }

  .footer-title {
    font-size: 13.5px;
    font-weight: 600;
    color: #111827;
    margin-bottom: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
  }

  .emoji {
    font-family: 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif;
    font-size: 14px;
  }

  .footer-subtitle {
    font-size: 11px;
    color: #64748b;
    line-height: 1.45;
    max-width: 310px;
    margin: 0 auto;
  }
  .logo-print-only { display: none; }
  ${useThermalLogo ? `
  #receipt-container, #receipt-container * {
    color: #000000 !important;
    border-color: #000000 !important;
    background: transparent !important;
  }
  .address-block, .info-table .label, .footer-subtitle {
    font-weight: 600 !important;
  }
  ` : ''}
  @media print {
    .logo-screen-only { display: none !important; }
    .logo-print-only { display: block !important; }
    .receipt-ribbon { display: none !important; }
    body, #receipt-page-wrapper {
      background: #ffffff !important;
      padding: 0 !important;
      width: 100% !important;
    }
    #receipt-container {
      border-color: #000000 !important;
    }
    #receipt-container, #receipt-container * {
      color: #000000 !important;
      border-color: #000000 !important;
      background: transparent !important;
    }
    .address-block, .info-table .label, .footer-subtitle {
      font-weight: 600 !important;
    }
  }
</style>
</head>
<body>
  <div id="receipt-page-wrapper">
    <div id="receipt-container">
      <!-- 1. Official Shree Beauty Studio Logo (Thermal pure-black when printing so golden elements print dark & sharp) -->
      ${useThermalLogo
        ? `<img class="logo-img" src="${SHREE_INVOICE_THERMAL_LOGO_BASE64}" alt="Shree Beauty Studio" />`
        : `<img class="logo-img logo-screen-only" src="data:image/png;base64,${logoBase64}" alt="Shree Beauty Studio" />
           <img class="logo-img logo-print-only" src="${SHREE_INVOICE_THERMAL_LOGO_BASE64}" alt="Shree Beauty Studio" />`
      }

      <!-- 3. Address block -->
      <div class="address-block">
        <p>${salonAddress}</p>
        <p>Email: ${salonEmail}</p>
        <p>Phone / WhatsApp: ${salonPhone}</p>
      </div>

      <!-- 4. Solid line -->
      <div class="divider-line"></div>

      <!-- 5. Info rows -->
      <table class="info-table">
        ${[
          { label: 'Est. No', value: invNo },
          { label: 'Date', value: invDate },
          { label: 'Name', value: customerName },
          { label: 'Phone', value: customerPhone },
          ...(eventDate || isEventOrBridal ? [{ label: 'Event Date', value: eventDate || '—' }] : []),
        ]
          .map(
            (r) => `
        <tr>
          <td class="label">${r.label}</td>
          <td class="colon">:</td>
          <td class="value">${r.value}</td>
        </tr>`
          )
          .join('')}
      </table>

      <!-- 6. Services table -->
      <table class="items-table">
        <thead>
          <tr>
            <th class="col-service">SERVICE</th>
            <th class="col-qty">QTY</th>
            <th class="col-price">PRICE</th>
            <th class="col-total">TOTAL</th>
          </tr>
        </thead>
        <tbody>
          ${linesHtml || `
            <tr>
              <td class="col-service">Make Up</td>
              <td class="col-qty">1</td>
              <td class="col-price">35000</td>
              <td class="col-total">35,000</td>
            </tr>
          `}
        </tbody>
      </table>

      <!-- 7. Summary table (Clean Sadu & Simple rows) -->
      <table class="summary-table">
        <tr>
          <td class="sum-label" style="font-weight: 700; color: #111827;">Total</td>
          <td class="sum-colon" style="font-weight: 700; color: #111827;">:</td>
          <td class="sum-value" style="font-weight: 700; color: #111827;">₹${totalAmt.toLocaleString('en-IN')}</td>
        </tr>
        ${discountAmt > 0 ? `
        <tr>
          <td class="sum-label">Discount</td>
          <td class="sum-colon">:</td>
          <td class="sum-value" style="color: #15803d;">-₹${discountAmt.toLocaleString('en-IN')}</td>
        </tr>
        ` : ''}
        ${advanceAmt > 0 ? `
        <tr>
          <td class="sum-label">Advance Received (${inv.advanceMode || linkedBridal?.advanceAccount || linkedBridal?.advanceMode || inv.mode || 'Cash'})</td>
          <td class="sum-colon">:</td>
          <td class="sum-value">₹${advanceAmt.toLocaleString('en-IN')}</td>
        </tr>
        ` : ''}
        <tr class="sum-due">
          <td class="sum-label" style="font-weight: 700; color: #111827;">Balance Due</td>
          <td class="sum-colon" style="font-weight: 700; color: #111827;">:</td>
          <td class="sum-value">₹${balanceDue.toLocaleString('en-IN')}</td>
        </tr>
      </table>

      <!-- 8. Footer -->
      <div class="footer-block">
        <div class="footer-title">
          Thank you for choosing us! <span class="emoji">🙏</span>
        </div>
        <div class="footer-subtitle">
          We truly value your trust and hope your experience was everything you imagined !!
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
