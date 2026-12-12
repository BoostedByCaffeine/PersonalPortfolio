import {
  BookOpen,
  Box,
  Figma,
  Flower2,
  Grid3X3,
  LayoutDashboard,
  LayoutTemplate,
  Zap,
} from 'lucide-react';
import type {
  PlaceholderTone,
  ProjectAspectRatio,
  ProjectIconType,
} from '../data/projects';
import { getPlaceholderToneStyles } from '../lib/portfolio';

interface ProjectPlaceholderFrameProps {
  label: string;
  tone: PlaceholderTone;
  iconType: ProjectIconType;
  aspectRatio: ProjectAspectRatio;
  showRegistrationMarks?: boolean;
  compact?: boolean;
}

function renderIcon(iconType: ProjectIconType, className: string) {
  switch (iconType) {
    case 'layout-dashboard':
      return <LayoutDashboard className={className} strokeWidth={1.5} />;
    case 'box':
      return <Box className={className} strokeWidth={1.5} />;
    case 'flower-2':
      return <Flower2 className={className} strokeWidth={1.5} />;
    case 'grid-3x3':
      return <Grid3X3 className={className} strokeWidth={1.5} />;
    case 'book-open':
      return <BookOpen className={className} strokeWidth={1.5} />;
    case 'figma':
      return <Figma className={className} strokeWidth={1.5} />;
    case 'layout-template':
      return <LayoutTemplate className={className} strokeWidth={1.5} />;
    case 'zap':
      return <Zap className={className} strokeWidth={1.5} />;
  }
}

export default function ProjectPlaceholderFrame({
  label,
  tone,
  iconType,
  aspectRatio,
  showRegistrationMarks = true,
  compact = false,
}: ProjectPlaceholderFrameProps) {
  const styles = getPlaceholderToneStyles(tone);
  const ratioClass = aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[4/3]';

  return (
    <div
      className={`relative flex w-full flex-col items-center justify-center overflow-hidden transition-colors duration-200 ${ratioClass} ${styles.containerBg} ${styles.gridClass}`}
    >
      {/* Subtle architectural corner registration marks */}
      {showRegistrationMarks && (
        <>
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l ${styles.regMarkColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r ${styles.regMarkColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l ${styles.regMarkColor}`}
          />
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r ${styles.regMarkColor}`}
          />
        </>
      )}

      {/* Centered thin-stroke Lucide icon + monospace caption */}
      <div className="relative z-10 flex flex-col items-center justify-center gap-3 px-6 text-center">
        <div
          className={`flex items-center justify-center rounded-sm border ${styles.plinthClass} ${
            compact ? 'h-10 w-10' : 'h-12 w-12'
          }`}
        >
          {renderIcon(
            iconType,
            `${compact ? 'h-5 w-5' : 'h-6 w-6'} ${styles.iconColor}`,
          )}
        </div>
        <span
          className={`font-mono text-[11px] tracking-[0.03em] ${styles.labelColor}`}
        >
          {label}
        </span>
      </div>
    </div>
  );
}
