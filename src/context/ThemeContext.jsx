import { createContext, useContext, useState, useEffect, useMemo } from 'react';

export const PALETTES = [
  {
    id: 'mono',
    label: 'Mono',
    desc: 'Crisp Dub monochrome',
    swatch: ['#171717', '#595959', '#E5E5E5'],
    chartPrimary: '#171717',
    chartAccent: '#737373',
  },
  {
    id: 'civic',
    label: 'Civic',
    desc: 'Warm navy, teal & terracotta',
    swatch: ['#162B44', '#0E7C6B', '#A84D31'],
    chartPrimary: '#162B44',
    chartAccent: '#0E7C6B',
  },
  {
    id: 'sage',
    label: 'Sage',
    desc: 'Botanical stone & forest',
    swatch: ['#27473A', '#3B6B57', '#6B4E37'],
    chartPrimary: '#27473A',
    chartAccent: '#3B6B57',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    desc: 'Deep slate-blue & cyan',
    swatch: ['#0F3D5E', '#0E7490', '#9A4A36'],
    chartPrimary: '#0F3D5E',
    chartAccent: '#0E7490',
  },
];

const STORAGE_KEY = 'cityease-palette';

const ThemeContext = createContext({
  palette: 'mono',
  setPalette: () => {},
  paletteMeta: PALETTES[0],
  palettes: PALETTES,
});

export function ThemeProvider({ children }) {
  const [palette, setPaletteState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && PALETTES.some((p) => p.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'mono';
  });

  useEffect(() => {
    document.documentElement.dataset.palette = palette;
    const meta = PALETTES.find((p) => p.id === palette) || PALETTES[0];
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', meta.chartPrimary);
    try {
      localStorage.setItem(STORAGE_KEY, palette);
    } catch {
      // ignore storage errors
    }
  }, [palette]);

  const value = useMemo(() => {
    const paletteMeta = PALETTES.find((p) => p.id === palette) || PALETTES[0];
    return { palette, setPalette: setPaletteState, paletteMeta, palettes: PALETTES };
  }, [palette]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
