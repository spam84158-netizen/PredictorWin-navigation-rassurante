import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

/** Bascule entre le thème noir (par défaut) et le thème clair. */
export function ThemeToggle() {
  const [dark, setDark] = useState(true);
  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, []);
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={dark ? "Passer au thème clair" : "Passer au thème noir"}
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem("pw-theme", next ? "dark" : "light");
        } catch {
          /* préférence non enregistrée */
        }
        setDark(next);
      }}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
