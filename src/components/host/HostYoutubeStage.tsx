import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';

const QUEUE_STORAGE_KEY = 'yilbasi-2027-youtube-queue';
const RAW_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export type ParsedYoutubeInput =
  | { kind: 'video'; videoId: string; listId?: string; canonicalUrl: string }
  | { kind: 'playlist'; listId: string; canonicalUrl: string };

export interface YoutubeQueueItem {
  id: string;
  kind: 'video' | 'playlist';
  videoId?: string;
  listId?: string;
  canonicalUrl: string;
  title: string;
  authorName?: string;
  thumbnailUrl?: string;
}

const NEW_YEAR_PRESETS: Array<{
  label: string;
  icon: string;
  videoId: string;
  title: string;
  authorName: string;
}> = [
  {
    label: 'Yılbaşı Şömine (4K)',
    icon: 'local_fire_department',
    videoId: 'L_LUpnjgPso',
    title: 'Yılbaşı Şömine (4K)',
    authorName: 'Hazır Ambiyans',
  },
  {
    label: 'Lofi Kış Radyosu (Canlı)',
    icon: 'music_note',
    videoId: '7NOSDKb0HlU',
    title: 'Lofi Kış Radyosu (Canlı)',
    authorName: 'Chillhop Music',
  },
  {
    label: 'Yılbaşı Caz & Ambiyans',
    icon: 'piano',
    videoId: 'Dx5qFachd3A',
    title: 'Yılbaşı Caz & Ambiyans',
    authorName: 'Hazır Ambiyans',
  },
];

export function parseYoutubeInput(raw: string): ParsedYoutubeInput | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Raw 11-char video ID
  if (RAW_VIDEO_ID_RE.test(trimmed)) {
    return {
      kind: 'video',
      videoId: trimmed,
      canonicalUrl: `https://www.youtube.com/watch?v=${trimmed}`,
    };
  }

  let parsed: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isYoutubeHost =
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be';

  if (!isYoutubeHost) return null;

  const listParam = parsed.searchParams.get('list')?.trim() || undefined;

  if (host === 'youtu.be') {
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (seg && RAW_VIDEO_ID_RE.test(seg)) {
      return {
        kind: 'video',
        videoId: seg,
        listId: listParam,
        canonicalUrl: `https://www.youtube.com/watch?v=${seg}${listParam ? `&list=${encodeURIComponent(listParam)}` : ''}`,
      };
    }
    return null;
  }

  const parts = parsed.pathname.split('/').filter(Boolean);

  // /playlist?list=...
  if (parts[0] === 'playlist' && listParam) {
    return {
      kind: 'playlist',
      listId: listParam,
      canonicalUrl: `https://www.youtube.com/playlist?list=${encodeURIComponent(listParam)}`,
    };
  }

  // /watch?v=...
  const vParam = parsed.searchParams.get('v')?.trim();
  if (vParam && RAW_VIDEO_ID_RE.test(vParam)) {
    return {
      kind: 'video',
      videoId: vParam,
      listId: listParam,
      canonicalUrl: `https://www.youtube.com/watch?v=${vParam}${listParam ? `&list=${encodeURIComponent(listParam)}` : ''}`,
    };
  }

  // /shorts/<id>, /live/<id>, /embed/<id>
  if (
    (parts[0] === 'shorts' || parts[0] === 'live' || parts[0] === 'embed') &&
    parts[1] &&
    RAW_VIDEO_ID_RE.test(parts[1])
  ) {
    return {
      kind: 'video',
      videoId: parts[1],
      listId: listParam,
      canonicalUrl: `https://www.youtube.com/watch?v=${parts[1]}${listParam ? `&list=${encodeURIComponent(listParam)}` : ''}`,
    };
  }

  // Fallback if only list param is present
  if (listParam) {
    return {
      kind: 'playlist',
      listId: listParam,
      canonicalUrl: `https://www.youtube.com/playlist?list=${encodeURIComponent(listParam)}`,
    };
  }

  return null;
}

export function buildYoutubeEmbedUrl(
  item: Pick<YoutubeQueueItem, 'kind' | 'videoId' | 'listId'>
): string {
  if (item.kind === 'playlist' && item.listId) {
    return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(item.listId)}&autoplay=1&rel=0`;
  }
  const vid = item.videoId ?? '';
  const listSuffix = item.listId
    ? `&list=${encodeURIComponent(item.listId)}`
    : '';
  return `https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=1&rel=0&modestbranding=1${listSuffix}`;
}

function readStoredQueue(): YoutubeQueueItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is YoutubeQueueItem =>
        x &&
        typeof x.id === 'string' &&
        (x.kind === 'video' || x.kind === 'playlist') &&
        typeof x.canonicalUrl === 'string' &&
        typeof x.title === 'string'
    );
  } catch {
    return [];
  }
}

function makeQueueId(): string {
  return `yt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

interface HostYoutubeStageProps {
  isExpanded: boolean;
  onExpand: () => void;
  onCollapse: () => void;
}

export function HostYoutubeStage({
  isExpanded,
  onExpand,
  onCollapse,
}: HostYoutubeStageProps) {
  const [queue, setQueue] = useState<YoutubeQueueItem[]>(() => readStoredQueue());
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [inputValue, setInputValue] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota issues
    }
  }, [queue]);

  const currentIndex = useMemo(() => {
    if (!currentId) return -1;
    return queue.findIndex((item) => item.id === currentId);
  }, [queue, currentId]);

  const currentItem = currentIndex >= 0 ? queue[currentIndex] : null;
  const embedUrl = currentItem ? buildYoutubeEmbedUrl(currentItem) : null;

  const enrichMetadata = useCallback((id: string, canonicalUrl: string) => {
    fetch(`/api/youtube/oembed?url=${encodeURIComponent(canonicalUrl)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            ok?: boolean;
            title?: string;
            authorName?: string;
            thumbnailUrl?: string;
          } | null
        ) => {
          if (!data || !data.ok) return;
          setQueue((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    title: data.title || item.title,
                    authorName: data.authorName || item.authorName,
                    thumbnailUrl: data.thumbnailUrl || item.thumbnailUrl,
                  }
                : item
            )
          );
        }
      )
      .catch(() => {
        // Keep clean fallback metadata silently
      });
  }, []);

  const createItemFromParsed = useCallback(
    (
      parsed: ParsedYoutubeInput,
      override?: { title?: string; authorName?: string }
    ): YoutubeQueueItem => {
      const id = makeQueueId();
      if (parsed.kind === 'playlist') {
        return {
          id,
          kind: 'playlist',
          listId: parsed.listId,
          canonicalUrl: parsed.canonicalUrl,
          title: override?.title || 'YouTube Oynatma Listesi',
          authorName: override?.authorName || 'Oynatma Listesi',
        };
      }
      return {
        id,
        kind: 'video',
        videoId: parsed.videoId,
        listId: parsed.listId,
        canonicalUrl: parsed.canonicalUrl,
        title: override?.title || `YouTube Videosu (${parsed.videoId})`,
        authorName: override?.authorName || 'YouTube',
        thumbnailUrl: `https://i.ytimg.com/vi/${parsed.videoId}/hqdefault.jpg`,
      };
    },
    []
  );

  const addParsedItem = useCallback(
    (
      parsed: ParsedYoutubeInput,
      playNow: boolean,
      override?: { title?: string; authorName?: string }
    ) => {
      const newItem = createItemFromParsed(parsed, override);
      setQueue((prev) => [...prev, newItem]);
      if (playNow) {
        setCurrentId(newItem.id);
      }
      enrichMetadata(newItem.id, newItem.canonicalUrl);
    },
    [createItemFromParsed, enrichMetadata]
  );

  const handleSubmit = (playNow: boolean, e?: FormEvent) => {
    e?.preventDefault();
    setErrorMsg(null);
    const raw = inputValue.trim();
    if (!raw) {
      setErrorMsg('Lütfen bir YouTube video veya oynatma listesi linki girin.');
      return;
    }
    const parsed = parseYoutubeInput(raw);
    if (!parsed) {
      setErrorMsg(
        'Geçerli bir YouTube linki veya 11 karakterlik video ID bulunamadı. Dilerseniz "YouTube\'da Ara" düğmesini kullanabilirsiniz.'
      );
      return;
    }
    addParsedItem(parsed, playNow);
    setInputValue('');
  };

  const handlePresetClick = (preset: (typeof NEW_YEAR_PRESETS)[number]) => {
    setErrorMsg(null);
    const existing = queue.find(
      (q) => q.kind === 'video' && q.videoId === preset.videoId
    );
    if (existing) {
      setCurrentId(existing.id);
      return;
    }
    addParsedItem(
      {
        kind: 'video',
        videoId: preset.videoId,
        canonicalUrl: `https://www.youtube.com/watch?v=${preset.videoId}`,
      },
      true,
      { title: preset.title, authorName: preset.authorName }
    );
  };

  const handleStop = () => {
    setCurrentId(null);
  };

  const handlePrev = () => {
    if (queue.length === 0) return;
    if (currentIndex > 0) {
      setCurrentId(queue[currentIndex - 1].id);
    } else {
      setCurrentId(queue[queue.length - 1].id);
    }
  };

  const handleNext = () => {
    if (queue.length === 0) return;
    if (currentIndex >= 0 && currentIndex < queue.length - 1) {
      setCurrentId(queue[currentIndex + 1].id);
    } else {
      setCurrentId(queue[0].id);
    }
  };

  const handleRemove = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
    if (currentId === id) {
      setCurrentId(null);
    }
  };

  const handleClearQueue = () => {
    setQueue([]);
    setCurrentId(null);
  };

  const handleFullscreen = () => {
    const el = playerBoxRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {});
    }
  };

  const trimmedInput = inputValue.trim();
  const isSearchableText =
    trimmedInput.length > 0 && parseYoutubeInput(trimmedInput) === null;
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(trimmedInput)}`;

  const showMiniPlayer = !isExpanded && currentItem !== null;

  return (
    <div
      className={
        isExpanded
          ? 'flex flex-col gap-5'
          : showMiniPlayer
            ? ''
            : 'hidden'
      }
    >
      {/* Expanded Top Green Bar */}
      {isExpanded && (
        <section className="bg-pine-stage text-on-pine-stage rounded-md p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3 sketch-card-alt sketch-tilt-left">
          <div className="flex flex-col gap-1">
            <span className="inline-flex items-center self-start gap-1 px-2.5 py-0.5 rounded-sm bg-pine-deep text-on-pine-deep font-label text-[11px] uppercase tracking-wider">
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                smart_display
              </span>
              YOUTUBE TV
            </span>
            <h2 className="font-headline text-2xl sm:text-3xl font-bold leading-tight">
              Parti Ekranı — Video &amp; Müzik
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {currentItem && (
              <button
                type="button"
                onClick={onCollapse}
                className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card text-on-paper-card hover:bg-pine-badge px-3.5 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  picture_in_picture_alt
                </span>
                Mini Oynatıcıda Sürdür
              </button>
            )}

            {currentItem && (
              <button
                type="button"
                onClick={handleFullscreen}
                className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card-muted text-on-paper-card hover:bg-paper-card px-3.5 py-2 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  fullscreen
                </span>
                Tam Ekran
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                handleStop();
                onCollapse();
              }}
              className="sketch-btn inline-flex items-center gap-1.5 bg-crimson text-on-crimson hover:bg-crimson-deep px-3.5 py-2 font-label text-xs sm:text-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                close
              </span>
              Kapat / Durdur
            </button>
          </div>
        </section>
      )}

      {/* Expanded URL / Search Input Card */}
      {isExpanded && (
        <article className="bg-paper-card text-on-paper-card rounded-md p-5 flex flex-col gap-3.5 sketch-card">
          <form
            onSubmit={(e) => handleSubmit(true, e)}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="YouTube video veya oynatma listesi linki yapıştırın..."
              aria-label="YouTube linki"
              className="flex-1 min-w-0 rounded border-2 border-on-paper-card bg-paper-card-muted px-4 py-2.5 font-body text-sm text-on-paper-card placeholder:text-outline focus:border-pine-stage focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="submit"
                className="sketch-btn inline-flex items-center gap-1.5 bg-crimson text-on-crimson hover:bg-crimson-deep px-4 py-2.5 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  play_arrow
                </span>
                Şimdi İzle
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="sketch-btn inline-flex items-center gap-1.5 bg-pine-stage text-on-pine-stage hover:bg-pine-deep px-4 py-2.5 font-label text-xs sm:text-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-lg" aria-hidden="true">
                  playlist_add
                </span>
                Sıraya Ekle
              </button>
              {isSearchableText && (
                <a
                  href={searchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sketch-btn inline-flex items-center gap-1.5 bg-paper-card-muted text-on-paper-card hover:bg-pine-badge px-3.5 py-2.5 font-label text-xs sm:text-sm"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">
                    search
                  </span>
                  YouTube&apos;da Ara
                </a>
              )}
            </div>
          </form>

          {errorMsg && (
            <div className="rounded border-2 border-crimson bg-crimson-soft text-on-crimson-soft px-3.5 py-2 font-body text-xs flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-crimson shrink-0" aria-hidden="true">
                error
              </span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Preset chips */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-label text-[11px] uppercase text-outline mr-1">
              Hızlı Yılbaşı Önerileri:
            </span>
            {NEW_YEAR_PRESETS.map((preset) => (
              <button
                key={preset.videoId}
                type="button"
                onClick={() => handlePresetClick(preset)}
                className="sketch-pill inline-flex items-center gap-1.5 bg-pine-badge text-on-pine-badge hover:bg-pine-stage hover:text-on-pine-stage px-3 py-1.5 font-label text-xs cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-sm text-crimson" aria-hidden="true">
                  {preset.icon}
                </span>
                {preset.label}
              </button>
            ))}
          </div>
        </article>
      )}

      {/* Persistent Player Wrapper — NEVER unmounts iframe when toggling expanded <-> mini */}
      <div
        className={
          isExpanded
            ? 'bg-paper-card text-on-paper-card rounded-md p-3 sm:p-4 flex flex-col gap-3 sketch-card'
            : showMiniPlayer
              ? 'fixed bottom-4 left-4 z-40 w-[320px] sm:w-[360px] bg-paper-card text-on-paper-card rounded-md p-2.5 flex flex-col gap-2 sketch-card'
              : 'hidden'
        }
      >
        {/* Mini-player header */}
        {showMiniPlayer && currentItem && (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="material-symbols-outlined text-base text-crimson shrink-0" aria-hidden="true">
                smart_display
              </span>
              <span className="font-title text-xs font-bold text-on-paper-card truncate">
                {currentItem.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onExpand}
                title="Büyüt"
                aria-label="YouTube TV Büyüt"
                className="sketch-btn inline-flex items-center justify-center w-7 h-7 bg-pine-stage text-on-pine-stage hover:bg-pine-deep cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  open_in_full
                </span>
              </button>
              <button
                type="button"
                onClick={handleStop}
                title="Kapat"
                aria-label="Mini Oynatıcıyı Kapat"
                className="sketch-btn inline-flex items-center justify-center w-7 h-7 bg-crimson text-on-crimson hover:bg-crimson-deep cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>
        )}

        {/* 16:9 YouTube iframe slot */}
        <div
          ref={playerBoxRef}
          className="relative w-full aspect-video rounded border-2 border-on-paper-card overflow-hidden bg-on-paper-card"
        >
          {embedUrl ? (
            <iframe
              key={currentItem?.id}
              src={embedUrl}
              title={currentItem?.title ?? 'YouTube TV'}
              className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-paper-card-muted text-on-paper-card p-6 text-center">
              <span
                className="material-symbols-outlined text-6xl text-crimson mb-3"
                aria-hidden="true"
              >
                smart_display
              </span>
              <h3 className="font-headline text-2xl font-bold">
                Henüz Bir Video Seçilmedi
              </h3>
              <p className="mt-1.5 font-body text-sm text-outline max-w-md">
                Yukarıya bir YouTube linki yapıştırın ya da yılbaşı hazır
                önerilerinden birine tıklayıp partinin müziğini başlatın!
              </p>
            </div>
          )}
        </div>

        {/* Expanded Now Playing Controls */}
        {isExpanded && currentItem && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-sm bg-pine-badge text-on-pine-badge font-label text-[10px] uppercase shrink-0">
                  Oynatılıyor
                </span>
                <p className="font-title text-sm sm:text-base font-bold text-on-paper-card truncate">
                  {currentItem.title}
                </p>
              </div>
              {currentItem.authorName && (
                <p className="font-body text-xs text-outline truncate mt-0.5">
                  {currentItem.authorName}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                disabled={queue.length < 2}
                title="Önceki"
                className="sketch-btn inline-flex items-center gap-1 bg-paper-card-muted text-on-paper-card hover:bg-pine-badge disabled:opacity-45 px-3 py-1.5 font-label text-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  skip_previous
                </span>
                Önceki
              </button>
              <button
                type="button"
                onClick={handleNext}
                disabled={queue.length < 2}
                title="Sonraki"
                className="sketch-btn inline-flex items-center gap-1 bg-paper-card-muted text-on-paper-card hover:bg-pine-badge disabled:opacity-45 px-3 py-1.5 font-label text-xs cursor-pointer"
              >
                Sonraki
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  skip_next
                </span>
              </button>
              <button
                type="button"
                onClick={handleStop}
                title="Durdur"
                className="sketch-btn inline-flex items-center gap-1 bg-crimson text-on-crimson hover:bg-crimson-deep px-3 py-1.5 font-label text-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  stop
                </span>
                Durdur
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Expanded Queue Card */}
      {isExpanded && (
        <article className="bg-paper-card text-on-paper-card rounded-md p-5 flex flex-col gap-3 sketch-card-alt">
          <header className="flex items-center justify-between gap-2 pb-2.5 border-b border-paper-border">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-xl text-crimson" aria-hidden="true">
                queue_music
              </span>
              <h3 className="font-title text-base font-bold text-on-paper-card">
                Çalma Sırası ({queue.length})
              </h3>
            </div>
            {queue.length > 0 && (
              <button
                type="button"
                onClick={handleClearQueue}
                className="sketch-btn inline-flex items-center gap-1 bg-paper-card-muted text-crimson-deep hover:bg-crimson-soft px-3 py-1 font-label text-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  delete_sweep
                </span>
                Sırayı Temizle
              </button>
            )}
          </header>

          {queue.length === 0 ? (
            <p className="font-body text-xs text-outline py-3 text-center">
              Sırada henüz video yok. Link yapıştırıp &ldquo;Sıraya Ekle&rdquo;
              düğmesine basın!
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {queue.map((item) => {
                const isActive = item.id === currentId;
                return (
                  <li
                    key={item.id}
                    className={`rounded border-2 p-2.5 flex items-center justify-between gap-3 transition-colors ${
                      isActive
                        ? 'bg-pine-badge text-on-pine-badge border-success'
                        : 'bg-paper-card-muted text-on-paper-card border-paper-border hover:bg-paper-card'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setCurrentId(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      {item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-16 h-10 object-cover rounded-sm border border-on-paper-card shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-10 rounded-sm border border-on-paper-card bg-pine-stage text-on-pine-stage flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-xl" aria-hidden="true">
                            playlist_play
                          </span>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-title text-sm font-bold text-on-paper-card truncate">
                          {item.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {item.authorName && (
                            <span className="font-body text-[11px] text-outline truncate">
                              {item.authorName}
                            </span>
                          )}
                          {isActive && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-sm bg-pine-stage text-on-pine-stage font-label text-[10px]">
                              Oynatılıyor
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      aria-label={`${item.title} kaldır`}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-sm border border-paper-border bg-paper-card text-crimson-deep hover:bg-crimson hover:text-on-crimson shrink-0 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-base" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </article>
      )}
    </div>
  );
}

export default HostYoutubeStage;
