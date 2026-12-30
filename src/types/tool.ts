export type NavSectionId =
  | "home"
  | "pdf"
  | "video"
  | "audio"
  | "image"
  | "document"
  | "archive"
  | "queue"
  | "history"
  | "settings";

export type ToolCategory = "pdf" | "video" | "audio" | "image" | "document" | "archive";

export type ToolStatus = "ready" | "coming_soon";

export interface ToolDefinition {
  id: string;
  name: string;
  shortDescription: string;
  category: ToolCategory;
  group: string;
  icon: string;
  status: ToolStatus;
  phase: number;
  acceptedExtensions: string[];
  multiFile: boolean;
  engine: string;
}

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  description: string;
  phase: number;
}
