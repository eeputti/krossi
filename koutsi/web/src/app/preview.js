// preview.js — "kevyt Koutsi", shown in the demo only (21.11.2026, the owner's wish: build it all in
// demo.koutsi.krossi.app first, change nothing for real coaches such as Alpo).
//
// In the demo the app is the simpler Koutsi: Merkitse has Läsnäolo, Palaute, Sanele palaute and Teema;
// videos, the drill bank and session plans, Laskutus, Suunnittele, the Ryhmät list and Lähetetyt are out
// of sight; korvaustunnit (domain/makeups.js) and the two AI helpers (Sanele palaute, Viikon peili) are on.
// The real app (api/supabase) never sees any of it: `isDemo` is false there, whatever the build.
// Turning it on for real coaches later = replacing this check with a per-coach gate, writing and running the
// korvaustunnit migration (ARCHITECTURE.md, "Kevyt Koutsi") and deploying koutsi-ai with its key.
import { isDemo } from '../api/index.js';

/** True in the demo: the simpler Koutsi with korvaustunnit and the AI helpers. */
export const lite = () => isDemo;
