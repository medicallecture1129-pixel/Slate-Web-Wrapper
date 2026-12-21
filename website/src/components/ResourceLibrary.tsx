import React, { useEffect, useRef } from 'react';
import { argbToCss } from '../theme/themes';
import { drawResourceOnCanvas, ResourceCatalogItem } from '../services/resourceDraw';

export function ResourceCanvasPreview({
  item,
  size = 44,
  colorCss,
}: {
  item: ResourceCatalogItem;
  size?: number;
  colorCss?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);
    drawResourceOnCanvas(ctx, item.id, 2, 2, size - 4, size - 4, colorCss || argbToCss(item.defaultColorArgb));
  }, [item, size, colorCss]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="shrink-0" />;
}
