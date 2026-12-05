interface LogoProps {
  className?: string;
  title?: string;
}

export function Logo({ className = "h-9 w-9", title = "NAVI" }: LogoProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" role={title ? "img" : undefined} aria-label={title || undefined} aria-hidden={title ? undefined : true}>
      <circle cx="24" cy="24" r="20" fill="#10211f" stroke="#3ee0d2" strokeWidth="1.6" />
      <path d="M24 6.5 L27 12.5 L24 11 L21 12.5 Z" fill="#3ee0d2" />
      <path d="M24 41.5 L21 35.5 L24 37 L27 35.5 Z" fill="#7ef3ea" opacity="0.7" />
      <path d="M16 34 V14 L32 34 V14" fill="none" stroke="#f5f7f8" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M16 14 L32 34" fill="none" stroke="#3ee0d2" strokeWidth="2.2" />
    </svg>
  );
}
