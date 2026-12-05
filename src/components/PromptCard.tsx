import { motion } from 'framer-motion';
import type { Prompt } from '../lib/types';

type Props = {
  prompt: Prompt;
  onOpen: () => void;
};

export function PromptCard({ prompt, onOpen }: Props) {
  const cover = prompt.media.find((m) => m.type === 'image');
  const imageCount = prompt.media.filter((m) => m.type === 'image').length;
  const videoCount = prompt.media.filter((m) => m.type === 'video').length;

  return (
    <motion.button
      layout
      type="button"
      onClick={onOpen}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface text-left transition-colors hover:border-accent/50"
    >
      <div className="relative aspect-4/5 w-full overflow-hidden bg-surface-2">
        {cover ? (
          <img
            src={cover.thumb_url ?? cover.url}
            alt={prompt.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center px-3 text-center text-xs text-muted">
            {videoCount > 0 ? '仅视频' : '暂无图片'}
          </div>
        )}

        {imageCount > 1 && (
          <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
            {imageCount} 图
          </span>
        )}
        {videoCount > 0 && (
          <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">
            {videoCount} 视频
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="line-clamp-2 text-sm font-medium text-text">{prompt.title}</h3>
        <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted">
          {prompt.tool && (
            <span className="rounded-full border border-line px-2 py-0.5">{prompt.tool.name}</span>
          )}
          {prompt.tags.slice(0, 2).map((tag) => (
            <span key={tag.id} className="rounded-full bg-surface-2 px-2 py-0.5">
              {tag.name}
            </span>
          ))}
        </div>
      </div>
    </motion.button>
  );
}
