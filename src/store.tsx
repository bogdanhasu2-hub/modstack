import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { fallbackCatalog, type Catalog, type ConfigProduct } from "./data";
import { api, ApiError, getToken, setToken, LAUNCHER_DOWNLOAD, type ApiUser } from "./lib/api";

export type LauncherAccent = "lime" | "ice" | "ember" | "violet" | "rose";
export type LauncherDensity = "comfortable" | "compact";

export type Settings = {
  ram: number;
  resolution: string;
  java: string;
  autoUpdates: boolean;
  closeOnLaunch: boolean;
  notifications: boolean;
  accent: LauncherAccent;
  density: LauncherDensity;
  reduceMotion: boolean;
  ambient: boolean;
  modsPath: string;
  gamePaths: Record<string, string>;
};

type PersistedState = {
  ownedConfigs: string[];
  libraryMods: string[];
  enabledMods: string[];
  activeConfig: string | null;
  settings: Settings;
};

type Toast = { id: number; message: string; tone: "success" | "info" };
type Route = "site" | "launcher" | "admin";
type AuthView = "login" | "register";
export type AuthResult = { ok: true } | { ok: false; error: string; fields?: Record<string, string> };

type StoreValue = PersistedState & {
  route: Route;
  navigate: (route: Route, anchor?: string) => void;
  packs: Catalog["packs"];
  mods: Catalog["mods"];
  configProducts: ConfigProduct[];
  injectors: Catalog["injectors"];
  donationMethods: Catalog["donationMethods"];
  games: string[];
  modCategories: string[];
  catalogStats: Catalog["stats"];
  catalogStatus: "loading" | "ready" | "offline";
  refreshCatalog: () => Promise<void>;
  user: ApiUser | null;
  authReady: boolean;
  authOpen: boolean;
  authView: AuthView;
  openAuth: (view?: AuthView) => void;
  closeAuth: () => void;
  login: (login: string, password: string) => Promise<AuthResult>;
  register: (email: string, username: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfile: (patch: Record<string, unknown>) => Promise<AuthResult>;
  ownedProducts: ConfigProduct[];
  claimConfig: (id: string) => void;
  donateOpen: boolean;
  setDonateOpen: (open: boolean) => void;
 betaOpen: boolean;
 setBetaOpen: (open: boolean) => void;
  productOpen: string | null;
  openProduct: (id: string) => void;
  closeProduct: () => void;
  installMod: (id: string) => void;
  toggleMod: (id: string) => void;
  applyConfig: (id: string | null) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setGamePath: (game: string, path: string) => void;
  toasts: Toast[];
  toast: (message: string, tone?: "success" | "info") => void;
  dismissToast: (id: number) => void;
};

const STORAGE_KEY = "modstack-state-v4";
const OWNER_KEY = "modstack-state-owner-v1";
const GUEST_KEY = "modstack-guest-state-v1";

const defaultState: PersistedState = {
  ownedConfigs: [],
  libraryMods: [],
  enabledMods: [],
  activeConfig: null,
  settings: {
    ram: 8192,
    resolution: "1920 × 1080",
    java: "Java 21",
    autoUpdates: true,
    closeOnLaunch: false,
    notifications: true,
    accent: "lime",
    density: "comfortable",
    reduceMotion: false,
    ambient: true,
    modsPath: "",
  gamePaths: {},
  },
};

const StoreContext = createContext<StoreValue | null>(null);

function normalizeState(value: unknown): PersistedState {
  const parsed = (value && typeof value === "object" ? value : {}) as Partial<PersistedState>;
  const list = (input: unknown) => Array.isArray(input) ? input.filter((item): item is string => typeof item === "string") : [];
  const settings = { ...defaultState.settings, ...(parsed.settings || {}) };
  if (settings.java === "Windows 11") settings.java = "Java 21";
  if (!["lime", "ice", "ember", "violet", "rose"].includes(settings.accent)) settings.accent = "lime";
  if (!["comfortable", "compact"].includes(settings.density)) settings.density = "comfortable";
  if (typeof settings.modsPath !== "string") settings.modsPath = "";
 const rawPaths = settings.gamePaths;
 settings.gamePaths = rawPaths && typeof rawPaths === "object" && !Array.isArray(rawPaths)
 ? Object.fromEntries(Object.entries(rawPaths).filter((entry): entry is [string, string] => typeof entry[0] === "string" && typeof entry[1] === "string" && entry[1].trim().length > 0))
 : {};
  return {
    ownedConfigs: list(parsed.ownedConfigs),
    libraryMods: list(parsed.libraryMods),
    enabledMods: list(parsed.enabledMods),
    activeConfig: typeof parsed.activeConfig === "string" ? parsed.activeConfig : null,
    settings,
  };
}

function readState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState;
    return { ...defaultState, ...normalizeState(JSON.parse(raw)) };
  } catch {
    return defaultState;
  }
}

function mergeStates(local: PersistedState, remote: unknown): PersistedState {
  if (!remote) return local;
  const next = normalizeState(remote);
  const union = (a: string[], b: string[]) => Array.from(new Set([...a, ...b]));
  return {
    ...next,
    ownedConfigs: union(local.ownedConfigs, next.ownedConfigs),
    libraryMods: union(local.libraryMods, next.libraryMods),
    enabledMods: union(local.enabledMods, next.enabledMods),
    activeConfig: next.activeConfig ?? local.activeConfig,
    settings: { ...local.settings, ...next.settings },
  };
}

function readGuestState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(GUEST_KEY);
    return raw ? { ...defaultState, ...normalizeState(JSON.parse(raw)) } : defaultState;
  } catch {
    return defaultState;
  }
}

function routeFromHash(): Route {
  if (window.modstack && window.location.hash.startsWith("#/launcher")) return "launcher";
  if (window.location.hash.startsWith("#/admin")) return "admin";
  return "site";
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<PersistedState>(readState);
  const [owner, setOwner] = useState<string>(() => {
    try { return window.localStorage.getItem(OWNER_KEY) || "guest"; } catch { return "guest"; }
  });
  const [route, setRoute] = useState<Route>(routeFromHash);
  const [productOpen, setProductOpen] = useState<string | null>(null);
  const [donateOpen, setDonateOpen] = useState(false);
 const [betaOpen, setBetaOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [catalog, setCatalog] = useState<Catalog>(fallbackCatalog);
  const [catalogStatus, setCatalogStatus] = useState<"loading" | "ready" | "offline">("loading");
  const [user, setUser] = useState<ApiUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authView, setAuthView] = useState<AuthView>("login");

  const dataRef = useRef(data);
  const ownerRef = useRef(owner);
  const hydratedRef = useRef(false);
  useEffect(() => { dataRef.current = data; }, [data]);
  useEffect(() => { ownerRef.current = owner; }, [owner]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      window.localStorage.setItem(OWNER_KEY, owner);
    } catch {
      // Storage can be unavailable in private preview contexts.
    }
  }, [data, owner]);

  useEffect(() => {
    if (!window.modstack && window.location.hash.startsWith("#/launcher")) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#/`);
    }
    const onHashChange = () => {
      setRoute(routeFromHash());
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const next = await api.catalog();
      setCatalog(next);
      setCatalogStatus("ready");
    } catch {
      setCatalogStatus("offline");
    }
  }, []);

 useEffect(() => {
 void refreshCatalog();
 if (!data.settings.autoUpdates) return;
 const timer = window.setInterval(() => { if (!document.hidden) void refreshCatalog(); }, 300000);
 return () => window.clearInterval(timer);
 }, [refreshCatalog, data.settings.autoUpdates]);

  const hydrateUser = useCallback(async (nextUser: ApiUser) => {
    hydratedRef.current = false;
    let remote: unknown = null;
    try {
      const response = await api.getState();
      remote = response.state;
    } catch {
      remote = null;
    }
    const currentOwner = ownerRef.current;
    const local = dataRef.current;
    let nextState: PersistedState;
    if (currentOwner === "guest" || currentOwner === nextUser.id) nextState = mergeStates(local, remote);
    else nextState = normalizeState(remote);
    if (!remote && currentOwner !== "guest" && currentOwner !== nextUser.id) nextState = defaultState;
    setUser(nextUser);
    setOwner(nextUser.id);
    setData(nextState);
    try {
      await api.putState(nextState);
    } catch {
      // Local state still works offline.
    }
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const me = await api.me();
        if (cancelled) return;
        if (me.user) {
          await hydrateUser(me.user);
        } else {
          // The server answered and there is no session: do not keep showing
          // a previous account's cached library in the guest UI.
          setUser(null);
          if (ownerRef.current !== "guest") {
            setOwner("guest");
            setData(readGuestState());
          }
          hydratedRef.current = true;
        }
      } catch {
        hydratedRef.current = true;
      } finally {
        if (!cancelled) setAuthReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [hydrateUser]);

  useEffect(() => {
    if (!user || !authReady || !hydratedRef.current || owner !== user.id) return;
    const timer = window.setTimeout(() => {
      api.putState(data).catch(() => undefined);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [data, user, authReady, owner]);

  const openAuth = useCallback((view: AuthView = "login") => {
    setAuthView(view);
    setAuthOpen(true);
  }, []);
  const closeAuth = useCallback(() => setAuthOpen(false), []);

  const rememberGuest = useCallback(() => {
    if (ownerRef.current !== "guest") return;
    try { window.localStorage.setItem(GUEST_KEY, JSON.stringify(dataRef.current)); } catch { /* noop */ }
  }, []);

  const login = useCallback(async (loginValue: string, password: string): Promise<AuthResult> => {
    try {
      rememberGuest();
      const response = await api.login(loginValue, password);
      await setToken(response.token);
      await hydrateUser(response.user);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof ApiError ? error.message : "Не удалось войти. Проверьте соединение.",
        fields: error instanceof ApiError ? error.fields : {},
      };
    }
  }, [hydrateUser, rememberGuest]);

  const register = useCallback(async (email: string, username: string, password: string): Promise<AuthResult> => {
    try {
      rememberGuest();
      const response = await api.register(email, username, password);
      await setToken(response.token);
      await hydrateUser(response.user);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof ApiError ? error.message : "Не удалось создать аккаунт.",
        fields: error instanceof ApiError ? error.fields : {},
      };
    }
  }, [hydrateUser, rememberGuest]);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* noop */ }
    await setToken(null);
    setUser(null);
    hydratedRef.current = false;
    setOwner("guest");
    setData(readGuestState());
    hydratedRef.current = true;
  }, []);

  const updateProfile = useCallback(async (patch: Record<string, unknown>): Promise<AuthResult> => {
    try {
      const response = await api.updateProfile(patch);
      setUser(response.user);
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof ApiError ? error.message : "Не удалось сохранить профиль",
        fields: error instanceof ApiError ? error.fields : {},
      };
    }
  }, []);

  const toast = useCallback((message: string, tone: "success" | "info" = "success") => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const navigate = useCallback((next: Route, anchor?: string) => {
    if (next === "launcher" && !window.modstack) {
      window.location.assign(LAUNCHER_DOWNLOAD);
      return;
    }
    if (next === "launcher") window.location.hash = "/launcher";
    else if (next === "admin") window.location.hash = "/admin";
    else window.location.hash = "/";
    window.setTimeout(() => {
      if (anchor) document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "instant" });
    }, 30);
  }, []);

  const claimConfig = useCallback((id: string) => {
    const product = catalog.configs.find((item) => item.id === id);
    if (!product) return;
    if (data.ownedConfigs.includes(id)) {
      toast("Этот конфиг уже в вашей библиотеке", "info");
      return;
    }
    setData((current) => ({ ...current, ownedConfigs: [...current.ownedConfigs, id] }));
    toast(`${product.name} добавлен в библиотеку — бесплатно`);
  }, [catalog.configs, data.ownedConfigs, toast]);

  const installMod = useCallback((id: string) => {
    if (data.libraryMods.includes(id)) {
      toast("Мод уже установлен", "info");
      return;
    }
    setData((current) => ({
      ...current,
      libraryMods: [...current.libraryMods, id],
      enabledMods: [...current.enabledMods, id],
    }));
    toast("Мод добавлен в библиотеку лаунчера");
  }, [data.libraryMods, toast]);

  const toggleMod = useCallback((id: string) => {
    setData((current) => ({
      ...current,
      enabledMods: current.enabledMods.includes(id)
        ? current.enabledMods.filter((item) => item !== id)
        : [...current.enabledMods, id],
    }));
  }, []);

  const applyConfig = useCallback((id: string | null) => {
    setData((current) => ({ ...current, activeConfig: id }));
    toast(id ? "Конфиг применён" : "Возвращён ванильный профиль");
  }, [toast]);

  const setGamePath = useCallback((game: string, path: string) => {
  setData((current) => ({
    ...current,
    settings: {
      ...current.settings,
      gamePaths: path.trim()
        ? { ...current.settings.gamePaths, [game]: path.trim() }
        : Object.fromEntries(Object.entries(current.settings.gamePaths).filter(([key]) => key !== game)),
    },
  }));
}, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }, []);

  const ownedProducts = useMemo(
    () => data.ownedConfigs.map((id) => catalog.configs.find((item) => item.id === id)).filter(Boolean) as ConfigProduct[],
    [data.ownedConfigs, catalog.configs],
  );

  const value: StoreValue = {
    ...data,
    route,
    navigate,
    packs: catalog.packs,
    mods: catalog.mods,
    configProducts: catalog.configs,
    injectors: catalog.injectors,
    donationMethods: catalog.donationMethods,
    games: catalog.games,
    modCategories: catalog.modCategories,
    catalogStats: catalog.stats,
    catalogStatus,
    refreshCatalog,
    user,
    authReady,
    authOpen,
    authView,
    openAuth,
    closeAuth,
    login,
    register,
    logout,
    updateProfile,
    ownedProducts,
    claimConfig,
    donateOpen,
    setDonateOpen,
 betaOpen,
 setBetaOpen,
    productOpen,
    openProduct: setProductOpen,
    closeProduct: () => setProductOpen(null),
    installMod,
    toggleMod,
    applyConfig,
    updateSettings,
    setGamePath,
    toasts,
    toast,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used inside StoreProvider");
  return context;
}
