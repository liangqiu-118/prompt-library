import { useRef } from 'react';
import { Reorder } from 'framer-motion';
import { GripVertical, Trash2, Upload } from 'lucide-react';
import type { DraftMedia } from '../lib/types';

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

type Props = {
  items: DraftMedia[];
  onChange: (items: DraftMedia[]) => void;
  onRemove: (item: DraftMedia) => void;
  onError: (message: string) => void;
};

export function MediaUploader({ items, onChange, onRemove, onError }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  function handleFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const next: DraftMedia[] = [];

    for (const file of Array.from(fileList)) {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');

      if (!isVideo && !isImage) {
        onError(`不支持的文件：${file.name}`);
        continue;
      }
      if (isVideo && file.size > MAX_VIDEO_BYTES) {
        onError(`视频超过 50MB：${file.name}`);
        continue;
      }

      next.push({
        key: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        type: isVideo ? 'video' : 'image',
        url: '',
        thumb_url: null,
        file,
        previewUrl: URL.createObjectURL(file)
      });
    }

    if (next.length > 0) onChange([...items, ...next]);
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/*,video/*"
        aria-label="选择图片或视频"
        className="sr-only"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface px-4 py-6 text-sm text-muted transition-colors hover:border-accent hover:text-text"
      >
        <Upload className="h-4 w-4" />
        选择图片或视频（可多选）
      </button>

      {items.length > 0 && (
        <>
          <p className="mt-3 text-xs text-muted">拖动可调整顺序，第一张图片会作为封面</p>
          <Reorder.Group axis="y" values={items} onReorder={onChange} className="mt-2 space-y-2">
            {items.map((item) => (
              <Reorder.Item
                key={item.key}
                value={item}
                className="flex items-center gap-3 rounded-xl border border-line bg-surface p-2"
              >
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-muted" />
                {item.type === 'image' ? (
                  <img
                    src={item.previewUrl ?? item.thumb_url ?? item.url}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <video
                    src={item.previewUrl ?? item.url}
                    muted
                    preload="metadata"
                    className="h-14 w-14 shrink-0 rounded-lg bg-black object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{item.file?.name ?? (item.type === 'image' ? '图片' : '视频')}</p>
                  <p className="text-xs text-muted">{item.type === 'image' ? '图片' : '视频'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  aria-label="移除"
                  className="p-2 text-muted transition-colors hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Reorder.Item>
            ))}
          </Reorder.Group>
        </>
      )}
    </div>
  );
}
