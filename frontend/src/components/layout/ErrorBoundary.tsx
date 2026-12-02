import React from 'react';
import { Button } from '../ui/Button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F6F2] p-6">
          <div className="ss-card max-w-md p-6 text-center">
            <h2 className="text-lg font-bold text-[#252824]">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#777B73]">{this.state.message}</p>
            <Button className="mt-4" onClick={() => window.location.reload()}>
              Reload Application
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
