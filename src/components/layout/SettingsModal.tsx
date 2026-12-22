import { useQueryClient } from '@tanstack/react-query';
import { Bell, Download, Eye, Smartphone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { useSettings } from '../../hooks/useSettings';
import { useTheme } from '../../hooks/useTheme';
import { STORAGE_KEYS } from '../../lib/constants';
import { clearPersistedQueryCache } from '../../lib/queryPersistence';
import { Modal } from '../ui/Modal';
import { PillTabs } from '../ui/PillTabs';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings } = useSettings();
  const { canInstall, promptInstall, isIos, isStandalone } = useInstallPrompt();
  const queryClient = useQueryClient();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const notificationPermission =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') {
      setStatusMsg('Ta przeglądarka nie obsługuje powiadomień Web Notifications.');
      return;
    }
    const perm = await Notification.requestPermission();
    setStatusMsg(
      perm === 'granted'
        ? 'Powiadomienia o startach są aktywne.'
        : 'Powiadomienia zostały zablokowane w przeglądarce.',
    );
  };

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      setStatusMsg('Galacti została zainstalowana jako aplikacja.');
    }
  };

  const clearCache = async () => {
    queryClient.clear();
    await clearPersistedQueryCache();
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        reg?.active?.postMessage({ type: 'CLEAR_RUNTIME_CACHE' });
      } catch {
        // Ignore
      }
    }
    setStatusMsg('Wyczyszczono pamięć podręczną API i obrazów offline.');
  };

  const clearLocalData = async () => {
    Object.values(STORAGE_KEYS).forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    });
    await clearPersistedQueryCache();
    const { clearSavedArticles } = await import('../../lib/savedArticles');
    await clearSavedArticles();
    setStatusMsg('Wyczyszczono dane lokalne. Odśwież stronę, aby przywrócić domyślne.');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ustawienia"
      subtitle="Wygląd, jednostki, powiadomienia i tryb offline."
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--g-on-surface)]">
            <Eye className="h-4 w-4 text-[var(--g-on-surface-variant)]" />
            Motyw ekranu
          </div>
          <PillTabs
            ariaLabel="Wybór motywu"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'monochrome', label: 'Ciemny (Monochrome)' },
              { value: 'red-light', label: 'Red Light (Nocny)' },
            ]}
          />
          <p className="text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
            Tryb Red Light ogranicza emisję światła do czerwieni. Do pełnej ochrony nocnego widzenia użyj systemowego przyciemnienia lub filtra czerwonego telefonu.
          </p>
        </div>

        {(canInstall || (isIos && !isStandalone)) && (
          <div className="rounded-[20px] bg-[var(--g-surface-container)] p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {canInstall ? (
                  <Download className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]" />
                ) : (
                  <Smartphone className="h-4 w-4 shrink-0 text-[var(--g-on-surface-variant)]" />
                )}
                <div>
                  <p className="text-[13px] font-semibold text-[var(--g-on-surface)]">
                    Aplikacja na ekran główny (PWA)
                  </p>
                  <p className="text-[12px] text-[var(--g-on-surface-variant)]">
                    {canInstall
                      ? 'Uruchamiaj Galacti w trybie pełnoekranowym także offline.'
                      : 'iOS: Udostępnij → Dodaj do ekranu głównego.'}
                  </p>
                </div>
              </div>
              {canInstall && (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="shrink-0 cursor-pointer rounded-full bg-[var(--g-primary)] px-4 py-2 text-[12px] font-bold text-[var(--g-on-primary)]"
                >
                  Zainstaluj aplikację
                </button>
              )}
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-[13px] font-semibold text-[var(--g-on-surface)]">
            Jednostka prędkości wiatru
          </p>
          <PillTabs
            ariaLabel="Jednostka wiatru"
            value={settings.windUnit}
            onChange={(windUnit) => updateSettings({ windUnit })}
            options={[
              { value: 'km/h', label: 'km/h' },
              { value: 'm/s', label: 'm/s' },
            ]}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-semibold text-[var(--g-on-surface)]">
              Min. wysokość („Widoczne teraz”)
            </span>
            <span className="font-mono-tabular font-semibold text-[var(--g-on-surface)]">
              {settings.minAltitudeDeg}°
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={45}
            step={5}
            value={settings.minAltitudeDeg}
            onChange={(e) =>
              updateSettings({ minAltitudeDeg: Number.parseInt(e.target.value, 10) })
            }
            className="w-full cursor-pointer accent-[var(--g-primary)]"
          />
        </div>

        <div className="rounded-[20px] bg-[var(--g-surface-container)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Bell className="h-4 w-4 text-[var(--g-on-surface-variant)]" />
              <div>
                <p className="text-[13px] font-semibold text-[var(--g-on-surface)]">
                  Powiadomienia o startach
                </p>
                <p className="text-[12px] text-[var(--g-on-surface-variant)]">
                  Status:{' '}
                  {notificationPermission === 'granted'
                    ? 'Włączone'
                    : notificationPermission === 'denied'
                      ? 'Zablokowane'
                      : notificationPermission === 'unsupported'
                        ? 'Nieobsługiwane'
                        : 'Nieustalone'}
                </p>
              </div>
            </div>
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={requestNotifications}
                className="cursor-pointer rounded-full bg-[var(--g-primary)] px-4 py-2 text-[12px] font-bold text-[var(--g-on-primary)]"
              >
                Włącz
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5 border-t border-[var(--g-outline-variant)] pt-4">
          <button
            type="button"
            onClick={clearCache}
            className="cursor-pointer rounded-full bg-[var(--g-surface-container)] px-4 py-2 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            Odśwież cache API
          </button>
          <button
            type="button"
            onClick={clearLocalData}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-error-container)] px-4 py-2 text-[12px] font-semibold text-[var(--g-on-error-container)] transition-opacity hover:opacity-90"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Resetuj dane lokalne
          </button>
        </div>

        {statusMsg && (
          <p className="text-[12px] text-[var(--g-on-surface-variant)]">{statusMsg}</p>
        )}
      </div>
    </Modal>
  );
}
