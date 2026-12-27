import { Check } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Corbel-inspired live palette switcher (Mono default, Civic, Sage, Ocean).
 */
export default function PaletteSwitcher({ compact = false }) {
  const { palette, setPalette, palettes } = useTheme();

  if (compact) {
    return (
      <div className="space-y-2" role="group" aria-label="Color palette">
        <div className="text-[10.5px] font-mono font-semibold uppercase tracking-wider text-muted px-1">
          Palette
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {palettes.map((p) => {
            const active = palette === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPalette(p.id)}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  active
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border bg-surface text-text hover:bg-surface-muted'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-flex -space-x-1" aria-hidden="true">
                    {p.swatch.slice(0, 2).map((c) => (
                      <span
                        key={c}
                        className="w-3 h-3 rounded-full ring-1 ring-white"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </span>
                  {p.label}
                </span>
                {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5" role="group" aria-label="Color palette">
      {palettes.map((p) => {
        const active = palette === p.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={active}
            onClick={() => setPalette(p.id)}
            className={`text-left p-3 rounded-xl border cursor-pointer transition-all ${
              active
                ? 'border-primary bg-primary-soft ring-1 ring-primary'
                : 'border-border bg-surface hover:border-border-strong'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="inline-flex -space-x-1.5" aria-hidden="true">
                {p.swatch.map((c) => (
                  <span
                    key={c}
                    className="w-4 h-4 rounded-full ring-2 ring-white"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </span>
              {active && <Check className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />}
            </div>
            <div className="text-xs font-bold text-text">{p.label}</div>
            <div className="text-[11px] text-muted leading-snug mt-0.5">{p.desc}</div>
          </button>
        );
      })}
    </div>
  );
}
