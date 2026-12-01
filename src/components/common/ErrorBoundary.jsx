import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100">
          <div className="max-w-lg w-full rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-[#172033] p-6 shadow-xl space-y-4">
            <h2 className="text-lg font-bold text-rose-600 dark:text-rose-400">
              Something went wrong rendering PlaceTrack
            </h2>
            <pre className="text-xs p-3 rounded-xl bg-slate-100 dark:bg-slate-900 overflow-auto max-h-48 text-rose-700 dark:text-rose-300">
              {this.state.error?.message || String(this.state.error)}
            </pre>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 rounded-xl text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700"
              >
                Reload Page
              </button>
              <button
                type="button"
                onClick={() => {
                  Object.keys(localStorage)
                    .filter((k) => k.startsWith('placetrack_'))
                    .forEach((k) => localStorage.removeItem(k));
                  window.location.reload();
                }}
                className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Reset Local Data & Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

