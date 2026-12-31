import { Component } from 'react';

export class DiagramErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  handleRecover = () => {
    this.setState({ hasError: false });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-[320px] flex-col items-center justify-center rounded-md border border-rose-200 bg-rose-50 p-6 text-center"
        >
          <p className="text-sm font-semibold text-rose-900">
            Diagram renderer encountered an error
          </p>
          <p className="mt-1 max-w-md text-xs text-rose-700">
            The rest of the application is unaffected. Check your Mermaid syntax or reset the
            preview.
          </p>
          <button
            type="button"
            onClick={this.handleRecover}
            className="mt-4 rounded border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-800 hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-400"
          >
            Reset preview
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
