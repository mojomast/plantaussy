# Planta — Contact Mechanics for Shoe Fit and Blister Prevention

Planta is a local-first TypeScript/Vite web app for planning whether a specific shoe + sock/interface + activity exposure is likely to create pressure hot spots, shear rubbing, moisture vulnerability, toe-box compression, heel slip, seam irritation, or blister risk.

It is **not** medical diagnosis, treatment, orthotic prescription, diabetic foot care, sports medicine advice, a shoe marketplace, or a running coach. Red-flag stop rules suppress routine adjustment advice.

## Features

- Footwear profile: type, size/width, stiffness, heel retention, toe-box room, break-in history.
- Sock/interface profile: thickness, seam risk, moisture risk, friction modifiers.
- Exposure plan: distance, standing minutes, steps, terrain, heat/rain, load, swelling, stop access, backup shoe.
- Foot-zone observation map for heel, toes, arch, instep, seam/strap edges, etc.
- Deterministic core mechanics scoring for pressure, shear, moisture, toe compression, exposure dose, and stop rules.
- Conservative intervention plan with reversible tests and backup checklist.
- Persistence via `localStorage` only.

## Install

```bash
npm install
```

## Run locally

```bash
npm run dev
```

Open the Vite URL shown in the terminal. The app includes demo data so you can immediately see a risk card, then edit the footwear, sock, exposure, and observations.

## Usage example

1. Enter a shoe profile, such as a new walking shoe with medium stiffness and loose heel retention.
2. Choose a sock/interface, such as thin socks with moderate moisture risk.
3. Set an exposure, such as 8 km city walking, stairs/downhill, heat, carried load, and limited stop access.
4. Tap a foot zone or add an observation like `heel lift`, `rubbing`, `nail contact`, `numbness`, or `open skin`.
5. Review the risk dashboard, foot-zone risk cards, conservative adjustment plan, and stop-rule card.

## Tests

Run the Vitest core-mechanics suite:

```bash
npm test
```

The suite contains 17 meaningful tests covering exposure dose, pressure concentration, seam irritation, break-in limits, heel-slip shear, moisture, toe-box compression, stop rules, intervention suppression, backup checklist behavior, and domain boundaries.

## Build

```bash
npm run build
```

This runs TypeScript checking and creates a production Vite build in `dist/`.

## Project structure

```text
src/core/mechanics.ts       Deterministic domain model and scoring engine
src/core/mechanics.test.ts  Vitest tests for core mechanics
src/main.ts                 Mobile-friendly local UI and localStorage persistence
src/style.css               App styling
```
