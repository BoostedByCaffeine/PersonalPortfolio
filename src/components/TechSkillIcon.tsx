import type { SkillIconKey, ToolIconKey } from '../data/profile';

interface TechSkillIconProps {
  iconKey: SkillIconKey;
  className?: string;
}

interface ToolBrandIconProps {
  iconKey: ToolIconKey;
  className?: string;
}

/**
 * Uniform 16x16 monochrome geometric technology brand marks rendered in currentColor
 * so they remain crisp and neutral across light and dark editorial surfaces.
 */
export default function TechSkillIcon({
  iconKey,
  className = 'h-4 w-4 shrink-0',
}: TechSkillIconProps) {
  switch (iconKey) {
    case 'html':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4 3h16l-1.45 15.6L12 21l-6.55-2.4L4 3Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path
            d="M16.2 7.5H8.1l.35 3.6h7.3l-.55 5.1-3.2 1-3.2-1-.2-2.2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      );

    case 'css':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4 3h16l-1.45 15.6L12 21l-6.55-2.4L4 3Z"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinejoin="miter"
          />
          <path
            d="M7.8 7.5h8.4l-.4 3.6H9.4m6.2 0-.45 5-3.15 1-3.15-1-.2-2"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="square"
            strokeLinejoin="miter"
          />
        </svg>
      );

    case 'javascript':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="3"
            y="3"
            width="18"
            height="18"
            rx="1.5"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M10.5 10.5v5.1c0 1.2-.75 1.9-1.85 1.9-.8 0-1.35-.35-1.65-.9"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M17.2 11.4c-.3-.65-.95-1-1.75-1-1.05 0-1.8.55-1.8 1.4 0 .9.6 1.25 1.7 1.6 1.15.35 2 .75 2 1.95 0 1.25-.95 2.15-2.3 2.15-1.15 0-2-.5-2.4-1.3"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'bootstrap':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v2.6c0 1.3.7 2.4 1.5 2.9-.8.5-1.5 1.6-1.5 2.9v2.6a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-2.6c0-1.3-.7-2.4-1.5-2.9.8-.5 1.5-1.6 1.5-2.9V6.5A2.5 2.5 0 0 1 6.5 4Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M9.5 8h3.3a2 2 0 0 1 0 4H9.5V8Zm0 4h3.7a2.1 2.1 0 0 1 0 4.2H9.5V12Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'tailwind':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M6.2 10.6c.8-3 2.7-4.5 5.6-4.5 3.6 0 4.1 2.6 5.9 3.1 1.2.3 2.2-.1 3.1-1.3-.8 3-2.7 4.5-5.6 4.5-3.6 0-4.1-2.6-5.9-3.1-1.2-.3-2.2.1-3.1 1.3Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
          <path
            d="M3.2 16.4c.8-3 2.7-4.5 5.6-4.5 3.6 0 4.1 2.6 5.9 3.1 1.2.3 2.2-.1 3.1-1.3-.8 3-2.7 4.5-5.6 4.5-3.6 0-4.1-2.6-5.9-3.1-1.2-.3-2.2.1-3.1 1.3Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'figma':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M9.5 3h2.5v6H9.5a3 3 0 1 1 0-6Z"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M12 3h2.5a3 3 0 1 1 0 6H12V3Z"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M9.5 9H12v6H9.5a3 3 0 1 1 0-6Z"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <circle
            cx="14.5"
            cy="12"
            r="3"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M9.5 15H12v3a3 3 0 1 1-3-3h.5Z"
            stroke="currentColor"
            strokeWidth="1.65"
          />
        </svg>
      );

    case 'uiux':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <rect
            x="3.5"
            y="4"
            width="7"
            height="7"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <rect
            x="13.5"
            y="4"
            width="7"
            height="7"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <rect
            x="3.5"
            y="13.5"
            width="17"
            height="6.5"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M7 16.75h6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="square"
          />
        </svg>
      );

    case 'nextjs':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <circle
            cx="12"
            cy="12"
            r="9"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M9 15.5v-7l7.8 9.7"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 8.5v4.6"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'threejs':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M4.5 4.5 20 8.5 8.5 20 4.5 4.5Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="miter"
          />
          <path
            d="M12.25 6.5 6.5 12.25l7.75 2-2-7.75Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="miter"
          />
        </svg>
      );

    case 'webgl2':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="miter"
          />
          <path
            d="M12 12 20 7.5M12 12 4 7.5M12 12v9"
            stroke="currentColor"
            strokeWidth="1.5"
          />
        </svg>
      );

    case 'phpmysql':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <ellipse
            cx="12"
            cy="6.5"
            rx="7.5"
            ry="3"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M4.5 6.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5"
            stroke="currentColor"
            strokeWidth="1.65"
          />
          <path
            d="M4.5 11.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5"
            stroke="currentColor"
            strokeWidth="1.65"
          />
        </svg>
      );

    case 'supabase':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={className}
        >
          <path
            d="M13.3 21.1c-.6.76-1.8.34-1.8-.63V13.8H5.4c-.98 0-1.52-1.14-.9-1.9l6.2-7.8c.6-.76 1.8-.34 1.8.63v6.67h6.1c.98 0 1.52 1.14.9 1.9l-6.2 7.8Z"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

/**
 * Monochrome official brand marks for the Tools & Agentic Environment ledger
 * (Figma, Google AI Studio, Google Antigravity, and Visual Studio Code).
 */
export function ToolBrandIcon({
  iconKey,
  className = 'h-4 w-4 shrink-0',
}: ToolBrandIconProps) {
  switch (iconKey) {
    case 'figma':
      return <TechSkillIcon iconKey="figma" className={className} />;

    case 'google-ai-studio':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          fillRule="evenodd"
          aria-hidden="true"
          className={className}
        >
          <path d="M9.921 4.196H6.328A2.705 2.705 0 0 0 3.623 6.9v11.362a2.705 2.705 0 0 0 2.705 2.705h11.363a2.705 2.705 0 0 0 2.705-2.705v-4.756l1.623-1.113v5.87a4.329 4.329 0 0 1-4.328 4.328H6.328A4.329 4.329 0 0 1 2 18.263V6.901a4.328 4.328 0 0 1 4.328-4.329h4.545l-.952 1.624Z" />
          <path d="M17.82 0c.145 0 .268.104.299.246a7 7 0 0 0 1.9 3.484 7 7 0 0 0 3.485 1.901c.142.031.246.154.246.3a.308.308 0 0 1-.246.298A7 7 0 0 0 20.02 8.13a7 7 0 0 0-1.912 3.535.297.297 0 0 1-.288.238.297.297 0 0 1-.288-.238A7 7 0 0 0 15.62 8.13a7 7 0 0 0-3.535-1.912.297.297 0 0 1-.238-.288c0-.14.1-.26.238-.288A7 7 0 0 0 15.62 3.73 7.001 7.001 0 0 0 17.521.246.308.308 0 0 1 17.82 0Z" />
        </svg>
      );

    case 'antigravity':
      return (
        <svg
          viewBox="10 12 92 92"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M89.6992 93.695C94.3659 97.195 101.366 94.8617 94.9492 88.445C75.6992 69.7783 79.7825 18.445 55.8659 18.445C31.9492 18.445 36.0325 69.7783 16.7825 88.445C9.78251 95.445 17.3658 97.195 22.0325 93.695C40.1159 81.445 38.9492 59.8617 55.8659 59.8617C72.7825 59.8617 71.6159 81.445 89.6992 93.695Z" />
        </svg>
      );

    case 'vscode':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M23.15 2.587 18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.942-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352Zm-5.146 14.861L10.826 12l7.178-5.448v10.896Z" />
        </svg>
      );

    case 'vercel':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3.5 21.5 20h-19L12 3.5Z" />
        </svg>
      );

    case 'hostinger':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M5 2.5h4.1v7.05l5.8-3.05V2.5H19v10.45l-3.65-2.05V9.9l-6.25 3.3v8.3H5V2.5Zm4.1 12.1 5.8-3.05v4.6l-5.8 3.1v-4.65ZM19 14.95V21.5h-4.1v-4.2l4.1-2.35Z" />
        </svg>
      );
  }
}
