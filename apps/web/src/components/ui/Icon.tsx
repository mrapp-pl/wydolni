import type { SVGProps } from "react";

// Własny zestaw ikon liniowych 24×24 (bez biblioteki). Kolor dziedziczy z tekstu (currentColor).
const paths = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  plan: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17.500h.01M12 17.500h.01" />
    </>
  ),
  journal: (
    <>
      <path d="M5 5a2 2 0 0 1 2-2h12v15H7a2 2 0 0 0-2 2z" />
      <path d="M5 20a2 2 0 0 0 2 1h12v-3M9 7h6M9 11h4" />
    </>
  ),
  races: <path d="M5 21V4M5 4h12l-2.5 4L17 12H5" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1.25" />
      <circle cx="12" cy="12" r="1.25" />
      <circle cx="19" cy="12" r="1.25" />
    </>
  ),
  nutrition: <path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M7 3v4M11 3v4M17 21V3c2 1.5 3 4.5 3 9h-3" />,
  shoes: <path d="M3 18v-6.5l4-1.2L9.2 6l3 .9-.7 3.1 4.5 2.1 4.6 1a2.4 2.4 0 0 1 1.4 2.2V18zM3 15h19" />,
  calculators: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2" />
      <path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01" />
    </>
  ),
  profile: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  tools: <path d="M15 4.5a4.5 4.5 0 0 0-4.2 6.1l-6.3 6.3a2 2 0 0 0 2.8 2.8l6.3-6.3A4.5 4.5 0 0 0 19.5 9l-2.8 2.8-2.5-.5-.5-2.5L16.500 6A4.500 4.500 0 0 0 15 4.500z" />,
  catalog: <path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />,
  blog: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  goals: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.75" />
    </>
  ),
  trends: <path d="M3 20h18M4 15.5l4.5-5 4 3 7-8M15.5 5.5h4v4" />,
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="9" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="5" rx="1.5" />
      <rect x="13.5" y="11.5" width="7" height="9" rx="1.5" />
      <rect x="3.5" y="15.5" width="7" height="5" rx="1.5" />
    </>
  ),
  run: <path d="M13.5 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM6 11.5l3.5-3 3.5.5 2 3 3.5 1M11 9l-1.5 5 3.5 2.5V21M9.5 14 7 17H3.5" />,
  flame: <path d="M12 21c-3.6 0-6.5-2.6-6.5-6.300 0-2.400 1.300-4.100 2.800-5.800C9.800 7.200 11 5.500 11 3c3.500 1.800 6.500 5.800 6.500 11.200 0 3.900-2.300 6.800-5.500 6.800zM12 21c-1.500 0-2.500-1.200-2.500-2.800 0-1.500 1-2.400 2.500-4.200 1.500 1.800 2.500 2.700 2.500 4.200 0 1.600-1 2.800-2.500 2.800z" />,
  bike: (
    <>
      <circle cx="6" cy="16" r="3.5" />
      <circle cx="18" cy="16" r="3.5" />
      <path d="M6 16 9.5 9H15l3 7M9.5 9l3 7H6M12.5 16 15 9l-.8-3H16.5M8 7h3" />
    </>
  ),
  strength: <path d="M2.5 12h19M5 8.5v7M8 6.5v11M16 6.5v11M19 8.5v7" />,
  scale: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M8.500 9.500a5 5 0 0 1 7 0M12 9v2.500" />
    </>
  ),
  moon: <path d="M20 14.500A8 8 0 0 1 9.500 4a8 8 0 1 0 10.500 10.500z" />,
  steps: <path d="M8.500 3.500c1.700 0 2.500 2 2.500 4.500s-.500 3.500-.500 5H7c0-1.500-1-2.500-1-5s.800-4.500 2.500-4.500zM7 15.500h3.500V17a1.750 1.750 0 0 1-3.500 0zM15.500 7.500c-1.700 0-2.500 2-2.500 4.500s.500 3.500.500 5H17c0-1.500 1-2.500 1-5s-.800-4.500-2.500-4.500zM13.500 19.500H17V21a1.750 1.750 0 0 1-3.500 0z" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  watch: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="3" />
      <path d="M9 7 9.700 3h4.600L15 7M9 17l.700 4h4.600l.700-4M12 10.500V12l1 1" />
    </>
  ),
  assistant: (
    <>
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-6.5L8 20.500V16.500H5A1.5 1.5 0 0 1 3.500 15V7A1.5 1.5 0 0 1 5 5.5z" />
      <path d="M8 9.500h8M8 12.500h5" />
    </>
  ),
  coach: (
    <>
      <circle cx="9" cy="8" r="3.25" />
      <path d="M3 20a6 6 0 0 1 12 0M16 5.200a3.250 3.250 0 0 1 0 5.600M17.500 14.500A6 6 0 0 1 21 20" />
    </>
  ),
  image: (
    <>
      <rect x="3.500" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.500" />
      <path d="m5 17 4.500-4.500 3.500 3.500 2.500-2.500L19 17" />
    </>
  ),
  send: <path d="M4.500 12h14M13 6.500l5.500 5.500L13 17.500" />,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  arrowLeft: <path d="M19 12H5M11 6l-6 6 6 6" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  search: <path d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  alert: (
    <>
      <path d="M10.3 4.2 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z" />
      <path d="M12 9.5v4M12 17h.01" />
    </>
  ),
  star: <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

type IconProps = { name: IconName; size?: number } & Omit<SVGProps<SVGSVGElement>, "name">;

export function Icon({ name, size = 24, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
