import { CategoryMeta, ToolDefinition } from "../../types/tool";
import { ToolCard } from "../common/ToolCard";

interface CategoryViewProps {
  category: CategoryMeta;
  tools: ToolDefinition[];
  onSelectTool: (tool: ToolDefinition) => void;
}

export function CategoryView({ category, tools, onSelectTool }: CategoryViewProps) {
  const groups = Array.from(new Set(tools.map((t) => t.group)));

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h2 className="text-[16px] font-semibold text-slate-900 dark:text-slate-100">
          {category.label}
        </h2>
        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
          {category.description}
        </p>
      </div>

      {groups.map((group) => {
        const groupTools = tools.filter((t) => t.group === group);
        return (
          <section key={group} className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {group}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {groupTools.map((tool) => (
                <ToolCard key={tool.id} tool={tool} onSelect={onSelectTool} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
