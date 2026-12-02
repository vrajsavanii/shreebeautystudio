// components/billing/InvoiceReceiptModal.tsx
'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Printer,
  Download,
  MessageCircle,
  MessageSquare,
  CheckCircle2,
  Share2,
  FileText,
  Sparkles,
  Loader2,
  AlertCircle,
  Mail,
  Send,
  Copy,
  ExternalLink,
  Pencil,
} from 'lucide-react';
import { Invoice, SalonData } from '@/types/salon';
import { SHREE_INVOICE_BILL_LOGO_BASE64 } from '@/lib/logo-base64';
import {
  downloadInvoicePDF,
  formatIndianDate,
  sendInvoicePDFViaWhatsApp,
  sendInvoiceTextViaWhatsApp,
  cleanServiceNameForBill,
  shareInvoicePDFViaDirectWhatsApp,
  buildPublicInvoiceMessage,
} from '@/lib/invoice-pdf';
import { getQuickBillGoogleCalendarUrl } from '@/lib/calendar';
import { money, fmtExpiry, formatSalonPhones, formatEstimateNo, stripEstimatePrefix } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';


type WAStatus = 'idle' | 'sending' | 'sent' | 'failed' | 'not_configured';
type WAResult = {
  status: WAStatus;
  message: string;
  isPaymentRequired?: boolean;
  paymentUrl?: string;
};
type EmailResult = { status: 'idle' | 'sending' | 'sent' | 'failed'; message: string };

interface InvoiceReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  salonData?: SalonData;
  onEdit?: (invoice: Invoice) => void;
}

export default function InvoiceReceiptModal({
  isOpen,
  onClose,
  invoice,
  salonData,
  onEdit,
}: InvoiceReceiptModalProps) {
  const { toast } = useToast();
  const [downloading, setDownloading] = useState(false);
  const [downloadingFormat, setDownloadingFormat] = useState<'thermal' | 'a4' | null>(null);
  const [waResult, setWaResult] = useState<WAResult>({ status: 'idle', message: '' });
  const [waPdfResult, setWaPdfResult] = useState<WAResult>({ status: 'idle', message: '' });
  const [waTextResult, setWaTextResult] = useState<WAResult>({ status: 'idle', message: '' });
  const [emailResult, setEmailResult] = useState<EmailResult>({ status: 'idle', message: '' });
  const [emailFallback, setEmailFallback] = useState<{
    targetEmail: string;
    gmailUrl: string;
    mailtoUrl: string;
    subject: string;
    body: string;
    isDomainRestriction?: boolean;
  } | null>(null);

  if (!isOpen || !invoice) return null;

  const salon = salonData?.settings?.salon || 'Shree Beauty Studio';
  const salonAddress =
    salonData?.settings?.address ||
    '22, Radhika Society, Near Cancer Hospital, Katargam, Surat - 395004';
  const salonPhone = formatSalonPhones(salonData?.settings);
  const salonEmail = salonData?.settings?.email || 'shreebeauty.studio22@gmail.com';

  const invNo = stripEstimatePrefix(invoice.no, '1001');
  const displayEstNo = formatEstimateNo(invoice.no);
  const invDate = formatIndianDate(invoice.date);
  const linkedBridal = (salonData?.bridal || []).find(
    (b) =>
      (invoice.bridalBookingId && b.id === invoice.bridalBookingId) ||
      (b.invoiceId && b.invoiceId === invoice.id)
  );
  const rawEventDate =
    invoice.eventDate ||
    invoice.appointmentDate ||
    linkedBridal?.weddingDate ||
    linkedBridal?.date ||
    '';
  const eventDate = rawEventDate ? formatIndianDate(rawEventDate) : '';
  const venueText = (invoice.venue || linkedBridal?.venue || '').trim();
  const isEventOrBridal = Boolean(
    invoice.bridalBookingId ||
    linkedBridal ||
    invoice.id?.startsWith('booking-') ||
    invoice.no?.startsWith('BK-')
  );

  const totalAmt = Number(invoice.total || 0);
  const advanceAmt = Number(invoice.advance || 0);
  const discountAmt = Number(invoice.discount || 0);
  const paymentPaid = Number(invoice.paid || 0);
  const balanceDue = Number(
    invoice.balance !== undefined
      ? invoice.balance
      : Math.max(0, totalAmt - advanceAmt)
  );

  const handleDownloadPDF = async () => {
    try {
      setDownloading(true);
      const rawCustomerName = (invoice.customer || 'estimate').trim();
      const cleanCustomerName = rawCustomerName.replace(/[^a-zA-Z0-9_\-]/g, '_').toLowerCase();
      const filename = `${cleanCustomerName || 'estimate'}_${displayEstNo || 'bill'}.pdf`;

      // Generate razor-sharp Mobile-Fit PDF directly in browser via jsPDF (100% reliable, zero server dependency)
      await downloadInvoicePDF(invoice, salonData, filename, downloadingFormat || 'thermal');
      toast(`✅ Estimate PDF (${filename}) downloaded successfully!`);
    } catch (e: any) {
      // Fallback to server route if client-side rendering fails
      try {
        const res = await fetch(`/api/billing/${invoice.id || '105'}/pdf`);
        if (res.ok) {
          const blob = await res.blob();
          const blobUrl = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = blobUrl;
          a.download = `${invoice.customer || 'estimate'}.pdf`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(blobUrl);
          toast(`✅ Bill PDF downloaded successfully!`);
          return;
        }
      } catch {}
      toast(`PDF download error: ${e?.message || e || 'Failed to download'}`, 'error');
    } finally {
      setDownloading(false);
      setDownloadingFormat(null);
    }
  };

  const buildRichInvoiceMessage = () => {
    if (!invoice) return '';
    const linesList = (invoice.lines || [])
      .map((l: any) => `• ${cleanServiceNameForBill(l.name)} (${l.qty || 1}x) : ${money(l.price * (l.qty || 1))}`)
      .join('\n');
    return `✨ *${salon.toUpperCase()} — ESTIMATE #${displayEstNo}* ✨
────────────────────────────
Dear ${invoice.customer || 'Valued Customer'},
Thank you for visiting ${salon}! 💖

📄 *Estimate No:* ${displayEstNo}
📅 *Date:* ${invDate}
💳 *Payment Mode:* ${invoice.mode || 'GPay UPI'}

*Services & Items:*
${linesList || '• Salon Service'}

────────────────────────────
*Total Bill:* ${money(totalAmt)}
*Amount Paid:* ${money(paymentPaid + advanceAmt)}
*Balance Due:* ${money(balanceDue)}
────────────────────────────

📍 ${salonAddress}
📞 +91 98241 83769
Have a wonderful day! 🙏✨`;
  };

  const handleDirectWhatsApp = () => {
    if (!invoice.mobile) {
      toast('No mobile number on this invoice.', 'error');
      return;
    }
    const cleanDigits = (invoice.mobile || '').replace(/\D/g, '').slice(-10);
    const invoiceText = buildPublicInvoiceMessage(invoice, salonData);
    if (cleanDigits.length === 10) {
      window.open(`https://wa.me/91${cleanDigits}?text=${encodeURIComponent(invoiceText)}`, '_blank');
      setWaResult({ status: 'sent', message: '📱 Opening WhatsApp with bill & PDF link...' });
      toast('📱 Opening WhatsApp with bill & PDF link...', 'info');
      setTimeout(() => setWaResult({ status: 'idle', message: '' }), 5000);
    } else {
      toast('Invalid 10-digit mobile number on invoice.', 'error');
    }
  };

  const handleSendWhatsAppPDF = async () => {
    if (!invoice.mobile) {
      setWaPdfResult({ status: 'failed', message: 'No mobile number on this invoice.' });
      setWaResult({ status: 'failed', message: 'No mobile number on this invoice.' });
      toast('No mobile number on this invoice.', 'error');
      setTimeout(() => {
        setWaPdfResult({ status: 'idle', message: '' });
        setWaResult({ status: 'idle', message: '' });
      }, 4000);
      return;
    }

    setWaPdfResult({ status: 'sending', message: 'Sending bill PDF via WhatsApp…' });
    setWaResult({ status: 'sending', message: 'Sending bill PDF via WhatsApp…' });

    try {
      const res = await fetch(`/api/billing/${invoice.id || invoice.no || '105'}/whatsapp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoice, salonData }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setWaPdfResult({ status: 'sent', message: data.message || 'Bill PDF sent on WhatsApp!' });
        setWaResult({ status: 'sent', message: data.message || 'Bill PDF sent on WhatsApp!' });
        toast(data.message || 'Bill PDF sent on WhatsApp!');
        setTimeout(() => {
          setWaPdfResult({ status: 'idle', message: '' });
          setWaResult({ status: 'idle', message: '' });
        }, 5000);
      } else {
        if (data.directWaUrl) {
          window.open(data.directWaUrl, '_blank');
          setWaPdfResult({ status: 'sent', message: 'Opened WhatsApp with bill message.' });
          setWaResult({ status: 'sent', message: 'Opened WhatsApp with bill message.' });
          toast(data.message || 'Opening WhatsApp with bill message…', 'info');
          setTimeout(() => {
            setWaPdfResult({ status: 'idle', message: '' });
            setWaResult({ status: 'idle', message: '' });
          }, 5000);
        } else {
          const errMsg = data.error || data.message || 'WhatsApp PDF send failed.';
          setWaPdfResult({ status: 'failed', message: errMsg });
          setWaResult({ status: 'failed', message: errMsg });
          toast(errMsg, 'error');
        }
      }
    } catch (e: any) {
      const errMsg = e?.message || 'Unexpected error while sending WhatsApp PDF.';
      setWaPdfResult({ status: 'failed', message: errMsg });
      setWaResult({ status: 'failed', message: errMsg });
      toast(errMsg, 'error');
    }
  };

  const handleSendWhatsAppText = async () => {
    if (!invoice.mobile) {
      setWaTextResult({ status: 'failed', message: 'No mobile number on this invoice.' });
      setWaResult({ status: 'failed', message: 'No mobile number on this invoice.' });
      setTimeout(() => {
        setWaTextResult({ status: 'idle', message: '' });
        setWaResult({ status: 'idle', message: '' });
      }, 4000);
      return;
    }

    setWaTextResult({ status: 'sending', message: 'Sending official text receipt via Meta API…' });
    setWaResult({ status: 'sending', message: 'Sending official text receipt via Meta API…' });

    try {
      const res = await sendInvoiceTextViaWhatsApp(invoice, salonData);
      if (res.success) {
        setWaTextResult({ status: 'sent', message: res.message });
        setWaResult({ status: 'sent', message: res.message });
        toast(res.message);
        setTimeout(() => {
          setWaTextResult({ status: 'idle', message: '' });
          setWaResult({ status: 'idle', message: '' });
        }, 5000);
      } else {
        const isPayment = res.isPaymentRequired;
        const msg = isPayment
          ? 'Meta requires a payment method on your WhatsApp account before automated delivery. Use Direct WA below.'
          : res.message || 'WhatsApp text delivery failed.';
        setWaTextResult({
          status: 'failed',
          message: msg,
          isPaymentRequired: isPayment,
          paymentUrl: res.paymentUrl,
        });
        setWaResult({
          status: 'failed',
          message: msg,
          isPaymentRequired: isPayment,
          paymentUrl: res.paymentUrl,
        });
        toast(msg, 'error');
      }
    } catch (e: any) {
      const errMsg = e?.message || 'Unexpected error while sending WhatsApp text receipt.';
      setWaTextResult({ status: 'failed', message: errMsg });
      setWaResult({ status: 'failed', message: errMsg });
      toast(errMsg, 'error');
    }
  };

  const handleSendEmail = async () => {
    const cust = (salonData?.customers || []).find((c: any) => c.mobile === invoice.mobile);
    let targetEmail = cust?.email;

    if (!targetEmail) {
      const inputEmail = window.prompt(`Enter customer email address for ${invoice.customer}:`, '');
      if (!inputEmail || !inputEmail.includes('@')) {
        if (inputEmail) toast('Invalid email address entered.', 'error');
        return;
      }
      targetEmail = inputEmail.trim();
    }

    setEmailResult({ status: 'sending', message: `Sending estimate email to ${targetEmail}…` });
    const invoiceEmailSubject = `📄 Official Estimate #${displayEstNo} from ${salon}`;
    const invoiceSummaryText = buildRichInvoiceMessage();
    const defaultGmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetEmail)}&su=${encodeURIComponent(invoiceEmailSubject)}&body=${encodeURIComponent(invoiceSummaryText)}`;
    const defaultMailtoUrl = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(invoiceEmailSubject)}&body=${encodeURIComponent(invoiceSummaryText)}`;

    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'invoice',
          to: targetEmail,
          subject: invoiceEmailSubject,
          data: {
            customerName: invoice.customer,
            invoiceNo: displayEstNo,
            date: invoice.date,
            total: invoice.total,
            mode: invoice.mode,
            lines: invoice.lines,
            salonName: salon,
          },
          apiKey: salonData?.settings?.resendApiKey,
          fromEmail: salonData?.settings?.resendFromEmail,
          replyTo: 'shreebeauty.studio22@gmail.com',
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setEmailResult({ status: 'sent', message: `✅ Estimate successfully emailed to ${targetEmail}!` });
        toast(`✅ Estimate successfully emailed to ${targetEmail}!`);
        setEmailFallback(null);
        setTimeout(() => setEmailResult({ status: 'idle', message: '' }), 5000);
      } else {
        const finalGmailUrl = data.fallback?.gmailUrl || defaultGmailUrl;
        const finalMailtoUrl = data.fallback?.mailtoUrl || defaultMailtoUrl;

        setEmailFallback({
          targetEmail,
          gmailUrl: finalGmailUrl,
          mailtoUrl: finalMailtoUrl,
          subject: invoiceEmailSubject,
          body: invoiceSummaryText,
          isDomainRestriction: false,
        });

        setEmailResult({ status: 'idle', message: '' });
        toast('Click below to dispatch estimate via Gmail or Mail app.', 'info');
      }
    } catch {
      setEmailFallback({
        targetEmail,
        gmailUrl: defaultGmailUrl,
        mailtoUrl: defaultMailtoUrl,
        subject: invoiceEmailSubject,
        body: invoiceSummaryText,
        isDomainRestriction: false,
      });
      setEmailResult({ status: 'idle', message: '' });
      toast('Click below to open Gmail or your default email app to dispatch.', 'info');
    }
  };

  const handlePrint = async () => {
    // Direct print via hidden iframe with exact server template
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    try {
      const res = await fetch(`/api/billing/${invoice.id || invoice.no || '105'}/preview`);
      if (res.ok) {
        const html = await res.text();
        const doc = iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(html);
          doc.close();
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => {
              if (document.body.contains(iframe)) document.body.removeChild(iframe);
            }, 2500);
          }, 350);
          return;
        }
      }
    } catch (e) {
      console.warn('Preview print fetch error:', e);
    }

    const printContent = document.getElementById('shree-invoice-sample-template');
    if (!printContent) {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
      window.print();
      return;
    }

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Estimate Receipt - ${displayEstNo} - ${invoice.customer}</title>
            <style>
              @page { size: auto; margin: 0mm !important; }
              * { box-sizing: border-box !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
              body { margin: 0; padding: 0; background: #fff; font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, sans-serif; }
              .print-container { width: 400px; margin: 0 auto; padding: 24px 24px 28px 24px; box-sizing: border-box; }
            </style>
          </head>
          <body>
            <div class="print-container">${printContent.innerHTML}</div>
          </body>
        </html>
      `);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) document.body.removeChild(iframe);
        }, 2500);
      }, 300);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(4px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 8,
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        style={{
          background: '#ffffff',
          borderRadius: 14,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)',
          width: '100%',
          maxWidth: 460,
          maxHeight: '96vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          border: '1px solid #e2e8f0',
        }}
      >
        {/* Header Bar */}
        <div
          style={{
            background: 'linear-gradient(135deg, #023d38 0%, #0d544c 100%)',
            color: '#fff',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                background: 'rgba(255,255,255,0.2)',
                borderRadius: '50%',
                width: 28,
                height: 28,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <CheckCircle2 size={16} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.2 }}>
                Official Estimate Receipt
              </div>
              <div style={{ fontSize: 10.5, opacity: 0.85 }}>
                Estimate #{displayEstNo} • {invoice.customer}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(invoice);
                }}
                style={{
                  background: 'rgba(255,255,255,0.2)',
                  border: '1px solid rgba(255,255,255,0.3)',
                  borderRadius: 6,
                  padding: '4px 10px',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
                title="✏️ Edit this Estimate"
              >
                <Pencil size={12} /> Edit Bill
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'rgba(255,255,255,0.15)',
                border: 'none',
                borderRadius: '50%',
                width: 28,
                height: 28,
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Body */}
        <div
          className="no-scrollbar"
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '10px 12px',
            background: '#f8fafc',
          }}
        >
          <div
            id="shree-invoice-sample-template"
            style={{
              background: '#ffffff',
              borderRadius: 8,
              padding: '14px 16px 14px 16px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
              border: 'none',
              fontFamily:
                "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif",
              color: '#111111',
              width: '100%',
              maxWidth: '100%',
              boxSizing: 'border-box',
              margin: '0 auto',
            }}
          >
            {/* 1. Original Shree Beauty Studio Logo (With Official Studio Name) */}
            <img
              src={SHREE_INVOICE_BILL_LOGO_BASE64}
              alt="Shree Beauty Studio Logo"
              style={{
                width: '62%',
                maxWidth: 215,
                height: 'auto',
                objectFit: 'contain',
                display: 'block',
                margin: '0 auto 6px auto',
              }}
            />

            {/* 3. Address block */}
            <div
              style={{
                textAlign: 'center',
                fontSize: 11,
                lineHeight: 1.4,
                color: '#52525b',
                marginBottom: 8,
              }}
            >
              <p style={{ margin: '1px 0' }}>{salonAddress}</p>
              <p style={{ margin: '1px 0' }}>
                Email: <span style={{ color: '#3f3f46', fontWeight: 500 }}>{salonEmail}</span>
              </p>
              <p style={{ margin: '1px 0', color: '#3f3f46', fontWeight: 500 }}>
                Phone / WhatsApp: {salonPhone}
              </p>
            </div>

            {/* 4. Dashed line */}
            <div style={{ borderTop: '1px dashed #cbd5e1', margin: '8px 0 10px 0', width: '100%' }} />

            {/* 5. Info rows */}
            <table
              className="receipt-info-table"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: 'none',
                marginBottom: 10,
                fontSize: 12.5,
                lineHeight: 1.4,
              }}
            >
              <tbody>
                <tr>
                  <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                    Est. No :
                  </td>
                  <td style={{ padding: '2px 0', fontWeight: 500, color: '#111827', border: 'none', borderBottom: 'none' }}>
                    {invNo}
                  </td>
                </tr>
                <tr>
                  <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                    Date :
                  </td>
                  <td style={{ padding: '2px 0', fontWeight: 500, color: '#111827', border: 'none', borderBottom: 'none' }}>
                    {invDate}
                  </td>
                </tr>
                <tr>
                  <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                    Name :
                  </td>
                  <td style={{ padding: '2px 0', fontWeight: 600, color: '#111827', border: 'none', borderBottom: 'none' }}>
                    {invoice.customer || ''}
                  </td>
                </tr>
                <tr>
                  <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                    Phone :
                  </td>
                  <td style={{ padding: '2px 0', fontWeight: 500, color: '#111827', border: 'none', borderBottom: 'none' }}>
                    {invoice.mobile || ''}
                  </td>
                </tr>
                {(eventDate || isEventOrBridal) && (
                  <tr>
                    <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                      Event Date :
                    </td>
                    <td style={{ padding: '2px 0', fontWeight: 500, color: '#111827', border: 'none', borderBottom: 'none' }}>
                      {eventDate || '—'}
                    </td>
                  </tr>
                )}
                {(venueText || isEventOrBridal) && (
                  <tr>
                    <td style={{ width: 82, padding: '2px 0', fontWeight: 600, color: '#475569', border: 'none', borderBottom: 'none' }}>
                      Venue :
                    </td>
                    <td style={{ padding: '2px 0', fontWeight: 500, color: '#111827', border: 'none', borderBottom: 'none' }}>
                      {venueText || '—'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* 6. Services Table (Sadu & Simple horizontal rules) */}
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: 'none',
                marginBottom: 4,
                fontSize: 12.5,
              }}
            >
              <thead>
                <tr>
                  <th
                    style={{
                      border: 'none',
                      borderTop: '1px solid #334155',
                      borderBottom: '1px solid #334155',
                      padding: '5px 4px',
                      fontSize: 11,
                      fontWeight: 600,
                      textAlign: 'left',
                      color: '#334155',
                      letterSpacing: '0.04em',
                    }}
                  >
                    SERVICE
                  </th>
                  <th
                    style={{
                      border: 'none',
                      borderTop: '1px solid #334155',
                      borderBottom: '1px solid #334155',
                      padding: '5px 4px',
                      fontSize: 11,
                      fontWeight: 600,
                      textAlign: 'center',
                      width: 40,
                      color: '#334155',
                      letterSpacing: '0.04em',
                    }}
                  >
                    QTY
                  </th>
                  <th
                    style={{
                      border: 'none',
                      borderTop: '1px solid #334155',
                      borderBottom: '1px solid #334155',
                      padding: '5px 4px',
                      fontSize: 11,
                      fontWeight: 600,
                      textAlign: 'right',
                      width: 64,
                      color: '#334155',
                      letterSpacing: '0.04em',
                    }}
                  >
                    PRICE
                  </th>
                  <th
                    style={{
                      border: 'none',
                      borderTop: '1px solid #334155',
                      borderBottom: '1px solid #334155',
                      padding: '5px 4px',
                      fontSize: 11,
                      fontWeight: 600,
                      textAlign: 'right',
                      width: 72,
                      color: '#334155',
                      letterSpacing: '0.04em',
                    }}
                  >
                    TOTAL
                  </th>
                </tr>
              </thead>
              <tbody>
                {(invoice.lines || []).map((l, idx) => {
                  const qty = Number(l.qty) || 1;
                  const price = Number(l.price) || 0;
                  const gross = qty * price;
                  const disc = Number(l.discount || 0);
                  const discAmt =
                    disc > 0
                      ? l.discountType === '%'
                        ? (gross * disc) / 100
                        : disc
                      : 0;
                  const lineTotal = Math.max(0, gross - discAmt);

                  return (
                    <tr key={idx}>
                      <td
                        style={{
                          border: 'none',
                          padding: '4.5px 4px',
                          textAlign: 'left',
                          fontWeight: 500,
                          color: '#111827',
                        }}
                      >
                        {cleanServiceNameForBill(l.name)}
                      </td>
                      <td
                        style={{
                          border: 'none',
                          padding: '4.5px 4px',
                          textAlign: 'center',
                          color: '#334155',
                        }}
                      >
                        {qty}
                      </td>
                      <td
                        style={{
                          border: 'none',
                          padding: '4.5px 4px',
                          textAlign: 'right',
                          color: '#334155',
                        }}
                      >
                        {price.toLocaleString('en-IN')}
                      </td>
                      <td
                        style={{
                          border: 'none',
                          padding: '4.5px 4px',
                          textAlign: 'right',
                          fontWeight: 600,
                          color: '#111827',
                        }}
                      >
                        {lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* 7. Summary Table (Borderless Sadu & Simple ledger) */}
            <table
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: 'none',
                borderTop: '1px solid #334155',
                marginTop: 2,
                marginBottom: 10,
                fontSize: 12.5,
              }}
            >
              <tbody>
                <tr>
                  <td
                    style={{
                      border: 'none',
                      padding: '5px 4px 3px 4px',
                      fontWeight: 700,
                      width: '55%',
                      color: '#111827',
                    }}
                  >
                    Grand Total
                  </td>
                  <td
                    style={{
                      border: 'none',
                      padding: '5px 4px 3px 4px',
                      textAlign: 'right',
                      fontWeight: 700,
                      width: '45%',
                      color: '#111827',
                    }}
                  >
                    ₹{totalAmt.toLocaleString('en-IN')}
                  </td>
                </tr>
                {discountAmt > 0 && (
                  <tr>
                    <td
                      style={{
                        border: 'none',
                        padding: '3.5px 4px',
                        width: '55%',
                        color: '#475569',
                      }}
                    >
                      Discount
                    </td>
                    <td
                      style={{
                        border: 'none',
                        padding: '3.5px 4px',
                        textAlign: 'right',
                        fontWeight: 500,
                        width: '45%',
                        color: '#15803d',
                      }}
                    >
                      -₹{discountAmt.toLocaleString('en-IN')}
                    </td>
                  </tr>
                )}
                {advanceAmt > 0 && (
                  <tr>
                    <td
                      style={{
                        border: 'none',
                        padding: '3.5px 4px',
                        width: '55%',
                        color: '#475569',
                      }}
                    >
                      Advance Received
                    </td>
                    <td
                      style={{
                        border: 'none',
                        padding: '3.5px 4px',
                        textAlign: 'right',
                        fontWeight: 500,
                        width: '45%',
                        color: '#111827',
                      }}
                    >
                      ₹{advanceAmt.toLocaleString('en-IN')}
                    </td>
                  </tr>
                )}
                <tr>
                  <td
                    style={{
                      border: 'none',
                      padding: '4.5px 4px 2px 4px',
                      fontWeight: 700,
                      fontSize: 13,
                      width: '55%',
                      color: '#111827',
                    }}
                  >
                    Balance Due
                  </td>
                  <td
                    style={{
                      border: 'none',
                      padding: '4.5px 4px 2px 4px',
                      textAlign: 'right',
                      fontWeight: 700,
                      fontSize: 13,
                      width: '45%',
                      color: '#111827',
                    }}
                  >
                    ₹{balanceDue.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* 8. Footer */}
            <div style={{ textAlign: 'center', paddingTop: 2 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 600,
                  color: '#111827',
                  marginBottom: 3,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                }}
              >
                Thank you for choosing us! <span>🙏</span>
              </div>
              <div
                style={{
                  fontSize: 10.5,
                  color: '#64748b',
                  lineHeight: 1.4,
                  maxWidth: 310,
                  margin: '0 auto',
                }}
              >
                We truly value your trust and hope your experience was everything you imagined !!
              </div>
            </div>
          </div>
        </div>

        {/* Footer Action Buttons */}
        <div
          style={{
            padding: '10px 12px',
            background: '#f8fafc',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            flexShrink: 0,
          }}
        >
          {/* Status feedback bar if any */}
          {((waResult.message && waResult.status !== 'idle') || (emailResult.message && emailResult.status !== 'idle')) && (
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                padding: '7px 12px',
                borderRadius: 8,
                background:
                  waResult.status === 'sent' || emailResult.status === 'sent'
                    ? '#dcfce7'
                    : waResult.status === 'sending' || emailResult.status === 'sending'
                    ? '#e0f2fe'
                    : '#fee2e2',
                color:
                  waResult.status === 'sent' || emailResult.status === 'sent'
                    ? '#15803d'
                    : waResult.status === 'sending' || emailResult.status === 'sending'
                    ? '#0369a1'
                    : '#b91c1c',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {waResult.message || emailResult.message}
            </div>
          )}

          {/* Email Fallback Card for Seamless Dispatch */}
          {emailFallback && (
            <div
              style={{
                background: '#FEF2F2',
                border: '1.5px solid #FECACA',
                borderRadius: 10,
                padding: '12px 14px',
                marginBottom: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#991B1B' }}>
                  <AlertCircle size={15} color="#DC2626" />
                  <span>Dispatch Estimate via Email</span>
                </div>
                <button
                  type="button"
                  onClick={() => setEmailFallback(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontSize: 14,
                    color: '#991B1B',
                    padding: 2,
                  }}
                  title="Dismiss"
                >
                  <X size={14} />
                </button>
              </div>

              <div style={{ fontSize: 11.5, color: '#7F1D1D', lineHeight: 1.45 }}>
                Send official pre-formatted estimate receipt directly to <b>{emailFallback.targetEmail}</b>:
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 2 }}>
                <a
                  href={emailFallback.gmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm"
                  style={{
                    background: '#EA4335',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 11.5,
                    padding: '7px 12px',
                    borderRadius: 6,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Mail size={13} /> Open in Gmail Compose
                </a>

                <a
                  href={emailFallback.mailtoUrl}
                  className="btn btn-sm"
                  style={{
                    background: '#05424A',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 11.5,
                    padding: '7px 12px',
                    borderRadius: 6,
                    textDecoration: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Send size={13} /> Open Mail App
                </a>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(emailFallback.body);
                    toast('📋 Estimate email body copied to clipboard!');
                  }}
                  className="btn btn-sm"
                  style={{
                    background: '#ffffff',
                    color: '#374151',
                    border: '1px solid #D1D5DB',
                    fontWeight: 600,
                    fontSize: 11.5,
                    padding: '7px 12px',
                    borderRadius: 6,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Copy size={13} /> Copy Email Body
                </button>
              </div>
            </div>
          )}

          {/* WhatsApp Payment Requirement Alert */}
          {(waResult.isPaymentRequired || (waResult.status === 'failed' && salonData?.settings?.whatsappPaymentIssue)) && (
            <div
              style={{
                background: '#fef2f2',
                border: '1.5px solid #fca5a5',
                borderRadius: 10,
                padding: '12px 14px',
                marginBottom: 12,
                fontSize: 12,
                color: '#991b1b',
              }}
            >
              <div style={{ fontWeight: 800, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <AlertCircle size={16} color="#dc2626" />
                <span>Meta WhatsApp Action Required: Add Payment Method</span>
              </div>
              <div style={{ fontSize: 11.5, color: '#7f1d1d', lineHeight: 1.45, marginBottom: 10 }}>
                Meta Cloud API has temporarily paused automated messages because no payment method is linked to your WhatsApp Business Account (ID: 3350176545369989). Add a payment method on Meta, or use Direct WA below.
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a
                  href={
                    waResult.paymentUrl ||
                    salonData?.settings?.whatsappPaymentIssue?.href ||
                    'https://business.facebook.com/billing_hub/accounts/details/?business_id=2541939702957992&asset_id=3350176545369989&wizard_name=ADD_PM&account_type=whatsapp-business-account'
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: '#dc2626',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: 11.5,
                    padding: '7px 12px',
                    borderRadius: 6,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    boxShadow: '0 2px 6px rgba(220,38,38,0.3)',
                  }}
                >
                  <ExternalLink size={13} />
                  <span>💳 Add Payment Method on Meta</span>
                </a>
                {invoice.mobile && (
                  <a
                    href={`https://wa.me/91${invoice.mobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(buildRichInvoiceMessage())}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      background: '#25D366',
                      color: '#ffffff',
                      fontWeight: 700,
                      fontSize: 11.5,
                      padding: '7px 12px',
                      borderRadius: 6,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      boxShadow: '0 2px 6px rgba(37,211,102,0.3)',
                    }}
                  >
                    <MessageCircle size={13} />
                    <span>💬 Deliver via Direct WA</span>
                  </a>
                )}
              </div>
            </div>
          )}

          {/* WhatsApp Direct Fallback Alert if Meta 24h window closed or general failure */}
          {waResult.status === 'failed' && !waResult.isPaymentRequired && !salonData?.settings?.whatsappPaymentIssue && (
            <div
              style={{
                background: '#fffbeb',
                border: '1.5px solid #fde68a',
                borderRadius: 10,
                padding: '10px 14px',
                marginBottom: 12,
                fontSize: 12,
                color: '#92400e',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 8,
              }}
            >
              <div>
                <span style={{ fontWeight: 800 }}>⚠️ {waResult.message}</span>
                <div style={{ fontSize: 11, color: '#b45309', marginTop: 2 }}>
                  Meta Cloud API requires customer interaction first. Click below to deliver via WhatsApp Web/App:
                </div>
              </div>
              {invoice.mobile && (
                <a
                  href={`https://wa.me/91${invoice.mobile.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(buildRichInvoiceMessage())}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    background: '#25D366',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: 12,
                    padding: '7px 12px',
                    borderRadius: 6,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    boxShadow: '0 2px 6px rgba(37,211,102,0.3)',
                  }}
                >
                  <MessageCircle size={13} />
                  <span>Open WhatsApp Web/App</span>
                </a>
              )}
            </div>
          )}

          {/* Print Bill, Full PDF, Edit & Done Actions */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={downloading}
                onClick={handleDownloadPDF}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 10px',
                  fontWeight: 700,
                  fontSize: 11.5,
                  border: '1.5px solid #059669',
                  borderRadius: 7,
                  background: '#059669',
                  color: '#ffffff',
                  cursor: downloading ? 'wait' : 'pointer',
                  whiteSpace: 'nowrap',
                  opacity: downloading ? 0.75 : 1,
                }}
                title="Download Official Estimate PDF file"
              >
                {downloading ? <Loader2 size={13} className="spin" /> : <Download size={13} />}
                <span>{downloading ? 'Downloading…' : 'Download PDF'}</span>
              </button>

              <a
                href={`/api/billing/${invoice.id || invoice.no}/pdf?inline=1`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-ghost btn-sm"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 9px',
                  fontWeight: 700,
                  fontSize: 11.5,
                  border: '1.5px solid #a7f3d0',
                  borderRadius: 7,
                  background: '#ecfdf5',
                  color: '#047857',
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                }}
                title="Open high-definition PDF in new browser tab"
              >
                <FileText size={13} /> Open Full PDF
              </a>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handlePrint}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 10px',
                  fontWeight: 700,
                  fontSize: 11.5,
                  border: '1.5px solid #cbd5e1',
                  borderRadius: 7,
                  background: '#ffffff',
                  color: '#334155',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <Printer size={13} /> Print Bill
              </button>

              {onEdit && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    onClose();
                    onEdit(invoice);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 10px',
                    fontWeight: 700,
                    fontSize: 11.5,
                    border: '1.5px solid #ddd6fe',
                    borderRadius: 7,
                    background: '#f5f3ff',
                    color: '#7c3aed',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                  title="✏️ Edit this Estimate"
                >
                  <Pencil size={13} /> Edit Bill
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onClose}
              style={{
                padding: '6px 16px',
                fontWeight: 800,
                fontSize: 11.5,
                borderRadius: 7,
                background: '#0d9488',
                color: '#ffffff',
                border: 'none',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
