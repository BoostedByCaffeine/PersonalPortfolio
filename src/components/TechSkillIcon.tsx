import type { SkillIconKey } from '../data/profile';

interface TechSkillIconProps {
  iconKey: SkillIconKey;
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
  }
}
