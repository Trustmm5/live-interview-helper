import { Mic, MicOff } from 'lucide-react';

export type AppSection = 'desk' | 'overlay' | 'companion' | 'deploy';

interface TopBarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  isListening: boolean;
  onToggleListening: () => void;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'desk', label: 'Live Desk' },
  { id: 'overlay', label: 'Corner Bar' },
  { id: 'companion', label: 'Extension & App' },
  { id: 'deploy', label: 'Deploy Guide' },
];

export function TopBar({
  activeSection,
  onSelectSection,
  isListening,
  onToggleListening,
}: TopBarProps) {
  return (
    <header className="glass-header sticky top-0 z-30 px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8">
        <a
          href="#desk"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection('desk');
          }}
          className="font-display text-lg font-semibold tracking-tight text-zinc-950 whitespace-nowrap shrink-0 dark:text-white"
        >
          CueDesk
        </a>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`border-b-2 py-1 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 ${
                  isActive
                    ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white'
                    : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onToggleListening}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
              isListening
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
            }`}
          >
            {isListening ? (
              <>
                <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Stop Listening</span>
              </>
            ) : (
              <>
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Start Listening</span>
              </>
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="mt-2.5 flex items-center gap-4 overflow-x-auto border-t border-black/5 pt-2 md:hidden dark:border-white/10"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`border-b-2 pb-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white'
                  : 'border-transparent text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
