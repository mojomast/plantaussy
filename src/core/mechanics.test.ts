import { describe, expect, it } from 'vitest';
import {
  compareNotOtherDomain,
  demoExposure,
  demoInterface,
  demoObservations,
  demoShoe,
  evaluateStopRules,
  generateFitRiskReport,
  moistureScore,
  pressureScore,
  scoreExposure,
  shearScore,
  toeCompressionScore,
  type ExposurePlan,
  type FootwearProfile,
  type InterfaceProfile,
  type Observation,
  type Terrain,
  type FootZone
} from './mechanics';

const shoe: FootwearProfile = { id: 's', name: 'test shoe', type: 'shoe', sizeWidth: '10', ageWears: 1, stiffnessRank: 3, heelRetentionRank: 3, toeBoxRank: 3, upperMaterial: 'mesh' };
const iface: InterfaceProfile = { id: 'i', footwearId: 's', sockType: 'medium', thicknessRank: 2, seamRisk: 1, moistureRank: 1, frictionModifier: 'none' };
const exposure: ExposurePlan = { id: 'e', label: 'short', distanceKm: 1, standingMinutes: 10, expectedSteps: 1500, terrain: ['flat'], heat: false, rain: false, carriedLoad: false, swellingExpected: false, stopAccessRank: 1, backupAvailable: true, eventCriticality: 1 };
const obs: Observation = { id: 'o', side: 'left', zone: 'heel', sensation: 'rubbing', severity: 2, onsetMinutes: 30, skinStatus: 'intact', priorBlister: false };

describe('Planta contact mechanics', () => {
  it('scores exposure higher for long hot downhill days than short flat trials', () => {
    const long = { ...exposure, distanceKm: 12, standingMinutes: 240, expectedSteps: 22000, terrain: ['downhill', 'stairs'] as Terrain[] , heat: true, carriedLoad: true, stopAccessRank: 4, backupAvailable: false };
    expect(scoreExposure(long)).toBeGreaterThan(scoreExposure(exposure) + 50);
  });

  it('pressure rises for immediate hard edge discomfort', () => {
    const hardShoe = { ...shoe, stiffnessRank: 5, knownHardEdges: ['strap_edge'] as FootZone[] };
    const hardObs = { ...obs, zone: 'strap_edge', sensation: 'strap_edge', severity: 4, onsetMinutes: 2 } as Observation;
    expect(pressureScore(hardObs, hardShoe, iface)).toBeGreaterThan(80);
  });

  it('pressure treats seam ridge as concentrated pressure', () => {
    const seamIface = { ...iface, seamRisk: 5, seamZones: ['seam_line'] as FootZone[] };
    const seamObs = { ...obs, zone: 'seam_line', sensation: 'seam_ridge', severity: 3, onsetMinutes: 5 } as Observation;
    expect(pressureScore(seamObs, shoe, seamIface)).toBeGreaterThan(70);
  });

  it('break-in optimism is limited for repeated same-zone irritation', () => {
    const persistent = pressureScore({ ...obs, sensation: 'pressure', onsetMinutes: 8 }, { ...shoe, breakInSameZoneIrritation: true }, iface);
    const fresh = pressureScore({ ...obs, sensation: 'pressure', onsetMinutes: 8 }, shoe, iface);
    expect(persistent).toBeGreaterThan(fresh);
  });

  it('shear rises with heel lift plus downhill/high steps', () => {
    const loose = { ...shoe, heelRetentionRank: 1 };
    const downhill = { ...exposure, terrain: ['downhill'] as Terrain[] , expectedSteps: 12000, distanceKm: 8 };
    const heel = { ...obs, sensation: 'heel_lift', severity: 3 } as Observation;
    expect(shearScore(heel, loose, iface, downhill)).toBeGreaterThan(80);
  });

  it('lubricant/powder can reduce modeled shear', () => {
    const downhill = { ...exposure, terrain: ['downhill'] as Terrain[] , expectedSteps: 9000 };
    const dry = shearScore(obs, { ...shoe, heelRetentionRank: 2 }, iface, downhill);
    const lubed = shearScore(obs, { ...shoe, heelRetentionRank: 2 }, { ...iface, frictionModifier: 'lubricant' }, downhill);
    expect(lubed).toBeLessThan(dry);
  });

  it('moisture rises for heat rain wet interface and prior blister', () => {
    const wet = { ...exposure, heat: true, rain: true, standingMinutes: 180, distanceKm: 8 };
    const prior = { ...obs, priorBlister: true, skinStatus: 'hot_spot' } as Observation;
    expect(moistureScore(prior, { ...iface, moistureRank: 5 }, wet)).toBeGreaterThan(80);
  });

  it('liner or tape lowers moisture vulnerability slightly', () => {
    const hot = { ...exposure, heat: true, standingMinutes: 180 };
    const base = moistureScore(obs, { ...iface, moistureRank: 4 }, hot);
    const taped = moistureScore(obs, { ...iface, moistureRank: 4, frictionModifier: 'tape' }, hot);
    expect(taped).toBeLessThan(base);
  });

  it('toe-box compression rises with nail contact, cramped shoe, thick sock and downhill', () => {
    const toeObs = { ...obs, zone: 'big_toe', sensation: 'nail_contact', severity: 4 } as Observation;
    const cramped = { ...shoe, toeBoxRank: 1 };
    const thick = { ...iface, thicknessRank: 5 };
    const down = { ...exposure, terrain: ['downhill'] as Terrain[] , swellingExpected: true };
    expect(toeCompressionScore(toeObs, cramped, thick, down)).toBeGreaterThan(90);
  });

  it('non-toe heel rubbing has low toe compression score', () => {
    expect(toeCompressionScore(obs, shoe, iface, exposure)).toBeLessThan(20);
  });

  it('open skin triggers professional care stop level', () => {
    const stop = evaluateStopRules([{ ...obs, skinStatus: 'open_skin' }], exposure);
    expect(stop.level).toBe('professional_care');
    expect(stop.redFlags.join(' ')).toMatch(/open skin/);
  });

  it('numbness triggers stop and suppresses routine advice', () => {
    const report = generateFitRiskReport(shoe, iface, exposure, [{ ...obs, sensation: 'numbness' }]);
    expect(report.stopLevel).toBe('stop');
    expect(report.cards[0].riskLevel).toBe('stop');
    expect(report.interventions[0].title).toMatch(/Stop/);
  });

  it('medical caution context defaults to professional care prompts', () => {
    const report = generateFitRiskReport(shoe, iface, exposure, [obs], true);
    expect(report.stopLevel).toBe('professional_care');
  });

  it('routine report suggests reversible interventions for detected mechanisms', () => {
    const report = generateFitRiskReport({ ...demoShoe, heelRetentionRank: 1 }, demoInterface, demoExposure, demoObservations);
    expect(report.stopLevel).toBe('routine');
    expect(report.interventions.every(i => i.reversible)).toBe(true);
    expect(report.interventions.map(i => i.title).join(' ')).toMatch(/Heel-lock|Moisture|Conservative/);
  });

  it('backup checklist adapts to rain, heat, and limited stop access', () => {
    const report = generateFitRiskReport(shoe, iface, { ...exposure, rain: true, heat: true, stopAccessRank: 5 }, [obs]);
    expect(report.backupChecklist.join(' ')).toMatch(/rain plan/);
    expect(report.backupChecklist.join(' ')).toMatch(/heat plan/);
    expect(report.backupChecklist.join(' ')).toMatch(/early shoe-change/);
  });

  it('risk cards separate mechanisms', () => {
    const toe = { ...obs, zone: 'toe_box', sensation: 'nail_contact', severity: 4 } as Observation;
    const report = generateFitRiskReport({ ...shoe, toeBoxRank: 1 }, iface, { ...exposure, terrain: ['downhill'] as Terrain[] }, [toe]);
    expect(report.cards[0].mechanisms).toContain('toe-box compression');
  });

  it('domain comparison remains focused and excludes marketplace/rehab/luggage scopes', () => {
    const text = compareNotOtherDomain().join(' ');
    expect(text).toMatch(/not a shoe marketplace/);
    expect(text).toMatch(/not .*tendon rehab/);
    expect(text).toMatch(/luggage planner/);
  });
});
