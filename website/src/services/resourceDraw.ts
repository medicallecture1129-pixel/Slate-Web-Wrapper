/**
 * Resource library (F25) — ported 1:1 from Android
 * `ui/components/ResourceLibraryRenderer.kt`: same 28 catalog items, same ids
 * (`chem.beaker`, `phys.prism`, …), same titles (EN/BN), same default colours,
 * and the same vector drawing for every item.
 *
 * Legacy web ids (`chem_beaker`, …) from the earlier web catalog are mapped to
 * their closest Android id in `resolveResourceId` so annotations saved before
 * this port still render.
 */

export type ResourceCategory = 'CHEMISTRY' | 'PHYSICS' | 'MATH' | 'ENGLISH';

export interface ResourceCatalogItem {
  id: string;
  titleEn: string;
  titleBn: string;
  category: ResourceCategory;
  subtitle: string;
  defaultColorArgb: number;
}

const item = (
  id: string,
  titleEn: string,
  titleBn: string,
  category: ResourceCategory,
  defaultColorArgb: number,
): ResourceCatalogItem => ({
  id,
  titleEn,
  titleBn,
  category,
  subtitle: titleEn,
  defaultColorArgb: defaultColorArgb | 0,
});

export const ResourceCatalog: ResourceCatalogItem[] = [
  // Chemistry Lab (15 items per F25 spec)
  item('chem.atomic_structure', 'Atomic structure', 'পরমাণুর গঠন', 'CHEMISTRY', 0xff2563eb),
  item('chem.periodic_table', 'Periodic table', 'পর্যায় সারণি', 'CHEMISTRY', 0xff0f766e),
  item('chem.beaker', 'Beaker', 'বিকার', 'CHEMISTRY', 0xff0284c7),
  item('chem.conical_flask', 'Conical flask', 'কনিক্যাল ফ্লাস্ক', 'CHEMISTRY', 0xff0369a1),
  item('chem.gas_vessel', 'Gas collecting vessel', 'গ্যাস পাত্র', 'CHEMISTRY', 0xff0d9488),
  item('chem.test_tube', 'Test tube', 'টেস্ট টিউব', 'CHEMISTRY', 0xff2563eb),
  item('chem.u_tube', 'U-tube', 'ইউ-টিউব', 'CHEMISTRY', 0xff4f46e5),
  item('chem.round_flask', 'Flask', 'গোল ফ্লাস্ক', 'CHEMISTRY', 0xff0284c7),
  item('chem.distillation_flask', 'Distillation flask', 'পাতন ফ্লাস্ক', 'CHEMISTRY', 0xff0f766e),
  item('chem.acid_burette', 'Acid burette', 'অ্যাসিড বুরেট', 'CHEMISTRY', 0xffdc2626),
  item('chem.base_burette', 'Base burette', 'ক্ষার বুরেট', 'CHEMISTRY', 0xff2563eb),
  item('chem.funnel', 'Funnel', 'ফানেল', 'CHEMISTRY', 0xff334155),
  item('chem.spherical_funnel', 'Spherical funnel', 'গোলক ফানেল', 'CHEMISTRY', 0xff0284c7),
  item('chem.tripod', 'Tripod', 'তেপায়া স্ট্যান্ড', 'CHEMISTRY', 0xff1e293b),
  item('chem.bunsen_burner', 'Bunsen burner', 'বুনসেন বার্নার', 'CHEMISTRY', 0xffd97706),

  // Physics (5 items)
  item('phys.prism', 'Optical prism', 'প্রিজম', 'PHYSICS', 0xff7c3aed),
  item('phys.circuit_bulb', 'Circuit bulb', 'বৈদ্যুতিক বাল্ব', 'PHYSICS', 0xffd97706),
  item('phys.magnet', 'Horseshoe magnet', 'চুম্বক', 'PHYSICS', 0xffdc2626),
  item('phys.pulley', 'Pulley system', 'কপিকল', 'PHYSICS', 0xff334155),
  item('phys.lens', 'Convex lens', 'উত্তল লেন্স', 'PHYSICS', 0xff0284c7),

  // Math (5 items)
  item('math.axes_xy', 'XY Coordinate axes', 'XY স্থানাঙ্ক অক্ষ', 'MATH', 0xff0f172a),
  item('math.cube_3d', '3D Cube', 'ঘনক', 'MATH', 0xff2563eb),
  item('math.cylinder', '3D Cylinder', 'সিলিন্ডার', 'MATH', 0xff059669),
  item('math.cone', '3D Cone', 'শঙ্কু', 'MATH', 0xff9333ea),
  item('math.parabola', 'Parabola curve', 'পরাবৃত্ত', 'MATH', 0xffdc2626),

  // English / Language (3 items)
  item('eng.story_frame', 'Story storyboard frame', 'গল্পের ফ্রেম', 'ENGLISH', 0xff0f766e),
  item('eng.speech_bubble', 'Dialogue bubble', 'কথোপকথন বেলুন', 'ENGLISH', 0xff2563eb),
  item('eng.grammar_tree', 'Sentence tree', 'বাক্য কাঠামো', 'ENGLISH', 0xff7c3aed),
];

export function findResource(id: string | null | undefined): ResourceCatalogItem | undefined {
  if (!id) return undefined;
  return ResourceCatalog.find((r) => r.id === resolveResourceId(id));
}

/** Map pre-port web ids onto the Android ids (closest visual equivalent). */
const LEGACY_ID_MAP: Record<string, string> = {
  chem_beaker: 'chem.beaker',
  chem_erlenmeyer: 'chem.conical_flask',
  chem_round_flask: 'chem.round_flask',
  chem_test_tube: 'chem.test_tube',
  chem_grad_cylinder: 'chem.gas_vessel',
  chem_burette: 'chem.acid_burette',
  chem_funnel: 'chem.funnel',
  chem_burner: 'chem.bunsen_burner',
  chem_tripod: 'chem.tripod',
  chem_pipette: 'chem.spherical_funnel',
  chem_mortar: 'chem.round_flask',
  chem_benzene: 'chem.atomic_structure',
  chem_cyclohexane: 'chem.atomic_structure',
  chem_atom: 'chem.atomic_structure',
  chem_periodic: 'chem.periodic_table',
  phys_circuit: 'phys.circuit_bulb',
  phys_prism: 'phys.prism',
  phys_lens: 'phys.lens',
  phys_pendulum: 'phys.pulley',
  phys_magnet: 'phys.magnet',
  math_axes: 'math.axes_xy',
  math_sine: 'math.parabola',
  math_parabola: 'math.parabola',
  math_cube: 'math.cube_3d',
  math_cone: 'math.cone',
  eng_venn: 'eng.story_frame',
  eng_mindmap: 'eng.grammar_tree',
  eng_timeline: 'eng.story_frame',
};

export function resolveResourceId(id: string): string {
  return LEGACY_ID_MAP[id] ?? id;
}

/**
 * Draw one resource object into the rect (x, y, w, h) — a direct port of
 * Android `ResourceLibraryRenderer.drawResourceOnAndroidCanvas`, including its
 * paint weights (stroke = unit*0.042 clamped 2..8, thin = unit*0.025 clamped
 * 1.2..5), liquid/glass fills and labels.
 */
export function drawResourceOnCanvas(
  ctx: CanvasRenderingContext2D,
  resourceIdRaw: string,
  x: number,
  y: number,
  wIn: number,
  hIn: number,
  strokeColor: string,
): void {
  const resourceId = resolveResourceId(resourceIdRaw);
  const w = Math.max(8, wIn);
  const h = Math.max(8, hIn);
  const l = x;
  const t = y;
  const cx = l + w * 0.5;
  const cy = t + h * 0.5;
  const unit = Math.min(w, h);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const strokeW = Math.min(8, Math.max(2, unit * 0.042));
  const thinW = Math.min(5, Math.max(1.2, unit * 0.025));
  const liquid = 'rgba(56,189,248,0.42)';
  const glass = 'rgba(255,255,255,0.28)';

  const line = (x1: number, y1: number, x2: number, y2: number, width = strokeW, color = strokeColor) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  const rect = (rx: number, ry: number, rw: number, rh: number, width = strokeW) => {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = width;
    ctx.strokeRect(rx, ry, rw, rh);
  };
  const fillRectC = (rx: number, ry: number, rw: number, rh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(rx, ry, rw, rh);
  };
  const circle = (ccx: number, ccy: number, r: number, width = strokeW) => {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(ccx, ccy, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  const fillCircle = (ccx: number, ccy: number, r: number, color = strokeColor) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ccx, ccy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const ellipse = (ccx: number, ccy: number, rx: number, ry: number, width = strokeW) => {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.ellipse(ccx, ccy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  };
  const fillEllipse = (ccx: number, ccy: number, rx: number, ry: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(ccx, ccy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  const roundRectPath = (rx: number, ry: number, rw: number, rh: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, Math.min(r, rw / 2, rh / 2));
  };
  const label = (text: string, tx: number, ty: number) => {
    ctx.fillStyle = strokeColor;
    ctx.font = `700 ${Math.min(28, Math.max(8, unit * 0.14))}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, tx, ty);
  };
  const pathStroke = (build: () => void, width = strokeW) => {
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = width;
    ctx.beginPath();
    build();
    ctx.stroke();
  };
  const pathFill = (build: () => void, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    build();
    ctx.fill();
  };

  switch (resourceId) {
    case 'chem.atomic_structure': {
      const rOrbitX = w * 0.4;
      const rOrbitY = h * 0.16;
      for (const deg of [0, 60, -60]) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = thinW;
        ctx.beginPath();
        ctx.ellipse(0, 0, rOrbitX, rOrbitY, 0, 0, Math.PI * 2);
        ctx.stroke();
        fillCircle(rOrbitX * 0.85, 0, unit * 0.04);
        ctx.restore();
      }
      fillCircle(cx, cy, unit * 0.095);
      break;
    }
    case 'chem.periodic_table': {
      const gx = l + w * 0.08;
      const gy = t + h * 0.18;
      const gw = w * 0.84;
      const gh = h * 0.64;
      const cols = 9;
      const rows = 5;
      const cw = gw / cols;
      const ch = gh / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (r === 0 && c >= 1 && c <= 7) continue;
          if (r >= 1 && r <= 2 && c >= 2 && c <= 5) continue;
          const cellX = gx + c * cw + 1;
          const cellY = gy + r * ch + 1;
          const tint = c === 0 ? 'rgba(252,165,165,0.7)' : c >= 7 ? 'rgba(147,197,253,0.7)' : 'rgba(187,247,208,0.7)';
          fillRectC(cellX, cellY, cw - 2, ch - 2, tint);
          rect(cellX, cellY, cw - 2, ch - 2, thinW);
        }
      }
      break;
    }
    case 'chem.beaker': {
      const bl = l + w * 0.24;
      const br = l + w * 0.78;
      const bt = t + h * 0.16;
      const bb = t + h * 0.88;
      const liqT = t + h * 0.52;
      fillRectC(bl, bt, br - bl, bb - bt, glass);
      fillRectC(bl, liqT, br - bl, bb - liqT, liquid);
      pathStroke(() => {
        ctx.moveTo(bl - w * 0.05, bt);
        ctx.lineTo(bl, bt + h * 0.06);
        ctx.lineTo(bl, bb);
        ctx.lineTo(br, bb);
        ctx.lineTo(br, bt);
      });
      for (let i = 1; i <= 4; i++) {
        const yy = bt + (bb - bt) * (i / 5);
        line(bl + w * 0.06, yy, bl + w * 0.18, yy, thinW);
      }
      break;
    }
    case 'chem.conical_flask': {
      const neckL = cx - w * 0.1;
      const neckR = cx + w * 0.1;
      const topY = t + h * 0.12;
      const neckB = t + h * 0.38;
      const botL = l + w * 0.18;
      const botR = l + w * 0.82;
      const botY = t + h * 0.88;
      pathFill(() => {
        ctx.moveTo(l + w * 0.27, t + h * 0.62);
        ctx.lineTo(l + w * 0.73, t + h * 0.62);
        ctx.lineTo(botR, botY);
        ctx.lineTo(botL, botY);
        ctx.closePath();
      }, liquid);
      pathStroke(() => {
        ctx.moveTo(neckL - w * 0.03, topY);
        ctx.lineTo(neckR + w * 0.03, topY);
        ctx.moveTo(neckL, topY);
        ctx.lineTo(neckL, neckB);
        ctx.lineTo(botL, botY);
        ctx.lineTo(botR, botY);
        ctx.lineTo(neckR, neckB);
        ctx.lineTo(neckR, topY);
      });
      break;
    }
    case 'chem.gas_vessel': {
      const vl = l + w * 0.25;
      const vr = l + w * 0.75;
      const vt = t + h * 0.16;
      const vb = t + h * 0.88;
      roundRectPath(vl, vt, vr - vl, vb - vt, unit * 0.08);
      ctx.fillStyle = glass;
      ctx.fill();
      roundRectPath(vl, vt, vr - vl, vb - vt, unit * 0.08);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
      line(vl - w * 0.04, vt, vr + w * 0.04, vt);
      pathStroke(() => {
        ctx.moveTo(cx, vt - h * 0.05);
        ctx.lineTo(cx, t + h * 0.45);
        ctx.moveTo(cx, vt - h * 0.05);
        ctx.quadraticCurveTo(l + w * 0.85, vt - h * 0.08, l + w * 0.86, t + h * 0.65);
      }, thinW);
      break;
    }
    case 'chem.test_tube': {
      const tl = cx - w * 0.12;
      const tr = cx + w * 0.12;
      const tt = t + h * 0.12;
      const tb = t + h * 0.88;
      const rad = w * 0.12;
      roundRectPath(tl, t + h * 0.5, tr - tl, tb - (t + h * 0.5), rad);
      ctx.fillStyle = liquid;
      ctx.fill();
      roundRectPath(tl, tt, tr - tl, tb - tt, rad);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
      line(tl - w * 0.05, tt, tr + w * 0.05, tt);
      break;
    }
    case 'chem.u_tube': {
      const lw = w * 0.14;
      const leftCx = l + w * 0.3;
      const rightCx = l + w * 0.7;
      const topY = t + h * 0.14;
      const bendY = t + h * 0.64;
      line(leftCx - lw / 2, topY, leftCx - lw / 2, bendY);
      line(leftCx + lw / 2, topY, leftCx + lw / 2, bendY);
      line(rightCx - lw / 2, topY, rightCx - lw / 2, bendY);
      line(rightCx + lw / 2, topY, rightCx + lw / 2, bendY);
      // Outer + inner U bends (Android drawArc 0..180 over the bend rects)
      const outerCx = (leftCx - lw / 2 + (rightCx + lw / 2)) / 2;
      const outerCy = (bendY - w * 0.2 + (t + h * 0.88)) / 2;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.ellipse(outerCx, outerCy, (rightCx + lw / 2 - (leftCx - lw / 2)) / 2, (t + h * 0.88 - (bendY - w * 0.2)) / 2, 0, 0, Math.PI);
      ctx.stroke();
      const innerCx = (leftCx + lw / 2 + (rightCx - lw / 2)) / 2;
      const innerCy = (bendY - w * 0.12 + (t + h * 0.76)) / 2;
      ctx.beginPath();
      ctx.ellipse(innerCx, innerCy, (rightCx - lw / 2 - (leftCx + lw / 2)) / 2, (t + h * 0.76 - (bendY - w * 0.12)) / 2, 0, 0, Math.PI);
      ctx.stroke();
      break;
    }
    case 'chem.round_flask': {
      const bulbR = unit * 0.28;
      const bulbCy = t + h * 0.6;
      fillCircle(cx, bulbCy, bulbR, glass);
      ctx.fillStyle = liquid;
      ctx.beginPath();
      ctx.arc(cx, bulbCy, bulbR, (10 * Math.PI) / 180, (170 * Math.PI) / 180);
      ctx.closePath();
      ctx.fill();
      circle(cx, bulbCy, bulbR);
      const nl = cx - unit * 0.08;
      const nr = cx + unit * 0.08;
      line(nl, t + h * 0.1, nl, bulbCy - bulbR * 0.9);
      line(nr, t + h * 0.1, nr, bulbCy - bulbR * 0.9);
      line(nl - unit * 0.04, t + h * 0.1, nr + unit * 0.04, t + h * 0.1);
      break;
    }
    case 'chem.distillation_flask': {
      const bulbR = unit * 0.26;
      const bulbCx = l + w * 0.42;
      const bulbCy = t + h * 0.62;
      fillCircle(bulbCx, bulbCy, bulbR, glass);
      circle(bulbCx, bulbCy, bulbR);
      const nl = bulbCx - unit * 0.07;
      const nr = bulbCx + unit * 0.07;
      line(nl, t + h * 0.1, nl, bulbCy - bulbR * 0.9);
      line(nr, t + h * 0.1, nr, bulbCy - bulbR * 0.9);
      line(nl - unit * 0.04, t + h * 0.1, nr + unit * 0.04, t + h * 0.1);
      line(nr, t + h * 0.24, l + w * 0.88, t + h * 0.42);
      break;
    }
    case 'chem.acid_burette':
    case 'chem.base_burette': {
      const bl = cx - w * 0.08;
      const br = cx + w * 0.08;
      const bt = t + h * 0.08;
      const bb = t + h * 0.68;
      fillRectC(bl, t + h * 0.24, br - bl, bb - (t + h * 0.24), liquid);
      rect(bl, bt, br - bl, bb - bt);
      for (let i = 1; i <= 6; i++) {
        const yy = bt + (bb - bt) * (i / 7);
        line(bl, yy, cx, yy, thinW);
      }
      if (resourceId === 'chem.acid_burette') {
        line(bl - w * 0.12, t + h * 0.74, br + w * 0.12, t + h * 0.74);
        fillCircle(cx, t + h * 0.74, unit * 0.06);
      } else {
        circle(cx, t + h * 0.74, unit * 0.055);
      }
      line(cx, bb, cx, t + h * 0.92);
      label(resourceId === 'chem.acid_burette' ? 'H+' : 'OH-', cx + w * 0.24, t + h * 0.35);
      break;
    }
    case 'chem.funnel': {
      const build = () => {
        ctx.moveTo(l + w * 0.16, t + h * 0.18);
        ctx.lineTo(l + w * 0.84, t + h * 0.18);
        ctx.lineTo(cx + w * 0.05, t + h * 0.56);
        ctx.lineTo(cx + w * 0.05, t + h * 0.9);
        ctx.lineTo(cx - w * 0.05, t + h * 0.84);
        ctx.lineTo(cx - w * 0.05, t + h * 0.56);
        ctx.closePath();
      };
      pathFill(build, glass);
      pathStroke(build);
      break;
    }
    case 'chem.spherical_funnel': {
      const r = unit * 0.24;
      const fy = t + h * 0.42;
      fillCircle(cx, fy, r, glass);
      circle(cx, fy, r);
      line(cx - unit * 0.07, t + h * 0.1, cx + unit * 0.07, t + h * 0.1);
      line(cx - unit * 0.05, t + h * 0.1, cx - unit * 0.05, fy - r * 0.9);
      line(cx + unit * 0.05, t + h * 0.1, cx + unit * 0.05, fy - r * 0.9);
      line(cx, fy + r, cx, t + h * 0.9);
      line(cx - w * 0.1, t + h * 0.76, cx + w * 0.1, t + h * 0.76);
      break;
    }
    case 'chem.tripod': {
      const ringY = t + h * 0.28;
      ellipse(cx, ringY, w * 0.3, h * 0.06);
      line(l + w * 0.26, ringY + h * 0.04, l + w * 0.14, t + h * 0.88);
      line(cx, ringY + h * 0.06, cx, t + h * 0.88);
      line(l + w * 0.74, ringY + h * 0.04, l + w * 0.86, t + h * 0.88);
      break;
    }
    case 'chem.bunsen_burner': {
      pathFill(() => {
        ctx.moveTo(cx, t + h * 0.08);
        ctx.quadraticCurveTo(cx + w * 0.14, t + h * 0.24, cx + w * 0.06, t + h * 0.36);
        ctx.lineTo(cx - w * 0.06, t + h * 0.36);
        ctx.quadraticCurveTo(cx - w * 0.14, t + h * 0.24, cx, t + h * 0.08);
        ctx.closePath();
      }, '#f97316');
      rect(cx - w * 0.06, t + h * 0.36, w * 0.12, h * 0.42);
      line(l + w * 0.22, t + h * 0.86, l + w * 0.78, t + h * 0.86);
      line(cx - w * 0.12, t + h * 0.78, cx + w * 0.12, t + h * 0.78);
      break;
    }
    case 'phys.prism': {
      const build = () => {
        ctx.moveTo(cx, t + h * 0.18);
        ctx.lineTo(l + w * 0.82, t + h * 0.82);
        ctx.lineTo(l + w * 0.18, t + h * 0.82);
        ctx.closePath();
      };
      pathFill(build, glass);
      pathStroke(build);
      line(l + w * 0.05, t + h * 0.56, l + w * 0.34, t + h * 0.5, thinW);
      const spectrum = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6'];
      spectrum.forEach((col, idx) => {
        line(l + w * 0.65, t + h * 0.5, l + w * 0.94, t + h * (0.44 + idx * 0.09), thinW, col);
      });
      break;
    }
    case 'phys.circuit_bulb': {
      fillCircle(cx, t + h * 0.42, unit * 0.24, glass);
      circle(cx, t + h * 0.42, unit * 0.24);
      line(cx - unit * 0.08, t + h * 0.66, cx - unit * 0.08, t + h * 0.46, thinW);
      line(cx + unit * 0.08, t + h * 0.66, cx + unit * 0.08, t + h * 0.46, thinW);
      line(cx - unit * 0.08, t + h * 0.46, cx + unit * 0.08, t + h * 0.46, thinW);
      rect(cx - unit * 0.1, t + h * 0.68, unit * 0.2, h * 0.16);
      break;
    }
    case 'phys.magnet': {
      const r = unit * 0.3;
      const arcCy = (t + h * 0.14 + (t + h * 0.74)) / 2;
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.ellipse(cx, arcCy, r, (h * 0.6) / 2, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
      line(cx - r, t + h * 0.44, cx - r, t + h * 0.84);
      line(cx + r, t + h * 0.44, cx + r, t + h * 0.84);
      label('N', cx - r, t + h * 0.95);
      label('S', cx + r, t + h * 0.95);
      break;
    }
    case 'phys.pulley': {
      const wr = unit * 0.2;
      circle(cx, t + h * 0.32, wr);
      line(cx, t + h * 0.08, cx, t + h * 0.32, thinW);
      line(cx - wr, t + h * 0.32, cx - wr, t + h * 0.8, thinW);
      line(cx + wr, t + h * 0.32, cx + wr, t + h * 0.84, thinW);
      rect(cx - wr - w * 0.09, t + h * 0.76, w * 0.18, h * 0.16);
      break;
    }
    case 'phys.lens': {
      const build = () => {
        ctx.moveTo(cx, t + h * 0.12);
        ctx.quadraticCurveTo(cx + w * 0.32, cy, cx, t + h * 0.88);
        ctx.quadraticCurveTo(cx - w * 0.32, cy, cx, t + h * 0.12);
        ctx.closePath();
      };
      pathFill(build, glass);
      pathStroke(build);
      line(l + w * 0.08, cy, l + w * 0.92, cy, thinW);
      break;
    }
    case 'math.axes_xy': {
      line(cx, t + h * 0.1, cx, t + h * 0.9);
      line(l + w * 0.1, cy, l + w * 0.9, cy);
      label('Y', cx + w * 0.08, t + h * 0.18);
      label('X', l + w * 0.88, cy - h * 0.06);
      break;
    }
    case 'math.cube_3d': {
      const f = { l: l + w * 0.16, t: t + h * 0.3, r: l + w * 0.68, b: t + h * 0.84 };
      const b = { l: l + w * 0.34, t: t + h * 0.14, r: l + w * 0.86, b: t + h * 0.68 };
      fillRectC(f.l, f.t, f.r - f.l, f.b - f.t, glass);
      rect(f.l, f.t, f.r - f.l, f.b - f.t);
      rect(b.l, b.t, b.r - b.l, b.b - b.t, thinW);
      line(f.l, f.t, b.l, b.t);
      line(f.r, f.t, b.r, b.t);
      line(f.l, f.b, b.l, b.b, thinW);
      line(f.r, f.b, b.r, b.b);
      break;
    }
    case 'math.cylinder': {
      const topCy = t + h * 0.22;
      const botCy = t + h * 0.8;
      const rx = w * 0.28;
      const ry = h * 0.08;
      fillEllipse(cx, topCy, rx, ry, glass);
      ellipse(cx, topCy, rx, ry);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.ellipse(cx, botCy, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
      line(cx - rx, topCy, cx - rx, botCy);
      line(cx + rx, topCy, cx + rx, botCy);
      break;
    }
    case 'math.cone': {
      const baseCy = t + h * 0.8;
      const rx = w * 0.3;
      const ry = h * 0.08;
      fillEllipse(cx, baseCy, rx, ry, glass);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.beginPath();
      ctx.ellipse(cx, baseCy, rx, ry, 0, 0, Math.PI);
      ctx.stroke();
      line(cx, t + h * 0.12, cx - rx, baseCy);
      line(cx, t + h * 0.12, cx + rx, baseCy);
      break;
    }
    case 'math.parabola': {
      line(cx, t + h * 0.1, cx, t + h * 0.9, thinW);
      line(l + w * 0.1, t + h * 0.8, l + w * 0.9, t + h * 0.8, thinW);
      pathStroke(() => {
        ctx.moveTo(l + w * 0.18, t + h * 0.16);
        ctx.quadraticCurveTo(cx, t + h * 1.44, l + w * 0.82, t + h * 0.16);
      });
      break;
    }
    case 'eng.story_frame': {
      const rx = l + w * 0.12;
      const ry = t + h * 0.16;
      const rw = w * 0.76;
      const rh = h * 0.68;
      roundRectPath(rx, ry, rw, rh, unit * 0.08);
      ctx.fillStyle = glass;
      ctx.fill();
      roundRectPath(rx, ry, rw, rh, unit * 0.08);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
      line(rx + w * 0.1, t + h * 0.42, rx + rw - w * 0.1, t + h * 0.42, thinW);
      line(rx + w * 0.1, t + h * 0.62, rx + rw - w * 0.16, t + h * 0.62, thinW);
      break;
    }
    case 'eng.speech_bubble': {
      const rx = l + w * 0.12;
      const ry = t + h * 0.16;
      const rw = w * 0.76;
      const rh = h * 0.52;
      roundRectPath(rx, ry, rw, rh, unit * 0.16);
      ctx.fillStyle = glass;
      ctx.fill();
      roundRectPath(rx, ry, rw, rh, unit * 0.16);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = strokeW;
      ctx.stroke();
      pathStroke(() => {
        ctx.moveTo(l + w * 0.3, ry + rh);
        ctx.lineTo(l + w * 0.22, t + h * 0.88);
        ctx.lineTo(l + w * 0.45, ry + rh);
      });
      break;
    }
    case 'eng.grammar_tree': {
      label('S', cx, t + h * 0.2);
      line(cx, t + h * 0.24, l + w * 0.28, t + h * 0.56);
      line(cx, t + h * 0.24, l + w * 0.72, t + h * 0.56);
      label('NP', l + w * 0.28, t + h * 0.74);
      label('VP', l + w * 0.72, t + h * 0.74);
      break;
    }
    default: {
      rect(l + w * 0.15, t + h * 0.15, w * 0.7, h * 0.7);
    }
  }
  ctx.restore();
}
