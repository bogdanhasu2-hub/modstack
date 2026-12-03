import { useCallback, useEffect, useState } from "react";

export type StorageInfo = {
  ok: boolean;
  path?: string;
  label?: string;
  total?: number;
  free?: number;
  used?: number;
  percent?: number;
  error?: string;
};

export type SystemInfo = {
  platform: string;
  release: string;
  arch: string;
  cpuModel: string;
  cores: number;
  memory: number;
  hostname: string;
};

export function formatBytes(bytes?: number, fractionDigits = 1): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes === 0) return "0 Б";
  const units = ["Б", "КБ", "МБ", "ГБ", "ТБ"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / 1024 ** index;
  const digits = value >= 100 ? 0 : fractionDigits;
  return `${value.toFixed(digits)} ${units[index]}`;
}

export function useDeviceInfo(target?: string) {
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [system, setSystem] = useState<SystemInfo | null>(null);

  const refresh = useCallback(async () => {
    const bridge = window.modstack;
    if (!bridge?.getStorageInfo && !bridge?.getSystemInfo) return;
    const [nextStorage, nextSystem] = await Promise.all([
      bridge.getStorageInfo?.(target).catch(() => null) ?? Promise.resolve(null),
      bridge.getSystemInfo?.().catch(() => null) ?? Promise.resolve(null),
    ]);
    if (nextStorage) setStorage(nextStorage);
    if (nextSystem) setSystem(nextSystem);
  }, [target]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30_000);
    const onFocus = () => void refresh();
    const onVisibility = () => { if (!document.hidden) void refresh(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);
  return { storage, system, refresh };
}
