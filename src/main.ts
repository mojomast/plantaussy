import './style.css';
import {
  demoExposure,
  demoInterface,
  demoObservations,
  demoShoe,
  generateFitRiskReport,
  type ExposurePlan,
  type FootwearProfile,
  type InterfaceProfile,
  type Observation,
  type SensationType,
  type SkinStatus,
  type Terrain,
  type FootZone
} from './core/mechanics';

const STORAGE_KEY = 'planta.state.v1';

type AppState = {
  shoe: FootwearProfile;
  iface: InterfaceProfile;
  exposure: ExposurePlan;
  observations: Observation[];
  medicalCaution: boolean;
};

const defaultState: AppState = {
  shoe: demoShoe,
  iface: demoInterface,
  exposure: demoExposure,
  observations: demoObservations,
  medicalCaution: false
};

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : defaultState;
  } catch {
    return defaultState;
  }
}

function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

let state = loadState();
const app = document.querySelector<HTMLDivElement>('#app')!;

const zones: FootZone[] = ['heel', 'achilles', 'arch', 'instep', 'forefoot', 'toe_box', 'big_toe', 'little_toe', 'ball', 'outer_edge', 'strap_edge', 'seam_line'];
const sensations: SensationType[] = ['pressure', 'rubbing', 'heel_lift', 'toe_impact', 'numbness', 'tingle', 'seam_ridge', 'strap_edge', 'nail_contact', 'hot_spot', 'pain'];
const skinStatuses: SkinStatus[] = ['intact', 'hot_spot', 'blister', 'open_skin', 'color_change', 'infection_concern'];
const terrains: Terrain[] = ['flat', 'downhill', 'hills', 'stairs', 'turning', 'dancing', 'trail', 'running'];

function render() {
  const report = generateFitRiskReport(state.shoe, state.iface, state.exposure, state.observations, state.medicalCaution);
  saveState(state);
  app.innerHTML = `
    <header class="hero">
      <div><p class="eyebrow">Local-first fit risk planner</p><h1>Planta</h1><p>Map shoe-sock-skin contact mechanics before a hot spot becomes a blister.</p></div>
      <div class="stop ${report.stopLevel}"><span>Stop level</span><strong>${label(report.stopLevel)}</strong></div>
    </header>
    <main class="grid">
      <section class="panel">
        <h2>1. Footwear setup</h2>
        ${input('Shoe name', 'shoe.name', state.shoe.name)}
        <div class="row">${select('Type', 'shoe.type', ['shoe','boot','sandal','heel','flat','runner','other'], state.shoe.type)}${input('Size / width', 'shoe.sizeWidth', state.shoe.sizeWidth)}</div>
        <div class="row">${range('Upper stiffness', 'shoe.stiffnessRank', state.shoe.stiffnessRank)}${range('Heel retention', 'shoe.heelRetentionRank', state.shoe.heelRetentionRank)}${range('Toe-box room', 'shoe.toeBoxRank', state.shoe.toeBoxRank)}</div>
        <label class="check"><input data-path="shoe.breakInSameZoneIrritation" type="checkbox" ${state.shoe.breakInSameZoneIrritation ? 'checked' : ''}/> Same-zone irritation on prior wears</label>
      </section>

      <section class="panel">
        <h2>2. Sock / interface</h2>
        <div class="row">${select('Sock type', 'iface.sockType', ['barefoot','stocking','thin','medium','thick','liner','compression'], state.iface.sockType)}${select('Friction modifier', 'iface.frictionModifier', ['none','powder','lubricant','tape','friction_patch'], state.iface.frictionModifier ?? 'none')}</div>
        <div class="row">${range('Thickness', 'iface.thicknessRank', state.iface.thicknessRank)}${range('Seam risk', 'iface.seamRisk', state.iface.seamRisk)}${range('Moisture risk', 'iface.moistureRank', state.iface.moistureRank)}</div>
      </section>

      <section class="panel">
        <h2>3. Exposure plan</h2>
        ${input('Plan label', 'exposure.label', state.exposure.label)}
        <div class="row">${number('Distance km', 'exposure.distanceKm', state.exposure.distanceKm)}${number('Standing min', 'exposure.standingMinutes', state.exposure.standingMinutes)}${number('Expected steps', 'exposure.expectedSteps', state.exposure.expectedSteps)}</div>
        <div class="chips">${terrains.map(t => `<label><input type="checkbox" data-terrain="${t}" ${state.exposure.terrain.includes(t) ? 'checked' : ''}/> ${label(t)}</label>`).join('')}</div>
        <div class="row checks">
          ${bool('Heat', 'exposure.heat', state.exposure.heat)}${bool('Rain / wet', 'exposure.rain', state.exposure.rain)}${bool('Carried load', 'exposure.carriedLoad', state.exposure.carriedLoad)}${bool('Swelling expected', 'exposure.swellingExpected', state.exposure.swellingExpected)}${bool('Backup shoe available', 'exposure.backupAvailable', state.exposure.backupAvailable)}
        </div>
        <div class="row">${range('Stop access difficulty', 'exposure.stopAccessRank', state.exposure.stopAccessRank)}${range('Event criticality', 'exposure.eventCriticality', state.exposure.eventCriticality)}</div>
        <label class="check warning"><input data-path="medicalCaution" type="checkbox" ${state.medicalCaution ? 'checked' : ''}/> Diabetes/neuropathy/circulation caution (routes to professional-care prompt)</label>
      </section>

      <section class="panel">
        <h2>4. Foot-zone observations</h2>
        <div class="footmap">${zones.map(z => zoneTile(z, report.cards.find(c => c.zone === z)?.riskLevel ?? 'low')).join('')}</div>
        <div class="observation-list">${state.observations.map((o, idx) => obsEditor(o, idx)).join('')}</div>
        <button id="addObs">+ Add observation</button>
      </section>

      <section class="panel dashboard wide">
        <h2>Risk dashboard</h2>
        <div class="scores">
          ${score('Pressure', report.pressureScore)}${score('Shear', report.shearScore)}${score('Moisture', report.moistureScore)}${score('Toe-box', report.toeBoxScore)}${score('Exposure', report.exposureScore)}
        </div>
        ${report.redFlags.length ? `<div class="redflag"><h3>Stop-rule card</h3><ul>${report.redFlags.map(f => `<li>${f}</li>`).join('')}</ul><p>${report.summary}</p></div>` : `<div class="ok"><h3>Stop-rule card</h3><p>No red flags entered. Stop if hot spot, open skin, numbness, color change, escalating pain, or altered gait appears.</p></div>`}
        <div class="cards">${report.cards.map(c => `<article class="risk ${c.riskLevel}"><h3>${label(c.side)} ${label(c.zone)}</h3><strong>${label(c.riskLevel)} risk</strong><p>${c.mechanisms.map(label).join(', ')}</p><ul>${c.rationale.map(r => `<li>${r}</li>`).join('')}</ul></article>`).join('')}</div>
      </section>

      <section class="panel wide">
        <h2>Conservative adjustment plan</h2>
        <p class="disclaimer">Planta is comfort and skin-protection planning only, not diagnosis, treatment, orthotic prescription, diabetic foot care, podiatry, or sports medicine advice.</p>
        <div class="interventions">${report.interventions.map(i => `<article><h3>${i.title}</h3><p><b>Mechanism:</b> ${i.mechanism}</p><ol>${i.steps.map(s => `<li>${s}</li>`).join('')}</ol><p class="test"><b>Test before event:</b> ${i.testProtocol}</p></article>`).join('')}</div>
        <h3>Backup checklist</h3><ul class="backup">${report.backupChecklist.map(i => `<li>${i}</li>`).join('')}</ul>
      </section>
    </main>`;
  bind();
}

function label(s: string) { return s.replaceAll('_', ' '); }
function input(title: string, path: string, value: string) { return `<label>${title}<input data-path="${path}" value="${escapeHtml(value)}"/></label>`; }
function number(title: string, path: string, value: number) { return `<label>${title}<input type="number" min="0" data-path="${path}" value="${value}"/></label>`; }
function range(title: string, path: string, value: number) { return `<label>${title}<input type="range" min="1" max="5" data-path="${path}" value="${value}"/><span>${value}</span></label>`; }
function bool(title: string, path: string, value: boolean) { return `<label class="check"><input data-path="${path}" type="checkbox" ${value ? 'checked' : ''}/> ${title}</label>`; }
function select(title: string, path: string, options: string[], value: string) { return `<label>${title}<select data-path="${path}">${options.map(o => `<option value="${o}" ${o === value ? 'selected' : ''}>${label(o)}</option>`).join('')}</select></label>`; }
function score(name: string, value: number) { return `<div class="score"><span>${name}</span><meter min="0" max="100" value="${value}"></meter><strong>${value}</strong></div>`; }
function zoneTile(zone: FootZone, risk: string) { return `<button data-zone="${zone}" class="zone ${risk}">${label(zone)}</button>`; }
function obsEditor(o: Observation, idx: number) {
  return `<article class="obs">
    <div class="row">${select('Side', `obs.${idx}.side`, ['left','right','both'], o.side)}${select('Zone', `obs.${idx}.zone`, zones, o.zone)}${select('Sensation', `obs.${idx}.sensation`, sensations, o.sensation)}</div>
    <div class="row">${range('Severity', `obs.${idx}.severity`, o.severity)}${number('Onset min', `obs.${idx}.onsetMinutes`, o.onsetMinutes)}${select('Skin', `obs.${idx}.skinStatus`, skinStatuses, o.skinStatus)}</div>
    <label class="check"><input type="checkbox" data-path="obs.${idx}.priorBlister" ${o.priorBlister ? 'checked' : ''}/> Prior blister here</label>
    <button data-remove="${idx}" class="ghost">Remove</button>
  </article>`;
}
function escapeHtml(s: string) { return s.replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]!)); }

function setPath(path: string, value: unknown) {
  if (path === 'medicalCaution') state.medicalCaution = Boolean(value);
  else if (path.startsWith('shoe.')) (state.shoe as unknown as Record<string, unknown>)[path.slice(5)] = value;
  else if (path.startsWith('iface.')) (state.iface as unknown as Record<string, unknown>)[path.slice(6)] = value;
  else if (path.startsWith('exposure.')) (state.exposure as unknown as Record<string, unknown>)[path.slice(9)] = value;
  else if (path.startsWith('obs.')) {
    const [, rawIdx, key] = path.split('.');
    (state.observations[Number(rawIdx)] as unknown as Record<string, unknown>)[key] = value;
  }
}

function bind() {
  document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-path]').forEach(el => {
    el.addEventListener('input', () => {
      const path = el.dataset.path!;
      const value = el instanceof HTMLInputElement && el.type === 'checkbox' ? el.checked : el instanceof HTMLInputElement && (el.type === 'number' || el.type === 'range') ? Number(el.value) : el.value;
      setPath(path, value);
      render();
    });
  });
  document.querySelectorAll<HTMLInputElement>('[data-terrain]').forEach(el => el.addEventListener('change', () => {
    const t = el.dataset.terrain as Terrain;
    state.exposure.terrain = el.checked ? [...state.exposure.terrain, t] : state.exposure.terrain.filter(x => x !== t);
    render();
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-zone]').forEach(btn => btn.addEventListener('click', () => {
    const zone = btn.dataset.zone as FootZone;
    state.observations = [{ id: crypto.randomUUID(), side: 'both', zone, sensation: 'pressure', severity: 2, onsetMinutes: 10, skinStatus: 'intact', priorBlister: false }, ...state.observations];
    render();
  }));
  document.querySelectorAll<HTMLButtonElement>('[data-remove]').forEach(btn => btn.addEventListener('click', () => {
    state.observations.splice(Number(btn.dataset.remove), 1);
    render();
  }));
  document.querySelector<HTMLButtonElement>('#addObs')?.addEventListener('click', () => {
    state.observations.push({ id: crypto.randomUUID(), side: 'left', zone: 'heel', sensation: 'rubbing', severity: 2, onsetMinutes: 20, skinStatus: 'intact', priorBlister: false });
    render();
  });
}

render();
