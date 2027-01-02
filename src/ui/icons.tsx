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

export const HomeIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path data-fill="" d="M4 10.2 12 4l8 6.2V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z" />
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

export const MenuIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 7h16M4 12h16M4 17h10" strokeWidth="2" />
  </Stroke>
);
export const StatsIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 4v16h16M8 15l3.5-4.5 3 2.5L19.5 7" />
  </Stroke>
);
export const RecentIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4.6 8.5A8.5 8.5 0 1 1 3.5 12M4 4.5v4h4M12 7.5V12l3 2" />
  </Stroke>
);
export const NewsIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 10v4h3.5l8.5 4.5v-13L7.5 10zM8 14.2l1.2 5h2.3l-1-3.8M19.5 9.5v5" />
  </Stroke>
);
export const SettingsIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2.25" />
    <circle cx="9" cy="17" r="2.25" />
  </Stroke>
);
export const HelpIcon = (p: IconProps) => (
  <Stroke {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.5 9.7a2.5 2.5 0 1 1 3.7 2.2c-.8.4-1.2.9-1.2 1.8M12 16.6v.1" />
  </Stroke>
);
export const ShareIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M12 15V4M8 7.5 12 4l4 3.5M7 11H5.5v9h13v-9H17" />
  </Stroke>
);
/** Petit et grand A : réglages du texte. */
export const TextSizeIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M2.5 18 6 9.5 9.5 18M3.7 15.2h4.6M11.5 18l5-12.5 5 12.5M13.2 13.8h6.6" />
  </Stroke>
);
export const ExpandIcon = (p: IconProps) => (
  <Stroke {...p}>
    <path d="M14 4.5h5.5V10M19 5l-5.5 5.5M10 19.5H4.5V14M5 19l5.5-5.5" />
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
