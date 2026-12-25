import {
  Activity,
  Atom,
  BookOpen,
  Code2,
  Compass,
  FlaskConical,
  Globe2,
  Languages,
  MessageSquareText,
  Monitor,
  ShieldCheck,
  Sigma,
  Wrench,
} from 'lucide-react';
import type { Course } from '../core/types';

export function CourseIcon({
  icon,
  className = 'w-5 h-5',
}: {
  icon: Course['icon'];
  className?: string;
}) {
  switch (icon) {
    case 'sigma':
      return <Sigma className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'atom':
      return <Atom className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    case 'globe':
      return <Globe2 className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'monitor':
      return <Monitor className={className} />;
    case 'code':
      return <Code2 className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'message':
      return <MessageSquareText className={className} />;
    case 'activity':
      return <Activity className={className} />;
    case 'languages':
      return <Languages className={className} />;
    case 'wrench':
    default:
      return <Wrench className={className} />;
  }
}

export function ProgressRing({
  progress,
  size = 36,
  strokeWidth = 3,
  color = '#B50F31',
  children,
}: {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  color?: string;
  children?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(1, progress));
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          className="text-[var(--border-strong)] opacity-60"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex items-center justify-center">{children}</div>
      )}
    </div>
  );
}
