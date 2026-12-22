import { LocateFixed, MapPin, RotateCcw } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from '../../hooks/useLocation';
import { fetchOpenMeteoTimezone } from '../../lib/api/openMeteo';
import { DEFAULT_LOCATION, PRESET_LOCATIONS } from '../../lib/constants';
import { GlossaryLink } from '../knowledge/GlossaryLink';
import { Modal } from '../ui/Modal';

interface LocationModalProps {
  open: boolean;
  onClose: () => void;
}

export function LocationModal({ open, onClose }: LocationModalProps) {
  const { location, setLocation, resetLocation } = useLocation();
  const [name, setName] = useState(location.name);
  const [lat, setLat] = useState(String(location.lat));
  const [lon, setLon] = useState(String(location.lon));
  const [bortle, setBortle] = useState(String(location.bortle));
  const [sqm, setSqm] = useState(String(location.sqm));
  const [pendingTimezone, setPendingTimezone] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(location.name);
      setLat(location.lat.toFixed(2));
      setLon(location.lon.toFixed(2));
      setBortle(String(location.bortle));
      setSqm(location.sqm.toFixed(2));
      setPendingTimezone(null);
      setGeoStatus(null);
      setSaving(false);
    }
  }, [open, location]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsedLat = Number.parseFloat(lat);
    const parsedLon = Number.parseFloat(lon);
    const parsedBortle = Math.min(9, Math.max(1, Math.round(Number.parseFloat(bortle) || 4)));
    const parsedSqm = Math.min(22, Math.max(16, Number.parseFloat(sqm) || 21.14));

    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLon) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLon < -180 ||
      parsedLon > 180
    ) {
      setGeoStatus('Podaj poprawne współrzędne (szer. -90…90, dł. -180…180).');
      return;
    }

    const roundedLat = Math.round(parsedLat * 10000) / 10000;
    const roundedLon = Math.round(parsedLon * 10000) / 10000;
    let resolvedTz = pendingTimezone ?? location.timezone ?? 'Europe/Warsaw';

    const coordsChanged =
      Math.abs(roundedLat - location.lat) > 0.005 ||
      Math.abs(roundedLon - location.lon) > 0.005;

    if (!pendingTimezone && coordsChanged) {
      setSaving(true);
      setGeoStatus('Ustalanie strefy czasowej dla współrzędnych…');
      const meteoTz = await fetchOpenMeteoTimezone(roundedLat, roundedLon);
      if (meteoTz) {
        resolvedTz = meteoTz;
      }
      setSaving(false);
    }

    setLocation({
      name: name.trim() || 'Własna lokalizacja',
      lat: roundedLat,
      lon: roundedLon,
      bortle: parsedBortle,
      sqm: Math.round(parsedSqm * 100) / 100,
      timezone: resolvedTz,
    });
    onClose();
  };

  const handleGeolocate = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Twoja przeglądarka nie obsługuje geolokalizacji.');
      return;
    }
    setGeoLoading(true);
    setGeoStatus('Pobieranie lokalizacji…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const gpsTz =
          Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Warsaw';
        setName('Moja lokalizacja (GPS)');
        setLat(pos.coords.latitude.toFixed(4));
        setLon(pos.coords.longitude.toFixed(4));
        setPendingTimezone(gpsTz);
        setGeoLoading(false);
        setGeoStatus(`Pobrano GPS (${gpsTz}). Kliknij „Zapisz”.`);
      },
      () => {
        setGeoLoading(false);
        setGeoStatus('Nie udało się odczytać pozycji GPS (sprawdź uprawnienia).');
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Lokalizacja obserwacyjna"
      subtitle="Używana do obliczeń nocy astronomicznej, Księżyca, ISS i katalogu."
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[var(--g-surface-container)] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--g-surface-container-high)]">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[14px] font-semibold text-[var(--g-on-surface)]">
                {location.name}
              </p>
              <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
                {location.lat.toFixed(2)}° N • {location.lon.toFixed(2)}° E • Bortle{' '}
                {location.bortle} • SQM {location.sqm.toFixed(2)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGeolocate}
            disabled={geoLoading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container-high)] px-3.5 py-2 text-[12px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-highest)] disabled:opacity-60"
          >
            <LocateFixed className="h-4 w-4" />
            {geoLoading ? 'Szukam…' : 'Użyj GPS'}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="loc-name"
              className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
            >
              Nazwa miejsca
            </label>
            <input
              id="loc-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              placeholder="np. Pewel Wielka"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="loc-lat"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Szerokość (°N)
              </label>
              <input
                id="loc-lat"
                type="number"
                step="0.0001"
                min="-90"
                max="90"
                value={lat}
                onChange={(e) => {
                  setLat(e.target.value);
                  setPendingTimezone(null);
                }}
                className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="loc-lon"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Długość (°E)
              </label>
              <input
                id="loc-lon"
                type="number"
                step="0.0001"
                min="-180"
                max="180"
                value={lon}
                onChange={(e) => {
                  setLon(e.target.value);
                  setPendingTimezone(null);
                }}
                className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1.5 flex items-center gap-0.5">
                <label
                  htmlFor="loc-bortle"
                  className="text-[12px] font-medium text-[var(--g-on-surface-variant)]"
                >
                  Skala Bortle’a (1–9)
                </label>
                <GlossaryLink id="skala-bortlea" term="Skala Bortle’a" onClick={onClose} />
              </div>
              <input
                id="loc-bortle"
                type="number"
                min="1"
                max="9"
                step="1"
                value={bortle}
                onChange={(e) => setBortle(e.target.value)}
                className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
            <div>
              <label
                htmlFor="loc-sqm"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Jasność nieba SQM
              </label>
              <input
                id="loc-sqm"
                type="number"
                min="16"
                max="22"
                step="0.01"
                value={sqm}
                onChange={(e) => setSqm(e.target.value)}
                className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-4 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
          </div>

          {geoStatus && (
            <p className="text-[12px] text-[var(--g-on-surface-variant)]">{geoStatus}</p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                resetLocation();
                onClose();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface-variant)] transition-colors hover:bg-[var(--g-surface-container-high)] hover:text-[var(--g-on-surface)]"
            >
              <RotateCcw className="h-4 w-4" />
              {DEFAULT_LOCATION.name}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-full bg-[var(--g-primary)] px-6 py-2.5 text-[13px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? 'Zapisuję…' : 'Zapisz lokalizację'}
            </button>
          </div>
        </form>

        <div>
          <p className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--g-on-surface-variant)]">
            Szybki wybór
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {PRESET_LOCATIONS.map((preset) => {
              const active =
                preset.name === location.name &&
                Math.abs(preset.lat - location.lat) < 0.01;
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setLocation(preset);
                    onClose();
                  }}
                  className={`flex cursor-pointer flex-col items-start rounded-[14px] px-3.5 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                      : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface)] hover:bg-[var(--g-surface-container-high)]'
                  }`}
                >
                  <span className="text-[13px] font-semibold">{preset.name}</span>
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      active
                        ? 'text-[var(--g-on-primary)] opacity-80'
                        : 'text-[var(--g-on-surface-variant)]'
                    }`}
                  >
                    Bortle {preset.bortle} • SQM {preset.sqm.toFixed(2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}
