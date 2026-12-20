export interface LaunchItem {
  id: string;
  name: string;
  net: string;
  statusAbbrev: string;
  statusName: string;
  padName: string;
  locationName: string;
  providerName: string;
  missionDescription: string | null;
  imageUrl: string | null;
  webcastLive: boolean;
}

interface RawLaunchResult {
  id?: string;
  name?: string;
  net?: string;
  status?: { abbrev?: string; name?: string };
  pad?: {
    name?: string;
    location?: { name?: string };
  };
  launch_service_provider?: { name?: string };
  mission?: { description?: string } | null;
  image?: string | null;
  webcast_live?: boolean;
}

export async function fetchUpcomingLaunches(): Promise<LaunchItem[]> {
  const endpoints = [
    '/api/proxy/ll2/2.2.0/launch/upcoming/?limit=15&mode=normal',
    'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=15&mode=normal',
  ];

  let lastError: unknown;
  for (const url of endpoints) {
    try {
      const res = await fetch(url);
      if (res.status === 429) {
        throw new Error('Limit zapytań Launch Library 2 (429). Spróbuj za chwilę.');
      }
      if (!res.ok) throw new Error(`Launch Library 2 HTTP ${res.status}`);
      const json = (await res.json()) as { results?: RawLaunchResult[] };
      const results = json.results ?? [];
      return results.map((r) => ({
        id: String(r.id ?? ''),
        name: String(r.name ?? 'Start rakiety'),
        net: String(r.net ?? ''),
        statusAbbrev: String(r.status?.abbrev ?? 'TBD'),
        statusName: String(r.status?.name ?? 'TBD'),
        padName: String(r.pad?.name ?? ''),
        locationName: String(r.pad?.location?.name ?? ''),
        providerName: String(r.launch_service_provider?.name ?? ''),
        missionDescription: r.mission?.description ?? null,
        imageUrl: r.image ?? null,
        webcastLive: Boolean(r.webcast_live),
      }));
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Nie udało się pobrać listy startów z Launch Library 2.');
}
