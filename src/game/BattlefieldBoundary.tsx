import { Component, type ErrorInfo, type ReactNode } from 'react'

interface BoundaryProps {
  children: ReactNode
  onReturnToMenu: () => void
  onRetry?: () => void
  onUse2D?: () => void
}

interface BoundaryState {
  error: Error | null
}

export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!canvas.getContext('webgl2')
  } catch {
    return false
  }
}

export function GraphicsFallback({
  title,
  message,
  detail,
  onRetry,
  onUse2D,
  onReturnToMenu,
}: {
  title: string
  message: string
  detail?: string
  onRetry?: () => void
  onUse2D?: () => void
  onReturnToMenu: () => void
}) {
  return <div className="loading" role="alert">
    <div className="modal" style={{ position: 'relative', display: 'block' }}>
      <div className="ornament"><i/></div>
      <h2>{title}</h2>
      <p>{message}</p>
      {detail && <p style={{ fontSize: 13, opacity: 0.72, wordBreak: 'break-word' }}>{detail}</p>}
      {onRetry && <button className="gold mt-4" onClick={onRetry}>Retry renderer</button>}
      {onUse2D && <button className="steel mt-3" onClick={onUse2D}>Continue in 2D</button>}
      <a className="steel mt-3" style={{ display: 'block', textAlign: 'center', padding: 12 }} href={`${import.meta.env.BASE_URL}graphics-help.html`} target="_blank" rel="noopener noreferrer">How to fix graphics errors</a>
      <button className="steel mt-3" onClick={onReturnToMenu}>Main menu</button>
    </div>
  </div>
}

export class BattlefieldBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Battlefield render failure:', error, info.componentStack)
  }

  private retry = () => {
    this.setState({ error: null })
    this.props.onRetry?.()
  }

  render() {
    if (this.state.error) {
      return <GraphicsFallback
        title="3D battlefield unavailable"
        message="A graphics or asset loading error prevented the courtyard from rendering. Your match state is preserved."
        detail={this.state.error.message}
        onRetry={this.retry}
        onUse2D={this.props.onUse2D}
        onReturnToMenu={this.props.onReturnToMenu}
      />
    }
    return this.props.children
  }
}
