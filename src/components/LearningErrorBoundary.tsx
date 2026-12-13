import { Component, type ReactNode } from 'react';
import { Flower2 } from 'lucide-react';

/** Keep site navigation available if a lesson or its downloaded bundle fails. */
export class LearningErrorBoundary extends Component<{ children: ReactNode; onHome: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="m-auto w-full max-w-lg p-6"><div className="lw-empty" role="alert">
      <Flower2 className="mx-auto mb-4" size={30} strokeWidth={1.3}/>
      <h1 className="lw-section-title">Let’s open that again.</h1>
      <p className="my-4 text-sm leading-7">This activity could not load. Your previously saved progress is still in this browser. Check your connection and try opening it again.</p>
      <div className="flex flex-wrap justify-center gap-3"><button className="lw-button" onClick={() => window.location.reload()}>Reload activity</button><button className="lw-button-secondary" onClick={this.props.onHome}>Return home</button></div>
    </div></div>;
  }
}
