/** Attribution required by CC BY-SA 4.0 wherever OpenNGC data is shown. */
export function OpenNgcCredit() {
  const link = 'underline underline-offset-2 hover:text-[var(--g-on-surface)]';
  return (
    <p className="px-1 text-[12px] leading-relaxed text-[var(--g-on-surface-variant)]">
      Dane:{' '}
      <a
        href="https://github.com/mattiaverga/OpenNGC"
        target="_blank"
        rel="noreferrer"
        className={link}
      >
        OpenNGC (Mattia Verga)
      </a>
      , licencja{' '}
      <a
        href="https://creativecommons.org/licenses/by-sa/4.0/deed.pl"
        target="_blank"
        rel="noreferrer"
        className={link}
      >
        CC BY-SA 4.0
      </a>
      . Zmiany: wybór obiektów i zapis danych.
    </p>
  );
}
