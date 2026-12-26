import type { GlobalProvider } from "@ladle/react";
import { useLayoutEffect } from "react";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-ext-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-ext-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-ext-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-ext-700.css";
import "@fontsource/fraunces/latin-500.css";
import "@fontsource/fraunces/latin-ext-500.css";
import "@fontsource/fraunces/latin-600.css";
import "@fontsource/fraunces/latin-ext-600.css";
import "@fontsource/fraunces/latin-700.css";
import "@fontsource/fraunces/latin-ext-700.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/caveat/latin-ext-700.css";
import { isLocale, setLocale, useLocale } from "../src/i18n";
import "../src/index.css";
import "../src/ui/game.css";
import "../src/ui/wood.css";
import "../src/ui/lounge.css";
import "../src/ui/zen.css";
import "../src/ui/skins/christmas.css";

export const Provider: GlobalProvider = ({ children, globalState }) => {
  const locale = useLocale();
  const requested = new URLSearchParams(location.search).get("lang");
  useLayoutEffect(() => {
    if (globalState.theme === "light" || globalState.theme === "dark") {
      document.documentElement.dataset.theme = globalState.theme;
    }
  }, [globalState.theme]);
  useLayoutEffect(() => {
    if (isLocale(requested)) setLocale(requested);
  }, [requested]);
  return (
    <div key={locale} className="app-shell">
      {children}
    </div>
  );
};
