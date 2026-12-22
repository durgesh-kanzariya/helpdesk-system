import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { cn } from '../../utils/cn';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      data-testid="theme-toggle-button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={cn(
        'inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#e4dfd5] bg-[#fffefa] text-[#6d675e] hover:bg-[#f5f3ed] hover:text-[#28251f] dark:border-[#332e27] dark:bg-[#24201b] dark:text-[#b8b1a6] dark:hover:bg-[#2e2923] dark:hover:text-[#f3efe6] transition-colors cursor-pointer',
        className
      )}
    >
      {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
    </button>
  );
};
