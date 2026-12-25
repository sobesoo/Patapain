import { useEffect, useMemo, useState } from 'react';
import { BookOpen, ClipboardList, SlidersHorizontal, Timer } from 'lucide-react';
import { ConfiguratorTab } from './components/ConfiguratorTab';
import { EncyclopediaTab } from './components/EncyclopediaTab';
import { JournalTab } from './components/JournalTab';
import { KitchenModeTab } from './components/KitchenModeTab';
import { OfflineIndicator } from './components/PWAInstallButton';
import { BREAD_IMAGES } from './data/flours';
import type { BakeLogEntry, BreadConfig } from './types/bread';
import { calculateRecipe, DEFAULT_BREAD_CONFIG } from './utils/breadEngine';
import { buildEntryFromConfig } from './utils/configuratorFormatter';

type AppTab = 'configurator' | 'kitchen' | 'journal' | 'encyclopedia';

const CONFIG_STORAGE_KEY = 'patapain_active_config_v1';
const JOURNAL_STORAGE_KEY = 'patapain_journal_v1';

const SEED_JOURNAL_ENTRY: BakeLogEntry = {
  id: 'seed_campagne_01',
  createdAt: new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString(),
  title: 'Pain de campagne au levain liquide',
  rating: 5,
  crumbNotes: 'Mie crème souple, alvéolage harmonieux et arômes lactiques doux.',
  crustNotes: 'Croûte bien caramélisée en cocotte préchauffée avec une grigne franche.',
  adjustments: 'Hydratation à 73% parfaite pour le mélange T65 / T80 / Seigle.',
  photoDataUrl: BREAD_IMAGES.campagne,
  config: DEFAULT_BREAD_CONFIG,
  summaryHydration: 73,
  summaryWeightG: 900,
};

function loadInitialConfig(): BreadConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_BREAD_CONFIG;
    return { ...DEFAULT_BREAD_CONFIG, ...(JSON.parse(raw) as Partial<BreadConfig>) };
  } catch {
    return DEFAULT_BREAD_CONFIG;
  }
}

function loadInitialJournal(): BakeLogEntry[] {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY);
    if (!raw) return [SEED_JOURNAL_ENTRY];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BakeLogEntry[]) : [SEED_JOURNAL_ENTRY];
  } catch {
    return [SEED_JOURNAL_ENTRY];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('configurator');
  const [config, setConfig] = useState<BreadConfig>(loadInitialConfig);
  const [journalEntries, setJournalEntries] = useState<BakeLogEntry[]>(loadInitialJournal);

  useEffect(() => {
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Storage quota full or unavailable
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(journalEntries));
    } catch {
      // Storage quota full or unavailable
    }
  }, [journalEntries]);

  const recipe = useMemo(() => calculateRecipe(config), [config]);

  const handleQuickSaveToJournal = () => {
    const newEntry = buildEntryFromConfig(config, recipe, { idPrefix: 'bake' });
    setJournalEntries((prev) => [newEntry, ...prev]);
  };

  const navItems: Array<{ id: AppTab; label: string; icon: typeof SlidersHorizontal }> = [
    { id: 'configurator', label: 'Configurateur', icon: SlidersHorizontal },
    { id: 'kitchen', label: 'Planning', icon: Timer },
    { id: 'journal', label: 'Carnet', icon: ClipboardList },
    { id: 'encyclopedia', label: 'Labo & Outils', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-[#16151A] text-[#F8FAFC]">
      <main>
        {activeTab === 'configurator' && (
          <ConfiguratorTab
            config={config}
            recipe={recipe}
            onChange={setConfig}
            onStartCooking={() => setActiveTab('kitchen')}
            onSaveToJournal={handleQuickSaveToJournal}
          />
        )}

        {activeTab === 'kitchen' && (
          <KitchenModeTab
            recipe={recipe}
            onLogBake={() => setActiveTab('journal')}
          />
        )}

        {activeTab === 'journal' && (
          <JournalTab
            entries={journalEntries}
            currentConfig={config}
            currentRecipe={recipe}
            onAddEntry={(entry) => setJournalEntries((prev) => [entry, ...prev])}
            onUpdateEntry={(updated) =>
              setJournalEntries((prev) =>
                prev.map((item) => (item.id === updated.id ? updated : item))
              )
            }
            onDeleteEntry={(id) =>
              setJournalEntries((prev) => prev.filter((item) => item.id !== id))
            }
            onLoadConfig={(loaded) => {
              setConfig({ ...DEFAULT_BREAD_CONFIG, ...loaded });
              setActiveTab('configurator');
            }}
          />
        )}

        {activeTab === 'encyclopedia' && <EncyclopediaTab />}
      </main>

      <OfflineIndicator />

      {/* Mobile-first Bottom Navigation Bar (4 primary tabs) */}
      <nav
        aria-label="Navigation principale"
        className="fixed bottom-0 left-0 right-0 z-40 bg-[#211F29]/95 backdrop-blur-md border-t border-[#FBBF24]/25 pb-safe shadow-[0_-8px_24px_rgba(0,0,0,0.45)]"
      >
        <div className="mx-auto max-w-3xl grid grid-cols-4 h-16 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center h-full px-1 transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#E0AAFF]' : 'text-[#a39bb5] hover:text-[#F8FAFC]'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 inset-x-6 h-0.5 bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`w-[22px] h-[22px] ${isActive ? 'text-[#FBBF24]' : ''}`}
                  strokeWidth={isActive ? 2.25 : 1.75}
                />
                <span className="text-[13px] leading-[18px] font-medium tracking-tight mt-1">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
