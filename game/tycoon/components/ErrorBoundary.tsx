import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryState {
  failed: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('tycoon render error', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="ty-crash" role="alert">
        <div className="ui-panel ty-crash-card">
          <h1>Có lỗi hiển thị</h1>
          <p>Game gặp sự cố khi vẽ màn hình. Tải lại để vào tiếp, ván online sẽ được nối lại.</p>
          <button type="button" className="ty-btn ty-btn-gold" onClick={() => window.location.reload()}>
            Tải lại
          </button>
        </div>
      </div>
    );
  }
}
