import { describe, it, expect, vi, afterEach } from 'vitest'
import { socrataBusqueda } from './socrataClient'

// datos.gov.co a veces tarda más de un minuto: la búsqueda no espera tanto.
describe('socrataBusqueda con tiempo máximo', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('abandona la consulta que no responde a tiempo', async () => {
    vi.stubGlobal('fetch', (_url, opciones) => new Promise((_, rechazar) => {
      opciones.signal.addEventListener('abort', () => rechazar(opciones.signal.reason))
    }))
    await expect(socrataBusqueda('ds', { q: 'x', tiempoMaximo: 50 })).rejects.toThrow('no respondió')
  })

  it('sin tiempo máximo, no pone tope', async () => {
    const fetch = vi.fn(async () => ({ ok: true, json: async () => [] }))
    vi.stubGlobal('fetch', fetch)
    await socrataBusqueda('ds', { q: 'x' })
    expect(fetch.mock.calls[0][1].signal).toBeUndefined()
  })
})

describe('errores pasajeros de datos.gov.co', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

  it('reintenta un 503 y devuelve la respuesta buena', async () => {
    vi.useFakeTimers()
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => 'ocupado' })
      .mockResolvedValueOnce({ ok: true, json: async () => [{ n: 1 }] })
    vi.stubGlobal('fetch', fetch)
    const p = socrataBusqueda('ds', { q: 'x' })
    await vi.runAllTimersAsync()
    await expect(p).resolves.toEqual([{ n: 1 }])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('no reintenta un error de la consulta (400)', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status: 400, text: async () => 'mal' })
    vi.stubGlobal('fetch', fetch)
    await expect(socrataBusqueda('ds', { q: 'x' })).rejects.toThrow('400')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
