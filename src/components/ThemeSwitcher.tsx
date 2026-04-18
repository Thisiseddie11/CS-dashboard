import { Moon, Sun } from 'lucide-react';
import { useStore } from '../store/useStore';

export default function ThemeSwitcher() {
  const theme = useStore((s) => s.theme);
  const setTheme = useStore((s) => s.setTheme);

  return (
    <div className="flex items-center gap-1 bg-themed-surface rounded-lg p-1 border border-themed">
      <button
        onClick={() => setTheme('light')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
          theme === 'light'
            ? 'accent-bg shadow-sm'
            : 'text-themed-muted hover:text-themed'
        }`}
      >
        <Sun size={14} />
        Light
      </button>
      <button
        onClick={() => setTheme('dark')}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
          theme === 'dark'
            ? 'accent-bg shadow-sm'
            : 'text-themed-muted hover:text-themed'
        }`}
      >
        <Moon size={14} />
        Dark
      </button>
    </div>
  );
}
