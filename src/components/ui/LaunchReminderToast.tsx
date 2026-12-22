import { BellRing, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useReminderScheduler } from '../../hooks/useReminderScheduler';

/** Runs launch reminders and shows those the browser could not display as notifications. */
export function LaunchReminderToast() {
  const { inAppAlerts, dismissAlert } = useReminderScheduler();

  return inAppAlerts.map((alert) => (
    <div
      key={alert.launchId}
      role="alert"
      className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-[20px] border border-[var(--g-outline)] bg-[var(--g-surface-container-highest)] py-3 pr-2 pl-4 text-[13px] text-[var(--g-on-surface)]"
    >
      <BellRing className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-bold">{alert.title}</p>
        <p className="mt-0.5 leading-snug">{alert.body}</p>
        <Link
          to="/kosmos/starty"
          onClick={() => dismissAlert(alert.launchId)}
          className="mt-2 inline-flex rounded-full bg-[var(--g-primary)] px-3.5 py-1.5 text-[12px] font-bold text-[var(--g-on-primary)] transition-opacity hover:opacity-90"
        >
          Zobacz starty
        </Link>
      </div>
      <button
        type="button"
        onClick={() => dismissAlert(alert.launchId)}
        aria-label="Zamknij przypomnienie o starcie"
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--g-on-surface-variant)] hover:bg-[var(--g-surface-container-high)] hover:text-[var(--g-on-surface)]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  ));
}
