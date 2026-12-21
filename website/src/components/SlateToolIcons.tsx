import React from 'react';
import { PenStyle, ShapeKind } from '../types/models';

export type SlateToolIconKind =
  | 'HAND_PAN'
  | 'SELECT_RECT'
  | 'SELECT_LASSO'
  | 'PEN_BALLPOINT'
  | 'PEN_HARD_TIPPED'
  | 'PEN_FOUNTAIN'
  | 'PEN_PENCIL'
  | 'PEN_MARKER'
  | 'PEN_BRUSH'
  | 'PEN_CALLIGRAPHY'
  | 'HIGHLIGHTER'
  | 'ERASER_STROKE'
  | 'ERASER_PIXEL'
  | 'LASER_POINTER'
  | 'TEXT_TOOL'
  | 'SHAPE_TOOL'
  | 'INSERT_TOOL'
  | 'TREASURE_BOX'
  | 'ADD_PAGE';

export function penStyleToIconKind(style: PenStyle): SlateToolIconKind {
  switch (style) {
    case 'HARD_TIPPED': return 'PEN_HARD_TIPPED';
    case 'FOUNTAIN': return 'PEN_FOUNTAIN';
    case 'PENCIL': return 'PEN_PENCIL';
    case 'MARKER': return 'PEN_MARKER';
    case 'BRUSH': return 'PEN_BRUSH';
    case 'CALLIGRAPHY': return 'PEN_CALLIGRAPHY';
    default: return 'PEN_BALLPOINT';
  }
}

export function SlateToolSvgIcon({
  kind,
  size = 20,
  color = 'currentColor',
  inkColor,
  className = '',
}: {
  kind: SlateToolIconKind;
  size?: number;
  color?: string;
  inkColor?: string;
  className?: string;
}) {
  const tip = inkColor ?? color;
  switch (kind) {
    case 'HAND_PAN':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M18 11V6a2 2 0 0 0-4 0v4" />
          <path d="M14 10V4a2 2 0 0 0-4 0v6" />
          <path d="M10 10.5V6a2 2 0 0 0-4 0v8" />
          <path d="M6 14v-1a2 2 0 0 0-4 0v2c0 4.4 3.6 7 8 7h2a7 7 0 0 0 7-7v-4a2 2 0 0 0-4 0" />
        </svg>
      );
    case 'SELECT_RECT':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeDasharray="3 2.5" strokeLinecap="round" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <circle cx="4" cy="4" r="1.5" fill={tip} stroke="none" />
          <circle cx="20" cy="4" r="1.5" fill={tip} stroke="none" />
          <circle cx="4" cy="20" r="1.5" fill={tip} stroke="none" />
          <circle cx="20" cy="20" r="1.5" fill={tip} stroke="none" />
        </svg>
      );
    case 'SELECT_LASSO':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" className={className}>
          <ellipse cx="12" cy="10" rx="8" ry="5.5" strokeDasharray="3 2.5" />
          <circle cx="8" cy="15.5" r="2" fill={tip} />
          <path d="M8 17.5c0 2 2 3 4 3" />
        </svg>
      );
    case 'PEN_FOUNTAIN':
    case 'PEN_CALLIGRAPHY':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M12 2l5 8-3 8H10l-3-8 5-8z" />
          <path d="M12 2v8" stroke={tip} />
          <circle cx="12" cy="11" r="1.4" fill={tip} stroke="none" />
          <path d="M9 21h6" stroke={tip} strokeWidth="2.2" />
        </svg>
      );
    case 'PEN_PENCIL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
          <path d="M14.5 5.5l4 4" stroke={tip} />
        </svg>
      );
    case 'PEN_MARKER':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M4 20h16" stroke={tip} strokeWidth="2.5" />
          <path d="M7 16L17 6l3 3-10 10H7v-3z" />
        </svg>
      );
    case 'PEN_BRUSH':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M9.06 11.9l8.07-8.06a2.85 2.85 0 1 1 4.03 4.03l-8.06 8.08" />
          <path d="M7.07 14.94c-1.66 0-3 1.35-3 3.02 0 1.33-2.5 1.52-2 2.02 1.08 1.1 2.49 2.02 4 2.02 2.2 0 4-1.8 4-4.04a3.01 3.01 0 0 0-3-3.02z" fill={tip} fillOpacity="0.28" stroke={tip} />
        </svg>
      );
    case 'PEN_HARD_TIPPED':
    case 'PEN_BALLPOINT':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M18 2l4 4-12 12-5 1 1-5L18 2z" />
          <path d="M5 19l-2 2" stroke={tip} strokeWidth="2.4" />
          <path d="M15 5l4 4" stroke={tip} />
        </svg>
      );
    case 'HIGHLIGHTER':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M9 11l-6 6v3h9l3-3" />
          <path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" />
          <rect x="3" y="19" width="16" height="3" rx="1" fill={tip} fillOpacity="0.55" stroke="none" />
        </svg>
      );
    case 'ERASER_STROKE':
    case 'ERASER_PIXEL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M20 20H7L3 16c-.8-.8-.8-2 0-2.8L13.4 2.8c.8-.8 2-.8 2.8 0L21 7.6c.8.8.8 2 0 2.8L11.4 20" />
          <path d="M7.5 11.5l5 5" stroke={tip} />
          {kind === 'ERASER_PIXEL' && <circle cx="19" cy="17" r="2" fill={tip} stroke="none" />}
        </svg>
      );
    case 'LASER_POINTER':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" className={className}>
          <circle cx="8" cy="8" r="3" fill={tip} stroke={tip} />
          <path d="M8 2v2M8 12v2M2 8h2M12 8h2M3.8 3.8l1.4 1.4M10.8 10.8l1.4 1.4" stroke={tip} />
          <path d="M11 11l9 9" strokeWidth="2.4" />
        </svg>
      );
    case 'TEXT_TOOL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" className={className}>
          <path d="M5 6h14M12 6v13M9 19h6" />
        </svg>
      );
    case 'SHAPE_TOOL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" className={className}>
          <rect x="3" y="10" width="10" height="10" rx="1.5" />
          <circle cx="16" cy="8" r="5" stroke={tip} />
        </svg>
      );
    case 'INSERT_TOOL':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" className={className}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <path d="M12 8v8M8 12h8" stroke={tip} />
        </svg>
      );
    case 'TREASURE_BOX':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" className={className}>
          <path d="M3 10h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-9z" />
          <path d="M3 10l2-5h14l2 5" />
          <path d="M10 10v4h4v-4" stroke={tip} />
        </svg>
      );
    case 'ADD_PAGE':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6" />
          <path d="M12 12v6M9 15h6" stroke={tip} />
        </svg>
      );
  }
}

export function ShapeSvgPreview({
  kind,
  size = 20,
  color = 'currentColor',
}: {
  kind: ShapeKind;
  size?: number;
  color?: string;
}) {
  const renderPath = () => {
    switch (kind) {
      case 'LINE': return <line x1="4" y1="20" x2="20" y2="4" />;
      case 'ARROW': return <><line x1="4" y1="19" x2="19" y2="5" /><polyline points="11 5 19 5 19 13" /></>;
      case 'DOUBLE_ARROW': return <><line x1="4" y1="12" x2="20" y2="12" /><polyline points="8 8 4 12 8 16" /><polyline points="16 8 20 12 16 16" /></>;
      case 'RECTANGLE': return <rect x="3" y="6" width="18" height="12" />;
      case 'ROUNDED_RECT': return <rect x="3" y="6" width="18" height="12" rx="3" />;
      case 'SQUARE': return <rect x="5" y="5" width="14" height="14" />;
      case 'ROUNDED_SQUARE': return <rect x="5" y="5" width="14" height="14" rx="3" />;
      case 'CIRCLE': return <circle cx="12" cy="12" r="8" />;
      case 'OVAL': return <ellipse cx="12" cy="12" rx="9" ry="6" />;
      case 'TRIANGLE': return <polygon points="12 4 20 19 4 19" />;
      case 'RIGHT_TRIANGLE': return <polygon points="5 5 20 19 5 19" />;
      case 'PENTAGON': return <polygon points="12 3 20 9 17 19 7 19 4 9" />;
      case 'HEXAGON': return <polygon points="12 3 19.5 7.5 19.5 16.5 12 21 4.5 16.5 4.5 7.5" />;
      case 'OCTAGON': return <polygon points="8.5 3.5 15.5 3.5 20.5 8.5 20.5 15.5 15.5 20.5 8.5 20.5 3.5 15.5 3.5 8.5" />;
      case 'STAR': return <polygon points="12 3 14.8 8.8 21 9.6 16.5 14 17.6 20 12 17 6.4 20 7.5 14 3 9.6 9.2 8.8" />;
      case 'HEART': return <path d="M12 20s-7-4.5-8.5-9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 4c-1.5 4.5-8.5 9-8.5 9z" />;
      case 'DIAMOND':
      case 'RHOMBUS': return <polygon points="12 3 20 12 12 21 4 12" />;
      case 'TRAPEZOID': return <polygon points="7 6 17 6 21 18 3 18" />;
      case 'PARALLELOGRAM': return <polygon points="7 6 20 6 17 18 4 18" />;
      case 'CALLOUT': return <path d="M4 5h16v10H10l-4 4v-4H4z" />;
      case 'CURVED_LINE': return <path d="M4 16Q12 4 20 16" />;
      case 'BRACKET': return <path d="M15 4c-4 0-5 2-5 5v1c0 1.5-1 2-2 2 1 0 2 .5 2 2v1c0 3 1 5 5 5" />;
      case 'CHECKMARK': return <polyline points="4 13 9.5 18.5 20 6" />;
      case 'CROSS': return <><line x1="5" y1="5" x2="19" y2="19" /><line x1="19" y1="5" x2="5" y2="19" /></>;
    }
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {renderPath()}
    </svg>
  );
}
