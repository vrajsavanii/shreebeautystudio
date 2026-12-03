'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Play,
  Pause,
  Volume2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Music,
  Film,
  Sparkles,
  PlusSquare,
  Home,
  Search,
  Clapperboard,
  User,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import { StickerTheme, StickerLayout, EngagementStickerType } from '@/lib/photo-audio-video-builder';

export type PreviewAspectRatio = '1:1' | '4:5' | '9:16' | '16:9' | 'original';

export interface PreviewMediaItem {
  id: string;
  file: File;
  previewUrl: string;
  type: 'photo' | 'video';
  zoom: number;
  panX: number;
  panY: number;
  rotation: number;
  aspectRatio: PreviewAspectRatio;
  fitMode?: 'cover' | 'contain';
  naturalWidth?: number;
  naturalHeight?: number;
}

interface MobilePreviewFrameProps {
  mediaItems: PreviewMediaItem[];
  activeMediaIndex: number;
  setActiveMediaIndex: React.Dispatch<React.SetStateAction<number>>;
  postFormat: 'feed' | 'story' | 'reel';
  globalAspectRatio: PreviewAspectRatio;
  isAutoSliding: boolean;
  setIsAutoSliding: React.Dispatch<React.SetStateAction<boolean>>;
  slideProgress: number;
  setSlideProgress: React.Dispatch<React.SetStateAction<number>>;
  onUpdateCurrentItem: (updates: Partial<PreviewMediaItem>) => void;
  onOpenGallery: () => void;
  showSafeZones: boolean;
  onToggleSafeZones: () => void;
  // Story stickers & overlays
  storyOverlayEnabled: boolean;
  stickerTheme: StickerTheme;
  stickerLayout: StickerLayout;
  storyCustomTitle: string;
  storyShowWhatsAppCta: boolean;
  storyWhatsAppCtaText: string;
  storyShowLocationTag: boolean;
  storyLocationTag: string;
  storyShowMentions: boolean;
  storyBrideHandle: string;
  storyPhotographerHandle: string;
  engagementStickerType: EngagementStickerType;
  engagementStickerTitle: string;
  engagementOptionA: string;
  engagementOptionB: string;
  // Studio / Feed / Reel Metadata
  studioHandle: string;
  studioPhone: string;
  postLocation: string;
  collaborator: string;
  generatedCaption: string;
  selectedAudioLabel: string;
}

export function MobilePreviewFrame({
  mediaItems,
  activeMediaIndex,
  setActiveMediaIndex,
  postFormat,
  globalAspectRatio,
  isAutoSliding,
  setIsAutoSliding,
  slideProgress,
  setSlideProgress,
  onUpdateCurrentItem,
  onOpenGallery,
  showSafeZones,
  onToggleSafeZones,
  storyOverlayEnabled,
  stickerTheme,
  stickerLayout,
  storyCustomTitle,
  storyShowWhatsAppCta,
  storyWhatsAppCtaText,
  storyShowLocationTag,
  storyLocationTag,
  storyShowMentions,
  storyBrideHandle,
  storyPhotographerHandle,
  engagementStickerType,
  engagementStickerTitle,
  engagementOptionA,
  engagementOptionB,
  studioHandle,
  studioPhone,
  postLocation,
  collaborator,
  generatedCaption,
  selectedAudioLabel,
}: MobilePreviewFrameProps) {
  const currentItem = mediaItems[activeMediaIndex] || null;
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoDurationStr, setVideoDurationStr] = useState<string>('');
  const [captionExpanded, setCaptionExpanded] = useState(false);

  const cleanHandle = (studioHandle || 'shreebeauty.studio').replace(/^@/, '');
  const cleanCollab = collaborator
    ? collaborator
        .split(/[\s,]+/)[0]
        ?.replace(/^@/, '')
        .trim()
    : '';

  useEffect(() => {
    setVideoDurationStr('');
    setVideoPlaying(true);
  }, [currentItem?.id]);

  const toggleVideoPlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setVideoPlaying(true);
    } else {
      vid.pause();
      setVideoPlaying(false);
    }
  };

  const toggleVideoMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setVideoMuted(vid.muted);
  };

  const formatSecs = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const getStickerPalette = () => {
    switch (stickerTheme) {
      case 'instagram_gradient':
      case 'minimal_white':
        return {
          loc: { background: 'rgba(255, 255, 255, 0.96)', border: '1px solid #05424A', color: '#05424A' },
          bride: { background: '#05424A', border: '1px solid #ffffff', color: '#ffffff' },
          photo: { background: 'rgba(255, 255, 255, 0.96)', border: '1px solid #cbd5e1', color: '#0f172a' },
          banner: { background: 'rgba(255, 255, 255, 0.96)', border: '1.5px solid #05424A' },
          title: { color: '#05424A' },
          subtitle: { color: '#0f172a' },
          wa: { background: '#05424A', color: '#ffffff', border: '1px solid #ffffff' },
        };
      case 'neon_cyber':
      case 'rose_gold':
      case 'gold_luxury':
      default:
        return {
          loc: { background: '#05424A', border: '1.5px solid rgba(255,255,255,0.85)', color: '#ffffff' },
          bride: { background: 'rgba(255, 255, 255, 0.96)', border: '1px solid #05424A', color: '#05424A' },
          photo: { background: '#05424A', border: '1px solid rgba(255,255,255,0.65)', color: '#ffffff' },
          banner: { background: 'rgba(5, 66, 74, 0.95)', border: '1.5px solid rgba(255,255,255,0.85)' },
          title: { color: '#ffffff' },
          subtitle: { color: '#ffffff' },
          wa: { background: '#ffffff', color: '#05424A', border: '1px solid #ffffff' },
        };
    }
  };

  const feedAspectStyle = (): React.CSSProperties => {
    const r = currentItem?.aspectRatio || globalAspectRatio;
    switch (r) {
      case '1:1':
        return { aspectRatio: '1 / 1' };
      case '16:9':
        return { aspectRatio: '16 / 9' };
      case '9:16':
        return { aspectRatio: '4 / 5' }; // Feed clamps display viewport to 4:5 max tall preview
      case 'original':
        if (currentItem?.naturalWidth && currentItem?.naturalHeight) {
          const clampRatio = Math.max(0.8, Math.min(1.91, currentItem.naturalWidth / currentItem.naturalHeight));
          return { aspectRatio: `${clampRatio}` };
        }
        return { aspectRatio: '4 / 5' };
      case '4:5':
      default:
        return { aspectRatio: '4 / 5' };
    }
  };

  // Interactive drag handlers inside mobile screen
  const handlePointerStart = (clientX: number, clientY: number) => {
    if (!currentItem) return;
    setIsDragging(true);
    setDragStart({ x: clientX - (currentItem.panX || 0), y: clientY - (currentItem.panY || 0) });
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    if (!isDragging || !currentItem) return;
    onUpdateCurrentItem({
      panX: Math.round(clientX - dragStart.x),
      panY: Math.round(clientY - dragStart.y),
      fitMode: 'cover',
    });
  };

  const st = getStickerPalette();
  const isFullScreenMobile = postFormat === 'story' || postFormat === 'reel';
  const captionSnippet = (generatedCaption || '✨ Royal Bridal Glow at Shree Beauty Studio').split('\n').filter(Boolean).slice(0, 2).join(' ');

  return (
    <div className="ig-phone-shell">
      {/* Top Safe-Zone + Preview Mode Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
          padding: '0 4px',
        }}
      >
        <span style={{ fontSize: 10.5, fontWeight: 800, color: 'var(--muted-foreground)', display: 'flex', alignItems: 'center', gap: 5 }}>
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: '#05424A',
            }}
          />
          {postFormat === 'story' ? 'Mobile Story View (9:16)' : postFormat === 'reel' ? 'Mobile Reels View (9:16)' : 'Mobile Feed App View'}
        </span>

        {isFullScreenMobile && (
          <button
            type="button"
            onClick={onToggleSafeZones}
            style={{
              fontSize: 9.5,
              fontWeight: 700,
              padding: '2px 7px',
              borderRadius: 999,
              border: showSafeZones ? '1px solid #05424A' : '1px solid #e2e8f0',
              background: showSafeZones ? '#05424A' : '#ffffff',
              color: showSafeZones ? '#ffffff' : '#475569',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
            }}
            title="Show Instagram 9:16 Safe Zone margins"
          >
            <ShieldCheck size={10} />
            <span>Safe Zone</span>
          </button>
        )}
      </div>

      {/* Realistic iPhone Outer Chassis */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          background: 'linear-gradient(145deg, #27272a 0%, #09090b 55%, #18181b 100%)',
          borderRadius: 42,
          padding: 9,
          boxShadow: '0 24px 55px rgba(0, 0, 0, 0.35), inset 0 0 0 1.5px rgba(255,255,255,0.16)',
        }}
      >
        {/* Subtle Side Hardware Buttons */}
        <div style={{ position: 'absolute', left: -3, top: 88, width: 3, height: 24, borderRadius: '3px 0 0 3px', background: '#3f3f46' }} />
        <div style={{ position: 'absolute', left: -3, top: 122, width: 3, height: 42, borderRadius: '3px 0 0 3px', background: '#3f3f46' }} />
        <div style={{ position: 'absolute', left: -3, top: 172, width: 3, height: 42, borderRadius: '3px 0 0 3px', background: '#3f3f46' }} />
        <div style={{ position: 'absolute', right: -3, top: 132, width: 3, height: 58, borderRadius: '0 3px 3px 0', background: '#3f3f46' }} />

        {/* Inner Mobile Screen Shell */}
        <div
          style={{
            width: '100%',
            borderRadius: 34,
            overflow: 'hidden',
            background: postFormat === 'feed' ? '#ffffff' : '#050507',
            border: '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
            position: 'relative',
            ...(isFullScreenMobile ? { aspectRatio: '9 / 17.6', minHeight: 530 } : { minHeight: 540 }),
          }}
        >
          {/* iOS Top Status Bar + Dynamic Island */}
          <div
            style={{
              height: 30,
              padding: '0 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 10,
              fontWeight: 800,
              color: postFormat === 'feed' ? '#0f172a' : '#ffffff',
              background: postFormat === 'feed' ? '#ffffff' : 'rgba(0,0,0,0.45)',
              position: isFullScreenMobile ? 'absolute' : 'relative',
              top: 0,
              left: 0,
              right: 0,
              zIndex: 25,
              pointerEvents: 'none',
            }}
          >
            <span>9:41</span>
            <div
              style={{
                width: 82,
                height: 19,
                borderRadius: 999,
                background: '#000000',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                padding: '0 6px',
                border: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#ffffff', opacity: 0.4 }} />
            </div>
            <span style={{ fontSize: 9, letterSpacing: '0.02em' }}>5G ▮▮▮</span>
          </div>

          {/* ════════════════════════════════════════════════════════════════
              MODE A & B: STORY / REEL (FULL 9:16 MOBILE VIEW)
             ════════════════════════════════════════════════════════════════ */}
          {isFullScreenMobile && (
            <div
              onMouseDown={(e) => handlePointerStart(e.clientX, e.clientY)}
              onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
              onMouseUp={() => setIsDragging(false)}
              onMouseLeave={() => setIsDragging(false)}
              onTouchStart={(e) => e.touches.length === 1 && handlePointerStart(e.touches[0].clientX, e.touches[0].clientY)}
              onTouchMove={(e) => e.touches.length === 1 && handlePointerMove(e.touches[0].clientX, e.touches[0].clientY)}
              onTouchEnd={() => setIsDragging(false)}
              style={{
                position: 'relative',
                flex: 1,
                width: '100%',
                height: '100%',
                background: '#09090b',
                overflow: 'hidden',
                cursor: currentItem ? (isDragging ? 'grabbing' : 'grab') : 'pointer',
              }}
              onClick={() => {
                if (!currentItem) onOpenGallery();
              }}
            >
              {/* Blurred backdrop when cover disabled / contain */}
              {currentItem && currentItem.fitMode === 'contain' && currentItem.type === 'photo' && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    backgroundImage: `url(${currentItem.previewUrl})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    filter: 'blur(18px) brightness(0.4)',
                    transform: 'scale(1.15)',
                    pointerEvents: 'none',
                  }}
                />
              )}

              {/* Media Viewport or Sleek Empty State */}
              {currentItem ? (
                currentItem.type === 'video' ? (
                  <video
                    ref={videoRef}
                    src={currentItem.previewUrl}
                    autoPlay
                    muted={videoMuted}
                    loop
                    playsInline
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (d && !isNaN(d)) setVideoDurationStr(formatSecs(d));
                    }}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: currentItem.fitMode === 'contain' ? 'contain' : 'cover',
                      transform: `translate(${currentItem.panX}px, ${currentItem.panY}px) scale(${currentItem.zoom}) rotate(${currentItem.rotation}deg)`,
                    }}
                  />
                ) : (
                  <img
                    src={currentItem.previewUrl}
                    alt="Mobile Story/Reel Preview"
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      objectFit: currentItem.fitMode === 'contain' ? 'contain' : 'cover',
                      transform: `translate(${currentItem.panX}px, ${currentItem.panY}px) scale(${currentItem.zoom}) rotate(${currentItem.rotation}deg)`,
                      pointerEvents: 'none',
                    }}
                  />
                )
              ) : (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 24,
                    textAlign: 'center',
                    background: '#05424A',
                    color: '#ffffff',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      width: 58,
                      height: 58,
                      borderRadius: '50%',
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
                    }}
                  >
                    {postFormat === 'reel' ? <Film size={26} color="#05424A" /> : <ImageIcon size={26} color="#05424A" />}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 800 }}>
                    {postFormat === 'reel' ? 'Tap to Add Reel Video' : 'Tap to Add Story Photo / Video'}
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', maxWidth: 210, lineHeight: 1.4 }}>
                    Preview renders inside an exact mobile 9:16 screen with safe zones & stickers
                  </div>
                  <span
                    style={{
                      marginTop: 4,
                      fontSize: 10.5,
                      fontWeight: 800,
                      padding: '6px 14px',
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.14)',
                      border: '1px solid rgba(255,255,255,0.28)',
                    }}
                  >
                    + Choose from Gallery
                  </span>
                </div>
              )}

              {/* Video Play/Pause & Mute Floating Controls (for Uploaded Video) */}
              {currentItem?.type === 'video' && (
                <div
                  style={{
                    position: 'absolute',
                    top: postFormat === 'story' ? 84 : 72,
                    right: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    zIndex: 24,
                  }}
                >
                  {videoDurationStr && (
                    <span
                      style={{
                        background: 'rgba(0,0,0,0.7)',
                        color: '#fff',
                        fontSize: 9.5,
                        fontWeight: 800,
                        padding: '3px 7px',
                        borderRadius: 999,
                        border: '1px solid rgba(255,255,255,0.2)',
                      }}
                    >
                      🎬 {videoDurationStr}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={toggleVideoPlay}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: 'rgba(0,0,0,0.7)',
                      border: '1px solid rgba(255,255,255,0.3)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                    title={videoPlaying ? 'Pause preview' : 'Play preview'}
                  >
                    {videoPlaying ? <Pause size={12} /> : <Play size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={toggleVideoMute}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      background: 'rgba(0,0,0,0.7)',
                      border: '1px solid rgba(255,255,255,0.3)',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}
                    title={videoMuted ? 'Unmute video audio' : 'Mute video audio'}
                  >
                    {videoMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                  </button>
                </div>
              )}

              {/* Quick Left / Center / Right / Fit Float Bar when media loaded */}
              {currentItem && (
                <div
                  style={{
                    position: 'absolute',
                    top: 34,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    background: 'rgba(0, 0, 0, 0.72)',
                    padding: '2px 5px',
                    borderRadius: 999,
                    border: '1px solid rgba(255,255,255,0.2)',
                    zIndex: 23,
                    backdropFilter: 'blur(6px)',
                  }}
                >
                  {[
                    { label: 'L', title: 'Left', active: (currentItem.panX || 0) > 40, onClick: () => onUpdateCurrentItem({ panX: 90, fitMode: 'cover' }) },
                    { label: 'C', title: 'Center', active: (currentItem.panX || 0) === 0 && currentItem.fitMode !== 'contain', onClick: () => onUpdateCurrentItem({ panX: 0, panY: 0, fitMode: 'cover' }) },
                    { label: 'R', title: 'Right', active: (currentItem.panX || 0) < -40, onClick: () => onUpdateCurrentItem({ panX: -90, fitMode: 'cover' }) },
                    { label: currentItem.fitMode === 'contain' ? 'Fill' : 'Fit', title: 'Toggle Fit/Fill', active: currentItem.fitMode === 'contain', onClick: () => onUpdateCurrentItem({ fitMode: currentItem.fitMode === 'contain' ? 'cover' : 'contain', panX: 0, panY: 0 }) },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        btn.onClick();
                      }}
                      title={btn.title}
                      style={{
                        padding: '1px 6px',
                        borderRadius: 999,
                        fontSize: 8.5,
                        fontWeight: 800,
                        border: 'none',
                        background: btn.active ? '#05424A' : 'transparent',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Optional Safe Zone Dotted Frame */}
              {showSafeZones && (
                <div
                  style={{
                    position: 'absolute',
                    top: '11%',
                    bottom: postFormat === 'reel' ? '19%' : '12%',
                    left: '5%',
                    right: postFormat === 'reel' ? '16%' : '5%',
                    border: '1.5px dashed #ffffff',
                    borderRadius: 10,
                    pointerEvents: 'none',
                    zIndex: 20,
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      top: -15,
                      left: 6,
                      fontSize: 8,
                      fontWeight: 800,
                      color: '#ffffff',
                      background: '#05424A',
                      padding: '1px 5px',
                      borderRadius: 4,
                    }}
                  >
                    ✓ 9:16 Safe Text Zone
                  </span>
                </div>
              )}

              {/* STORY HEADER OVERLAY */}
              {postFormat === 'story' && (
                <div
                  style={{
                    position: 'absolute',
                    top: 30,
                    left: 0,
                    right: 0,
                    padding: '28px 10px 10px',
                    background: 'linear-gradient(to bottom, rgba(0,0,0,0.78) 0%, transparent 100%)',
                    zIndex: 18,
                    pointerEvents: 'none',
                  }}
                >
                  <div style={{ display: 'flex', gap: 3, width: '100%', marginBottom: 7 }}>
                    {(mediaItems.length > 1 ? mediaItems : [1]).map((_, idx) => (
                      <div key={idx} style={{ flex: 1, height: 2, background: 'rgba(255,255,255,0.32)', borderRadius: 2, overflow: 'hidden' }}>
                        <div
                          style={{
                            width: mediaItems.length <= 1 ? '100%' : idx < activeMediaIndex ? '100%' : idx === activeMediaIndex ? (isAutoSliding ? `${slideProgress}%` : '100%') : '0%',
                            height: '100%',
                            background: '#fff',
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#05424A', border: '1.5px solid #ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 10, fontWeight: 900 }}>
                        S
                      </div>
                      <span style={{ fontSize: 10.5, fontWeight: 800, color: '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
                        {cleanHandle} <span style={{ opacity: 0.7, fontWeight: 500 }}>1h</span>
                      </span>
                    </div>
                    {selectedAudioLabel && (
                      <span style={{ fontSize: 8.5, fontWeight: 700, color: '#fff', background: 'rgba(0,0,0,0.45)', padding: '2px 6px', borderRadius: 999, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        ♫ {selectedAudioLabel}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* STORY STICKERS OVERLAY (SAFE ZONE POSITIONED) */}
              {postFormat === 'story' && storyOverlayEnabled && (
                <>
                  {stickerLayout === 'top_split' && (
                    <>
                      {storyShowLocationTag && storyLocationTag && (
                        <div style={{ position: 'absolute', top: 96, left: 10, borderRadius: 999, padding: '3px 8px', fontSize: 8.5, fontWeight: 800, backdropFilter: 'blur(6px)', boxShadow: '0 4px 10px rgba(0,0,0,0.45)', zIndex: 14, ...st.loc }}>
                          {storyLocationTag}
                        </div>
                      )}
                      {storyShowMentions && (storyBrideHandle || storyPhotographerHandle) && (
                        <div style={{ position: 'absolute', top: 96, right: 10, display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-end', zIndex: 14 }}>
                          {storyBrideHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.bride }}>👰 {storyBrideHandle}</div>}
                          {storyPhotographerHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.photo }}>📸 {storyPhotographerHandle}</div>}
                        </div>
                      )}
                      <div style={{ position: 'absolute', bottom: 54, left: 12, right: 12, borderRadius: 14, padding: '7px 10px', textAlign: 'center', backdropFilter: 'blur(6px)', boxShadow: '0 6px 18px rgba(0,0,0,0.55)', zIndex: 14, ...st.banner }}>
                        <div style={{ fontSize: 7.5, fontWeight: 800, marginBottom: 1, ...st.title }}>👑 SHREE BEAUTY STUDIO</div>
                        <div style={{ fontSize: 9.5, fontWeight: 800, marginBottom: 4, ...st.subtitle }}>
                          {storyCustomTitle.trim() || 'Royal Bridal Makeover in Katargam, Surat'}
                        </div>
                        {storyShowWhatsAppCta && (
                          <div style={{ padding: '3px 8px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.wa }}>
                            {storyWhatsAppCtaText || `💬 WhatsApp: +91 ${studioPhone || '9824183769'}`}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {stickerLayout === 'floating_pills' && (
                    <>
                      {storyShowLocationTag && storyLocationTag && (
                        <div style={{ position: 'absolute', top: 96, left: 10, borderRadius: 999, padding: '3px 8px', fontSize: 8.5, fontWeight: 800, zIndex: 14, ...st.loc }}>
                          {storyLocationTag}
                        </div>
                      )}
                      <div style={{ position: 'absolute', top: 122, left: 10, borderRadius: 999, padding: '3px 8px', fontSize: 8, fontWeight: 800, zIndex: 14, ...st.banner }}>
                        <span style={{ ...st.title }}>👑 {storyCustomTitle.trim() || 'Royal Bridal Glow'}</span>
                      </div>
                      {storyShowMentions && (storyBrideHandle || storyPhotographerHandle) && (
                        <div style={{ position: 'absolute', top: 96, right: 10, display: 'flex', flexDirection: 'column', gap: 3, alignItems: 'flex-end', zIndex: 14 }}>
                          {storyBrideHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.bride }}>👰 {storyBrideHandle}</div>}
                          {storyPhotographerHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.photo }}>📸 {storyPhotographerHandle}</div>}
                        </div>
                      )}
                      {storyShowWhatsAppCta && (
                        <div style={{ position: 'absolute', bottom: 54, left: 14, right: 14, borderRadius: 999, padding: '5px 10px', fontSize: 8.5, fontWeight: 800, textAlign: 'center', zIndex: 14, ...st.wa }}>
                          {storyWhatsAppCtaText || `💬 WhatsApp: +91 ${studioPhone || '9824183769'}`}
                        </div>
                      )}
                    </>
                  )}

                  {stickerLayout === 'diagonal_corners' && (
                    <>
                      {storyShowLocationTag && storyLocationTag && (
                        <div style={{ position: 'absolute', top: 96, left: 10, borderRadius: 999, padding: '2px 8px', fontSize: 8.5, fontWeight: 800, zIndex: 14, ...st.loc }}>
                          {storyLocationTag}
                        </div>
                      )}
                      <div style={{ position: 'absolute', top: 96, right: 10, borderRadius: 999, padding: '2px 8px', fontSize: 8, fontWeight: 800, zIndex: 14, ...st.banner }}>
                        <span style={{ ...st.title }}>👑 SHREE STUDIO</span>
                      </div>
                      {storyShowMentions && (storyBrideHandle || storyPhotographerHandle) && (
                        <div style={{ position: 'absolute', bottom: 56, left: 10, display: 'flex', flexDirection: 'column', gap: 3, zIndex: 14 }}>
                          {storyBrideHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.bride }}>👰 {storyBrideHandle}</div>}
                          {storyPhotographerHandle && <div style={{ padding: '2px 7px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.photo }}>📸 {storyPhotographerHandle}</div>}
                        </div>
                      )}
                      {storyShowWhatsAppCta && (
                        <div style={{ position: 'absolute', bottom: 56, right: 10, borderRadius: 8, padding: '4px 8px', fontSize: 8, fontWeight: 800, zIndex: 14, ...st.wa }}>
                          💬 WhatsApp Book
                        </div>
                      )}
                    </>
                  )}

                  {stickerLayout === 'compact_hud' && (
                    <>
                      <div style={{ position: 'absolute', top: 96, left: 10, right: 10, borderRadius: 999, padding: '3px 9px', fontSize: 8, fontWeight: 800, textAlign: 'center', zIndex: 14, ...st.loc }}>
                        {storyLocationTag || '📍 Katargam, Surat'} {storyBrideHandle ? `• 👰 ${storyBrideHandle}` : ''}
                      </div>
                      <div style={{ position: 'absolute', bottom: 54, left: 12, right: 12, borderRadius: 12, padding: '6px 9px', textAlign: 'center', zIndex: 14, ...st.banner }}>
                        <div style={{ fontSize: 7.5, fontWeight: 800, marginBottom: 1, ...st.title }}>👑 SHREE BEAUTY STUDIO</div>
                        <div style={{ fontSize: 9, fontWeight: 800, marginBottom: 3, ...st.subtitle }}>{storyCustomTitle.trim() || 'Royal Bridal Makeover in Katargam, Surat'}</div>
                        {storyShowWhatsAppCta && (
                          <div style={{ padding: '3px 8px', borderRadius: 999, fontSize: 8, fontWeight: 800, ...st.wa }}>
                            {storyWhatsAppCtaText || `💬 WhatsApp: +91 ${studioPhone || '9824183769'}`}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Engagement Sticker Preview (Poll / Q&A / Countdown / Link) */}
                  {engagementStickerType !== 'none' && (
                    <div
                      style={{
                        position: 'absolute',
                        bottom: 132,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        width: '78%',
                        zIndex: 15,
                        pointerEvents: 'none',
                      }}
                    >
                      {engagementStickerType === 'poll' && (
                        <div style={{ background: 'rgba(255,255,255,0.96)', borderRadius: 12, padding: '7px 8px', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', textAlign: 'center' }}>
                          <div style={{ fontSize: 9.5, fontWeight: 800, color: '#0f172a', marginBottom: 5 }}>
                            {engagementStickerTitle || 'Rate this Bridal Look!'}
                          </div>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
                            <div style={{ background: '#05424A', border: '1px solid #05424A', borderRadius: 7, padding: '4px 6px', fontSize: 8.5, fontWeight: 800, color: '#ffffff' }}>
                              {engagementOptionA || 'HD Glam ✨'}
                            </div>
                            <div style={{ background: '#eef5f6', border: '1px solid #05424A', borderRadius: 7, padding: '4px 6px', fontSize: 8.5, fontWeight: 800, color: '#05424A' }}>
                              {engagementOptionB || 'Soft Dewy 💖'}
                            </div>
                          </div>
                        </div>
                      )}
                      {engagementStickerType === 'question' && (
                        <div style={{ background: 'rgba(255,255,255,0.96)', border: '1.5px solid #05424A', borderRadius: 12, padding: '7px 8px', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', textAlign: 'center' }}>
                          <div style={{ fontSize: 9.5, fontWeight: 800, color: '#05424A', marginBottom: 4 }}>
                            {engagementStickerTitle || 'Ask Wedding Dates / Price? 💬'}
                          </div>
                          <div style={{ background: '#eef5f6', borderRadius: 7, padding: '4px 8px', fontSize: 8.5, color: '#475569' }}>
                            Type your wedding month...
                          </div>
                        </div>
                      )}
                      {engagementStickerType === 'countdown' && (
                        <div style={{ background: '#05424A', border: '1.5px solid #ffffff', borderRadius: 12, padding: '7px 8px', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', textAlign: 'center' }}>
                          <div style={{ fontSize: 9.5, fontWeight: 800, color: '#ffffff' }}>
                            {engagementStickerTitle || '⏳ 2026/27 Bridal Slots Open'}
                          </div>
                          <div style={{ fontSize: 8.5, fontWeight: 700, color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
                            DM or WhatsApp to Lock Date 💍
                          </div>
                        </div>
                      )}
                      {engagementStickerType === 'link' && (
                        <div style={{ background: 'rgba(255,255,255,0.96)', border: '1.5px solid #05424A', borderRadius: 999, padding: '5px 10px', boxShadow: '0 6px 18px rgba(0,0,0,0.45)', textAlign: 'center', fontSize: 9.5, fontWeight: 800, color: '#05424A' }}>
                          🔗 {engagementStickerTitle || 'shreebeauty.studio/book'}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* Story Bottom Reply Bar */}
              {postFormat === 'story' && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: 8,
                    left: 10,
                    right: 10,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    zIndex: 18,
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.45)',
                      padding: '5px 11px',
                      color: 'rgba(255,255,255,0.75)',
                      fontSize: 9.5,
                      background: 'rgba(0,0,0,0.35)',
                    }}
                  >
                    Send message...
                  </div>
                  <Heart size={15} color="#fff" />
                  <Send size={15} color="#fff" />
                </div>
              )}

              {/* REELS OVERLAY UI */}
              {postFormat === 'reel' && (
                <>
                  {/* Top Reels Title */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 32,
                      left: 12,
                      right: 12,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      zIndex: 18,
                      color: '#fff',
                      pointerEvents: 'none',
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 900, textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>Reels</span>
                  </div>

                  {/* Right Action Column */}
                  <div
                    style={{
                      position: 'absolute',
                      right: 9,
                      bottom: 24,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 11,
                      zIndex: 18,
                      color: '#fff',
                      pointerEvents: 'none',
                    }}
                  >
                    <div style={{ textAlign: 'center' }}>
                      <Heart size={18} color="#fff" />
                      <div style={{ fontSize: 8.5, fontWeight: 700, marginTop: 1 }}>1.4K</div>
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <MessageCircle size={18} color="#fff" />
                      <div style={{ fontSize: 8.5, fontWeight: 700, marginTop: 1 }}>48</div>
                    </div>
                    <Send size={17} color="#fff" />
                    <MoreHorizontal size={16} color="#fff" />
                    <div style={{ width: 20, height: 20, borderRadius: 5, border: '1.5px solid #fff', background: '#05424A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 900 }}>
                      S
                    </div>
                  </div>

                  {/* Bottom Left Reels Meta + AI Caption Preview */}
                  <div
                    style={{
                      position: 'absolute',
                      bottom: 0,
                      left: 0,
                      right: 0,
                      padding: '28px 46px 14px 12px',
                      background: 'linear-gradient(to top, rgba(0,0,0,0.86) 0%, transparent 100%)',
                      zIndex: 17,
                      color: '#fff',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                      <div style={{ width: 24, height: 24, borderRadius: '50%', background: '#05424A', border: '1.5px solid #ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9.5, fontWeight: 900 }}>
                        S
                      </div>
                      <span style={{ fontSize: 11, fontWeight: 800 }}>{cleanHandle}</span>
                      <span style={{ fontSize: 8.5, fontWeight: 700, border: '1px solid rgba(255,255,255,0.6)', padding: '1px 6px', borderRadius: 5 }}>
                        Follow
                      </span>
                    </div>

                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setCaptionExpanded((v) => !v);
                      }}
                      style={{
                        fontSize: 9.5,
                        lineHeight: 1.35,
                        color: 'rgba(255,255,255,0.92)',
                        cursor: 'pointer',
                        marginBottom: 5,
                        display: '-webkit-box',
                        WebkitLineClamp: captionExpanded ? 6 : 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                      }}
                    >
                      {captionSnippet}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {selectedAudioLabel && (
                        <span style={{ fontSize: 8.5, fontWeight: 700, background: 'rgba(255,255,255,0.16)', padding: '2px 7px', borderRadius: 999, maxWidth: 165, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          ♫ {selectedAudioLabel}
                        </span>
                      )}
                      {postLocation && (
                        <span style={{ fontSize: 8.5, fontWeight: 700, background: 'rgba(255,255,255,0.16)', padding: '2px 7px', borderRadius: 999 }}>
                          📍 {postLocation}
                        </span>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Carousel Slide Chevrons */}
              {mediaItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMediaIndex((prev) => (prev > 0 ? prev - 1 : mediaItems.length - 1));
                      setSlideProgress(0);
                    }}
                    style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)', width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 22, cursor: 'pointer' }}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveMediaIndex((prev) => (prev < mediaItems.length - 1 ? prev + 1 : 0));
                      setSlideProgress(0);
                    }}
                    style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: '1px solid rgba(255,255,255,0.35)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 22, cursor: 'pointer' }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </>
              )}
            </div>
          )}

          {/* ════════════════════════════════════════════════════════════════
              MODE C: FEED / CAROUSEL POST (AUTHENTIC MOBILE INSTAGRAM APP UI)
             ════════════════════════════════════════════════════════════════ */}
          {postFormat === 'feed' && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, background: '#ffffff', color: '#0f172a' }}>
              {/* Instagram Mobile Top Bar */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid #f1f5f9' }}>
                <span style={{ fontSize: 15, fontWeight: 900, letterSpacing: '-0.03em', fontFamily: 'Georgia, serif' }}>
                  Instagram
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Heart size={16} color="#0f172a" />
                  <MessageCircle size={16} color="#0f172a" />
                </div>
              </div>

              {/* Post Author Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '7px 10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <div style={{ width: 28, height: 28, borderRadius: '50%', padding: 1.5, background: '#05424A', flexShrink: 0 }}>
                    <div style={{ width: '100%', height: '100%', borderRadius: '50%', background: '#05424A', border: '1.5px solid #fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 900 }}>
                      S
                    </div>
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {cleanHandle} {cleanCollab ? <span style={{ fontWeight: 500, color: '#475569' }}>&amp; {cleanCollab}</span> : null}
                    </div>
                    <div style={{ fontSize: 9.5, color: '#475569', display: 'flex', alignItems: 'center', gap: 2 }}>
                      <MapPin size={9} color="#05424A" />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{postLocation || 'Katargam, Surat'}</span>
                    </div>
                  </div>
                </div>
                <MoreHorizontal size={15} color="#475569" />
              </div>

              {/* Feed Media Slot in Exact Ratio */}
              <div
                onMouseDown={(e) => handlePointerStart(e.clientX, e.clientY)}
                onMouseMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                onMouseUp={() => setIsDragging(false)}
                onMouseLeave={() => setIsDragging(false)}
                onTouchStart={(e) => e.touches.length === 1 && handlePointerStart(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchMove={(e) => e.touches.length === 1 && handlePointerMove(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={() => setIsDragging(false)}
                onClick={() => {
                  if (!currentItem) onOpenGallery();
                }}
                style={{
                  position: 'relative',
                  width: '100%',
                  background: '#0f172a',
                  overflow: 'hidden',
                  cursor: currentItem ? (isDragging ? 'grabbing' : 'grab') : 'pointer',
                  ...feedAspectStyle(),
                }}
              >
                {currentItem ? (
                  <>
                    {currentItem.fitMode === 'contain' && currentItem.type === 'photo' && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          backgroundImage: `url(${currentItem.previewUrl})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                          filter: 'blur(14px) brightness(0.45)',
                          transform: 'scale(1.15)',
                        }}
                      />
                    )}
                    {currentItem.type === 'video' ? (
                      <video
                        ref={videoRef}
                        src={currentItem.previewUrl}
                        autoPlay
                        muted={videoMuted}
                        loop
                        playsInline
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: currentItem.fitMode === 'contain' ? 'contain' : 'cover',
                          transform: `translate(${currentItem.panX}px, ${currentItem.panY}px) scale(${currentItem.zoom}) rotate(${currentItem.rotation}deg)`,
                        }}
                      />
                    ) : (
                      <img
                        src={currentItem.previewUrl}
                        alt="Feed Preview"
                        style={{
                          position: 'absolute',
                          inset: 0,
                          width: '100%',
                          height: '100%',
                          objectFit: currentItem.fitMode === 'contain' ? 'contain' : 'cover',
                          transform: `translate(${currentItem.panX}px, ${currentItem.panY}px) scale(${currentItem.zoom}) rotate(${currentItem.rotation}deg)`,
                        }}
                      />
                    )}
                    {currentItem.type === 'video' && (
                      <div style={{ position: 'absolute', bottom: 8, right: 8, display: 'flex', gap: 4, zIndex: 12 }}>
                        <button type="button" onClick={toggleVideoPlay} style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          {videoPlaying ? <Pause size={11} /> : <Play size={11} />}
                        </button>
                        <button type="button" onClick={toggleVideoMute} style={{ width: 24, height: 24, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          {videoMuted ? <VolumeX size={11} /> : <Volume2 size={11} />}
                        </button>
                      </div>
                    )}
                    {mediaItems.length > 1 && (
                      <>
                        <span style={{ position: 'absolute', top: 8, right: 8, background: 'rgba(15,23,42,0.78)', color: '#fff', fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 999, zIndex: 12 }}>
                          {activeMediaIndex + 1}/{mediaItems.length}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMediaIndex((prev) => (prev > 0 ? prev - 1 : mediaItems.length - 1));
                          }}
                          style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)', width: 22, height: 22, borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 12, cursor: 'pointer' }}
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveMediaIndex((prev) => (prev < mediaItems.length - 1 ? prev + 1 : 0));
                          }}
                          style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 22, height: 22, borderRadius: '50%', background: 'rgba(0,0,0,0.6)', border: 'none', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 12, cursor: 'pointer' }}
                        >
                          <ChevronRight size={13} />
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#05424A', background: '#eef5f6', gap: 6, padding: 16, textAlign: 'center' }}>
                    <ImageIcon size={28} color="#05424A" />
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#05424A' }}>Tap to Add Carousel / Photo</span>
                    <span style={{ fontSize: 9.5, color: '#475569' }}>4:5 Vertical recommended for max mobile reach</span>
                  </div>
                )}
              </div>

              {/* Instagram Action Bar & Carousel Dots */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 10px 4px', position: 'relative' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <Heart size={17} color="#0f172a" />
                  <MessageCircle size={17} color="#0f172a" />
                  <Send size={16} color="#0f172a" />
                </div>

                {mediaItems.length > 1 && (
                  <div style={{ position: 'absolute', left: '50%', transform: 'translateX(-50%)', display: 'flex', gap: 3 }}>
                    {mediaItems.map((_, idx) => (
                      <span
                        key={idx}
                        style={{
                          width: idx === activeMediaIndex ? 6 : 4.5,
                          height: idx === activeMediaIndex ? 6 : 4.5,
                          borderRadius: '50%',
                          background: idx === activeMediaIndex ? '#05424A' : '#cbd5e1',
                        }}
                      />
                    ))}
                  </div>
                )}

                <Bookmark size={17} color="#0f172a" />
              </div>

              {/* Live Likes & AI Caption Feed Card */}
              <div style={{ padding: '2px 10px 10px', flex: 1 }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: '#0f172a', marginBottom: 3 }}>
                  Liked by gujaratibrides and 284 others
                </div>
                <div
                  onClick={() => setCaptionExpanded((v) => !v)}
                  style={{ fontSize: 10, lineHeight: 1.4, color: '#1e293b', cursor: 'pointer' }}
                >
                  <strong style={{ marginRight: 4 }}>{cleanHandle}</strong>
                  <span>
                    {captionExpanded
                      ? generatedCaption
                      : generatedCaption.length > 110
                        ? generatedCaption.slice(0, 110) + '...'
                        : generatedCaption}
                  </span>
                  {generatedCaption.length > 110 && (
                    <span style={{ color: '#64748b', fontWeight: 700, marginLeft: 3 }}>
                      {captionExpanded ? 'less' : 'more'}
                    </span>
                  )}
                </div>
              </div>

              {/* Instagram Bottom Tab Navigation */}
              <div style={{ borderTop: '1px solid #f1f5f9', padding: '7px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#0f172a' }}>
                <Home size={16} />
                <Search size={16} />
                <PlusSquare size={16} />
                <Clapperboard size={16} />
                <User size={16} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
