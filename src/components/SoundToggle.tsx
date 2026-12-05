import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { getSoundSettings, play, updateSoundSettings } from '../lib/sound';

export function SoundToggle() {
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(() => getSoundSettings().muted);
  const [tick, setTick] = useState(() => getSoundSettings().tick);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  function toggleMuted() {
    const next = !muted;
    setMuted(next);
    updateSoundSettings({ muted: next });
    if (!next) play('fav');
  }

  function toggleTick() {
    const next = !tick;
    setTick(next);
    updateSoundSettings({ tick: next });
  }

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="音效设置"
        className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-muted transition-colors hover:text-text"
      >
        {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-line bg-surface p-3 shadow-xl">
          <label className="flex cursor-pointer items-center justify-between py-1.5 text-sm">
            <span>开启音效</span>
            <input type="checkbox" checked={!muted} onChange={toggleMuted} className="h-4 w-4 accent-accent" />
          </label>
          <label className="flex cursor-pointer items-center justify-between py-1.5 text-sm">
            <span>筛选与翻页轻响</span>
            <input type="checkbox" checked={tick} onChange={toggleTick} className="h-4 w-4 accent-accent" />
          </label>
          <p className="mt-2 text-[11px] leading-relaxed text-muted">
            只有关键操作会出声。手机需要先点一下屏幕才会生效。
          </p>
        </div>
      )}
    </div>
  );
}
