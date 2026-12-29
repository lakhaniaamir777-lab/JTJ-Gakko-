import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Something went wrong while reading data from Firestore.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed.error) {
        message = parsed.error.includes('Missing or insufficient permissions')
          ? `Access denied by database security rules (${parsed.path ?? 'restricted path'}).`
          : parsed.error;
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen washi-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full paper-card rounded-xl p-7 text-center">
            <p className="font-serif text-xs tracking-[0.18em] text-[#C83D35]">エラー</p>
            <h1 className="mt-2 font-serif text-xl font-semibold text-[#24344D]">
              Unable to load this view
            </h1>
            <p className="mt-2 text-xs text-[#5C5B56] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-4 py-2 text-xs font-semibold text-[#F7F3EA] bg-[#24344D] rounded-lg cursor-pointer"
            >
              Reload application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
