// app/invoice/view/page.tsx
'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Download, Printer, MessageCircle, CheckCircle2, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';
import { Invoice, SalonData } from '@/types/salon';
import { downloadInvoicePDF, formatIndianDate, cleanServiceNameForBill, formatBillServiceName } from '@/lib/invoice-pdf';
import { money, formatSalonPhones, formatEstimateNo, stripEstimatePrefix } from '@/lib/utils';
import { SHREE_INVOICE_BILL_LOGO_BASE64, SHREE_INVOICE_THERMAL_LOGO_BASE64 } from '@/lib/logo-base64';

function InvoiceViewerContent() {
  const searchParams = useSearchParams();
  const no = searchParams.get('no') || '';
  const id = searchParams.get('id') || '';

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [settings, setSettings] = useState<any>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!no && !id) {
      setError('No estimate reference provided.');
      setLoading(false);
      return;
    }

    const fetchInvoice = async () => {
      try {
        setLoading(true);
        const query = no ? `no=${encodeURIComponent(no)}` : `id=${encodeURIComponent(id)}`;
        const res = await fetch(`/api/public-invoice?${query}`);
        const data = await res.json();
        if (data.success && data.invoice) {
          setInvoice(data.invoice);
          setSettings(data.settings);
        } else {
          setError(data.error || 'Estimate not found.');
        }
      } catch (err: any) {
        setError('Error loading estimate. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchInvoice();
  }, [no, id]);

  const handleDownload = async (format: 'a4' | 'thermal' = 'a4') => {
    if (!invoice) return;
    try {
      setDownloading(true);
      const fakeSalonData = {
        settings: settings || { salon: 'Shree Beauty Studio' },
      } as unknown as SalonData;
      await downloadInvoicePDF(invoice, fakeSalonData, undefined, format);
    } catch (e) {
      alert('Could not generate PDF. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <div style={{ width: 40, height: 40, border: '3px solid #047857', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p style={{ fontSize: 14, color: '#4b5563', fontWeight: 600 }}>Loading official estimate…</p>
        <style>{`@keyframes spin { 100% { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 24, maxWidth: 440, textAlign: 'center' }}>
          <AlertCircle size={40} color="#dc2626" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ fontSize: 18, fontWeight: 800, color: '#991b1b', marginBottom: 6 }}>Estimate Not Found</h2>
          <p style={{ fontSize: 13, color: '#7f1d1d', lineHeight: 1.5, marginBottom: 16 }}>
            {error || 'The requested estimate reference could not be verified in our records.'}
          </p>
          <a
            href="https://wa.me/919824183769"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#25D366',
              color: '#fff',
              padding: '8px 16px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
            }}
          >
            <MessageCircle size={15} />
            <span>Contact Salon on WhatsApp</span>
          </a>
        </div>
      </div>
    );
  }

  const salon = settings?.salon || 'Shree Beauty Studio';
  const salonAddress = settings?.address || '22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat, Gujarat 395004';
  const salonEmail = settings?.email || 'shreebeauty.studio22@gmail.com';
  const salonPhone = formatSalonPhones(settings);
  const estDisplayNo = formatEstimateNo(invoice.no);
  const estCompactNo = stripEstimatePrefix(invoice.no, '1001');
  const totalAmt = Number(invoice.total || 0);
  const advanceAmt = Number(invoice.advance || 0);
  const paymentPaid = Number(invoice.paid || 0);
  const balanceDue = Number(
    invoice.balance !== undefined ? invoice.balance : Math.max(0, totalAmt - advanceAmt - paymentPaid)
  );

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', padding: '24px 16px', fontFamily: "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif" }}>
      <div style={{ maxWidth: 520, margin: '0 auto' }}>
        {/* Action Header Card */}
        <div
          style={{
            background: 'linear-gradient(135deg, #023d38 0%, #0d544c 100%)',
            color: '#ffffff',
            borderRadius: 14,
            padding: '16px 20px',
            marginBottom: 16,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            boxShadow: '0 4px 20px rgba(2,61,56,0.2)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#a7f3d0' }}>
              <ShieldCheck size={14} /> Official Digital Estimate
            </div>
            <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>
              Estimate #{estDisplayNo}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={() => handleDownload('a4')}
              disabled={downloading}
              style={{
                background: '#ffffff',
                color: '#023d38',
                border: 'none',
                borderRadius: 8,
                padding: '8px 14px',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
              }}
            >
              <Download size={14} />
              <span>{downloading ? 'Generating…' : 'Download PDF'}</span>
            </button>
            <button
              onClick={handlePrint}
              style={{
                background: 'rgba(255,255,255,0.15)',
                color: '#ffffff',
                border: '1px solid rgba(255,255,255,0.3)',
                borderRadius: 8,
                padding: '8px 12px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Printer size={14} />
              <span>Print</span>
            </button>
          </div>
        </div>

        {/* Clean Minimal Round-Cut White Estimate Sheet */}
        <div
          style={{
            background: '#ffffff',
            borderRadius: 20,
            padding: '24px 22px',
            border: '1px solid #cbd5e1',
            boxShadow: '0 4px 18px rgba(15, 23, 42, 0.06)',
            color: '#111827',
          }}
        >
          {/* Header & Logo */}
          <div style={{ textAlign: 'center', marginBottom: 0 }}>
            {SHREE_INVOICE_BILL_LOGO_BASE64 ? (
              <>
                <img
                  src={SHREE_INVOICE_BILL_LOGO_BASE64}
                  alt="Shree Beauty Studio"
                  className="logo-screen-only"
                  style={{ maxWidth: 205, width: '60%', height: 'auto', objectFit: 'contain', margin: '0 auto 8px', display: 'block' }}
                />
                <img
                  src={SHREE_INVOICE_THERMAL_LOGO_BASE64}
                  alt="Shree Beauty Studio"
                  className="logo-print-only"
                  style={{ maxWidth: 205, width: '60%', height: 'auto', objectFit: 'contain', margin: '0 auto 8px' }}
                />
              </>
            ) : null}
            <div style={{ fontSize: 11.5, color: '#52525b', lineHeight: 1.45, maxWidth: 340, margin: '0 auto 2px', fontWeight: 400 }}>
              {salonAddress}
            </div>
            <div style={{ fontSize: 11.5, color: '#52525b', lineHeight: 1.45, fontWeight: 400 }}>
              Email: <span style={{ color: '#3f3f46', fontWeight: 500 }}>{salonEmail}</span>
            </div>
            <div style={{ fontSize: 11.5, color: '#3f3f46', lineHeight: 1.45, fontWeight: 500, marginTop: 1 }}>
              Phone / WhatsApp: {salonPhone}
            </div>
          </div>

          <div style={{ borderTop: '1px solid #334155', margin: '11px 0 8px 0' }} />

          {/* Customer & Estimate Meta Details */}
          <table className="receipt-info-table" style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 12, fontSize: 12.5, lineHeight: 1.45 }}>
              <tbody>
                {[
                  { label: 'Est. No', value: estCompactNo },
                  { label: 'Date', value: formatIndianDate(invoice.date) },
                  { label: 'Name', value: invoice.customer || 'Customer', bold: true },
                  { label: 'Phone', value: invoice.mobile || '—' },
                  ...(invoice.eventDate || invoice.appointmentDate || invoice.bridalBookingId
                    ? [
                        {
                          label: 'Event Date',
                          value: invoice.eventDate
                            ? formatIndianDate(invoice.eventDate)
                            : invoice.appointmentDate
                            ? formatIndianDate(invoice.appointmentDate)
                            : '—',
                        },
                      ]
                    : []),
                ].map((row) => (
                  <tr key={row.label}>
                    <td style={{ width: '78px', whiteSpace: 'nowrap', padding: '2.5px 0', fontWeight: 600, color: '#475569' }}>
                      {row.label}
                    </td>
                    <td style={{ width: '14px', textAlign: 'center', padding: '2.5px 0', fontWeight: 600, color: '#475569' }}>
                      :
                    </td>
                    <td style={{ padding: '2.5px 0 2.5px 16px', fontWeight: row.bold ? 600 : 500, color: '#0f172a' }}>
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

          {/* Clean Borderless Table of Line Items */}
          <table className="receipt-items-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 0, fontSize: 12.5, marginBottom: 6 }}>
            <thead>
              <tr style={{ background: '#ffffff' }}>
                {[
                  { label: 'SERVICE', align: 'left' as const },
                  { label: 'QTY', width: 44, align: 'center' as const },
                  { label: 'PRICE', width: 70, align: 'center' as const },
                  { label: 'TOTAL', width: 76, align: 'right' as const },
                ].map((h) => (
                  <th
                    key={h.label}
                    style={{
                      borderTop: '1px solid #334155',
                      borderBottom: '1px solid #334155',
                      background: '#ffffff',
                      padding: '7px 4px',
                      textAlign: h.align,
                      verticalAlign: 'middle',
                      width: h.width,
                      fontSize: 11,
                      fontWeight: 600,
                      lineHeight: 1,
                      color: '#334155',
                      letterSpacing: '0.04em',
                    }}
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(invoice.lines || []).map((line: any, idx: number) => {
                const q = line.qty || 1;
                const p = Number(line.price || 0);
                const sub = p * q;
                return (
                  <tr key={idx}>
                    <td style={{ padding: '5px 4px', textAlign: 'left', fontWeight: 500, color: '#111827' }}>
                      {formatBillServiceName(line, invoice.includeUserNamesInBill !== false)}
                    </td>
                    <td style={{ padding: '5px 4px', textAlign: 'center', color: '#334155' }}>
                      {q}
                    </td>
                    <td style={{ padding: '5px 4px', textAlign: 'center', color: '#334155' }}>
                      {p.toLocaleString('en-IN')}
                    </td>
                    <td style={{ padding: '5px 4px', textAlign: 'right', fontWeight: 600, color: '#111827' }}>
                      {sub.toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Clean Borderless Summary */}
          <table className="receipt-summary-table" style={{ width: '100%', borderCollapse: 'collapse', borderTop: '1px solid #334155', fontSize: 12.5, marginTop: 2, marginBottom: 14 }}>
            <tbody>
              <tr>
                <td style={{ padding: '6px 6px 3px 4px', fontWeight: 700, textAlign: 'right', color: '#111827' }}>Total</td>
                <td style={{ padding: '6px 0 3px 0', width: 12, textAlign: 'center', fontWeight: 700, color: '#111827' }}>:</td>
                <td style={{ padding: '6px 4px 3px 4px', fontWeight: 700, width: 84, whiteSpace: 'nowrap', textAlign: 'right', fontSize: 13.5, color: '#111827' }}>
                  ₹{totalAmt.toLocaleString('en-IN')}
                </td>
              </tr>
              {advanceAmt > 0 && (
                <tr>
                  <td style={{ padding: '3.5px 6px 3.5px 4px', textAlign: 'right', color: '#475569' }}>Advance Received ({invoice.advanceMode || invoice.mode || 'Cash'})</td>
                  <td style={{ padding: '3.5px 0', width: 12, textAlign: 'center', fontWeight: 500, color: '#475569' }}>:</td>
                  <td style={{ padding: '3.5px 4px', fontWeight: 500, width: 84, whiteSpace: 'nowrap', textAlign: 'right', color: '#111827' }}>
                    ₹{advanceAmt.toLocaleString('en-IN')}
                  </td>
                </tr>
              )}
              {paymentPaid > 0 && (
                <tr>
                  <td style={{ padding: '3.5px 6px 3.5px 4px', textAlign: 'right', color: '#475569' }}>Amount Paid</td>
                  <td style={{ padding: '3.5px 0', width: 12, textAlign: 'center', fontWeight: 500, color: '#475569' }}>:</td>
                  <td style={{ padding: '3.5px 4px', fontWeight: 500, width: 84, whiteSpace: 'nowrap', textAlign: 'right', color: '#111827' }}>
                    ₹{paymentPaid.toLocaleString('en-IN')}
                  </td>
                </tr>
              )}
              <tr>
                <td style={{ padding: '5px 6px 2px 4px', fontWeight: 700, textAlign: 'right', fontSize: 13.5, color: '#111827' }}>Balance Due</td>
                <td style={{ padding: '5px 0 2px 0', width: 12, textAlign: 'center', fontWeight: 700, fontSize: 13.5, color: '#111827' }}>:</td>
                <td style={{ padding: '5px 4px 2px 4px', fontWeight: 700, width: 84, whiteSpace: 'nowrap', textAlign: 'right', fontSize: 13.5, color: '#111827' }}>
                  ₹{balanceDue.toLocaleString('en-IN')}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Footer Note with 1-row space */}
          <div style={{ textAlign: 'center', marginTop: 22, paddingTop: 4 }}>
            <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 5 }}>
              Thank you for choosing us! 🙏
            </div>
            <div style={{ fontSize: 11.5, color: '#333', lineHeight: 1.5 }}>
              We truly value your trust and hope your experience was wonderful !!
            </div>
          </div>
        </div>

        {/* WhatsApp & Contact Footer Bar */}
        <div style={{ textAlign: 'center', marginTop: 16 }}>
          <a
            href="https://wa.me/919824183769"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#25D366',
              color: '#ffffff',
              padding: '10px 18px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              textDecoration: 'none',
              boxShadow: '0 2px 8px rgba(37,211,102,0.3)',
            }}
          >
            <MessageCircle size={16} />
            <span>Chat with {salon} on WhatsApp</span>
          </a>
        </div>
      </div>
    </div>
  );
}

export default function InvoiceViewerPage() {
  return (
    <Suspense fallback={<div style={{ padding: 40, textAlign: 'center' }}>Loading estimate…</div>}>
      <InvoiceViewerContent />
    </Suspense>
  );
}
