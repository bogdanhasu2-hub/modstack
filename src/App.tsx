import { useEffect } from "react";
import { Landing } from "./pages/Landing";
import { Launcher } from "./pages/Launcher";
import { Admin } from "./pages/Admin";
import { StoreProvider, useStore } from "./store";
import { DonateModal, ProductModal, ToastStack } from "./components/Overlays";
import { AuthModal } from "./components/AuthModal";
import { BetaModal } from "./components/BetaModal";

function AppShell() {
  const { route, productOpen, donateOpen, authOpen, betaOpen } = useStore();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  useEffect(() => {
    document.title =
      route === "launcher" ? "MODSTACK Launcher"
        : route === "admin" ? "MODSTACK — Админ-панель"
          : "MODSTACK — моды и кфг для всех игр";
  }, [route]);

  useEffect(() => {
    const overlayOpen = donateOpen || betaOpen || Boolean(productOpen) || authOpen;
    document.body.style.overflow = overlayOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [donateOpen, betaOpen, productOpen, authOpen]);

  return (
    <>
      {route === "launcher" ? <Launcher /> : route === "admin" ? <Admin /> : <Landing />}
      <AuthModal />
      <ProductModal />
      <DonateModal />
 <BetaModal />
      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
