import Image from 'next/image';

interface ThemeAwareImageProps {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}

/**
 * Renders paired Light and Dark screenshots controlled strictly via CSS
 * (`dark:hidden` / `hidden dark:block`) so switching themes is instant,
 * avoids hydration mismatches, and preserves static GitHub Pages exports.
 */
export default function ThemeAwareImage({
  lightSrc,
  darkSrc,
  alt,
  width = 1917,
  height = 916,
  sizes = '(max-width: 1024px) 100vw, 680px',
  priority = false,
  className = '',
  imgClassName = 'block h-auto w-full object-cover object-top',
}: ThemeAwareImageProps) {
  if (lightSrc === darkSrc) {
    return (
      <div className={`relative w-full overflow-hidden ${className}`}>
        <Image
          src={lightSrc}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          referrerPolicy="no-referrer"
          data-theme-variant="shared"
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden ${className}`}>
      <Image
        src={lightSrc}
        alt={`${alt} (Light theme)`}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        referrerPolicy="no-referrer"
        data-theme-variant="light"
        className={`block dark:hidden ${imgClassName}`}
      />
      <Image
        src={darkSrc}
        alt={`${alt} (Dark theme)`}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        referrerPolicy="no-referrer"
        data-theme-variant="dark"
        className={`hidden dark:block ${imgClassName}`}
      />
    </div>
  );
}
