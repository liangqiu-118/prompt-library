import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Search, Settings2, X } from 'lucide-react';
import { useLibrary } from '../lib/library';
import { play, tick } from '../lib/sound';
import { PromptCard } from './PromptCard';
import { SoundToggle } from './SoundToggle';
import { ManageModal } from './ManageModal';

const PAGE_SIZE = 24;

export function GalleryPage() {
  const { prompts, categories, tools, tags, loading, error, reload } = useLibrary();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [toolId, setToolId] = useState('');
  const [tagId, setTagId] = useState('');
  const [manageOpen, setManageOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query.trim()), 200);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      if (event.key === '/' && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if ((event.key === 'n' || event.key === 'N') && !typing && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        navigate('/new');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate]);

  const topCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const prompt of prompts) {
      const seen = new Set<string>();
      for (const category of prompt.categories) {
        seen.add(category.id);
        if (category.parent_id) seen.add(category.parent_id);
      }
      for (const id of seen) map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [prompts]);

  const filtered = useMemo(() => {
    const childIds = new Set(
      categoryId ? categories.filter((c) => c.parent_id === categoryId).map((c) => c.id) : []
    );
    const keyword = debounced.toLowerCase();

    return prompts.filter((prompt) => {
      if (categoryId) {
        const hit = prompt.categories.some((c) => c.id === categoryId || childIds.has(c.id));
        if (!hit) return false;
      }
      if (toolId && prompt.tool_id !== toolId) return false;
      if (tagId && !prompt.tags.some((t) => t.id === tagId)) return false;
      if (keyword) {
        const haystack = `${prompt.title} ${prompt.content} ${prompt.note} ${prompt.tags
          .map((t) => t.name)
          .join(' ')}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    });
  }, [prompts, categories, categoryId, toolId, tagId, debounced]);

  const visiblePrompts = useMemo(() => filtered.slice(0, visibleCount), [filtered, visibleCount]);
  const hasMore = visibleCount < filtered.length;

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [debounced, categoryId, toolId, tagId]);

  const selectedChildren = useMemo(
    () => (categoryId ? categories.filter((c) => c.parent_id === categoryId) : []),
    [categories, categoryId]
  );

  function toggleCategory(id: string) {
    tick();
    setCategoryId((prev) => (prev === id ? null : id));
  }

  function resetFilters() {
    setQuery('');
    setCategoryId(null);
    setToolId('');
    setTagId('');
  }

  const hasFilters = Boolean(query || categoryId || toolId || tagId);

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3">
          <h1 className="mr-2 hidden shrink-0 text-base font-medium sm:block">提示词库</h1>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、提示词、备注…"
              className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-8 text-sm outline-none focus:border-accent"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="清空搜索"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <select
            value={toolId}
            onChange={(e) => {
              tick();
              setToolId(e.target.value);
            }}
            className="hidden h-9 rounded-lg border border-line bg-surface px-2 text-sm outline-none focus:border-accent md:block"
          >
            <option value="">全部工具</option>
            {tools.map((tool) => (
              <option key={tool.id} value={tool.id}>
                {tool.name}
              </option>
            ))}
          </select>

          <select
            value={tagId}
            onChange={(e) => {
              tick();
              setTagId(e.target.value);
            }}
            className="hidden h-9 rounded-lg border border-line bg-surface px-2 text-sm outline-none focus:border-accent md:block"
          >
            <option value="">全部标签</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setManageOpen(true)}
            aria-label="管理分类与标签"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-text"
          >
            <Settings2 className="h-4 w-4" />
          </button>

          <SoundToggle />

          <button
            type="button"
            onClick={() => navigate('/new')}
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3 text-sm font-medium text-accent-ink"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">新增</span>
          </button>
        </div>

        <div className="flex gap-2 px-4 pb-3 md:hidden">
          <select
            value={toolId}
            onChange={(e) => {
              tick();
              setToolId(e.target.value);
            }}
            className="h-9 flex-1 rounded-lg border border-line bg-surface px-2 text-sm outline-none"
          >
            <option value="">全部工具</option>
            {tools.map((tool) => (
              <option key={tool.id} value={tool.id}>
                {tool.name}
              </option>
            ))}
          </select>
          <select
            value={tagId}
            onChange={(e) => {
              tick();
              setTagId(e.target.value);
            }}
            className="h-9 flex-1 rounded-lg border border-line bg-surface px-2 text-sm outline-none"
          >
            <option value="">全部标签</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-6">
        <aside className="hidden w-56 shrink-0 lg:block">
          <nav className="sticky top-24 space-y-1">
            <button
              type="button"
              onClick={() => {
                tick();
                setCategoryId(null);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                categoryId === null ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
              }`}
            >
              <span>全部</span>
              <span className="text-xs">{prompts.length}</span>
            </button>

            {topCategories.map((category) => {
              const children = categories.filter((c) => c.parent_id === category.id);
              const active = categoryId === category.id;
              return (
                <div key={category.id}>
                  <button
                    type="button"
                    onClick={() => toggleCategory(category.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                      active ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
                    }`}
                  >
                    <span>{category.name}</span>
                    <span className="text-xs">{counts.get(category.id) ?? 0}</span>
                  </button>
                  {children.length > 0 && (
                    <div className="ml-3 border-l border-line pl-2">
                      {children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => toggleCategory(child.id)}
                          className={`flex w-full items-center justify-between rounded-lg px-3 py-1.5 text-xs transition-colors ${
                            categoryId === child.id ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
                          }`}
                        >
                          <span>{child.name}</span>
                          <span>{counts.get(child.id) ?? 0}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar lg:hidden">
            <button
              type="button"
              onClick={() => {
                tick();
                setCategoryId(null);
              }}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
                categoryId === null ? 'border-accent text-text' : 'border-line text-muted'
              }`}
            >
              全部
            </button>
            {topCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => toggleCategory(category.id)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs ${
                  categoryId === category.id ? 'border-accent text-text' : 'border-line text-muted'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>

          {selectedChildren.length > 0 && (
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1 no-scrollbar lg:hidden">
              {selectedChildren.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => toggleCategory(child.id)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs ${
                    categoryId === child.id ? 'border-accent text-text' : 'border-line text-muted'
                  }`}
                >
                  {child.name}
                </button>
              ))}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-red-500/40 bg-red-950/40 p-4 text-sm text-red-200">
              加载失败：{error}
              <button
                type="button"
                onClick={() => void reload()}
                className="ml-3 underline underline-offset-2"
              >
                重试
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="overflow-hidden rounded-xl border border-line bg-surface">
                  <div className="aspect-4/5 w-full animate-pulse bg-surface-2" />
                  <div className="space-y-2 p-3">
                    <div className="h-3 w-3/4 animate-pulse rounded bg-surface-2" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-surface-2" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line py-20 text-center">
              <p className="text-sm text-muted">
                {hasFilters ? '没有符合条件的提示词' : '还没有提示词，先添加第一条吧'}
              </p>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-4 rounded-lg border border-line px-4 py-2 text-sm text-text hover:border-accent"
                >
                  清除筛选
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/new')}
                  className="mt-4 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink"
                >
                  新增提示词
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mb-3 flex items-center justify-between text-xs text-muted">
                <span>
                  共 {filtered.length} 条
                  {hasMore && `（已显示 ${visibleCount} 条）`}
                </span>
                {hasFilters && (
                  <button type="button" onClick={resetFilters} className="hover:text-text">
                    清除筛选
                  </button>
                )}
              </div>
              <motion.div layout className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                <AnimatePresence initial={false}>
                  {visiblePrompts.map((prompt) => (
                    <PromptCard
                      key={prompt.id}
                      prompt={prompt}
                      onOpen={() => {
                        play('fav');
                        navigate(`/prompt/${prompt.id}`);
                      }}
                    />
                  ))}
                </AnimatePresence>
              </motion.div>
              {hasMore && (
                <div className="mt-6 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                    className="rounded-lg border border-line px-6 py-2.5 text-sm text-text transition-colors hover:border-accent"
                  >
                    加载更多（还剩 {filtered.length - visibleCount} 条）
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <ManageModal open={manageOpen} onClose={() => setManageOpen(false)} />
    </div>
  );
}
