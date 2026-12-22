import { useMemo } from 'react';
import { AstronomicalNightCard } from '../components/today/AstronomicalNightCard';
import { AuroraAlertCard } from '../components/today/AuroraAlertCard';
import { BeginnerCard } from '../components/today/BeginnerCard';
import { BestNightCard } from '../components/today/BestNightCard';
import { IssBanner } from '../components/today/IssBanner';
import { KpIndexCard } from '../components/today/KpIndexCard';
import { MoonCard } from '../components/today/MoonCard';
import { NextEventsCard } from '../components/today/NextEventsCard';
import { NextLaunchCard } from '../components/today/NextLaunchCard';
import { SeeingCard } from '../components/today/SeeingCard';
import { TodayFeedCards } from '../components/today/TodayFeedCards';
import { useLocation } from '../hooks/useLocation';
import { useNow } from '../hooks/useNow';
import { computeMoonInfo } from '../lib/astro/moon';
import { computeAstronomicalNight } from '../lib/astro/twilight';

export function TodayPage() {
  const { location } = useLocation();
  const now = useNow(30_000);

  const timeZone = location.timezone ?? 'Europe/Warsaw';
  const minuteBucket = Math.floor(now.getTime() / 60_000);

  const nightInfo = useMemo(
    () => computeAstronomicalNight(new Date(minuteBucket * 60_000), location.lat, location.lon),
    [minuteBucket, location.lat, location.lon],
  );

  const moonInfo = useMemo(
    () => computeMoonInfo(new Date(minuteBucket * 60_000), location.lat, location.lon),
    [minuteBucket, location.lat, location.lon],
  );

  return (
    <div className="space-y-4">
      <IssBanner />

      <AuroraAlertCard />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <AstronomicalNightCard info={nightInfo} now={now} timeZone={timeZone} />

        <div className="grid grid-cols-2 gap-3.5 sm:gap-4 lg:col-span-5">
          <MoonCard info={moonInfo} timeZone={timeZone} />
          <SeeingCard />
          <KpIndexCard />
        </div>

        <NextLaunchCard />
      </div>

      <BestNightCard />

      <NextEventsCard />

      <TodayFeedCards />

      <BeginnerCard />
    </div>
  );
}
