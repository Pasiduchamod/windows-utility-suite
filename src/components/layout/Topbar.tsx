import { useEffect, useRef } from "react";
import { Moon, Search, Sun, X } from "lucide-react";
import { ThemeMode } from "../../types/settings";

interface TopbarProps {
  title: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isDesktop: boolean;
}

export function Topbar({
  title,
  searchQuery,
  onSearchChange,
  theme,
  onToggleTheme,
}: TopbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === inputRef.current) {
        onSearchChange("");
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSearchChange]);

  return (
    <header className="h-[52px] shrink-0 bg-white dark:bg-[#191d23] border-b border-[#e2e5ea] dark:border-[#2a303a] px-5 flex items-center justify-between gap-4">
      <h1 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 truncate">
        {title}
      </h1>

      <div className="flex items-center gap-2.5">
        <div className="relative w-56 sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tools..."
            aria-label="Search tools"
            className="w-full h-8 pl-8 pr-7 text-xs rounded border border-[#d6dae1] dark:border-[#343b48] bg-[#f9fafb] dark:bg-[#222730] text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-accent-500 focus:bg-white dark:focus:bg-[#1c2026] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          className="h-8 w-8 rounded border border-[#d6dae1] dark:border-[#343b48] bg-white dark:bg-[#222730] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#2a303a] flex items-center justify-center transition-colors shrink-0"
        >
          {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>
    </header>
  );
}
