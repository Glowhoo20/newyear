import { useMemo, type CSSProperties } from 'react';

interface SnowfallBackgroundProps {
  density?: 'low' | 'normal' | 'festive';
}

interface DriftingFlake {
  id: number;
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
  variant: 'star' | 'cross' | 'dot';
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function SnowfallBackground({
  density = 'normal',
}: SnowfallBackgroundProps) {
  const driftCount = density === 'low' ? 12 : density === 'festive' ? 28 : 18;

  const driftingFlakes = useMemo<DriftingFlake[]>(() => {
    const rand = seededRandom(2027);
    return Array.from({ length: driftCount }, (_, i) => {
      const r = rand();
      const variant: DriftingFlake['variant'] =
        r > 0.65 ? 'star' : r > 0.35 ? 'cross' : 'dot';
      return {
        id: i,
        left: `${(rand() * 98 + 1).toFixed(2)}%`,
        size: variant === 'dot' ? 4 + rand() * 4 : 12 + rand() * 10,
        opacity: 0.16 + rand() * 0.22,
        duration: `${(14 + rand() * 14).toFixed(1)}s`,
        delay: `${(-rand() * 24).toFixed(1)}s`,
        drift: `${((rand() - 0.5) * 70).toFixed(0)}px`,
        variant,
      };
    });
  }, [driftCount]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none text-paper-card"
    >
      {/* Static minimalist Stitch winter ornaments around margins */}
      <svg
        className="absolute top-6 left-6 w-5 h-5 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute top-32 left-4 w-1.5 h-1.5 rounded-full bg-paper-card opacity-35" />
      <span className="absolute top-28 left-1/4 w-2 h-2 rounded-full bg-paper-card opacity-20" />

      <svg
        className="absolute top-4 left-1/3 w-4 h-4 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
      </svg>
      <span className="absolute top-28 left-1/2 w-1.5 h-1.5 rounded-full bg-paper-card opacity-30" />
      <svg
        className="absolute top-8 right-1/3 w-4 h-4 opacity-20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>

      <svg
        className="absolute top-12 right-8 w-6 h-6 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
        <path d="M10 4l2 2 2-2M10 20l2-2 2 2" />
      </svg>
      <span className="absolute top-28 right-20 w-2 h-2 rounded-full bg-paper-card opacity-25" />

      <span className="absolute top-1/3 left-4 w-2 h-2 rounded-full bg-paper-card opacity-30" />
      <svg
        className="absolute top-1/2 left-8 w-4 h-4 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute top-2/3 left-14 w-1.5 h-1.5 rounded-full bg-paper-card opacity-25" />

      <svg
        className="absolute top-1/3 right-4 w-5 h-5 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute top-1/2 right-10 w-1.5 h-1.5 rounded-full bg-paper-card opacity-35" />
      <svg
        className="absolute top-2/3 right-6 w-4 h-4 opacity-20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
      </svg>

      <svg
        className="absolute bottom-10 left-10 w-5 h-5 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
      </svg>
      <span className="absolute bottom-16 left-1/4 w-2 h-2 rounded-full bg-paper-card opacity-25" />
      <svg
        className="absolute bottom-6 left-1/3 w-4 h-4 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute bottom-12 right-1/3 w-1.5 h-1.5 rounded-full bg-paper-card opacity-30" />
      <svg
        className="absolute bottom-8 right-12 w-5 h-5 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute bottom-24 right-1/4 w-2 h-2 rounded-full bg-paper-card opacity-20" />

      {/* Gently drifting white SVG snowflakes & dots */}
      {driftingFlakes.map((flake) => {
        const style: CSSProperties = {
          left: flake.left,
          top: '-28px',
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          opacity: flake.opacity,
          '--snow-duration': flake.duration,
          '--snow-delay': flake.delay,
          '--snow-drift': flake.drift,
        } as CSSProperties;

        if (flake.variant === 'dot') {
          return (
            <span
              key={`drift-${flake.id}`}
              className="absolute rounded-full bg-paper-card animate-snowfall"
              style={style}
            />
          );
        }

        return (
          <svg
            key={`drift-${flake.id}`}
            className="absolute animate-snowfall"
            style={style}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          >
            {flake.variant === 'star' ? (
              <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
            ) : (
              <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
            )}
          </svg>
        );
      })}
    </div>
  );
}

export default SnowfallBackground;
