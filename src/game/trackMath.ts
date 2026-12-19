import { TrackDef, Vec2 } from './types';

export interface SplineSample {
  x: number;
  y: number;
  tx: number; // unit tangent x
  ty: number; // unit tangent y
  nx: number; // unit normal x (-ty)
  ny: number; // unit normal y (tx)
  distFromStart: number;
  t: number; // 0..1 normalized progress around loop
  curvature: number;
}

export interface BuiltTrack {
  def: TrackDef;
  samples: SplineSample[];
  totalLength: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function catmullRom(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * t +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * t +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
  return { x, y };
}

export function buildTrackSpline(def: TrackDef, subdivisionsPerSegment = 28): BuiltTrack {
  const pts = def.waypoints;
  const n = pts.length;
  const rawPoints: Vec2[] = [];

  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < subdivisionsPerSegment; s++) {
      rawPoints.push(catmullRom(p0, p1, p2, p3, s / subdivisionsPerSegment));
    }
  }

  const m = rawPoints.length;
  const samples: SplineSample[] = [];
  let totalLength = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < m; i++) {
    const prev = rawPoints[(i - 1 + m) % m];
    const curr = rawPoints[i];
    const next = rawPoints[(i + 1) % m];

    if (i > 0) {
      totalLength += Math.hypot(curr.x - rawPoints[i - 1].x, curr.y - rawPoints[i - 1].y);
    }

    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;

    // Estimate curvature from angle delta between incoming and outgoing segments
    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)));
    const curvature = Math.acos(dot);

    minX = Math.min(minX, curr.x);
    maxX = Math.max(maxX, curr.x);
    minY = Math.min(minY, curr.y);
    maxY = Math.max(maxY, curr.y);

    samples.push({
      x: curr.x,
      y: curr.y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      distFromStart: totalLength,
      t: 0,
      curvature,
    });
  }

  // Add closing segment distance
  const closingDist = Math.hypot(
    rawPoints[0].x - rawPoints[m - 1].x,
    rawPoints[0].y - rawPoints[m - 1].y
  );
  totalLength += closingDist;

  for (let i = 0; i < m; i++) {
    samples[i].t = samples[i].distFromStart / totalLength;
  }

  return {
    def,
    samples,
    totalLength,
    minX,
    maxX,
    minY,
    maxY,
  };
}

export interface TrackProjection {
  sampleIndex: number;
  sample: SplineSample;
  lateralOffset: number; // signed distance from center line
  distFromCenter: number;
  t: number;
}

export function projectOntoTrack(
  built: BuiltTrack,
  x: number,
  y: number,
  hintIndex?: number
): TrackProjection {
  const samples = built.samples;
  const n = samples.length;

  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    // Search local window first
    const windowRadius = 26;
    for (let offset = -windowRadius; offset <= windowRadius; offset++) {
      const idx = (hintIndex + offset + n) % n;
      const s = samples[idx];
      const dx = x - s.x;
      const dy = y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
    // Fallback full search if car jumped far away
    if (bestDistSq > (built.def.roadWidth * 2.5) ** 2) {
      for (let i = 0; i < n; i++) {
        const s = samples[i];
        const dx = x - s.x;
        const dy = y - s.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = i;
        }
      }
    }
  } else {
    for (let i = 0; i < n; i++) {
      const s = samples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const sample = samples[bestIdx];
  const dx = x - sample.x;
  const dy = y - sample.y;
  const lateralOffset = dx * sample.nx + dy * sample.ny;
  return {
    sampleIndex: bestIdx,
    sample,
    lateralOffset,
    distFromCenter: Math.abs(lateralOffset),
    t: sample.t,
  };
}

export function getSampleAtProgress(built: BuiltTrack, t: number): SplineSample {
  const normT = ((t % 1) + 1) % 1;
  const idx = Math.floor(normT * built.samples.length) % built.samples.length;
  return built.samples[idx];
}

export function updateLapProgress(
  prevT: number,
  currT: number,
  currentLap: number,
  furthestGate: number
): { lap: number; furthestGate: number; crossedFinish: boolean } {
  // 4-quadrant checkpoint gates (0 -> 1 -> 2 -> 3) prevent reverse-crossing exploits
  const gate = Math.min(3, Math.floor(currT * 4));
  let nextGate = furthestGate;
  if (gate === furthestGate + 1) {
    nextGate = gate;
  }

  // Detect forward wrap from ~0.85..1.0 to 0.0..0.15 after passing all gates
  if (prevT > 0.78 && currT < 0.22 && nextGate >= 2) {
    return {
      lap: currentLap + 1,
      furthestGate: 0,
      crossedFinish: true,
    };
  }

  return {
    lap: currentLap,
    furthestGate: nextGate,
    crossedFinish: false,
  };
}

export function computeGridSlot(
  built: BuiltTrack,
  slotIndex: number,
  totalSlots: number
): { x: number; y: number; angle: number; sampleIndex: number } {
  // Place racers cleanly behind the start line (t = 0.985 backwards) in a 2-wide staggered grid
  const row = Math.floor(slotIndex / 2);
  const col = slotIndex % 2; // 0 = left lane, 1 = right lane
  const backProgress = 0.988 - row * 0.015;
  const normT = ((backProgress % 1) + 1) % 1;
  const sampleIndex = Math.floor(normT * built.samples.length) % built.samples.length;
  const s = built.samples[sampleIndex];
  const laneSpread = Math.min(built.def.roadWidth * 0.24, 52);
  const lateral = totalSlots === 1 ? 0 : col === 0 ? -laneSpread : laneSpread;
  return {
    x: s.x + s.nx * lateral,
    y: s.y + s.ny * lateral,
    angle: Math.atan2(s.ty, s.tx),
    sampleIndex,
  };
}
