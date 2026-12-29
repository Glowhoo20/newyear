import { useEffect, useState, type CSSProperties } from 'react';
import type { ReactionEvent } from '@shared/types';

interface FloatingReaction extends ReactionEvent {
  leftPercent: number;
  driftA: number;
  driftB: number;
  driftC: number;
  expiresAt: number;
}

interface ReactionOverlayProps {
  reactions: ReactionEvent[];
}

export function ReactionOverlay({ reactions }: ReactionOverlayProps) {
  const [visible, setVisible] = useState<FloatingReaction[]>([]);

  useEffect(() => {
    if (reactions.length === 0) return;
    const now = Date.now();
    setVisible((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const added: FloatingReaction[] = [];

      for (const r of reactions) {
        if (existingIds.has(r.id)) continue;
        let hash = 0;
        for (let i = 0; i < r.id.length; i++) {
          hash = (hash * 31 + r.id.charCodeAt(i)) % 1000;
        }
        const leftPercent = 3 + (hash % 24);
        const driftA = ((hash % 36) - 18) * 1.1;
        const driftB = (((hash * 7) % 52) - 20) * 1.2;
        const driftC = (((hash * 13) % 40) - 20) * 1.1;

        added.push({
          ...r,
          leftPercent,
          driftA,
          driftB,
          driftC,
          expiresAt: now + 3350,
        });
      }

      if (added.length === 0) return prev;
      return [...prev, ...added].slice(-28);
    });
  }, [reactions]);

  useEffect(() => {
    if (visible.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setVisible((prev) => {
        const next = prev.filter((item) => item.expiresAt > now);
        return next.length === prev.length ? prev : next;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [visible.length]);

  if (visible.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden z-30"
      aria-hidden="true"
    >
      {visible.map((rx) => {
        const style: CSSProperties = {
          left: `${rx.leftPercent}%`,
          bottom: '28px',
          '--rx-drift-a': `${rx.driftA}px`,
          '--rx-drift-b': `${rx.driftB}px`,
          '--rx-drift-c': `${rx.driftC}px`,
        } as CSSProperties;

        return (
          <div
            key={rx.id}
            style={style}
            className="absolute flex flex-col items-center gap-1 animate-float-reaction"
          >
            <span
              className="text-4xl sm:text-5xl select-none"
              role="img"
            >
              {rx.emoji}
            </span>
            <div className="sketch-pill flex items-center gap-1.5 bg-paper-card text-on-paper-card px-2.5 py-1 text-xs font-label">
              <span className="text-sm leading-none">{rx.avatar}</span>
              <span className="max-w-[110px] truncate">{rx.playerName}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default ReactionOverlay;
