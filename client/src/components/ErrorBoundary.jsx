import { Component } from 'react'

/**
 * Prevents a single render crash from wiping the whole app to a blank page.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
  }

  render() {
    if (this.state.error) {
      const msg = this.state.error?.message || String(this.state.error)
      return (
        <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#f8fafc' }}>
          <div className="max-w-md w-full bg-white rounded-2xl border p-6 text-center" style={{ borderColor: '#e2e8f0' }}>
            <div className="text-3xl mb-2">⚠️</div>
            <h1 className="text-lg font-bold mb-2" style={{ fontFamily: 'Syne,sans-serif' }}>Something went wrong</h1>
            <p className="text-sm text-slate-600 mb-4">
              The page failed to load. Try a hard refresh (Ctrl+Shift+R). If this continues, clear site data for this domain.
            </p>
            <p className="text-xs font-mono text-slate-400 mb-4 break-all">{msg}</p>
            <button
              type="button"
              className="px-5 py-2.5 rounded-xl text-white text-sm font-bold"
              style={{ background: '#0284c7' }}
              onClick={() => window.location.assign('/')}
            >
              Go to home
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
