export function PlayerSnowflakes() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none text-paper-card"
    >
      <svg
        className="absolute top-6 left-4 w-4 h-4 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
      <span className="absolute top-14 right-7 w-1.5 h-1.5 rounded-full bg-paper-card opacity-35" />
      <span className="absolute top-28 left-10 w-1.5 h-1.5 rounded-full bg-paper-card opacity-20" />
      <svg
        className="absolute top-1/3 right-4 w-4 h-4 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
      </svg>
      <span className="absolute top-2/3 right-8 w-2 h-2 rounded-full bg-paper-card opacity-20" />
      <span className="absolute bottom-20 left-6 w-2 h-2 rounded-full bg-paper-card opacity-25" />
      <svg
        className="absolute bottom-14 left-5 w-4 h-4 opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M3.34 7l17.32 10M20.66 7L3.34 17" />
      </svg>
      <svg
        className="absolute bottom-8 right-5 w-5 h-5 opacity-30"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93L4.93 19.07" />
      </svg>
    </div>
  );
}

export default PlayerSnowflakes;
