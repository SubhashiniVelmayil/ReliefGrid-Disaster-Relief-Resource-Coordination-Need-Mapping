import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
  diagnosticDetails: string | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
    diagnosticDetails: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    let diagnosticDetails: string | null = null;
    let errorMessage = error.message || 'An unexpected error occurred.';

    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && parsed.operationType) {
        errorMessage = parsed.error || 'Database access error.';
        diagnosticDetails = `Operation: ${parsed.operationType} · Path: ${parsed.path || 'unknown'}`;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      errorMessage,
      diagnosticDetails,
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', diagnosticDetails: null });
    window.location.href = '/';
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#08111F] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0F1D32] border border-[#1E3150] rounded-xl p-8">
            <div className="flex items-center gap-3 text-red-400 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-xl font-bold font-display text-white">
                Application Error Encountered
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed mb-4">
              {this.state.errorMessage}
            </p>
            {this.state.diagnosticDetails && (
              <div className="bg-[#08111F] border border-[#1E3150] rounded-lg px-3 py-2 text-xs font-mono text-slate-400 mb-6">
                {this.state.diagnosticDetails}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-[#08111F] text-sm font-semibold hover:bg-slate-200 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Return to Safe Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
