import { ContractDetail } from '../ui/ContractDetail'
import { BotonOcultar } from '../ui/BotonOcultar'
import { volverA } from '../../lib/volverA'
import { EnlaceEntidad, EnlaceContratista } from '../ui/EnlacePerfil'
import { TipoContrato } from '../ui/TipoContrato'
import { Actor, Estado, Facturado, Modalidad } from './PiezasContrato'
import { formatCOPCorto, formatFechaCorta } from '../../lib/formatters'
import { limpiarTexto } from '../../lib/textoVisible'

// Los contratos de Investigar en teléfono y tablet: una tarjeta por contrato,
// con lo esencial a la vista. Reemplazó (dic 2026) a una tabla que se deslizaba
// de lado: obligaba a mover columnas para saber quién contrató a quién.
export function TarjetasContratos({ filas, abierto, abrir, nota }) {
  // Cierra desde el final de la ficha y vuelve al contrato.
  const cerrar = (id) => {
    abrir(id)
    volverA(() => document.querySelector(`[data-fila="${CSS.escape(id)}"]`))
  }
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {filas.map((r) => {
        const abiertoAqui = abierto === r.id
        return (
          <li key={r.id} data-fila={r.id} className={`tarjeta-fila overflow-hidden rounded-xl ${abiertoAqui ? 'abierta' : ''}`}>
            <div className="cursor-pointer p-4" onClick={(e) => { if (!e.target.closest('a,button')) abrir(r.id) }}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <b className="whitespace-nowrap font-display text-[1.6rem] font-extrabold leading-tight tracking-[-0.03em] tabular-nums text-primary">{formatCOPCorto(r.contractValue)}</b>
                <span className="shrink-0 text-nota tabular-nums text-textSecondary">{formatFechaCorta(r.signDate)}</span>
              </div>
              <Facturado fila={r} />
              <p className="m-0 mt-1.5 line-clamp-3 text-cuerpo leading-snug">
                <TipoContrato tipo={r.contractType} objeto={r.description} />{limpiarTexto(r.description)}
              </p>
              <div className="mt-3 space-y-2.5">
                <Actor icono="banco" rotulo="Contrata"><EnlaceEntidad nombre={r.entityName} /></Actor>
                <Actor icono="billete" rotulo="Recibe"><EnlaceContratista nombre={r.contractorName} documento={r.contractorId} /></Actor>
              </div>
              {nota?.(r) && <p className="m-0 mt-2 break-words text-nota text-primary">{nota(r)}</p>}
              <div className="mt-3 flex items-end justify-between gap-3 border-t border-border/70 pt-3 text-nota">
                <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                  {r.source === 'SECOP I' && <span className="text-textSecondary">SECOP I</span>}
                  <Modalidad valor={r.modality} tipo={r.contractType} />
                  <Estado valor={r.status} />
                </span>
                <button type="button" onClick={() => abrir(r.id)} aria-expanded={abiertoAqui} className="toque shrink-0 font-bold text-primary">
                  {abiertoAqui ? 'Ocultar' : 'Ver detalle'}
                </button>
              </div>
            </div>
            {abiertoAqui && <><ContractDetail contract={r} /><div className="px-4 pb-4"><BotonOcultar onClick={() => cerrar(r.id)} /></div></>}
          </li>
        )
      })}
    </ul>
  )
}
