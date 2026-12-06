export function resolveAssetUrl(src: string, basePath: string): string {
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('data:') ||
    src.startsWith('blob:')
  ) {
    return src;
  }

  const cleanBase = basePath.replace(/\/+$/, '');
  const normalizedSrc = src.startsWith('/') ? src : `/${src}`;

  if (!cleanBase) {
    return normalizedSrc;
  }

  if (
    normalizedSrc === cleanBase ||
    normalizedSrc.startsWith(`${cleanBase}/`)
  ) {
    return normalizedSrc;
  }

  return `${cleanBase}${normalizedSrc}`;
}

export default function githubPagesImageLoader({
  src,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  return resolveAssetUrl(src, process.env.NEXT_PUBLIC_BASE_PATH ?? '');
}
