export function BrandMark({ compact = false }: { compact?: boolean }) {
  return <span className="lw-brand">
    <span className="lw-brand-symbol" aria-hidden="true">
      <svg viewBox="0 0 44 44" fill="none"><path d="M8 20c5-8 9 8 14 0s9 8 14 0M8 27c5-8 9 8 14 0s9 8 14 0" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"/><path d="m24 7 1.2 3.4 3.4 1.2-3.4 1.2L24 16l-1.2-3.2-3.4-1.2 3.4-1.2Z" fill="currentColor"/></svg>
    </span>
    <span className="min-w-0"><span className="lw-wordmark">Lingua<span>Welle</span></span>{!compact && <span className="lw-brand-tagline">Learn languages, beautifully.</span>}</span>
  </span>;
}
