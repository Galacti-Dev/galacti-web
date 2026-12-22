import { useNavigate } from 'react-router-dom';
import { PillTabs, type PillTabOption } from '../ui/PillTabs';

export type CatalogSection = 'katalog' | 'dziennik' | 'wiedza';

/** Short names: three tabs have to fit on a 390 px screen. */
const OPTIONS: PillTabOption<CatalogSection>[] = [
  { value: 'katalog', label: 'Obiekty' },
  { value: 'dziennik', label: 'Dziennik' },
  { value: 'wiedza', label: 'Wiedza' },
];

const PATHS: Record<CatalogSection, string> = {
  katalog: '/katalogi',
  dziennik: '/katalogi?tab=dziennik',
  wiedza: '/wiedza',
};

interface CatalogTabsProps {
  value: CatalogSection;
  /** Called for the two in-page tabs; without it every tab navigates. */
  onSelect?: (value: 'katalog' | 'dziennik') => void;
}

export function CatalogTabs({ value, onSelect }: CatalogTabsProps) {
  const navigate = useNavigate();
  return (
    <PillTabs
      ariaLabel="Sekcje Katalogi"
      value={value}
      options={OPTIONS}
      onChange={(next) => {
        if (next === 'wiedza' || !onSelect) navigate(PATHS[next]);
        else onSelect(next);
      }}
    />
  );
}
