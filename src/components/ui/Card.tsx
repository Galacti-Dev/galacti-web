import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'hero' | 'card' | 'list' | 'small';
export type CardTone = 'default' | 'high' | 'low';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  tone?: CardTone;
  children: ReactNode;
}

const RADIUS_CLASS: Record<CardVariant, string> = {
  hero: 'rounded-[28px]',
  card: 'rounded-[24px]',
  list: 'rounded-[20px]',
  small: 'rounded-[14px]',
};

const TONE_CLASS: Record<CardTone, string> = {
  default: 'bg-[var(--g-surface-container)]',
  high: 'bg-[var(--g-surface-container-high)]',
  low: 'bg-[var(--g-surface-container-low)]',
};

export function Card({
  variant = 'card',
  tone = 'default',
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={`${RADIUS_CLASS[variant]} ${TONE_CLASS[tone]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
