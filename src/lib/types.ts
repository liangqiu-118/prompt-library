export type Category = {
  id: string;
  name: string;
  parent_id: string | null;
  sort: number;
};

export type Tool = {
  id: string;
  name: string;
  sort: number;
};

export type Tag = {
  id: string;
  name: string;
};

export type MediaType = 'image' | 'video';

export type MediaItem = {
  id: string;
  prompt_id: string;
  type: MediaType;
  url: string;
  thumb_url: string | null;
  sort: number;
};

export type Prompt = {
  id: string;
  title: string;
  content: string;
  note: string;
  source_url: string | null;
  tool_id: string | null;
  created_at: string;
  updated_at: string;
  tool: Tool | null;
  categories: Category[];
  tags: Tag[];
  media: MediaItem[];
};

export type PromptInput = {
  title: string;
  content: string;
  note: string;
  source_url: string | null;
  tool_id: string | null;
  category_ids: string[];
  tag_ids: string[];
};

export type DraftMedia = {
  key: string;
  type: MediaType;
  url: string;
  thumb_url: string | null;
  file?: File;
  previewUrl?: string;
};
