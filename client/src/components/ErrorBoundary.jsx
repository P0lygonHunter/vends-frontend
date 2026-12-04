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
      return (
        <div className="min-h-screen flex items-center justify-center p-6" style={{ background: '#f8fafc' }}>
          <div className="max-w-md w-full bg-white rounded-2xl border p-6 text-center shadow-sm" style={{ borderColor: '#e2e8f0' }}>
            <div
              className="mx-auto mb-3 w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold"
              style={{ background: '#fef3c7', color: '#b45309' }}
            >
              !
            </div>
            <h1 className="text-lg font-bold mb-2" style={{ fontFamily: 'Syne,sans-serif' }}>
              Page could not load
            </h1>
            <p className="text-sm text-slate-600 mb-5">
              Please refresh the page. If the problem continues, sign out and sign in again, or contact support.
            </p>
            <div className="flex flex-wrap gap-2 justify-center">
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl text-white text-sm font-bold"
                style={{ background: '#0284c7' }}
                onClick={() => window.location.reload()}
              >
                Refresh page
              </button>
              <button
                type="button"
                className="px-5 py-2.5 rounded-xl text-sm font-bold border"
                style={{ borderColor: '#e2e8f0', color: '#475569' }}
                onClick={() => window.location.assign('/')}
              >
                Go to home
              </button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
