import { useNavigate, useParams } from 'react-router-dom';
import { ApodTab } from '../components/space/ApodTab';
import { LaunchesTab } from '../components/space/LaunchesTab';
import { NewsTab } from '../components/space/NewsTab';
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

      {activeTab === 'aktualnosci' && <NewsTab />}
      {activeTab === 'starty' && <LaunchesTab />}
      {activeTab === 'apod' && <ApodTab />}
    </div>
  );
}
