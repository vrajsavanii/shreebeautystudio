'use client';

import React, { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  SALON_EMPLOYEES_3D,
  SALON_STAFF_UNIFORM,
  SALON_ZONES,
  type SalonZoneId,
} from '@/lib/salon-3d-data';
import { useSalonStore } from '@/lib/store';

const SalonWalkthrough3D = dynamic(
  () => import('@/components/customer/SalonWalkthrough3D'),
  {
    ssr: false,
    loading: () => (
      <div
        style={{
          height: 'clamp(560px, 78vh, 800px)',
          minHeight: 520,
          borderRadius: 22,
          background: 'radial-gradient(circle at 30% 20%, #063c44 0%, #032227 55%, #021518 100%)',
          border: '1px solid rgba(234, 186, 56, 0.34)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          color: '#ffffff',
        }}
      >
        <div
          className="animate-spin"
          style={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            border: '2px solid rgba(234, 186, 56, 0.22)',
            borderTopColor: '#EABA38',
          }}
        />
        <div className="display-font" style={{ fontSize: 22, fontWeight: 700, color: '#EABA38' }}>
          Loading 3D Salon Sanctuary…
        </div>
      </div>
    ),
  }
);

export default function VirtualTourClient() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const { data } = useSalonStore();
  const settings = data?.settings;
  const [requestedZone, setRequestedZone] = useState<{ id: SalonZoneId; nonce: number } | null>(null);

  const address =
    settings?.address || '22, Radhika Society, Opp. Cancer Hospital, Katargam, Surat, Gujarat 395004';
  const openTime = settings?.open || '10:00';
  const closeTime = settings?.close || '19:00';
  const openDays = settings?.openDays || 'Open All 7 Days';
  const googleMapsUrl = settings?.googleMapsUrl || 'https://maps.app.goo.gl/cwP9HTnqTFzVPYDW8';

  const handleJumpToZone = (zoneId: SalonZoneId) => {
    setRequestedZone({ id: zoneId, nonce: Date.now() });
    viewportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div style={{ backgroundColor: '#FAF9F6', color: '#0F172A', minHeight: '100vh' }}>
      {/* ─── Editorial Deep Teal & Gold Header ─────────────────────────── */}
      <section
        style={{
          background:
            'radial-gradient(circle at 12% 18%, rgba(5,66,74,0.96) 0%, rgba(3,43,48,0.98) 70%, rgba(2,26,30,1) 100%)',
          padding: 'clamp(22px, 3vw, 34px) 20px clamp(26px, 3.5vw, 38px)',
          borderBottom: '1px solid rgba(234, 186, 56, 0.25)',
        }}
      >
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              color: 'rgba(255,255,255,0.68)',
              marginBottom: 12,
            }}
          >
            <Link href="/" style={{ color: '#EABA38', textDecoration: 'none', fontWeight: 600 }}>
              Home
            </Link>
            <ChevronRight size={13} />
            <span style={{ color: '#ffffff', fontWeight: 600 }}>3D Virtual Salon Tour</span>
          </nav>

          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 20,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ maxWidth: 740 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '4px 13px',
                  borderRadius: 99,
                  background: 'rgba(234, 186, 56, 0.14)',
                  border: '1px solid rgba(234, 186, 56, 0.4)',
                  color: '#EABA38',
                  fontSize: 11.5,
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  marginBottom: 10,
                }}
              >
                <Compass size={13} />
                <span>Interactive 60 FPS WebGL Walkthrough</span>
              </span>

              <h1
                className="display-font"
                style={{
                  fontSize: 'clamp(30px, 4.2vw, 48px)',
                  fontWeight: 700,
                  color: '#ffffff',
                  margin: '0 0 8px',
                  lineHeight: 1.12,
                }}
              >
                Walk Inside Our{' '}
                <span style={{ color: '#EABA38', fontStyle: 'italic' }}>
                  Katargam Salon Sanctuary
                </span>
              </h1>

              <p
                style={{
                  margin: 0,
                  fontSize: 14.5,
                  color: 'rgba(255,255,255,0.82)',
                  lineHeight: 1.6,
                }}
              >
                Explore all 6 real studio zones—from our fluted teal reception and arched LED styling
                floor to our backwash spa, L&apos;Or&eacute;al formulation boutique, and private couture
                bridal suite. Click any glowing station or black-polo Shree specialist to inspect live rates
                and book in one click.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <Link href="/book" className="cust-btn-primary btn-glow">
                <Calendar size={15} />
                <span>Book Appointment</span>
              </Link>
              <Link href="/services" className="cust-btn-secondary">
                <span>Full Rate List</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Interactive 3D WebGL Viewport ─────────────────────────────── */}
      <section
        ref={viewportRef}
        id="tour-viewport"
        style={{
          maxWidth: 1320,
          margin: '0 auto',
          padding: 'clamp(16px, 2.5vw, 28px) 16px',
        }}
      >
        <SalonWalkthrough3D
          requestedZone={requestedZone}
          height="clamp(560px, 78vh, 800px)"
        />
      </section>

      {/* ─── Architectural Studio Zone Directory ───────────────────────── */}
      <section style={{ maxWidth: 1280, margin: '0 auto', padding: '18px 20px 36px' }}>
        <div style={{ textAlign: 'center', maxWidth: 700, margin: '0 auto 24px' }}>
          <span className="cust-section-badge">
            <Sparkles size={12} style={{ display: 'inline' }} /> 6 Architectural Studio Zones
          </span>
          <h2
            className="display-font"
            style={{ fontSize: 'clamp(28px, 3.6vw, 40px)', fontWeight: 700, color: '#032B30', margin: '0 0 8px' }}
          >
            Jump Directly To Any Studio Zone
          </h2>
          <p style={{ margin: 0, fontSize: 14.5, color: '#475569' }}>
            Every zone is modeled from our actual Katargam interiors with authentic studio photography
            and real service rates.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 18,
          }}
        >
          {SALON_ZONES.map((zone) => (
            <div
              key={zone.id}
              style={{
                background: '#ffffff',
                borderRadius: 20,
                border: '1px solid #E2E8F0',
                overflow: 'hidden',
                boxShadow: '0 8px 24px rgba(5, 66, 74, 0.05)',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div style={{ position: 'relative', height: 175, overflow: 'hidden' }}>
                <img
                  src={zone.galleryPhotos[0]}
                  alt={zone.label}
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(180deg, transparent 40%, rgba(3,43,48,0.85) 100%)',
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    left: 14,
                    bottom: 12,
                    fontSize: 11,
                    fontWeight: 800,
                    color: '#032B30',
                    background: '#EABA38',
                    padding: '3px 10px',
                    borderRadius: 99,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  {zone.shortLabel}
                </span>
              </div>

              <div style={{ padding: 18, flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div>
                  <h3 style={{ margin: '0 0 4px', fontSize: 17, fontWeight: 700, color: '#032B30' }}>
                    {zone.label}
                  </h3>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#05424A' }}>{zone.subtitle}</div>
                </div>

                <p style={{ margin: 0, fontSize: 13, color: '#475569', lineHeight: 1.55 }}>
                  {zone.description}
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 2, flex: 1 }}>
                  {zone.highlights.map((hl, idx) => (
                    <div
                      key={idx}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 7,
                        fontSize: 12,
                        color: '#334155',
                      }}
                    >
                      <CheckCircle2 size={14} color="#05424A" style={{ marginTop: 2, flexShrink: 0 }} />
                      <span>{hl}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleJumpToZone(zone.id)}
                  style={{
                    marginTop: 8,
                    width: '100%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 7,
                    padding: '10px 16px',
                    borderRadius: 99,
                    border: 'none',
                    background: 'linear-gradient(135deg, #05424A 0%, #032B30 100%)',
                    color: '#EABA38',
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <Compass size={14} />
                  <span>Fly to {zone.shortLabel} in 3D</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── Black-Polo Studio Specialists Strip ───────────────────────── */}
      <section
        style={{
          background: 'linear-gradient(180deg, #F5F2EB 0%, #FAF9F6 100%)',
          padding: '38px 20px',
          borderTop: '1px solid #E2E8F0',
        }}
      >
        <div style={{ maxWidth: 1280, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: 680, margin: '0 auto 24px' }}>
            <span className="cust-section-badge">
              <ShieldCheck size={12} style={{ display: 'inline' }} /> {SALON_STAFF_UNIFORM.garmentName}
            </span>
            <h2
              className="display-font"
              style={{ fontSize: 'clamp(26px, 3.4vw, 38px)', fontWeight: 700, color: '#032B30', margin: '0 0 8px' }}
            >
              Meet Our Shree Studio Specialists Inside 3D
            </h2>
            <p style={{ margin: 0, fontSize: 14, color: '#475569' }}>
              Look for our ladies-only artists stationed throughout the salon in signature black collared
              polo tees featuring the Shree Beauty Studio crest.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            {SALON_EMPLOYEES_3D.map((emp) => (
              <div
                key={emp.id}
                style={{
                  background: '#ffffff',
                  borderRadius: 18,
                  border: '1px solid #E2E8F0',
                  padding: 16,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  boxShadow: '0 6px 18px rgba(5, 66, 74, 0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: '50%',
                      background: '#111317',
                      border: '2px solid #EABA38',
                      color: '#EABA38',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: 13,
                      flexShrink: 0,
                    }}
                  >
                    {emp.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#032B30' }}>{emp.name}</div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#05424A' }}>{emp.role}</div>
                  </div>
                </div>

                <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.5, flex: 1 }}>
                  &ldquo;{emp.greetingLine}&rdquo;
                </p>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {emp.specialties.map((sp) => (
                    <span
                      key={sp}
                      style={{
                        fontSize: 10.5,
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background: 'rgba(5, 66, 74, 0.07)',
                        color: '#05424A',
                      }}
                    >
                      {sp}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleJumpToZone(emp.zoneId)}
                  style={{
                    marginTop: 4,
                    padding: '7px 12px',
                    borderRadius: 99,
                    border: '1px solid rgba(5, 66, 74, 0.22)',
                    background: 'rgba(5, 66, 74, 0.05)',
                    color: '#05424A',
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Meet {emp.name} in 3D →
                </button>
              </div>
            ))}
          </div>

          {/* Visit Info Strip */}
          <div
            style={{
              marginTop: 28,
              background: '#032B30',
              borderRadius: 20,
              padding: '20px 24px',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
              border: '1px solid rgba(234, 186, 56, 0.35)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <MapPin size={16} color="#EABA38" />
                <span>{address}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <Clock size={16} color="#EABA38" />
                <span>
                  {openTime} – {closeTime} · {openDays}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <a
                href={googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  padding: '9px 16px',
                  borderRadius: 99,
                  background: 'rgba(255,255,255,0.1)',
                  border: '1px solid rgba(234,186,56,0.35)',
                  color: '#ffffff',
                  fontSize: 12.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                Google Maps ↗
              </a>
              <Link href="/book" className="cust-btn-primary">
                <Calendar size={14} />
                <span>Book Your Visit</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
