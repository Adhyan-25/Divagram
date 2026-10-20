import { Component, type ReactNode } from "react";
import { ErrorState } from "./ui";

/** Keeps one page's render error from blanking the whole app; resets when `resetKey` (the route) changes. */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidUpdate(prev: { resetKey?: string }) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  componentDidCatch(error: Error) { console.error(error); }
  render() {
    if (this.state.error) return <ErrorState message="This page hit an unexpected problem. Your data is safe." onRetry={() => this.setState({ error: null })} />;
    return this.props.children;
  }
}
