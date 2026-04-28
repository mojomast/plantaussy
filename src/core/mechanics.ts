export type FootZone =
  | 'heel' | 'achilles' | 'arch' | 'instep' | 'forefoot' | 'toe_box' | 'big_toe'
  | 'little_toe' | 'ball' | 'outer_edge' | 'strap_edge' | 'seam_line';

export type SensationType = 'pressure' | 'rubbing' | 'heel_lift' | 'toe_impact' | 'numbness' | 'tingle' | 'seam_ridge' | 'strap_edge' | 'nail_contact' | 'hot_spot' | 'pain';
export type SkinStatus = 'intact' | 'hot_spot' | 'blister' | 'open_skin' | 'color_change' | 'infection_concern';
export type Terrain = 'flat' | 'downhill' | 'hills' | 'stairs' | 'turning' | 'dancing' | 'trail' | 'running';
export type StopLevel = 'routine' | 'caution' | 'stop' | 'professional_care';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'stop';

export interface FootwearProfile {
  id: string;
  name: string;
  type: 'shoe' | 'boot' | 'sandal' | 'heel' | 'flat' | 'runner' | 'other';
  sizeWidth: string;
  ageWears: number;
  stiffnessRank: number; // 1 soft - 5 rigid
  heelRetentionRank: number; // 1 loose - 5 locked
  toeBoxRank: number; // 1 cramped - 5 roomy
  upperMaterial: string;
  knownHardEdges?: FootZone[];
  breakInSameZoneIrritation?: boolean;
  notes?: string;
}

export interface InterfaceProfile {
  id: string;
  footwearId: string;
  sockType: 'barefoot' | 'stocking' | 'thin' | 'medium' | 'thick' | 'liner' | 'compression';
  thicknessRank: number; // 0 none - 5 very thick
  seamRisk: number; // 0 none - 5 prominent
  moistureRank: number; // 0 dry/wicking - 5 wet/nonbreathable
  frictionModifier?: 'none' | 'powder' | 'lubricant' | 'tape' | 'friction_patch';
  seamZones?: FootZone[];
}

export interface ExposurePlan {
  id: string;
  label: string;
  distanceKm: number;
  standingMinutes: number;
  expectedSteps: number;
  terrain: Terrain[];
  heat: boolean;
  rain: boolean;
  carriedLoad: boolean;
  swellingExpected: boolean;
  stopAccessRank: number; // 1 easy stop - 5 cannot stop
  backupAvailable: boolean;
  eventCriticality: number; // 1 casual - 5 critical
}

export interface Observation {
  id: string;
  side: 'left' | 'right' | 'both';
  zone: FootZone;
  sensation: SensationType;
  severity: number; // 0-5
  onsetMinutes: number;
  onsetSteps?: number;
  skinStatus: SkinStatus;
  priorBlister: boolean;
  notes?: string;
}

export interface RiskCard {
  zone: FootZone;
  side: Observation['side'];
  riskLevel: RiskLevel;
  mechanisms: string[];
  pressure: number;
  shear: number;
  moisture: number;
  toeCompression: number;
  exposure: number;
  rationale: string[];
}

export interface FitRiskReport {
  pressureScore: number;
  shearScore: number;
  moistureScore: number;
  toeBoxScore: number;
  exposureScore: number;
  stopLevel: StopLevel;
  redFlags: string[];
  cards: RiskCard[];
  interventions: Intervention[];
  backupChecklist: string[];
  summary: string;
}

export interface Intervention {
  title: string;
  mechanism: string;
  steps: string[];
  testProtocol: string;
  reversible: boolean;
}

export const clamp = (n: number, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(n)));

const avg = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const hasAny = <T>(xs: T[], targets: T[]) => targets.some(t => xs.includes(t));

export function scoreExposure(exposure: ExposurePlan): number {
  const distance = Math.min(30, exposure.distanceKm * 6);
  const standing = Math.min(20, exposure.standingMinutes / 9);
  const steps = Math.min(20, exposure.expectedSteps / 600);
  const terrain = exposure.terrain.reduce((s, t) => s + ({ downhill: 12, hills: 8, stairs: 7, turning: 6, dancing: 8, trail: 8, running: 10, flat: 0 }[t] ?? 0), 0);
  const environment = (exposure.heat ? 8 : 0) + (exposure.rain ? 10 : 0) + (exposure.carriedLoad ? 6 : 0) + (exposure.swellingExpected ? 8 : 0);
  const stopPenalty = exposure.stopAccessRank * 3 + exposure.eventCriticality * 2 + (exposure.backupAvailable ? -8 : 8);
  return clamp(distance + standing + steps + terrain + environment + stopPenalty);
}

export function evaluateStopRules(observations: Observation[], exposure: ExposurePlan, medicalCaution = false): { level: StopLevel; redFlags: string[] } {
  const redFlags: string[] = [];
  for (const o of observations) {
    if (o.skinStatus === 'open_skin') redFlags.push(`${o.side} ${o.zone}: open skin`);
    if (o.skinStatus === 'color_change') redFlags.push(`${o.side} ${o.zone}: color change`);
    if (o.skinStatus === 'infection_concern') redFlags.push(`${o.side} ${o.zone}: infection concern`);
    if (o.sensation === 'numbness' || o.sensation === 'tingle') redFlags.push(`${o.side} ${o.zone}: numbness/tingle`);
    if (o.severity >= 5 && (o.sensation === 'pain' || o.sensation === 'pressure')) redFlags.push(`${o.side} ${o.zone}: severe pain/pressure`);
    if (/altered gait|limp|can't walk|cannot walk/i.test(o.notes ?? '')) redFlags.push(`${o.side} ${o.zone}: altered gait`);
  }
  if (medicalCaution) redFlags.push('medical caution context (diabetes/neuropathy/circulation risk)');
  if (redFlags.some(r => /infection|medical caution|open skin|color change/.test(r))) return { level: 'professional_care', redFlags };
  if (redFlags.length) return { level: 'stop', redFlags };
  if (exposure.stopAccessRank >= 4 && !exposure.backupAvailable) return { level: 'caution', redFlags: ['limited ability to stop and no backup shoe'] };
  return { level: 'routine', redFlags };
}

export function pressureScore(o: Observation, shoe: FootwearProfile, iface: InterfaceProfile): number {
  let s = o.severity * 12;
  if (o.onsetMinutes <= 10) s += 18;
  if (['pressure', 'seam_ridge', 'strap_edge', 'numbness', 'toe_impact', 'nail_contact'].includes(o.sensation)) s += 14;
  if (['strap_edge', 'seam_line'].includes(o.zone) || shoe.knownHardEdges?.includes(o.zone)) s += 14;
  if (iface.seamRisk >= 4 && (iface.seamZones?.includes(o.zone) || o.sensation === 'seam_ridge')) s += 12;
  if (shoe.stiffnessRank >= 4) s += 8;
  if (shoe.breakInSameZoneIrritation) s += 10;
  return clamp(s);
}

export function shearScore(o: Observation, shoe: FootwearProfile, iface: InterfaceProfile, exposure: ExposurePlan): number {
  let s = o.severity * 10;
  if (['rubbing', 'heel_lift', 'hot_spot'].includes(o.sensation)) s += 20;
  if (shoe.heelRetentionRank <= 2 || o.sensation === 'heel_lift') s += 18;
  if (hasAny(exposure.terrain, ['downhill', 'turning', 'dancing', 'running', 'hills'])) s += 14;
  if (exposure.expectedSteps > 8000 || exposure.distanceKm > 6) s += 12;
  if (iface.sockType === 'thin' || iface.sockType === 'stocking') s += 6;
  if (iface.frictionModifier === 'lubricant' || iface.frictionModifier === 'powder') s -= 8;
  if (o.onsetMinutes > 10 && o.onsetMinutes <= 60) s += 8;
  return clamp(s);
}

export function moistureScore(o: Observation, iface: InterfaceProfile, exposure: ExposurePlan): number {
  let s = iface.moistureRank * 12;
  if (exposure.heat) s += 14;
  if (exposure.rain) s += 16;
  if (exposure.standingMinutes + exposure.distanceKm * 12 > 120) s += 12;
  if (o.priorBlister) s += 12;
  if (o.skinStatus === 'hot_spot' || o.skinStatus === 'blister') s += 10;
  if (iface.frictionModifier === 'tape' || iface.sockType === 'liner') s -= 6;
  return clamp(s);
}

export function toeCompressionScore(o: Observation, shoe: FootwearProfile, iface: InterfaceProfile, exposure: ExposurePlan): number {
  let s = 0;
  if (['toe_box', 'big_toe', 'little_toe', 'forefoot'].includes(o.zone)) s += o.severity * 12;
  if (['toe_impact', 'nail_contact', 'numbness'].includes(o.sensation)) s += 22;
  if (shoe.toeBoxRank <= 2) s += 22;
  if (iface.thicknessRank >= 4) s += 10;
  if (exposure.swellingExpected) s += 12;
  if (hasAny(exposure.terrain, ['downhill', 'running'])) s += 10;
  return clamp(s);
}

export function riskLevel(score: number, stopLevel: StopLevel): RiskLevel {
  if (stopLevel === 'stop' || stopLevel === 'professional_care') return 'stop';
  if (score >= 75) return 'high';
  if (score >= 45) return 'moderate';
  return 'low';
}

export function buildRiskCards(shoe: FootwearProfile, iface: InterfaceProfile, exposure: ExposurePlan, observations: Observation[], stopLevel: StopLevel): RiskCard[] {
  const exposureScore = scoreExposure(exposure);
  return observations.map(o => {
    const pressure = pressureScore(o, shoe, iface);
    const shear = shearScore(o, shoe, iface, exposure);
    const moisture = moistureScore(o, iface, exposure);
    const toeCompression = toeCompressionScore(o, shoe, iface, exposure);
    const combined = clamp(pressure * 0.32 + shear * 0.3 + moisture * 0.18 + toeCompression * 0.12 + exposureScore * 0.18);
    const mechanisms = [
      pressure >= 45 && 'pressure concentration',
      shear >= 45 && 'shear micro-slip',
      moisture >= 45 && 'moisture vulnerability',
      toeCompression >= 45 && 'toe-box compression'
    ].filter(Boolean) as string[];
    return {
      zone: o.zone,
      side: o.side,
      riskLevel: riskLevel(combined, stopLevel),
      mechanisms: mechanisms.length ? mechanisms : ['low current contact load'],
      pressure, shear, moisture, toeCompression, exposure: exposureScore,
      rationale: explainRationale(o, shoe, iface, exposure, { pressure, shear, moisture, toeCompression, exposure: exposureScore })
    };
  });
}

function explainRationale(o: Observation, shoe: FootwearProfile, iface: InterfaceProfile, exposure: ExposurePlan, scores: Record<string, number>): string[] {
  const r: string[] = [];
  if (scores.pressure >= 45) r.push('localized or early discomfort suggests contact pressure rather than normal break-in');
  if (scores.shear >= 45) r.push('repeated movement/heel lift/terrain increases skin shear over many steps');
  if (scores.moisture >= 45) r.push('heat, rain, wet interface, duration, or prior blister history increases skin vulnerability');
  if (scores.toeCompression >= 45) r.push('toe/nail/forefoot symptoms plus toe-box, sock, downhill, or swelling factors raise compression risk');
  if (shoe.breakInSameZoneIrritation) r.push('same-zone irritation after prior wears counts as confirmation, not optimism');
  if (iface.seamRisk >= 4) r.push('prominent seam or ridge can concentrate pressure and friction');
  if (exposure.stopAccessRank >= 4) r.push('limited stop access makes conservative planning more important');
  if (o.skinStatus !== 'intact') r.push(`skin status is ${o.skinStatus}`);
  return r;
}

export function recommendInterventions(cards: RiskCard[], reportStopLevel: StopLevel, exposure: ExposurePlan): Intervention[] {
  if (reportStopLevel === 'stop' || reportStopLevel === 'professional_care') {
    return [{ title: 'Stop routine trial', mechanism: 'safety stop rule', reversible: true, steps: ['Do not push through this setup today.', 'Protect skin from further rubbing.', 'Use backup footwear if available.', 'Seek appropriate care for red flags.'], testProtocol: 'Resume experimentation only after red flags resolve and a short low-stakes walk is symptom-free.' }];
  }
  const mechanisms = new Set(cards.flatMap(c => c.mechanisms));
  const interventions: Intervention[] = [];
  if (mechanisms.has('shear micro-slip')) interventions.push({ title: 'Heel-lock and slip reduction trial', mechanism: 'reduce micro-slip shear', reversible: true, steps: ['Try heel-lock lacing or snug instep without numbness.', 'Smooth tongue and retie after five minutes.', 'Avoid crushing the forefoot.'], testProtocol: '10–15 minute indoor/outdoor walk with turns and one downhill segment if relevant.' });
  if (mechanisms.has('pressure concentration')) interventions.push({ title: 'Pressure spread and edge audit', mechanism: 'reduce concentrated normal force', reversible: true, steps: ['Check for seam, strap edge, folded sock, or rigid counter.', 'Re-seat tongue/insole; use a thin protective patch only if it does not increase tightness.', 'Avoid relying on break-in for severe immediate pressure.'], testProtocol: 'Stop if pressure appears immediately or rises during a 10 minute test.' });
  if (mechanisms.has('moisture vulnerability')) interventions.push({ title: 'Moisture interface plan', mechanism: 'keep skin drier and reduce friction changes', reversible: true, steps: ['Pack spare dry socks.', 'Prefer wicking or liner combination already tested.', 'Change socks before hot spots appear.'], testProtocol: 'Test during the warmest expected part of the day for 15–20 minutes.' });
  if (mechanisms.has('toe-box compression')) interventions.push({ title: 'Toe-box clearance trial', mechanism: 'restore toe splay/nail clearance', reversible: true, steps: ['Try thinner seamless socks or remove volume-adding inserts.', 'Check downhill foot migration.', 'Choose backup shoes if nails or toes contact the upper.'], testProtocol: 'Walk downhill or descend stairs for 5 minutes; any nail impact fails the trial.' });
  if (exposure.backupAvailable === false || exposure.stopAccessRank >= 3) interventions.push({ title: 'Conservative exposure limit', mechanism: 'keep dose below tested safe duration', reversible: true, steps: ['Shorten first outing.', 'Plan rest/shoe-change points.', 'Carry blister pads and alternate socks.'], testProtocol: 'Approve only up to the longest symptom-free test duration, not the full event by default.' });
  return interventions;
}

export function backupChecklist(exposure: ExposurePlan): string[] {
  const items = ['spare dry socks', 'blister pads or low-profile protective dressing', 'known-comfort backup footwear if possible', 'planned stop point before symptoms escalate'];
  if (exposure.rain) items.push('rain plan: keep socks dry or pack waterproof change bag');
  if (exposure.heat) items.push('heat plan: sock change before skin stays damp');
  if (exposure.stopAccessRank >= 4) items.push('early shoe-change timing because stop access is limited');
  return items;
}

export function generateFitRiskReport(shoe: FootwearProfile, iface: InterfaceProfile, exposure: ExposurePlan, observations: Observation[], medicalCaution = false): FitRiskReport {
  const stop = evaluateStopRules(observations, exposure, medicalCaution);
  const cards = buildRiskCards(shoe, iface, exposure, observations, stop.level);
  return {
    pressureScore: clamp(avg(cards.map(c => c.pressure))),
    shearScore: clamp(avg(cards.map(c => c.shear))),
    moistureScore: clamp(avg(cards.map(c => c.moisture))),
    toeBoxScore: clamp(avg(cards.map(c => c.toeCompression))),
    exposureScore: scoreExposure(exposure),
    stopLevel: stop.level,
    redFlags: stop.redFlags,
    cards,
    interventions: recommendInterventions(cards, stop.level, exposure),
    backupChecklist: backupChecklist(exposure),
    summary: stop.level === 'routine'
      ? 'Use reversible adjustments and approve only the exposure length already tested without hot spots.'
      : 'Routine advice is suppressed by stop rules; protect skin, use backup footwear, and seek care when red flags apply.'
  };
}

export function compareNotOtherDomain(): string[] {
  return [
    'Planta is not a shoe marketplace or shopping size guide.',
    'Planta does not prescribe orthotics or diagnose foot disease.',
    'Planta is not a running coach, tendon rehab tool, pain diary, gait lab, or luggage planner.',
    'Planta only maps local shoe-sock-skin contact mechanics for a planned exposure.'
  ];
}

export const demoShoe: FootwearProfile = { id: 'shoe-1', name: 'City walkers', type: 'shoe', sizeWidth: '9 wide', ageWears: 2, stiffnessRank: 3, heelRetentionRank: 2, toeBoxRank: 3, upperMaterial: 'mesh/synthetic', knownHardEdges: ['heel'] };
export const demoInterface: InterfaceProfile = { id: 'sock-1', footwearId: 'shoe-1', sockType: 'thin', thicknessRank: 2, seamRisk: 2, moistureRank: 2, frictionModifier: 'none' };
export const demoExposure: ExposurePlan = { id: 'exp-1', label: 'City travel day', distanceKm: 8, standingMinutes: 120, expectedSteps: 14000, terrain: ['flat', 'downhill', 'stairs'], heat: true, rain: false, carriedLoad: true, swellingExpected: true, stopAccessRank: 3, backupAvailable: true, eventCriticality: 4 };
export const demoObservations: Observation[] = [{ id: 'obs-1', side: 'both', zone: 'heel', sensation: 'heel_lift', severity: 3, onsetMinutes: 20, skinStatus: 'hot_spot', priorBlister: false }];
