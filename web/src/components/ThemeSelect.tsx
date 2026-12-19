import { useState, type ChangeEvent } from 'react';
import { applyTheme, getStoredTheme, THEME_OPTIONS, type ThemeChoice } from '../theme.js';

export default function ThemeSelect() {
  const [theme, setTheme] = useState<ThemeChoice>(getStoredTheme);

  function change(e: ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value as ThemeChoice;
    applyTheme(next);
    setTheme(next);
  }

  return (
    <select className="theme-select" aria-label="Theme" value={theme} onChange={change}>
      {THEME_OPTIONS.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
