interface AvMonogramProps {
  className?: string;
  inverted?: boolean;
}

/**
 * Modernized geometric AV monogram lockup.
 * Interlocking architectural A + V apex with solid crossbar for instant
 * legibility across light, dark, and inverted footer surfaces.
 */
export default function AvMonogram({
  className = 'h-7 w-7',
  inverted = false,
}: AvMonogramProps) {
  const containerTheme = inverted
    ? 'bg-[#FAFAFA] text-[#09090B]'
    : 'bg-[#09090B] text-[#FAFAFA] dark:bg-[#FAFAFA] dark:text-[#09090B]';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-[4px] transition-colors duration-200 ${containerTheme} ${className}`}
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-[74%] w-[74%]">
        <path
          d="M11 46L23.2 18H28.4L36.8 37.4L45.4 18H51.2L39.4 46H34.2L25.8 26.8L17.2 46H11Z"
          fill="currentColor"
        />
        <rect x="17" y="35.5" width="14.5" height="4.2" fill="currentColor" />
      </svg>
    </span>
  );
}
