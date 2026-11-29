import React from 'react';

export type AppIconVariant = 'default' | 'launcher';

interface AppIconProps {
  size?: number;
  variant?: AppIconVariant;
  className?: string;
}

export const APP_ICON_SVG_MARKUP = `<svg width="1024" height="1024" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Interval Log Icon"><rect width="100" height="100" fill="#F8F9FA"/><path d="M 50 13 A 34 34 0 1 0 79 64 A 27 27 0 1 1 50 13 Z" fill="#F4EF9E"/><path d="M 14 61 L 21 61 L 23.5 57.5 L 26.5 50 L 29.5 69 L 32 61 L 81 61" stroke="#F8F9FA" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M 24 76 L 73 76 L 75 73 L 77.5 67 L 80 82 L 82 76 L 86 76" stroke="#F8F9FA" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M 14 61 L 21 61 L 23.5 57.5 L 26.5 50 L 29.5 69 L 32 61 L 81 61" stroke="#0D3562" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="83.5" cy="61" r="2.6" fill="#F8F9FA" stroke="#0D3562" stroke-width="2.2"/><circle cx="21.5" cy="76" r="2.6" fill="#F8F9FA" stroke="#0D3562" stroke-width="2.2"/><path d="M 24 76 L 73 76 L 75 73 L 77.5 67 L 80 82 L 82 76 L 86 76" stroke="#0D3562" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const AppIcon: React.FC<AppIconProps> = ({
  size = 32,
  variant = 'default',
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Interval Log Icon"
      data-variant={variant}
      className={className}
    >
      <rect width="100" height="100" fill="#F8F9FA" />
      <path d="M 50 13 A 34 34 0 1 0 79 64 A 27 27 0 1 1 50 13 Z" fill="#F4EF9E" />
      <path
        d="M 14 61 L 21 61 L 23.5 57.5 L 26.5 50 L 29.5 69 L 32 61 L 81 61"
        stroke="#F8F9FA"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 24 76 L 73 76 L 75 73 L 77.5 67 L 80 82 L 82 76 L 86 76"
        stroke="#F8F9FA"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 14 61 L 21 61 L 23.5 57.5 L 26.5 50 L 29.5 69 L 32 61 L 81 61"
        stroke="#0D3562"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="83.5" cy="61" r="2.6" fill="#F8F9FA" stroke="#0D3562" strokeWidth="2.2" />
      <circle cx="21.5" cy="76" r="2.6" fill="#F8F9FA" stroke="#0D3562" strokeWidth="2.2" />
      <path
        d="M 24 76 L 73 76 L 75 73 L 77.5 67 L 80 82 L 82 76 L 86 76"
        stroke="#0D3562"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

function upsertLink(rel: string, type: string | null, href: string): void {
  let link = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  if (type) link.type = type;
  else link.removeAttribute('type');
  link.href = href;
}

export function installAppFavicons(): void {
  if (typeof document === 'undefined') return;
  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(APP_ICON_SVG_MARKUP)}`;
  upsertLink('icon', 'image/svg+xml', svgDataUri);

  const img = new Image();
  img.onload = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 512, 512);
      const pngDataUri = canvas.toDataURL('image/png');
      const existingAppleIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
      if (!existingAppleIcon) {
        upsertLink('apple-touch-icon', 'image/png', pngDataUri);
      }
      upsertLink('icon', 'image/png', pngDataUri);
    } catch {
      // Retain SVG favicon fallback if canvas export is unavailable
    }
  };
  img.src = svgDataUri;
}
