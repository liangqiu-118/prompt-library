import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Copy, Pencil, Trash2 } from 'lucide-react';
import { deletePrompt } from '../lib/api';
import { useLibrary } from '../lib/library';
import { play } from '../lib/sound';
import { Lightbox } from './Lightbox';
import { useToast } from './Toast';

export function PromptDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { prompts, loading, reload } = useLibrary();
  const { push } = useToast();

  const [copied, setCopied] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const prompt = prompts.find((p) => p.id === id);
  const images = prompt?.media.filter((m) => m.type === 'image') ?? [];
  const videos = prompt?.media.filter((m) => m.type === 'video') ?? [];

  async function copyContent() {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt.content);
      play('copy');
      setCopied(true);
      push('已复制', 'ok');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      play('error');
      push('复制失败，请手动选中复制', 'error');
    }
  }

  async function handleDelete() {
    if (!prompt || deleting) return;
    if (!window.confirm(`确定删除「${prompt.title}」吗？删除后无法恢复。`)) return;
    setDeleting(true);
    try {
      await deletePrompt(prompt);
      play('delete');
      push('已删除', 'ok');
      await reload();
      navigate('/', { replace: true });
    } catch (err) {
      play('error');
      push(err instanceof Error ? err.message : '删除失败', 'error');
      setDeleting(false);
    }
  }

  if (loading) {
    return <div className="flex min-h-dvh items-center justify-center bg-bg text-sm text-muted">加载中…</div>;
  }

  if (!prompt) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg text-sm text-muted">
        <p>找不到这条提示词</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="rounded-lg border border-line px-4 py-2 text-text hover:border-accent"
        >
          返回列表
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg pb-24">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-text"
          >
            <ArrowLeft className="h-4 w-4" />
            返回
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(`/prompt/${prompt.id}/edit`)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-text hover:border-accent"
            >
              <Pencil className="h-4 w-4" />
              编辑
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={deleting}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-red-300 hover:border-red-500/60 disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? '删除中…' : '删除'}
            </button>
          </div>
        </div>
      </header>

      <motion.main
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="mx-auto max-w-4xl px-4 py-6"
      >
        <h1 className="text-xl font-medium">{prompt.title}</h1>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {prompt.tool && (
            <span className="rounded-full border border-line px-2.5 py-1">{prompt.tool.name}</span>
          )}
          {prompt.categories.map((category) => (
            <span key={category.id} className="rounded-full bg-surface-2 px-2.5 py-1">
              {category.name}
            </span>
          ))}
          {prompt.tags.map((tag) => (
            <span key={tag.id} className="rounded-full bg-surface-2 px-2.5 py-1">
              #{tag.name}
            </span>
          ))}
          {prompt.source_url && (
            <a
              href={prompt.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full border border-line px-2.5 py-1 text-accent hover:border-accent"
            >
              原帖
            </a>
          )}
        </div>

        <section className="mt-6 rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <span className="text-xs text-muted">提示词</span>
            <button
              type="button"
              onClick={() => void copyContent()}
              className="flex items-center gap-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs text-text transition-colors hover:text-accent"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-accent" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
          <pre className="whitespace-pre-wrap break-words px-4 py-3 font-mono text-sm leading-relaxed text-text">
            {prompt.content}
          </pre>
        </section>

        {prompt.note && (
          <section className="mt-4 rounded-xl border border-line bg-surface px-4 py-3">
            <p className="mb-1 text-xs text-muted">备注</p>
            <p className="whitespace-pre-wrap text-sm">{prompt.note}</p>
          </section>
        )}

        {images.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-sm font-medium">风格图片（{images.length}）</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {images.map((image, index) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => {
                    play('fav');
                    setLightboxIndex(index);
                  }}
                  className="group overflow-hidden rounded-xl border border-line bg-surface"
                >
                  <img
                    src={image.thumb_url ?? image.url}
                    alt=""
                    loading="lazy"
                    className="aspect-4/5 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>
              ))}
            </div>
          </section>
        )}

        {videos.length > 0 && (
          <section className="mt-6">
            <h2 className="mb-3 text-sm font-medium">风格视频（{videos.length}）</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {videos.map((video) => (
                <video
                  key={video.id}
                  src={video.url}
                  controls
                  preload="metadata"
                  className="w-full rounded-xl border border-line bg-black"
                />
              ))}
            </div>
          </section>
        )}
      </motion.main>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => void copyContent()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-accent py-3 text-sm font-medium text-accent-ink"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? '已复制' : '复制提示词'}
        </button>
      </div>

      <Lightbox items={images} index={lightboxIndex} onClose={() => setLightboxIndex(null)} onChange={setLightboxIndex} />
    </div>
  );
}
