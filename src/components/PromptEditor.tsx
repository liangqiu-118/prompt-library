import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Plus } from 'lucide-react';
import { createTag, savePrompt } from '../lib/api';
import { useLibrary } from '../lib/library';
import { play } from '../lib/sound';
import type { DraftMedia, Prompt } from '../lib/types';
import { MediaUploader } from './MediaUploader';
import { useToast } from './Toast';

export function PromptEditor() {
  const { id } = useParams();
  const { prompts, loading } = useLibrary();
  const prompt = id ? prompts.find((p) => p.id === id) : undefined;

  if (loading) {
    return <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">加载中…</div>;
  }

  if (id && !prompt) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg text-sm text-muted">
        <p>找不到这条提示词</p>
        <button
          type="button"
          onClick={() => navigateBack()}
          className="rounded-lg border border-line px-4 py-2 text-text"
        >
          返回列表
        </button>
      </div>
    );
  }

  return <EditorForm key={prompt?.id ?? 'new'} prompt={prompt} />;
}

function navigateBack() {
  window.history.back();
}

function EditorForm({ prompt }: { prompt?: Prompt }) {
  const navigate = useNavigate();
  const { categories, tools, tags, reload } = useLibrary();
  const { push } = useToast();

  const [title, setTitle] = useState(prompt?.title ?? '');
  const [content, setContent] = useState(prompt?.content ?? '');
  const [note, setNote] = useState(prompt?.note ?? '');
  const [sourceUrl, setSourceUrl] = useState(prompt?.source_url ?? '');
  const [toolId, setToolId] = useState(prompt?.tool_id ?? '');
  const [categoryIds, setCategoryIds] = useState<string[]>(prompt?.categories.map((c) => c.id) ?? []);
  const [tagIds, setTagIds] = useState<string[]>(prompt?.tags.map((t) => t.id) ?? []);
  const [media, setMedia] = useState<DraftMedia[]>(
    () =>
      prompt?.media.map((m) => ({
        key: m.id,
        type: m.type,
        url: m.url,
        thumb_url: m.thumb_url
      })) ?? []
  );
  const [removedUrls, setRemovedUrls] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const topCategories = categories.filter((c) => !c.parent_id);

  function toggle(list: string[], setList: (next: string[]) => void, id: string) {
    play('fav');
    setList(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  function removeMedia(item: DraftMedia) {
    play('delete');
    setMedia((prev) => prev.filter((m) => m.key !== item.key));
    if (item.url) {
      setRemovedUrls((prev) => [...prev, item.url, ...(item.thumb_url ? [item.thumb_url] : [])]);
    }
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
  }

  async function handleAddTag() {
    const name = newTag.trim();
    if (!name) return;
    try {
      const tag = await createTag(name);
      setTagIds((prev) => [...prev, tag.id]);
      setNewTag('');
      play('save');
      push('标签已添加', 'ok');
      await reload();
    } catch (err) {
      play('error');
      const message = err instanceof Error ? err.message : '添加失败';
      push(message.includes('duplicate') ? '这个标签已经有了' : message, 'error');
    }
  }

  async function handleSave() {
    if (saving) return;
    if (!title.trim() || !content.trim()) {
      play('error');
      push('标题和提示词正文不能为空', 'error');
      return;
    }

    setSaving(true);
    setProgress(null);
    try {
      const savedId = await savePrompt({
        id: prompt?.id,
        input: {
          title: title.trim(),
          content: content.trim(),
          note: note.trim(),
          source_url: sourceUrl.trim() || null,
          tool_id: toolId || null,
          category_ids: categoryIds,
          tag_ids: tagIds
        },
        media,
        removedUrls,
        onProgress: (done, total) => setProgress({ done, total })
      });
      await reload();
      play('save');
      push('已保存', 'ok');
      navigate(`/prompt/${savedId}`, { replace: true });
    } catch (err) {
      play('error');
      push(err instanceof Error ? err.message : '保存失败', 'error');
      setSaving(false);
    }
  }

  return (
    <div className="min-h-dvh bg-bg pb-28">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-text"
          >
            <ArrowLeft className="h-4 w-4" />
            取消
          </button>

          <h1 className="text-sm font-medium">{prompt ? '编辑提示词' : '新增提示词'}</h1>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink disabled:opacity-60"
          >
            {saving ? (progress ? `上传 ${progress.done}/${progress.total}` : '保存中…') : '保存'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">标题</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：电影感侧光人像"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">提示词正文</span>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={8}
            placeholder="把完整提示词粘贴到这里"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 font-mono text-sm leading-relaxed outline-none focus:border-accent"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">备注（可选）</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            placeholder="用法说明、参数提示、注意事项"
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs text-muted">来源链接（可选）</span>
          <input
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
        </label>

        <section>
          <h2 className="mb-2 text-xs text-muted">分类（可多选）</h2>
          <div className="space-y-3 rounded-xl border border-line bg-surface p-3">
            {topCategories.map((category) => {
              const children = categories.filter((c) => c.parent_id === category.id);
              return (
                <div key={category.id}>
                  <div className="flex flex-wrap gap-1.5">
                    <Chip
                      label={category.name}
                      active={categoryIds.includes(category.id)}
                      onClick={() => toggle(categoryIds, setCategoryIds, category.id)}
                    />
                    {children.map((child) => (
                      <Chip
                        key={child.id}
                        label={child.name}
                        active={categoryIds.includes(child.id)}
                        subtle
                        onClick={() => toggle(categoryIds, setCategoryIds, child.id)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-xs text-muted">适用工具</h2>
          <select
            value={toolId}
            onChange={(e) => setToolId(e.target.value)}
            className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm outline-none focus:border-accent"
          >
            <option value="">不指定</option>
            {tools.map((tool) => (
              <option key={tool.id} value={tool.id}>
                {tool.name}
              </option>
            ))}
          </select>
        </section>

        <section>
          <h2 className="mb-2 text-xs text-muted">标签（可多选）</h2>
          <div className="rounded-xl border border-line bg-surface p-3">
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Chip
                  key={tag.id}
                  label={tag.name}
                  active={tagIds.includes(tag.id)}
                  onClick={() => toggle(tagIds, setTagIds, tag.id)}
                />
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              <input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAddTag();
                  }
                }}
                placeholder="新建标签"
                className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void handleAddTag()}
                className="flex h-9 items-center gap-1 rounded-lg border border-line px-3 text-sm text-text hover:border-accent"
              >
                <Plus className="h-4 w-4" />
                添加
              </button>
            </div>
          </div>
        </section>

        <section>
          <h2 className="mb-2 text-xs text-muted">风格图片与视频</h2>
          <MediaUploader
            items={media}
            onChange={setMedia}
            onRemove={removeMedia}
            onError={(message) => {
              play('error');
              push(message, 'error');
            }}
          />
        </section>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="w-full rounded-lg bg-accent py-3 text-sm font-medium text-accent-ink disabled:opacity-60"
        >
          {saving ? (progress ? `上传 ${progress.done}/${progress.total}` : '保存中…') : '保存'}
        </button>
      </div>
    </div>
  );
}

function Chip({
  label,
  active,
  subtle,
  onClick
}: {
  label: string;
  active: boolean;
  subtle?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
        active
          ? 'border-accent bg-accent/15 text-text'
          : subtle
            ? 'border-line text-muted hover:text-text'
            : 'border-line bg-surface-2 text-text hover:border-accent/50'
      }`}
    >
      {label}
    </button>
  );
}
