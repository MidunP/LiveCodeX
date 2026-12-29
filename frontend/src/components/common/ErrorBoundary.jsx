import { Component } from "react";
import { AlertTriangleIcon, RefreshCwIcon } from "lucide-react";

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected UI error occurred.",
    };
  }

  componentDidCatch(error, info) {
    console.error("React ErrorBoundary caught:", error, info?.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: "" });
    if (this.props.onReset) {
      this.props.onReset();
    } else {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-base-300 text-base-content flex items-center justify-center p-6"
        >
          <div className="card bg-base-100 border-2 border-error/25 shadow-xl max-w-md w-full">
            <div className="card-body items-center text-center space-y-3">
              <div className="size-14 rounded-2xl bg-error/15 border border-error/30 flex items-center justify-center">
                <AlertTriangleIcon className="size-7 text-error" />
              </div>
              <div>
                <h1 className="text-xl font-bold">Something went wrong</h1>
                <p className="text-sm text-base-content/70 mt-1">{this.state.errorMessage}</p>
              </div>
              <button
                type="button"
                onClick={this.handleReset}
                className="btn btn-primary btn-sm gap-2 mt-2"
              >
                <RefreshCwIcon className="size-4" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
