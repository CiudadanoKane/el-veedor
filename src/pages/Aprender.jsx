import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/layout/Layout'
import { Proceso } from '../components/ui/Proceso'
import { Glosario } from '../components/ui/Glosario'
import { MODALIDADES_GLOSARIO, TIPOS_GLOSARIO } from '../lib/glosario'
import { Seccion } from '../components/ui/Seccion'
import { Segmented } from '../components/ui/Segmented'
import { Etiqueta } from '../components/ui/Tarjetas'
import { Peticion } from '../components/ui/Peticion'
import { Casos } from '../components/aprende/Casos'
import { Palabras } from '../components/aprende/Palabras'
import { PARA_PREGUNTAR } from '../lib/casosAprende'
import { PESTANAS_RANKINGS } from '../lib/pestanas'

/* ---------------------------------------------------------------------------
   Sección educativa.
   Única del sitio que no consulta la API: todo su contenido es explicativo y
   estable. Existe porque sin saber cómo se ve un proceso normal, ninguna cifra
   de esta plataforma significa nada — no se puede reconocer una anomalía sin
   una idea de lo corriente.
--------------------------------------------------------------------------- */

const ETAPAS = [
  {
    titulo: 'Planeación',
    explicacion:
      'Antes de contratar, la entidad define qué necesita, cuánto cuesta y en cuánto tiempo debe estar listo. De aquí sale el plazo y el presupuesto que después se firman.',
    bien: 'El plazo y el valor se calculan sobre estudios previos reales, y aguantan hasta el final sin cambios grandes.',
    falla:
      'Un plazo irreal o un presupuesto corto obligan a prorrogar y a adicionar después, cuando ya no hay competencia que discipline el precio.',
    enlace: { to: `/rankings?t=${PESTANAS_RANKINGS.ejecucion}`, texto: 'Ver quién prorroga más sus contratos' },
  },
  {
    titulo: 'Reserva del presupuesto',
    explicacion:
      'La entidad aparta la plata mediante un certificado llamado CDP. Es la prueba de que el dinero existe antes de comprometerlo con alguien.',
    bien: 'Hay un CDP y el valor del contrato queda registrado, así que se puede saber cuánto se comprometió.',
    falla:
      'Contratos que aparecen en $0 pese a tener presupuesto reservado: la plata se comprometió pero el monto no quedó público.',
    enlace: { to: '/errores?t=sinvalor', texto: 'Ver contratos en $0 con presupuesto' },
  },
  {
    titulo: 'Selección',
    explicacion:
      'La entidad escoge a quién le contrata. Puede abrir un concurso donde varios compiten, o contratar directamente cuando la ley se lo permite.',
    bien: 'La modalidad corresponde a lo que se está comprando, y cuando hubo concurso se sabe quiénes se presentaron.',
    falla:
      'Usar la contratación directa para cosas que sí podían competir. No es ilegal en sí, pero cada vez que se usa se pierde la presión de precio que trae un concurso.',
    enlace: { to: '/', texto: 'Ver cuánto se adjudica sin competencia' },
  },
  {
    titulo: 'Firma',
    explicacion:
      'Se firma el contrato con fechas de inicio y fin, un valor y un objeto: la descripción de lo que hay que entregar.',
    bien: 'Queda registrado quién es el contratista, con su NIT o cédula, de modo que cualquiera pueda seguirle el rastro.',
    falla:
      'Contratos donde no quedó la identificación del contratista. Sin ella es imposible saber a quién le pagó el Estado ni si tiene otros contratos.',
    enlace: { to: '/errores?t=sincontratista', texto: 'Ver contratos sin contratista identificado' },
  },
  {
    titulo: 'Ejecución y vigilancia',
    explicacion:
      'El contratista hace el trabajo y alguien lo supervisa: un funcionario o una interventoría contratada aparte. Si aparecen imprevistos, el contrato puede prorrogarse o adicionarse.',
    bien: 'Se entrega dentro del plazo, o se prorroga con una justificación que consta.',
    falla:
      'Obras que siguen abiertas meses después de vencido su plazo, o plazos que se duplican respecto a lo pactado.',
    enlace: { to: '/alertas?tipo=Obra&rango=todos', texto: 'Ver obras con el plazo vencido' },
  },
  {
    titulo: 'Cierre y liquidación',
    explicacion:
      'Se verifica que se entregó lo pactado, se pagan los saldos y el contrato se cierra formalmente. Es el paso que deja constancia de que la plata pública se convirtió en algo.',
    bien: 'El contrato queda cerrado y el pago registrado coincide con lo contratado.',
    falla:
      'Contratos cerrados sin ningún pago reportado, o que siguen figurando abiertos años después de vencidos. En ambos casos el rastro del dinero se pierde.',
    enlace: { to: '/errores?t=cerradosinpago', texto: 'Ver contratos cerrados sin pago registrado' },
  },
]

const TERMINOS = [
  {
    termino: 'CDP — Certificado de Disponibilidad Presupuestal',
    definicion:
      'El documento con el que una entidad aparta plata de su presupuesto antes de comprometerla. Sirve para que nadie prometa dinero que no tiene.',
    ojo: 'un mismo CDP puede amparar varios contratos, así que sumar los CDP de una lista cuenta la misma plata varias veces. Por eso en esta plataforma nunca los sumamos.',
  },
  {
    termino: 'Objeto del contrato',
    definicion:
      'La descripción de lo que hay que entregar: construir un puente, prestar servicios de aseo, comprar computadores. Es el campo por el que se busca en esta plataforma.',
    ojo: 'objetos vagos como "aunar esfuerzos" dificultan saber qué se compró realmente.',
  },
  {
    termino: 'Adición y prórroga',
    definicion:
      'Una adición aumenta el valor del contrato; una prórroga amplía el plazo. Ambas son legales y a veces inevitables — un terreno que resulta inestable, una licencia que se demora.',
    ojo: 'la ley limita las adiciones de valor al 50% del contrato inicial. Y una prórroga que duplica el plazo sugiere que la planeación falló, o que el alcance cambió después de adjudicar, cuando ya no había competencia.',
  },
  {
    termino: 'Interventoría',
    definicion:
      'La vigilancia técnica del contrato, que muchas veces se contrata con un tercero independiente. Es quien debe verificar que lo entregado corresponde a lo pactado.',
    ojo: 'la interventoría es en sí misma un contrato, con su propio contratista y su propio riesgo de quedar mal registrado.',
  },
  {
    termino: 'Contratación directa',
    definicion:
      'La entidad escoge al contratista sin abrir un concurso. La ley la permite en casos concretos: servicios profesionales, urgencias, cuando solo existe un proveedor posible, o convenios entre entidades públicas.',
    ojo: 'que sea legal no la hace neutral. Sin concurso no hay quien discipline el precio ni el plazo. En SECOP II son casi ocho de cada diez contratos, y ese peso relativo es lo que vale la pena preguntarse.',
  },
  {
    termino: 'Urgencia manifiesta',
    definicion:
      'Una causal que permite contratar de inmediato, sin proceso, ante un desastre o una situación que no da espera. Es la vía más rápida que existe.',
    ojo: 'quienes más la usan son las entidades creadas justamente para atender emergencias, así que verla no indica nada por sí sola. Lo revisable es si la urgencia guarda relación con una emergencia real y con la fecha en que ocurrió.',
  },
  {
    termino: 'Liquidación',
    definicion:
      'El acta final donde entidad y contratista hacen cuentas: qué se entregó, qué se pagó, qué quedó pendiente. Cierra el contrato.',
    ojo: 'solo alrededor del 11% de los contratos registra liquidación en SECOP. La ausencia casi siempre significa que no se reportó, no que no se hizo.',
  },
  {
    termino: 'SECOP',
    definicion:
      'El Sistema Electrónico de Contratación Pública: la plataforma donde las entidades del Estado deben publicar sus contratos. Todos los datos de este sitio salen de ahí.',
    ojo: 'quien registra es la entidad contratante, no el contratista. Por eso los errores de registro se le atribuyen a ella, y no a quien recibió el contrato.',
  },
  // Vocabulario de esta plataforma, no de SECOP: define cómo se reparten sus
  // dos secciones de listas. Se añade porque la palabra "actores" quedó en el
  // nombre de Rankings, y fuera del mundo del dato no es de uso corriente.
  {
    termino: 'Actores',
    definicion:
      'Las dos partes que firman un contrato: la entidad que contrata y el contratista que recibe. En esta plataforma la palabra separa dos formas de mirar lo mismo: Rankings compara a quienes contratan y reciben, mientras Alertas lista contratos concretos, uno por uno.',
    ojo: 'un mismo hecho aparece en las dos, con lentes distintos. Las prórrogas, por ejemplo: en Rankings ves qué contratista prorroga más seguido; en Alertas, cuáles son los contratos que más se alargaron. Ninguna repite a la otra.',
  },
]

const deGlosario = (g) => Object.entries(g).map(([termino, d]) => ({
  termino,
  definicion: [d.resumen, d.detalle].filter(Boolean).join(' '),
}))

// Un solo diccionario con tres listas. Modalidades y tipos llevan el nombre
// EXACTO que se ve en la plataforma y salen del mismo glosario que alimenta los
// "?" del sitio (lib/glosario.js), así que no pueden decir cosas distintas.
const DICCIONARIO = {
  palabras: { label: 'Palabras', terminos: TERMINOS, explica: 'Los términos que aparecen en cualquier contrato, y qué conviene mirar en cada uno.' },
  modalidades: { label: 'Modalidades', terminos: deGlosario(MODALIDADES_GLOSARIO), explica: 'Cómo se escogió al contratista, con los nombres que usa SECOP.' },
  tipos: { label: 'Tipos de contrato', terminos: deGlosario(TIPOS_GLOSARIO), explica: 'Qué se contrata: una obra, un servicio, un suministro.' },
}

const Lista = ({ etiqueta, color, children }) => (
  <div>
    <Etiqueta color={color}>{etiqueta}</Etiqueta>
    <ul className="mt-3 list-disc space-y-2 pl-5 text-cuerpo leading-relaxed text-textPrimary marker:text-textSecondary">
      {children}
    </ul>
  </div>
)

const BOTON = 'inline-flex min-h-11 items-center rounded-full px-5 text-cuerpo font-semibold'

const TITULO = 'text-balance font-display text-titulo-2 font-extrabold leading-tight tracking-[-0.02em]'
const BAJADA = 'mt-2 max-w-2xl text-cuerpo leading-relaxed text-textSecondary'

export function Aprender() {
  const [lista, setLista] = useState('palabras')
  const [contrato, setContrato] = useState(PARA_PREGUNTAR[0].id)

  return (
    <div>
      <PageHeader
        title="Aprende a leer un contrato leyendo contratos"
        subtitle="Cinco casos reales. En cada uno decides tú primero y después ves qué se puede afirmar y qué no."
      />

      <Casos />

      <section id="preguntar" className="mt-12 scroll-mt-24">
        <h2 className={TITULO}>¿Te quedó una duda? Pregúntale a la entidad</h2>
        <p className={BAJADA}>
          Cualquiera puede pedir documentos públicos. Elige qué quieres saber y la carta se arma sola. También la
          encuentras en la ficha de cada contrato.
        </p>
        <p className="mb-2.5 mt-5 text-cuerpo font-bold">¿Sobre qué contrato?</p>
        <div className="mb-5 flex flex-wrap gap-1.5">
          {PARA_PREGUNTAR.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={c.id === contrato}
              onClick={() => setContrato(c.id)}
              className={`min-h-[34px] rounded-full px-2.5 py-1 text-nota font-semibold ring-1 ${
                c.id === contrato ? 'bg-primary text-bg ring-primary' : 'text-textPrimary ring-border hover:ring-primary'
              }`}
            >
              {c.nombre}
            </button>
          ))}
        </div>
        <Peticion key={contrato} contrato={PARA_PREGUNTAR.find((c) => c.id === contrato)} />
      </section>

      <section className="mt-12">
        <h2 className={TITULO}>Seis palabras que lo cambian todo</h2>
        <p className={BAJADA}>Trata de explicarlas antes de tocarlas.</p>
        <Palabras />
      </section>

      <div className="mt-12">
        <h2 className={`${TITULO} mb-4`}>Para consultar cuando quieras</h2>
        <Seccion
          id="recorrido"
          titulo="¿Por dónde pasa un contrato?"
          tono="primary"
          icono="documento"
          intro="Todos recorren las mismas seis etapas. Toca una para ver qué debería pasar, dónde falla y qué página del sitio lo mide."
        >
          <Proceso etapas={ETAPAS} />
        </Seccion>

        <Seccion
          id="glosario"
          titulo="¿Qué significa cada palabra?"
          tono="primary"
          icono="categorias"
          intro={DICCIONARIO[lista].explica}
          control={
            <Segmented
              options={Object.entries(DICCIONARIO).map(([value, d]) => ({ value, label: d.label }))}
              value={lista}
              onChange={setLista}
            />
          }
        >
          <Glosario key={lista} terminos={DICCIONARIO[lista].terminos} />
        </Seccion>

        <Seccion id="plataforma" titulo="¿Qué puedes esperar de El Veedor?" tono="success" icono="visto">
          <div className="grid gap-6 md:grid-cols-2">
            <Lista etiqueta="Sí hace" color="success">
              <li>Ordena datos que el Estado ya publica, para que se puedan leer.</li>
              <li>Muestra patrones y los compara con el país.</li>
              <li>Señala contradicciones en los datos, como un fin anterior al inicio.</li>
              <li>Explica cada cifra, para que cualquiera la rehaga o la discuta.</li>
            </Lista>
            <Lista etiqueta="No hace" color="gris">
              <li>Acusar: ninguna cifra de este sitio es prueba de corrupción.</li>
              <li>Investigar casos ni verificar qué pasó en la realidad.</li>
              <li>Generar información nueva: todo sale de SECOP.</li>
              <li>Reemplazar a los organismos de control, que son quienes investigan y sancionan.</li>
            </Lista>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/investigar" className={`${BOTON} bg-primary text-bg hover:bg-primary/90`}>Empezar a investigar</Link>
            <Link to="/transparencia" className={`${BOTON} text-primary ring-1 ring-primary hover:bg-primary/5`}>Leer la metodología</Link>
          </div>
        </Seccion>
      </div>
    </div>
  )
}
