# Cleaning features added (2026-12-01)

## Cleaning mini-game
- 30-second round; trash appears at randomized horizontal positions and intervals.
- Drag trash into the bin to record a catch (+1); trash that reaches the bottom or remains when the round ends is missed (-1).
- The backend stores the round and tallies catches/misses. Final score is catches minus misses, clamped to 0..25 cleaning points.
- Cleaning is applied to current dirt and cannot reduce dirt below zero. A round cleans no more than 25 percentage points.

## Cleaning robots
- Saug-O-Matic: 750 DT, passive cleaning rate 1.2 dirt percentage points/hour.
- Saug-O-Dragon 2000: 5,000 DT, passive cleaning rate 2.0 percentage points/hour.
- Robots are one-time shop upgrades. If both are owned, the stronger robot rate is used (no stacking).
- Passive cleaning applies alongside normal dirt accumulation, so the net dirt change also depends on the game's normal dirt rate.

## Deployment note
The database schema is created/updated at application startup. Keep your existing `data/pet.db` when deploying this update; the packaged project intentionally omits the live database file to avoid replacing pet progress.
