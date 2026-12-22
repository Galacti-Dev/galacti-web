import { Download, Pencil, Plus, Search, Star, Trash2, Upload } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import catalogRaw from '../../data/catalog.json';
import { useJournal } from '../../hooks/useJournal';
import { useLocation } from '../../hooks/useLocation';
import {
  JournalImportError,
  describeJournalMerge,
  journalObjectOptions,
  resolveJournalObject,
  type JournalObject,
} from '../../lib/journal';
import type { CatalogItem, JournalEntry } from '../../types';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import { Modal } from '../ui/Modal';

const catalogItems = catalogRaw as CatalogItem[];

interface JournalTabProps {
  prefillObject?: JournalObject | null;
  onClearPrefill?: () => void;
}

function toLocalDatetimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function JournalTab({ prefillObject, onClearPrefill }: JournalTabProps) {
  const { location } = useLocation();
  const { entries, addEntry, updateEntry, deleteEntry, exportJson, importJson } = useJournal();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importNotice, setImportNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(
    null,
  );

  const [query, setQuery] = useState('');
  const [minRating, setMinRating] = useState<number>(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);

  const [objectId, setObjectId] = useState('M31');
  /** Object the form was opened with; keeps its name even when it is not in `catalog.json`. */
  const [originalObject, setOriginalObject] = useState<JournalObject | null>(null);
  const [observedAt, setObservedAt] = useState(() =>
    toLocalDatetimeInput(new Date().toISOString()),
  );
  const [locationName, setLocationName] = useState(location.name);
  const [equipment, setEquipment] = useState('');
  const [seeing, setSeeing] = useState('Dobry');
  const [rating, setRating] = useState(4);
  const [notes, setNotes] = useState('');

  const openNewModal = (object: JournalObject | null = null) => {
    setEditing(null);
    setObjectId(object?.id ?? 'M31');
    setOriginalObject(object);
    setObservedAt(toLocalDatetimeInput(new Date().toISOString()));
    setLocationName(location.name);
    setEquipment('');
    setSeeing('Dobry');
    setRating(4);
    setNotes('');
    setModalOpen(true);
  };

  useEffect(() => {
    if (prefillObject) {
      openNewModal(prefillObject);
      onClearPrefill?.();
    }
  }, [prefillObject, onClearPrefill]);

  const openEditModal = (entry: JournalEntry) => {
    setEditing(entry);
    setObjectId(entry.objectId);
    setOriginalObject({ id: entry.objectId, name: entry.objectName });
    setObservedAt(toLocalDatetimeInput(entry.observedAt));
    setLocationName(entry.locationName);
    setEquipment(entry.equipment);
    setSeeing(entry.seeing);
    setRating(entry.rating);
    setNotes(entry.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const isoDate = observedAt ? new Date(observedAt).toISOString() : new Date().toISOString();
    const payload = {
      ...resolveJournalObject(catalogItems, objectId, originalObject),
      observedAt: isoDate,
      locationName: locationName.trim() || location.name,
      equipment: equipment.trim(),
      seeing: seeing.trim(),
      rating: Math.min(5, Math.max(1, rating)),
      notes: notes.trim(),
    };

    if (editing) {
      updateEntry(editing.id, payload);
    } else {
      addEntry(payload);
    }
    setModalOpen(false);
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    setImportNotice(null);
    try {
      const result = await importJson(file);
      setImportNotice({ kind: 'ok', text: describeJournalMerge(result) });
    } catch (err) {
      setImportNotice({
        kind: 'error',
        text:
          err instanceof JournalImportError
            ? err.message
            : 'Import nie powiódł się. Niczego nie zaimportowano.',
      });
    } finally {
      // Bez tego ponowny wybór tego samego pliku nie wywoła zdarzenia change.
      input.value = '';
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (minRating > 0 && entry.rating < minRating) return false;
      if (q) {
        return (
          entry.objectId.toLowerCase().includes(q) ||
          entry.objectName.toLowerCase().includes(q) ||
          entry.notes.toLowerCase().includes(q) ||
          entry.locationName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [entries, query, minRating]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={() => openNewModal()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-primary)] px-4 py-2.5 text-[13px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          Nowy wpis
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            className="hidden"
            aria-label="Plik JSON z dziennikiem obserwacji"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)]"
          >
            <Upload className="h-4 w-4" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={exportJson}
            disabled={entries.length === 0}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-surface-container)] px-4 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface)] transition-colors hover:bg-[var(--g-surface-container-high)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download className="h-4 w-4" />
            Eksport JSON ({entries.length})
          </button>
        </div>
      </div>

      {importNotice && (
        <p
          role={importNotice.kind === 'error' ? 'alert' : 'status'}
          className={`rounded-[14px] px-3.5 py-2.5 text-[13px] break-words ${
            importNotice.kind === 'error'
              ? 'bg-[var(--g-error-container)] text-[var(--g-on-error-container)]'
              : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface)]'
          }`}
        >
          {importNotice.text}
        </p>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-[var(--g-on-surface-variant)]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filtruj dziennik (obiekt, notatka, miejsce)..."
          aria-label="Filtruj dziennik obserwacji"
          className="h-12 w-full rounded-full bg-[var(--g-surface-container)] pr-4 pl-12 text-[14px] text-[var(--g-on-surface)] placeholder:text-[var(--g-on-surface-variant)] outline-none focus:ring-2 focus:ring-[var(--g-outline)]"
        />
      </div>

      <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
        {[0, 3, 4, 5].map((r) => (
          <FilterChip key={r} active={minRating === r} onClick={() => setMinRating(r)}>
            {r === 0 ? 'Wszystkie oceny' : `Ocena ≥ ${r}`}
          </FilterChip>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Card variant="card" className="p-6 text-center">
          <p className="text-[16px] font-semibold text-[var(--g-on-surface)]">
            {entries.length === 0
              ? 'Twój dziennik obserwacji jest pusty'
              : 'Brak wpisów pasujących do filtrów'}
          </p>
          <p className="mt-1.5 text-[13px] text-[var(--g-on-surface-variant)]">
            {entries.length === 0
              ? 'Dodaj pierwszą obserwację przyciskiem „Nowy wpis” lub z okna szczegółów obiektu. Masz kopię? Wczytaj ją przyciskiem „Import JSON”.'
              : 'Zmień wyszukiwaną frazę albo wyczyść filtr oceny warunków.'}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((entry) => (
            <Card key={entry.id} variant="list" className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="font-mono-tabular flex h-11 w-13 shrink-0 items-center justify-center rounded-[14px] bg-[var(--g-surface-container-high)] text-[13px] font-semibold text-[var(--g-on-surface)]">
                    {entry.objectId}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[16px] font-bold text-[var(--g-on-surface)]">
                      {entry.objectName}
                    </p>
                    <p className="font-mono-tabular text-[12px] text-[var(--g-on-surface-variant)]">
                      {new Intl.DateTimeFormat('pl-PL', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(entry.observedAt))}{' '}
                      • {entry.locationName}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(entry)}
                    aria-label={`Edytuj wpis ${entry.objectName}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)] hover:text-[var(--g-on-surface)]"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEntry(entry.id)}
                    aria-label={`Usuń wpis ${entry.objectName}`}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] hover:bg-[var(--g-error-container)] hover:text-[var(--g-on-error-container)]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 font-semibold text-[var(--g-on-surface)]">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {entry.rating}/5
                </span>
                {entry.seeing && (
                  <span className="rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[var(--g-on-surface-variant)]">
                    Warunki: {entry.seeing}
                  </span>
                )}
                {entry.equipment && (
                  <span className="rounded-full bg-[var(--g-surface-container-high)] px-2.5 py-1 text-[var(--g-on-surface-variant)]">
                    {entry.equipment}
                  </span>
                )}
              </div>

              {entry.notes && (
                <p className="mt-2.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[var(--g-on-surface-variant)]">
                  {entry.notes}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edytuj wpis obserwacji' : 'Nowy wpis w dzienniku'}
        subtitle="Zapisywany lokalnie w przeglądarce (localStorage)."
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label
              htmlFor="j-object"
              className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
            >
              Obiekt z katalogu
            </label>
            <select
              id="j-object"
              value={objectId}
              onChange={(e) => setObjectId(e.target.value)}
              className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
            >
              {journalObjectOptions(catalogItems, originalObject).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="j-date"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Data i godzina
              </label>
              <input
                id="j-date"
                type="datetime-local"
                value={observedAt}
                onChange={(e) => setObservedAt(e.target.value)}
                className="font-mono-tabular w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[13px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="j-loc"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Miejsce obserwacji
              </label>
              <input
                id="j-loc"
                type="text"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
                className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="j-equip"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Sprzęt (opcjonalnie)
              </label>
              <input
                id="j-equip"
                type="text"
                value={equipment}
                onChange={(e) => setEquipment(e.target.value)}
                placeholder="np. Dobson 8″, ES 14mm"
                className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>

            <div>
              <label
                htmlFor="j-seeing"
                className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
              >
                Warunki (opis)
              </label>
              <input
                id="j-seeing"
                type="text"
                value={seeing}
                onChange={(e) => setSeeing(e.target.value)}
                placeholder="np. Dobry, przejrzyste niebo"
                className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
              />
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[12px] font-medium text-[var(--g-on-surface-variant)]">
              Ocena warunków (1–5)
            </p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRating(value)}
                  className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-[13px] font-bold transition-colors ${
                    value <= rating
                      ? 'bg-[var(--g-primary)] text-[var(--g-on-primary)]'
                      : 'bg-[var(--g-surface-container)] text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)]'
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="j-notes"
              className="mb-1.5 block text-[12px] font-medium text-[var(--g-on-surface-variant)]"
            >
              Notatka
            </label>
            <textarea
              id="j-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Wrażenia z obserwacji, widoczne detale, użyte filtry..."
              className="w-full rounded-[14px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] px-3.5 py-2.5 text-[14px] text-[var(--g-on-surface)] outline-none focus:border-[var(--g-primary)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="cursor-pointer rounded-full bg-[var(--g-surface-container)] px-5 py-2.5 text-[13px] font-semibold text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)]"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[var(--g-primary)] px-6 py-2.5 text-[13px] font-bold text-[var(--g-on-primary)] hover:opacity-90"
            >
              {editing ? 'Zapisz zmiany' : 'Dodaj wpis'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
