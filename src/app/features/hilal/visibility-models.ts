// All angles in degrees except widths (arcminutes). See the linked papers for each convention.
export const models = ['Yallop', 'Odeh', 'SAAO', 'Istanbul'] as const;
export type Model = typeof models[number];
export type Rating = 'excellent' | 'good' | 'possible' | 'hard' | 'poor' | 'impossible' | 'unknown';
export const ratings:Rating[]=['excellent','good','possible','hard','poor','impossible','unknown'];
export type Zone = 'favorable' | 'uncertain' | 'unfavorable' | 'unknown';
export interface Geometry {
  time: number;
  altitude: number;
  azimuth: number;
  daz: number;
  elongation: number;
  airlessElongation: number;
  airlessAltitude: number;
  sunAltitude: number;
  sunAzimuth: number;
  apparentArc: number;
  geoArc: number;
  geoElongation: number;
  airlessArc: number;
  width: number;
  yallopWidth: number;
  lowerLimb: number;
}
export interface Verdict {
  rating: Rating;
  code?: string;
  score?: number;
  limits?: [number, number];
}
export type Results = Record<Model, Verdict>;
export const references = {
  Yallop: 'https://astronomycenter.net/pdf/yallop_1997.pdf',
  Odeh: 'https://falakmu.id/hilal/odeh_2006.pdf',
  SAAO: 'https://astronomycenter.net/pdf/saao_2001.pdf',
  Istanbul: 'https://vakithesaplama.diyanet.gov.tr/haritalar.php'
};
export function zone(r: Rating): Zone {
  if (r === 'unknown') return 'unknown';
  if (r === 'excellent' || r === 'good') return 'favorable';
  return r === 'possible' || r === 'hard' ? 'uncertain' : 'unfavorable';
}
// Two different letter codes can describe the same observing method.
export function viewingMethod(r: Rating) {
  switch(r) {
    case 'excellent': case 'good': return 'unaided';
    case 'possible': return 'possible';
    case 'hard': return 'optics';
    case 'poor': case 'impossible': return 'below';
    case 'unknown': return null;
  }
}
export function unavailable(rating: 'unknown' | 'impossible' = 'unknown'): Results {
  return { Yallop: {rating}, Odeh: {rating}, SAAO: {rating}, Istanbul: {rating} };
}
export const yallopBounds = [.216, -.014, -.160, -.232, -.293] as const;
export const odehBounds = [5.65, 2, -.96] as const;
export const istanbulMinimum = { elongation:8, altitude:5 } as const;
const polynomial = (w: number) => w * (-6.3226 + w * (.7319 - .1018 * w));

function yallop(g: Geometry): Verdict {
  const score = (g.geoArc - (11.8371 + polynomial(g.yallopWidth))) / 10;
  const i = yallopBounds.findIndex(bound => score > bound);
  const ratings: Rating[] = ['excellent', 'good', 'possible', 'hard', 'poor', 'impossible'];
  const index = i < 0 ? 5 : i;
  return { score, code: 'ABCDEF'[index], rating: ratings[index] };
}
function odeh(g: Geometry): Verdict {
  const score = g.airlessArc - (7.1651 + polynomial(g.width));
  if (score >= odehBounds[0]) return { score, code: 'A', rating: 'good' };
  if (score >= odehBounds[1]) return { score, code: 'B', rating: 'possible' };
  if (score >= odehBounds[2]) return { score, code: 'C', rating: 'hard' };
  return { score, code: 'D', rating: 'impossible' };
}

// Caldwell & Laney, table 1, dalt at sunset. Linear interpolation in |daz|,
// every half degree, with the second boundary 1.90° below the first.
const upper = [8.19,8.18,8.16,8.14,8.10,8.06,8.02,7.96,7.91,7.84,7.77,7.70,7.62,7.53,
  7.44,7.35,7.26,7.16,7.05,6.95,6.84,6.73,6.61,6.50,6.38,6.26,6.15,6.03,5.91,5.79,
  5.67,5.55,5.43,5.31,5.19,5.08,4.96,4.85,4.74,4.64,4.53,4.43,4.33];
function saao(g: Geometry): Verdict {
  const x = g.daz * 2;
  if (x > upper.length - 1) return {rating:'unknown'};
  const i = Math.min(Math.floor(x), upper.length - 2);
  const high = upper[i] + (upper[i+1] - upper[i]) * (x-i);
  const low = high - 1.90;
  return { limits: [low, high], rating: g.lowerLimb >= high ? 'good' : g.lowerLimb >= low ? 'hard' : 'impossible' };
}

export function classify(sunset: Geometry, best: Geometry | null): Results {
  return {
    Yallop: best ? yallop(best) : {rating:'unknown'},
    Odeh: best ? odeh(best) : {rating:'unknown'},
    SAAO: saao(sunset),
    // Local 1978 threshold convention, not the global calendar rule.
    Istanbul: { rating: sunset.geoElongation >= istanbulMinimum.elongation && sunset.altitude >= istanbulMinimum.altitude ? 'possible' : 'impossible' }
  };
}
