import type { Catalog } from "../data";

export type BetaStatus = "new" | "review" | "invited" | "declined";

export type BetaApplication = {
 id: string;
 email: string;
 contact: string;
 platform: string;
 games: string[];
 specs: string;
 message: string;
 status: BetaStatus;
 createdAt: string;
 updatedAt: string;
 adminNote?: string;
 consentedAt?: string;
};

export type ApiUser = {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: "user" | "admin";
  supporter: boolean;
  avatarColor: string;
  createdAt: string;
};

export type AuthResponse = { user: ApiUser; token: string };
export type Result<T> = T | { error?: string };

export type MarketStatus = "pending" | "approved" | "rejected" | "hidden";
export type MarketOrderStatus = "requested" | "paid" | "cancelled";

export type MarketListing = {
  id: string;
  title: string;
  summary: string;
  description: string;
  game: string;
  priceRub: number;
  contact: string;
  version: string;
  fileName: string;
  fileSize: number;
  downloads: number;
  status: MarketStatus;
  seller: { id: string; username: string; avatarColor: string };
  createdAt: string;
  updatedAt: string;
  isOwner: boolean;
  canDownload: boolean;
  viewerOrderStatus: MarketOrderStatus | null;
  moderatorNote?: string;
  orders?: number;
  requested?: number;
  paid?: number;
  sellerEmail?: string;
};

export type MarketOrder = {
  id: string;
  status: MarketOrderStatus;
  message: string;
  priceRub: number;
  createdAt: string;
  updatedAt: string;
  listing: {
    id: string;
    title: string;
    game: string;
    status: MarketStatus;
    fileName: string;
    fileSize: number;
    seller?: { username: string };
  };
  buyer?: { username: string; email: string };
};

const desktop = typeof window !== "undefined" && window.location.protocol === "file:";
const configuredBase = String(import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export const API_BASE = configuredBase || (desktop ? "http://127.0.0.1:8787" : "");
export const LAUNCHER_DOWNLOAD = `${API_BASE}/api/download/launcher`;
const TOKEN_KEY = "modstack-session-token";
let memoryToken = "";
let tokenLoaded = false;
let tokenPromise: Promise<string> | null = null;

async function loadToken(): Promise<string> {
 if (!desktop) return "";
 if (tokenLoaded) return memoryToken;
 if (!tokenPromise) {
 tokenPromise = (async () => {
 try {
 const bridge = window.modstack;
 if (bridge?.getSessionToken) {
 const stored = await bridge.getSessionToken();
 if (stored) memoryToken = stored;
 }
 if (!memoryToken) {
 const legacy = window.localStorage.getItem(TOKEN_KEY);
 if (legacy) {
 memoryToken = legacy;
 if (bridge?.setSessionToken) await bridge.setSessionToken(legacy);
 try { window.localStorage.removeItem(TOKEN_KEY); } catch { /* noop */ }
 }
 }
 } catch {
 // A locked OS vault should not break the guest experience.
 }
 tokenLoaded = true;
 return memoryToken;
 })();
 }
 return tokenPromise;
}

export async function getToken() {
 return loadToken();
}

export async function setToken(token: string | null) {
 if (!desktop) return;
 memoryToken = token || "";
 tokenLoaded = true;
 tokenPromise = Promise.resolve(memoryToken);
 try { window.localStorage.removeItem(TOKEN_KEY); } catch { /* noop */ }
 try { await window.modstack?.setSessionToken?.(token); } catch { /* noop */ }
}

export class ApiError extends Error {
  status: number;
  fields: Record<string, string>;
  constructor(message: string, status = 0, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = fields;
  }
}

export function fileUrl(path: string) {
  if (!path) return "";
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  return API_BASE + path;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  if (!(options.body instanceof FormData) && options.body !== undefined) headers.set("Content-Type", "application/json");
  const token = await getToken();
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(API_BASE + path, {
    ...options,
    headers,
    credentials: desktop ? "omit" : "include",
  });
  const contentType = response.headers.get("content-type") || "";
  const payload = contentType.includes("application/json") ? await response.json() : null;
  if (!response.ok) {
    throw new ApiError(payload?.error || "Сервер недоступен", response.status, payload?.fields || {});
  }
  return payload as T;
}

function bufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

export async function downloadMarketFile(id: string, fileName: string): Promise<"saved" | "canceled"> {
  const token = await getToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(API_BASE + "/api/market/" + encodeURIComponent(id) + "/download", {
    headers,
    credentials: desktop ? "omit" : "include",
  });
  if (!response.ok) {
    const type = response.headers.get("content-type") || "";
    const payload = type.includes("application/json") ? await response.json().catch(() => null) : null;
    throw new ApiError(payload?.error || "Не удалось скачать конфиг", response.status);
  }
  const blob = await response.blob();
  const name = (fileName || "config.cfg").replace(/[\\/:*?"<>|]/g, "_");
  if (desktop && window.modstack?.saveConfigFile) {
    const buffer = await blob.arrayBuffer();
    const result = await window.modstack.saveConfigFile(name, bufferToBase64(buffer));
    if (result?.error) throw new ApiError(result.error, 0);
    return result?.ok ? "saved" : "canceled";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "saved";
}

export async function downloadCloudFile(id: string, fileName: string): Promise<"saved" | "canceled"> {
  const token = await getToken();
  const headers = new Headers();
  if (token) headers.set("Authorization", "Bearer " + token);
  const response = await fetch(API_BASE + "/api/cloud/" + encodeURIComponent(id) + "/download", {
    headers,
    credentials: desktop ? "omit" : "include",
  });
  if (!response.ok) {
    const type = response.headers.get("content-type") || "";
    const payload = type.includes("application/json") ? await response.json().catch(() => null) : null;
    throw new ApiError(payload?.error || "Не удалось скачать файл", response.status);
  }
  const blob = await response.blob();
  const name = (fileName || "file.bin").replace(/[\\/:*?"<>|]/g, "_");
  if (desktop && window.modstack?.saveCloudFile) {
    const buffer = await blob.arrayBuffer();
    const result = await window.modstack.saveCloudFile(name, bufferToBase64(buffer));
    if (result?.error) throw new ApiError(result.error, 0);
    return result?.ok ? "saved" : "canceled";
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return "saved";
}

export function adminMarketFileUrl(id: string) {
  return API_BASE + "/api/admin/market/" + encodeURIComponent(id) + "/file";
}

export const api = {
  catalog: () => request<Catalog>("/api/catalog"),
  me: () => request<{ user: ApiUser | null }>("/api/auth/me"),
  login: (login: string, password: string) =>
    request<AuthResponse>("/api/auth/login", { method: "POST", body: JSON.stringify({ login, password }) }),
  register: (email: string, username: string, password: string) =>
    request<AuthResponse>("/api/auth/register", { method: "POST", body: JSON.stringify({ email, username, password }) }),
  logout: () => request<null>("/api/auth/logout", { method: "POST" }),
  updateProfile: (patch: Record<string, unknown>) =>
    request<{ user: ApiUser }>("/api/me", { method: "PATCH", body: JSON.stringify(patch) }),
  getState: () => request<{ state: Record<string, unknown> | null; updatedAt: string | null }>("/api/me/state"),
  putState: (state: unknown) =>
    request<{ ok: boolean }>("/api/me/state", { method: "PUT", body: JSON.stringify({ state }) }),
  adminSchema: () => request<{ entities: AdminEntity[] }>("/api/admin/schema"),
  adminStats: () => request<AdminStats>("/api/admin/stats"),
  adminList: (type: string) => request<{ items: AdminItem[] }>("/api/admin/" + type),
  adminCreate: (type: string, payload: Record<string, unknown>) =>
    request<{ item: AdminItem }>("/api/admin/" + type, { method: "POST", body: JSON.stringify(payload) }),
  adminUpdate: (type: string, id: string, payload: Record<string, unknown>) =>
    request<{ item: AdminItem }>("/api/admin/" + type + "/" + id, { method: "PUT", body: JSON.stringify(payload) }),
  adminDelete: (type: string, id: string) =>
    request<null>("/api/admin/" + type + "/" + id, { method: "DELETE" }),
  adminFiles: () => request<{ files: AdminFile[] }>("/api/admin/files"),
  adminUpload: (file: File) => {
    const body = new FormData();
    body.append("file", file);
    return request<{ file: AdminFile }>("/api/admin/files", { method: "POST", body });
  },
  adminRenameFile: (id: string, name: string) =>
    request<{ file: AdminFile }>("/api/admin/files/" + id, { method: "PATCH", body: JSON.stringify({ name }) }),
  adminDeleteFile: (id: string) => request<null>("/api/admin/files/" + id, { method: "DELETE" }),
  adminUsers: (query = "") => request<{ users: AdminUser[] }>("/api/admin/users?q=" + encodeURIComponent(query)),
  adminUpdateUser: (id: string, patch: Record<string, unknown>) =>
    request<{ user: AdminUser }>("/api/admin/users/" + id, { method: "PATCH", body: JSON.stringify(patch) }),
  adminResetPassword: (id: string) =>
    request<{ password: string }>("/api/admin/users/" + id + "/reset-password", { method: "POST" }),
  adminAudit: () => request<{ entries: AdminLog[] }>("/api/admin/audit"),
 betaMe: () => request<{ application: BetaApplication | null }>("/api/beta/me"),
 applyBeta: (payload: { email: string; contact: string; platform: string; games: string[]; specs: string; message: string; consent: boolean; website?: string }) =>
 request<{ ok: boolean; application: BetaApplication | null }>("/api/beta/apply", { method: "POST", body: JSON.stringify(payload) }),
 adminBeta: (query = "", status = "") => {
 const params = new URLSearchParams();
 if (query) params.set("q", query);
 if (status) params.set("status", status);
 const suffix = params.toString();
 return request<{ applications: BetaApplication[]; summary: Record<string, number> }>("/api/admin/beta" + (suffix ? "?" + suffix : ""));
 },
 adminUpdateBeta: (id: string, patch: { status?: BetaStatus; adminNote?: string }) =>
 request<{ application: BetaApplication }>("/api/admin/beta/" + id, { method: "PATCH", body: JSON.stringify(patch) }),
 adminDeleteBeta: (id: string) => request<null>("/api/admin/beta/" + id, { method: "DELETE" }),
  market: (params: { game?: string; q?: string } = {}) => {
    const search = new URLSearchParams();
    if (params.game) search.set("game", params.game);
    if (params.q) search.set("q", params.q);
    const suffix = search.toString();
    return request<{ listings: MarketListing[]; moderation: string; payments: string; policy: string }>("/api/market" + (suffix ? "?" + suffix : ""));
  },
  marketMine: () => request<{ listings: MarketListing[] }>("/api/market/mine"),
  marketOrders: () => request<{ purchases: MarketOrder[]; sales: MarketOrder[] }>("/api/market/orders/me"),
  marketSubmit: (body: FormData) => request<{ listing: MarketListing }>("/api/market/listings", { method: "POST", body }),
  marketRequestOrder: (id: string, message: string) =>
    request<{ order: MarketOrder }>("/api/market/" + id + "/orders", { method: "POST", body: JSON.stringify({ message }) }),
  marketUpdateOrder: (id: string, status: "paid" | "cancelled") =>
    request<{ order: MarketOrder }>("/api/market/orders/" + id, { method: "PATCH", body: JSON.stringify({ status }) }),
  marketWithdraw: (id: string) => request<null>("/api/market/mine/" + id, { method: "DELETE" }),
  adminMarket: (query = "", status = "") => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (status) params.set("status", status);
    const suffix = params.toString();
    return request<{ listings: MarketListing[]; summary: Record<string, number> }>("/api/admin/market" + (suffix ? "?" + suffix : ""));
  },
  adminUpdateMarket: (id: string, patch: { status: MarketStatus; moderatorNote: string }) =>
    request<{ listing: MarketListing }>("/api/admin/market/" + id, { method: "PATCH", body: JSON.stringify(patch) }),
  adminDeleteMarket: (id: string) => request<null>("/api/admin/market/" + id, { method: "DELETE" }),
 cloud: () => request<{ files: CloudFile[]; quota: CloudQuota }>("/api/cloud"),
 cloudCheck: (hashes: string[]) =>
 request<{ existing: string[] }>("/api/cloud/check", { method: "POST", body: JSON.stringify({ hashes }) }),
 cloudUpload: (file: File, meta: { game: string; kind: "mod" | "config"; note?: string; sourcePath?: string }) => {
 const body = new FormData();
 body.append("file", file);
 body.append("game", meta.game);
 body.append("kind", meta.kind);
 if (meta.note) body.append("note", meta.note);
 if (meta.sourcePath) body.append("sourcePath", meta.sourcePath);
 return request<{ file: CloudFile; duplicate?: boolean }>("/api/cloud", { method: "POST", body });
 },
 cloudDelete: (id: string) => request<null>("/api/cloud/" + id, { method: "DELETE" }),
 cloudPublish: (id: string, note = "") =>
 request<{ listing: MarketListing }>("/api/cloud/" + id + "/publish", { method: "POST", body: JSON.stringify({ note }) }),
};

export type AdminField = {
  key: string;
  column?: string;
  label: string;
  type: "text" | "textarea" | "number" | "select" | "color" | "list" | "json" | "file";
  required?: boolean;
  max?: number;
  min?: number;
  step?: number;
  rows?: number;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  default?: string | number;
};

export type AdminEntity = {
  key: string;
  label: string;
  singular: string;
  idPrefix: string;
  fields: AdminField[];
};

export type AdminItem = Record<string, any>;

export type AdminFile = {
  id: string;
  name: string;
  mime: string;
  size: number;
  url: string;
  created_at?: string;
  createdAt?: string;
};

export type CloudFile = {
 id: string;
 name: string;
 game: string;
 kind: "mod" | "config";
 mime: string;
 size: number;
 sha256: string;
 note: string;
 sourcePath: string;
 createdAt: string;
 updatedAt: string;
};

export type CloudQuota = {
 used: number;
 limit: number;
 files: number;
 maxFile: number;
};

export type AdminUser = ApiUser & { banned: boolean; updatedAt?: string };

export type AdminLog = {
  actor: string;
  action: string;
  entity: string;
  entity_id: string | null;
  created_at: string;
};

export type AdminStats = {
  counts: { packs: number; mods: number; configs: number; injectors: number; donations: number; beta: number; betaPending: number; market: number; marketPending: number; users: number; admins: number; files: number };
  storageBytes: number;
  registrations: { date: string; count: number }[];
  latestUsers: { id: string; email: string; username: string; role: string; avatarColor: string; createdAt: string }[];
  latestLogs: AdminLog[];
};
