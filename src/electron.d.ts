export {};

declare global {
  interface Window {
    modstack?: {
      platform: string;
      minimize: () => void;
      toggleMaximize: () => void;
      close: () => void;
      isMaximized: () => Promise<boolean>;
      pickModsFolder: () => Promise<string | null>;
      openModsFolder: (folder?: string) => Promise<{ ok: boolean; error?: string }>;
      pickGameFolder: (game: string, current?: string) => Promise<string | null>;
  detectGames: () => Promise<{ detected: Record<string, string>; scannedAt: string }>;
  openGameFolder: (folder: string) => Promise<{ ok: boolean; error?: string }>;
  getStorageInfo: (target?: string) => Promise<{ ok: boolean; path?: string; label?: string; total?: number; free?: number; used?: number; percent?: number; error?: string }>;
  getSystemInfo: () => Promise<{ platform: string; release: string; arch: string; cpuModel: string; cores: number; memory: number; hostname: string }>;
  getAppPaths: () => Promise<{ userData: string; mods: string; cache: string }>;
  openDataFolder: () => Promise<{ ok: boolean; error?: string }>;
 getSessionToken: () => Promise<string | null>;
 setSessionToken: (token: string | null) => Promise<{ ok: boolean }>;
      saveConfigFile: (name: string, data: string) => Promise<{ ok: boolean; canceled?: boolean; path?: string; error?: string }>;
      pickCloudFolder: () => Promise<string | null>;
      defaultCloudFolder: () => Promise<string>;
      scanCloudFolder: (folder: string) => Promise<{
        folder: string;
        skipped: number;
        truncated: boolean;
        files: { name: string; path: string; relative: string; size: number; mtimeMs: number; sha256: string; kind: "mod" | "config" }[];
      }>;
      readCloudFile: (target: string) => Promise<{ ok: boolean; name: string; size: number; kind: "mod" | "config"; data: string }>;
      openCloudFolder: (folder: string) => Promise<{ ok: boolean; error?: string }>;
      watchCloudFolder: (folder: string) => Promise<{ ok: boolean; folder?: string; error?: string }>;
      onCloudChanged: (callback: () => void) => () => void;
      saveCloudFile: (name: string, data: string) => Promise<{ ok: boolean; canceled?: boolean; path?: string; error?: string }>;
  onMaximized: (callback: (maximized: boolean) => void) => () => void;
    };
  }
}
