import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import { createCategory, createTag, createTool, deleteCategory, deleteTag, deleteTool } from '../lib/api';
import { useLibrary } from '../lib/library';
import { play } from '../lib/sound';
import { useToast } from './Toast';

type Tab = 'categories' | 'tools' | 'tags';

type Props = {
  open: boolean;
  onClose: () => void;
};

export function ManageModal({ open, onClose }: Props) {
  const { categories, tools, tags, reload } = useLibrary();
  const { push } = useToast();
  const [tab, setTab] = useState<Tab>('categories');
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
  const [busy, setBusy] = useState(false);

  const topCategories = categories.filter((c) => !c.parent_id);

  async function handleAdd() {
    const trimmed = name.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    try {
      if (tab === 'categories') {
        const siblings = categories.filter((c) => (c.parent_id ?? '') === parentId);
        const sort = siblings.reduce((max, c) => Math.max(max, c.sort), 0) + 1;
        await createCategory(trimmed, parentId || null, sort);
      } else if (tab === 'tools') {
        const sort = tools.reduce((max, t) => Math.max(max, t.sort), 0) + 1;
        await createTool(trimmed, sort);
      } else {
        await createTag(trimmed);
      }
      play('save');
      push('已添加', 'ok');
      setName('');
      await reload();
    } catch (err) {
      play('error');
      push(err instanceof Error ? err.message : '添加失败', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(kind: Tab, id: string, label: string) {
    if (!window.confirm(`确定删除「${label}」吗？`)) return;
    try {
      if (kind === 'categories') await deleteCategory(id);
      else if (kind === 'tools') await deleteTool(id);
      else await deleteTag(id);
      play('delete');
      push('已删除', 'ok');
      await reload();
    } catch (err) {
      play('error');
      push(err instanceof Error ? err.message : '删除失败', 'error');
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 24, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-line bg-surface sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-sm font-medium">管理选项</h2>
              <button type="button" onClick={onClose} aria-label="关闭" className="text-muted hover:text-text">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1 border-b border-line px-4 py-2">
              {(
                [
                  ['categories', '分类'],
                  ['tools', '工具'],
                  ['tags', '标签']
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                    tab === key ? 'bg-surface-2 text-text' : 'text-muted hover:text-text'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 border-b border-line px-4 py-3">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAdd();
                  }
                }}
                placeholder={tab === 'categories' ? '新分类名称' : tab === 'tools' ? '新工具名称' : '新标签名称'}
                className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent"
              />
              {tab === 'categories' && (
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className="h-9 rounded-lg border border-line bg-surface-2 px-2 text-sm outline-none"
                >
                  <option value="">作为顶级分类</option>
                  {topCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      属于 {category.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => void handleAdd()}
                disabled={busy || !name.trim()}
                className="h-9 rounded-lg bg-accent px-3 text-sm font-medium text-accent-ink disabled:opacity-50"
              >
                添加
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-2">
              {tab === 'categories' &&
                topCategories.map((category) => (
                  <div key={category.id} className="border-b border-line/60 py-2 last:border-none">
                    <Row label={category.name} onDelete={() => void handleDelete('categories', category.id, category.name)} />
                    {categories
                      .filter((c) => c.parent_id === category.id)
                      .map((child) => (
                        <Row
                          key={child.id}
                          label={child.name}
                          indent
                          onDelete={() => void handleDelete('categories', child.id, child.name)}
                        />
                      ))}
                  </div>
                ))}

              {tab === 'tools' &&
                tools.map((tool) => (
                  <Row key={tool.id} label={tool.name} onDelete={() => void handleDelete('tools', tool.id, tool.name)} />
                ))}

              {tab === 'tags' &&
                tags.map((tag) => (
                  <Row key={tag.id} label={tag.name} onDelete={() => void handleDelete('tags', tag.id, tag.name)} />
                ))}
            </div>

            <p className="border-t border-line px-4 py-2.5 text-[11px] text-muted">
              删除分类不会删除提示词本身，只是不再归入该分类。删除工具会清空对应提示词的工具标记。
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Row({ label, indent, onDelete }: { label: string; indent?: boolean; onDelete: () => void }) {
  return (
    <div className={`flex items-center justify-between py-1.5 ${indent ? 'pl-5 text-sm text-muted' : 'text-sm'}`}>
      <span>{label}</span>
      <button
        type="button"
        onClick={onDelete}
        aria-label={`删除 ${label}`}
        className="text-muted transition-colors hover:text-red-400"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}
