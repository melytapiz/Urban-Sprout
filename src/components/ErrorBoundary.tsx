/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado en la aplicación',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#16100b] text-amber-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#221911] border border-amber-500/40 p-6 space-y-4 shadow-2xl text-center">
            <h2 className="text-xl font-bold text-amber-200">Urban Sprout</h2>
            <p className="text-sm text-amber-100/80">
              Se produjo un error inesperado. Tu progreso local permanece seguro.
            </p>
            <p className="text-xs font-mono text-red-300 bg-black/40 p-3 rounded-lg break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              Recargar Simulador
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
