import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fetchOptions, fetchPrompts } from './api';
import type { Category, Prompt, Tag, Tool } from './types';

type LibraryState = {
  prompts: Prompt[];
  categories: Category[];
  tools: Tool[];
  tags: Tag[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
};

const LibraryContext = createContext<LibraryState | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tools, setTools] = useState<Tool[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setError(null);
    try {
      const [promptRows, options] = await Promise.all([fetchPrompts(), fetchOptions()]);
      setPrompts(promptRows);
      setCategories(options.categories);
      setTools(options.tools);
      setTags(options.tags);
    } catch (err) {
      setError(err instanceof Error ? err.message : '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<LibraryState>(
    () => ({ prompts, categories, tools, tags, loading, error, reload }),
    [prompts, categories, tools, tags, loading, error, reload]
  );

  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>;
}

export function useLibrary(): LibraryState {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error('useLibrary 必须在 LibraryProvider 内使用');
  return ctx;
}

export type { Category, Prompt, Tag, Tool };
