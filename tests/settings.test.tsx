// @vitest-environment jsdom
import { render, fireEvent, screen, cleanup } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { Settings } from '../src/screens/Settings'
import { useOptions, defaults } from '../src/store/settings'
import { Records } from '../src/screens/Records'
import { initialConfig, start, useMatch } from '../src/store/match'

vi.hoisted(() => {
  const entries = new Map<string,string>()
  vi.stubGlobal('localStorage', {
    getItem: (key:string) => entries.get(key) ?? null,
    setItem: (key:string,value:string) => entries.set(key,value),
    removeItem: (key:string) => entries.delete(key),
  })
})
afterEach(()=>{ cleanup(); useOptions.getState().update(defaults) })

test('graphics choices apply their preset and custom shadow and resolution values',()=>{
  render(<Settings/>)
  fireEvent.click(screen.getByText('Graphics'))
  const graphics = screen.getByRole('combobox',{name:'Quality'})
  fireEvent.change(graphics,{target:{value:'low'}})
  expect(useOptions.getState().resolution).toBe(.8)
  fireEvent.change(graphics,{target:{value:'custom'}})
  fireEvent.change(screen.getByRole('combobox',{name:'Shadow quality'}),{target:{value:'high'}})
  fireEvent.change(screen.getByRole('slider'),{target:{value:'1.25'}})
  expect(useOptions.getState()).toMatchObject({graphics:'custom',shadows:'high',resolution:1.25})
  fireEvent.click(screen.getByText('Restore defaults'))
  expect(useOptions.getState().graphics).toBe('medium')
})

test('muting, fast mode, reduced motion, display mode and minimap are independent',()=>{
  render(<Settings/>)
  expect(useOptions.getState().pieceStyle).toBe('living')
  fireEvent.change(screen.getByRole('combobox',{name:'Display mode'}),{target:{value:'classic'}})
  fireEvent.click(screen.getByLabelText('2D board minimap'))
  fireEvent.click(screen.getByLabelText('Hover piece names'))
  fireEvent.click(screen.getByLabelText('Fast play'))
  fireEvent.click(screen.getByLabelText('Reduced motion'))
  fireEvent.click(screen.getByText('Audio'))
  fireEvent.click(screen.getByLabelText('Mute all'))
  expect(useOptions.getState()).toMatchObject({muted:true,fast:true,reduced:true,pieceStyle:'classic',showMinimap:true,showHoverName:false})
})

test('existing Cinematic preferences switch to Warriors and keep other settings', async () => {
  localStorage.setItem('kings.preferences.v1', JSON.stringify({
    version: 0,
    state: { pieceStyle: 'cinematic', showMinimap: true, master: .25 },
  }))
  await useOptions.persist.rehydrate()
  expect(useOptions.getState()).toMatchObject({ pieceStyle: 'hybrid', showMinimap: true, master: .25 })
})

test('invalid import leaves the game intact and valid PGN restores the move list',()=>{
  start(initialConfig)
  const close = vi.fn()
  render(<Records close={close}/>)
  const field = screen.getByLabelText('Game data')
  const submit = screen.getByText('Replace game from PGN')
  fireEvent.change(field,{target:{value:'1. e5'}})
  fireEvent.click(submit)
  expect(close).not.toHaveBeenCalled()
  expect(useMatch.getState().history).toHaveLength(0)
  fireEvent.change(field,{target:{value:'1. e4 c5 2. Nf3'}})
  fireEvent.click(submit)
  expect(close).toHaveBeenCalledOnce()
  expect(useMatch.getState().history.at(-1)?.san).toBe('Nf3')
})
