export function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <circle cx="32" cy="26" r="11" className="fill-sunshine" />
      <path d="M8 46c8-6 16-6 24 0s16 6 24 0v10H8z" className="fill-ocean" />
      <path
        d="M32 37v10M32 47c-4 0-7 3-9 6M32 47c4 0 7 3 9 6"
        className="stroke-background"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
