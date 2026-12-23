import { useLayoutEffect, useRef, useState } from 'react'
import { ContractDetail } from '../ui/ContractDetail'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { useColumnasInvestigar } from '../../hooks/useColumnasInvestigar'
import {
  COLUMNAS, ORDEN_COLUMNAS, POR_DEFECTO, alternarColumna, alternarFija, enMillones, enOrden,
} from '../../lib/columnasInvestigar'
import { etiquetaEstado, etiquetaModalidad, etiquetaTipo } from '../../lib/catalogos'
import { formatFechaCorta } from '../../lib/formatters'
import { limpiarNombre, limpiarTexto } from '../../lib/textoVisible'
import { Hoja, BotonHoja } from './Hoja'

// La tabla de Investigar en teléfono y tablet, como una base de datos: una
// fila por contrato, un dato por columna, encabezado siempre a la vista y
// una columna que se puede fijar. Es la ÚNICA pieza del sitio que se desliza de
// lado (lo eligió el dueño en dic 2026, tras probar prototipos): el resto de la
// página queda quieto. Al abrir, las tres columnas
// caben sin deslizar.
//
// El encabezado abre un menú (ordenar, fijar, quitar); el renglón, la ficha.

// «28 oct» y debajo «2026»: aprovecha el segundo renglón y la columna queda
// angosta y el espacio es para los nombres.
function fechaEnDos(fecha) {
  const [dia, mes, anio] = formatFechaCorta(fecha).split('\u00a0')
  return anio ? <>{dia}{'\u00a0'}{mes}<br /><span className="text-textSecondary">{anio}</span></> : dia
}

const CELDA = {
  contratista: (r) => limpiarNombre(r.contractorName) || r.contractorId,
  valor: (r) => enMillones(r.contractValue),
  firma: (r) => fechaEnDos(r.signDate),
  entidad: (r) => limpiarNombre(r.entityName),
  objeto: (r) => limpiarTexto(r.description),
  tipo: (r) => etiquetaTipo(r.contractType),
  modalidad: (r) => etiquetaModalidad(r.modality),
  estado: (r) => etiquetaEstado(r.status),
  termina: (r) => fechaEnDos(r.endDate),
}
const ANCHO_NOTA = 200
// Hasta dos renglones por celda: con uno se cortaban casi todos los nombres. Las
// cifras y las fechas nunca se parten.
const DOS_RENGLONES = 'line-clamp-2 leading-[1.3] [overflow-wrap:anywhere]'

export function PanelColumnas({ onCerrar }) {
  const [e, elegir] = useColumnasInvestigar()
  return (
    <Hoja
      titulo="Columnas"
      onCerrar={onCerrar}
      pie={<>
        <BotonHoja onClick={() => elegir(POR_DEFECTO)}>Restablecer</BotonHoja>
        <BotonHoja principal onClick={onCerrar}>Listo</BotonHoja>
      </>}
    >
      <p className="m-0 pt-3 pb-1 text-nota text-textSecondary">Marca las que quieres ver. Solo una puede quedar fija al deslizar.</p>
      <ul className="m-0 list-none divide-y divide-border p-0">
        {ORDEN_COLUMNAS.map((k) => {
          const puesta = e.cols.includes(k)
          const fija = e.fija === k
          return (
            <li key={k} className="flex items-center gap-3">
              <label className="flex min-h-11 flex-1 items-center gap-3 text-cuerpo">
                <input
                  type="checkbox"
                  checked={puesta}
                  disabled={puesta && e.cols.length === 1}
                  onChange={() => elegir(alternarColumna(e, k))}
                  className="h-5 w-5 accent-[rgb(var(--c-primary))]"
                />
                {COLUMNAS[k].nombre}
              </label>
              {puesta && (
                <button
                  type="button"
                  onClick={() => elegir(alternarFija(e, k))}
                  aria-pressed={fija}
                  aria-label={`${fija ? 'Soltar' : 'Fijar'} ${COLUMNAS[k].nombre}`}
                  className="min-h-11 text-nota font-semibold text-primary"
                >
                  <span className={fija ? 'rounded-full bg-primary/10 px-3 py-1.5' : 'px-3'}>{fija ? 'Fija ×' : 'Fijar'}</span>
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </Hoja>
  )
}

function MenuColumna({ k, orden, ordenarPor, onCerrar, onColumnas }) {
  const [e, elegir] = useColumnasInvestigar()
  const c = COLUMNAS[k]
  const opcion = 'flex min-h-12 w-full items-center justify-between text-left text-cuerpo disabled:opacity-40'
  const hacer = (accion) => () => { accion(); onCerrar() }
  return (
    <Hoja titulo={c.nombre} onCerrar={onCerrar}>
      <div className="divide-y divide-border pb-4">
        {ordenarPor && c.orden && ['desc', 'asc'].map((dir, i) => {
          const activo = orden?.campo === c.orden && orden.dir === dir
          return (
            <button key={dir} type="button" className={`${opcion} ${activo ? 'font-semibold text-primary' : ''}`} onClick={hacer(() => ordenarPor(c.orden, dir))}>
              {c.opciones[i]} {activo && <span aria-label="Orden actual">✓</span>}
            </button>
          )
        })}
        <button type="button" className={opcion} onClick={hacer(() => elegir(alternarFija(e, k)))}>
          {e.fija === k ? 'Soltar columna' : 'Fijar columna a la izquierda'}
        </button>
        <button type="button" className={opcion} disabled={e.cols.length === 1} onClick={hacer(() => elegir(alternarColumna(e, k)))}>
          Quitar columna
        </button>
        <button type="button" className={opcion} onClick={onColumnas}>Elegir columnas…</button>
      </div>
    </Hoja>
  )
}

function Ficha({ filas, i, desde, numerar, abrir }) {
  const r = filas[i]
  return (
    <Hoja
      titulo={numerar ? `Contrato ${(desde + i).toLocaleString('es-CO')}` : `Contrato ${i + 1} de ${filas.length}`}
      onCerrar={() => abrir('')}
      pie={<>
        <BotonHoja disabled={i === 0} onClick={() => abrir(filas[i - 1].id)}>‹ Anterior</BotonHoja>
        <BotonHoja disabled={i === filas.length - 1} onClick={() => abrir(filas[i + 1].id)}>Siguiente ›</BotonHoja>
      </>}
    >
      <div key={r.id}>
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 py-3 text-cuerpo">
          <dt className="text-textSecondary">Entidad</dt>
          <dd className="m-0"><EnlaceEntidad nombre={r.entityName} /></dd>
          <dt className="text-textSecondary">Contratista</dt>
          <dd className="m-0"><EnlaceContratista nombre={r.contractorName} documento={r.contractorId} /></dd>
        </dl>
        <div className="-mx-4 pb-3"><ContractDetail contract={r} /></div>
      </div>
    </Hoja>
  )
}

export function RejillaMovil({ filas, orden, ordenarPor, abierto, abrir, desde, numerar, nota }) {
  const [eleccion] = useColumnasInvestigar()
  const [menu, setMenu] = useState(null)
  const caja = useRef(null)
  const columnas = enOrden(eleccion)
  const { fija } = eleccion
  // Al cambiar la fija, la tabla vuelve al inicio: si no, la columna que se
  // acaba de soltar queda escondida a la izquierda.
  useLayoutEffect(() => { if (caja.current) caja.current.scrollLeft = 0 }, [fija])

  const ancho = columnas.reduce((a, k) => a + COLUMNAS[k].ancho, nota ? ANCHO_NOTA : 0)
  // Si sobra ancho, se lo lleva la primera columna de texto, no las cifras.
  const elastica = columnas.find((k) => !COLUMNAS[k].orden && k !== 'termina')
  const indice = abierto ? filas.findIndex((r) => r.id === abierto) : -1
  const pegada = 'sticky left-0 shadow-[3px_0_5px_-3px_rgb(0_0_0/0.35)]'
  const borde = 'border-b border-r border-border/70'

  return (
    <>
      <div
        ref={caja}
        role="region"
        aria-label="Tabla de contratos: se desliza de lado"
        tabIndex={0}
        className="isolate -mx-5 sm:mx-0 max-h-[calc(100dvh-9rem)] overflow-auto border-y border-border"
      >
        <table className="table-fixed border-separate border-spacing-0 text-nota" style={{ width: `max(100%, ${ancho}px)` }}>
          <thead>
            <tr>
              {columnas.map((k, i) => {
                const c = COLUMNAS[k]
                const activo = ordenarPor && c.orden && orden?.campo === c.orden
                return [
                  <th
                    key={k}
                    scope="col"
                    style={{ width: k === elastica ? undefined : c.ancho }}
                    aria-sort={activo ? (orden.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={`top-0 bg-surface p-0 ${borde} ${k === fija ? `${pegada} z-30` : 'sticky z-20'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setMenu(k)}
                      aria-haspopup="dialog"
                      className={`flex h-11 w-full items-center gap-1 whitespace-nowrap px-2 font-semibold ${k === 'valor' ? 'justify-end' : ''} ${activo ? 'text-primary' : 'text-textPrimary'}`}
                    >
                      {c.unidad
                        ? <span className="text-right leading-tight">{c.corto}<span className="block text-micro font-normal text-textSecondary">{c.unidad}</span></span>
                        : c.nombre}
                      <span aria-hidden="true" className={activo ? '' : 'text-textSecondary'}>{activo ? (orden.dir === 'asc' ? '▲' : '▼') : '⋮'}</span>
                    </button>
                  </th>,
                  i === 0 && nota && (
                    <th key="nota" scope="col" style={{ width: ANCHO_NOTA }} className={`sticky top-0 z-20 bg-surface px-2 text-left font-semibold ${borde}`}>Por qué aparece</th>
                  ),
                ]
              })}
            </tr>
          </thead>
          <tbody>
            {filas.map((r) => {
              const fondo = r.id === abierto ? 'bg-surface' : 'bg-bg'
              return (
                <tr key={r.id} onClick={() => abrir(r.id)} className="cursor-pointer">
                  {columnas.map((k, i) => {
                    const texto = CELDA[k](r) || '—'
                    return [
                      <td
                        key={k}
                        className={`h-[3.25rem] px-2 py-1.5 align-middle ${borde} ${fondo} ${k === fija ? `${pegada} z-10` : ''} ${k === 'valor' ? 'whitespace-nowrap text-right font-bold tabular-nums' : COLUMNAS[k].orden || k === 'termina' ? 'whitespace-nowrap' : ''}`}
                      >
                        {/* Botón real para teclado y lectores de pantalla; el
                            clic sube hasta la fila. */}
                        {i === 0 ? (
                          <button type="button" aria-haspopup="dialog" className={`w-full ${DOS_RENGLONES} ${k === 'valor' ? 'text-right' : 'text-left'}`}>
                            {r.source === 'SECOP I' && <span className="mr-1 border border-border px-1 text-micro font-normal text-textSecondary">SECOP I</span>}
                            {texto}
                          </button>
                        ) : <span className={DOS_RENGLONES}>{texto}</span>}
                      </td>,
                      i === 0 && nota && <td key="nota" className={`h-[3.25rem] px-2 py-1.5 align-middle text-primary ${borde} ${fondo}`}><span className={DOS_RENGLONES}>{nota(r) || '—'}</span></td>,
                    ]
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {menu === 'columnas' ? <PanelColumnas key="columnas" onCerrar={() => setMenu(null)} />
        : menu && <MenuColumna key={menu} k={menu} orden={orden} ordenarPor={ordenarPor} onCerrar={() => setMenu(null)} onColumnas={() => setMenu('columnas')} />}
      {indice >= 0 && !menu && <Ficha filas={filas} i={indice} desde={desde} numerar={numerar} abrir={abrir} />}
    </>
  )
}
