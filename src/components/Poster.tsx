import { hueFromString, initials } from '../lib/format';

interface PosterProps {
  title: string;
  year: number;
  size?: 'sm' | 'md';
}

export function Poster({ title, year, size = 'md' }: PosterProps) {
  const hue = hueFromString(`${title}${year}`);
  return (
    <div
      className={`poster poster--${size}`}
      style={{
        background: `linear-gradient(150deg, hsl(${hue} 85% 22%), hsl(${(hue + 48) % 360} 90% 12%) 55%, hsl(${
          (hue + 190) % 360
        } 80% 18%))`,
      }}
      aria-hidden="true"
    >
      <span className="poster__glow" style={{ background: `hsl(${hue} 100% 60% / .45)` }} />
      <span className="poster__initials">{initials(title)}</span>
      <span className="poster__year">{year}</span>
      <span className="poster__perf" />
    </div>
  );
}