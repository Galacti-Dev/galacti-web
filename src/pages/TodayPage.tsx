import { useEffect, useMemo, useState } from 'react';
import { AstronomicalNightCard } from '../components/today/AstronomicalNightCard';
import { IssBanner } from '../components/today/IssBanner';
import { KpIndexCard } from '../components/today/KpIndexCard';
import { MoonCard } from '../components/today/MoonCard';
import { NextLaunchCard } from '../components/today/NextLaunchCard';
import { SeeingCard } from '../components/today/SeeingCard';
import { useLocation } from '../hooks/useLocation';
import { computeMoonInfo } from '../lib/astro/moon';
import { computeAstronomicalNight } from '../lib/astro/twilight';

export function TodayPage() {
  const { location } = useLocation();
  const [now, setNow] = useState(() => new Date());

  // Refresh clock every 30 seconds so the "teraz" marker stays current
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const timeZone = location.timezone ?? 'Europe/Warsaw';

  const nightInfo = useMemo(
    () => computeAstronomicalNight(now, location.lat, location.lon),
    // Recompute every minute or when location changes
    [Math.floor(now.getTime() / 60_000), location.lat, location.lon],
  );

  const moonInfo = useMemo(
    () => computeMoonInfo(now, location.lat, location.lon),
    [Math.floor(now.getTime() / 60_000), location.lat, location.lon],
  );

  return (
    <div className="space-y-4">
      <IssBanner />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <AstronomicalNightCard info={nightInfo} now={now} timeZone={timeZone} />

        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:col-span-5">
          <MoonCard info={moonInfo} timeZone={timeZone} />
          <SeeingCard />
          <KpIndexCard />
        </div>

        <NextLaunchCard />
      </div>
    </div>
  );
}
