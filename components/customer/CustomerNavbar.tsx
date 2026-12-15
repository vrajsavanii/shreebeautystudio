'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, Calendar, User, ChevronDown, LogOut, MapPin, Lock, Sparkles, CheckCircle2, Phone, Search, Compass } from 'lucide-react';
import HeaderServiceSearchModal from '@/components/customer/HeaderServiceSearchModal';

import { useSalonStore } from '@/lib/store';
import { SHREE_LOGO_BASE64 } from '@/lib/logo-base64';
import { useCustomerAuth } from '@/lib/customer-context';

const NAV_LINKS: Array<{ href: string; label: string; isFeatured3D?: boolean }> = [
  { href: '/', label: 'Home' },
  { href: '/services', label: 'Services' },
  { href: '/virtual-tour', label: '3D Tour', isFeatured3D: true },
  { href: '/bridal', label: 'Bridal' },
  { href: '/blog', label: 'Blog' },
  { href: '/download', label: 'App' },
  { href: '/faq', label: 'FAQ' },
  { href: '/about', label: 'About & Contact' },
  { href: '/my-appointments', label: 'My Appointments' },
];

export default function CustomerNavbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { data } = useSalonStore();
  const settings = data?.settings;
  const { customer, authenticated, logout } = useCustomerAuth();
  const salonName = settings?.salon || 'Shree Beauty Studio';

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setProfileDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close dropdown on route change
  useEffect(() => {
    setProfileDropdownOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const navStyle = {
    background: 'rgba(3, 43, 48, 0.96)',
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
    borderBottom: '1px solid rgba(234, 186, 56, 0.22)',
    boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
  };

  const getInitials = (name?: string) => {
    if (!name) return 'C';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <nav
      className="cust-navbar"
      style={{
        ...navStyle,
        position: 'relative',
        zIndex: 1000,
      }}
    >
          <div
            className="cust-navbar-inner"
            style={{
              maxWidth: 1340,
              margin: '0 auto',
              padding: '8px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
          <Link
            href="/"
            className="cust-navbar-logo"
            style={{
              display: 'flex',
              alignItems: 'center',
              textDecoration: 'none',
              minWidth: 0,
            }}
          >
            <img
              src={settings?.logoUrl || SHREE_LOGO_BASE64}
              alt={salonName}
              style={{
                height: '42px',
                width: 'auto',
                maxWidth: '170px',
                objectFit: 'contain',
                display: 'block',
                filter: 'drop-shadow(0 2px 8px rgba(0,0,0,0.25))',
              }}
            />
          </Link>

          {/* Desktop Navigation Links */}
          <div
            className="cust-navbar-links"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'clamp(8px, 1vw, 15px)',
              minWidth: 0,
            }}
          >
            {NAV_LINKS.map((link) => {
              const isActive = link.href === '/about'
                ? pathname === '/about' || pathname === '/contact' || pathname === '/ContactUs'
                : pathname === link.href;

              if (link.isFeatured3D) {
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '4px 11px',
                      borderRadius: 99,
                      background: isActive
                        ? 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)'
                        : 'rgba(234, 186, 56, 0.14)',
                      border: '1px solid rgba(234, 186, 56, 0.5)',
                      color: isActive ? '#032B30' : '#EABA38',
                      textDecoration: 'none',
                      fontSize: 12.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      boxShadow: isActive ? '0 4px 12px rgba(234,186,56,0.35)' : 'none',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <Compass size={13} />
                    <span>{link.label}</span>
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: isActive ? '#032B30' : '#22c55e',
                        boxShadow: isActive ? 'none' : '0 0 6px #22c55e',
                      }}
                    />
                  </Link>
                );
              }

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  style={{
                    color: isActive ? '#EABA38' : 'rgba(255, 255, 255, 0.85)',
                    textDecoration: 'none',
                    fontSize: 13,
                    fontWeight: isActive ? 700 : 500,
                    transition: 'color 0.15s ease',
                    position: 'relative',
                    paddingBottom: 2,
                    letterSpacing: '0.01em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {link.label}
                  {isActive && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: -4,
                        left: 0,
                        right: 0,
                        height: 2,
                        background: 'linear-gradient(90deg, #EABA38 0%, #f5d87a 100%)',
                        borderRadius: 2,
                        boxShadow: '0 1px 4px rgba(234,186,56,0.4)',
                      }}
                    />
                  )}
                </Link>
              );
            })}
          
            {/* Desktop Quick Search Pill */}
            <button
              type="button"
              onClick={() => setSearchModalOpen(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(234, 186, 56, 0.35)',
                color: '#EABA38',
                fontSize: 12.5,
                fontWeight: 700,
                padding: '4px 12px',
                borderRadius: 99,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'rgba(234, 186, 56, 0.18)';
                e.currentTarget.style.borderColor = '#EABA38';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
                e.currentTarget.style.borderColor = 'rgba(234, 186, 56, 0.35)';
              }}
            >
              <Search size={13} />
              <span>Search</span>
              <kbd className="hidden xl:inline" style={{ fontSize: 9, background: 'rgba(0,0,0,0.25)', padding: '1px 4px', borderRadius: 3, opacity: 0.8 }}>⌘K</kbd>
            </button>
          </div>

          {/* Actions: Customer Profile / Login & Book Button & Mobile Toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            {customer ? (
              /* Logged In Customer Profile Dropdown */
              <div ref={dropdownRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'rgba(234, 186, 56, 0.12)',
                    border: '1px solid rgba(234, 186, 56, 0.4)',
                    padding: '5px 12px 5px 6px',
                    borderRadius: 99,
                    color: '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  aria-expanded={profileDropdownOpen}
                  aria-haspopup="true"
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                      color: '#032B30',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: 13,
                      overflow: 'hidden',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                    }}
                  >
                    {customer.profileImage ? (
                      <img
                        src={customer.profileImage}
                        alt={customer.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      getInitials(customer.name)
                    )}
                  </div>
                  <span
                    className="cust-nav-profile-name"
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#ffffff',
                      maxWidth: 110,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {customer.name?.split(' ')[0] || 'Account'}
                  </span>
                  <ChevronDown
                    size={14}
                    style={{
                      color: '#EABA38',
                      transform: profileDropdownOpen ? 'rotate(180deg)' : 'none',
                      transition: 'transform 0.2s ease',
                    }}
                  />
                </button>

                {profileDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: 'calc(100% + 8px)',
                      right: 0,
                      width: 250,
                      background: '#ffffff',
                      borderRadius: 16,
                      boxShadow: '0 16px 40px rgba(0, 0, 0, 0.25), 0 0 0 1px rgba(0, 0, 0, 0.05)',
                      padding: '12px 8px',
                      zIndex: 1100,
                      animation: 'fadeIn 0.15s ease-out',
                    }}
                  >
                    <div
                      style={{
                        padding: '8px 12px 12px',
                        borderBottom: '1px solid #f1f5f9',
                        marginBottom: 6,
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>
                        {customer.name}
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          color: '#64748b',
                          marginTop: 2,
                          wordBreak: 'break-all',
                        }}
                      >
                        {customer.phone ? `+91 ${customer.phone}` : customer.email}
                      </div>
                      {typeof customer.loyaltyPoints === 'number' && (
                        <div
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            marginTop: 6,
                            padding: '2px 8px',
                            background: '#fef3c7',
                            color: '#92400e',
                            borderRadius: 99,
                            fontSize: 11,
                            fontWeight: 700,
                          }}
                        >
                          <Sparkles size={11} color="#d97706" />
                          <span>{customer.loyaltyPoints} Rewards Points</span>
                        </div>
                      )}
                    </div>

                    <Link
                      href="/profile"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        color: '#334155',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 8,
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <User size={15} color="#05424A" />
                      <span>My Profile</span>
                    </Link>

                    <Link
                      href="/profile?tab=appointments"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        color: '#334155',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 8,
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <Calendar size={15} color="#05424A" />
                      <span>My Bookings</span>
                    </Link>

                    <Link
                      href="/profile?tab=addresses"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        color: '#334155',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 8,
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <MapPin size={15} color="#05424A" />
                      <span>Saved Addresses</span>
                    </Link>

                    <Link
                      href="/profile?tab=security"
                      onClick={() => setProfileDropdownOpen(false)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        color: '#334155',
                        textDecoration: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 8,
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <Lock size={15} color="#05424A" />
                      <span>Change Password</span>
                    </Link>

                    <div style={{ height: 1, background: '#f1f5f9', margin: '6px 0' }} />

                    <button
                      type="button"
                      onClick={() => {
                        setProfileDropdownOpen(false);
                        logout();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        padding: '9px 12px',
                        color: '#dc2626',
                        background: 'transparent',
                        border: 'none',
                        fontSize: 13,
                        fontWeight: 600,
                        borderRadius: 8,
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background 0.15s ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = '#fef2f2')}
                      onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Logged Out: Sign In / Register Button */
              <Link
                href="/login"
                className="cust-btn-login"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(234, 186, 56, 0.35)',
                  color: '#ffffff',
                  fontWeight: 600,
                  fontSize: 12.5,
                  padding: '6px 12px',
                  borderRadius: 99,
                  textDecoration: 'none',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.2s ease',
                }}
              >
                <User size={14} style={{ color: '#EABA38' }} />
                <span>Login / Sign Up</span>
              </Link>
            )}

            <Link
              href="/book"
              className="cust-btn-gold"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                color: '#032B30',
                fontWeight: 700,
                fontSize: 12.5,
                padding: '7px 15px',
                borderRadius: 99,
                textDecoration: 'none',
                whiteSpace: 'nowrap',
                boxShadow: '0 4px 12px rgba(234, 186, 56, 0.3)',
                transition: 'transform 0.15s ease',
              }}
            >
              <Calendar size={14} />
              <span className="cust-btn-text-full">Book Appointment</span>
              <span className="cust-btn-text-short">Book</span>
            </Link>

            <button
              type="button"
              className="cust-navbar-toggle"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label="Toggle navigation menu"
              style={{
                background: 'none',
                border: 'none',
                color: '#ffffff',
                cursor: 'pointer',
                padding: 6,
                display: 'none', // Overridden in CSS media queries
              }}
            >
              {menuOpen ? <X size={24} /> : <Menu size={24} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {menuOpen && (
          <div
            className="cust-mobile-menu"
            style={{
              background: 'rgba(3, 43, 48, 0.98)',
              borderBottom: '1px solid rgba(234, 186, 56, 0.25)',
              padding: '16px 20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            {/* Authenticated user banner in mobile menu */}
            {customer ? (
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid rgba(234, 186, 56, 0.3)',
                  borderRadius: 14,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 6,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                      color: '#032B30',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: 14,
                    }}
                  >
                    {getInitials(customer.name)}
                  </div>
                  <div>
                    <div style={{ color: '#ffffff', fontWeight: 700, fontSize: 14 }}>
                      {customer.name}
                    </div>
                    <div style={{ color: '#EABA38', fontSize: 12 }}>
                      {customer.phone ? `+91 ${customer.phone}` : customer.email}
                    </div>
                  </div>
                </div>
                <Link
                  href="/profile"
                  onClick={() => setMenuOpen(false)}
                  style={{
                    background: 'rgba(234, 186, 56, 0.2)',
                    color: '#EABA38',
                    padding: '6px 12px',
                    borderRadius: 99,
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: 'none',
                  }}
                >
                  Profile
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMenuOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(234, 186, 56, 0.4)',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: 14,
                  padding: '10px 16px',
                  borderRadius: 12,
                  textDecoration: 'none',
                  marginBottom: 6,
                }}
              >
                <User size={16} color="#EABA38" />
                Customer Login / Sign Up
              </Link>
            )}

            {NAV_LINKS.map((link) => {
              const isActive = link.href === '/about'
                ? pathname === '/about' || pathname === '/contact' || pathname === '/ContactUs'
                : pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  style={{
                    color: isActive || link.isFeatured3D ? '#EABA38' : 'rgba(255, 255, 255, 0.9)',
                    textDecoration: 'none',
                    fontSize: 15,
                    fontWeight: isActive || link.isFeatured3D ? 700 : 500,
                    padding: '8px 0',
                    borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    {link.isFeatured3D && <Compass size={15} color="#EABA38" />}
                    <span>{link.label}</span>
                  </span>
                  {link.isFeatured3D && (
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: 99,
                        background: 'rgba(234, 186, 56, 0.16)',
                        border: '1px solid rgba(234, 186, 56, 0.45)',
                        color: '#EABA38',
                      }}
                    >
                      Interactive 3D
                    </span>
                  )}
                </Link>
              );
            })}

            {Boolean(customer) && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  background: 'none',
                  border: 'none',
                  color: '#f87171',
                  fontSize: 14,
                  fontWeight: 600,
                  padding: '8px 0',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <LogOut size={16} />
                Sign Out
              </button>
            )}

            <Link
              href="/book"
              onClick={() => setMenuOpen(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                background: 'linear-gradient(135deg, #EABA38 0%, #D4AF37 100%)',
                color: '#032B30',
                fontWeight: 700,
                fontSize: 14,
                padding: '12px 20px',
                borderRadius: 12,
                textDecoration: 'none',
                marginTop: 6,
              }}
            >
              <Calendar size={16} />
              Book Appointment Now
            </Link>

            {/* Quick Studio Call Contacts */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                fontSize: 12.5,
                color: '#EABA38',
              }}
            >
              <Phone size={13} style={{ flexShrink: 0 }} />
              <a href="tel:+919824183769" style={{ color: '#ffffff', textDecoration: 'none', fontWeight: 600 }}>
                +91 98241 83769
              </a>
            </div>
          </div>
        )}
      {/* Header Service Search & Details Modal */}
        <HeaderServiceSearchModal
          isOpen={searchModalOpen}
          onClose={() => setSearchModalOpen(false)}
          services={data?.services || []}
          settings={settings}
        />
      </nav>
  );
}
