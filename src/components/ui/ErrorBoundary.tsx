import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Wystąpił nieoczekiwany błąd aplikacji.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Galacti ErrorBoundary caught:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--g-surface)] p-6 text-[var(--g-on-surface)]">
        <div className="w-full max-w-md rounded-[28px] border border-[var(--g-outline-variant)] bg-[var(--g-surface-container)] p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--g-error-container)] text-[var(--g-on-error-container)]">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-[20px] font-bold tracking-[-0.02em]">
            Coś poszło nie tak
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--g-on-surface-variant)]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[var(--g-primary)] px-6 py-2.5 text-[14px] font-bold text-[var(--g-on-primary)] hover:opacity-90"
          >
            <RotateCcw className="h-4 w-4" />
            Odśwież
          </button>
        </div>
      </div>
    );
  }
}
