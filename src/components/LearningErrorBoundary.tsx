import { Component, type ReactNode } from 'react';
import { Flower2 } from 'lucide-react';

/** Keep site navigation available if a lesson or its downloaded bundle fails. */
export class LearningErrorBoundary extends Component<{ children: ReactNode; onHome: () => void }, { failed: boolean; updateAvailable: boolean }> {
  state = { failed: false, updateAvailable: false };
  static getDerivedStateFromError(error: unknown) {
    return { failed: true, updateAvailable: error instanceof Error && /dynamically imported module|loading chunk|module script/i.test(error.message) };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="m-auto w-full max-w-lg p-6"><div className="lw-empty" role="alert">
      <Flower2 className="mx-auto mb-4" size={30} strokeWidth={1.3}/>
      <h1 className="lw-section-title">{this.state.updateAvailable ? 'A fresh page is ready.' : 'Let’s open that again.'}</h1>
      <p className="my-4 text-sm leading-7">{this.state.updateAvailable ? 'This activity needs a refresh, which can happen after a website update. Reload to continue. Your previously saved progress stays in this browser.' : 'This activity could not load. Your previously saved progress is still in this browser. Check your connection and try opening it again.'}</p>
      <div className="flex flex-wrap justify-center gap-3"><button className="lw-button" onClick={() => window.location.reload()}>Reload activity</button><button className="lw-button-secondary" onClick={this.props.onHome}>Return home</button></div>
    </div></div>;
  }
}
