import { MEDIA_BUCKET, supabase } from './supabase';
import { compressImage, makeThumbnail } from './image';
import type { Category, DraftMedia, MediaItem, Prompt, PromptInput, Tag, Tool } from './types';

const PROMPT_SELECT = `
  id, title, content, note, source_url, tool_id, created_at, updated_at,
  tool:tools(id, name, sort),
  prompt_categories(category:categories(id, name, parent_id, sort)),
  prompt_tags(tag:tags(id, name)),
  media(id, prompt_id, type, url, thumb_url, sort)
`;

type RawPrompt = {
  id: string;
  title: string;
  content: string;
  note: string;
  source_url: string | null;
  tool_id: string | null;
  created_at: string;
  updated_at: string;
  tool: Tool | null;
  prompt_categories: { category: Category | null }[];
  prompt_tags: { tag: Tag | null }[];
  media: MediaItem[];
};

function mapPrompt(row: RawPrompt): Prompt {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    note: row.note,
    source_url: row.source_url,
    tool_id: row.tool_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    tool: row.tool,
    categories: (row.prompt_categories ?? []).map((r) => r.category).filter((c): c is Category => Boolean(c)),
    tags: (row.prompt_tags ?? []).map((r) => r.tag).filter((t): t is Tag => Boolean(t)),
    media: [...(row.media ?? [])].sort((a, b) => a.sort - b.sort)
  };
}

export async function fetchPrompts(): Promise<Prompt[]> {
  const { data, error } = await supabase
    .from('prompts')
    .select(PROMPT_SELECT)
    .order('updated_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row) => mapPrompt(row as unknown as RawPrompt));
}

export async function fetchOptions(): Promise<{ categories: Category[]; tools: Tool[]; tags: Tag[] }> {
  const [categories, tools, tags] = await Promise.all([
    supabase.from('categories').select('*').order('sort', { ascending: true }).order('name', { ascending: true }),
    supabase.from('tools').select('*').order('sort', { ascending: true }).order('name', { ascending: true }),
    supabase.from('tags').select('*').order('name', { ascending: true })
  ]);
  if (categories.error) throw categories.error;
  if (tools.error) throw tools.error;
  if (tags.error) throw tags.error;
  return {
    categories: (categories.data ?? []) as Category[],
    tools: (tools.data ?? []) as Tool[],
    tags: (tags.data ?? []) as Tag[]
  };
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function publicUrl(path: string): string {
  return supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

function pathFromUrl(url: string): string | null {
  const marker = `/object/public/${MEDIA_BUCKET}/`;
  const index = url.indexOf(marker);
  if (index === -1) return null;
  return decodeURIComponent(url.slice(index + marker.length));
}

async function uploadBlob(path: string, blob: Blob, contentType: string) {
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, blob, {
    contentType,
    upsert: false
  });
  if (error) throw error;
  return publicUrl(path);
}

async function uploadDraft(promptId: string, draft: DraftMedia): Promise<{ url: string; thumb_url: string | null }> {
  const file = draft.file;
  if (!file) return { url: draft.url, thumb_url: draft.thumb_url };

  if (draft.type === 'video') {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'mp4';
    const url = await uploadBlob(`${promptId}/${randomId()}.${ext}`, file, file.type || 'video/mp4');
    return { url, thumb_url: null };
  }

  const [full, thumb] = await Promise.all([compressImage(file), makeThumbnail(file)]);
  const base = `${promptId}/${randomId()}`;
  const [url, thumbUrl] = await Promise.all([
    uploadBlob(`${base}.webp`, full, 'image/webp'),
    uploadBlob(`${base}_thumb.webp`, thumb, 'image/webp')
  ]);
  return { url, thumb_url: thumbUrl };
}

async function removeFiles(urls: string[]) {
  const paths = urls.map(pathFromUrl).filter((p): p is string => Boolean(p));
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove(paths);
  if (error) throw error;
}

export type SaveParams = {
  id?: string;
  input: PromptInput;
  media: DraftMedia[];
  removedUrls: string[];
  onProgress?: (done: number, total: number) => void;
};

export async function savePrompt({ id, input, media, removedUrls, onProgress }: SaveParams): Promise<string> {
  if (removedUrls.length > 0) {
    await removeFiles(removedUrls);
  }

  let promptId = id;
  if (promptId) {
    const { error } = await supabase
      .from('prompts')
      .update({ title: input.title, content: input.content, note: input.note, source_url: input.source_url, tool_id: input.tool_id })
      .eq('id', promptId);
    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from('prompts')
      .insert({ title: input.title, content: input.content, note: input.note, source_url: input.source_url, tool_id: input.tool_id })
      .select('id')
      .single();
    if (error) throw error;
    promptId = data.id as string;
  }

  const relations = [
    supabase.from('prompt_categories').delete().eq('prompt_id', promptId),
    supabase.from('prompt_tags').delete().eq('prompt_id', promptId)
  ];
  for (const op of relations) {
    const { error } = await op;
    if (error) throw error;
  }

  if (input.category_ids.length > 0) {
    const { error } = await supabase
      .from('prompt_categories')
      .insert(input.category_ids.map((category_id) => ({ prompt_id: promptId, category_id })));
    if (error) throw error;
  }

  if (input.tag_ids.length > 0) {
    const { error } = await supabase
      .from('prompt_tags')
      .insert(input.tag_ids.map((tag_id) => ({ prompt_id: promptId, tag_id })));
    if (error) throw error;
  }

  const pending = media.filter((m) => m.file);
  let done = 0;
  const uploaded = new Map<string, { url: string; thumb_url: string | null }>();
  for (const draft of pending) {
    const result = await uploadDraft(promptId, draft);
    uploaded.set(draft.key, result);
    done += 1;
    onProgress?.(done, pending.length);
  }

  const { error: clearError } = await supabase.from('media').delete().eq('prompt_id', promptId);
  if (clearError) throw clearError;

  if (media.length > 0) {
    const rows = media.map((draft, index) => {
      const result = uploaded.get(draft.key);
      return {
        prompt_id: promptId,
        type: draft.type,
        url: result?.url ?? draft.url,
        thumb_url: result?.thumb_url ?? draft.thumb_url,
        sort: index
      };
    });
    const { error } = await supabase.from('media').insert(rows);
    if (error) throw error;
  }

  return promptId;
}

export async function deletePrompt(prompt: Prompt) {
  await removeFiles(prompt.media.map((m) => m.url).concat(prompt.media.map((m) => m.thumb_url ?? '')).filter(Boolean));
  const { error } = await supabase.from('prompts').delete().eq('id', prompt.id);
  if (error) throw error;
}

async function insertOption<T>(table: 'categories' | 'tools' | 'tags', values: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.from(table).insert(values).select('*').single();
  if (error) throw error;
  return data as T;
}

export function createCategory(name: string, parentId: string | null, sort: number) {
  return insertOption<Category>('categories', { name, parent_id: parentId, sort });
}

export function createTool(name: string, sort: number) {
  return insertOption<Tool>('tools', { name, sort });
}

export function createTag(name: string) {
  return insertOption<Tag>('tags', { name });
}

async function deleteOption(table: 'categories' | 'tools' | 'tags', id: string) {
  const { error } = await supabase.from(table).delete().eq('id', id);
  if (error) throw error;
}

export const deleteCategory = (id: string) => deleteOption('categories', id);
export const deleteTool = (id: string) => deleteOption('tools', id);
export const deleteTag = (id: string) => deleteOption('tags', id);
