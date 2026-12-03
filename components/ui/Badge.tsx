import React from 'react';
import { AppointmentStatus, WorkStatus } from '@/types/salon';

interface BadgeProps {
  status: AppointmentStatus | WorkStatus | 'paid' | string;
  children?: React.ReactNode;
}

const colorMap: Record<string, { bg: string; text: string; dot: string; border: string }> = {
  confirmed:   { bg: '#eef5f6', text: '#05424A', dot: '#05424A', border: '#c2d7da' },
  completed:   { bg: '#05424A', text: '#ffffff', dot: '#ffffff', border: '#05424A' },
  paid:        { bg: '#05424A', text: '#ffffff', dot: '#ffffff', border: '#05424A' },
  'in service':{ bg: '#ffffff', text: '#05424A', dot: '#05424A', border: '#05424A' },
  billed:      { bg: '#05424A', text: '#ffffff', dot: '#ffffff', border: '#05424A' },
  booked:      { bg: '#eef5f6', text: '#05424A', dot: '#05424A', border: '#c2d7da' },
  pending:     { bg: '#ffffff', text: '#05424A', dot: '#05424A', border: '#c2d7da' },
  cancelled:   { bg: '#ffffff', text: '#0f172a', dot: '#0f172a', border: '#0f172a' },
  buy:         { bg: '#ffffff', text: '#05424A', dot: '#05424A', border: '#c2d7da' },
  sell:        { bg: '#eef5f6', text: '#05424A', dot: '#05424A', border: '#05424A' },
  low:         { bg: '#f1f5f9', text: '#0f172a', dot: '#0f172a', border: '#0f172a' },
};

export default function Badge({ status, children }: BadgeProps) {
  const key = (status || '').toLowerCase().trim();
  const style = colorMap[key] || { bg: '#f8fafc', text: '#334155', dot: '#64748b', border: '#e2e8f0' };

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 9px',
        borderRadius: 999,
        fontSize: 11.5,
        fontWeight: 600,
        backgroundColor: style.bg,
        color: style.text,
        border: `1px solid ${style.border}`,
        whiteSpace: 'nowrap',
        lineHeight: 1.2,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: '50%',
          backgroundColor: style.dot,
          display: 'inline-block',
        }}
      />
      {children ?? status}
    </span>
  );
}
