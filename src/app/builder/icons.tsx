import type { ReactNode } from "react";

const dot = (cx: number) => <circle key={cx} cx={cx} cy="12" r="1.6" />;

const ICONS = {
  play: <path d="M7.5 4.5v15l12-7.5z" fill="currentColor" />,
  pause: <path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" />,
  stop: <path d="M7 7h10v10H7z" fill="currentColor" />,
  loading: <g fill="currentColor">{[5, 12, 19].map(dot)}</g>,
  undo: <path d="M8 5 4 9l4 4M4 9h10a6 6 0 0 1 0 12h-3" />,
  newEpisode: <path d="M13 3H6v18h12V8zM13 3v5h5M12 12v5M9.5 14.5h5" />,
  search: <path d="M16.5 10.5a6 6 0 1 1-12 0 6 6 0 0 1 12 0M15 15l5 5" />,
  pen: <path d="m4 20 1-4L16 5l3 3L8 19z" />,
  link: (
    <path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1" />
  ),
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  down: <path d="M12 5v14M6 13l6 6 6-6" />,
  save: <path d="M6 4h12v16l-6-4-6 4z" />,
  remove: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  close: <path d="m7 7 10 10M17 7 7 17" />,
  download: <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />,
  mic: (
    <path d="M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  ),
  sun: (
    <path d="M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
  ),
  news: <path d="M5 5h14v14H5zM8 9h8M8 12h8M8 15h5" />,
  person: (
    <path d="M15.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M5 20c.6-4 3.2-6 7-6s6.4 2 7 6" />
  ),
  talk: <path d="M4 5h16v11H11l-4 4v-4H4z" />,
  ad: <path d="M4 10v4h4l8 5V5l-8 5zM19.5 9.5v5" />,
  note: (
    <path d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" />
  ),
  wave: <path d="M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4" />,
  set: <path d="m12 4 8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4" />,
  leave: <path d="M14 4h5v16h-5M4 12h10M10 8l4 4-4 4" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}
