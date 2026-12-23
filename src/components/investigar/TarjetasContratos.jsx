import { ContractDetail } from '../ui/ContractDetail'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { TipoContrato } from '../ui/TipoContrato'
import { etiquetaEstado, etiquetaModalidad } from '../../lib/catalogos'
import { formatCOPCorto, formatFechaCorta } from '../../lib/formatters'
import { limpiarTexto } from '../../lib/textoVisible'

// Los contratos de Investigar en teléfono y tablet: una tarjeta por contrato,
// con lo esencial a la vista. Reemplazó (dic 2026) a una tabla que se deslizaba
// de lado: obligaba a mover columnas para saber quién contrató a quién.
export function TarjetasContratos({ filas, abierto, abrir, nota }) {
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {filas.map((r) => {
        const abiertoAqui = abierto === r.id
        return (
          <li key={r.id} className={`tarjeta-fila overflow-hidden rounded-xl ${abiertoAqui ? 'abierta' : ''}`}>
            <div className="cursor-pointer p-4" onClick={(e) => { if (!e.target.closest('a,button')) abrir(r.id) }}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <b className="whitespace-nowrap text-titulo-2 font-extrabold tabular-nums text-primary">{formatCOPCorto(r.contractValue)}</b>
                <span className="shrink-0 text-nota tabular-nums text-textSecondary">{formatFechaCorta(r.signDate)}</span>
              </div>
              <p className="m-0 mt-1.5 line-clamp-3 text-cuerpo leading-snug">
                <TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}
              </p>
              <dl className="m-0 mt-2.5 grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 text-nota leading-snug">
                <dt className="text-textSecondary">Contrata</dt>
                <dd className="m-0 min-w-0 break-words"><EnlaceEntidad nombre={r.entityName} /></dd>
                <dt className="text-textSecondary">Recibe</dt>
                <dd className="m-0 min-w-0 break-words"><EnlaceContratista nombre={r.contractorName} documento={r.contractorId} /></dd>
              </dl>
              {nota?.(r) && <p className="m-0 mt-2 break-words text-nota text-primary">{nota(r)}</p>}
              <div className="mt-2.5 flex items-end justify-between gap-3 text-nota">
                <span className="min-w-0 text-textSecondary">
                  {[r.source === 'SECOP I' && 'SECOP I', etiquetaModalidad(r.modality), etiquetaEstado(r.status)].filter(Boolean).join(' · ')}
                </span>
                <button type="button" onClick={() => abrir(r.id)} aria-expanded={abiertoAqui} className="toque shrink-0 font-semibold text-primary">
                  {abiertoAqui ? 'Ocultar' : 'Ver detalle'}
                </button>
              </div>
            </div>
            {abiertoAqui && <ContractDetail contract={r} />}
          </li>
        )
      })}
    </ul>
  )
}
