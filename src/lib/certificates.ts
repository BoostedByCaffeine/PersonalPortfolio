import type { CertificateItem } from '../data/certificates';
import { resolveAssetUrl } from './imageLoader';

export function getCertificateById(
  certificates: readonly CertificateItem[],
  id: string | null,
): CertificateItem | null {
  if (!id) return null;
  return certificates.find((item) => item.id === id) ?? null;
}

export function getAdjacentCertificates(
  certificates: readonly CertificateItem[],
  currentId: string,
): { previous: CertificateItem | null; next: CertificateItem | null } {
  if (certificates.length === 0) {
    return { previous: null, next: null };
  }
  const index = certificates.findIndex((item) => item.id === currentId);
  if (index === -1) {
    return { previous: null, next: null };
  }
  const previousIndex =
    (index - 1 + certificates.length) % certificates.length;
  const nextIndex = (index + 1) % certificates.length;
  return {
    previous: certificates[previousIndex],
    next: certificates[nextIndex],
  };
}

export function getTotalTrainingHours(
  certificates: readonly CertificateItem[],
): number {
  return certificates.reduce((sum, item) => sum + item.durationHours, 0);
}

export function formatCertificateMetaLine(cert: CertificateItem): string {
  const parts = [cert.issuer, cert.dateIssued, cert.durationLabel];
  return parts.join(' · ');
}

export function resolveCertificatePdfHref(
  cert: CertificateItem,
  basePath: string = process.env.NEXT_PUBLIC_ACTIVE_BASE_PATH ?? '',
): string {
  return resolveAssetUrl(cert.pdfSrc, basePath);
}
