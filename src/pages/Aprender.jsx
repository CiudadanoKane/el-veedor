import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/layout/Layout'
import { Proceso } from '../components/ui/Proceso'
import { LineaTiempo } from '../components/ui/LineaTiempo'
import { Glosario } from '../components/ui/Glosario'
import { MODALIDADES_GLOSARIO, TIPOS_GLOSARIO } from '../lib/glosario'
import { ListaBarra } from '../components/ui/ListaBarra'
import { Seccion } from '../components/ui/Seccion'
import { Segmented } from '../components/ui/Segmented'
import { Etiqueta, Titular } from '../components/ui/Tarjetas'
import { useTour } from '../components/ui/Tour'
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
      'Contratos cerrados sin ningún pago reportado, o que siguen figurando "en ejecución" años después de vencidos. En ambos casos el rastro del dinero se pierde.',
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
      'Las dos partes que firman un contrato: la entidad que contrata y el contratista que recibe. En esta plataforma la palabra separa dos formas de mirar lo mismo: Rankings (actores) compara a quienes contratan y reciben, mientras Alertas (contratos) lista contratos concretos, uno por uno.',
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

// Proporciones redondeadas y no conteos, a propósito: SECOP suma contratos
// todos los días y una cifra al detalle envejece en semanas. Las vivas están en
// el Panorama.
const FORMAS = [
  {
    clave: 'directa',
    label: 'Contratación directa: la entidad escoge',
    valor: 78,
    color: 'rgb(var(--c-warning))',
    nota: 'Legal en los casos que define la ley: servicios profesionales, urgencias, un único proveedor posible o convenios entre entidades públicas.',
  },
  {
    clave: 'especial',
    label: 'Régimen especial: con sus propias reglas',
    valor: 14,
    color: 'rgb(var(--c-text-soft))',
    nota: 'Hospitales, universidades y empresas del Estado, que contratan con manuales propios, con o sin competencia.',
  },
  {
    clave: 'concurso',
    label: 'Concurso abierto: varios compiten',
    valor: 8,
    color: 'rgb(var(--c-success))',
    nota: 'Licitación, concurso de méritos, selección abreviada y mínima cuantía.',
  },
].map((f) => ({ ...f, valorTexto: `${f.valor} de cada 100` }))

const Lista = ({ etiqueta, color, children }) => (
  <div>
    <Etiqueta color={color}>{etiqueta}</Etiqueta>
    <ul className="mt-3 list-disc space-y-2 pl-5 text-cuerpo leading-relaxed text-textPrimary marker:text-textSecondary">
      {children}
    </ul>
  </div>
)

const BOTON = 'inline-flex min-h-11 items-center rounded-full px-5 text-cuerpo font-semibold'

export function Aprender() {
  const { iniciar } = useTour()
  const [lista, setLista] = useState('palabras')

  return (
    <div>
      <PageHeader
        title="Aprende a leer la contratación"
        subtitle="No se puede reconocer algo raro sin saber cómo se ve lo normal. Con eso claro, cualquiera puede hacer veeduría."
      />

      <div className="mt-4 sm:mt-0">
        <Seccion
          id="recorrido"
          titulo="¿Por dónde pasa un contrato?"
          tono="primary"
          icono="documento"
          intro="Todos recorren las mismas seis etapas. Toca una para ver qué debería pasar, dónde falla y qué página del sitio lo mide."
        >
          <Proceso etapas={ETAPAS} />
        </Seccion>

        <Seccion id="seleccion" titulo="¿Cómo se escoge al contratista?" tono="warning" icono="manos">
          <Titular
            tono="warning"
            cifra="78 de cada 100"
            frase={<>contratos se asignan <b>directamente</b>, sin concurso.</>}
          />
          <ListaBarra sinPorcentaje total={100} items={FORMAS} />
          <p className="mt-4 max-w-3xl text-cuerpo leading-relaxed text-textSecondary">
            <strong className="text-textPrimary">Eso no los hace irregulares.</strong> La mayoría son contratos de
            prestación de servicios, y la ley lo permite. Lo que vale la pena preguntarse es por qué va directo algo que
            sí podía competir, como una obra: sin concurso, nada disciplina el precio.
          </p>
          <p className="mt-3 text-nota text-textSecondary">
            Proporciones redondeadas de SECOP II.{' '}
            <Link to="/" className="font-semibold text-primary enlace-sutil">El Panorama</Link> tiene las actuales.
          </p>
        </Seccion>

        <Seccion
          id="desenlaces"
          titulo="¿Cómo termina un contrato?"
          tono="danger"
          icono="reloj"
          intro="Tres finales posibles. El tercero es el más común del país y el que peor se interpreta."
        >
          <LineaTiempo />
          <p className="mt-5 max-w-3xl text-cuerpo leading-relaxed text-textPrimary">
            <strong>Que la barra se corte no significa que la obra se abandonó.</strong> Significa que dejó de haber
            información: la mayoría de las veces el trabajo se hizo y nadie cerró el registro.
          </p>
        </Seccion>

        <Seccion
          id="leer"
          titulo="¿Cómo leer una señal?"
          tono="success"
          icono="lupa"
          intro="Encontrar algo llamativo no es encontrar corrupción. La diferencia está en las preguntas que uno se hace después."
        >
          <div className="grid gap-6 md:grid-cols-2">
            <Lista etiqueta="Lo que una cifra no dice" color="danger">
              <li>Un contrato vencido <strong>no es</strong> una obra abandonada: casi siempre nadie cerró el registro.</li>
              <li>Que no aparezca un pago <strong>no es</strong> que no se pagó: falta en más de un tercio de los contratos cerrados.</li>
              <li>Muchos contratos con una entidad <strong>no son</strong> favorecimiento: puede ser el único proveedor de algo muy específico.</li>
            </Lista>
            <Lista etiqueta="Qué preguntarse" color="success">
              <li><strong>¿Se repite?</strong> Un contrato prorrogado no dice nada; cien dicen algo.</li>
              <li><strong>¿Con quién?</strong> Si alguien se atrasa con veinte entidades, apunta a él. Si solo con una, a esa relación.</li>
              <li><strong>¿Cómo está el resto del país?</strong> Una cifra sin comparación no es una señal.</li>
              <li><strong>¿Hay una explicación legítima?</strong> Casi siempre la hay. Buscarla primero separa una veeduría seria de un señalamiento.</li>
            </Lista>
          </div>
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
            <button type="button" onClick={iniciar} className={`${BOTON} text-primary ring-1 ring-primary hover:bg-primary/5`}>Ver la guía rápida</button>
            <Link to="/transparencia" className={`${BOTON} text-primary ring-1 ring-primary hover:bg-primary/5`}>Leer la metodología</Link>
          </div>
        </Seccion>
      </div>
    </div>
  )
}
