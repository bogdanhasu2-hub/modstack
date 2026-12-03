import {
  AudioLines,
  Cog,
  Compass,
  Hammer,
  Mountain,
  PawPrint,
  Sparkles,
  Sun,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";

const icons: Record<string, LucideIcon> = {
  AudioLines,
  Cog,
  Compass,
  Hammer,
  Mountain,
  PawPrint,
  Sparkles,
  Sun,
  Wind,
  Zap,
};

export function ModIcon({ name, tone }: { name: string; tone: string }) {
  const Icon = icons[name] ?? Cog;
  return (
    <span className="mod-icon" style={{ "--tone": tone } as React.CSSProperties}>
      <Icon size={21} strokeWidth={1.8} />
    </span>
  );
}
