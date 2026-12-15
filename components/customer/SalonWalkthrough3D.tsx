'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Keyboard,
  Maximize2,
  Minimize2,
  MousePointerClick,
  Navigation,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  createSalon3DController,
  type Salon3DController,
  type SalonHoverTarget,
  type SalonQualityMode,
} from '@/lib/salon-3d';
import {
  SALON_EMPLOYEES_3D,
  SALON_SERVICE_HOTSPOTS,
  SALON_STAFF_UNIFORM,
  SALON_ZONES,
  getEmployeesForZone,
  getHotspotById,
  getHotspotsForZone,
  getZoneById,
  type FallbackServiceItem,
  type SalonEmployee3D,
  type SalonServiceHotspot,
  type SalonZone,
  type SalonZoneId,
} from '@/lib/salon-3d-data';
import { DEFAULT_DATA, useSalonStore } from '@/lib/store';
import { getServiceImage } from '@/lib/customer-images';
import { getServicePricingBasis } from '@/lib/utils';

export interface SalonWalkthrough3DProps {
  /** Compact embedded mode for homepage showcase (adds link to dedicated /virtual-tour page). */
  embedded?: boolean;
  /** Starting zone ID when mounted. Defaults to the first zone (reception). */
  initialZoneId?: SalonZoneId;
  /** Optional hotspot ID to inspect immediately after load. */
  initialHotspotId?: string;
  /** External request to fly camera to a zone (increment nonce to re-trigger). */
  requestedZone?: { id: SalonZoneId; nonce: number } | null;
  /** Viewport height CSS value. */
  height?: string | number;
  className?: string;
}

interface ResolvedServiceEntry {
  id: string;
  name: string;
  price: number;
  duration: number;
  category: string;
  pricingType?: 'fixed' | 'hair_length' | 'skin_type' | 'starting';
  description?: string;
}

function isWebGLSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Interactive 60 FPS WebGL 3D salon walkthrough host powered by `@/lib/salon-3d`.
 * Features architectural glassmorphism HUD, zone navigation, Guided Tour,
 * Orbit/WASD walk controls, live FPS & quality switching, and a real-time
 * station/specialist/service inspector backed by `useSalonStore()`.
 */
export default function SalonWalkthrough3D({
  embedded = false,
  initialZoneId = 'reception',
  initialHotspotId,
  requestedZone = null,
  height,
  className = '',
}: SalonWalkthrough3DProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<Salon3DController | null>(null);

  const initialZoneRef = useRef<SalonZoneId>(initialZoneId);
  const initialHotspotRef = useRef<string | undefined>(initialHotspotId);

  const { data } = useSalonStore();
  const storeServices = useMemo(
    () => (data?.services && data.services.length > 0 ? data.services : DEFAULT_DATA.services),
    [data?.services]
  );

  const [isReady, setIsReady] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const [activeZone, setActiveZone] = useState<SalonZone>(() => getZoneById(initialZoneId));
  const [selectedHotspot, setSelectedHotspot] = useState<SalonServiceHotspot | null>(() =>
    initialHotspotId ? getHotspotById(initialHotspotId) ?? null : null
  );
  const [selectedEmployee, setSelectedEmployee] = useState<SalonEmployee3D | null>(null);
  const [hoverTarget, setHoverTarget] = useState<SalonHoverTarget | null>(null);

  const [fps, setFps] = useState<number>(60);
  const [quality, setQuality] = useState<SalonQualityMode>('ultra');
  const [autoTour, setAutoTour] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showControlsHint, setShowControlsHint] = useState<boolean>(true);
  const [showWalkPad, setShowWalkPad] = useState<boolean>(false);

  // Initialize Three.js WebGL controller cleanly on mount / retry
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    if (!isWebGLSupported()) {
      setWebglError(
        'Your browser or device currently has WebGL disabled. Browse our real studio zones and live service menu below.'
      );
      return;
    }

    let cancelled = false;
    setIsReady(false);
    setWebglError(null);
    setContextLost(false);

    try {
      const controller = createSalon3DController(host, {
        onReady: () => {
          if (cancelled) return;
          setIsReady(true);
        },
        onZoneChange: (zone) => {
          if (cancelled) return;
          setActiveZone(zone);
        },
        onSelectHotspot: (hotspot) => {
          if (cancelled) return;
          setSelectedHotspot(hotspot);
          const matchingEmp =
            SALON_EMPLOYEES_3D.find((e) => e.stationId === hotspot.id) ?? null;
          setSelectedEmployee(matchingEmp);
        },
        onSelectEmployee: (employee) => {
          if (cancelled) return;
          setSelectedEmployee(employee);
          const station = getHotspotById(employee.stationId) ?? null;
          if (station) setSelectedHotspot(station);
        },
        onHoverTarget: (target) => {
          if (cancelled) return;
          setHoverTarget(target);
        },
        onFpsUpdate: (nextFps) => {
          if (cancelled) return;
          setFps(nextFps);
        },
        onAutoTourChange: (active) => {
          if (cancelled) return;
          setAutoTour(active);
        },
        onWebGLError: (message) => {
          if (cancelled) return;
          setWebglError(message || 'Unable to start 3D WebGL viewport.');
        },
        onContextLost: () => {
          if (cancelled) return;
          setContextLost(true);
        },
      });

      controllerRef.current = controller;

      if (initialHotspotRef.current) {
        controller.focusHotspot(initialHotspotRef.current);
      } else if (initialZoneRef.current && initialZoneRef.current !== SALON_ZONES[0].id) {
        controller.focusZone(initialZoneRef.current);
      }
    } catch (err) {
      if (!cancelled) {
        const msg = err instanceof Error ? err.message : 'Unable to initialize 3D WebGL scene.';
        setWebglError(msg);
      }
    }

    return () => {
      cancelled = true;
      if (controllerRef.current) {
        controllerRef.current.dispose();
        controllerRef.current = null;
      }
    };
  }, [retryNonce]);

  // Respond to external zone focus requests (e.g. clicking zone cards below on /virtual-tour)
  useEffect(() => {
    if (!requestedZone || !controllerRef.current) return;
    controllerRef.current.setAutoTour(false);
    controllerRef.current.focusZone(requestedZone.id);
    const zoneHotspots = getHotspotsForZone(requestedZone.id);
    if (zoneHotspots.length > 0) {
      setSelectedHotspot(zoneHotspots[0]);
      controllerRef.current.setSelectedHotspot(zoneHotspots[0].id);
      const emp =
        SALON_EMPLOYEES_3D.find((e) => e.stationId === zoneHotspots[0].id) ??
        getEmployeesForZone(requestedZone.id)[0] ??
        null;
      setSelectedEmployee(emp);
    }
  }, [requestedZone]);

  // Track Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      const fsEl = document.fullscreenElement;
      setIsFullscreen(Boolean(fsEl && wrapperRef.current && fsEl === wrapperRef.current));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const target = wrapperRef.current;
    if (!target) return;
    try {
      if (!document.fullscreenElement) {
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted browsers
    }
  }, []);

  const handleSelectZone = useCallback((zoneId: SalonZoneId) => {
    setActiveZone(getZoneById(zoneId));
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setAutoTour(false);
      ctrl.focusZone(zoneId);
      ctrl.setSelectedHotspot(null);
    }
    setSelectedHotspot(null);
    setSelectedEmployee(null);
  }, []);

  const handleInspectHotspot = useCallback((hotspotId: string) => {
    const hs = getHotspotById(hotspotId);
    if (!hs) return;
    setSelectedHotspot(hs);
    const matchingEmp =
      SALON_EMPLOYEES_3D.find((e) => e.stationId === hs.id) ??
      getEmployeesForZone(hs.zoneId)[0] ??
      null;
    setSelectedEmployee(matchingEmp);
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setAutoTour(false);
      ctrl.focusHotspot(hs.id);
    }
  }, []);

  const handleCloseInspector = useCallback(() => {
    setSelectedHotspot(null);
    setSelectedEmployee(null);
    controllerRef.current?.setSelectedHotspot(null);
  }, []);

  const handleToggleAutoTour = useCallback(() => {
    const next = !autoTour;
    setAutoTour(next);
    if (next) {
      setSelectedHotspot(null);
      setSelectedEmployee(null);
    }
    controllerRef.current?.setAutoTour(next);
  }, [autoTour]);

  const handleToggleQuality = useCallback(() => {
    const next: SalonQualityMode = quality === 'ultra' ? 'balanced' : 'ultra';
    setQuality(next);
    controllerRef.current?.setQuality(next);
  }, [quality]);

  const handleResetView = useCallback(() => {
    setAutoTour(false);
    setSelectedHotspot(null);
    setSelectedEmployee(null);
    controllerRef.current?.setAutoTour(false);
    controllerRef.current?.resetView();
  }, []);

  const handleWalkPad = useCallback((forward: number, right: number) => {
    controllerRef.current?.setWalkDirection(forward, right);
  }, []);

  const zoneHotspots = useMemo(
    () => getHotspotsForZone(activeZone.id),
    [activeZone.id]
  );

  // Active specialist for inspector panel
  const inspectorSpecialist = useMemo<SalonEmployee3D | null>(() => {
    if (selectedEmployee) return selectedEmployee;
    if (selectedHotspot) {
      return (
        SALON_EMPLOYEES_3D.find((e) => e.stationId === selectedHotspot.id) ??
        getEmployeesForZone(selectedHotspot.zoneId)[0] ??
        null
      );
    }
    return getEmployeesForZone(activeZone.id)[0] ?? null;
  }, [selectedEmployee, selectedHotspot, activeZone.id]);

  // Live service list resolved against useSalonStore() prices
  const resolvedStationServices = useMemo<ResolvedServiceEntry[]>(() => {
    const targetHotspot = selectedHotspot ?? zoneHotspots[0] ?? SALON_SERVICE_HOTSPOTS[0];
    if (!targetHotspot) return [];

    const byId = new Map(storeServices.map((s) => [s.id, s]));
    const byName = new Map(storeServices.map((s) => [s.name.trim().toLowerCase(), s]));
    const seen = new Set<string>();
    const results: ResolvedServiceEntry[] = [];

    for (const sid of targetHotspot.matchedServiceIds) {
      const live = byId.get(sid);
      if (live && !seen.has(live.id)) {
        seen.add(live.id);
        seen.add(live.name.trim().toLowerCase());
        results.push({
          id: live.id,
          name: live.name,
          price: Number(live.price || 0),
          duration: Number(live.duration || 30),
          category: live.category || 'Salon Service',
          pricingType: live.pricingType,
          description: live.description,
        });
      }
    }

    for (const fb of targetHotspot.fallbackServices) {
      const live = byId.get(fb.id) ?? byName.get(fb.name.trim().toLowerCase());
      const src: FallbackServiceItem | typeof live = live ?? fb;
      const key = src.name.trim().toLowerCase();
      if (!seen.has(src.id) && !seen.has(key)) {
        seen.add(src.id);
        seen.add(key);
        results.push({
          id: src.id,
          name: src.name,
          price: Number(src.price || fb.price || 0),
          duration: Number(src.duration || fb.duration || 30),
          category: src.category || fb.category,
          pricingType: src.pricingType ?? fb.pricingType,
          description: src.description ?? fb.description,
        });
      }
    }

    return results;
  }, [selectedHotspot, zoneHotspots, storeServices]);

  const resolvedHeight =
    height ?? (embedded ? 'clamp(500px, 68vh, 650px)' : 'clamp(560px, 78vh, 800px)');

  const showFallbackUI = Boolean(webglError) || contextLost;

  return (
    <div
      ref={wrapperRef}
      data-testid="salon-walkthrough-3d"
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: isFullscreen ? '100vh' : resolvedHeight,
        minHeight: 480,
        borderRadius: isFullscreen ? 0 : 22,
        overflow: 'hidden',
        background: 'radial-gradient(circle at 30% 20%, #063c44 0%, #032227 55%, #021518 100%)',
        border: isFullscreen ? 'none' : '1px solid rgba(234, 186, 56, 0.34)',
        boxShadow: isFullscreen
          ? 'none'
          : '0 24px 60px rgba(3, 43, 48, 0.28), inset 0 0 0 1px rgba(255,255,255,0.06)',
        userSelect: 'none',
      }}
    >
      {/* Empty WebGL Canvas Container managed exclusively by createSalon3DController */}
      {!showFallbackUI && (
        <div
          ref={canvasHostRef}
          aria-label="Interactive 3D Shree Beauty Studio Walkthrough"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
          }}
        />
      )}

      {/* Initial WebGL Loading Shimmer */}
      {!isReady && !showFallbackUI && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 25,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            background: 'rgba(3, 35, 40, 0.86)',
            backdropFilter: 'blur(14px)',
            WebkitBackdropFilter: 'blur(14px)',
            color: '#ffffff',
            pointerEvents: 'none',
          }}
        >
          <div
            className="animate-spin"
            style={{
              width: 52,
              height: 52,
              borderRadius: '50%',
              border: '2px solid rgba(234, 186, 56, 0.22)',
              borderTopColor: '#EABA38',
            }}
          />
          <div style={{ textAlign: 'center', padding: '0 20px' }}>
            <div
              className="display-font"
              style={{ fontSize: 24, fontWeight: 700, color: '#EABA38', letterSpacing: '0.02em' }}
            >
              Entering Shree Beauty Studio
            </div>
            <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>
              Preparing realistic lighting, mirrors, and black-polo studio specialists…
            </div>
          </div>
        </div>
      )}

      {/* Graceful WebGL Unsupported / Context Lost Fallback */}
      {showFallbackUI && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 30,
            overflowY: 'auto',
            padding: 'clamp(18px, 3vw, 30px)',
            background: 'linear-gradient(145deg, #032B30 0%, #05424A 55%, #021a1e 100%)',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(234, 186, 56, 0.3)',
              borderRadius: 16,
              padding: '14px 18px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <AlertTriangle size={22} color="#EABA38" style={{ flexShrink: 0 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14.5, color: '#ffffff' }}>
                  {contextLost
                    ? '3D Graphics Context Paused'
                    : 'Interactive Studio Gallery Mode'}
                </div>
                <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.78)' }}>
                  {contextLost
                    ? 'Your GPU reset the WebGL context. Click Reload 3D View or browse studio stations below.'
                    : webglError}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRetryNonce((n) => n + 1)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '8px 16px',
                borderRadius: 99,
                border: 'none',
                background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                color: '#032B30',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={14} />
              <span>Reload 3D View</span>
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            {SALON_ZONES.map((z) => {
              const firstHotspot = getHotspotsForZone(z.id)[0];
              return (
                <div
                  key={z.id}
                  style={{
                    background: 'rgba(3, 32, 37, 0.85)',
                    border: '1px solid rgba(234, 186, 56, 0.25)',
                    borderRadius: 16,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <img
                    src={z.galleryPhotos[0]}
                    alt={z.label}
                    style={{ width: '100%', height: 120, objectFit: 'cover' }}
                  />
                  <div style={{ padding: 12, flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#EABA38' }}>{z.label}</div>
                    <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.78)', lineHeight: 1.45, flex: 1 }}>
                      {z.subtitle}
                    </div>
                    {firstHotspot && (
                      <Link
                        href={`/book?service=${encodeURIComponent(firstHotspot.bookingServiceQuery)}`}
                        style={{
                          marginTop: 4,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 6,
                          padding: '7px 12px',
                          borderRadius: 99,
                          background: 'rgba(234, 186, 56, 0.16)',
                          border: '1px solid rgba(234, 186, 56, 0.4)',
                          color: '#EABA38',
                          fontSize: 11.5,
                          fontWeight: 700,
                          textDecoration: 'none',
                        }}
                      >
                        <Calendar size={12} />
                        <span>Book {firstHotspot.bookingServiceQuery}</span>
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ─── TOP ARCHITECTURAL GLASS HUD BAR ─────────────────────────── */}
      {!showFallbackUI && (
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: 12,
            right: 12,
            zIndex: 15,
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 10,
            flexWrap: 'wrap',
            pointerEvents: 'none',
          }}
        >
          {/* Left: Active Zone Status Pill */}
          <div
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 14px',
              borderRadius: 14,
              background: 'rgba(3, 35, 40, 0.72)',
              backdropFilter: 'blur(16px)',
              WebkitBackdropFilter: 'blur(16px)',
              border: '1px solid rgba(234, 186, 56, 0.28)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.26)',
              maxWidth: 'min(420px, calc(100vw - 48px))',
            }}
          >
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                background: 'linear-gradient(135deg, rgba(234,186,56,0.22), rgba(5,66,74,0.85))',
                border: '1px solid rgba(234,186,56,0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Compass size={15} color="#EABA38" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#ffffff',
                    letterSpacing: '0.01em',
                  }}
                >
                  {activeZone.label}
                </span>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#EABA38',
                    background: 'rgba(234, 186, 56, 0.14)',
                    border: '1px solid rgba(234, 186, 56, 0.3)',
                    borderRadius: 99,
                    padding: '1px 7px',
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                  }}
                >
                  Katargam Studio
                </span>
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: 'rgba(255,255,255,0.72)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {activeZone.subtitle}
              </div>
            </div>
          </div>

          {/* Right: Telemetry & Viewport Controls */}
          <div
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              flexWrap: 'wrap',
              justifyContent: 'flex-end',
            }}
          >
            {/* Live FPS Badge */}
            <div
              data-testid="tour-fps-badge"
              title="Live WebGL Render Frame Rate"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 99,
                background: 'rgba(3, 35, 40, 0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(234, 186, 56, 0.25)',
                color: '#ffffff',
                fontSize: 11.5,
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: fps >= 45 ? '#22c55e' : '#EABA38',
                  boxShadow: fps >= 45 ? '0 0 8px rgba(34,197,94,0.85)' : '0 0 8px rgba(234,186,56,0.85)',
                }}
              />
              <span>{fps} FPS</span>
            </div>

            {/* Graphics Quality Switch */}
            <button
              type="button"
              onClick={handleToggleQuality}
              title="Toggle graphics quality between Ultra (real-time mirror reflections) and Balanced"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '6px 11px',
                borderRadius: 99,
                background: 'rgba(3, 35, 40, 0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                color: '#EABA38',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <SlidersHorizontal size={12} />
              <span>{quality === 'ultra' ? 'Ultra HD' : 'Balanced'}</span>
            </button>

            {/* Guided Tour Toggle */}
            <button
              type="button"
              data-testid="tour-guided-toggle"
              onClick={handleToggleAutoTour}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 99,
                background: autoTour
                  ? 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)'
                  : 'rgba(3, 35, 40, 0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: autoTour
                  ? '1px solid #EABA38'
                  : '1px solid rgba(234, 186, 56, 0.3)',
                color: autoTour ? '#032B30' : '#ffffff',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              {autoTour ? <Pause size={12} /> : <Play size={12} />}
              <span>{autoTour ? 'Pause Tour' : 'Guided Tour'}</span>
            </button>

            {/* Reset Camera */}
            <button
              type="button"
              onClick={handleResetView}
              title="Reset camera to Reception welcome view"
              aria-label="Reset 3D camera"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                borderRadius: 99,
                background: 'rgba(3, 35, 40, 0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              <RotateCcw size={13} />
            </button>

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen 3D Tour'}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                borderRadius: 99,
                background: 'rgba(3, 35, 40, 0.72)',
                backdropFilter: 'blur(16px)',
                WebkitBackdropFilter: 'blur(16px)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                color: '#ffffff',
                cursor: 'pointer',
              }}
            >
              {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>

            {/* Dedicated Full-Page Tour Link when embedded on HomePage */}
            {embedded && !isFullscreen && (
              <Link
                href="/virtual-tour"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '6px 12px',
                  borderRadius: 99,
                  background: 'rgba(5, 66, 74, 0.88)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                  border: '1px solid rgba(234, 186, 56, 0.45)',
                  color: '#EABA38',
                  fontSize: 11.5,
                  fontWeight: 700,
                  textDecoration: 'none',
                }}
              >
                <span>Full Studio Tour</span>
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </div>
      )}

      {/* ─── HOVER TOOLTIP PILL ──────────────────────────────────────── */}
      {!showFallbackUI && hoverTarget && (
        <div
          style={{
            position: 'absolute',
            top: 62,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 14,
            pointerEvents: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '6px 14px',
            borderRadius: 99,
            background: 'rgba(3, 35, 40, 0.84)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            border: '1px solid rgba(234, 186, 56, 0.45)',
            color: '#ffffff',
            fontSize: 12,
            fontWeight: 600,
            boxShadow: '0 8px 24px rgba(0,0,0,0.28)',
            whiteSpace: 'nowrap',
            maxWidth: 'calc(100% - 32px)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          <MousePointerClick size={13} color="#EABA38" style={{ flexShrink: 0 }} />
          <span>{hoverTarget.label}</span>
        </div>
      )}

      {/* ─── STATION & SERVICE INSPECTOR PANEL (Right Glass Drawer) ── */}
      {!showFallbackUI && selectedHotspot && (
        <aside
          data-testid="station-inspector-drawer"
          aria-label="Station & Service Inspector"
          style={{
            position: 'absolute',
            top: 64,
            right: 12,
            bottom: 92,
            width: 'min(365px, calc(100% - 24px))',
            zIndex: 18,
            borderRadius: 18,
            background: 'rgba(3, 34, 39, 0.84)',
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            border: '1px solid rgba(234, 186, 56, 0.36)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.42)',
            color: '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* Real Studio Photo Header */}
          <div style={{ position: 'relative', height: 132, flexShrink: 0, overflow: 'hidden' }}>
            <img
              src={selectedHotspot.featuredPhoto || activeZone.galleryPhotos[0]}
              alt={selectedHotspot.title}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            <div
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(3,34,39,0.25) 0%, rgba(3,34,39,0.6) 55%, rgba(3,34,39,0.96) 100%)',
              }}
            />
            <button
              type="button"
              onClick={handleCloseInspector}
              aria-label="Close station inspector"
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                width: 28,
                height: 28,
                borderRadius: '50%',
                background: 'rgba(3, 34, 39, 0.78)',
                border: '1px solid rgba(255,255,255,0.22)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
            <div style={{ position: 'absolute', left: 14, right: 44, bottom: 10 }}>
              <span
                style={{
                  display: 'inline-block',
                  padding: '2px 9px',
                  borderRadius: 99,
                  background: '#EABA38',
                  color: '#032B30',
                  fontSize: 10,
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  marginBottom: 4,
                }}
              >
                {selectedHotspot.badge}
              </span>
              <h3
                className="display-font"
                style={{
                  margin: 0,
                  fontSize: 20,
                  fontWeight: 700,
                  color: '#ffffff',
                  lineHeight: 1.15,
                }}
              >
                {selectedHotspot.title}
              </h3>
            </div>
          </div>

          {/* Scrollable Body: Specialist Info + Live Priced Services */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.75)', lineHeight: 1.4 }}>
              {selectedHotspot.subtitle}
            </div>

            {/* Active Black-Polo Shree Specialist Card */}
            {inspectorSpecialist && (
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(234, 186, 56, 0.25)',
                  borderRadius: 13,
                  padding: 10,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <div
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: '50%',
                        background: '#111317',
                        border: '1.5px solid #EABA38',
                        color: '#EABA38',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: 12,
                        flexShrink: 0,
                      }}
                    >
                      {inspectorSpecialist.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#ffffff' }}>
                        {inspectorSpecialist.name}
                      </div>
                      <div style={{ fontSize: 11, color: '#EABA38', fontWeight: 600 }}>
                        {inspectorSpecialist.role}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.focusEmployee(inspectorSpecialist.id)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: 99,
                      background: 'rgba(234, 186, 56, 0.14)',
                      border: '1px solid rgba(234, 186, 56, 0.35)',
                      color: '#EABA38',
                      fontSize: 10.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    Focus
                  </button>
                </div>

                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 10.5,
                    color: 'rgba(255,255,255,0.78)',
                  }}
                >
                  <ShieldCheck size={12} color="#EABA38" />
                  <span>{SALON_STAFF_UNIFORM.garmentName}</span>
                </div>

                <p style={{ margin: 0, fontSize: 11.5, color: 'rgba(255,255,255,0.82)', fontStyle: 'italic', lineHeight: 1.45 }}>
                  &ldquo;{inspectorSpecialist.greetingLine}&rdquo;
                </p>
              </div>
            )}

            {/* Live Priced Station Services */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}
              >
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: '#EABA38',
                  }}
                >
                  Available At This Station ({resolvedStationServices.length})
                </span>
                <span style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.6)' }}>Live Menu Rates</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {resolvedStationServices.map((svc) => {
                  const pricingBasis = getServicePricingBasis(
                    svc.category,
                    svc.name,
                    svc.pricingType
                  );
                  const thumb = getServiceImage(svc.name, svc.category);
                  return (
                    <div
                      key={svc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 9,
                        padding: '8px 9px',
                        borderRadius: 12,
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                      }}
                    >
                      <img
                        src={thumb}
                        alt={svc.name}
                        width={36}
                        height={36}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 9,
                          objectFit: 'cover',
                          flexShrink: 0,
                          border: '1px solid rgba(234, 186, 56, 0.35)',
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: '#ffffff',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                          title={svc.name}
                        >
                          {svc.name}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.5, color: 'rgba(255,255,255,0.68)', marginTop: 1 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <Clock size={10} /> {svc.duration}m
                          </span>
                          <span>·</span>
                          <span style={{ color: '#EABA38', fontWeight: 700 }}>
                            ₹{svc.price.toLocaleString('en-IN')}
                            {!pricingBasis.isFixed ? '+' : ''}
                          </span>
                        </div>
                      </div>
                      <Link
                        href={`/book?service=${encodeURIComponent(svc.name)}`}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 99,
                          background: 'rgba(234, 186, 56, 0.18)',
                          border: '1px solid rgba(234, 186, 56, 0.42)',
                          color: '#EABA38',
                          fontSize: 11,
                          fontWeight: 700,
                          textDecoration: 'none',
                          flexShrink: 0,
                        }}
                      >
                        Book
                      </Link>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sticky Primary Booking Footer */}
          <div
            style={{
              padding: '11px 14px',
              borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(2, 26, 30, 0.9)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Link
              href={`/book?service=${encodeURIComponent(
                selectedHotspot.bookingServiceQuery || resolvedStationServices[0]?.name || ''
              )}`}
              data-testid="station-book-cta"
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                padding: '10px 14px',
                borderRadius: 99,
                background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                color: '#032B30',
                fontSize: 12.5,
                fontWeight: 800,
                textDecoration: 'none',
                boxShadow: '0 6px 18px rgba(234, 186, 56, 0.32)',
              }}
            >
              <Calendar size={14} />
              <span>Book This Service</span>
            </Link>
          </div>
        </aside>
      )}

      {/* ─── OPTIONAL ON-SCREEN WALK PAD ──────────────────────────────── */}
      {!showFallbackUI && showWalkPad && (
        <div
          style={{
            position: 'absolute',
            left: 14,
            bottom: 108,
            zIndex: 16,
            padding: 8,
            borderRadius: 14,
            background: 'rgba(3, 35, 40, 0.78)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid rgba(234, 186, 56, 0.3)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 32px)',
            gap: 4,
          }}
        >
          <div />
          <button
            type="button"
            aria-label="Walk Forward"
            onPointerDown={() => handleWalkPad(1, 0)}
            onPointerUp={() => handleWalkPad(0, 0)}
            onPointerLeave={() => handleWalkPad(0, 0)}
            style={walkBtnStyle}
          >
            <ArrowUp size={14} />
          </button>
          <div />
          <button
            type="button"
            aria-label="Walk Left"
            onPointerDown={() => handleWalkPad(0, -1)}
            onPointerUp={() => handleWalkPad(0, 0)}
            onPointerLeave={() => handleWalkPad(0, 0)}
            style={walkBtnStyle}
          >
            <ArrowLeft size={14} />
          </button>
          <button
            type="button"
            aria-label="Walk Backward"
            onPointerDown={() => handleWalkPad(-1, 0)}
            onPointerUp={() => handleWalkPad(0, 0)}
            onPointerLeave={() => handleWalkPad(0, 0)}
            style={walkBtnStyle}
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            aria-label="Walk Right"
            onPointerDown={() => handleWalkPad(0, 1)}
            onPointerUp={() => handleWalkPad(0, 0)}
            onPointerLeave={() => handleWalkPad(0, 0)}
            style={walkBtnStyle}
          >
            <ArrowRight size={14} />
          </button>
        </div>
      )}

      {/* ─── BOTTOM ARCHITECTURAL DOCK (Station Chips + Zone Tabs) ───── */}
      {!showFallbackUI && (
        <div
          style={{
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 12,
            zIndex: 15,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            pointerEvents: 'none',
          }}
        >
          {/* Row 1: Quick Station Inspector Chips + Orbit/WASD Mode Hints */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            {/* Active Zone Station Chips (opens inspector drawer on click) */}
            <div
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                flexWrap: 'wrap',
              }}
            >
              {zoneHotspots.map((hs) => {
                const isSelected = selectedHotspot?.id === hs.id;
                return (
                  <button
                    key={hs.id}
                    type="button"
                    data-testid={`station-chip-${hs.id}`}
                    onClick={() => handleInspectHotspot(hs.id)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      padding: '5px 11px',
                      borderRadius: 99,
                      background: isSelected
                        ? 'rgba(234, 186, 56, 0.92)'
                        : 'rgba(3, 35, 40, 0.72)',
                      backdropFilter: 'blur(14px)',
                      WebkitBackdropFilter: 'blur(14px)',
                      border: isSelected
                        ? '1px solid #EABA38'
                        : '1px solid rgba(234, 186, 56, 0.32)',
                      color: isSelected ? '#032B30' : '#ffffff',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 4px 14px rgba(0, 0, 0, 0.24)',
                    }}
                  >
                    <Sparkles size={11} color={isSelected ? '#032B30' : '#EABA38'} />
                    <span>{hs.badge}</span>
                  </button>
                );
              })}
            </div>

            {/* Orbit / WASD Walk Mode Hint Pill + Walk Pad Toggle */}
            <div
              style={{
                pointerEvents: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {showControlsHint && (
                <div
                  className="hidden md:inline-flex"
                  style={{
                    alignItems: 'center',
                    gap: 8,
                    padding: '5px 11px',
                    borderRadius: 99,
                    background: 'rgba(3, 35, 40, 0.68)',
                    backdropFilter: 'blur(14px)',
                    WebkitBackdropFilter: 'blur(14px)',
                    border: '1px solid rgba(255, 255, 255, 0.14)',
                    color: 'rgba(255, 255, 255, 0.85)',
                    fontSize: 10.5,
                    fontWeight: 500,
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Eye size={11} color="#EABA38" /> Orbit: Drag
                  </span>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Keyboard size={11} color="#EABA38" /> Walk: WASD / Arrows
                  </span>
                  <span style={{ opacity: 0.4 }}>·</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Navigation size={11} color="#EABA38" /> Click Floor
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowControlsHint(false)}
                    aria-label="Hide control hints"
                    style={{
                      background: 'none',
                      border: 'none',
                      color: 'rgba(255,255,255,0.6)',
                      cursor: 'pointer',
                      padding: 0,
                      display: 'inline-flex',
                    }}
                  >
                    <X size={11} />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowWalkPad((v) => !v)}
                title="Toggle on-screen walk buttons"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  padding: '5px 10px',
                  borderRadius: 99,
                  background: showWalkPad
                    ? 'rgba(234, 186, 56, 0.92)'
                    : 'rgba(3, 35, 40, 0.72)',
                  backdropFilter: 'blur(14px)',
                  WebkitBackdropFilter: 'blur(14px)',
                  border: '1px solid rgba(234, 186, 56, 0.3)',
                  color: showWalkPad ? '#032B30' : '#EABA38',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <User size={11} />
                <span>Walk Pad</span>
              </button>
            </div>
          </div>

          {/* Row 2: 6 Navigable Zone Tabs */}
          <div
            role="tablist"
            aria-label="Salon 3D Zones"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: 5,
              borderRadius: 99,
              background: 'rgba(3, 35, 40, 0.78)',
              backdropFilter: 'blur(18px)',
              WebkitBackdropFilter: 'blur(18px)',
              border: '1px solid rgba(234, 186, 56, 0.28)',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.34)',
              maxWidth: '100%',
              overflowX: 'auto',
              scrollbarWidth: 'none',
            }}
          >
            {SALON_ZONES.map((zone) => {
              const isActive = activeZone.id === zone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-testid={`zone-tab-${zone.id}`}
                  onClick={() => handleSelectZone(zone.id)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '7px 14px',
                    borderRadius: 99,
                    border: 'none',
                    whiteSpace: 'nowrap',
                    cursor: 'pointer',
                    fontSize: 12,
                    fontWeight: 700,
                    transition: 'all 0.2s ease',
                    background: isActive
                      ? 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)'
                      : 'transparent',
                    color: isActive ? '#032B30' : 'rgba(255, 255, 255, 0.86)',
                    boxShadow: isActive ? '0 4px 12px rgba(234, 186, 56, 0.35)' : 'none',
                  }}
                >
                  {isActive && <CheckCircle2 size={12} color="#032B30" />}
                  <span>{zone.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const walkBtnStyle: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: 8,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(234,186,56,0.35)',
  color: '#EABA38',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
