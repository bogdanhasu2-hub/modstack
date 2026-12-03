import { Car, Crosshair, Flame, Gamepad2, Pickaxe, Swords, Target, type LucideIcon } from "lucide-react";

export type GameMeta = {
  tagline: string;
  note: string;
  accent: string;
  icon: LucideIcon;
};

export const GAME_META: Record<string, GameMeta> = {
  "GTA V": { tagline: "Los Santos", note: "Трафик, графика, FiveM", accent: "#b8f34a", icon: Car },
  Roblox: { tagline: "Игры сообщества", note: "UI, FPS, шрифты", accent: "#ff7b6b", icon: Gamepad2 },
  "Standoff 2": { tagline: "Арена", note: "Сенса, прицел, HUD", accent: "#ffab5e", icon: Crosshair },
  Minecraft: { tagline: "Блочный мир", note: "Shaders, Fabric, Forge", accent: "#80d96a", icon: Pickaxe },
  CS2: { tagline: "Source 2", note: "Crosshair, HUD, netcode", accent: "#76c8ff", icon: Target },
  "Dota 2": { tagline: "Древние", note: "CFG, эффекты, FPS", accent: "#ff6f61", icon: Swords },
  Rust: { tagline: "Остров", note: "Графика, HUD, оптимизация", accent: "#d7a15f", icon: Flame },
};

export function gameMeta(game: string): GameMeta {
  return GAME_META[game] ?? { tagline: "Игра", note: "Моды и конфиги", accent: "#c9ff45", icon: Gamepad2 };
}
