import { describe, it, expect } from 'vitest'
import { consultasDeTexto, unirOrdenadas } from './useInvestigar'

const f = { fuente: '2', q: '', terminos: [], estados: [], orden: 'valor', dir: 'desc', pagina: 1 }

describe('consultasDeTexto', () => {
  it('sin texto, una sola consulta y sin índice', () => {
    const c = consultasDeTexto(f, {})
    expect(c).toHaveLength(1)
    expect(c[0].q).toBeUndefined()
  })
  it('con texto usa el índice, y cada escritura excluye las anteriores', () => {
    const c = consultasDeTexto({ ...f, q: 'puente chirajara' }, {})
    expect(c[0].q).toBe('puente chirajara')
    const excluidas = (x) => x.where.split("coalesce(proveedor_adjudicado, '')").length - 1
    expect(excluidas(c[0])).toBe(0)
    expect(c.length).toBeGreaterThan(1)
    c.slice(1).forEach((x, i) => expect(excluidas(x)).toBe(i + 1))
  })
  it('con otras formas de decirlo, una sola condición', () => {
    expect(consultasDeTexto({ ...f, q: 'arreglo de calles', terminos: ['pavimentación'] }, { department: 'Atlántico' })).toHaveLength(1)
  })
})

describe('unirOrdenadas', () => {
  const filas = [[{ id: 'a', v: '900' }, { id: 'b', v: '20' }], [{ id: 'c', v: '1000' }, { id: 'd' }]]
  it('ordena por número y deja lo vacío al final', () => {
    expect(unirOrdenadas(filas, 'v', 'id', 'desc').map((x) => x.id)).toEqual(['c', 'a', 'b', 'd'])
    expect(unirOrdenadas(filas, 'v', 'id', 'asc').map((x) => x.id)).toEqual(['b', 'a', 'c', 'd'])
  })
})
