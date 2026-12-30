import { describe, it, expect, vi } from 'vitest'
import { conReintentos, errorHttp, ESPERAS_MS } from '../../scripts/consultar.mjs'

const opciones = { esperas: [0, 0], avisar: () => {} }

describe('reintentos de los cálculos diarios', () => {
  it('repite un 503 y un corte de conexión hasta que responde', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(errorHttp(503, 'Service unavailable'))
      .mockRejectedValueOnce(new Error('fetch failed'))
      .mockResolvedValue('ok')
    expect(await conReintentos(fn, opciones)).toBe('ok')
    expect(fn).toHaveBeenCalledTimes(3)
  })
  it('no repite una consulta mal escrita, y se rinde al agotar las esperas', async () => {
    const mala = vi.fn().mockRejectedValue(errorHttp(400, 'no such column'))
    await expect(conReintentos(mala, opciones)).rejects.toThrow('HTTP 400')
    expect(mala).toHaveBeenCalledTimes(1)
    const caida = vi.fn().mockRejectedValue(errorHttp(500, ''))
    await expect(conReintentos(caida, opciones)).rejects.toThrow('HTTP 500')
    expect(caida).toHaveBeenCalledTimes(3)
  })
  it('espera varios minutos, no 18 segundos', () => {
    expect(ESPERAS_MS.reduce((a, b) => a + b)).toBeGreaterThan(5 * 60_000)
  })
})
