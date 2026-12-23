import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Intentionally avoid exposing internal stack traces or component internals in production UI.
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F2ED] text-[#242421] flex flex-col items-center justify-center px-6 text-center">
          <div className="font-mono-arch text-xs uppercase tracking-[0.2em] text-[#A78BFA] mb-3">
            Display Recovery
          </div>
          <h1 className="font-display text-4xl sm:text-5xl mb-4">
            Something went wrong while loading this view.
          </h1>
          <p className="max-w-md text-sm text-[#77746E] mb-8">
            Your data has not been lost. Reload the page or return home to continue exploring ASK Architectural Studio.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="bg-[#242421] text-[#F4F2ED] px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.14em] cursor-pointer"
            >
              Reload Page
            </button>
            <a
              href={import.meta.env.BASE_URL || '/'}
              className="border border-[#242421]/30 px-6 py-3 font-mono-arch text-xs uppercase tracking-[0.14em]"
            >
              Return Home
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
