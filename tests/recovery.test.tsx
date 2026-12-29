// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { BattlefieldBoundary, GraphicsFallback } from '../src/game/BattlefieldBoundary'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function Crash({ boom }: { boom: boolean }) {
  if (boom) throw new Error('Texture failed to load')
  return <div>Courtyard ready</div>
}

test('BattlefieldBoundary catches render failures and retries cleanly', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const onMenu = vi.fn()
  const onRetry = vi.fn()
  const { rerender } = render(
    <BattlefieldBoundary onReturnToMenu={onMenu} onRetry={onRetry}>
      <Crash boom={true}/>
    </BattlefieldBoundary>
  )
  expect(screen.getByRole('alert').textContent).toContain('3D battlefield unavailable')
  expect(screen.getByText('Texture failed to load')).toBeTruthy()
  rerender(
    <BattlefieldBoundary onReturnToMenu={onMenu} onRetry={onRetry}>
      <Crash boom={false}/>
    </BattlefieldBoundary>
  )
  fireEvent.click(screen.getByRole('button', { name: 'Retry renderer' }))
  expect(onRetry).toHaveBeenCalledOnce()
  expect(screen.getByText('Courtyard ready')).toBeTruthy()
})

test('GraphicsFallback offers 2D recovery, graphics help, and the main menu', () => {
  const onMenu = vi.fn()
  const onUse2D = vi.fn()
  render(<GraphicsFallback title="WebGL unavailable" message="No GPU context" onReturnToMenu={onMenu} onUse2D={onUse2D}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Continue in 2D' }))
  expect(onUse2D).toHaveBeenCalledOnce()
  expect(screen.getByRole('link', { name: 'How to fix graphics errors' }).getAttribute('href')).toBe('/graphics-help.html')
  fireEvent.click(screen.getByRole('button', { name: 'Main menu' }))
  expect(onMenu).toHaveBeenCalledOnce()
})
