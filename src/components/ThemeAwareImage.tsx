'use client';

import { useSyncExternalStore } from 'react';
import Image from 'next/image';
import { isExternalHttpUrl } from '../lib/cmsValidation';

interface ThemeAwareImageProps {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  width?: number;
  height?: number;
  sizes?: string;
  priority?: boolean;
  /**
   * When true, mounts only the currently active theme's image on the client
   * (ideal inside client-opened modals/drawers to cut image decode & VRAM in half).
   */
  activeOnly?: boolean;
  className?: string;
  imgClassName?: string;
}

function subscribeDocumentTheme(callback: () => void) {
  if (typeof document === 'undefined') return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  });
  return () => observer.disconnect();
}

function getDocumentDarkSnapshot(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

function getServerDarkSnapshot(): boolean {
  return false;
}

function AdaptiveImg({
  src,
  alt,
  width,
  height,
  sizes,
  priority,
  loading,
  variant,
  className,
}: {
  src: string;
  alt: string;
  width: number;
  height: number;
  sizes: string;
  priority: boolean;
  loading: 'eager' | 'lazy';
  variant: string;
  className: string;
}) {
  if (isExternalHttpUrl(src)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        referrerPolicy="no-referrer"
        data-theme-variant={variant}
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      loading={priority ? undefined : loading}
      decoding="async"
      referrerPolicy="no-referrer"
      data-theme-variant={variant}
      className={className}
    />
  );
}

/**
 * Renders paired Light and Dark screenshots.
 * - Default mode uses CSS (`dark:hidden` / `hidden dark:block`) to avoid hydration flash on SSR/static pages.
 * - `activeOnly` mode (used inside Case Study Drawer & Lightbox) renders only the active theme image
 *   via a MutationObserver subscription so high-res PNGs are decoded once instead of twice.
 */
export default function ThemeAwareImage({
  lightSrc,
  darkSrc,
  alt,
  width = 1917,
  height = 916,
  sizes = '(max-width: 1024px) 100vw, 680px',
  priority = false,
  activeOnly = false,
  className = '',
  imgClassName = 'block h-auto w-full object-cover object-top',
}: ThemeAwareImageProps) {
  const isDark = useSyncExternalStore(
    subscribeDocumentTheme,
    getDocumentDarkSnapshot,
    getServerDarkSnapshot,
  );

  const loadingMode = priority ? 'eager' : 'lazy';

  if (lightSrc === darkSrc) {
    return (
      <div className={`relative w-full overflow-hidden ${className}`}>
        <AdaptiveImg
          src={lightSrc}
          alt={alt}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          loading={loadingMode}
          variant="shared"
          className={imgClassName}
        />
      </div>
    );
  }

  if (activeOnly) {
    const activeSrc = isDark ? darkSrc : lightSrc;
    const activeVariant = isDark ? 'dark' : 'light';
    const activeAlt = isDark ? `${alt} (Dark theme)` : `${alt} (Light theme)`;

    return (
      <div className={`relative w-full overflow-hidden ${className}`}>
        <AdaptiveImg
          src={activeSrc}
          alt={activeAlt}
          width={width}
          height={height}
          sizes={sizes}
          priority={priority}
          loading={loadingMode}
          variant={activeVariant}
          className={imgClassName}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden ${className}`}>
      <AdaptiveImg
        src={lightSrc}
        alt={`${alt} (Light theme)`}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        loading={loadingMode}
        variant="light"
        className={`block dark:hidden ${imgClassName}`}
      />
      <AdaptiveImg
        src={darkSrc}
        alt={`${alt} (Dark theme)`}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        loading={loadingMode}
        variant="dark"
        className={`hidden dark:block ${imgClassName}`}
      />
    </div>
  );
}
