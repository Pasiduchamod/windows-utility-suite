import {
  Archive,
  FileSpreadsheet,
  FileText,
  Film,
  History,
  Home,
  Image,
  ListChecks,
  Music,
  Settings,
} from "lucide-react";
import { NavSectionId } from "../../types/tool";
import appLogo from "../../assets/logo.png";

interface SidebarProps {
  activeSection: NavSectionId;
  onNavigate: (section: NavSectionId) => void;
  queueCount: number;
  historyCount: number;
}

interface NavItem {
  id: NavSectionId;
  label: string;
  icon: typeof Home;
  badge?: number;
}

export function Sidebar({
  activeSection,
  onNavigate,
  queueCount,
  historyCount,
}: SidebarProps) {
  const toolItems: NavItem[] = [
    { id: "pdf", label: "PDF", icon: FileText },
    { id: "video", label: "Video", icon: Film },
    { id: "audio", label: "Audio", icon: Music },
    { id: "image", label: "Images", icon: Image },
    { id: "document", label: "Documents", icon: FileSpreadsheet },
    { id: "archive", label: "Archives", icon: Archive },
  ];

  const systemItems: NavItem[] = [
    { id: "queue", label: "Queue", icon: ListChecks, badge: queueCount },
    { id: "history", label: "History", icon: History, badge: historyCount },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const renderItem = (item: NavItem) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onNavigate(item.id)}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-[13px] transition-colors ${
          isActive
            ? "bg-accent-50 text-accent-700 font-semibold dark:bg-accent-950/60 dark:text-accent-300"
            : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#232832]"
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 ${
              isActive ? "text-accent-600 dark:text-accent-400" : "text-slate-400"
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {typeof item.badge === "number" && item.badge > 0 && (
          <span className="px-1.5 py-0.5 text-[11px] font-medium rounded bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200 tabular-nums">
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-[200px] shrink-0 h-full bg-white dark:bg-[#191d23] border-r border-[#e2e5ea] dark:border-[#2a303a] flex flex-col select-none">
      {/* Brand */}
      <div className="h-[52px] px-4 flex items-center gap-2.5">
        <img
          src={appLogo}
          alt="Utility Suite logo"
          className="w-7 h-7 rounded-md object-contain bg-white border border-[#e2e5ea] dark:border-[#323946] shrink-0"
        />
        <span className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
          Utility Suite
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-1">
        {renderItem({ id: "home", label: "Home", icon: Home })}

        <div className="my-2 border-t border-[#eef0f3] dark:border-[#262c36]" />
        <div className="space-y-0.5">{toolItems.map(renderItem)}</div>

        <div className="my-2 border-t border-[#eef0f3] dark:border-[#262c36]" />
        <div className="space-y-0.5">{systemItems.map(renderItem)}</div>
      </nav>
    </aside>
  );
}
