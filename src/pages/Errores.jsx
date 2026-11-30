import { SeccionConPestanas } from '../components/alertas/SeccionConPestanas'
import { IndiceCalidad } from '../components/alertas/IndiceCalidad'
import {
  AlertaSinContratista,
  AlertaCerradoSinPago,
  AlertaFechasInconsistentes,
  AlertaContratosSinValor,
  AlertaErrorDigitacion, AlertaValorDesproporcionado,
} from '../components/alertas/definiciones'

// Calidad del registro: el dato está mal escrito.
//
// Es una familia distinta de las alertas de contratación, y mezclarlas debilita
// ambas lecturas. Un contrato vencido dice algo sobre la ejecución de la obra;
// una fecha de fin anterior a la de inicio dice algo sobre quién llenó el
// formulario. Son problemas de naturaleza diferente y con responsables
// diferentes.
const ERRORES = [
  // El índice va primero: es la lectura de conjunto, y las pestañas siguientes
  // son los casos concretos que lo sustentan.
  { id: 'indice', label: 'Índice por entidad', Componente: IndiceCalidad },
  { id: 'sincontratista', label: 'Sin contratista identificado', Componente: AlertaSinContratista },
  { id: 'cerradosinpago', label: 'Cerrados sin pago registrado', Componente: AlertaCerradoSinPago },
  { id: 'fechas', label: 'Fechas imposibles', Componente: AlertaFechasInconsistentes },
  { id: 'sinvalor', label: 'Contratos sin valor', Componente: AlertaContratosSinValor },
  { id: 'digitacion', label: 'Valores implausibles', Componente: AlertaErrorDigitacion },
  // Va de última, y aparte de "Valores implausibles", porque es la ÚNICA de
  // esta sección que no corresponde a algo excluido de las cifras: aquí no hay
  // prueba del error, solo sospecha, y el juicio queda del lado del lector.
  // Mezclarla con las otras dejaría sin saber cuáles están fuera de los totales.
  { id: 'desproporcion', label: 'Valor desproporcionado', Componente: AlertaValorDesproporcionado },
]

export function Errores() {
  return (
    <SeccionConPestanas
      titulo="Errores en SECOP"
      subtitulo="La calidad del registro también es una forma de rendición de cuentas, y hoy nadie la mide."
      // Corto a propósito: la revisión de nov 2026 encontró que casi todas las
      // secciones abrían con párrafos de salvedades antes del dato. Qué cubre
      // cada pestaña de SECOP I lo explica su propio "¿Cómo se calcula esto?".
      intro="No son indicios de corrupción sino de descuido, pero cada error borra información pública: un contrato sin contratista identificado es un pago que nadie puede rastrear, y uno en $0 desaparece de las estadísticas de gasto."
      items={ERRORES}
    />
  )
}
