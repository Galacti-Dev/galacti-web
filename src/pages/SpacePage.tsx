import { useNavigate, useParams } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { PillTabs } from '../components/ui/PillTabs';

type SpaceTab = 'aktualnosci' | 'starty' | 'apod';

const TABS: { value: SpaceTab; label: string }[] = [
  { value: 'aktualnosci', label: 'Aktualności' },
  { value: 'starty', label: 'Starty' },
  { value: 'apod', label: 'APOD' },
];

export function SpacePage() {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  const activeTab: SpaceTab =
    tab === 'starty' || tab === 'apod' ? tab : 'aktualnosci';

  return (
    <div className="space-y-4">
      <PillTabs
        ariaLabel="Sekcje Kosmos"
        value={activeTab}
        onChange={(next) => navigate(`/kosmos/${next}`)}
        options={TABS}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card variant="card" className="overflow-hidden">
          <div className="aspect-[16/9] w-full bg-[var(--g-surface-container-high)]" />
          <div className="p-5">
            <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
              {activeTab === 'aktualnosci'
                ? 'Spaceflight News API v4'
                : activeTab === 'starty'
                  ? 'Launch Library 2 (cache proxy)'
                  : 'NASA APOD API'}
            </p>
            <h2 className="mt-2 text-[20px] font-bold tracking-[-0.02em] text-[var(--g-on-surface)]">
              {activeTab === 'aktualnosci'
                ? 'Aktualności kosmiczne — Etap 3'
                : activeTab === 'starty'
                  ? 'Najbliższe starty i odliczanie — Etap 3'
                  : 'Astronomiczne Zdjęcie Dnia — Etap 3'}
            </h2>
            <p className="mt-2 text-[14px] text-[var(--g-on-surface-variant)]">
              Szkielet ekranu gotowy. Połączenia z API, skeletony i obsługa błędów pojawią się w Etapie 3.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
