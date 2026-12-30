import { useState } from 'react'
import { Link } from 'react-router-dom'
import { QueryState } from '../ui/QueryState'
import { DataTable } from '../ui/DataTable'
import { Methodology } from '../ui/Methodology'
import { Modulo, Cifra, FilaPais, VecesElPais } from '../ui/Tarjetas'
import { DetalleDesplegable, FilasDetalle } from '../ui/TarjetasRanking'
import { FraseControl } from './PiezasAlerta'
import { Selector } from '../ui/Selector'
import { useFilters } from '../../context/FiltersContext'
import {
  useCalidadDatos, UMBRAL_CONTRATOS, METRICAS, ERRORES, INCOMPLETOS,
} from '../../hooks/useCalidadDatos'
import { formatPct } from '../../lib/formatters'

// Índice de calidad del registro por entidad.
//
// Es el corazón de esta sección: convierte una queja técnica en rendición de
// cuentas con nombre propio. Cuatro decisiones lo hacen defendible:
//
// 1. Mide TASAS, no conteos. Un ranking por número de errores solo mostraría a
//    quienes más contratan: las entidades grandes tienen tasas bajísimas.
// 2. Separa errores de información incompleta. Son 19.181 casos frente a
//    1.429.084 — juntos, el primero desaparecería.
// 3. Exige un mínimo de contratos, para no señalar a una alcaldía pequeña por
//    un error entre tres registros.
// 4. Muestra los dos extremos. Reconocer a quien registra bien es tan útil como
//    señalar a quien no, y evita que la sección se lea como una lista negra.

// Cada conteo es un enlace a los contratos que lo componen: la pestaña de ese
// defecto, filtrada por la entidad. Sin esto la tabla afirma "264 contratos sin
// contratista" y deja al lector sin forma de comprobarlo, que es justo lo que
// esta plataforma le reprocha a las cifras oficiales.
function conteoDefecto(defecto, fila) {
  const n = fila[defecto.campo]
  if (!defecto.pestana) return <span className="font-semibold">{n.toLocaleString('es-CO')}</span>
  const destino = `/errores?t=${defecto.pestana}&entidad=${encodeURIComponent(fila.entidad)}`
  // Subrayado permanente, no solo al pasar el cursor: sin él las cifras no
  // se leen como enlaces y nadie descubre que llevan a los casos.
  return (
    <Link
      to={destino}
      className="text-primary font-semibold underline underline-offset-2
                 decoration-primary/40 hover:decoration-primary"
    >
      {n.toLocaleString('es-CO')}
    </Link>
  )
}

// El desglose del grupo que se está midiendo: todos sus defectos con casos, de
// mayor a menor. Antes había cuatro columnas fijas y el total contaba ocho
// defectos más dos: ICBF Tolima salía con 167 errores y columnas que sumaban 3,
// porque 164 eran "sin pago ni pendiente", que no tenía columna.
function columnaDesglose(grupo) {
  const defectos = Object.values(grupo)
  return {
    key: 'desglose',
    header: 'Desglose',
    render: (fila) => {
      const conCasos = defectos.filter((d) => fila[d.campo] > 0).sort((a, b) => fila[b.campo] - fila[a.campo])
      if (!conCasos.length) return <span className="text-textSecondary">Ninguno</span>
      return (
        <ul className="text-nota leading-snug space-y-0.5 min-w-[11rem]">
          {conCasos.map((d) => (
            <li key={d.campo}>
              {d.corto}: {conteoDefecto(d, fila)}
            </li>
          ))}
        </ul>
      )
    },
  }
}

// A dónde lleva el nombre de una entidad.
//
// Filtrar y quedarse en el índice no sirve: la tabla se reduce a una sola fila
// que ya se estaba viendo. Hay que saltar a los casos. Y se elige la pestaña
// donde esa entidad tiene más contratos, porque mandarla siempre a la misma
// aterrizaría en una lista vacía cuando su problema es otro.
// El color se decide contra la referencia nacional, no con umbrales
// inventados: lo que dice algo es estar muy por encima del resto.
function tonoRelativo(valor, referencia) {
  if (valor === 0) return 'text-success font-bold'
  const veces = referencia ? valor / referencia : 0
  if (veces >= 10) return 'text-danger font-bold'
  if (veces >= 3) return 'text-warning font-medium'
  return 'text-textPrimary'
}

function columnaTasa({ clave, conteo, encabezado, refValor, destacada }) {
  return {
    key: clave,
    header: encabezado,
    className: 'text-right tabular-nums',
    render: (fila) => (
      <div>
        <div
          className={
            destacada ? tonoRelativo(fila[clave], refValor) : 'text-textSecondary'
          }
        >
          {formatPct(fila[clave], 2)}
        </div>
        <div className="text-micro text-textSecondary">
          {fila[conteo].toLocaleString('es-CO')} de {fila.total.toLocaleString('es-CO')}
        </div>
      </div>
    ),
  }
}

export function IndiceCalidad() {
  const { filters } = useFilters()
  const [extremo, setExtremo] = useState('peor')
  const [metrica, setMetrica] = useState('errores')
  const query = useCalidadDatos(filters, extremo, metrica)

  const referencia = query.data?.referencia
  const midiendoErrores = metrica === 'errores'

  const colErrores = (destacada) =>
    columnaTasa({
      clave: 'tasaErrores',
      conteo: 'errores',
      encabezado: 'Errores',
      refValor: referencia?.tasaErrores,
      destacada,
    })
  const colIncompletos = (destacada) =>
    columnaTasa({
      clave: 'tasaIncompletos',
      conteo: 'incompletos',
      encabezado: 'Info. incompleta',
      refValor: referencia?.tasaIncompletos,
      destacada,
    })

  // La métrica elegida va primero y con color; la otra queda como contexto.
  const columnasTasa = midiendoErrores
    ? [colErrores(true), colIncompletos(false)]
    : [colIncompletos(true), colErrores(false)]

  const lugar = filters.city || filters.department || null
  const enLugar = lugar ? `en ${lugar}` : 'en el país'

  // Tarjeta del teléfono: la tasa por la que se ordena, comparada con el
  // promedio del lugar. Los errores son tasas diminutas (0,2%): una barra de 0
  // a 100 no se vería, así que van en cifra con «N veces el promedio». La
  // información incompleta sí se ve en barra.
  const tarjeta = (r) => {
    const grupo = midiendoErrores ? ERRORES : INCOMPLETOS
    const defectos = Object.values(grupo).filter((d) => r[d.campo] > 0).sort((a, b) => r[b.campo] - r[a.campo])
    return (
      <div>
        {midiendoErrores ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="m-0">
              <span className="text-titulo-2 font-extrabold text-danger tabular-nums">{formatPct(r.tasaErrores, 2)}</span>
              <span className="ml-1.5 text-cuerpo">con errores</span>
            </p>
            <VecesElPais valor={r.tasaErrores} pais={referencia?.tasaErrores} contra="el promedio" />
          </div>
        ) : (
          <FilaPais
            etiqueta="Información incompleta"
            detalle={`${r.incompletos.toLocaleString('es-CO')} de ${r.total.toLocaleString('es-CO')}`}
            valor={r.tasaIncompletos}
            pais={referencia?.tasaIncompletos}
            rotulo="Promedio"
            tono="warning"
          />
        )}
        <p className="m-0 mt-1.5 text-nota text-textSecondary">
          {midiendoErrores
            ? <><b className="font-semibold text-textPrimary">{r.errores.toLocaleString('es-CO')}</b> de {r.total.toLocaleString('es-CO')} contratos · información incompleta {formatPct(r.tasaIncompletos, 1)}</>
            : <>Errores {formatPct(r.tasaErrores, 2)} ({r.errores.toLocaleString('es-CO')})</>}
        </p>
        {defectos.length > 0 && (
          <DetalleDesplegable>
            {() => (
              <FilasDetalle filas={defectos.map((d) => [d.corto, conteoDefecto(d, r)])} />
            )}
          </DetalleDesplegable>
        )}
      </div>
    )
  }

  const columns = [
    { key: 'rank', header: '#', className: 'text-textSecondary tabular-nums', render: (r) => r._rank },
    {
      key: 'entidad',
      header: 'Entidad',
      render: (r) => (
        <div className="max-w-[280px]">
          {/* Al perfil de la entidad. Antes filtraba la sección por ella, lo
              que obligaba a recorrer pestañas sueltas para armarse una idea;
              el perfil presenta lo mismo con su contexto. */}
          <Link
            to={`/entidad/${encodeURIComponent(r.entidad)}`}
            className="font-semibold enlace-perfil enlace-visible"
          >
            {r.entidad}
          </Link>
          <div className="text-nota text-textSecondary">NIT: {r.nit}</div>
        </div>
      ),
    },
    ...columnasTasa,
    columnaDesglose(midiendoErrores ? ERRORES : INCOMPLETOS),
  ]

  return (
    <div>
      <Modulo
        pregunta={`¿Qué entidades ${enLugar} registran ${extremo === 'peor' ? 'peor' : 'mejor'} sus contratos en SECOP?`}
        tono="danger"
        icono="alerta"
      >
        {query.isLoading ? <div className="h-9 w-48 bg-border/60 animate-pulse rounded" /> : referencia && (
          <>
            <p className="m-0 text-cuerpo">Son dos problemas distintos y se miden aparte. En promedio, {enLugar}:</p>
            <div className="mt-3 grid grid-cols-2 gap-4">
              <div>
                <Cifra tono="danger">{formatPct(referencia.tasaErrores, 2)}</Cifra>
                <p className="m-0 mt-1.5 text-nota">
                  tiene <b className="font-bold">errores</b>: el dato se contradice ({referencia.errores.toLocaleString('es-CO')} contratos)
                </p>
              </div>
              <div>
                <Cifra tono="warning">{formatPct(referencia.tasaIncompletos, 1)}</Cifra>
                <p className="m-0 mt-1.5 text-nota">
                  tiene <b className="font-bold">información incompleta</b>: el registro no se terminó ({referencia.incompletos.toLocaleString('es-CO')})
                </p>
              </div>
            </div>
            <p className="m-0 mt-3 text-nota text-textSecondary">
              Lo que llama la atención no es tener defectos, sino estar muy por encima del promedio.
            </p>
          </>
        )}
      </Modulo>

      <FraseControl className="mt-4">
        <span>Las de</span>
        <Selector id="cal-extremo" etiqueta="Mostrar" value={extremo} onChange={setExtremo}
          opciones={[['peor', 'peor registro'], ['mejor', 'mejor registro']]} />
        <span>por</span>
        <Selector id="cal-metrica" etiqueta="Ordenar por" value={metrica} onChange={setMetrica}
          opciones={Object.entries(METRICAS).map(([v, m]) => [v, m.label.toLowerCase()])} />
      </FraseControl>

      <Methodology>
        Mide <strong>tasas y no conteos</strong>. Un ranking por número de errores solo
        mostraría a quienes más contratan: las entidades grandes acumulan muchos casos
        con tasas bajísimas. Aquí cuenta la proporción sobre lo que cada una registra.
        Solo entran entidades con <strong>{UMBRAL_CONTRATOS} contratos o más</strong>; sin
        ese piso el ranking lo coparían entidades con tres contratos y un error, al 33%.
        <br />
        <br />
        <strong>Errores</strong> reúne ocho contradicciones objetivas, verificables sin
        interpretar nada: contratista sin identificación, fecha de fin anterior a la de
        inicio, valor en $0 pese a tener presupuesto comprometido, pagos por encima del
        valor del contrato, contratos que arrancaron y no reportan ni pago ni saldo
        pendiente, valores imposibles para un solo contrato, más de diez años añadidos al
        plazo, y pagos sobre un contrato en $0.{' '}
        <strong>
          Pulsa cualquier conteo para ver los contratos concretos de esa entidad.
        </strong>
        <br />
        <br />
        <strong>Información incompleta</strong> reúne dos registros que nadie terminó:
        contratos marcados "Cerrado" que no reportan ningún pago —imposible en la
        práctica— y contratos vencidos hace más de un año que siguen figurando "en
        ejecución". Van aparte porque no son lo mismo: no mantener un registro al día no
        es haberlo escrito mal de entrada. Y porque las dos tasas no van de la mano — hay
        entidades con 96% de información incompleta y 0,00% de errores.
        <br />
        <br />
        Un contrato cuenta <strong>una sola vez</strong> dentro de cada grupo aunque
        acumule varios defectos, para que la tasa no pueda pasar del 100%. En el
        desglose, en cambio, aparece en cada defecto que tenga: por eso puede sumar algo
        más que el total.
        <br />
        <br />
        <strong>Falta un defecto que sí tiene pestaña propia:</strong> los valores
        implausibles (×100, ×1.000) no entran en el índice porque detectarlos exige
        cruzar con el dataset de Procesos, y eso no se puede agregar por entidad en una
        sola consulta. Es una limitación técnica, no una decisión metodológica.
        <br />
        <br />
        <strong>Todo lo subrayado lleva a más información:</strong> el nombre de una
        entidad abre su perfil y cada conteo del desglose, esos contratos.
        <br />
        <br />
        <strong>Esto no mide corrupción, mide calidad del registro.</strong> Son cosas
        distintas y confundirlas sería injusto: una entidad puede registrar impecablemente
        y contratar mal, o al revés. Lo que sí muestra es cuánta información pública queda
        inservible para el escrutinio ciudadano. Mostramos los dos extremos a propósito:
        reconocer a quien registra bien es tan útil como señalar a quien no.
      </Methodology>

      <div className="mt-4">
        <QueryState query={query} empty="Sin entidades que superen el mínimo de contratos.">
          {(data) =>
            data.entidades.length === 0 ? (
              <p className="text-lectura text-textSecondary py-8">
                Ninguna entidad alcanza los {UMBRAL_CONTRATOS} contratos con estos filtros.
                Prueba sin filtro geográfico o con un departamento más grande.
              </p>
            ) : (
              <DataTable
                columns={columns}
                rows={data.entidades.map((e, i) => ({ ...e, _rank: i + 1 }))}
                keyField="_rank"
                cuerpoTarjeta={tarjeta}
              />
            )
          }
        </QueryState>
      </div>
    </div>
  )
}
