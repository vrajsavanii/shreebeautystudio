'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Save, Plus, Pencil, Trash2, Cloud, LogOut, RefreshCw, Copy, Play, Loader2, Send,
  Store, Scissors, Bell, CreditCard, MessageCircle, CloudCog, Mail, Sparkles, Calendar, CheckCircle2,
  AlertTriangle, AlertCircle, Download, Upload, RotateCcw, ShieldAlert, Check, Users, Receipt, Wallet, ShoppingBag, Heart, Package,
  Bot, Mic, MicOff, Keyboard, Volume2, ArrowUpDown, ArrowUp, ArrowDown, ChevronsUp, ChevronsDown, GripVertical, SlidersHorizontal, Eye
} from 'lucide-react';
import { useSalonStore, DEFAULT_DATA } from '@/lib/store';
import { scheduleSave, cloudSync, forceCloudReset } from '@/lib/sync';
import { uid, money } from '@/lib/utils';
import { Service } from '@/types/salon';
import { useToast } from '@/components/ui/Toast';
import Modal from '@/components/ui/Modal';
import { supabase } from '@/lib/supabase';
import { fadeSlideUp, staggerContainer } from '@/variants';
import { SAMPLE_GOOGLE_APPS_SCRIPT_CODE } from '@/lib/google-calendar-server';
import { SHREE_LOGO_BASE64 } from '@/lib/logo-base64';
import {
  DEFAULT_NAV_ITEMS,
  DEFAULT_NAV_ORDER,
  getSortedNavItems,
  moveItemDirection,
  moveItemToEdge,
  reorderArray,
  NavItem,
} from '@/lib/navigation';
import {
  DEFAULT_PAYMENT_OPTIONS,
  PRESET_PAYMENT_OPTIONS,
  getPaymentOptions,
  getPaymentOptionIcon,
} from '@/lib/payments';

type SettingsTab = 'profile' | 'sidebar' | 'services' | 'reminders' | 'billing' | 'loyalty' | 'whatsapp' | 'email' | 'calendar' | 'copilot' | 'cloud' | 'reset';

export default function SettingsPage() {
  const { data, updateData, cloudStatus, lastSynced } = useSalonStore();
  const { toast } = useToast();
  const s = data?.settings || {
    salon: 'Shree Beauty Studio',
    whatsapp: '919824183769',
    open: '10:00',
    close: '19:00',
    address: '',
    custR1: 24,
    custR2: 4,
    staffR: 1,
    printer: '58',
    payments: DEFAULT_PAYMENT_OPTIONS,
    defaultGstRate: 0,
    gstin: '',
  };

  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [newPaymentOption, setNewPaymentOption] = useState('');

  // Check URL query parameters on mount to auto-open sidebar or billing tab if requested
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      const tab = p.get('tab');
      if (tab === 'sidebar' || tab === 'billing') {
        setActiveTab(tab);
      }
    }
  }, []);

  // Sidebar Reordering State
  const [navOrder, setNavOrder] = useState<string[]>(s.sidebarNavOrder || DEFAULT_NAV_ORDER);
  const [draggedTabIdx, setDraggedTabIdx] = useState<number | null>(null);
  const [dragOverTabIdx, setDragOverTabIdx] = useState<number | null>(null);

  useEffect(() => {
    if (s.sidebarNavOrder && Array.isArray(s.sidebarNavOrder) && s.sidebarNavOrder.length > 0) {
      setNavOrder(s.sidebarNavOrder);
    } else {
      setNavOrder(DEFAULT_NAV_ORDER);
    }
  }, [s.sidebarNavOrder]);

  const sortedNavItems = getSortedNavItems(navOrder);

  const handleMoveTab = (idx: number, dir: 'up' | 'down') => {
    const newOrder = moveItemDirection(navOrder, idx, dir);
    setNavOrder(newOrder);
    update('sidebarNavOrder', newOrder);
  };

  const handleMoveTabToEdge = (idx: number, edge: 'top' | 'bottom') => {
    const newOrder = moveItemToEdge(navOrder, idx, edge);
    setNavOrder(newOrder);
    update('sidebarNavOrder', newOrder);
  };

  const handleResetNavOrder = () => {
    setNavOrder(DEFAULT_NAV_ORDER);
    update('sidebarNavOrder', DEFAULT_NAV_ORDER);
    toast('🔄 Reset to default sidebar arrangement!', 'info');
  };

  const handleApplyPreset = (presetOrder: string[], presetName: string) => {
    setNavOrder(presetOrder);
    update('sidebarNavOrder', presetOrder);
    toast(`✅ Applied preset: ${presetName}! Click Save to finalize.`, 'success');
  };

  const handleTabDragStart = (idx: number) => {
    setDraggedTabIdx(idx);
  };

  const handleTabDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedTabIdx === null || draggedTabIdx === idx) return;
    setDragOverTabIdx(idx);
  };

  const handleTabDrop = (dropIdx: number) => {
    if (draggedTabIdx === null || draggedTabIdx === dropIdx) {
      setDraggedTabIdx(null);
      setDragOverTabIdx(null);
      return;
    }
    const newOrder = reorderArray(navOrder, draggedTabIdx, dropIdx);
    setNavOrder(newOrder);
    update('sidebarNavOrder', newOrder);
    setDraggedTabIdx(null);
    setDragOverTabIdx(null);
  };

  // Service Modal
  const [svcModalOpen, setSvcModalOpen] = useState(false);
  const [editSvcId, setEditSvcId] = useState<string | null>(null);
  const [svcForm, setSvcForm] = useState<Service>({ id: '', name: '', price: 0, duration: 30 });
  const [syncing, setSyncing] = useState(false);

  // WhatsApp Testing State
  const [testWaMobile, setTestWaMobile] = useState('');
  const [testingWa, setTestingWa] = useState(false);
  const [testWaResult, setTestWaResult] = useState<{ success: boolean; msg: string } | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusResult, setStatusResult] = useState<{ connected: boolean; msg: string } | null>(null);

  // Domain Email Testing State
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [testEmailType, setTestEmailType] = useState<'appointment' | 'invoice' | 'contact'>('appointment');
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; msg: string } | null>(null);

  // Google Reviews Live Sync Testing State
  const [testingReviews, setTestingReviews] = useState(false);
  const [testReviewsResult, setTestReviewsResult] = useState<{
    success: boolean;
    source: string;
    rating: number;
    totalReviews: number;
    count: number;
    msg: string;
  } | null>(null);

  const handleTestGoogleReviews = async () => {
    setTestingReviews(true);
    setTestReviewsResult(null);
    try {
      const params = new URLSearchParams();
      if (s.googlePlaceId) params.append('place_id', s.googlePlaceId);
      if (s.googlePlacesApiKey) params.append('api_key', s.googlePlacesApiKey);
      if (s.googleReviewsMinRating) params.append('min_rating', String(s.googleReviewsMinRating));

      const res = await fetch(`/api/google-reviews?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setTestReviewsResult({
          success: true,
          source: json.source,
          rating: json.rating,
          totalReviews: json.totalReviews,
          count: json.totalCount || json.reviews?.length || 0,
          msg: `⭐ Connected! Loaded ${json.totalCount || 0} reviews (Average: ${json.rating}★ from ${json.totalReviews}+ Google reviews). Source: ${json.source === 'google_places_api' ? 'Google Places Live API' : 'Curated Verified Cache'}`,
        });
        toast(`✅ Google Reviews Sync active! Rating: ${json.rating}★`, 'success');
      } else {
        setTestReviewsResult({
          success: false,
          source: 'error',
          rating: 4.9,
          totalReviews: 210,
          count: 0,
          msg: `⚠️ ${json.error || 'Failed to sync from Google Places API.'}`,
        });
        toast(json.error || 'Google Reviews Sync Error', 'error');
      }
    } catch (err: any) {
      setTestReviewsResult({
        success: false,
        source: 'error',
        rating: 4.9,
        totalReviews: 210,
        count: 0,
        msg: `Network error: ${err.message}`,
      });
      toast('Network error testing reviews sync', 'error');
    } finally {
      setTestingReviews(false);
    }
  };

  const handleTestEmail = async () => {
    if (!testEmailAddress.trim() || !testEmailAddress.includes('@')) {
      toast('Please enter a valid email address to test.', 'error');
      return;
    }
    setTestingEmail(true);
    setTestEmailResult(null);
    try {
      const res = await fetch('/api/email/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: testEmailAddress.trim(),
          type: testEmailType,
          apiKey: s.resendApiKey,
          fromEmail: s.resendFromEmail,
          replyTo: s.resendReplyToEmail || 'shreebeauty.studio22@gmail.com',
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setTestEmailResult({
          success: true,
          msg: `✅ Test email successfully delivered to ${testEmailAddress}! Resend ID: ${json.id || 'OK'}`,
        });
        toast('✅ Test email delivered successfully!', 'success');
      } else {
        setTestEmailResult({
          success: false,
          msg: `❌ Delivery failed: ${json.error || 'Check Resend domain verification.'}`,
        });
        toast(json.error || 'Failed to send test email', 'error');
      }
    } catch (err: any) {
      setTestEmailResult({ success: false, msg: `Network error: ${err.message}` });
      toast('Error sending test email', 'error');
    } finally {
      setTestingEmail(false);
    }
  };

  const handleCheckStatus = async () => {
    setCheckingStatus(true);
    setStatusResult(null);
    try {
      const res = await fetch('/api/whatsapp/status');
      const json = await res.json();
      if (json.connected) {
        setStatusResult({
          connected: true,
          msg: `🟢 Live & Verified! Business: "${json.verifiedName || 'Shree Beauty Studio'}", Number: ${json.displayPhoneNumber || '+91 98241 83769'}, Quality: ${json.qualityRating || 'GREEN'}`
        });
        toast('🟢 Meta WhatsApp Cloud API is connected and verified!', 'success');
      } else {
        setStatusResult({
          connected: false,
          msg: `🔴 Disconnected: ${json.error || 'Token invalid or expired. Please paste permanent System User Access Token.'}`
        });
        toast(json.error || 'Meta API not connected', 'error');
      }
    } catch (err: any) {
      setStatusResult({ connected: false, msg: `Network error: ${err.message}` });
      toast('Failed to check status', 'error');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleTestWhatsApp = async () => {
    const clean = testWaMobile.replace(/\D/g, '').slice(-10);
    if (clean.length < 10) {
      toast('Please enter a valid 10-digit mobile number to test.', 'error');
      return;
    }
    setTestingWa(true);
    setTestWaResult(null);
    try {
      const res = await fetch('/api/whatsapp/send-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: clean,
          message: 'Hello! ✨ This is an official live test message from Shree Beauty Studio WhatsApp Cloud API. Welcome!',
          whatsappPhoneId: s.whatsappPhoneId,
          whatsappAccessToken: s.whatsappAccessToken,
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast('✅ Live WhatsApp message sent successfully!');
        setTestWaResult({ success: true, msg: '✅ Message delivered! Message ID: ' + json.messageId });
      } else {
        toast(json.error || 'Failed to send message', 'error');
        setTestWaResult({ success: false, msg: json.error || 'Failed to send message' });
      }
    } catch (err: any) {
      toast('Network error: ' + err.message, 'error');
      setTestWaResult({ success: false, msg: err.message });
    } finally {
      setTestingWa(false);
    }
  };

  // Google Calendar Testing State
  const [testingCalendar, setTestingCalendar] = useState(false);
  const [calendarTestResult, setCalendarTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  const handleTestCalendar = async () => {
    setTestingCalendar(true);
    setCalendarTestResult(null);
    try {
      const res = await fetch('/api/calendar/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl: s.googleCalendarWebhookUrl,
          ownerEmail: s.googleCalendarOwnerEmail,
          salonName: s.salon,
          serviceAccountEmail: s.googleServiceAccountEmail,
          privateKey: s.googlePrivateKey,
          calendarId: s.googleCalendarId,
          clientId: s.googleClientId,
          clientSecret: s.googleClientSecret,
          refreshToken: s.googleRefreshToken,
        }),
      });
      const resJson = await res.json();
      if (resJson.success) {
        toast('✅ Google Calendar test event sent successfully!');
        setCalendarTestResult({
          success: true,
          msg: `✅ Success! Event synced via ${resJson.provider || 'cloud'}. Event ID: ${resJson.eventId || 'synced'}`,
        });
      } else {
        toast(resJson.error || 'Failed to sync with Google Calendar', 'error');
        setCalendarTestResult({ success: false, msg: `❌ ${resJson.error || 'Failed to sync'}` });
      }
    } catch (err: any) {
      toast('Network error testing Google Calendar sync', 'error');
      setCalendarTestResult({ success: false, msg: `❌ ${err.message}` });
    } finally {
      setTestingCalendar(false);
    }
  };

  // Google Calendar Purge / Delete State
  const [purgeName, setPurgeName] = useState('');
  const [purgingCalendar, setPurgingCalendar] = useState(false);
  const [purgeResult, setPurgeResult] = useState<{ success: boolean; msg: string } | null>(null);

  const handlePurgeCalendar = async () => {
    if (!purgeName.trim()) {
      toast('નામ અથવા મોબાઇલ નંબર દાખલ કરો', 'warning');
      return;
    }
    setPurgingCalendar(true);
    setPurgeResult(null);
    try {
      const res = await fetch('/api/calendar/auto-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete_event',
          customerName: purgeName.trim(),
          title: purgeName.trim(),
          settings: s,
        }),
      });
      const resJson = await res.json();
      if (resJson.success) {
        toast(`🗑️ "${purgeName}" ની events Google Calendar માંથી ડિલીટ કરી દેવાઈ! (${resJson.message || 'Done'})`);
        setPurgeResult({
          success: true,
          msg: `✅ "${purgeName}" ની events Google Calendar માંથી સફળતાપૂર્વક હટાવી દેવામાં આવી! (${resJson.message || 'Cleaned'})`,
        });
      } else {
        toast(resJson.error || 'Failed to delete events from Google Calendar', 'error');
        setPurgeResult({ success: false, msg: `❌ ${resJson.error || 'Failed to delete'}` });
      }
    } catch (err: any) {
      toast('Network error during Google Calendar delete', 'error');
      setPurgeResult({ success: false, msg: `❌ ${err.message}` });
    } finally {
      setPurgingCalendar(false);
    }
  };

  const handleCopyScriptCode = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(SAMPLE_GOOGLE_APPS_SCRIPT_CODE);
      toast('📋 Google Apps Script code copied to clipboard!');
    }
  };

  const handleCopyFeedUrl = () => {
    if (typeof window !== 'undefined') {
      const feedUrl = `${window.location.origin}/api/calendar/feed.ics`;
      navigator.clipboard.writeText(feedUrl);
      toast('📋 Google Calendar Live Feed URL copied!');
    }
  };

  const [savingSettings, setSavingSettings] = useState(false);
  const [savedBadge, setSavedBadge] = useState(false);

  const update = (key: string, val: unknown) => {
    updateData((d) => ({ ...d, settings: { ...d.settings, [key]: val } }));
    scheduleSave();
  };

  const activePayments = getPaymentOptions(s.payments);

  const handleAddPaymentOption = (rawValue?: string) => {
    const clean = (rawValue ?? newPaymentOption).trim();
    if (!clean) {
      toast('Please enter a payment option name (e.g. Paytm UPI, ICICI Bank)', 'error');
      return;
    }
    if (activePayments.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      toast(`"${clean}" is already in your payment options!`, 'info');
      return;
    }
    const next = [...activePayments, clean];
    update('payments', next);
    if (!rawValue) setNewPaymentOption('');
    toast(`✅ Added "${clean}" — now active across the entire app!`);
  };

  const handleRemovePaymentOption = (opt: string) => {
    if (activePayments.length <= 1) {
      toast('At least 1 payment option must remain active.', 'error');
      return;
    }
    const next = activePayments.filter((p) => p !== opt);
    update('payments', next);
    toast(`🗑️ Removed "${opt}" from payment options.`, 'info');
  };

  const handleSetDefaultPaymentOption = (idx: number) => {
    if (idx <= 0 || idx >= activePayments.length) return;
    const next = reorderArray(activePayments, idx, 0);
    update('payments', next);
    toast(`⭐ "${activePayments[idx]}" set as default payment option!`);
  };

  const handleResetPaymentOptions = () => {
    update('payments', [...DEFAULT_PAYMENT_OPTIONS]);
    toast('🔄 Reset payment options to defaults!', 'info');
  };

  const handleSaveSettings = async (customMsg?: string) => {
    setSavingSettings(true);
    scheduleSave();
    try {
      await cloudSync();
      setSavedBadge(true);
      setTimeout(() => setSavedBadge(false), 3500);
      toast(customMsg || '💾 સેટિંગ્સ સફળતાપૂર્વક કાયમી સેવ થઈ ગયા! (Saved & Synced to Cloud)', 'success');
    } catch {
      setSavedBadge(true);
      setTimeout(() => setSavedBadge(false), 3500);
      toast('💾 સેટિંગ્સ લોકલ સ્ટોરેજમાં સેવ થઈ ગયા!', 'success');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSave = () => {
    handleSaveSettings();
  };

  const openSvc = (svc?: Service) => {
    if (svc) { setEditSvcId(svc.id); setSvcForm(svc); }
    else { setEditSvcId(null); setSvcForm({ id: '', name: '', price: 0, duration: 30 }); }
    setSvcModalOpen(true);
  };

  const saveSvc = () => {
    if (!svcForm.name) { toast('Service name is required', 'error'); return; }
    const id = editSvcId || uid();
    updateData((d) => {
      const list = [...(d.services || [])];
      if (editSvcId) {
        return { ...d, services: list.map((s) => s.id === editSvcId ? { ...svcForm, id: editSvcId } : s) };
      }
      return { ...d, services: [...list, { ...svcForm, id }] };
    });
    scheduleSave();
    toast(editSvcId ? 'Service updated' : 'Service added');
    setSvcModalOpen(false);
  };

  const deleteSvc = (id: string) => {
    updateData((d) => ({ ...d, services: (d.services || []).filter((s) => s.id !== id) }));
    scheduleSave();
    toast('Service deleted', 'info');
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    await cloudSync();
    setSyncing(false);
    toast('Synced with Supabase Cloud!');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast('Signed out from cloud', 'info');
  };

  // Data Reset States & Handlers
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetMode, setResetMode] = useState<'transactions_only' | 'factory_reset' | null>(null);
  const [confirmInput, setConfirmInput] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const handleExportBackup = () => {
    try {
      const jsonStr = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `shree_beauty_studio_backup_${date}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast('✅ Data backup downloaded successfully (JSON)!');
    } catch (err: any) {
      toast('Failed to export backup: ' + err.message, 'error');
    }
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('Invalid JSON structure');
        }
        useSalonStore.getState().setData(parsed);
        await forceCloudReset(useSalonStore.getState().data);
        toast('✅ Backup data restored successfully!');
      } catch (err: any) {
        toast('Failed to restore backup: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleTriggerReset = (mode: 'transactions_only' | 'factory_reset') => {
    setResetMode(mode);
    setConfirmInput('');
    setResetModalOpen(true);
  };

  const handleExecuteReset = async () => {
    if (!resetMode) return;
    setIsResetting(true);
    try {
      if (resetMode === 'factory_reset') {
        useSalonStore.getState().clearAllData('factory_reset');
        await forceCloudReset(DEFAULT_DATA);
        toast('⚡ Factory reset complete! Restarting salon app…');
        setTimeout(() => {
          window.location.href = '/admin';
        }, 1200);
      } else {
        useSalonStore.getState().clearAllData('transactions_only');
        await forceCloudReset(useSalonStore.getState().data);
        toast('🧹 All trial bills, customers & records cleared! App is fresh for live business.');
        setResetModalOpen(false);
        setResetMode(null);
        setConfirmInput('');
      }
    } catch (err: any) {
      toast('Error during data reset: ' + err.message, 'error');
    } finally {
      setIsResetting(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: any }[] = [
    { id: 'profile', label: 'Salon Profile', icon: Store },
    { id: 'sidebar', label: '🧭 Sidebar Navigation Order', icon: ArrowUpDown },
    { id: 'services', label: 'Services & Pricing', icon: Scissors },
    { id: 'reminders', label: 'Reminder Timing', icon: Bell },
    { id: 'billing', label: 'Billing, Tax & Accounts', icon: CreditCard },
    { id: 'loyalty', label: 'Loyalty Scheme & Rewards', icon: Sparkles },
    { id: 'whatsapp', label: 'WhatsApp Webhook', icon: MessageCircle },
    { id: 'email', label: 'Domain Email (Resend)', icon: Mail },
    { id: 'calendar', label: 'Google Calendar (Auto Sync)', icon: Calendar },
    { id: 'copilot', label: 'AI Copilot & Shortcut', icon: Bot },
    { id: 'cloud', label: 'Cloud Database', icon: CloudCog },
    { id: 'reset', label: '🗑️ Data Reset & Start Fresh', icon: Trash2 },
  ];

  return (
    <div style={{ maxWidth: 960 }}>
      {/* Header Toolbar */}
      <div className="toolbar" style={{ justifyContent: 'flex-end', marginBottom: 12 }}>
        <motion.button className="btn btn-primary" onClick={handleSave} whileTap={{ scale: 0.97 }}>
          <Save size={15} /> Save All Settings
        </motion.button>
      </div>

      {/* Sub Tabs */}
      <div className="tabs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`tab-btn ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <AnimatePresence mode="wait">
        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <motion.div key="profile" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <div>
                <h2>🏪 Salon Profile, Branding & Google Maps</h2>
                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  All updates here automatically sync across the entire website, customer booking portal, footers, invoices, and WhatsApp AI.
                </span>
              </div>
            </div>

            {/* 1. Basic Salon Details */}
            <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              📌 Basic Information & Contact
            </h3>
            <div className="form-grid">
              <div className="form-group">
                <label className="label">Salon / Studio Name</label>
                <input
                  type="text" className="input" value={s.salon}
                  onChange={(e) => update('salon', e.target.value)}
                  placeholder="e.g. Shree Beauty Studio"
                />
              </div>
              <div className="form-group">
                <label className="label">Primary WhatsApp / Call Number (with country code)</label>
                <input
                  type="tel" className="input" value={s.whatsapp}
                  onChange={(e) => update('whatsapp', e.target.value)}
                  placeholder="919824183769"
                />
              </div>
              <div className="form-group">
                <label className="label">Secondary Studio Call Number</label>
                <input
                  type="tel" className="input" value={s.phone2 || '9824183769'}
                  onChange={(e) => update('phone2', e.target.value)}
                  placeholder="9824183769"
                />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: 12 }}>
              <label className="label">Salon Full Address (Prints on Estimates, Maps & Customer Passes)</label>
              <textarea
                className="input" rows={2} value={s.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Full studio address..."
              />
            </div>

            {/* 2. Studio Operating Timings & Holidays */}
            <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                ⏰ Timings, Working Schedule & Holidays
              </h3>
              <div className="form-grid">
                <div className="form-group">
                  <label className="label">Opening Time</label>
                  <input type="time" step={900} className="input" value={s.open} onChange={(e) => update('open', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="label">Closing Time</label>
                  <input type="time" step={900} className="input" value={s.close} onChange={(e) => update('close', e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="label">Operating Days Schedule</label>
                  <input
                    type="text" className="input"
                    value={s.openDays || 'Open All 7 Days'}
                    onChange={(e) => update('openDays', e.target.value)}
                    placeholder="e.g. Open All 7 Days or Mon – Sat (10 AM - 7 PM)"
                  />
                </div>
              </div>

              {/* Holidays Manager Banner */}
              <div
                style={{
                  marginTop: 14,
                  padding: '12px 16px',
                  background: 'linear-gradient(135deg, rgba(234, 186, 56, 0.12) 0%, rgba(5, 66, 74, 0.08) 100%)',
                  border: '1px solid rgba(234, 186, 56, 0.3)',
                  borderRadius: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--foreground)' }}>
                    🏖️ Studio Holidays & Blocked Dates: {(data?.holidays || []).length} Active
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                    Adding a holiday automatically blocks the date in Online Booking (/book) and syncs with Google Calendar.
                  </div>
                </div>
                <Link
                  href="/admin/appointments"
                  className="btn btn-sm"
                  style={{
                    background: 'var(--primary)',
                    color: '#ffffff',
                    fontWeight: 700,
                    textDecoration: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 14px',
                    borderRadius: 8,
                  }}
                >
                  <Calendar size={13} />
                  <span>Manage Holidays &rarr;</span>
                </Link>
              </div>
            </div>

            {/* 3. Studio Logo & Visual Branding */}
            <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                🎨 Studio Logo & Branding
              </h3>
              <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <div
                  style={{
                    width: 140,
                    height: 100,
                    background: '#021e22',
                    borderRadius: 12,
                    padding: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid rgba(234, 186, 56, 0.3)',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={s.logoUrl || SHREE_LOGO_BASE64}
                    alt={s.salon}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 260 }}>
                  <div className="form-group">
                    <label className="label">Custom Logo Image URL / Upload</label>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        className="input"
                        style={{ flex: 1, minWidth: 200 }}
                        value={s.logoUrl || ''}
                        onChange={(e) => update('logoUrl', e.target.value)}
                        placeholder="Paste image URL or leave empty to use default logo"
                      />
                      <label
                        className="btn btn-sm"
                        style={{
                          background: 'rgba(5, 66, 74, 0.1)',
                          border: '1px solid var(--border)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 12,
                        }}
                      >
                        <Upload size={13} />
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              const reader = new FileReader();
                              reader.onload = (ev) => {
                                const base64 = ev.target?.result as string;
                                if (base64) {
                                  update('logoUrl', base64);
                                  toast('✅ Logo uploaded successfully!', 'success');
                                }
                              };
                              reader.readAsDataURL(file);
                            }
                          }}
                        />
                      </label>
                      {s.logoUrl && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          style={{ color: 'var(--danger)', fontSize: 12 }}
                          onClick={() => {
                            update('logoUrl', undefined);
                            toast('Logo reset to default', 'info');
                          }}
                        >
                          Reset Default
                        </button>
                      )}
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, display: 'block' }}>
                      Logo updates instantly across Website Navbar, Footer, Sidebar, Estimates and Booking Passes.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Google Maps & Social Redirections */}
            <div style={{ marginTop: 24, paddingTop: 18, borderTop: '1px solid var(--border)' }}>
              <h3 style={{ fontSize: 14, fontWeight: 700, color: 'var(--primary)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                📍 Google Maps & Social Redirections
              </h3>
              <div className="form-grid">
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="label">📍 Google Maps Link (Redirection & Navigation)</label>
                    <a
                      href={s.googleMapsUrl || 'https://maps.app.goo.gl/cwP9HTnqTFzVPYDW8'}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 11.5, color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}
                    >
                      Test Map Link ↗
                    </a>
                  </div>
                  <input
                    type="url"
                    className="input"
                    value={s.googleMapsUrl || 'https://maps.app.goo.gl/cwP9HTnqTFzVPYDW8'}
                    onChange={(e) => update('googleMapsUrl', e.target.value)}
                    placeholder="https://maps.app.goo.gl/cwP9HTnqTFzVPYDW8"
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                    Used on Footer, Home Page, 3D Map, Booking Passes, and Directions buttons.
                  </span>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="label">📸 Instagram Account Handle</label>
                    <a
                      href={s.instagramUrl || 'https://www.instagram.com/shreebeauty.studio/'}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 11.5, color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}
                    >
                      Open Instagram ↗
                    </a>
                  </div>
                  <input
                    type="text"
                    className="input"
                    value={s.instagramHandle || '@shreebeauty.studio'}
                    onChange={(e) => {
                      const handle = e.target.value;
                      update('instagramHandle', handle);
                      const cleanHandle = handle.replace('@', '').trim();
                      if (cleanHandle) {
                        update('instagramUrl', `https://www.instagram.com/${cleanHandle}/`);
                      }
                    }}
                    placeholder="@shreebeauty.studio"
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                    Appears in footer, booking passes, WhatsApp and email templates.
                  </span>
                </div>

                {/* ── Live Instagram Feed / Auto-Sync Integration ── */}
                <div style={{
                  gridColumn: '1 / -1',
                  marginTop: 8,
                  padding: 16,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, rgba(234,186,56,0.06), rgba(188,24,136,0.06))',
                  border: '1px solid rgba(220,39,67,0.2)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 18 }}>📸</span>
                      <strong style={{ fontSize: 13.5, color: 'var(--foreground)' }}>Live Auto-Updating Instagram Feed</strong>
                    </div>
                    <span style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 99,
                      background: s.instagramWidgetId ? 'rgba(34,197,94,0.15)' : 'rgba(100,116,139,0.15)',
                      color: s.instagramWidgetId ? '#22c55e' : 'var(--muted)',
                      fontWeight: 700,
                    }}>
                      {s.instagramWidgetId ? '● Live Connected' : '○ Curated Default'}
                    </span>
                  </div>
                  
                  <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 14px', lineHeight: 1.5 }}>
                    Connect your real-time Instagram reels and posts to auto-sync directly onto your website homepage.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="label">Sync Method</label>
                      <select
                        className="input"
                        value={s.instagramWidgetType || 'auto'}
                        onChange={(e) => update('instagramWidgetType', e.target.value as any)}
                      >
                        <option value="auto">Behold.so (Easiest 1-Click Live Connect - Free)</option>
                        <option value="token">Direct Meta/Instagram Access Token (No 3rd Party)</option>
                        <option value="elfsight">Elfsight Widget</option>
                        <option value="custom">Custom Embed Code / Iframe</option>
                      </select>
                    </div>

                    {s.instagramWidgetType === 'token' && (
                      <>
                        <div className="form-group" style={{ margin: 0 }}>
                          <label className="label">Instagram Account ID</label>
                          <input
                            type="text"
                            className="input"
                            value={s.instagramAccountId || '17841408494357129'}
                            onChange={(e) => update('instagramAccountId', e.target.value.trim())}
                            placeholder="17841408494357129"
                          />
                        </div>
                        <div className="form-group" style={{ margin: 0, gridColumn: '1 / -1' }}>
                          <label className="label">Direct Meta/Instagram Access Token</label>
                          <input
                            type="password"
                            className="input"
                            value={s.instagramAccessToken || ''}
                            onChange={(e) => update('instagramAccessToken', e.target.value.trim())}
                            placeholder="EAA... or IGQVJ..."
                          />
                        </div>
                      </>
                    )}

                    {(s.instagramWidgetType === 'auto' || s.instagramWidgetType === 'behold' || s.instagramWidgetType === 'elfsight' || !s.instagramWidgetType) && (
                      <div className="form-group" style={{ margin: 0 }}>
                        <label className="label">
                          {s.instagramWidgetType === 'elfsight' ? 'Elfsight Widget App ID' : 'Behold Feed ID'}
                        </label>
                        <input
                          type="text"
                          className="input"
                          value={s.instagramWidgetId || ''}
                          onChange={(e) => update('instagramWidgetId', e.target.value.trim())}
                          placeholder={s.instagramWidgetType === 'elfsight' ? 'e.g. 1a2b3c4d-5e6f-...' : 'e.g. gD7gZ8xABC123'}
                        />
                      </div>
                    )}
                  </div>

                  {s.instagramWidgetType === 'custom' && (
                    <div className="form-group" style={{ marginTop: 12, marginBottom: 0 }}>
                      <label className="label">Custom HTML / Iframe Embed Code</label>
                      <textarea
                        className="input"
                        rows={3}
                        value={s.instagramEmbedCode || ''}
                        onChange={(e) => update('instagramEmbedCode', e.target.value)}
                        placeholder="<iframe src='...' or <script ...></script>"
                      />
                    </div>
                  )}

                  {/* Quick Setup Instructions */}
                  <div style={{
                    marginTop: 14,
                    padding: '10px 14px',
                    borderRadius: 8,
                    background: 'rgba(0,0,0,0.03)',
                    fontSize: 11.5,
                    color: 'var(--muted)',
                    lineHeight: 1.6,
                    border: '1px dashed rgba(0,0,0,0.1)',
                  }}>
                    💡 <strong>How to connect Instagram live:</strong>
                    <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                      <li>
                        <strong>Option 1 (1-Click Connect - Recommended):</strong> Go to <a href="https://behold.so" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontWeight: 700 }}>Behold.so ↗</a>, click <em>Connect Instagram</em> to link <code>@shreebeauty.studio</code>, copy your Feed ID and paste above.
                      </li>
                      <li>
                        <strong>Option 2 (Direct Meta API):</strong> Generate a User Token in <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', fontWeight: 700 }}>Meta for Developers ↗</a> → Instagram Basic Display API and paste the access token above.
                      </li>
                    </ul>
                  </div>
                </div>

                {/* ── Live Google Maps Reviews Auto-Sync ── */}
                <div style={{
                  gridColumn: '1 / -1',
                  marginTop: 12,
                  padding: 16,
                  borderRadius: 12,
                  background: 'linear-gradient(135deg, rgba(5,66,74,0.04), rgba(212,175,55,0.08))',
                  border: '1px solid rgba(212,175,55,0.3)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 18 }}>⭐</span>
                      <strong style={{ fontSize: 13.5, color: 'var(--foreground)' }}>Google Maps Live 5-Star Reviews Auto-Sync</strong>
                    </div>
                    <span style={{
                      fontSize: 11,
                      padding: '2px 8px',
                      borderRadius: 99,
                      background: s.googlePlacesApiKey ? 'rgba(34,197,94,0.15)' : 'rgba(212,175,55,0.15)',
                      color: s.googlePlacesApiKey ? '#22c55e' : '#b48608',
                      fontWeight: 700,
                    }}>
                      {s.googlePlacesApiKey ? '● Google Places API Connected' : '⭐ Verified Curated Cache Active'}
                    </span>
                  </div>

                  <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 14px', lineHeight: 1.5 }}>
                    Automatically fetch, filter and display latest 5-Star customer reviews, author photos, and real-time rating directly from Google Maps onto your homepage.
                  </p>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="label">Google Place ID</label>
                        <a
                          href="https://developers.google.com/maps/documentation/places/web-service/place-id"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}
                        >
                          Find Place ID ↗
                        </a>
                      </div>
                      <input
                        type="text"
                        className="input"
                        value={s.googlePlaceId || ''}
                        onChange={(e) => update('googlePlaceId', e.target.value)}
                        placeholder="ChIJ59f0fGfZ4DsR3k9uE3p2NQI"
                      />
                      <span style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
                        Your salon's unique Google Maps location identifier.
                      </span>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label className="label">Google Places API Key (Optional)</label>
                        <a
                          href="https://console.cloud.google.com/apis/credentials"
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}
                        >
                          Google Cloud Console ↗
                        </a>
                      </div>
                      <input
                        type="password"
                        className="input"
                        value={s.googlePlacesApiKey || ''}
                        onChange={(e) => update('googlePlacesApiKey', e.target.value)}
                        placeholder="AIzaSy..."
                      />
                      <span style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
                        API Key with Places API enabled for automated 24h background sync.
                      </span>
                    </div>

                    <div className="form-group" style={{ margin: 0 }}>
                      <label className="label">Minimum Rating Filter</label>
                      <select
                        className="input"
                        value={s.googleReviewsMinRating || 5}
                        onChange={(e) => update('googleReviewsMinRating', Number(e.target.value))}
                      >
                        <option value={5}>⭐⭐⭐⭐⭐ Only 5-Star Reviews (Recommended)</option>
                        <option value={4}>⭐⭐⭐⭐ 4-Star & Above Reviews</option>
                      </select>
                      <span style={{ fontSize: 11, color: 'var(--muted)', marginTop: 3 }}>
                        Only reviews meeting this rating will appear on the public site.
                      </span>
                    </div>
                  </div>

                  {/* Sync Test Button & Output */}
                  <div style={{ marginTop: 14, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                    <motion.button
                      type="button"
                      className="btn btn-sm btn-secondary"
                      onClick={handleTestGoogleReviews}
                      disabled={testingReviews}
                      whileTap={{ scale: 0.97 }}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <span>{testingReviews ? '⏳ Fetching from Google Maps...' : '🧪 Test & Preview Live Google Reviews'}</span>
                    </motion.button>

                    <a
                      href="/api/google-reviews"
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 11.5, color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}
                    >
                      View Live JSON Endpoint ↗
                    </a>
                  </div>

                  {testReviewsResult && (
                    <div style={{
                      marginTop: 10,
                      padding: '10px 14px',
                      borderRadius: 8,
                      background: testReviewsResult.success ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
                      border: `1px solid ${testReviewsResult.success ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
                      fontSize: 12,
                      color: testReviewsResult.success ? '#15803d' : '#b91c1c',
                      fontWeight: 600,
                    }}>
                      {testReviewsResult.msg}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Sidebar Navigation Order Tab */}
        {activeTab === 'sidebar' && (
          <motion.div key="sidebar" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2>🧭 Sidebar Navigation Order (મેનૂ ગોઠવણી)</h2>
                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  Arrange the left sidebar navigation items up and down. Click <b>▲ Up</b> / <b>▼ Down</b> buttons or drag and drop items to match your workflow.
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={handleResetNavOrder}
                  style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                >
                  <RotateCcw size={13} /> Reset to Default
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => handleSaveSettings('💾 Sidebar tab arrangement saved & synced successfully!')}
                  style={{ display: 'flex', alignItems: 'center', gap: 5 }}
                >
                  <Save size={13} /> Save Order
                </button>
              </div>
            </div>

            {/* Quick Arrangement Presets */}
            <div style={{
              background: 'rgba(5, 66, 74, 0.04)',
              border: '1px solid rgba(5, 66, 74, 0.12)',
              borderRadius: 12,
              padding: '12px 14px',
              marginBottom: 18,
            }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={14} color="#EABA38" />
                <span>Quick Arrangement Presets (ઝડપી રેડીમેડ ગોઠવણી):</span>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(DEFAULT_NAV_ORDER, 'Default Balanced')}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid var(--border)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: 'var(--foreground)',
                  }}
                >
                  Standard Default (ડિફોલ્ટ)
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(
                    ['billing', 'appointments', 'bridal', 'customers', 'whatsapp', 'dashboard', 'finance', 'inventory', 'purchases', 'services', 'reminders', 'reports', 'instagram', 'google-maps', 'settings'],
                    'Fast Counter POS Priority'
                  )}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: '#059669',
                  }}
                >
                  ⚡ Fast POS & Counter Billing First
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(
                    ['dashboard', 'finance', 'billing', 'appointments', 'reports', 'customers', 'bridal', 'purchases', 'inventory', 'services', 'reminders', 'whatsapp', 'instagram', 'google-maps', 'settings'],
                    'Owner Financials & Rojmel First'
                  )}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid rgba(217, 119, 6, 0.3)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: '#d97706',
                  }}
                >
                  💰 Owner Rojmel & Finance First
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyPreset(
                    ['dashboard', 'whatsapp', 'instagram', 'google-maps', 'appointments', 'bridal', 'customers', 'billing', 'finance', 'services', 'inventory', 'purchases', 'reminders', 'reports', 'settings'],
                    'Marketing & Social Growth First'
                  )}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    background: '#ffffff',
                    border: '1px solid rgba(124, 58, 237, 0.3)',
                    fontSize: 11.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    color: '#7c3aed',
                  }}
                >
                  🚀 WhatsApp & Instagram Growth First
                </button>
              </div>
            </div>

            {/* Main Content Layout: List on Left, Live Sidebar Preview on Right */}
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 260px', gap: 20, alignItems: 'start' }}>
              {/* Reorderable Items List */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {sortedNavItems.map((item, idx) => {
                  const Icon = item.icon;
                  const isFirst = idx === 0;
                  const isLast = idx === sortedNavItems.length - 1;
                  const isDragging = draggedTabIdx === idx;
                  const isOver = dragOverTabIdx === idx;

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => handleTabDragStart(idx)}
                      onDragOver={(e) => handleTabDragOver(e, idx)}
                      onDrop={() => handleTabDrop(idx)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: isOver
                          ? 'rgba(234, 186, 56, 0.12)'
                          : '#ffffff',
                        border: isOver
                          ? '2px dashed #EABA38'
                          : '1px solid var(--border)',
                        opacity: isDragging ? 0.35 : 1,
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                        transition: 'all 0.15s ease',
                        cursor: 'grab',
                        gap: 12,
                      }}
                    >
                      {/* Left: Drag Handle, Number Badge, Icon, Details */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                        <div style={{ color: 'var(--muted)', cursor: 'grab', display: 'flex', alignItems: 'center' }}>
                          <GripVertical size={16} />
                        </div>
                        <div
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            background: 'var(--bg)',
                            border: '1px solid var(--border)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 11,
                            fontWeight: 800,
                            color: 'var(--muted)',
                            flexShrink: 0,
                          }}
                        >
                          {idx + 1}
                        </div>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 8,
                            background: 'rgba(5, 66, 74, 0.08)',
                            color: 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={18} />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--foreground)' }}>
                              {item.label}
                            </span>
                            {item.gujarati && (
                              <span style={{ fontSize: 11.5, color: 'var(--muted)', fontWeight: 500 }}>
                                ({item.gujarati})
                              </span>
                            )}
                            <span
                              style={{
                                fontSize: 9.5,
                                fontWeight: 700,
                                padding: '2px 6px',
                                borderRadius: 4,
                                background: item.role === 'admin' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(16, 185, 129, 0.1)',
                                color: item.role === 'admin' ? '#ef4444' : '#10b981',
                              }}
                            >
                              {item.role === 'admin' ? 'Admin Only' : 'All Staff'}
                            </span>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {item.description}
                          </div>
                        </div>
                      </div>

                      {/* Right: Move Up / Down / Top / Bottom Buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => handleMoveTabToEdge(idx, 'top')}
                          className="btn-icon"
                          style={{
                            width: 28,
                            height: 28,
                            opacity: isFirst ? 0.3 : 1,
                            cursor: isFirst ? 'not-allowed' : 'pointer',
                          }}
                          title="Move to Very Top (સૌથી ઉપર લાવો)"
                        >
                          <ChevronsUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={isFirst}
                          onClick={() => handleMoveTab(idx, 'up')}
                          className="btn-icon"
                          style={{
                            width: 28,
                            height: 28,
                            background: isFirst ? 'transparent' : 'rgba(5, 66, 74, 0.08)',
                            color: isFirst ? 'var(--muted)' : 'var(--primary)',
                            opacity: isFirst ? 0.3 : 1,
                            cursor: isFirst ? 'not-allowed' : 'pointer',
                            fontWeight: 700,
                          }}
                          title={`Move ${item.label} Up (એક સ્ટેપ ઉપર)`}
                        >
                          <ArrowUp size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => handleMoveTab(idx, 'down')}
                          className="btn-icon"
                          style={{
                            width: 28,
                            height: 28,
                            background: isLast ? 'transparent' : 'rgba(5, 66, 74, 0.08)',
                            color: isLast ? 'var(--muted)' : 'var(--primary)',
                            opacity: isLast ? 0.3 : 1,
                            cursor: isLast ? 'not-allowed' : 'pointer',
                            fontWeight: 700,
                          }}
                          title={`Move ${item.label} Down (એક સ્ટેપ નીચે)`}
                        >
                          <ArrowDown size={14} />
                        </button>
                        <button
                          type="button"
                          disabled={isLast}
                          onClick={() => handleMoveTabToEdge(idx, 'bottom')}
                          className="btn-icon"
                          style={{
                            width: 28,
                            height: 28,
                            opacity: isLast ? 0.3 : 1,
                            cursor: isLast ? 'not-allowed' : 'pointer',
                          }}
                          title="Move to Very Bottom (સૌથી નીચે લાવો)"
                        >
                          <ChevronsDown size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Live Mini Sidebar Preview */}
              <div
                style={{
                  position: 'sticky',
                  top: 20,
                  background: 'var(--primary-dark, #032B30)',
                  borderRadius: 14,
                  padding: 12,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
                  border: '1px solid rgba(255,255,255,0.08)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 8, marginBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Eye size={13} color="#EABA38" />
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#EABA38', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                      Live Sidebar Preview
                    </span>
                  </div>
                  <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)' }}>
                    {sortedNavItems.length} Tabs
                  </span>
                </div>

                <div style={{ maxHeight: 420, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2, paddingRight: 2 }}>
                  {sortedNavItems.map((item, i) => {
                    const Icon = item.icon;
                    const isPreviewActive = i === 0;
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '5px 10px',
                          borderRadius: '0 6px 6px 0',
                          background: isPreviewActive ? 'rgba(234, 186, 56, 0.18)' : 'transparent',
                          borderLeft: isPreviewActive ? '3px solid #EABA38' : '3px solid transparent',
                          color: isPreviewActive ? '#ffffff' : 'rgba(255,255,255,0.7)',
                          fontSize: 11,
                          fontWeight: isPreviewActive ? 700 : 500,
                        }}
                      >
                        <Icon size={12} color={isPreviewActive ? '#EABA38' : 'rgba(255,255,255,0.5)'} />
                        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.label}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: 12, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <button
                    type="button"
                    onClick={() => handleSaveSettings('💾 Sidebar tab arrangement saved & synced successfully!')}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      padding: '8px 12px',
                      borderRadius: 8,
                      background: '#10b981',
                      color: '#ffffff',
                      border: 'none',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 2px 8px rgba(16, 185, 129, 0.35)',
                    }}
                  >
                    <Save size={13} /> Save Order Now
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Services & Pricing Tab */}
        {activeTab === 'services' && (
          <motion.div key="services" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <div>
                <h2>💄 Services & Menu Pricing</h2>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{(data?.services || []).length} services available</span>
              </div>
              <motion.button className="btn btn-primary btn-sm" onClick={() => openSvc()} whileTap={{ scale: 0.97 }}>
                <Plus size={13} /> Add Service
              </motion.button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Service Name</th>
                    <th>Price</th>
                    <th>Duration</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <motion.tbody variants={staggerContainer} initial="hidden" animate="visible">
                  {(data?.services || []).map((svc) => (
                    <motion.tr key={svc.id} variants={fadeSlideUp}>
                      <td style={{ fontWeight: 700 }}>{svc.name}</td>
                      <td style={{ fontWeight: 600, color: 'var(--teal)' }}>{money(svc.price)}</td>
                      <td>{svc.duration} minutes</td>
                      <td>
                        <div style={{ display: 'flex', gap: 5 }}>
                          <button className="btn-icon edit" onClick={() => openSvc(svc)} title="Edit"><Pencil size={13} /></button>
                          <button className="btn-icon danger" onClick={() => deleteSvc(svc.id)} title="Delete"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </motion.tbody>
              </table>
            </div>
          </motion.div>
        )}

        {/* Reminders Tab */}
        {activeTab === 'reminders' && (
          <motion.div key="reminders" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <h2>🔔 Reminder Timings & Automation</h2>
            </div>
            <div className="form-grid">
              <div className="form-group">
                <label className="label">Customer Reminder 1 (hours before)</label>
                <input
                  type="number" min="1" className="input" value={s.custR1}
                  onChange={(e) => update('custR1', Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="label">Customer Reminder 2 (hours before)</label>
                <input
                  type="number" min="1" className="input" value={s.custR2}
                  onChange={(e) => update('custR2', Number(e.target.value))}
                />
              </div>
              <div className="form-group">
                <label className="label">Staff Assigned Reminder (hours before)</label>
                <input
                  type="number" min="1" className="input" value={s.staffR}
                  onChange={(e) => update('staffR', Number(e.target.value))}
                />
              </div>
            </div>
          </motion.div>
        )}

        {/* Billing, Tax & Payments Tab */}
        {activeTab === 'billing' && (
          <motion.div key="billing" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* GST & Tax Configuration Card */}
            <div className="card" style={{ padding: 24 }}>
              <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2>🏛️ GST Tax Settings & Slabs (ડિફોલ્ટ GST સેટિંગ્સ)</h2>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                    Choose your salon&apos;s default GST rate and GSTIN. Pre-fills automatically across purchases, inventory products, and invoices.
                  </span>
                </div>
                <div>
                  <span style={{
                    fontSize: 12,
                    fontWeight: 800,
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: Number(s.defaultGstRate || 0) > 0 ? '#e6f7ef' : '#f1f5f9',
                    color: Number(s.defaultGstRate || 0) > 0 ? '#19734b' : '#475569',
                    border: `1px solid ${Number(s.defaultGstRate || 0) > 0 ? '#a3e635' : '#cbd5e1'}`,
                  }}>
                    {Number(s.defaultGstRate || 0) > 0
                      ? `🟢 Default GST: ${Number(s.defaultGstRate)}% Active`
                      : '⚪ 0% Tax Exempt / Composition'}
                  </span>
                </div>
              </div>

              {/* Preset Quick-Select Buttons */}
              <div style={{ marginBottom: 20 }}>
                <label className="label" style={{ fontWeight: 800, marginBottom: 8 }}>
                  Quick Select Default GST Slab (ડિફોલ્ટ GST સ્લેબ પસંદ કરો)
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                  {[
                    { rate: 0, title: '0% (Exempt)', desc: 'No tax / Composition' },
                    { rate: 5, title: '5% GST', desc: 'Basic essentials' },
                    { rate: 12, title: '12% GST', desc: 'Apparel & care items' },
                    { rate: 18, title: '18% GST', desc: 'Standard Salon (Most Used)' },
                    { rate: 28, title: '28% GST', desc: 'Luxury / Cosmetics' },
                  ].map((preset) => {
                    const isSelected = Number(s.defaultGstRate || 0) === preset.rate;
                    return (
                      <button
                        key={preset.rate}
                        type="button"
                        onClick={() => update('defaultGstRate', preset.rate)}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          padding: '12px 14px',
                          borderRadius: 10,
                          border: isSelected ? '2px solid var(--primary)' : '1px solid var(--border)',
                          background: isSelected ? 'var(--primary-subtle, rgba(235, 78, 142, 0.08))' : '#ffffff',
                          cursor: 'pointer',
                          textAlign: 'left',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 4 }}>
                          <span style={{ fontSize: 14, fontWeight: 800, color: isSelected ? 'var(--primary)' : '#1e293b' }}>
                            {preset.title}
                          </span>
                          {isSelected && <Check size={16} color="var(--primary)" />}
                        </div>
                        <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                          {preset.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Grid: Custom GST Rate & GSTIN */}
              <div className="form-grid">
                <div className="form-group">
                  <label className="label">Custom Default GST Rate % (કસ્ટમ ટકાવારી)</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="any"
                      className="input"
                      value={s.defaultGstRate !== undefined ? s.defaultGstRate : 0}
                      onChange={(e) => update('defaultGstRate', Math.max(0, Number(e.target.value)))}
                      placeholder="e.g. 18 or 0"
                      style={{ paddingRight: 36 }}
                    />
                    <span style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--muted)' }}>
                      %
                    </span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                    New purchase bills & inventory items will automatically adopt this GST percentage.
                  </span>
                </div>

                <div className="form-group">
                  <label className="label">Salon Business GSTIN Number (GST નંબર - Optional)</label>
                  <input
                    type="text"
                    className="input"
                    value={s.gstin || ''}
                    onChange={(e) => update('gstin', e.target.value.toUpperCase())}
                    placeholder="e.g. 24AAAAA0000A1Z5"
                    style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4 }}>
                    Prints on tax invoices, thermal customer slips, and supplier purchase audit logs.
                  </span>
                </div>
              </div>

              {/* Gujarati Explainer / Notice Banner */}
              <div style={{
                marginTop: 18,
                padding: '12px 16px',
                borderRadius: 10,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
              }}>
                <Receipt size={18} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
                <div style={{ fontSize: 12, color: '#334155', lineHeight: 1.55 }}>
                  <strong>💡 ગુજરાતી માર્ગદર્શિકા (Default GST Help):</strong>{' '}
                  અહીં તમે જે પણ GST રેટ સેટ કરશો (જેમ કે <strong>{Number(s.defaultGstRate || 0)}%</strong>), તે પર્ચેઝ બિલ (Purchases) અને નવી પ્રોડક્ટ બનાવતી વખતે આપોઆપ આવી જશે. જેથી તમારે વારંવાર GST પસંદ કરવાની જરૂર નહીં પડે.
                </div>
              </div>
            </div>

            {/* Invoice Printing & Payment Accounts Card */}
            <div className="card" style={{ padding: 24 }}>
              <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2>💳 Estimate Printing &amp; Payment Accounts</h2>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Add or remove payment options here — synced automatically across Billing, Appointments, Bridal, Customers, Purchases, Suppliers, Expenses &amp; Finance.
                  </span>
                </div>
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 800,
                    padding: '4px 12px',
                    borderRadius: 999,
                    background: '#ecfdf5',
                    color: '#047857',
                    border: '1px solid #a7f3d0',
                  }}
                >
                  {activePayments.length} Payment Option{activePayments.length === 1 ? '' : 's'} Active
                </span>
              </div>

              <div className="form-grid" style={{ marginBottom: 18 }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="label">Receipt Printer Format</label>
                  <select
                    className="input"
                    value={s.printer || '58'}
                    onChange={(e) => update('printer', e.target.value as 'both' | '80' | '58' | 'a4')}
                  >
                    <option value="58">2 Inch (58mm) Thermal Receipt Printer (Default Auto-Cut)</option>
                    <option value="80">3 Inch (80mm) Thermal Receipt Printer</option>
                    <option value="both">Both (A4 Full Sheet + Thermal)</option>
                    <option value="a4">A4 Full Page Only</option>
                  </select>
                </div>
              </div>

              {/* Payment Options Manager: Add & Remove */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 16,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 800, color: '#05424A' }}>
                      Payment Options (Add / Remove)
                    </div>
                    <div style={{ fontSize: 11.5, color: '#64748b' }}>
                      The first option ({activePayments[0]}) is used as the default pre-selected mode across forms.
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleResetPaymentOptions}
                    style={{ fontSize: 11.5, padding: '5px 10px' }}
                    title="Restore default payment options"
                  >
                    <RotateCcw size={12} /> Reset Defaults
                  </button>
                </div>

                {/* Add New Payment Option Input */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                  <input
                    type="text"
                    className="input"
                    style={{ flex: '1 1 240px', background: '#ffffff' }}
                    value={newPaymentOption}
                    onChange={(e) => setNewPaymentOption(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddPaymentOption();
                      }
                    }}
                    placeholder="Enter new payment option (e.g. Paytm UPI, Kotak Bank, Razorpay, Cheque)…"
                  />
                  <motion.button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleAddPaymentOption()}
                    whileTap={{ scale: 0.97 }}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    <Plus size={15} /> Add Payment Option
                  </motion.button>
                </div>

                {/* Active Payment Options List */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
                  {activePayments.map((opt, idx) => {
                    const isDefault = idx === 0;
                    const canRemove = activePayments.length > 1;
                    return (
                      <div
                        key={opt}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '7px 10px 7px 12px',
                          borderRadius: 10,
                          background: '#ffffff',
                          border: isDefault ? '1.5px solid #05424A' : '1px solid #cbd5e1',
                          boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
                        }}
                      >
                        <span style={{ fontSize: 15 }}>{getPaymentOptionIcon(opt)}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#0f172a' }}>{opt}</span>

                        {isDefault ? (
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: 99,
                              background: '#05424A',
                              color: '#ffffff',
                            }}
                          >
                            Default
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultPaymentOption(idx)}
                            style={{
                              fontSize: 10.5,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 6,
                              border: '1px solid #cbd5e1',
                              background: '#f8fafc',
                              color: '#475569',
                              cursor: 'pointer',
                            }}
                            title={`Make ${opt} the default payment mode`}
                          >
                            Set Default
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleRemovePaymentOption(opt)}
                          disabled={!canRemove}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            border: 'none',
                            background: canRemove ? '#fef2f2' : '#f1f5f9',
                            color: canRemove ? '#dc2626' : '#cbd5e1',
                            cursor: canRemove ? 'pointer' : 'not-allowed',
                            padding: 0,
                          }}
                          title={canRemove ? `Remove ${opt}` : 'At least 1 payment option is required'}
                          aria-label={`Remove ${opt}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Quick-Add Presets for remaining common modes */}
                {PRESET_PAYMENT_OPTIONS.some(
                  (preset) => !activePayments.some((a) => a.toLowerCase() === preset.toLowerCase())
                ) && (
                  <div style={{ paddingTop: 10, borderTop: '1px dashed #cbd5e1' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                      ⚡ Quick Add Popular Payment Options:
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {PRESET_PAYMENT_OPTIONS.filter(
                        (preset) => !activePayments.some((a) => a.toLowerCase() === preset.toLowerCase())
                      ).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleAddPaymentOption(preset)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            padding: '4px 10px',
                            borderRadius: 8,
                            border: '1px dashed #94a3b8',
                            background: '#ffffff',
                            color: '#05424A',
                            fontSize: 11.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          <Plus size={11} /> {getPaymentOptionIcon(preset)} {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* Loyalty Scheme & Rewards Tab */}
        {activeTab === 'loyalty' && (
          <motion.div key="loyalty" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2>🌟 Customer Loyalty Points & Reward Scheme</h2>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>Turn regular clients into repeat lifetime customers with points on every visit</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  fontSize: 12,
                  fontWeight: 800,
                  padding: '4px 12px',
                  borderRadius: 999,
                  background: s.loyaltyEnabled !== false ? '#dcfce7' : '#fee2e2',
                  color: s.loyaltyEnabled !== false ? '#15803d' : '#b91c1c',
                  border: `1px solid ${s.loyaltyEnabled !== false ? '#86efac' : '#fecaca'}`,
                }}>
                  {s.loyaltyEnabled !== false ? '🟢 LOYALTY SCHEME ACTIVE (ON)' : '🔴 LOYALTY SCHEME DISABLED (OFF)'}
                </span>
              </div>
            </div>

            {/* Master ON / OFF Switch Banner */}
            <div style={{
              background: s.loyaltyEnabled !== false
                ? 'linear-gradient(135deg, #fefce8, #fffbeb)'
                : '#f8fafc',
              border: `2px solid ${s.loyaltyEnabled !== false ? '#fde047' : 'var(--border)'}`,
              borderRadius: 14,
              padding: 20,
              marginBottom: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              boxShadow: s.loyaltyEnabled !== false ? '0 4px 20px rgba(234, 179, 8, 0.12)' : 'none',
            }}>
              <div style={{ flex: 1, minWidth: 260 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <Sparkles size={22} color={s.loyaltyEnabled !== false ? '#ca8a04' : 'var(--muted)'} />
                  <span style={{ fontSize: 16, fontWeight: 800, color: s.loyaltyEnabled !== false ? '#854d0e' : 'var(--text)' }}>
                    Master Loyalty Scheme Switch
                  </span>
                </div>
                <p style={{ fontSize: 12.5, color: s.loyaltyEnabled !== false ? '#a16207' : 'var(--muted)', margin: 0 }}>
                  {s.loyaltyEnabled !== false
                    ? 'Loyalty Points calculation, earning on POS bills, customer points ledger, and bill discounts are currently ACTIVE.'
                    : 'Loyalty Points system is turned OFF. Customers will not earn or redeem points during billing.'}
                </p>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {/* Big Visual Toggle Button */}
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = s.loyaltyEnabled === false;
                    update('loyaltyEnabled', nextVal);
                    toast(nextVal ? '🌟 Loyalty Scheme turned ON!' : '⏸️ Loyalty Scheme turned OFF!', nextVal ? 'success' : 'info');
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '11px 20px',
                    borderRadius: 999,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 800,
                    background: s.loyaltyEnabled !== false ? 'linear-gradient(135deg, #16a34a, #15803d)' : '#64748b',
                    color: '#ffffff',
                    boxShadow: s.loyaltyEnabled !== false ? '0 4px 14px rgba(22, 163, 74, 0.35)' : 'none',
                    transition: 'all 0.2s ease',
                  }}
                >
                  <span style={{
                    display: 'inline-block',
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    background: '#ffffff',
                    boxShadow: '0 0 8px rgba(255,255,255,0.8)'
                  }} />
                  {s.loyaltyEnabled !== false ? 'LOYALTY IS ON (Click to Turn OFF)' : 'LOYALTY IS OFF (Click to Turn ON)'}
                </button>
              </div>
            </div>

            {/* Config Fields (disabled or dimmed if turned off) */}
            <div style={{
              opacity: s.loyaltyEnabled !== false ? 1 : 0.5,
              pointerEvents: s.loyaltyEnabled !== false ? 'auto' : 'none',
              transition: 'opacity 0.2s ease',
            }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--text)', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                ⚙️ Points Earning & Redemption Calculation Rules
              </h3>

              <div className="form-grid" style={{ marginBottom: 16 }}>
                <div className="form-group">
                  <label className="label">
                    💰 Points Earning Rate (₹ Spent per 1 Point)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="number"
                      min={1}
                      className="input"
                      value={s.loyaltyEarnRate || 100}
                      onChange={(e) => update('loyaltyEarnRate', Math.max(1, Number(e.target.value)))}
                      placeholder="100"
                      style={{ paddingLeft: 28 }}
                    />
                    <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--muted)' }}>₹</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, display: 'block' }}>
                    Example: If set to ₹100, a bill of ₹1,500 gives the customer <b>15 Points</b>.
                  </span>
                </div>

                <div className="form-group">
                  <label className="label">
                    🎁 Points Redemption Rate (Points required for ₹1 Discount)
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="number"
                      min={1}
                      className="input"
                      value={s.loyaltyRedeemRate || 10}
                      onChange={(e) => update('loyaltyRedeemRate', Math.max(1, Number(e.target.value)))}
                      placeholder="10"
                      style={{ paddingRight: 60 }}
                    />
                    <span style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', fontWeight: 700, color: 'var(--muted)', fontSize: 12 }}>pts = ₹1</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, display: 'block' }}>
                    Example: If set to 10 pts = ₹1, then 100 points give ₹10 discount (500 pts = ₹50 OFF).
                  </span>
                </div>

                <div className="form-group">
                  <label className="label">
                    🔒 Minimum Points Required to Redeem
                  </label>
                  <input
                    type="number"
                    min={0}
                    className="input"
                    value={s.loyaltyMinRedeem !== undefined ? s.loyaltyMinRedeem : 50}
                    onChange={(e) => update('loyaltyMinRedeem', Math.max(0, Number(e.target.value)))}
                    placeholder="50"
                  />
                  <span style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 4, display: 'block' }}>
                    Customer must have at least this many points to apply discount at checkout.
                  </span>
                </div>
              </div>

              {/* Digital Wallet Toggle */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: 16,
                marginTop: 8,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13.5, color: 'var(--text)', marginBottom: 2 }}>
                      💳 Customer Prepaid / Store Wallet Balance
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      Allow customers to maintain advance wallet balance and pay directly from wallet at checkout.
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={s.walletEnabled !== false}
                      onChange={(e) => update('walletEnabled', e.target.checked)}
                      style={{ width: 18, height: 18, accentColor: 'var(--teal)' }}
                    />
                    <span>{s.walletEnabled !== false ? 'Wallet ON' : 'Wallet OFF'}</span>
                  </label>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* WhatsApp Webhook & Web Settings Tab */}
        {activeTab === 'whatsapp' && (
          <motion.div key="whatsapp" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>📱 WhatsApp Web, Client Messaging & Webhook</h2>
              <Link href="/admin/whatsapp" className="btn btn-primary btn-sm" style={{ textDecoration: 'none', background: '#25D366', color: '#053320', border: 'none', fontWeight: 800 }}>
                Open WhatsApp Hub 🚀
              </Link>
            </div>
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 16 }}>
              Configure your WhatsApp Web preferences, Google review link, and Meta Cloud API webhook.
            </p>

            <div style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
              <div className="form-grid">
                <div className="form-group">
                  <label className="label">Default WhatsApp Dispatch Engine</label>
                  <div style={{ padding: '9px 12px', background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 8, fontSize: 13, fontWeight: 800, color: '#166534' }}>
                    🟢 Meta WhatsApp Cloud API — Direct Background Dispatch (No Popups / No WA Web)
                  </div>
                </div>
                <div className="form-group">
                  <label className="label">Google Review / Feedback URL</label>
                  <input
                    type="url"
                    className="input"
                    placeholder="https://g.page/r/your-salon/review"
                    value={s.googleReviewLink || ''}
                    onChange={(e) => update('googleReviewLink', e.target.value)}
                  />
                </div>
              </div>

              {/* Meta WhatsApp Cloud API Section for Auto PDF Send */}
              <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 10, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#166534' }}>
                    ⚡ Meta WhatsApp Cloud API (Automatic PDF Dispatch)
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={s.autoSendPdfWhatsApp !== false}
                      onChange={(e) => update('autoSendPdfWhatsApp', e.target.checked)}
                    />
                    Auto-Send PDF on Bill Save
                  </label>
                </div>
                <p style={{ fontSize: 12, color: '#15803d', margin: '0 0 14px' }}>
                  Enter your Meta WhatsApp Cloud API credentials to automatically send official PDF bills directly to customers on WhatsApp with zero clicks.
                </p>
                <div className="form-grid">
                  <div className="form-group">
                    <label className="label">WhatsApp Phone Number ID (from Meta Dashboard)</label>
                    <input
                      type="text"
                      className="input"
                      placeholder="e.g. 104829384950291"
                      value={s.whatsappPhoneId || ''}
                      onChange={(e) => update('whatsappPhoneId', e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="label">Meta Cloud API Permanent Access Token</label>
                    <input
                      type="password"
                      className="input"
                      placeholder="EAAG..."
                      value={s.whatsappAccessToken || ''}
                      onChange={(e) => update('whatsappAccessToken', e.target.value)}
                    />
                  </div>
                </div>

                {/* Connection Status Checker */}
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <label className="label" style={{ color: '#166534', margin: 0, fontWeight: 800 }}>
                        🔍 Check Meta Cloud API Connection
                      </label>
                      <p style={{ fontSize: 11.5, color: '#15803d', margin: '2px 0 0' }}>
                        Verifies your Phone Number ID and Permanent Access Token with Meta Graph API in real-time.
                      </p>
                    </div>
                    <motion.button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleCheckStatus}
                      disabled={checkingStatus}
                      whileTap={{ scale: 0.97 }}
                      style={{ background: '#ffffff', borderColor: '#16a34a', color: '#166534', fontWeight: 700 }}
                    >
                      {checkingStatus ? (
                        <>
                          <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                          Verifying…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={14} /> Verify Meta Connection
                        </>
                      )}
                    </motion.button>
                  </div>

                  {statusResult && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 600,
                        background: statusResult.connected ? '#dcfce7' : '#fef2f2',
                        color: statusResult.connected ? '#166534' : '#b91c1c',
                        border: `1px solid ${statusResult.connected ? '#86efac' : '#fecaca'}`,
                      }}
                    >
                      {statusResult.msg}
                    </div>
                  )}
                </div>

                {/* Live Test WhatsApp Message Dispatcher */}
                <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid #bbf7d0' }}>
                  <label className="label" style={{ color: '#166534', marginBottom: 4 }}>
                    📱 Test WhatsApp API Dispatch (Send Live Test Message)
                  </label>
                  <p style={{ fontSize: 11.5, color: '#15803d', margin: '0 0 8px' }}>
                    Send a real test message to your personal WhatsApp number to verify API connectivity.
                  </p>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <input
                      type="tel"
                      className="input"
                      placeholder="Enter 10-digit mobile (e.g. 98241 83769)"
                      value={testWaMobile}
                      onChange={(e) => setTestWaMobile(e.target.value)}
                      style={{ maxWidth: 280 }}
                    />
                    <motion.button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleTestWhatsApp}
                      disabled={testingWa}
                      whileTap={{ scale: 0.97 }}
                      style={{ background: '#16a34a', borderColor: '#16a34a' }}
                    >
                      {testingWa ? (
                        <>
                          <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                          Sending…
                        </>
                      ) : (
                        <>
                          <Send size={14} /> Send Test WhatsApp Message
                        </>
                      )}
                    </motion.button>
                  </div>

                  {testWaResult && (
                    <div
                      style={{
                        marginTop: 10,
                        padding: '8px 12px',
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        background: testWaResult.success ? '#dcfce7' : '#fef2f2',
                        color: testWaResult.success ? '#166534' : '#b91c1c',
                        border: `1px solid ${testWaResult.success ? '#86efac' : '#fecaca'}`,
                      }}
                    >
                      {testWaResult.msg}
                    </div>
                  )}
                </div>
              </div>

              {/* Automated Customer Milestone Wishes (Birthday, Sagai, Wedding) */}
              <div style={{ background: '#fffbeb', border: '1.5px solid #fde68a', borderRadius: 10, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#92400e', display: 'flex', alignItems: 'center', gap: 6 }}>
                    🎉 Automated Customer Milestone Wishes (Auto-Wish on Exact Date)
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, cursor: 'pointer', color: '#92400e' }}>
                    <input
                      type="checkbox"
                      checked={s.autoWishMilestones !== false}
                      onChange={(e) => update('autoWishMilestones', e.target.checked)}
                    />
                    Enable Auto-Wishing System
                  </label>
                </div>
                <p style={{ fontSize: 12, color: '#b45309', margin: '0 0 14px' }}>
                  Automatically wish your customers on their 🎂 <b>Birthday</b>, 💍 <b>Sagai / Engagement Anniversary</b>, and 👰 <b>Wedding Anniversary</b> via WhatsApp.
                </p>

                <div className="form-grid">
                  <div className="form-group">
                    <label className="label">🎂 Birthday Treat / Discount Offer (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="input"
                      value={s.birthdayWishDiscount !== undefined ? s.birthdayWishDiscount : 15}
                      onChange={(e) => update('birthdayWishDiscount', Number(e.target.value))}
                      placeholder="e.g. 15 for 15% OFF"
                    />
                  </div>
                  <div className="form-group" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                    <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', paddingBottom: 8 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#92400e' }}>
                        <input
                          type="checkbox"
                          checked={s.autoWishBirthdays !== false}
                          onChange={(e) => update('autoWishBirthdays', e.target.checked)}
                        />
                        🎂 Wish Birthdays
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#0369a1' }}>
                        <input
                          type="checkbox"
                          checked={s.autoWishSagai !== false}
                          onChange={(e) => update('autoWishSagai', e.target.checked)}
                        />
                        💍 Wish Sagai
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, cursor: 'pointer', color: '#9d174d' }}>
                        <input
                          type="checkbox"
                          checked={s.autoWishAnniversaries !== false}
                          onChange={(e) => update('autoWishAnniversaries', e.target.checked)}
                        />
                        👰 Wish Wedding Anniv.
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="form-group">
                <label className="label">Webhook Callback URL (for Meta App Dashboard)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="input"
                    readOnly
                    value={typeof window !== 'undefined' ? `${window.location.origin}/api/whatsapp/webhook` : '/api/whatsapp/webhook'}
                    style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                  />
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      const url = typeof window !== 'undefined' ? `${window.location.origin}/api/whatsapp/webhook` : '/api/whatsapp/webhook';
                      navigator.clipboard.writeText(url);
                      toast('Webhook URL copied!');
                    }}
                  >
                    <Copy size={14} /> Copy
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="label">Verify Token (hub.verify_token)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="input"
                    readOnly
                    value="shree_beauty_webhook_token_2026"
                    style={{ fontFamily: 'monospace', fontSize: 12.5 }}
                  />
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      navigator.clipboard.writeText('shree_beauty_webhook_token_2026');
                      toast('Verify Token copied!');
                    }}
                  >
                    <Copy size={14} /> Copy
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Domain Email (Resend) Tab */}
        {activeTab === 'email' && (
          <motion.div key="email" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <Mail size={22} color="#05424A" /> ✉️ Domain Email Service (shreebeauty.studio)
                  </h2>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    Automated client appointment confirmations, official digital invoices, and marketing dispatches via Resend
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      background: '#dcfce7',
                      color: '#166534',
                      border: '1px solid #86efac',
                      borderRadius: 99,
                      padding: '4px 12px',
                      fontSize: 12,
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
                    Live Domain: shreebeauty.studio
                  </span>
                </div>
              </div>
            </div>

            {/* Role-based Senders Grid */}
            <div style={{ background: '#FAF9F6', border: '1.5px solid #E2E8F0', borderRadius: 14, padding: 20, marginBottom: 22 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 15, fontWeight: 700, color: '#05424A' }}>
                🏷️ Official Role-Based Sender Addresses
              </h3>
              <p style={{ margin: '0 0 16px', fontSize: 12.5, color: '#64748B' }}>
                Each communication type is automatically delivered from its designated professional sender address on your verified domain:
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14 }}>
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Appointments &amp; Bookings
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#05424A', marginTop: 4 }}>
                    appointments@shreebeauty.studio
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Booking confirmations, calendar reminders &amp; schedule updates.
                  </div>
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Billing &amp; Estimates
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#05424A', marginTop: 4 }}>
                    billing@shreebeauty.studio
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Official digital receipts, estimate copies &amp; payment notifications.
                  </div>
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#D4AF37', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Client Inquiries &amp; Offers
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#05424A', marginTop: 4 }}>
                    contact@shreebeauty.studio
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    Promotional campaigns, festive invitations &amp; birthday wishes.
                  </div>
                </div>

                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 10, padding: 14 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#16a34a', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Central Reply-To Mailbox
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#05424A', marginTop: 4 }}>
                    shreebeauty.studio22@gmail.com
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 4 }}>
                    All customer email replies are forwarded directly to your personal Gmail.
                  </div>
                </div>
              </div>
            </div>

            {/* Automated Dispatch Settings */}
            <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 20, marginBottom: 22 }}>
              <h3 style={{ margin: '0 0 14px', fontSize: 15, fontWeight: 700, color: '#05424A' }}>
                ⚙️ Automated Email Triggers
              </h3>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={s.emailConfirmationsEnabled !== false}
                    onChange={(e) => update('emailConfirmationsEnabled', e.target.checked)}
                  />
                  <span>
                    📩 <strong>Instant Appointment Confirmations:</strong> Automatically email booking passes to customers when they book online.
                  </span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={s.emailNotificationsEnabled !== false}
                    onChange={(e) => update('emailNotificationsEnabled', e.target.checked)}
                  />
                  <span>
                    🧾 <strong>One-Click Digital Estimates:</strong> Enable emailing official estimates directly from the Admin Checkout modal.
                  </span>
                </label>

                <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontSize: 13.5, fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={s.emailWishesEnabled !== false}
                    onChange={(e) => update('emailWishesEnabled', e.target.checked)}
                  />
                  <span>
                    🎉 <strong>Milestone Greetings &amp; Offers:</strong> Enable dispatching personalized celebratory emails for birthdays &amp; anniversaries.
                  </span>
                </label>
              </div>
            </div>

            {/* Live Test Email Dispatcher */}
            <div style={{ background: '#FAF9F6', border: '1.5px solid #D4AF37', borderRadius: 14, padding: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <Sparkles size={18} color="#D4AF37" />
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: '#05424A' }}>
                  🧪 Test Live Email Dispatch (Send Test to Any Inbox)
                </h3>
              </div>
              <p style={{ margin: '0 0 14px', fontSize: 12.5, color: '#64748B' }}>
                Verify live email delivery from <strong>shreebeauty.studio</strong> directly to your personal email address.
              </p>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="email"
                  className="input"
                  placeholder="Enter recipient email (e.g. yourname@gmail.com)"
                  value={testEmailAddress}
                  onChange={(e) => setTestEmailAddress(e.target.value)}
                  style={{ minWidth: 260, flex: 1 }}
                />

                <select
                  className="input"
                  value={testEmailType}
                  onChange={(e) => setTestEmailType(e.target.value as any)}
                  style={{ width: 'auto' }}
                >
                  <option value="appointment">Test from appointments@shreebeauty.studio</option>
                  <option value="invoice">Test from billing@shreebeauty.studio</option>
                  <option value="contact">Test from contact@shreebeauty.studio</option>
                </select>

                <motion.button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleTestEmail}
                  disabled={testingEmail}
                  whileTap={{ scale: 0.97 }}
                  style={{ background: '#05424A', borderColor: '#05424A' }}
                >
                  {testingEmail ? (
                    <>
                      <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                      Dispatching…
                    </>
                  ) : (
                    <>
                      <Send size={14} /> Send Test Email
                    </>
                  )}
                </motion.button>
              </div>

              {testEmailResult && (
                <div
                  style={{
                    marginTop: 12,
                    padding: '10px 14px',
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: testEmailResult.success ? '#dcfce7' : '#fef2f2',
                    color: testEmailResult.success ? '#166534' : '#b91c1c',
                    border: `1px solid ${testEmailResult.success ? '#86efac' : '#fecaca'}`,
                  }}
                >
                  {testEmailResult.msg}
                </div>
              )}
            </div>
          </motion.div>
        )}


        {/* Google Calendar Cloud Auto-Sync Tab */}
        {activeTab === 'calendar' && (
          <motion.div key="calendar" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
                    <Calendar size={22} color="#0284c7" /> 📅 Google Calendar API &amp; Cloud Auto-Sync
                  </h2>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    ગુગલ કેલેન્ડરમાં બધી નવી અપોઇન્ટમેન્ટ્સ અને બ્રાઇડલ બુકિંગ ઓટોમેટિક સેવ કરો (Direct Cloud API / Webhook Integration)
                  </div>
                </div>
                <label className="toggle-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 700, fontSize: 13 }}>
                  <input
                    type="checkbox"
                    checked={s.googleCalendarEnabled !== false}
                    onChange={(e) => update('googleCalendarEnabled', e.target.checked)}
                  />
                  <span>Cloud Auto-Sync Active</span>
                </label>
              </div>
            </div>

            {/* Unified Google Calendar Card */}
            <div style={{ background: '#f0f9ff', border: '1.5px solid #bae6fd', borderRadius: 14, padding: 20, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Calendar size={18} color="#0284c7" /> 📅 Google Calendar Auto-Save &amp; Reminders (એક જ સરળ સેટિંગ)
                  </h3>
                  <div style={{ fontSize: 12.5, color: '#0369a1', marginTop: 4 }}>
                    બધી નવી અપોઇન્ટમેન્ટ્સ અને બ્રાઇડલ બુકિંગ્સ ૧-ક્લિકમાં ગૂગલ કેલેન્ડરમાં સેવ કરો અને ઓટોમેટિક રિમાઇન્ડર મેળવો
                  </div>
                </div>
                <span style={{ fontSize: 11, fontWeight: 800, color: '#0369a1', background: '#e0f2fe', padding: '4px 10px', borderRadius: 99, border: '1px solid #bae6fd' }}>
                  ⚡ 100% Direct Google Calendar Sync
                </span>
              </div>

              {/* Owner / Multi-Account Gmail */}
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="label" style={{ fontWeight: 700, fontSize: 12.5, color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span>Google Account / Gmail Addresses (Multi-Account Supported) *</span>
                  <span style={{ fontSize: 11, color: '#0284c7', fontWeight: 600 }}>Comma (,) થી અલગ કરો</span>
                </label>
                <input
                  type="text"
                  className="input"
                  placeholder="e.g. bhalanisandip@gmail.com, staff@gmail.com, studio@gmail.com"
                  value={s.googleCalendarOwnerEmail || ''}
                  onChange={(e) => update('googleCalendarOwnerEmail', e.target.value)}
                  style={{ background: '#fff', fontSize: 13, fontWeight: 600 }}
                />
                <span style={{ fontSize: 11.5, color: '#64748b', marginTop: 4, display: 'block' }}>
                  👥 <b>Multi-Account:</b> તમે એક કરતાં વધુ Gmail/Google Calendar emails અલ્પવિરામ (,) થી ઉમેરી શકો છો. બધી અપોઇન્ટમેન્ટ્સ આ બધા જ Google Accounts માં ઓટોમેટિક સિંક થશે.
                </span>

                {/* 💾 Prominent Save Button for Google Calendar Settings */}
                <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <motion.button
                    type="button"
                    onClick={() => handleSaveSettings('💾 Google Calendar એકાઉન્ટ્સ અને સેટિંગ્સ સફળતાપૂર્વક સેવ થઈ ગયા! (Saved & Synced)')}
                    disabled={savingSettings}
                    whileTap={{ scale: 0.96 }}
                    style={{
                      background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '11px 22px',
                      borderRadius: 10,
                      fontSize: 13.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      boxShadow: '0 4px 14px rgba(2,132,199,0.35)',
                    }}
                  >
                    {savingSettings ? (
                      <>
                        <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> સેવ થઈ રહ્યું છે…
                      </>
                    ) : (
                      <>
                        <Save size={16} /> 💾 Save Google Calendar Settings (સેટિંગ્સ સેવ કરો)
                      </>
                    )}
                  </motion.button>

                  {savedBadge && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      style={{
                        background: '#dcfce7',
                        color: '#15803d',
                        border: '1.5px solid #86efac',
                        padding: '8px 14px',
                        borderRadius: 8,
                        fontSize: 12.5,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 2px 8px rgba(34,197,94,0.15)',
                      }}
                    >
                      <CheckCircle2 size={16} color="#16a34a" /> સેવ થઈ ગયું! (Saved Permanently)
                    </motion.span>
                  )}
                </div>
              </div>

              {/* Features List */}
              <div style={{ background: '#ffffff', border: '1px solid #bae6fd', borderRadius: 10, padding: 14, marginBottom: 16 }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#0369a1', marginBottom: 8 }}>
                  ✨ આ સેટિંગથી શું સુવિધા મળશે:
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12, color: '#334155', lineHeight: 1.7 }}>
                  <li><b>ડાયરેક્ટ ૧-ક્લિક સેવ</b>: Appointment અને Bridal Booking માં સીધું <b>&quot;📅 Save to Google Calendar&quot;</b> બટન મળશે.</li>
                  <li><b>ઓટોમેટિક રિમાઇન્ડર</b>: નીચે સેટ કરેલા ટાઈમિંગ મુજબ તમારા ફોન અને ડેસ્કટોપ ગૂગલ કેલેન્ડરમાં ઓટો-નોટિફિકેશન આવશે.</li>
                  <li><b>WhatsApp લિંક</b>: ગ્રાહક અને સ્ટાફને મોકલાતા WhatsApp કન્ફર્મેશન મેસેજમાં ગૂગલ કેલેન્ડર લિંક ઓટોમેટિક સામેલ રહેશે.</li>
                </ul>
              </div>

              {/* Notification & Auto-Reminder Timing Customization */}
              <div style={{ background: '#ffffff', border: '1.5px solid #bae6fd', borderRadius: 12, padding: 16, marginBottom: 16 }}>
                {(() => {
                  const r1 = s.calendarApptReminderMinutes1 !== undefined ? s.calendarApptReminderMinutes1 : 60;
                  const r2 = s.calendarApptReminderMinutes2 !== undefined ? s.calendarApptReminderMinutes2 : 1440;
                  const br1 = s.calendarBridalReminderMinutes1 !== undefined ? s.calendarBridalReminderMinutes1 : 1440;
                  const br2 = s.calendarBridalReminderMinutes2 !== undefined ? s.calendarBridalReminderMinutes2 : 120;
                  const areAllRemindersOff = r1 === 0 && r2 === 0 && br1 === 0 && br2 === 0 && s.calendarEmailReminderEnabled === false;

                  const handleToggleAllReminders = () => {
                    if (areAllRemindersOff) {
                      // Turn back ON to smart defaults
                      update('calendarApptReminderMinutes1', 60);
                      update('calendarApptReminderMinutes2', 1440);
                      update('calendarBridalReminderMinutes1', 1440);
                      update('calendarBridalReminderMinutes2', 120);
                      update('calendarEmailReminderEnabled', true);
                      toast('🔔 Google Calendar રિમાઇન્ડર ચાલુ કર્યા (Default Timings Restored)!', 'success');
                    } else {
                      // Turn completely OFF
                      update('calendarApptReminderMinutes1', 0);
                      update('calendarApptReminderMinutes2', 0);
                      update('calendarBridalReminderMinutes1', 0);
                      update('calendarBridalReminderMinutes2', 0);
                      update('calendarEmailReminderEnabled', false);
                      toast('🔕 બધા Google Calendar રિમાઇન્ડર સંપૂર્ણપણે બંધ (OFF) કરી દીધા છે!', 'info');
                    }
                  };

                  return (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 800, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 7 }}>
                          <Bell size={16} color="#0284c7" /> 🔔 Notification &amp; Auto-Reminder Timings (રિમાઇન્ડર કંટ્રોલ)
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 800,
                              color: areAllRemindersOff ? '#991b1b' : '#0369a1',
                              background: areAllRemindersOff ? '#fee2e2' : '#e0f2fe',
                              padding: '3px 8px',
                              borderRadius: 6,
                              border: `1px solid ${areAllRemindersOff ? '#fca5a5' : '#bae6fd'}`,
                            }}
                          >
                            {areAllRemindersOff ? '🔕 રિમાઇન્ડર બંધ છે (OFF)' : '🔔 રિમાઇન્ડર ચાલુ છે (Active)'}
                          </span>
                          <motion.button
                            type="button"
                            onClick={handleToggleAllReminders}
                            whileTap={{ scale: 0.96 }}
                            style={{
                              fontSize: 11.5,
                              fontWeight: 800,
                              padding: '5px 12px',
                              borderRadius: 8,
                              border: areAllRemindersOff ? '1.5px solid #16a34a' : '1.5px solid #ef4444',
                              background: areAllRemindersOff ? '#dcfce7' : '#fef2f2',
                              color: areAllRemindersOff ? '#15803d' : '#dc2626',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 6,
                              boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
                            }}
                          >
                            {areAllRemindersOff ? (
                              <>
                                <Bell size={13} color="#15803d" /> 🔔 બધા રિમાઇન્ડર ચાલુ કરો (Turn ON)
                              </>
                            ) : (
                              <>
                                <span>🔕</span> બધા રિમાઇન્ડર બંધ કરો (Turn OFF)
                              </>
                            )}
                          </motion.button>
                        </div>
                      </div>

                      <div style={{ fontSize: 12, color: '#475569', marginBottom: 14, lineHeight: 1.5 }}>
                        અપોઇન્ટમેન્ટ અને બ્રાઇડલ બુકિંગના કેટલા સમય પહેલા Google Calendar નોટિફિકેશન રિમાઇન્ડર આવવું જોઈએ તે પસંદ કરો (અથવા ઉપરના બટનથી બધા રિમાઇન્ડર ૧-ક્લિકમાં બંધ કરો):
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 14, marginBottom: 14 }}>
                        {/* Appointment Reminders */}
                        <div style={{ background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 10, padding: 14 }}>
                          <div style={{ fontWeight: 800, fontSize: 13, color: '#0f172a', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                            💅 Regular Appointment Reminders
                          </div>
                          
                          <div className="form-group" style={{ marginBottom: 10 }}>
                            <label className="label" style={{ fontSize: 11.5, fontWeight: 700, color: '#334155' }}>૧. પહેલું રિમાઇન્ડર (1st Notification)</label>
                            <select
                              className="input"
                              value={s.calendarApptReminderMinutes1 !== undefined ? s.calendarApptReminderMinutes1 : 60}
                              onChange={(e) => update('calendarApptReminderMinutes1', Number(e.target.value))}
                              style={{ fontSize: 12, background: '#fff', fontWeight: 600, color: (s.calendarApptReminderMinutes1 === 0) ? '#dc2626' : '#0f172a' }}
                            >
                              <option value={0}>❌ બંધ / કોઈ રિમાઇન્ડર નહીં (Off / None)</option>
                              <option value={15}>⏱️ 15 મિનિટ પહેલા (15 mins before)</option>
                              <option value={30}>⏱️ 30 મિનિટ પહેલા (30 mins before)</option>
                              <option value={45}>⏱️ 45 મિનિટ પહેલા (45 mins before)</option>
                              <option value={60}>⏰ 1 કલાક પહેલા (1 hour before - Default)</option>
                              <option value={120}>⏰ 2 કલાક પહેલા (2 hours before)</option>
                              <option value={180}>⏰ 3 કલાક પહેલા (3 hours before)</option>
                              <option value={1440}>📅 1 દિવસ પહેલા (24 hours before)</option>
                            </select>
                          </div>

                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="label" style={{ fontSize: 11.5, fontWeight: 700, color: '#334155' }}>૨. બીજું રિમાઇન્ડર (2nd Notification)</label>
                            <select
                              className="input"
                              value={s.calendarApptReminderMinutes2 !== undefined ? s.calendarApptReminderMinutes2 : 1440}
                              onChange={(e) => update('calendarApptReminderMinutes2', Number(e.target.value))}
                              style={{ fontSize: 12, background: '#fff', fontWeight: 600, color: (s.calendarApptReminderMinutes2 === 0) ? '#dc2626' : '#0f172a' }}
                            >
                              <option value={0}>❌ બંધ / કોઈ રિમાઇન્ડર નહીં (Off / None)</option>
                              <option value={30}>⏱️ 30 મિનિટ પહેલા (30 mins before)</option>
                              <option value={60}>⏰ 1 કલાક પહેલા (1 hour before)</option>
                              <option value={120}>⏰ 2 કલાક પહેલા (2 hours before)</option>
                              <option value={1440}>📅 1 દિવસ પહેલા (1 day before - Default)</option>
                              <option value={2880}>📅 2 દિવસ પહેલા (2 days before)</option>
                            </select>
                          </div>
                        </div>

                        {/* Bridal Reminders */}
                        <div style={{ background: '#fdf4ff', border: '1.5px solid #f5d0fe', borderRadius: 10, padding: 14 }}>
                          <div style={{ fontWeight: 800, fontSize: 13, color: '#86198f', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                            👑 Bridal Booking Reminders
                          </div>
                          
                          <div className="form-group" style={{ marginBottom: 10 }}>
                            <label className="label" style={{ fontSize: 11.5, fontWeight: 700, color: '#701a75' }}>૧. અગાઉનું રિમાઇન્ડર (Early Reminder)</label>
                            <select
                              className="input"
                              value={s.calendarBridalReminderMinutes1 !== undefined ? s.calendarBridalReminderMinutes1 : 1440}
                              onChange={(e) => update('calendarBridalReminderMinutes1', Number(e.target.value))}
                              style={{ fontSize: 12, background: '#fff', fontWeight: 600, color: (s.calendarBridalReminderMinutes1 === 0) ? '#dc2626' : '#0f172a' }}
                            >
                              <option value={0}>❌ બંધ / કોઈ રિમાઇન્ડર નહીં (Off / None)</option>
                              <option value={1440}>📅 1 દિવસ પહેલા (1 day before - Default)</option>
                              <option value={2880}>📅 2 દિવસ પહેલા (2 days before)</option>
                              <option value={4320}>📅 3 દિવસ પહેલા (3 days before)</option>
                              <option value={10080}>🗓️ 1 અઠવાડિયું પહેલા (7 days before)</option>
                            </select>
                          </div>

                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="label" style={{ fontSize: 11.5, fontWeight: 700, color: '#701a75' }}>૨. ઇવેન્ટના દિવસે રિમાઇન્ડર (Event Day Reminder)</label>
                            <select
                              className="input"
                              value={s.calendarBridalReminderMinutes2 !== undefined ? s.calendarBridalReminderMinutes2 : 120}
                              onChange={(e) => update('calendarBridalReminderMinutes2', Number(e.target.value))}
                              style={{ fontSize: 12, background: '#fff', fontWeight: 600, color: (s.calendarBridalReminderMinutes2 === 0) ? '#dc2626' : '#0f172a' }}
                            >
                              <option value={0}>❌ બંધ / કોઈ રિમાઇન્ડર નહીં (Off / None)</option>
                              <option value={60}>⏰ 1 કલાક પહેલા (1 hour before)</option>
                              <option value={120}>⏰ 2 કલાક પહેલા (2 hours before - Default)</option>
                              <option value={240}>⏰ 4 કલાક પહેલા (4 hours before)</option>
                              <option value={1440}>📅 1 દિવસ પહેલા (1 day before)</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {/* Email Reminder Toggle */}
                <label className="toggle-label" style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 12 }}>
                  <input
                    type="checkbox"
                    checked={s.calendarEmailReminderEnabled !== false}
                    onChange={(e) => update('calendarEmailReminderEnabled', e.target.checked)}
                  />
                  <span>📧 સાથે Gmail / Email પર પણ ઇવેન્ટ રિમાઇન્ડર નોટિફિકેશન મેળવો (Also receive Email reminder)</span>
                </label>

                {/* Auto-Delete Past Calendar Events (Delete after 2 days) */}
                <div style={{ paddingTop: 12, borderTop: '1px dashed #bae6fd' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="label" style={{ fontSize: 12, fontWeight: 800, color: '#0369a1', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>🧹 Auto-Delete Past Calendar Events (પાછલી ઇવેન્ટ ઓટો-ડિલીટ)</span>
                    </label>
                    <select
                      className="input"
                      value={s.calendarDeletePastDays !== undefined ? s.calendarDeletePastDays : 2}
                      onChange={(e) => update('calendarDeletePastDays', Number(e.target.value))}
                      style={{ fontSize: 12.5, background: '#fff', fontWeight: 700, borderColor: '#38bdf8' }}
                    >
                      <option value={2}>🗑️ 2 દિવસ પછી આપમેળે ડીલીટ કરો (Auto-delete 2 days after event date - Default)</option>
                      <option value={1}>🗑️ 1 દિવસ પછી આપમેળે ડીલીટ કરો (Auto-delete after 1 day)</option>
                      <option value={3}>🗑️ 3 દિવસ પછી આપમેળે ડીલીટ કરો (Auto-delete after 3 days)</option>
                      <option value={7}>🗑️ 7 દિવસ પછી આપમેળે ડીલીટ કરો (Auto-delete after 7 days)</option>
                      <option value={30}>🗑️ 30 દિવસ પછી આપમેળે ડીલીટ કરો (Auto-delete after 30 days)</option>
                      <option value={0}>♾️ ક્યારેય ડીલીટ ના કરો / બધું રાખો (Keep all past events)</option>
                    </select>
                    <span style={{ fontSize: 11, color: '#64748b', marginTop: 4, display: 'block' }}>
                      ઇવેન્ટ પતી ગયા પછી નિર્ધારિત દિવસો (૨ દિવસ) પછી તે તમારા કેલેન્ડરમાંથી આપમેળે હટી જશે જેથી કેલેન્ડર હંમેશાં ક્લીન રહે.
                    </span>
                  </div>
                </div>
              </div>

              {/* Optional Webhook for Background Cloud Push */}
              <details style={{ fontSize: 12, color: '#475569', background: '#fff', padding: '12px 14px', borderRadius: 10, border: '1px solid #cbd5e1', marginBottom: 14 }}>
                <summary style={{ cursor: 'pointer', fontWeight: 700, color: '#475569' }}>
                  ⚙️ Advanced Auto-Push Webhook (ઓપ્શનલ બેકગ્રાઉન્ડ સેવ URL)
                </summary>
                <div style={{ marginTop: 10 }}>
                  <label className="label" style={{ fontWeight: 700, fontSize: 11.5 }}>Google Apps Script / Cloud Webhook URL</label>
                  <input
                    type="url"
                    className="input"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={s.googleCalendarWebhookUrl || ''}
                    onChange={(e) => update('googleCalendarWebhookUrl', e.target.value)}
                    style={{ background: '#fff', fontSize: 12, marginBottom: 8 }}
                  />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={handleCopyScriptCode}
                      style={{ fontSize: 11, padding: '3px 8px' }}
                    >
                      <Copy size={12} /> Copy Script Code
                    </button>
                    <a
                      href="https://script.google.com"
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 11, padding: '3px 8px', textDecoration: 'none' }}
                    >
                      Open script.google.com ↗
                    </a>
                  </div>
                </div>
              </details>
            </div>

            {/* Test Connection Box */}
            <div style={{ background: '#fff', border: '1.5px solid var(--border)', borderRadius: 14, padding: 18 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 800, color: 'var(--text)' }}>
                ⚡ Test Google Calendar Cloud Connection (ટેસ્ટ ઇવેન્ટ મોકલો)
              </h3>
              <div style={{ fontSize: 12.5, color: 'var(--muted)', marginBottom: 12 }}>
                Click below to send an instant live test appointment to verify Google Calendar API &amp; Webhook connection.
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <motion.button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleTestCalendar}
                  disabled={testingCalendar}
                  whileTap={{ scale: 0.97 }}
                  style={{ background: '#0284c7', borderColor: '#0284c7' }}
                >
                  {testingCalendar ? (
                    <>
                      <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                      Testing Sync…
                    </>
                  ) : (
                    <>
                      <Play size={14} /> Send Test Calendar Event
                    </>
                  )}
                </motion.button>

                {calendarTestResult && (
                  <span
                    style={{
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: calendarTestResult.success ? '#166534' : '#991b1b',
                    }}
                  >
                    {calendarTestResult.msg}
                  </span>
                )}
              </div>
            </div>

            {/* 🧹 Instant Purge / Delete Events from Google Calendar */}
            <div style={{ background: '#fff', border: '1.5px solid #fecaca', borderRadius: 14, padding: 18, marginTop: 14 }}>
              <h3 style={{ margin: '0 0 6px', fontSize: 14, fontWeight: 800, color: '#991b1b', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Trash2 size={16} color="#dc2626" /> 🧹 Google Calendar માંથી ઇવેન્ટ હટાવો (Delete / Purge Tool)
              </h3>
              <div style={{ fontSize: 12.5, color: '#7f1d1d', marginBottom: 12 }}>
                કોઈપણ ગ્રાહકનું નામ (જેમ કે <strong>SANDIP</strong> અથવા <strong>pk</strong>) અથવા મોબાઇલ નંબર લખીને Google Calendar માંથી બધી જ ઇવેન્ટ એક ક્લિકમાં ડિલીટ કરો.
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  className="input"
                  placeholder="ગ્રાહકનું નામ લખો (e.g. SANDIP, pk)"
                  value={purgeName}
                  onChange={(e) => setPurgeName(e.target.value)}
                  style={{ maxWidth: 280, fontSize: 13 }}
                />
                <motion.button
                  type="button"
                  className="btn"
                  onClick={handlePurgeCalendar}
                  disabled={purgingCalendar || !purgeName.trim()}
                  whileTap={{ scale: 0.97 }}
                  style={{
                    background: '#dc2626',
                    borderColor: '#b91c1c',
                    color: '#fff',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  {purgingCalendar ? (
                    <>
                      <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                      Deleting Events…
                    </>
                  ) : (
                    <>
                      <Trash2 size={14} /> Delete from Calendar
                    </>
                  )}
                </motion.button>
              </div>

              {purgeResult && (
                <div
                  style={{
                    marginTop: 10,
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: purgeResult.success ? '#166534' : '#991b1b',
                  }}
                >
                  {purgeResult.msg}
                </div>
              )}

              {/* Step by step manual delete tip */}
              <div
                style={{
                  marginTop: 12,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: 8,
                  padding: '10px 12px',
                  fontSize: 12,
                  color: '#991b1b',
                  lineHeight: 1.5,
                }}
              >
                💡 <strong>Google Calendar માંથી Direct ડિલીટ કેવી રીતે કરવું:</strong><br />
                તમારા બ્રાઉઝર કે ફોનમાં <strong>Google Calendar</strong> ખોલો &rarr; જે ઇવેન્ટ હટાવવી હોય તેના પર ક્લિક કરો &rarr; ઉપર ખૂણામાં આપેલ <strong>🗑️ Trash (ડિલીટ)</strong> આઇકન દબાવો.
              </div>
            </div>
          </motion.div>
        )}

        {/* AI Voice Copilot & Shortcut Tab */}
        {activeTab === 'copilot' && (
          <motion.div key="copilot" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, borderBottom: '1px solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, color: '#05424A' }}>
                    <Bot size={22} color="#05424A" /> 🤖 AI Voice Copilot &amp; Shortcut Controls
                  </h2>
                  <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                    ગુજરાતી અને હિન્દી વોઇસ આસિસ્ટન્ટ, કીબોર્ડ શોર્ટકટ (Ctrl+K) અને ફ્લોટિંગ બટનનું સંપૂર્ણ નિયંત્રણ (ON / OFF)
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      fontSize: 11.5,
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: 99,
                      background: s.aiCopilotEnabled !== false ? '#dcfce7' : '#f1f5f9',
                      color: s.aiCopilotEnabled !== false ? '#15803d' : '#64748b',
                      border: `1px solid ${s.aiCopilotEnabled !== false ? '#86efac' : '#cbd5e1'}`,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: '50%',
                        background: s.aiCopilotEnabled !== false ? '#22c55e' : '#94a3b8',
                      }}
                    />
                    {s.aiCopilotEnabled !== false ? 'AI Copilot Active' : 'Copilot Disabled'}
                  </span>
                </div>
              </div>
            </div>

            {/* 1. Master Switch Card */}
            <div
              style={{
                background: s.aiCopilotEnabled !== false ? 'linear-gradient(135deg, #032B30 0%, #05424A 100%)' : '#f8fafc',
                color: s.aiCopilotEnabled !== false ? '#ffffff' : '#1e293b',
                border: s.aiCopilotEnabled !== false ? '1.5px solid #EABA38' : '1.5px solid #e2e8f0',
                borderRadius: 14,
                padding: '20px 22px',
                marginBottom: 20,
                boxShadow: s.aiCopilotEnabled !== false ? '0 6px 20px rgba(3,43,48,0.25)' : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, maxWidth: 580 }}>
                <div
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: s.aiCopilotEnabled !== false ? 'rgba(234, 186, 56, 0.22)' : '#e2e8f0',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Sparkles size={22} color={s.aiCopilotEnabled !== false ? '#EABA38' : '#64748b'} />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: -0.2 }}>
                    🤖 Master AI Voice Copilot Switch (મુખ્ય ચાલુ / બંધ સ્વિચ)
                  </div>
                  <div style={{ fontSize: 12.5, opacity: 0.88, marginTop: 3, lineHeight: 1.45 }}>
                    જો તમે આ બંધ કરશો તો આખા સલૂન સોફ્ટવેરમાંથી AI Copilot, તેનું ફ્લોટિંગ બટન અને કીબોર્ડ શોર્ટકટ સંપૂર્ણપણે બંધ થઈ જશે.
                  </div>
                </div>
              </div>

              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  fontWeight: 800,
                  fontSize: 14,
                  background: s.aiCopilotEnabled !== false ? 'rgba(255,255,255,0.15)' : '#fff',
                  padding: '8px 16px',
                  borderRadius: 99,
                  border: s.aiCopilotEnabled !== false ? '1px solid rgba(255,255,255,0.25)' : '1px solid #cbd5e1',
                }}
              >
                <input
                  type="checkbox"
                  checked={s.aiCopilotEnabled !== false}
                  onChange={(e) => update('aiCopilotEnabled', e.target.checked)}
                  style={{ width: 18, height: 18, cursor: 'pointer', accentColor: '#EABA38' }}
                />
                <span>{s.aiCopilotEnabled !== false ? 'ચાલુ છે (ENABLED)' : 'બંધ છે (DISABLED)'}</span>
              </label>
            </div>

            {/* 2. Sub Controls & Shortcuts Toggles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16, marginBottom: 20 }}>
              
              {/* Toggle 1: Keyboard Shortcut (Ctrl+K) */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 18,
                  opacity: s.aiCopilotEnabled !== false ? 1 : 0.5,
                  pointerEvents: s.aiCopilotEnabled !== false ? 'auto' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Keyboard size={17} color="#05424A" /> ⌨️ Ctrl+K Keyboard Shortcut
                  </div>
                  <input
                    type="checkbox"
                    checked={s.aiCopilotShortcutEnabled !== false}
                    onChange={(e) => update('aiCopilotShortcutEnabled', e.target.checked)}
                    style={{ width: 17, height: 17, cursor: 'pointer', accentColor: '#05424A' }}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 10 }}>
                  કીબોર્ડ પરથી ગમે ત્યારે <b>Ctrl + K</b> (અથવા Mac પર <b>Cmd + K</b>) દબાવીને AI Copilot સીધું જ ઓપન કરો.
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: '#e2e8f0', padding: '3px 8px', borderRadius: 6, fontSize: 11, fontWeight: 700, color: '#334155' }}>
                  <span>શોર્ટકટ:</span>
                  <kbd style={{ background: '#0f172a', color: '#fef08a', padding: '1px 6px', borderRadius: 4, fontFamily: 'monospace' }}>Ctrl</kbd> + <kbd style={{ background: '#0f172a', color: '#fef08a', padding: '1px 6px', borderRadius: 4, fontFamily: 'monospace' }}>K</kbd>
                </div>
              </div>

              {/* Toggle 2: Floating Button on Bottom-Right */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 18,
                  opacity: s.aiCopilotEnabled !== false ? 1 : 0.5,
                  pointerEvents: s.aiCopilotEnabled !== false ? 'auto' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Sparkles size={17} color="#EABA38" /> ✨ Floating Screen Button
                  </div>
                  <input
                    type="checkbox"
                    checked={s.aiCopilotFloatingBtn !== false}
                    onChange={(e) => update('aiCopilotFloatingBtn', e.target.checked)}
                    style={{ width: 17, height: 17, cursor: 'pointer', accentColor: '#05424A' }}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 10 }}>
                  સ્ક્રીનના નીચેના જમણા ખૂણે દેખાતું ગોલ્ડ-ટીલ <b>&quot;AI Copilot&quot;</b> બટન દર્શાવવું કે છુપાવવું.
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: s.aiCopilotFloatingBtn !== false ? '#15803d' : '#94a3b8',
                    background: s.aiCopilotFloatingBtn !== false ? '#dcfce7' : '#f1f5f9',
                    padding: '2px 8px',
                    borderRadius: 4,
                  }}
                >
                  {s.aiCopilotFloatingBtn !== false ? '🔘 બટન દેખાશે (Visible)' : '🚫 બટન છુપાયેલું રહેશે (Hidden)'}
                </span>
              </div>

              {/* Toggle 3: Auto Voice Listening on Open */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 18,
                  opacity: s.aiCopilotEnabled !== false ? 1 : 0.5,
                  pointerEvents: s.aiCopilotEnabled !== false ? 'auto' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Mic size={17} color="#dc2626" /> 🎙️ Auto-Listen on Open
                  </div>
                  <input
                    type="checkbox"
                    checked={!!s.aiCopilotAutoVoice}
                    onChange={(e) => update('aiCopilotAutoVoice', e.target.checked)}
                    style={{ width: 17, height: 17, cursor: 'pointer', accentColor: '#05424A' }}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 10 }}>
                  જ્યારે પણ શોર્ટકટ કે બટનથી Copilot ઓપન થાય, ત્યારે માઇક્રોફોન આપોઆપ ચાલુ થઈને તમારો અવાજ સાંભળવાનું શરૂ કરે.
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: s.aiCopilotAutoVoice ? '#15803d' : '#64748b',
                    background: s.aiCopilotAutoVoice ? '#dcfce7' : '#f1f5f9',
                    padding: '2px 8px',
                    borderRadius: 4,
                  }}
                >
                  {s.aiCopilotAutoVoice ? '🎙️ ઓટો-માઇક ચાલુ' : '🖐️ મેન્યુઅલ માઇક ક્લિક'}
                </span>
              </div>

              {/* Toggle 4: Voice Spoken Replies (TTS) */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  padding: 18,
                  opacity: s.aiCopilotEnabled !== false ? 1 : 0.5,
                  pointerEvents: s.aiCopilotEnabled !== false ? 'auto' : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a', display: 'flex', alignItems: 'center', gap: 7 }}>
                    <Volume2 size={17} color="#2563eb" /> 🔊 Spoken Voice Replies
                  </div>
                  <input
                    type="checkbox"
                    checked={s.aiCopilotVoiceReplies !== false}
                    onChange={(e) => update('aiCopilotVoiceReplies', e.target.checked)}
                    style={{ width: 17, height: 17, cursor: 'pointer', accentColor: '#05424A' }}
                  />
                </div>
                <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.5, marginBottom: 10 }}>
                  AI Copilot તમારું કામ પૂરું થયા પછી ગુજરાતી / હિન્દી / અંગ્રેજી અવાજમાં બોલીને કન્ફર્મેશન આપશે.
                </div>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: s.aiCopilotVoiceReplies !== false ? '#1d4ed8' : '#64748b',
                    background: s.aiCopilotVoiceReplies !== false ? '#dbeafe' : '#f1f5f9',
                    padding: '2px 8px',
                    borderRadius: 4,
                  }}
                >
                  {s.aiCopilotVoiceReplies !== false ? '🔊 વોઇસ સ્પીકર ચાલુ' : '🔇 મ્યૂટ'}
                </span>
              </div>
            </div>

            {/* 3. Voice Commands & Capabilities Cheat Sheet */}
            <div style={{ background: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: 14, padding: 18, marginBottom: 16 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#166534', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                🗣️ તમે Copilot માં શું શું બોલીને કામ કરાવી શકો છો (Voice Commands Cheat Sheet):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, fontSize: 12, color: '#14532d' }}>
                <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 8, border: '1px solid #86efac' }}>
                  <b>💅 Appointment બુક કરો:</b><br />
                  &quot;સંદીપ ની કાલે બપોરે 2 વાગ્યે હેર કટ ની અપોઇન્ટમેન્ટ બુક કરો&quot;
                </div>
                <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 8, border: '1px solid #86efac' }}>
                  <b>💸 રોજમેળ / ખર્ચ લખો:</b><br />
                  &quot;ચા-નાસ્તા ના 250 રૂપિયા રોજમેળ માં લખો&quot;
                </div>
                <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 8, border: '1px solid #86efac' }}>
                  <b>💍 Bridal Booking:</b><br />
                  &quot;પૂજા નું 25 ઓક્ટોબર ના રોજ એન્ગેજમેન્ટ મેકઅપ પેકેજ બુક કરો&quot;
                </div>
                <div style={{ background: '#ffffff', padding: '10px 12px', borderRadius: 8, border: '1px solid #86efac' }}>
                  <b>📲 WhatsApp &amp; PDF:</b><br />
                  &quot;બ્રાઇડલ રેટ કાર્ડ મોકલો 9824183769 પર&quot;
                </div>
              </div>
            </div>

            {/* Bottom Save Action */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
              <motion.button
                className="btn btn-primary"
                onClick={handleSave}
                whileTap={{ scale: 0.97 }}
                style={{ background: '#05424A', borderColor: '#05424A', fontWeight: 700 }}
              >
                <Save size={15} /> Save AI Copilot Settings
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* Cloud Database Tab */}
        {activeTab === 'cloud' && (
          <motion.div key="cloud" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18 }}>
              <h2>☁ Supabase Cloud Database & Auth</h2>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>
                  Status:{' '}
                  <span style={{ color: cloudStatus === 'saved' ? 'var(--green)' : cloudStatus === 'error' ? 'var(--red)' : 'var(--muted)' }}>
                    {cloudStatus === 'saved' ? '✓ Connected & Synced' :
                     cloudStatus === 'syncing' ? '⟳ Syncing…' :
                     cloudStatus === 'error' ? '✕ Sync Error' : 'Not connected'}
                  </span>
                </div>
                {lastSynced && (
                  <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                    Last synced: {new Date(lastSynced).toLocaleString('en-IN')}
                  </div>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <motion.button
                  className="btn btn-ghost btn-sm"
                  onClick={handleSyncNow}
                  disabled={syncing}
                  whileTap={{ scale: 0.97 }}
                >
                  <RefreshCw size={13} style={{ animation: syncing ? 'spin 1s linear infinite' : 'none' }} />
                  Sync Now
                </motion.button>
                <motion.button className="btn btn-danger btn-sm" onClick={handleSignOut} whileTap={{ scale: 0.97 }}>
                  <LogOut size={13} /> Sign Out
                </motion.button>
              </div>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
              <div style={{ fontSize: 13, color: 'var(--text)', marginBottom: 8, fontWeight: 700 }}>
                Active Supabase Connection
              </div>
              <div style={{ fontFamily: 'monospace', fontSize: 12, background: '#0f172a', color: '#a8d8e8', padding: '12px 16px', borderRadius: 8, lineHeight: 1.8 }}>
                <div>NEXT_PUBLIC_SUPABASE_URL=<span style={{ color: 'var(--gold)' }}>https://eqwfbcouxozwfwkzqano.supabase.co</span></div>
                <div>NEXT_PUBLIC_SUPABASE_ANON_KEY=<span style={{ color: 'var(--gold)' }}>eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...</span></div>
              </div>
            </div>
          </motion.div>
        )}

        {/* Data Reset & Start Fresh Tab */}
        {activeTab === 'reset' && (
          <motion.div key="reset" variants={fadeSlideUp} initial="hidden" animate="visible" exit="exit" className="card" style={{ padding: 24 }}>
            <div className="card-head" style={{ padding: '0 0 16px', marginBottom: 18, borderBottom: '1px solid var(--border)' }}>
              <div>
                <h2 style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e11d48' }}>
                  <Trash2 size={22} color="#e11d48" /> 🗑️ Salon Data Reset & Start Fresh (નવી શરૂઆત)
                </h2>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                  ટેસ્ટિંગ / ટ્રાયલ પૂર્ણ થઈ ગયા પછી રિયલ બિઝનેસ શરૂ કરવા માટે બધા ટેસ્ટ બિલો & ગ્રાહકો સાફ કરો, અથવા સંપૂર્ણ ફેક્ટરી રીસેટ કરો.
                </p>
              </div>
            </div>

            {/* Current Data Overview Stats */}
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10, color: 'var(--text)' }}>
                📊 Current Stored Data Summary (હાલમાં એપમાં રહેલો ડેટા):
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>🧾 Estimates (બિલો)</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.invoices?.length || 0}</div>
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>👥 Customers (ગ્રાહકો)</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.customers?.length || 0}</div>
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>📅 Appointments</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.appointments?.length || 0}</div>
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>💸 Expenses / રોજમેળ</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.expenses?.length || 0}</div>
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>🛍️ Purchases</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.purchases?.length || 0}</div>
                </div>
                <div style={{ background: '#fff1f2', border: '1px solid #fecdd3', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#9f1239' }}>💍 Bridal Bookings</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#e11d48' }}>{data?.bridal?.length || 0}</div>
                </div>
                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#065f46' }}>🛡️ Safe Products</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#059669' }}>{data?.inventory?.length || 56}</div>
                </div>
                <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 10, padding: '12px 14px' }}>
                  <div style={{ fontSize: 11, fontWeight: 600, color: '#065f46' }}>🛡️ Safe Services</div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#059669' }}>{data?.services?.length || 10}</div>
                </div>
              </div>
            </div>

            {/* Action Cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

              {/* Card 1: Clear Trial Data (Recommended) */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(254, 242, 242, 0.7) 0%, rgba(255, 241, 242, 0.95) 100%)',
                border: '2px solid #f87171',
                borderRadius: 14,
                padding: '20px 22px',
                position: 'relative'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 22 }}>🧹</span>
                    <div>
                      <div style={{ fontSize: 16, fontWeight: 800, color: '#991b1b' }}>
                        ઓપ્શન ૧: બધા ટેસ્ટ બિલો & ગ્રાહકો સાફ કરો (Clear Trial Data & Start Real Salon)
                      </div>
                      <div style={{ fontSize: 12.5, color: '#7f1d1d', fontWeight: 500 }}>
                        નવી શરૂઆત કરવા માટે સૌથી ઉત્તમ (Recommended) - કેટલોગ & પ્રોડક્ટ્સ સુરક્ષિત રહેશે!
                      </div>
                    </div>
                  </div>
                  <span style={{ background: '#fee2e2', color: '#b91c1c', fontSize: 11.5, fontWeight: 800, padding: '4px 10px', borderRadius: 20, border: '1px solid #fca5a5' }}>
                    RECOMMENDED
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16, fontSize: 12.5, background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #fecdd3' }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#dc2626', marginBottom: 6 }}>❌ નીચેનો તમામ ટેસ્ટ ડેટા સાફ થઈ જશે:</div>
                    <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, color: '#4b5563' }}>
                      <li>બધા ઇન્વોઇસ & સેલ્સ બિલો (નંબર ફરી <b>#1001</b> થી શરૂ થશે)</li>
                      <li>બધા ટેસ્ટ કસ્ટમર્સ & મોબાઈલ નંબરો</li>
                      <li>બધા એપોઇન્ટમેન્ટ્સ & કેલેન્ડર બુકિંગ</li>
                      <li>બધા બ્રાઇડલ પેકેજ બુકિંગ</li>
                      <li>બધા દૈનિક ખર્ચ & રોજમેળ (Expenses & Rojmel)</li>
                      <li>બધા સપ્લાયર પરચેઝ બિલ & સ્ટોક ઓડિટ લોગ</li>
                      <li>ગિફ્ટ વાઉચર્સ, લોયલ્ટી પોઇન્ટ્સ & વોલેટ ટ્રાન્ઝેક્શન</li>
                      <li>સ્ટાફ હાજરી & બેંક ટ્રાન્સફર એન્ટ્રીઓ</li>
                    </ul>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, color: '#16a34a', marginBottom: 6 }}>✅ નીચેની તમામ વિગતો 100% સુરક્ષિત રહેશે:</div>
                    <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.7, color: '#4b5563' }}>
                      <li>બધી <b>56 બ્રાન્ડેડ પ્રોડક્ટ્સ</b> (સ્ટોક રીસેટ થઈને 10 થશે)</li>
                      <li>બધા <b>સલૂન સર્વિસ રેટ કાર્ડ</b> (Layer Cut, Facial, વગેરે)</li>
                      <li>બધા <b>16 બ્રાઇડલ & મેકઅપ પેકેજીસ</b></li>
                      <li>તમામ <b>સ્ટાફ સભ્યો</b> (Amita, Bhavna, વગેરે)</li>
                      <li>તમારું <b>સલૂન નામ, સરનામું, WhatsApp & એડમિન પાસવર્ડ</b></li>
                    </ul>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <motion.button
                    className="btn"
                    style={{ background: '#e11d48', color: '#fff', fontWeight: 700, padding: '10px 20px', borderRadius: 8, boxShadow: '0 4px 12px rgba(225,29,72,0.3)' }}
                    onClick={() => handleTriggerReset('transactions_only')}
                    whileTap={{ scale: 0.97 }}
                  >
                    <Trash2 size={16} /> 🧹 બધો ટેસ્ટ ડેટા સાફ કરો (Clear Trial Data)
                  </motion.button>
                </div>
              </div>

              {/* Card 2: 100% Complete Factory Reset */}
              <div style={{
                background: '#fff',
                border: '1.5px solid #e2e8f0',
                borderRadius: 14,
                padding: '20px 22px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 20 }}>⚡</span>
                    <div>
                      <div style={{ fontSize: 15, fontWeight: 800, color: '#1e293b' }}>
                        ઓપ્શન ૨: સંપૂર્ણ ફેક્ટરી રીસેટ (100% Factory Reset)
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        એપને બિલકુલ નવી ઇન્સ્ટોલેશન જેવી મૂળભૂત (Default) સ્થિતિમાં ફેરવો.
                      </div>
                    </div>
                  </div>
                  <span style={{ background: '#f1f5f9', color: '#475569', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 6 }}>
                    ADVANCED
                  </span>
                </div>
                <p style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.6, marginBottom: 14 }}>
                  ⚠️ આનાથી તમારા તમામ કસ્ટમ ફેરફારો, નવા ઉમેરેલા સ્ટાફ કે સર્વિસ સહિત બધું જ ડિલીટ થઈ જશે અને એપ ડિફોલ્ટ ઓરિજિનલ સ્થિતિમાં રીલોડ થઈ જશે.
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <motion.button
                    className="btn btn-ghost"
                    style={{ color: '#b91c1c', border: '1px solid #fca5a5', fontWeight: 600 }}
                    onClick={() => handleTriggerReset('factory_reset')}
                    whileTap={{ scale: 0.97 }}
                  >
                    <RotateCcw size={15} /> ⚡ સંપૂર્ણ ફેક્ટરી રીસેટ (Factory Reset)
                  </motion.button>
                </div>
              </div>

              {/* Card 3: Backup & Restore */}
              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 14,
                padding: '18px 20px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Download size={16} color="var(--gold)" /> 💾 ડેટા બેકઅપ ડાઉનલોડ & રિસ્ટોર (Backup & Restore)
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>
                      ડેટા સાફ કરતા પહેલા જો તમારે બેકઅપ ફાઈલ સેવ કરવી હોય તો ડાઉનલોડ કરી શકો છો.
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <motion.button
                      className="btn btn-ghost btn-sm"
                      onClick={handleExportBackup}
                      whileTap={{ scale: 0.97 }}
                    >
                      <Download size={14} /> Download Backup (.json)
                    </motion.button>
                    <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                      <Upload size={14} /> Restore Backup
                      <input
                        type="file"
                        accept=".json"
                        style={{ display: 'none' }}
                        onChange={handleImportBackup}
                      />
                    </label>
                  </div>
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 💾 Universal Save Bar across all Settings Tabs */}
      <div
        style={{
          marginTop: 20,
          background: '#ffffff',
          borderRadius: 14,
          padding: '14px 20px',
          border: '1.5px solid #e2e8f0',
          boxShadow: '0 4px 20px rgba(0,0,0,0.06)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: cloudStatus === 'saved' ? '#16a34a' : cloudStatus === 'syncing' ? '#0284c7' : '#94a3b8',
            }}
          />
          <div>
            <div style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
              Cloud &amp; Local Storage Sync Active
            </div>
            <div style={{ fontSize: 11.5, color: '#64748b' }}>
              તમારા તમામ ફેરફારો ઓટોમેટિક લોકલ સ્ટોરેજ અને Supabase ક્લાઉડમાં સુરક્ષિત રહે છે.
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {savedBadge && (
            <motion.span
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              style={{
                background: '#dcfce7',
                color: '#15803d',
                border: '1px solid #86efac',
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <CheckCircle2 size={14} color="#16a34a" /> Saved &amp; Synced!
            </motion.span>
          )}

          <motion.button
            type="button"
            className="btn btn-primary"
            onClick={() => handleSaveSettings()}
            disabled={savingSettings}
            whileTap={{ scale: 0.96 }}
            style={{
              background: 'linear-gradient(135deg, #05424A 0%, #075e54 100%)',
              color: '#ffffff',
              border: 'none',
              padding: '10px 22px',
              borderRadius: 10,
              fontSize: 13,
              fontWeight: 800,
              boxShadow: '0 4px 14px rgba(5,66,74,0.3)',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {savingSettings ? (
              <>
                <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> સેવ થઈ રહ્યું છે…
              </>
            ) : (
              <>
                <Save size={15} /> 💾 Save All Settings (સેટિંગ્સ સેવ કરો)
              </>
            )}
          </motion.button>
        </div>
      </div>

      {/* Service Edit Modal */}
      <Modal
        isOpen={svcModalOpen}
        onClose={() => setSvcModalOpen(false)}
        title={editSvcId ? '✎ Edit Service' : '➕ Add Service'}
        footer={
          <>
            <button className="btn btn-ghost" onClick={() => setSvcModalOpen(false)}>Cancel</button>
            <motion.button className="btn btn-primary" onClick={saveSvc} whileTap={{ scale: 0.97 }}>
              {editSvcId ? 'Update Service' : 'Add Service'}
            </motion.button>
          </>
        }
      >
        <div className="form-group">
          <label className="label">Service Name</label>
          <input
            type="text" className="input" value={svcForm.name}
            onChange={(e) => setSvcForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Keratin Hair Spa"
          />
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label className="label">Price (₹)</label>
            <input
              type="number" min="0" className="input" placeholder="₹ Price (e.g. 1200)" value={svcForm.price || ''}
              onChange={(e) => setSvcForm((f) => ({ ...f, price: Number(e.target.value) }))}
            />
          </div>
          <div className="form-group">
            <label className="label">Duration (minutes)</label>
            <input
              type="number" min="15" step="15" className="input" placeholder="Minutes (e.g. 45)" value={svcForm.duration || ''}
              onChange={(e) => setSvcForm((f) => ({ ...f, duration: Number(e.target.value) }))}
            />
          </div>
        </div>
      </Modal>

      {/* Reset Confirmation Modal */}
      <Modal
        isOpen={resetModalOpen}
        onClose={() => { if (!isResetting) setResetModalOpen(false); }}
        title={
          resetMode === 'factory_reset'
            ? '⚡ કન્ફર્મ: ૧૦૦% સંપૂર્ણ ફેક્ટરી રીસેટ?'
            : '🧹 કન્ફર્મ: બધા ટેસ્ટ બિલો & ગ્રાહકો સાફ કરવા છે?'
        }
        footer={
          <>
            <button
              className="btn btn-ghost"
              onClick={() => setResetModalOpen(false)}
              disabled={isResetting}
            >
              Cancel (રદ કરો)
            </button>
            <motion.button
              className="btn"
              style={{
                background: resetMode === 'factory_reset' ? '#7f1d1d' : '#e11d48',
                color: '#fff',
                fontWeight: 800,
                minWidth: 160
              }}
              onClick={handleExecuteReset}
              disabled={isResetting}
              whileTap={{ scale: 0.97 }}
            >
              {isResetting ? (
                <>
                  <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> ડેટા સાફ થઈ રહ્યો છે…
                </>
              ) : (
                <>
                  <Check size={16} /> હા, ડેટા સાફ કરો (Yes, Clear Data)
                </>
              )}
            </motion.button>
          </>
        }
      >
        <div style={{ padding: '8px 0' }}>
          <div style={{
            background: '#fee2e2',
            border: '1px solid #f87171',
            borderRadius: 10,
            padding: '14px 16px',
            marginBottom: 16,
            display: 'flex',
            gap: 12,
            alignItems: 'flex-start'
          }}>
            <AlertTriangle size={24} color="#dc2626" style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <div style={{ fontWeight: 800, color: '#991b1b', fontSize: 14 }}>
                {resetMode === 'factory_reset'
                  ? 'ચેતવણી: આનાથી તમામ કસ્ટમ સેટિંગ્સ અને ડેટા ફેક્ટરી ડીફોલ્ટ પર રીસેટ થશે!'
                  : 'ચેતવણી: તમામ ટેસ્ટિંગ એસ્ટિમેટ્સ, કસ્ટમર્સ અને રોજમેળ કાયમ માટે સાફ થઈ જશે!'}
              </div>
              <div style={{ fontSize: 12.5, color: '#7f1d1d', marginTop: 4, lineHeight: 1.5 }}>
                આ પ્રક્રિયા પછી તમે નવેસરથી તમારા રિયલ ગ્રાહકો અને બિલો (Estimate #1001 થી) બનાવી શકશો.
              </div>
            </div>
          </div>

          <div style={{ fontSize: 13, color: 'var(--text)', lineHeight: 1.6 }}>
            {resetMode === 'factory_reset' ? (
              <p>
                તમામ લોકલ ડેટા અને કસ્ટમ ફેરફારો ક્લીન થઈને એપ <b>ઓરિજિનલ ફ્રેશ સ્થિતિમાં</b> રીસ્ટાર્ટ થશે.
              </p>
            ) : (
              <p>
                તમારો તમામ <b>પ્રોડક્ટ સ્ટોક (56 આઈટમ)</b>, <b>સર્વિસ રેટ કાર્ડ</b> અને <b>બ્રાઇડલ પેકેજ</b> સંપૂર્ણ સલામત રહેશે. માત્ર ટેસ્ટ બિલો, એપોઇન્ટમેન્ટ્સ અને ગ્રાહકો સાફ થશે.
              </p>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
