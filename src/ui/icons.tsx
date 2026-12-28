import type { ReactNode } from "react";

/** Icônes dessinées pour l'application : grille de 24, trait de 1,75, bouts ronds. Toujours décoratives. */
function Stroke({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

function Solid({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

interface IconProps {
  size?: number;
}

export const ListenIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 16v-3a8 8 0 0 1 16 0v3" />
    <path d="M4 15h3v5H5.5A1.5 1.5 0 0 1 4 18.5zM20 15h-3v5h1.5a1.5 1.5 0 0 0 1.5-1.5z" />
  </Stroke>
);
export const LibraryIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 5v15M9 9v11M14 4v16M19.5 11v9" strokeWidth="3" />
  </Stroke>
);
export const DownloadIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" />
  </Stroke>
);
export const PlayIcon = (p: IconProps) => (
  <Solid {...p}>
    <path d="M7 5.2c0-1 1.1-1.6 1.9-1.1l10.6 6.8c.8.5.8 1.7 0 2.2L8.9 19.9c-.8.5-1.9-.1-1.9-1.1z" />
  </Solid>
);
export const PauseIcon = (p: IconProps) => (
  <Solid {...p}>
    <rect x="6" y="4" width="4.25" height="16" rx="1.25" />
    <rect x="13.75" y="4" width="4.25" height="16" rx="1.25" />
  </Solid>
);
export const PreviousIcon = (p: IconProps) => (
  <Solid {...p}>
    <rect x="4.5" y="5" width="2.5" height="14" rx="1" />
    <path d="M19.5 6.4v11.2c0 .9-1 1.4-1.7.9L9.6 12.9a1.1 1.1 0 0 1 0-1.8l8.2-5.6c.7-.5 1.7 0 1.7.9z" />
  </Solid>
);
export const NextIcon = (p: IconProps) => (
  <Solid {...p}>
    <rect x="17" y="5" width="2.5" height="14" rx="1" />
    <path d="M4.5 6.4v11.2c0 .9 1 1.4 1.7.9l8.2-5.6a1.1 1.1 0 0 0 0-1.8L6.2 5.5c-.7-.5-1.7 0-1.7.9z" />
  </Solid>
);
const STAR = "m12 3.8 2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7L6.9 19.5l1-5.7-4.1-4 5.7-.8z";
export const StarIcon = ({ filled = false, ...p }: IconProps & { filled?: boolean }) => (
  <Stroke {...p}>
    <path d={STAR} fill={filled ? "currentColor" : "none"} />
  </Stroke>
);
export const BookmarkIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M6.5 4.5h11v15L12 15.5l-5.5 4z" />
  </Stroke>
);
export const ChevronDownIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="m5 9 7 7 7-7" />
  </Stroke>
);
export const ChevronLeftIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="m15 5-7 7 7 7" />
  </Stroke>
);
export const ChevronRightIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="m9 5 7 7-7 7" />
  </Stroke>
);
export const StopIcon = (p: IconProps) => (
  <Stroke {...p}>
    <rect x="6" y="6" width="12" height="12" rx="1.5" />
  </Stroke>
);
export const CheckIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Stroke>
);
export const SearchIcon = (p: IconProps) => (
  <Stroke {...p}>
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.5 15.5 5 5" />
  </Stroke>
);

export const CloseIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </Stroke>
);

/** Disponible hors ligne : disque plein, reconnaissable en très petit. */
export const ReadyIcon = (p: IconProps) => (
  <Solid {...p}>
    <path
      fillRule="evenodd"
      d="M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm5.3 7.3a1.2 1.2 0 0 0-1.7-1.7L10.7 13l-2.3-2.3a1.2 1.2 0 0 0-1.7 1.7l3.15 3.15a1.2 1.2 0 0 0 1.7 0z"
    />
  </Solid>
);
export const WaitingIcon = (p: IconProps) => (
  <Stroke {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Stroke>
);
export const AlertIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M12 4 2.8 19.5h18.4zM12 10v4.5M12 17v.1" />
  </Stroke>
);
export const OnlineIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M7 18.5a4.3 4.3 0 0 1-.6-8.55 6 6 0 0 1 11.5 1.3A3.7 3.7 0 0 1 17.5 18.5z" />
  </Stroke>
);
export const OfflineIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M3 9.5a13.5 13.5 0 0 1 5-3M12 5.8a13.5 13.5 0 0 1 9 3.7M6.5 13.2a8.5 8.5 0 0 1 4-2.2M15 11.6a8.5 8.5 0 0 1 2.5 1.6M12 18v.1M4 3l16 18" />
  </Stroke>
);
export const TimerIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />
  </Stroke>
);
export const SpeedIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M5.3 18.5a9 9 0 1 1 13.4 0M12 13l4-4.5" />
  </Stroke>
);
export const ChainIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 6h16M4 12h9M4 18h9M17 11v7.5M14.3 16l2.7 2.7 2.7-2.7" />
  </Stroke>
);
/** Anneau de progression, de 0 à 1. */
export function ProgressRing({ value, size = 24 }: { value: number; size?: number }) {
  const length = 2 * Math.PI * 8.5;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="3" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" opacity="0.3" />
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="currentColor"
        strokeDasharray={`${Math.max(0.03, value) * length} ${length}`}
        transform="rotate(-90 12 12)"
      />
    </svg>
  );
}
