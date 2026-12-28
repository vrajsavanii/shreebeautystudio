// lib/invoice-pdf.ts
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Invoice, SalonData } from '@/types/salon';
import { SHREE_INVOICE_BILL_LOGO_BASE64 } from './logo-base64';
import { format, parseISO } from 'date-fns';
import { sendWhatsAppTemplateMessage } from './whatsapp';
import { fmtExpiry, formatSalonPhones, formatEstimateNo, stripEstimatePrefix, cleanServiceNameForBill, formatBillServiceName, formatBillPdfFilename } from './utils';
export { cleanServiceNameForBill, formatBillServiceName };

export function formatIndianDate(dateStr: string): string {
  try {
    const d = parseISO(dateStr);
    return format(d, 'dd-MM-yyyy');
  } catch {
    return dateStr;
  }
}

/**
 * Builds Ultra-High-Definition Receipt Card HTML container matching the exact studio layout.
 * Uses high-contrast typography, deep black text (#000000), crisp borders, and high DPI layout.
 */
function buildInvoiceReceiptHtml(
  inv: Invoice,
  salonData?: SalonData,
  formatType: 'thermal' | 'a4' = 'thermal'
): HTMLElement {
  const container = document.createElement('div');
  container.id = 'temp-pdf-render-container';
  container.style.position = 'fixed';
  container.style.top = '-9999px';
  container.style.left = '-9999px';
  container.style.width = '440px';
  container.style.background = '#f1f5f9';
  container.style.fontFamily =
    "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif";
  container.style.color = '#111111';
  container.style.padding = '14px';
  container.style.boxSizing = 'border-box';
  container.style.borderRadius = formatType === 'a4' ? '24px' : '0px';
  container.style.border = 'none';
  container.style.overflow = 'hidden';

  const salonAddress =
    salonData?.settings?.address ||
    '22, Radhika Society, Near Cancer Hospital, Katargam, Surat - 395004';
  const salonEmail = salonData?.settings?.email || 'shreebeauty.studio22@gmail.com';
  const salonPhone = formatSalonPhones(salonData?.settings);

  const invNo = stripEstimatePrefix(inv.no || inv.id, '001');
  const invDate = inv.date ? formatIndianDate(inv.date) : formatIndianDate(new Date().toISOString());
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

  const linesHtml = (inv.lines || [])
    .map((l) => {
      const qty = Number(l.qty) || 1;
      const price = Number(l.price) || 0;
      const gross = qty * price;
      const disc = Number(l.discount || 0);
      const discAmt = disc > 0 ? (l.discountType === '%' ? (gross * disc) / 100 : disc) : 0;
      const lineTotal = Math.max(0, gross - discAmt);
      const displayName = formatBillServiceName(l, inv.includeUserNamesInBill !== false);

      return `
        <tr>
          <td style="border: none; padding: 4.5px 4px; font-size: 12.5px; font-weight: 500; text-align: left; vertical-align: middle; color: #111827; line-height: 1.35;">
            <div>${displayName}</div>
            ${l.expiry && l.type === 'P' ? `<div style="font-size: 10.5px; color: #64748b; font-weight: 400; margin-top: 1px;">${l.batch ? `Lot: ${l.batch} · ` : ''}Exp: ${fmtExpiry(l.expiry)}</div>` : ''}
            ${l.staff ? `<div style="font-size: 10.5px; color: #64748b; font-weight: 400; margin-top: 2px;">Beautician: ${l.staff}</div>` : ''}
            ${discAmt > 0 ? `<div style="font-size: 10.5px; color: #475569; font-weight: 500; margin-top: 2px;">Disc: -₹${discAmt.toLocaleString('en-IN')}</div>` : ''}
          </td>
          <td style="border: none; padding: 4.5px 4px; font-size: 12.5px; font-weight: 400; text-align: center; vertical-align: middle; color: #334155;">
            ${qty}
          </td>
          <td style="border: none; padding: 4.5px 4px; font-size: 12.5px; font-weight: 400; text-align: center; vertical-align: middle; color: #334155;">
            ${price.toLocaleString('en-IN')}
          </td>
          <td style="border: none; padding: 4.5px 4px; font-size: 12.5px; font-weight: 600; text-align: right; vertical-align: middle; color: #111827;">
            ${lineTotal.toLocaleString('en-IN')}
          </td>
        </tr>
      `;
    })
    .join('');

  const totalAmt = Number(inv.total || 0);
  const advanceAmt = Number(inv.advance || 0);
  const paymentPaid = Number(inv.paid || 0);
  const hasDiscount = Number(inv.discount || 0) > 0;
  const balanceDue = Number(
    inv.balance !== undefined
      ? inv.balance
      : Math.max(0, totalAmt - advanceAmt - paymentPaid)
  );

  const infoRows: Array<{ label: string; value: string; boldValue?: boolean }> = [
    { label: 'Est. No', value: invNo },
    { label: 'Date', value: invDate },
    { label: 'Name', value: inv.customer || 'Customer', boldValue: true },
    { label: 'Phone', value: inv.mobile || '—' },
  ];
  if (eventDate || isEventOrBridal) {
    infoRows.push({ label: 'Event Date', value: eventDate || '—' });
  }

  const infoRowsHtml = infoRows
    .map(
      (r) => `
        <tr style="border: none;">
          <td style="width: 78px; white-space: nowrap; padding: 2px 0; font-weight: 600; color: #475569; border: none; border-bottom: none;">${r.label}</td>
          <td style="width: 14px; text-align: center; padding: 2px 0; font-weight: 600; color: #475569; border: none; border-bottom: none;">:</td>
          <td style="padding: 2px 0 2px 16px; font-weight: ${r.boldValue ? 600 : 500}; color: #111827; border: none; border-bottom: none;">${r.value}</td>
        </tr>`
    )
    .join('');

  const itemHeadersHtml = [
    { label: 'SERVICE', width: '', align: 'left' },
    { label: 'QTY', width: 'width: 42px;', align: 'center' },
    { label: 'PRICE', width: 'width: 66px;', align: 'center' },
    { label: 'TOTAL', width: 'width: 72px;', align: 'right' },
  ]
    .map(
      (h) =>
        `<th style="border: none; border-top: 1px solid #334155; border-bottom: 1px solid #334155; background: #ffffff; padding: 7px 4px; text-align: ${h.align}; vertical-align: middle; line-height: 1; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; ${h.width}">${h.label}</th>`
    )
    .join('');

  container.innerHTML = `
    <!-- Clean Minimal Round-Cut White Card inside soft outer frame -->
    <div style="background: #ffffff; border: 1px solid #cbd5e1; border-radius: 20px; padding: 18px 18px 16px 18px; box-sizing: border-box;">
      <!-- Official High-Res Studio Logo -->
      <div style="width: 100%; text-align: center; margin-bottom: 0;">
        <img src="${SHREE_INVOICE_BILL_LOGO_BASE64}" alt="Shree Beauty Studio" style="width: 62%; max-width: 215px; height: auto; object-fit: contain; margin: 0 auto 6px auto; display: block;" />

        <!-- Studio Header Details (Exact Modal Preview Layout) -->
        <div style="text-align: center; font-size: 11px; line-height: 1.4; color: #52525b;">
          <p style="margin: 1px 0;">${salonAddress}</p>
          <p style="margin: 1px 0;">Email: <span style="color: #3f3f46; font-weight: 500;">${salonEmail}</span></p>
          <p style="margin: 1px 0 0 0; color: #3f3f46; font-weight: 500;">Phone / WhatsApp: ${salonPhone}</p>
        </div>
      </div>

      <div style="border-top: 1px solid #334155; margin: 11px 0 8px 0; width: 100%;"></div>

      <!-- Key-Value Info Grid (Borderless, straight colon column) -->
      <table class="receipt-info-table" style="width: 100%; border-collapse: collapse; border: none; margin-bottom: 10px; font-size: 12.5px; line-height: 1.4;">
        <tbody>
          ${infoRowsHtml}
        </tbody>
      </table>

      <!-- Minimal Services Table (Top/bottom horizontal rules only, column-wise centered headers) -->
      <table class="receipt-items-table" style="width: 100%; border-collapse: separate; border-spacing: 0; margin-bottom: 4px; border: none; font-size: 12.5px;">
        <thead>
          <tr style="background: #ffffff;">
            ${itemHeadersHtml}
          </tr>
        </thead>
        <tbody>
          ${linesHtml}
        </tbody>
      </table>

      <!-- Clean Minimal Summary Block (Matching exact Modal Preview layout, aligned colon column beside amounts) -->
      <table class="receipt-summary-table" style="width: 100%; border-collapse: collapse; margin-top: 2px; margin-bottom: 10px; border: none; border-top: 1px solid #334155; font-size: 12.5px;">
        <tbody>
          <tr>
            <td style="border: none; padding: 5px 6px 3px 4px; font-size: 12.5px; font-weight: 700; text-align: right; color: #111827;">
              Total
            </td>
            <td style="border: none; padding: 5px 0 3px 0; width: 12px; font-size: 12.5px; font-weight: 700; text-align: center; color: #111827;">
              :
            </td>
            <td style="border: none; padding: 5px 4px 3px 4px; font-size: 12.5px; font-weight: 700; width: 84px; white-space: nowrap; text-align: right; color: #111827;">
              ₹${totalAmt.toLocaleString('en-IN')}
            </td>
          </tr>
          ${
            hasDiscount
              ? `
          <tr>
            <td style="border: none; padding: 3.5px 6px 3.5px 4px; font-weight: 400; text-align: right; color: #475569;">
              Discount
            </td>
            <td style="border: none; padding: 3.5px 0; width: 12px; font-weight: 500; text-align: center; color: #475569;">
              :
            </td>
            <td style="border: none; padding: 3.5px 4px; width: 84px; white-space: nowrap; font-weight: 500; text-align: right; color: #15803d;">
              -₹${Number(inv.discount).toLocaleString('en-IN')}
            </td>
          </tr>
          `
              : ''
          }
          ${
            advanceAmt > 0
              ? `
          <tr>
            <td style="border: none; padding: 3.5px 6px 3.5px 4px; font-weight: 400; text-align: right; color: #475569;">
              Advance Received (${inv.advanceMode || linkedBridal?.advanceAccount || linkedBridal?.advanceMode || inv.mode || 'Cash'})
            </td>
            <td style="border: none; padding: 3.5px 0; width: 12px; font-weight: 500; text-align: center; color: #475569;">
              :
            </td>
            <td style="border: none; padding: 3.5px 4px; width: 84px; white-space: nowrap; font-weight: 500; text-align: right; color: #111827;">
              ₹${advanceAmt.toLocaleString('en-IN')}
            </td>
          </tr>
          `
              : ''
          }
          ${
            paymentPaid > 0 && paymentPaid !== totalAmt
              ? `
          <tr>
            <td style="border: none; padding: 4px 6px 4px 4px; font-weight: 400; text-align: right; color: #475569;">
              Paid Amount
            </td>
            <td style="border: none; padding: 4px 0; width: 12px; font-weight: 500; text-align: center; color: #475569;">
              :
            </td>
            <td style="border: none; padding: 4px 4px; width: 84px; white-space: nowrap; font-weight: 500; text-align: right; color: #111827;">
              ₹${paymentPaid.toLocaleString('en-IN')}
            </td>
          </tr>
          `
              : ''
          }
          ${
            advanceAmt === 0 && paymentPaid >= totalAmt
              ? `
          <tr>
            <td style="border: none; padding: 4px 6px 4px 4px; font-weight: 400; text-align: right; color: #475569;">
              Paid (${inv.mode || 'Cash'})
            </td>
            <td style="border: none; padding: 4px 0; width: 12px; font-weight: 500; text-align: center; color: #475569;">
              :
            </td>
            <td style="border: none; padding: 4px 4px; width: 84px; white-space: nowrap; font-weight: 500; text-align: right; color: #111827;">
              ₹${paymentPaid.toLocaleString('en-IN')}
            </td>
          </tr>
          `
              : ''
          }
          <tr>
            <td style="border: none; padding: 4.5px 6px 2px 4px; font-size: 13px; font-weight: 700; text-align: right; color: #111827;">
              Balance Due
            </td>
            <td style="border: none; padding: 4.5px 0 2px 0; width: 12px; font-size: 13px; font-weight: 700; text-align: center; color: #111827;">
              :
            </td>
            <td style="border: none; padding: 4.5px 4px 2px 4px; font-size: 13px; font-weight: 700; width: 84px; white-space: nowrap; text-align: right; color: #111827;">
              ₹${balanceDue.toLocaleString('en-IN')}
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Clean Minimal Footer -->
      <div style="text-align: center; padding-top: 2px;">
        <div style="font-size: 13.5px; font-weight: 600; color: #111827; margin-bottom: 3px; text-align: center;">
          Thank you for choosing us! 🙏
        </div>
        <div style="font-size: 10.5px; color: #64748b; line-height: 1.4; max-width: 310px; margin: 0 auto; font-weight: 400;">
          We truly value your trust and hope your experience was everything you imagined !!
        </div>
      </div>
    </div>
  `;

  return container;
}

/**
 * Generate Ultra-HD PDF instance for download or WhatsApp dispatch.
 * Uses high-scale rasterization (scale: 3.5) with lossless PNG compression for 100% razor-sharp clarity!
 */
export async function generateInvoicePDFBlob(
  inv: Invoice,
  salonData?: SalonData,
  formatType: 'thermal' | 'a4' = 'thermal'
): Promise<{ pdf: jsPDF; filename: string }> {
  const container = buildInvoiceReceiptHtml(inv, salonData, formatType);
  document.body.appendChild(container);

  try {
    // Ensure embedded logo images are fully decoded before html2canvas rasterizes
    const imgs = Array.from(container.querySelectorAll('img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete ? Promise.resolve() : new Promise((res) => { img.onload = res; img.onerror = res; })
      )
    );

    const scaleFactor = 3.5;
    const canvas = await html2canvas(container, {
      scale: scaleFactor,
      useCORS: true,
      logging: false,
      backgroundColor: formatType === 'a4' ? '#ffffff' : '#f1f5f9',
      imageTimeout: 15000,
    });

    // Lossless PNG for razor-sharp text with zero JPEG compression blur
    const imgData = canvas.toDataURL('image/png');

    let pdf: jsPDF;
    if (formatType === 'a4') {
      // Standard A4 page with the clean round-cut white card centered inside soft frame
      pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      const pdfWidth = pdf.internal.pageSize.getWidth(); // 210mm
      const pdfHeight = pdf.internal.pageSize.getHeight(); // 297mm

      const cardWidthOnA4 = 136;
      const cardHeightOnA4 = (canvas.height * cardWidthOnA4) / canvas.width;
      const posX = (pdfWidth - cardWidthOnA4) / 2;
      const posY = Math.max(14, (pdfHeight - cardHeightOnA4) / 2.6);

      pdf.addImage(imgData, 'PNG', posX, posY, cardWidthOnA4, cardHeightOnA4, undefined, 'FAST');
    } else {
      // 📱 Mobile Screen Fit Format:
      // Exact 82mm width with full-bleed soft #f1f5f9 outer frame highlighting the 20px round-cut white card!
      const receiptWidthMm = 82;
      const margin = 0;
      const contentWidthMm = receiptWidthMm;
      const contentHeightMm = (canvas.height * contentWidthMm) / canvas.width;
      const receiptHeightMm = contentHeightMm;

      pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [receiptWidthMm, receiptHeightMm],
      });

      pdf.setFillColor(241, 245, 249);
      pdf.rect(0, 0, receiptWidthMm, receiptHeightMm, 'F');
      pdf.addImage(imgData, 'PNG', margin, margin, contentWidthMm, contentHeightMm, undefined, 'FAST');
    }

    const filename = formatBillPdfFilename(inv.customer, inv.no || inv.id);

    return { pdf, filename };
  } finally {
    if (document.body.contains(container)) {
      document.body.removeChild(container);
    }
  }
}

/**
 * Download razor-sharp PDF invoice (Defaults to beautiful format).
 */
export async function downloadInvoicePDF(
  inv: Invoice,
  salonData?: SalonData,
  fileName?: string,
  formatType: 'thermal' | 'a4' = 'thermal'
): Promise<void> {
  const { pdf, filename } = await generateInvoicePDFBlob(inv, salonData, formatType);
  pdf.save(fileName || filename);
}

/**
 * Download High-Definition A4 Full Page PDF.
 */
export async function downloadA4InvoicePDF(
  inv: Invoice,
  salonData?: SalonData,
  fileName?: string
): Promise<void> {
  return downloadInvoicePDF(inv, salonData, fileName, 'a4');
}

/**
 * Send official WhatsApp text receipt to customer using approved Meta utility template.
 * Works for 100% of phone numbers (new and old) outside the 24-hour window.
 */
export async function sendInvoiceTextViaWhatsApp(
  inv: Invoice,
  salonData?: SalonData
): Promise<{
  success: boolean;
  method: string;
  message: string;
  notConfigured?: boolean;
  isPaymentRequired?: boolean;
  paymentUrl?: string;
}> {
  const cleanMobile = (inv.mobile || '').replace(/\D/g, '').slice(-10);

  if (!cleanMobile) {
    return {
      success: false,
      method: 'none',
      message: 'This estimate has no valid mobile number for the customer.',
    };
  }

  const balanceNum = Math.round(Number(inv.balance) || 0);
  const paymentStatus = balanceNum > 0
    ? `Due: Rs. ${balanceNum.toLocaleString('en-IN')}`
    : 'Paid In Full';

  try {
    const res = await sendWhatsAppTemplateMessage({
      mobile: cleanMobile,
      templateName: 'shree_invoice_receipt',
      languageCode: 'en_US',
      bodyParameters: [
        (inv.customer || 'Customer').trim(),
        formatEstimateNo(inv.no),
        Number(inv.total || 0).toLocaleString('en-IN'),
        paymentStatus,
      ],
      settings: salonData?.settings,
    });

    if (res.success) {
      return {
        ...res,
        message: `✅ WhatsApp text receipt for #${formatEstimateNo(inv.no)} sent successfully!`,
      };
    }
    return res;
  } catch (err: any) {
    return {
      success: false,
      method: 'network_error',
      message: err?.message || 'Error communicating with WhatsApp API',
    };
  }
}

/**
 * Send the official PDF Invoice document to a customer's WhatsApp via Meta Cloud API.
 */
export async function sendInvoicePDFViaWhatsApp(
  inv: Invoice,
  salonData?: SalonData,
  formatType: 'thermal' | 'a4' = 'thermal'
): Promise<{
  success: boolean;
  method: string;
  message: string;
  notConfigured?: boolean;
  is24HourWindow?: boolean;
  isPendingTemplate?: boolean;
  isPaymentRequired?: boolean;
  paymentUrl?: string;
}> {
  const salon = salonData?.settings?.salon || 'Shree Beauty Studio';
  const cleanMobile = (inv.mobile || '').replace(/\D/g, '').slice(-10);

  if (!cleanMobile) {
    return {
      success: false,
      method: 'none',
      message: 'This invoice has no valid mobile number for the customer.',
    };
  }

  const balanceNum = Math.round(Number(inv.balance) || 0);
  const paymentStatus = balanceNum > 0
    ? `Due: Rs. ${balanceNum.toLocaleString('en-IN')}`
    : 'Paid In Full';

  try {
    const { pdf, filename } = await generateInvoicePDFBlob(inv, salonData, formatType);
    const pdfBase64 = pdf.output('datauristring');
    const estNo = formatEstimateNo(inv.no);
    const caption = `✨ *${salon.toUpperCase()} — Official Estimate #${estNo}* ✨\nDear ${inv.customer || 'Customer'}, thank you for visiting ${salon}! 💖\nYour official estimate receipt is attached below.`;

    const res = await fetch('/api/whatsapp/send-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: cleanMobile,
        mobile: cleanMobile,
        caption,
        filename,
        pdfBase64,
        templateName: 'shree_invoice_pdf',
        templateParameters: [
          (inv.customer || 'Customer').trim(),
          estNo,
          Number(inv.total || 0).toLocaleString('en-IN'),
          paymentStatus,
        ],
        whatsappPhoneId: salonData?.settings?.whatsappPhoneId,
        whatsappAccessToken: salonData?.settings?.whatsappAccessToken,
      }),
    });

    const json = await res.json();
    if (json.success) {
      if (json.method === 'meta_template_pdf') {
        return {
          success: true,
          method: 'meta_template_pdf',
          message: '✅ Official Estimate PDF sent directly to customer WhatsApp!',
        };
      }
      return {
        success: true,
        method: json.method || 'pdf',
        isPendingTemplate: json.isPendingTemplate,
        message: json.message || '✅ PDF Estimate dispatched to customer WhatsApp!',
      };
    }

    return {
      success: false,
      method: json.method || (json.isPaymentRequired ? 'payment_required' : 'api_error'),
      notConfigured: json.notConfigured,
      is24HourWindow: json.is24HourWindow,
      isPaymentRequired: json.isPaymentRequired,
      paymentUrl: json.paymentUrl,
      message: json.error || json.message || 'Failed to send PDF estimate via WhatsApp.',
    };
  } catch (pdfErr: any) {
    console.error('[Invoice PDF] PDF send error:', pdfErr);
    return {
      success: false,
      method: 'network_error',
      message: pdfErr?.message || 'Error generating or sending PDF to WhatsApp API.',
    };
  }
}

/**
 * Build rich WhatsApp text for an invoice, including a 1-click link to view/download the official PDF online.
 */
/**
 * Caption text accompanying PDF documents. Keeps the message clean, brief, and dignified without
 * redundant service line duplication since the full itemized breakdown is already in the PDF itself.
 */
export function buildInvoicePDFShareCaption(inv: Invoice, salonData?: SalonData): string {
  const salon = salonData?.settings?.salon || 'Shree Beauty Studio';
  const salonAddress = salonData?.settings?.address || '22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat';
  const totalAmt = Number(inv.total || 0);
  const balanceDue = Number(
    inv.balance !== undefined ? inv.balance : Math.max(0, totalAmt - Number(inv.advance || 0) - Number(inv.paid || 0))
  );

  const estNo = formatEstimateNo(inv.no);

  return `✨ *${salon.toUpperCase()}* ✨
🧾 *Official Estimate Receipt #${estNo}*

Dear *${inv.customer || 'Valued Customer'}*,
Thank you for visiting ${salon}! 💖

📄 Your official estimate document is attached below.
💰 *Total Amount:* ₹${totalAmt.toLocaleString('en-IN')}
${balanceDue > 0 ? `⚠️ *Balance Due:* ₹${balanceDue.toLocaleString('en-IN')}\n` : '✅ *Payment Status:* Paid in Full\n'}
📍 *Studio:* ${salonAddress}
📞 *Contact:* +91 98241 83769
Have a wonderful day! 🙏✨`;
}

/**
 * Build rich WhatsApp text for an invoice, including a 1-click link to view/download the official PDF online.
 */
export function buildPublicInvoiceMessage(inv: Invoice, salonData?: SalonData): string {
  const salon = salonData?.settings?.salon || 'Shree Beauty Studio';
  const salonAddress =
    salonData?.settings?.address ||
    '22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat, Gujarat 395004';

  const totalAmt = Number(inv.total || 0);
  const advanceAmt = Number(inv.advance || 0);
  const paymentPaid = Number(inv.paid || 0);
  const balanceDue = Number(
    inv.balance !== undefined ? inv.balance : Math.max(0, totalAmt - advanceAmt - paymentPaid)
  );

  const linesList = (inv.lines || [])
    .map(
      (l: any) =>
        `• *${formatBillServiceName(l, inv.includeUserNamesInBill !== false)}* (${l.qty || 1}x)${l.expiry && l.type === 'P' ? ` [Exp: ${fmtExpiry(l.expiry)}]` : ''} — ₹${Number(
          l.price * (l.qty || 1)
        ).toLocaleString('en-IN')}`
    )
    .join('\n');

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://shreebeauty.studio';
  const publicPdfUrl = `${origin}/invoice/view?no=${encodeURIComponent(inv.no || 'EST-1001')}`;
  const estNo = formatEstimateNo(inv.no);

  return `✨ *${salon.toUpperCase()}* ✨
🧾 *OFFICIAL ESTIMATE #${estNo}*
────────────────────────────
Dear *${inv.customer || 'Valued Customer'}*,
Thank you for visiting ${salon}! 💖

📅 *Date:* ${formatIndianDate(inv.date)}
💳 *Payment Mode:* ${inv.mode || 'Cash'}

💅 *Services & Treatments:*
${linesList || '• Salon Service'}

────────────────────────────
💰 *Total Bill:* ₹${totalAmt.toLocaleString('en-IN')}
💵 *Amount Paid:* ₹${(paymentPaid + advanceAmt).toLocaleString('en-IN')}
${balanceDue > 0 ? `⚠️ *Balance Due:* ₹${balanceDue.toLocaleString('en-IN')}` : '✅ *Payment Status:* Paid in Full'}
────────────────────────────

📄 *Download / View PDF Bill:*
👉 ${publicPdfUrl}

📍 *Location:* ${salonAddress}
📞 *Contact:* +91 98241 83769
Have a wonderful day! 🙏✨`;
}

/**
 * Direct WhatsApp PDF sharing via native app redirection:
 * 1. Mobile (Android/iOS): Uses Web Share API to directly attach and send the actual PDF document file in WhatsApp!
 * 2. Desktop: Downloads PDF to computer + opens WhatsApp Web with the full bill & direct PDF viewer link.
 */
export async function shareInvoicePDFViaDirectWhatsApp(
  inv: Invoice,
  salonData?: SalonData,
  formatType: 'thermal' | 'a4' = 'thermal'
): Promise<{
  success: boolean;
  method: 'native_share' | 'download_and_redirect' | 'cancelled';
  message: string;
}> {
  const cleanMobile = (inv.mobile || '').replace(/\D/g, '').slice(-10);
  const salon = salonData?.settings?.salon || 'Shree Beauty Studio';
  const pdfCaption = buildInvoicePDFShareCaption(inv, salonData);
  const messageText = buildPublicInvoiceMessage(inv, salonData);

  try {
    const { pdf, filename } = await generateInvoicePDFBlob(inv, salonData, formatType);
    const pdfBlob = pdf.output('blob');

    // Attempt native file sharing on mobile / supporting browsers
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      typeof File !== 'undefined'
    ) {
      try {
        const pdfFile = new File([pdfBlob], filename, { type: 'application/pdf' });
        if (navigator.canShare({ files: [pdfFile] })) {
          await navigator.share({
            files: [pdfFile],
            title: `${salon} Estimate #${formatEstimateNo(inv.no)}`,
            text: pdfCaption,
          });
          return {
            success: true,
            method: 'native_share',
            message: '✅ Estimate PDF shared directly via WhatsApp!',
          };
        }
      } catch (shareErr: any) {
        if (shareErr?.name === 'AbortError') {
          return { success: false, method: 'cancelled', message: 'Share action cancelled.' };
        }
        console.warn('Native file share failed, falling back to download and redirect:', shareErr);
      }
    }

    // Desktop fallback: Download PDF and open WhatsApp Web with public bill link
    pdf.save(filename);

    if (cleanMobile.length === 10) {
      const waUrl = `https://wa.me/91${cleanMobile}?text=${encodeURIComponent(messageText)}`;
      window.open(waUrl, '_blank');
    } else {
      const waUrl = `https://wa.me/?text=${encodeURIComponent(messageText)}`;
      window.open(waUrl, '_blank');
    }

    return {
      success: true,
      method: 'download_and_redirect',
      message: '📄 PDF downloaded! WhatsApp Web opened with bill & link. Tap 📎 to attach PDF.',
    };
  } catch (err: any) {
    console.error('Error in shareInvoicePDFViaDirectWhatsApp:', err);
    return {
      success: false,
      method: 'download_and_redirect',
      message: err?.message || 'Error generating PDF for WhatsApp sharing.',
    };
  }
}

