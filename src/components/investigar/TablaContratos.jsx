import { useEsMovil } from '../../hooks/useEsMovil'
import { ContractDetail } from '../ui/ContractDetail'
import { BotonOcultar } from '../ui/BotonOcultar'
import { volverA } from '../../lib/volverA'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { TipoContrato } from '../ui/TipoContrato'
import { Facturado, Modalidad } from './PiezasContrato'
import { formatCOPCorto, formatFechaCorta } from '../../lib/formatters'
import { limpiarTexto } from '../../lib/textoVisible'
import { TarjetasContratos } from './TarjetasContratos'

// La tabla de contratos de Investigar. La usan la tabla principal y los
// resultados que trae la búsqueda completa (por número, en documentos anexos,
// por la prensa): todos se leen y se abren igual.
//
// En escritorio, seis columnas que caben sin deslizar. Por debajo de 1024 px,
// una tarjeta por contrato (TarjetasContratos); ahí se ordena desde la página.
//
// `ordenarPor` es opcional: sin él los encabezados no ordenan (las listas de
// la búsqueda completa vienen ya ordenadas). `nota(fila)` pone, debajo del
// objeto, por qué apareció la fila («Encontrado en: presupuesto.pdf»).

function Encabezado({ campo, orden, ordenarPor, children, className = '' }) {
  const activo = orden?.campo === campo
  if (!ordenarPor) return <span className={className}>{children}</span>
  return (
    <button
      type="button"
      onClick={() => ordenarPor(campo)}
      aria-label={`Ordenar por ${String(children).toLowerCase()}`}
      className={`inline-flex items-center gap-1 font-semibold ${activo ? 'text-primary' : 'hover:text-textPrimary'} ${className}`}
    >
      {children}
      <span aria-hidden="true" className={activo ? '' : 'opacity-30'}>{activo && orden.dir === 'asc' ? '▲' : '▼'}</span>
    </button>
  )
}

const ariaSort = (orden, campo) => (orden?.campo === campo ? (orden.dir === 'asc' ? 'ascending' : 'descending') : undefined)

function SelloSecop1({ fila }) {
  if (fila.source !== 'SECOP I') return null
  return (
    <span className="mr-1.5 inline-block whitespace-nowrap align-middle text-micro text-textSecondary border border-border px-1 py-px">
      SECOP I
    </span>
  )
}

export function TablaContratos({ filas, f, ordenarPor, abierto, abrir, desde = 1, nota, numerar = true }) {
  const orden = f ? { campo: f.orden, dir: f.dir } : null
  const angosta = useEsMovil('(max-width: 1023px)')
  if (angosta) {
    return <TarjetasContratos filas={filas} abierto={abierto} abrir={abrir} nota={nota} />
  }
  // Cierra desde el final de la ficha y vuelve al contrato.
  const cerrar = (id) => {
    abrir(id)
    volverA(() => document.querySelector(`[data-fila="${CSS.escape(id)}"]`))
  }
  const clicFila = (id) => (e) => { if (!e.target.closest('a,button')) abrir(id) }

  return (
      <table className="w-full table-fixed text-cuerpo">
        <colgroup>
          <col className="w-[5%]" /><col className="w-[88px] xl:w-[104px]" /><col className="w-[17%] xl:w-[19%]" /><col className="w-[17%] xl:w-[19%]" />
          <col /><col className="w-[148px] xl:w-[178px]" />
        </colgroup>
        <thead>
          <tr className="border-b border-border bg-textPrimary/[0.04] text-left text-nota text-textSecondary [&>th]:py-3">
            <th scope="col" className="py-2 px-2 font-semibold">{numerar ? '#' : ''}</th>
            <th scope="col" className="py-2 px-2 font-semibold" aria-sort={ariaSort(orden, 'fecha')}>
              <Encabezado campo="fecha" orden={orden} ordenarPor={ordenarPor}>Firma</Encabezado>
            </th>
            <th scope="col" className="py-2 px-2 font-semibold">Entidad</th>
            <th scope="col" className="py-2 px-2 font-semibold">Contratista</th>
            <th scope="col" className="py-2 px-2 font-semibold">Objeto</th>
            <th scope="col" className="py-2 pl-2 pr-4 font-semibold text-right" aria-sort={ariaSort(orden, 'valor')}>
              <Encabezado campo="valor" orden={orden} ordenarPor={ordenarPor}>Valor</Encabezado>
            </th>
          </tr>
        </thead>
        <tbody>
          {filas.map((r, i) => {
            const abiertoAqui = abierto === r.id
            return [
              <tr
                key={r.id}
                data-fila={r.id}
                onClick={clicFila(r.id)}
                className={`cursor-pointer border-b border-border/60 align-top hover:bg-primary/5 ${abiertoAqui ? 'bg-primary/5' : ''}`}
              >
                <td className="py-2.5 px-2 text-nota text-textSecondary tabular-nums">{numerar ? (desde + i).toLocaleString('es-CO') : ''}</td>
                <td className="py-2.5 px-2 text-nota tabular-nums whitespace-nowrap">{formatFechaCorta(r.signDate)}</td>
                <td className="py-2.5 px-2 text-nota break-words"><SelloSecop1 fila={r} /><EnlaceEntidad nombre={r.entityName} /></td>
                <td className="py-2.5 px-2 text-nota break-words"><EnlaceContratista nombre={r.contractorName} documento={r.contractorId} /></td>
                <td className="py-2.5 px-2 text-nota">
                  <TipoContrato tipo={r.contractType} objeto={r.description} />
                  <span className="line-clamp-2">{limpiarTexto(r.description)}</span>
                  <span className="mt-1 block"><Modalidad valor={r.modality} tipo={r.contractType} /></span>
                  {nota?.(r) && <span className="block mt-0.5 text-micro text-primary truncate">{nota(r)}</span>}
                </td>
                <td className="py-2.5 pl-2 pr-4 text-right text-cuerpo xl:text-lectura font-extrabold tabular-nums whitespace-nowrap text-primary">{formatCOPCorto(r.contractValue)}<span className="block"><Facturado fila={r} corto /></span></td>
              </tr>,
              abiertoAqui && (
                <tr key={`${r.id}-detalle`}>
                  <td colSpan={6} className="p-0 pb-3"><ContractDetail contract={r} /><div className="px-4"><BotonOcultar onClick={() => cerrar(r.id)} /></div></td>
                </tr>
              ),
            ]
          })}
        </tbody>
      </table>
  )
}
