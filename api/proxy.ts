interface ProxyTarget {
  url: string;
  cacheSeconds: number;
  contentType: string;
}

const TARGETS: Record<string, ProxyTarget> = {
  celestrak: {
    url: 'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle',
    cacheSeconds: 900, // 15 min
    contentType: 'text/plain; charset=utf-8',
  },
  ll2: {
    url: 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=15&mode=normal',
    cacheSeconds: 600, // 10 min (respect LL2 rate limit)
    contentType: 'application/json; charset=utf-8',
  },
  noaa: {
    url: 'https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json',
    cacheSeconds: 300, // 5 min
    contentType: 'application/json; charset=utf-8',
  },
};

type VercelReq = {
  query?: Record<string, string | string[] | undefined>;
  url?: string;
};

type VercelRes = {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => {
    json: (body: unknown) => void;
    send: (body: string) => void;
  };
};

export default async function handler(req: VercelReq, res: VercelRes) {
  const rawService = req.query?.service;
  const service = Array.isArray(rawService) ? rawService[0] : rawService;

  const target = service ? TARGETS[service] : undefined;
  if (!target) {
    res.status(400).json({
      error: 'Unknown proxy service. Allowed: celestrak, ll2, noaa',
    });
    return;
  }

  try {
    const upstream = await fetch(target.url, {
      headers: {
        'User-Agent': 'GalactiWeb/1.0 (+https://github.com/Galacti-Dev/galacti-web)',
      },
    });

    if (!upstream.ok) {
      res.status(upstream.status).json({
        error: `Upstream error (${upstream.status}) for ${service}`,
      });
      return;
    }

    const body = await upstream.text();
    const swr = target.cacheSeconds * 2;
    res.setHeader('Content-Type', target.contentType);
    res.setHeader(
      'Cache-Control',
      `public, s-maxage=${target.cacheSeconds}, stale-while-revalidate=${swr}`,
    );
    res.status(200).send(body);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Proxy fetch failed',
    });
  }
}
