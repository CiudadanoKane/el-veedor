import { describe, it, expect } from 'vitest'
import {
  valorCoherenteConElPresupuestoSecop1,
  esc, soloContratosValidos, cuantiaPosibleSecop2, rangoNumerico, rangoFecha, whereFromFilters,
  moraConditions, moraConditionsSecop1, cuantiaPosibleSecop1,
  soloContratosValidosSecop1, contratosListablesSecop1, condicionEstadoSecop1,
  haceDias,
} from './soql.js'
import { condicionVencido, condicionVigente, tasaVencidos } from './panoramaGeoQueries.js'

// El 2 nov 2026 la portada sumaba $25,6 billones de registros de prueba y $139,7
// billones de un convenio de cofinanciación repetido en cuatro filas.
describe('soloContratosValidosSecop1', () => {
  it('saca los registros de prueba y el convenio del Metro', () => {
    expect(soloContratosValidosSecop1()).toContain(`nombre_entidad != 'No Definido'`)
    expect(soloContratosValidosSecop1()).toContain('22-22-40040-12277957')
  })

  it('el convenio se sigue pudiendo encontrar en una lista', () => {
    expect(contratosListablesSecop1()).toContain(`nombre_entidad != 'No Definido'`)
    expect(contratosListablesSecop1()).not.toContain('22-22-40040-12277957')
  })

  it('la mora y el estado elegido en el Buscador heredan la limpieza', () => {
    expect(moraConditionsSecop1()).toContain(soloContratosValidosSecop1())
    expect(condicionEstadoSecop1(['Celebrado'])).toContain(`nombre_entidad != 'No Definido'`)
  })
})

// Las condiciones de mora no pasan por soloContratosValidos(), así que no
// heredan su guardia: hay que ponérselo a mano, y se olvidó. En oct 2026 cinco
// contratos vencidos con cuantía imposible hacían que la portada mostrara
// $20.063 billones "en riesgo", el 2.241% del valor comprometido —que sí los
// excluía—. Cifra real: $48,6 billones, 5,5%.
describe('moraConditions', () => {
  it('incluye el guardia de cuantías imposibles, como el denominador', () => {
    expect(moraConditions()).toContain(cuantiaPosibleSecop2())
  })

  it('la versión de SECOP I también lo incluye', () => {
    expect(moraConditionsSecop1()).toContain(cuantiaPosibleSecop1())
  })
})

// Estas pruebas no buscan cobertura: cubren el sitio donde un error se publica
// como cifra y nadie lo nota. `soloContratosValidos()` es el filtro que heredan
// TODOS los agregados de SECOP II, así que un fallo aquí no rompe una vista:
// las rompe todas a la vez, en silencio y con una cifra creíble.

describe('soloContratosValidos', () => {
  it('excluye los estados que no son contratación real', () => {
    const w = soloContratosValidos()
    for (const estado of ['Borrador', 'Cancelado', 'enviado Proveedor', 'En aprobación']) {
      expect(w).toContain(`'${estado}'`)
    }
    expect(w).toContain('estado_contrato NOT IN')
  })

  // El 31/7/2026, 33 registros con valores absurdos (7,7 × 10^20 pesos) entraron
  // en SECOP y rompieron TODAS las cifras a la vez: "Valor contratado" pasó de
  // $1.035 B a $768.424.235 B y los rankings nombraron al contratista y a la
  // entidad equivocados. El guardia existía en este mismo archivo pero estaba
  // definido y SIN USAR. Esta prueba es para que no vuelva a soltarse.
  it('incluye el guardia de cuantías imposibles', () => {
    expect(soloContratosValidos()).toContain(cuantiaPosibleSecop2())
  })

  it('deja pasar los contratos sin valor registrado', () => {
    // `valor_del_contrato IS NULL` tiene que seguir dentro del universo: hay
    // contratos legítimos sin cuantía, y excluirlos sesgaría los conteos.
    expect(cuantiaPosibleSecop2()).toContain('IS NULL')
  })
})

describe('esc', () => {
  // Lo que entra aquí puede venir de la URL o de la interpretación con IA, así
  // que es el punto donde se evita que un apóstrofo cierre la cadena SoQL.
  it('duplica las comillas simples', () => {
    expect(esc("O'Higgins")).toBe("O''Higgins")
  })

  it('neutraliza un intento de romper la cadena', () => {
    const malicioso = "x' OR 1=1 --"
    expect(esc(malicioso)).toBe("x'' OR 1=1 --")
    expect(esc(malicioso).split("''").length - 1).toBe(1)
  })
})

describe('rangoNumerico', () => {
  it('acepta números y arma las dos cotas', () => {
    expect(rangoNumerico('v', 100, 500)).toEqual(['v >= 100', 'v <= 500'])
  })

  // El texto libre —de la URL o de la IA— nunca debe llegar crudo al SoQL.
  it('descarta lo que no es número', () => {
    expect(rangoNumerico('v', "1; DROP", 'abc')).toEqual([])
    expect(rangoNumerico('v', '', null)).toEqual([])
  })
})

describe('rangoFecha', () => {
  it('solo acepta YYYY-MM-DD estricto', () => {
    expect(rangoFecha('f', '2024-01-01', '2024-12-31')).toHaveLength(2)
    expect(rangoFecha('f', '2024-1-1', 'ayer')).toEqual([])
    expect(rangoFecha('f', "2024-01-01' OR '1'='1", '')).toEqual([])
  })
})

describe('whereFromFilters', () => {
  it('escapa los valores del ámbito', () => {
    const partes = whereFromFilters({ city: "Villa D'Leyva" })
    expect(partes[0]).toBe("ciudad = 'Villa D''Leyva'")
  })

  it('omite los filtros vacíos', () => {
    expect(whereFromFilters({ department: '', city: null })).toEqual([])
  })
})

describe('valorCoherenteConElPresupuestoSecop1', () => {
  it('compara el contrato con el presupuesto del proceso por potencias de diez', () => {
    const c = valorCoherenteConElPresupuestoSecop1()
    expect(c.startsWith('NOT (cuantia_proceso > 0 AND cuantia_contrato > 0')).toBe(true)
    expect(c).toContain('abs(cuantia_contrato / cuantia_proceso - 1000) < 0.001')
  })
})

describe('contratos abiertos', () => {
  it('un contrato modificado o cedido también puede estar vencido; uno suspendido no', () => {
    const estado = moraConditions().find((c) => c.includes('estado_contrato'))
    for (const e of ['En ejecución', 'Modificado', 'cedido']) expect(estado).toContain(`'${e}'`)
    expect(estado).not.toContain('Suspendido')
  })

  it('lo que terminó hace menos de 30 días no está vencido, y sí cuenta en la base de la tasa', () => {
    const corte = haceDias(30)
    expect(moraConditions()).toContain(`fecha_de_fin_del_contrato < '${corte}'`)
    expect(moraConditionsSecop1()).toContain(`fecha_fin_ejec_contrato < '${corte}'`)
    expect(condicionVencido('X')).toContain(`fecha_de_fin_del_contrato < '${corte}'`)
    expect(condicionVigente('X')).toBe(`X AND fecha_de_fin_del_contrato >= '${corte}'`)
    expect(tasaVencidos({ vencidos: 1, vigentes: 3 })).toBe(25)
  })

  it('un crédito con un banco no cuenta como contrato vencido', () => {
    expect(moraConditions().join(' ')).toContain("tipo_de_contrato = 'Operaciones de Crédito Público'")
    expect(moraConditionsSecop1().join(' ')).toContain("tipo_de_contrato != 'Crédito'")
  })
})
