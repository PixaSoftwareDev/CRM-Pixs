/**
 * Logo del CRM: una esfera de cristal con colores líquidos. Es el mismo dibujo
 * que `public/favicon.svg`.
 */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden className={className}>
      <defs>
        <radialGradient id="crm-logo-orb" cx=".35" cy=".3" r=".9">
          <stop offset="0" stopColor="#818cf8" />
          <stop offset="1" stopColor="#1e1b4b" />
        </radialGradient>
        <filter id="crm-logo-blur" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="crm-logo-shine" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" />
        </filter>
        <clipPath id="crm-logo-clip">
          <circle cx="32" cy="32" r="22" />
        </clipPath>
      </defs>
      <rect width="64" height="64" rx="18" fill="#0b1020" />
      <circle cx="32" cy="32" r="25" fill="#a855f7" opacity=".45" filter="url(#crm-logo-blur)" />
      <circle cx="32" cy="32" r="22" fill="url(#crm-logo-orb)" />
      <g clipPath="url(#crm-logo-clip)">
        <g filter="url(#crm-logo-blur)">
          <circle cx="22" cy="42" r="14" fill="#ec4899" />
          <circle cx="45" cy="25" r="12" fill="#22d3ee" />
          <circle cx="42" cy="48" r="9" fill="#fbbf24" />
        </g>
        <ellipse cx="25" cy="21" rx="10" ry="5.5" transform="rotate(-30 25 21)" fill="#fff" opacity=".7" filter="url(#crm-logo-shine)" />
      </g>
    </svg>
  );
}
