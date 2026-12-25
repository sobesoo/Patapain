import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-2 rounded-xl bg-[#9D4EDD] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-[#A855F7] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Download className="w-4 h-4" />
        Installer l’app
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="inline-flex items-center gap-2 rounded-xl bg-[#2A2735] border border-[#FBBF24]/30 px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:border-[#FBBF24]/60 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
      >
        <Smartphone className="w-4 h-4 text-[#E0AAFF]" />
        Installer PWA
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#16151A]/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#211F29] border border-[#FBBF24]/30 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#FBBF24]/20 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-full bg-[#16151A] border border-[#FBBF24]/45 text-[#FBBF24] flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <h3 id="pwa-guide-title" className="text-base font-semibold font-display text-[#F8FAFC]">
                  Installer Patapain sur votre appareil
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-[#a39bb5] hover:text-[#F8FAFC] hover:bg-[#2A2735]"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-[#F8FAFC]/90 list-decimal list-inside leading-relaxed">
                <li>Touchez le bouton <strong className="text-[#E0AAFF]">Partager</strong> dans la barre Safari.</li>
                <li>Faites défiler et choisissez <strong className="text-[#FBBF24]">Sur l’écran d’accueil</strong>.</li>
                <li>Validez <strong className="text-[#38BDF8]">Ajouter</strong> pour utiliser Patapain hors ligne.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-[#F8FAFC]/90 list-decimal list-inside leading-relaxed">
                <li>Ouvrez le menu du navigateur (<strong className="text-[#E0AAFF]">⋮</strong> en haut à droite sur Chrome).</li>
                <li>Sélectionnez <strong className="text-[#FBBF24]">Installer l’application</strong> ou <strong className="text-[#FBBF24]">Ajouter à l’écran d’accueil</strong>.</li>
                <li>Patapain fonctionnera en plein écran même sans réseau dans votre cuisine.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-[#9D4EDD] border border-[#FBBF24]/45 py-2.5 text-sm font-semibold text-[#F8FAFC] hover:bg-[#A855F7] transition-colors"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#2A2735] border border-dashed border-[#FBBF24]/50 px-3 py-2 text-xs font-medium text-[#FBBF24] shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>Mode hors ligne — Calculs et journal locaux actifs</span>
    </div>
  );
};
