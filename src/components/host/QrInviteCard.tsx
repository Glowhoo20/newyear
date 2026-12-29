import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';

interface NetworkInfo {
  lanIps: string[];
  port: number;
}

export function useJoinUrl(roomCode: string) {
  const [networkInfo, setNetworkInfo] = useState<NetworkInfo | null>(null);
  const [selectedBaseUrl, setSelectedBaseUrlState] = useState<string>('');
  const [customBaseUrl, setCustomBaseUrl] = useState<string>('');
  const [useCustom, setUseCustom] = useState(false);
  const hasManualSelectionRef = useRef(false);

  const setSelectedBaseUrl = useCallback((url: string) => {
    hasManualSelectionRef.current = true;
    setSelectedBaseUrlState(url);
  }, []);

  const detectedOptions = useMemo(() => {
    if (typeof window === 'undefined') return [];
    const { protocol, hostname, port, origin } = window.location;
    const isLocalhost =
      hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    const effectivePort = port || (protocol === 'https:' ? '' : '3000');
    const portSuffix = effectivePort ? `:${effectivePort}` : '';

    const urls: Array<{ label: string; value: string; isLan: boolean }> = [];
    if (isLocalhost && networkInfo?.lanIps?.length) {
      for (const ip of networkInfo.lanIps) {
        urls.push({
          label: `Wi-Fi (${ip})`,
          value: `http://${ip}${portSuffix}`,
          isLan: true,
        });
      }
    }
    urls.push({
      label: isLocalhost ? `Bu Cihaz (${hostname})` : 'Mevcut Adres',
      value: origin,
      isLan: false,
    });
    return urls;
  }, [networkInfo]);

  useEffect(() => {
    let active = true;
    fetch('/api/network-info')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: NetworkInfo | null) => {
        if (!active || !data) return;
        setNetworkInfo(data);
      })
      .catch(() => {
        // Fallback to window.location.origin
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (useCustom) return;
    if (detectedOptions.length === 0) return;
    // Automatically pick/upgrade to the first LAN IP unless the user manually picked an option
    const preferred =
      detectedOptions.find((o) => o.isLan)?.value ?? detectedOptions[0].value;
    if (
      !hasManualSelectionRef.current ||
      !selectedBaseUrl ||
      !detectedOptions.some((o) => o.value === selectedBaseUrl)
    ) {
      if (selectedBaseUrl !== preferred) {
        setSelectedBaseUrlState(preferred);
      }
    }
  }, [detectedOptions, selectedBaseUrl, useCustom]);

  const effectiveBaseUrl = useMemo(() => {
    const raw = useCustom
      ? customBaseUrl.trim()
      : selectedBaseUrl ||
        (typeof window !== 'undefined' ? window.location.origin : '');
    return raw.replace(/\/+$/, '');
  }, [useCustom, customBaseUrl, selectedBaseUrl]);

  const joinUrl = useMemo(() => {
    if (!effectiveBaseUrl || !roomCode) return '';
    return `${effectiveBaseUrl}/join?room=${encodeURIComponent(roomCode)}`;
  }, [effectiveBaseUrl, roomCode]);

  const shortDisplayUrl = useMemo(() => {
    return joinUrl.replace(/^https?:\/\//, '');
  }, [joinUrl]);

  return {
    joinUrl,
    shortDisplayUrl,
    effectiveBaseUrl,
    detectedOptions,
    selectedBaseUrl,
    setSelectedBaseUrl,
    customBaseUrl,
    setCustomBaseUrl,
    useCustom,
    setUseCustom,
  };
}

interface QrDataUrlResult {
  qrDataUrl: string;
}

export function useQrDataUrl(url: string, size = 320): QrDataUrlResult {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!url) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(url, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#161D19',
        light: '#FAF7F2',
      },
    })
      .then((dataUrl) => {
        if (active) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [url, size]);

  return { qrDataUrl };
}

interface FullScreenQrModalProps {
  open: boolean;
  onClose: () => void;
  roomCode: string;
  joinUrl: string;
  shortDisplayUrl: string;
  playerCount?: number;
}

export function FullScreenQrModal({
  open,
  onClose,
  roomCode,
  joinUrl,
  shortDisplayUrl,
  playerCount = 0,
}: FullScreenQrModalProps) {
  const { qrDataUrl } = useQrDataUrl(open ? joinUrl : '', 460);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-crimson/92 p-6"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-2xl flex-col items-center bg-paper-card text-on-paper-card p-8 sm:p-10 text-center sketch-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="sketch-btn absolute right-4 top-4 w-10 h-10 bg-paper-card-muted text-on-paper-card flex items-center justify-center hover:bg-crimson-soft cursor-pointer"
          aria-label="Kapat"
        >
          <span className="material-symbols-outlined text-xl" aria-hidden="true">
            close
          </span>
        </button>

        <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border px-3 py-1 font-label text-xs uppercase tracking-wider">
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            qr_code_2
          </span>
          Telefonla Katıl
        </span>

        <h3 className="mt-3 font-headline text-3xl sm:text-4xl font-bold text-on-paper-card">
          Kameranı Okut &amp; Masaya Katıl!
        </h3>

        <div className="mt-6 rounded-md bg-paper-card p-3 border-2 border-on-paper-card">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Oda ${roomCode} QR Kodu`}
              className="h-64 w-64 sm:h-80 sm:w-80 object-contain"
            />
          ) : (
            <div className="flex h-64 w-64 sm:h-80 sm:w-80 items-center justify-center font-body text-outline">
              QR hazırlanıyor...
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col items-center gap-1">
          <span className="font-label text-xs uppercase tracking-[0.2em] text-outline">
            ODA KODU
          </span>
          <span className="inline-flex items-center rounded-sm bg-pine-badge text-on-pine-badge border-2 border-on-paper-card px-5 py-1.5 font-mono text-4xl sm:text-5xl font-bold tracking-[0.22em] pl-[0.35em] tabular-nums">
            {roomCode}
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="sketch-btn inline-flex items-center gap-2 bg-paper-card-muted text-on-paper-card px-4 py-2 font-label text-xs sm:text-sm hover:bg-pine-badge cursor-pointer"
          >
            <span className="material-symbols-outlined text-base text-pine-stage" aria-hidden="true">
              {copied ? 'check_circle' : 'content_copy'}
            </span>
            <span className="max-w-[260px] truncate font-mono">
              {copied ? 'Bağlantı Kopyalandı!' : shortDisplayUrl}
            </span>
          </button>
          <span className="rounded-sm bg-crimson-soft text-on-crimson-soft border border-paper-border px-3.5 py-2 font-label text-xs sm:text-sm tabular-nums">
            {playerCount} misafir bağlandı
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}

interface QrInviteCardProps {
  roomCode: string;
  joinUrl: string;
  shortDisplayUrl: string;
  detectedOptions: Array<{ label: string; value: string; isLan: boolean }>;
  selectedBaseUrl: string;
  onSelectBaseUrl: (url: string) => void;
  customBaseUrl: string;
  onChangeCustomBaseUrl: (url: string) => void;
  useCustom: boolean;
  onToggleCustom: (useCustom: boolean) => void;
  onOpenFullScreen: () => void;
}

export function QrInviteCard({
  roomCode,
  joinUrl,
  shortDisplayUrl,
  detectedOptions,
  selectedBaseUrl,
  onSelectBaseUrl,
  customBaseUrl,
  onChangeCustomBaseUrl,
  useCustom,
  onToggleCustom,
  onOpenFullScreen,
}: QrInviteCardProps) {
  const { qrDataUrl } = useQrDataUrl(joinUrl, 280);
  const [copied, setCopied] = useState(false);
  const [showUrlSettings, setShowUrlSettings] = useState(false);

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <article className="bg-paper-card text-on-paper-card rounded-md p-5 sm:p-6 sketch-card">
      <div className="flex flex-col md:flex-row items-center gap-6">
        {/* Sharp high-contrast QR Frame */}
        <button
          type="button"
          onClick={onOpenFullScreen}
          title="Tam Ekran QR Göster"
          className="group relative shrink-0 rounded-md bg-paper-card p-2.5 border-2 border-on-paper-card hover:bg-paper-card-muted transition-colors cursor-pointer"
        >
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`Oda ${roomCode} QR Kodu`}
              className="h-40 w-40 sm:h-44 sm:w-44 object-contain"
            />
          ) : (
            <div className="flex h-40 w-40 sm:h-44 sm:w-44 items-center justify-center rounded bg-paper-card-muted text-xs font-body text-outline">
              QR oluşturuluyor...
            </div>
          )}
          <span className="absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-sm bg-pine-stage text-on-pine-stage border border-on-paper-card">
            <span className="material-symbols-outlined text-lg" aria-hidden="true">
              open_in_full
            </span>
          </span>
        </button>

        {/* Room Code & Controls */}
        <div className="flex-1 min-w-0 w-full text-center md:text-left">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-pine-badge text-on-pine-badge border border-paper-border px-2.5 py-1 font-label text-xs uppercase tracking-wider">
            <span className="material-symbols-outlined text-sm" aria-hidden="true">
              wifi
            </span>
            Misafirleri Davet Et
          </span>

          <h2 className="mt-2.5 font-headline text-2xl sm:text-3xl font-bold text-on-paper-card leading-tight">
            QR Kodu Okut, Masaya Katıl!
          </h2>

          <div className="mt-3 flex flex-wrap items-center justify-center md:justify-start gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-sm bg-pine-badge border-2 border-on-paper-card px-4 py-1.5">
              <span className="font-label text-[11px] uppercase tracking-wider text-on-pine-badge">
                ODA KODU
              </span>
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.18em] text-crimson-deep tabular-nums">
                {roomCode || '----'}
              </span>
            </div>
          </div>

          {/* Join URL row */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center md:justify-start gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="sketch-btn inline-flex max-w-full items-center gap-2 bg-paper-card-muted text-on-paper-card px-3.5 py-2 font-label text-xs hover:bg-pine-badge cursor-pointer"
            >
              <span
                className="material-symbols-outlined text-base shrink-0 text-pine-stage"
                aria-hidden="true"
              >
                {copied ? 'check_circle' : 'content_copy'}
              </span>
              <span className="truncate max-w-[240px] sm:max-w-[290px] font-mono">
                {copied ? 'Bağlantı Kopyalandı!' : shortDisplayUrl || 'Hazırlanıyor...'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenFullScreen}
              className="sketch-btn inline-flex items-center gap-1.5 bg-pine-stage text-on-pine-stage px-3.5 py-2 font-label text-xs hover:bg-pine-deep cursor-pointer"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                open_in_full
              </span>
              Tam Ekran QR
            </button>

            <button
              type="button"
              onClick={() => setShowUrlSettings((prev) => !prev)}
              className={`sketch-btn inline-flex items-center gap-1.5 px-3 py-2 font-label text-xs cursor-pointer ${
                showUrlSettings
                  ? 'bg-crimson text-on-crimson'
                  : 'bg-paper-card-muted text-on-paper-card hover:bg-paper-border/50'
              }`}
              title="Ağ / QR Adresini Düzenle"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">
                edit
              </span>
              Adres
            </button>
          </div>

          {/* Optional Network / Custom URL Picker */}
          {showUrlSettings && (
            <div className="mt-3 rounded border border-paper-border bg-paper-card-muted p-3 text-left space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {detectedOptions.map((opt) => {
                  const active = !useCustom && selectedBaseUrl === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        onToggleCustom(false);
                        onSelectBaseUrl(opt.value);
                      }}
                      className={`rounded-sm border px-2.5 py-1 font-label text-[11px] cursor-pointer transition-colors ${
                        active
                          ? 'bg-pine-stage text-on-pine-stage border-on-paper-card'
                          : 'bg-paper-card text-on-paper-card border-paper-border hover:bg-pine-badge'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    if (!customBaseUrl && selectedBaseUrl) {
                      onChangeCustomBaseUrl(selectedBaseUrl);
                    }
                    onToggleCustom(true);
                  }}
                  className={`rounded-sm border px-2.5 py-1 font-label text-[11px] cursor-pointer transition-colors ${
                    useCustom
                      ? 'bg-pine-stage text-on-pine-stage border-on-paper-card'
                      : 'bg-paper-card text-on-paper-card border-paper-border hover:bg-pine-badge'
                  }`}
                >
                  Özel (ngrok / domain)
                </button>
              </div>
              {useCustom && (
                <input
                  type="url"
                  value={customBaseUrl}
                  onChange={(e) => onChangeCustomBaseUrl(e.target.value)}
                  placeholder="https://ornek.ngrok-free.app"
                  className="w-full rounded-sm border border-paper-border bg-paper-card px-3 py-1.5 font-mono text-xs text-on-paper-card placeholder:text-outline focus:border-pine-stage focus:outline-none"
                />
              )}
              <p className="font-body text-[11px] text-outline">
                Telefonlar aynı Wi-Fi ağındayken Wi-Fi IP adresini seçin; farklı
                ağlardan katılım için ngrok/cloudflared adresini yapıştırın.
              </p>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default QrInviteCard;
