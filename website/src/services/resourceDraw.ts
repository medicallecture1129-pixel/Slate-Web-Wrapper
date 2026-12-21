export type ResourceCategory = 'CHEMISTRY' | 'PHYSICS' | 'MATH' | 'ENGLISH';

export interface ResourceCatalogItem {
  id: string;
  titleEn: string;
  titleBn: string;
  category: ResourceCategory;
  subtitle: string;
  defaultColorArgb: number;
}

export const ResourceCatalog: ResourceCatalogItem[] = [
  // Chemistry Lab Glassware & Molecular Diagrams (15)
  { id: 'chem_beaker', titleEn: 'Beaker', titleBn: 'বিকার', category: 'CHEMISTRY', subtitle: 'Graduated lab beaker', defaultColorArgb: 0xff0284c7 | 0 },
  { id: 'chem_erlenmeyer', titleEn: 'Erlenmeyer Flask', titleBn: 'কনিক্যাল ফ্লাস্ক', category: 'CHEMISTRY', subtitle: 'Conical titration flask', defaultColorArgb: 0xff0d9488 | 0 },
  { id: 'chem_round_flask', titleEn: 'Round-Bottom Flask', titleBn: 'গোলতলি ফ্লাস্ক', category: 'CHEMISTRY', subtitle: 'Boiling/distillation flask', defaultColorArgb: 0xff2563eb | 0 },
  { id: 'chem_test_tube', titleEn: 'Test Tube', titleBn: 'টেস্ট টিউব', category: 'CHEMISTRY', subtitle: 'Sample reaction tube', defaultColorArgb: 0xff0284c7 | 0 },
  { id: 'chem_grad_cylinder', titleEn: 'Graduated Cylinder', titleBn: 'মাপচোঙ', category: 'CHEMISTRY', subtitle: 'Volume measurement', defaultColorArgb: 0xff0891b2 | 0 },
  { id: 'chem_burette', titleEn: 'Burette & Stand', titleBn: 'ব্যুরেট ও স্ট্যান্ড', category: 'CHEMISTRY', subtitle: 'Titration setup', defaultColorArgb: 0xff334155 | 0 },
  { id: 'chem_funnel', titleEn: 'Filter Funnel', titleBn: 'ফানেল', category: 'CHEMISTRY', subtitle: 'Filtration funnel', defaultColorArgb: 0xff475569 | 0 },
  { id: 'chem_burner', titleEn: 'Bunsen Burner', titleBn: 'বুনসেন বার্নার', category: 'CHEMISTRY', subtitle: 'Heating flame', defaultColorArgb: 0xffea580c | 0 },
  { id: 'chem_tripod', titleEn: 'Tripod & Gauze', titleBn: 'ত্রিপদী স্ট্যান্ড', category: 'CHEMISTRY', subtitle: 'Lab stand with wire gauze', defaultColorArgb: 0xff334155 | 0 },
  { id: 'chem_pipette', titleEn: 'Dropper Pipette', titleBn: 'পিপেট', category: 'CHEMISTRY', subtitle: 'Reagent dropper', defaultColorArgb: 0xff0284c7 | 0 },
  { id: 'chem_mortar', titleEn: 'Mortar & Pestle', titleBn: 'হামানদিস্তা', category: 'CHEMISTRY', subtitle: 'Grinding crucible', defaultColorArgb: 0xff64748b | 0 },
  { id: 'chem_benzene', titleEn: 'Benzene Ring', titleBn: 'বেনজিন রিং', category: 'CHEMISTRY', subtitle: 'Aromatic C₆H₆', defaultColorArgb: 0xff1e293b | 0 },
  { id: 'chem_cyclohexane', titleEn: 'Cyclohexane Ring', titleBn: 'সাইক্লোহেক্সেন', category: 'CHEMISTRY', subtitle: 'Hexagonal C₆H₁₂', defaultColorArgb: 0xff1e293b | 0 },
  { id: 'chem_atom', titleEn: 'Bohr Atom Model', titleBn: 'বোর পরমাণু মডেল', category: 'CHEMISTRY', subtitle: 'Electron shells', defaultColorArgb: 0xff7c3aed | 0 },
  { id: 'chem_periodic', titleEn: 'Periodic Element Card', titleBn: 'মৌল কার্ড', category: 'CHEMISTRY', subtitle: 'Atomic number & mass', defaultColorArgb: 0xff059669 | 0 },

  // Physics Apparatus & Circuit Symbols (5)
  { id: 'phys_circuit', titleEn: 'Series Circuit', titleBn: 'বর্তনী (Circuit)', category: 'PHYSICS', subtitle: 'Battery + Resistor + Switch', defaultColorArgb: 0xffdc2626 | 0 },
  { id: 'phys_prism', titleEn: 'Optics Prism', titleBn: 'প্রিজম ও আলোক রশ্মি', category: 'PHYSICS', subtitle: 'Spectrum dispersion', defaultColorArgb: 0xff2563eb | 0 },
  { id: 'phys_lens', titleEn: 'Convex Lens', titleBn: 'উত্তল লেন্স', category: 'PHYSICS', subtitle: 'Focal point ray diagram', defaultColorArgb: 0xff0891b2 | 0 },
  { id: 'phys_pendulum', titleEn: 'Simple Pendulum', titleBn: 'সরল দোলক', category: 'PHYSICS', subtitle: 'Oscillation arc & θ', defaultColorArgb: 0xff475569 | 0 },
  { id: 'phys_magnet', titleEn: 'Bar Magnet & Field', titleBn: 'চুম্বক ক্ষেত্র', category: 'PHYSICS', subtitle: 'N-S poles & flux lines', defaultColorArgb: 0xffdc2626 | 0 },

  // Math Graphs, Conics & Solids (5)
  { id: 'math_axes', titleEn: 'Cartesian Axes', titleBn: 'স্থানাঙ্ক অক্ষ (X-Y)', category: 'MATH', subtitle: '4-quadrant coordinate plane', defaultColorArgb: 0xff1e293b | 0 },
  { id: 'math_sine', titleEn: 'Sine & Cosine Wave', titleBn: 'সাইন তরঙ্গ', category: 'MATH', subtitle: 'Trigonometric period', defaultColorArgb: 0xff2563eb | 0 },
  { id: 'math_parabola', titleEn: 'Parabola Curve', titleBn: 'পরাবৃত্ত (y = x²)', category: 'MATH', subtitle: 'Vertex & focus', defaultColorArgb: 0xff7c3aed | 0 },
  { id: 'math_cube', titleEn: '3D Cube & Cylinder', titleBn: 'ত্রিমাত্রিক ঘনক', category: 'MATH', subtitle: 'Dashed hidden edges', defaultColorArgb: 0xff0f172a | 0 },
  { id: 'math_cone', titleEn: 'Cone & Sphere', titleBn: 'শঙ্কু ও গোলক', category: 'MATH', subtitle: '3D geometry solid', defaultColorArgb: 0xff0d9488 | 0 },

  // English Grammar, Mind Maps & Organizers (3)
  { id: 'eng_venn', titleEn: 'Venn Diagram', titleBn: 'ভেন ডায়াগ্রাম', category: 'ENGLISH', subtitle: '2-circle comparison', defaultColorArgb: 0xff2563eb | 0 },
  { id: 'eng_mindmap', titleEn: 'Mind Map Hub', titleBn: 'মাইন্ড ম্যাপ', category: 'ENGLISH', subtitle: 'Central topic + 4 branches', defaultColorArgb: 0xff059669 | 0 },
  { id: 'eng_timeline', titleEn: 'Story Timeline', titleBn: 'টাইমলাইন চার্ট', category: 'ENGLISH', subtitle: '4-step sequence', defaultColorArgb: 0xffd97706 | 0 },
];

export function drawResourceOnCanvas(
  ctx: CanvasRenderingContext2D,
  resourceId: string,
  x: number,
  y: number,
  w: number,
  h: number,
  strokeColor: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 100, h / 100);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (resourceId) {
    case 'chem_beaker': {
      ctx.beginPath();
      ctx.moveTo(24, 18);
      ctx.lineTo(28, 22);
      ctx.lineTo(28, 84);
      ctx.quadraticCurveTo(28, 88, 33, 88);
      ctx.lineTo(68, 88);
      ctx.quadraticCurveTo(73, 88, 73, 84);
      ctx.lineTo(73, 18);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.fillRect(29, 56, 43, 30);
      for (let gy = 34; gy <= 74; gy += 10) {
        ctx.beginPath();
        ctx.moveTo(32, gy);
        ctx.lineTo(42, gy);
        ctx.stroke();
      }
      break;
    }
    case 'chem_erlenmeyer': {
      ctx.beginPath();
      ctx.moveTo(42, 14);
      ctx.lineTo(58, 14);
      ctx.moveTo(44, 14);
      ctx.lineTo(44, 38);
      ctx.lineTo(22, 82);
      ctx.quadraticCurveTo(20, 88, 28, 88);
      ctx.lineTo(72, 88);
      ctx.quadraticCurveTo(80, 88, 78, 82);
      ctx.lineTo(56, 38);
      ctx.lineTo(56, 14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(20, 184, 166, 0.26)';
      ctx.beginPath();
      ctx.moveTo(31, 65);
      ctx.lineTo(69, 65);
      ctx.lineTo(77, 84);
      ctx.lineTo(23, 84);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'chem_round_flask': {
      ctx.beginPath();
      ctx.moveTo(43, 12);
      ctx.lineTo(57, 12);
      ctx.moveTo(44, 12);
      ctx.lineTo(44, 38);
      ctx.arc(50, 62, 26, -1.35, Math.PI + 1.35, false);
      ctx.lineTo(56, 38);
      ctx.lineTo(56, 12);
      ctx.stroke();
      break;
    }
    case 'chem_test_tube': {
      ctx.beginPath();
      ctx.moveTo(38, 14);
      ctx.lineTo(62, 14);
      ctx.moveTo(41, 14);
      ctx.lineTo(41, 74);
      ctx.arc(50, 74, 9, Math.PI, 0, true);
      ctx.lineTo(59, 14);
      ctx.stroke();
      ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
      ctx.fillRect(42, 52, 16, 22);
      break;
    }
    case 'chem_grad_cylinder': {
      ctx.strokeRect(41, 14, 18, 70);
      ctx.beginPath();
      ctx.moveTo(30, 86);
      ctx.lineTo(70, 86);
      ctx.stroke();
      for (let gy = 24; gy <= 76; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(42, gy);
        ctx.lineTo(50, gy);
        ctx.stroke();
      }
      break;
    }
    case 'chem_burette': {
      ctx.beginPath();
      ctx.moveTo(24, 88);
      ctx.lineTo(76, 88);
      ctx.moveTo(32, 88);
      ctx.lineTo(32, 10);
      ctx.moveTo(32, 34);
      ctx.lineTo(55, 34);
      ctx.stroke();
      ctx.strokeRect(55, 16, 8, 50);
      ctx.beginPath();
      ctx.moveTo(59, 66);
      ctx.lineTo(59, 80);
      ctx.stroke();
      break;
    }
    case 'chem_funnel': {
      ctx.beginPath();
      ctx.moveTo(22, 24);
      ctx.lineTo(78, 24);
      ctx.lineTo(54, 56);
      ctx.lineTo(54, 86);
      ctx.lineTo(46, 86);
      ctx.lineTo(46, 56);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'chem_burner': {
      ctx.beginPath();
      ctx.moveTo(30, 88);
      ctx.lineTo(70, 88);
      ctx.stroke();
      ctx.strokeRect(45, 48, 10, 40);
      ctx.strokeStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(50, 44);
      ctx.quadraticCurveTo(36, 30, 50, 12);
      ctx.quadraticCurveTo(64, 30, 50, 44);
      ctx.stroke();
      break;
    }
    case 'chem_tripod': {
      ctx.beginPath();
      ctx.moveTo(22, 32);
      ctx.lineTo(78, 32);
      ctx.moveTo(30, 32);
      ctx.lineTo(20, 86);
      ctx.moveTo(70, 32);
      ctx.lineTo(80, 86);
      ctx.moveTo(50, 32);
      ctx.lineTo(50, 82);
      ctx.stroke();
      break;
    }
    case 'chem_pipette': {
      ctx.beginPath();
      ctx.arc(50, 22, 9, Math.PI, 0);
      ctx.lineTo(55, 40);
      ctx.lineTo(53, 82);
      ctx.lineTo(47, 82);
      ctx.lineTo(45, 40);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'chem_mortar': {
      ctx.beginPath();
      ctx.arc(50, 56, 26, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(54, 52);
      ctx.lineTo(76, 20);
      ctx.stroke();
      break;
    }
    case 'chem_benzene':
    case 'chem_cyclohexane': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        const px = 50 + 32 * Math.cos(a);
        const py = 50 + 32 * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      if (resourceId === 'chem_benzene') {
        ctx.beginPath();
        ctx.arc(50, 50, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'chem_atom': {
      ctx.beginPath();
      ctx.arc(50, 50, 6, 0, Math.PI * 2);
      ctx.fill();
      for (const deg of [0, 60, 120]) {
        ctx.save();
        ctx.translate(50, 50);
        ctx.rotate((deg * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, 0, 38, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'chem_periodic': {
      ctx.strokeRect(18, 16, 64, 68);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('6', 24, 30);
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText('C', 40, 58);
      ctx.font = '10px sans-serif';
      ctx.fillText('12.011', 34, 76);
      break;
    }
    case 'phys_circuit': {
      ctx.strokeRect(20, 22, 60, 56);
      ctx.clearRect(42, 16, 16, 12);
      ctx.beginPath();
      ctx.moveTo(46, 14);
      ctx.lineTo(46, 30);
      ctx.moveTo(54, 18);
      ctx.lineTo(54, 26);
      ctx.stroke();
      ctx.strokeRect(36, 72, 28, 12);
      break;
    }
    case 'phys_prism': {
      ctx.beginPath();
      ctx.moveTo(50, 18);
      ctx.lineTo(80, 78);
      ctx.lineTo(20, 78);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(8, 52);
      ctx.lineTo(34, 48);
      ctx.moveTo(64, 46);
      ctx.lineTo(92, 38);
      ctx.moveTo(66, 52);
      ctx.lineTo(92, 58);
      ctx.stroke();
      break;
    }
    case 'phys_lens': {
      ctx.beginPath();
      ctx.moveTo(50, 14);
      ctx.quadraticCurveTo(68, 50, 50, 86);
      ctx.quadraticCurveTo(32, 50, 50, 14);
      ctx.stroke();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(10, 50);
      ctx.lineTo(90, 50);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'phys_pendulum': {
      ctx.beginPath();
      ctx.moveTo(26, 16);
      ctx.lineTo(74, 16);
      ctx.moveTo(50, 16);
      ctx.lineTo(68, 68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(70, 74, 9, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'phys_magnet': {
      ctx.strokeRect(20, 38, 60, 24);
      ctx.beginPath();
      ctx.moveTo(50, 38);
      ctx.lineTo(50, 62);
      ctx.stroke();
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('N', 30, 55);
      ctx.fillText('S', 60, 55);
      break;
    }
    case 'math_axes': {
      ctx.beginPath();
      ctx.moveTo(50, 10);
      ctx.lineTo(50, 90);
      ctx.moveTo(10, 50);
      ctx.lineTo(90, 50);
      ctx.stroke();
      break;
    }
    case 'math_sine': {
      ctx.beginPath();
      ctx.moveTo(10, 50);
      ctx.lineTo(90, 50);
      ctx.moveTo(14, 15);
      ctx.lineTo(14, 85);
      ctx.stroke();
      ctx.beginPath();
      for (let px = 14; px <= 88; px += 2) {
        const t = ((px - 14) / 74) * Math.PI * 2;
        const py = 50 - Math.sin(t) * 26;
        if (px === 14) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'math_parabola': {
      ctx.beginPath();
      ctx.moveTo(50, 14);
      ctx.lineTo(50, 86);
      ctx.moveTo(14, 74);
      ctx.lineTo(86, 74);
      ctx.stroke();
      ctx.beginPath();
      for (let px = 20; px <= 80; px += 2) {
        const u = (px - 50) / 30;
        const py = 74 - u * u * 52;
        if (px === 20) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'math_cube': {
      ctx.strokeRect(20, 34, 42, 42);
      ctx.strokeRect(38, 18, 42, 42);
      ctx.beginPath();
      ctx.moveTo(20, 34); ctx.lineTo(38, 18);
      ctx.moveTo(62, 34); ctx.lineTo(80, 18);
      ctx.moveTo(62, 76); ctx.lineTo(80, 60);
      ctx.moveTo(20, 76); ctx.lineTo(38, 60);
      ctx.stroke();
      break;
    }
    case 'math_cone': {
      ctx.beginPath();
      ctx.moveTo(50, 16);
      ctx.lineTo(24, 74);
      ctx.moveTo(50, 16);
      ctx.lineTo(76, 74);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(50, 74, 26, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'eng_venn': {
      ctx.beginPath();
      ctx.arc(38, 50, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(62, 50, 24, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'eng_mindmap': {
      ctx.strokeRect(36, 40, 28, 20);
      const nodes = [[18, 20], [82, 20], [18, 80], [82, 80]];
      for (const [nx, ny] of nodes) {
        ctx.beginPath();
        ctx.moveTo(50, 50);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(nx, ny, 9, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'eng_timeline': {
      ctx.beginPath();
      ctx.moveTo(12, 50);
      ctx.lineTo(88, 50);
      ctx.stroke();
      for (const px of [20, 40, 60, 80]) {
        ctx.beginPath();
        ctx.arc(px, 50, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default: {
      ctx.strokeRect(15, 15, 70, 70);
    }
  }
  ctx.restore();
}
