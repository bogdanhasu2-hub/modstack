import { githubCatalogRaw as raw } from "./catalog-data.mjs";

export const githubCatalog = raw;

export const githubPacks = raw.packs.map((pack) => ({
  ...pack,
  mods: Array.isArray(pack.manifest) ? pack.manifest.length : 0,
  downloads: "GitHub",
  rating: 0,
}));

export const githubMods = raw.mods.map((mod) => ({
  ...mod,
  downloads: "GitHub",
}));

export const obsoleteDemoPackIds = ["pixel-edge-old", "source-lab"];
export const obsoleteDemoModIds = [
  "nve-traffic",
  "naturalvision",
  "fivem-hud",
  "roblox-boost",
  "roblox-ui",
  "sens-lab",
  "standoff-hud",
  "cs2-crosshair",
  "irisboost",
  "lumen",
  "dota-hud",
];
