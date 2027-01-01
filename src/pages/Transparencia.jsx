import { Link } from 'react-router-dom'
import { PageHeader } from '../components/layout/Layout'
import { Seccion } from '../components/ui/Seccion'
import { Plegable } from '../components/ui/Plegable'

/* ---------------------------------------------------------------------------
   Sección de transparencia metodológica.

   Reúne en un solo lugar todas las decisiones que hasta ahora vivían dispersas
   en los botones "¿Cómo se calcula esto?". Dos propósitos: que cualquiera
   pueda auditar cómo llegamos a cada cifra, y que quien detecte un error
   pueda avisarnos.
--------------------------------------------------------------------------- */

// Cada tema es una tarjeta con su pregunta, y cada regla, un renglón que se
// abre: antes eran siete secciones desplegadas, unas doce pantallas de teléfono,
// detrás de un índice que ocupaba la primera entera (dic 2026).
function Bloque({ id, titulo, tono, icono, children }) {
  return (
    <Seccion id={id} titulo={titulo} tono={tono} icono={icono}>
      <div className="space-y-4 text-cuerpo leading-relaxed text-textPrimary [&>p]:max-w-3xl">
        {children}
      </div>
    </Seccion>
  )
}

const Regla = Plegable

// Los principios van a la vista, sin plegar: son lo que hay que leer sí o sí.
function Principio({ titulo, children }) {
  return (
    <div>
      <h3 className="font-bold text-textPrimary">{titulo}</h3>
      <div className="mt-1 text-textSecondary">{children}</div>
    </div>
  )
}

// Los conjuntos de datos de datos.gov.co que usa la plataforma.
const FUENTES = [
  ['Contratos Electrónicos (SECOP II)', 'jbjy-vk9h', 'Fuente principal de todos los módulos'],
  ['Contratos (SECOP I)', 'f789-7hwg', 'Contratación anterior a SECOP II: cifras del Panorama, Investigar, evolución, vencidos, rankings y perfiles'],
  ['Modificaciones a contratos', 'u8cx-r425', 'Historial de adiciones y prórrogas de cada contrato. Solo cubre SECOP II'],
  ['Procesos de Contratación', 'p6dx-8zbt', 'Valor original, para calcular adiciones de costo'],
]

export function Transparencia() {
  return (
    <div>
      <PageHeader
        title="Metodología y límites"
        subtitle="Toda la metodología, abierta. Si encuentras un error, queremos saberlo: es la única forma de que esta plataforma sea confiable."
      />

      <div className="mt-4 sm:mt-0">
      <Bloque id="principios" titulo="¿Con qué criterio trabajamos?" tono="primary" icono="visto">
        <p>
          Esta plataforma toma datos que el Estado colombiano ya publica y los ordena
          para que cualquier persona pueda leerlos. No genera información nueva ni
          investiga casos: <strong>muestra patrones y deja el juicio al ciudadano</strong>.
        </p>

        <div className="grid gap-5 pt-1 md:grid-cols-2">
          <Principio titulo="Señalamos, no acusamos">
            <p>
              Ninguna cifra de esta plataforma es prueba de corrupción. Un contrato que
              aparece en Alertas presenta características que <em>merecen revisión</em> —
              nada más. Puede tener una explicación perfectamente legítima.
            </p>
          </Principio>

          <Principio titulo="Ningún número sin verificar contra la fuente">
            <p>
              Cada indicador se comprobó consultando directamente la API de SECOP II.
              Varias cifras que parecían obvias resultaron falsas al comprobarlas, y esas
              correcciones están documentadas más abajo.
            </p>
          </Principio>

          <Principio titulo="Cuando el dato no permite concluir, lo decimos">
            <p>
              "Sin registro de pago" no es lo mismo que "no se pagó". Preferimos mostrar
              un vacío honesto antes que una cifra que aparente certeza.
            </p>
          </Principio>

          <Principio titulo="No publicamos agregados engañosos">
            <p>
              Por ejemplo, no sumamos los certificados de disponibilidad presupuestal
              (CDP) entre contratos, porque un mismo certificado ampara varios y el total
              quedaría inflado por doble conteo.
            </p>
          </Principio>
        </div>
      </Bloque>

      <Bloque id="fuentes" titulo="¿De dónde salen los datos?" tono="primary" icono="caja">
        <p>
          Todo proviene de <strong>SECOP</strong>, el sistema oficial de contratación
          pública, a través del portal de datos abiertos{' '}
          <a
            href="https://www.datos.gov.co"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary font-semibold enlace-sutil"
          >
            datos.gov.co
          </a>
          . Es información pública por mandato de la Ley 1712 de 2014.
        </p>
        <p>
          Son <strong>dos sistemas, no uno</strong>. <strong>SECOP II</strong> es el
          actual, transaccional, y es la fuente principal de la plataforma.{' '}
          <strong>SECOP I</strong> es el anterior, de solo publicación: no registra
          ejecución financiera, y su campo de valor no tiene los controles del actual. Por eso <strong>no siempre se pueden sumar</strong>, y
          cada cifra dice de cuál viene: las tarjetas del Panorama van rotuladas
          "SECOP II y SECOP I" o "solo SECOP II", y la evolución en el tiempo pinta dos líneas
          separadas en vez de una suma.
        </p>

        <ul className="divide-y divide-border/70">
          {FUENTES.map(([nombre, id, uso]) => (
            <li key={id} className="py-3 first:pt-0">
              <span className="font-bold">{nombre}</span>{' '}
              <a
                href={`https://www.datos.gov.co/d/${id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="whitespace-nowrap text-primary enlace-sutil"
              >
                {id} ↗
              </a>
              <p className="mt-0.5 text-textSecondary">{uso}</p>
            </li>
          ))}
        </ul>

        <p className="text-textSecondary">
          El mapa usa la división departamental del Geoportal del DANE, y la población
          municipal, el anexo de proyecciones del DANE (serie 2018-2042).
        </p>

        {/* Esta sección se añadió en agosto de 2026, corrigiendo una afirmación que
            había dejado de ser cierta: la página decía "no guardamos copias, así que
            lo que ves es lo que SECOP publica en este momento". Cuando se escribió lo
            era; después llegaron los precálculos diarios y la caché en el borde. En
            una página cuyo argumento entero es que aquí no se esconde nada, la
            desactualización de esa frase pesaba más que el dato en sí. */}
        <Regla titulo="Qué se consulta en vivo y qué viene precalculado">
          <p>
            La mayor parte del sitio consulta la API en el momento en que la abres. Pero
            algunas cifras exigen recorrer millones de registros y tardarían minutos, así
            que se calculan <strong>una vez al día</strong> y se guardan. Esas las ves con
            hasta <strong>24 horas de antigüedad</strong>:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>El reparto nacional por tipo de bien o servicio (clasificación UNSPSC) del Panorama y de Rankings.</li>
            <li>Las adiciones de valor, que exigen cruzar contrato a contrato dos conjuntos de datos.</li>
            <li>El ranking nacional de contratistas.</li>
            <li>
              Las cifras del Panorama nacional, la concentración y la evolución, guardadas
              en la caché del servidor.
            </li>
          </ul>
          <p>
            El ranking de contratistas y las adiciones del mapa muestran su fecha de
            cálculo en pantalla. <strong>Los demás todavía no</strong>, y deberían: queda
            anotado aquí como lo que es, un pendiente.
          </p>
          <p>
            Guardar estas copias tiene además una ventaja que se vio el 5 de agosto de
            2026, cuando datos.gov.co estuvo caído: el Panorama nacional siguió en pie. Y
            cuando una cifra sí depende de la fuente y la fuente no responde, la
            plataforma lo dice — nunca deja un vacío que se pueda confundir con "aquí no
            se contrata nada".
          </p>
        </Regla>
      </Bloque>

      <Bloque id="exclusiones" titulo="¿Qué dejamos por fuera?" tono="warning" icono="alerta">
        <p>
          SECOP contiene registros que no representan contratación real, y otros con
          errores de digitación evidentes. Si no los filtráramos, las cifras nacionales
          quedarían distorsionadas. Estas son todas nuestras exclusiones:
        </p>

        <div>
          <Regla titulo="Contratos que no están vigentes">
            <p>
              Excluimos los estados <strong>Borrador</strong>,{' '}
              <strong>Cancelado</strong>, <strong>enviado Proveedor</strong> y{' '}
              <strong>En aprobación</strong>: no son contratación real.
            </p>
            <p>
              <strong>Por qué importa:</strong> sumarlos contaría como contratado lo que
              nunca llegó a firmarse.
            </p>
          </Regla>

          <Regla titulo="Filas repetidas y registros de prueba en SECOP I">
            <p>
              SECOP I no trae una fila por contrato: un mismo contrato puede aparecer varias
              veces, una por cada código de proyecto o en copias idénticas. Sumar la columna
              de valor contaba unos <strong>$141 billones de más</strong>. Cada día recorremos
              la fuente, medimos lo que sobra y lo descontamos del total nacional y de cada
              lugar. Con filtro de entidad y en los listados no se puede descontar, y ahí
              esas filas siguen dentro.
            </p>
            <p>
              Excluimos además la entidad <strong>"No Definido"</strong>, con objetos como
              "PRUEBA" y un solo registro de $25 billones, y el{' '}
              <strong>convenio de cofinanciación de la Línea 2 del Metro de Bogotá</strong>: fija
              aportes entre la Nación y el Distrito y no contrata a nadie. El convenio se
              puede seguir encontrando en Investigar.
            </p>
          </Regla>

          <Regla titulo="Fechas imposibles">
            <p>
              Descartamos fechas de fin con año anterior a 2000 (hay registros con "año
              205" o "año 25") y aquellas anteriores a la fecha de inicio del propio
              contrato. Estos últimos, unos 700, se muestran aparte como alerta.
            </p>
          </Regla>

          <Regla titulo="Días de prórroga absurdos">
            <p>
              En Adiciones descartamos valores superiores a 3.650 días (10 años). Existen
              registros con 730.546 días — unos dos mil años.
            </p>
          </Regla>

          <Regla titulo="El contratista &quot;No Definido&quot;">
            <p>
              Unos 17 mil contratos no tienen NIT o cédula registrada y SECOP los agrupa
              bajo esa etiqueta. Al ordenar por contratista aparecían como un falso
              contratista gigante, así que los excluimos de ese ranking.
            </p>
            <p>
              Pero excluirlos del ranking no los hace desaparecer: involucran más de
              $100 billones y en ellos <strong>no se puede saber quién recibió el dinero
              público</strong>. Por eso tienen su propia alerta.
            </p>
          </Regla>

          <Regla titulo="Valores implausibles">
            <p>
              Cuando el valor registrado es exactamente ×100, ×1.000 o ×10.000 el valor
              original del proceso, o cuando creció más de 500%, lo tratamos como error de
              digitación y no como adición. Estos casos se muestran aparte en Errores en
              SECOP.
            </p>
            <p>
              Si además del múltiplo hubo una adición (el valor es ×100, ×1.000 o ×10.000 el
              del proceso, más hasta un 50%) y lo pagado no llega a la décima parte, el
              contrato sale también de todas las cifras: son 48 contratos y unos{' '}
              <strong>$10,7 billones</strong> que no existen. Uno de ellos, un mantenimiento
              de la Armada con proceso de $2.400 millones registrado en $3,48 billones,
              ponía a su contratista entre los diez que más reciben del país.
            </p>
          </Regla>

          <Regla titulo="Muestras demasiado pequeñas">
            <p>
              En el mapa excluimos departamentos con menos de 100 contratos en la base de la tasa:
              una tasa calculada sobre 20 contratos no es comparable con una sobre 150.000.
            </p>
          </Regla>
        </div>
      </Bloque>

      <Bloque id="calculos" titulo="¿Cómo se calcula cada cifra?" tono="primary" icono="digitos">
        <div>
          <Regla titulo="Contratos vencidos — y por qué no los llamamos &quot;en mora&quot;">
            <p>
              Un contrato figura como vencido si cumple tres condiciones: sigue abierto
              ("En ejecución", "Modificado" o "cedido"), su fecha de fin pasó hace más de 30 días, y{' '}
              <strong>no hay evidencia de que haya terminado</strong>.
            </p>
            <p>
              Los 30 días son un margen para que la entidad registre el cierre y las últimas
              facturas. Lo usamos desde enero de 2027: cientos de miles de contratos terminan el
              31 de diciembre, y al día siguiente aparecían todos como vencidos.
            </p>
            <p>
              Hasta diciembre de 2026 solo contábamos los que estaban "En ejecución". Faltaban
              muchos: cuando a un contrato le cambian el plazo o el valor, SECOP lo pasa a
              "Modificado", y son sobre todo las obras grandes. Los suspendidos van aparte,
              porque su plazo está detenido. Los créditos con bancos no cuentan: un préstamo
              no se factura ni se entrega.
            </p>
            <p>
              Esa última condición excluye los contratos con pago registrado del 100%: si
              ya se pagó todo, casi con certeza se ejecutó, aunque nadie actualizara el
              estado. El razonamiento es asimétrico a propósito: un pago completo{' '}
              <em>sí</em> prueba que terminó, pero la ausencia de datos de pago{' '}
              <em>no</em> prueba lo contrario, porque ese campo está muy incompleto.
            </p>
            <p>
              Aun así evitamos la palabra "mora", que sugiere incumplimiento. Con la
              definición amplia, cerca de cuatro de cada cinco contratos que figuran
              abiertos ya pasaron su plazo — pero dos de cada tres vencidos lo están desde
              hace más de un año, y en su mayoría son contratos terminados cuyo registro
              nadie cerró. Por eso destacamos solo los que vencieron hace 1 a 6 meses y
              mostramos los tres por separado.
            </p>
            <p>
              La tasa de plazo vencido compara los vencidos hace 1 a 6 meses con ellos mismos más
              los contratos abiertos que siguen en plazo o terminaron hace menos de 30 días.
              Es la misma en el Panorama, el mapa y las ciudades.
            </p>
            <p>
              Lo que está <strong>sin facturar</strong> es el valor de esos vencidos recientes menos lo
              que ya tiene facturas aprobadas, y su porcentaje se mide sobre el valor de la misma base: esos
              vencidos más los contratos en plazo o terminados hace menos de 30 días.
            </p>
          </Regla>

          <Regla titulo="Contratos con plazo vigente">
            <p>
              Son los que siguen corriendo hoy, de SECOP II y SECOP I. No usamos el estado "En
              ejecución" porque la mayoría de esos contratos ya pasó su plazo, y SECOP I no lo
              tiene. Es el valor total de cada contrato, no lo que se gasta este año: una
              concesión a 30 años cuenta completa.
            </p>
          </Regla>

          <Regla titulo="Adiciones de costo">
            <p>
              Adición = valor actual del contrato − valor original del proceso. El valor
              original sale del <strong>valor adjudicado</strong> en procesos competitivos,
              o del <strong>precio base</strong> en contratación directa, donde no hay
              adjudicación porque no hubo concurso. Cada fila indica cuál se usó.
            </p>
            <p>
              Descartamos el método que sugería nuestra arquitectura original (inferirlo
              del <code>saldo_cdp</code>) porque ese campo resultó inservible: a veces
              equivale al valor del contrato, a veces es cero, y a veces es la partida
              presupuestal completa.
            </p>
          </Regla>

          <Regla titulo="Adiciones de tiempo">
            <p>
              Usamos el campo <code>dias_adicionados</code>. El plazo original se estima
              como (fecha fin − fecha inicio) − días añadidos. Advertencia: ese campo es
              incompleto — hay contratos que reportan 0 días añadidos aunque su historial
              de modificaciones registre prórrogas reales. Por eso el detalle de cada
              contrato muestra el historial completo, que es más confiable.
            </p>
          </Regla>

          <Regla titulo="Sin competencia">
            <p>
              Proporción de contratos adjudicados por "Contratación directa" o
              "Contratación Directa (con ofertas)".{' '}
              <strong>Que un contrato sea directo no lo hace irregular</strong>: la ley lo
              permite para servicios profesionales, urgencias y otros casos. Lo que
              observamos es su peso relativo.
            </p>
            <p>
              La "urgencia manifiesta" no aparece como modalidad propia en SECOP II: es
              una causal dentro de la contratación directa.
            </p>
            <p>
              En el Panorama no se cuentan los créditos con bancos (tipo «Crédito»): van
              siempre por contratación directa porque la ley no prevé concurso para un
              préstamo, y su valor enorme inflaba el porcentaje del valor sin concurso.
            </p>
            <p>
              Se mide solo en SECOP II. Buena parte de SECOP I figura como "Régimen Especial",
              que mezcla procesos con y sin competencia, y sumarla bajaría el porcentaje sin
              que hubiera más concurso. Por eso SECOP I se muestra aparte y nunca se promedia.
              Por la misma razón el régimen especial de SECOP II (14 de cada 100 contratos)
              no cuenta como contratación directa.
            </p>
          </Regla>

          <Regla titulo="Rankings de contratistas">
            <p>
              Agrupamos por NIT o cédula, <strong>nunca por nombre</strong>: los nombres no
              están normalizados en SECOP, donde "XYZ SAS" y "X.Y.Z. S.A.S." son la misma
              empresa escrita distinto.
            </p>
          </Regla>

          <Regla titulo="Mapa de plazo vencido por departamento">
            <p>
              La misma tasa de plazo vencido del Panorama, calculada para cada
              departamento. El mapa siempre muestra el país completo, sin recortarse con el
              filtro geográfico.
            </p>
          </Regla>

          <Regla titulo="Evolución en el tiempo">
            <p>
              Agrupa por fecha de firma. Enero dispara el conteo porque es cuando las
              entidades firman en masa los contratos de prestación de servicios del año —
              verificamos que es un fenómeno real y no una carga masiva de datos. Los
              períodos recientes suelen estar incompletos por el rezago con que las
              entidades registran, y el período en curso se excluye.
            </p>
          </Regla>
        </div>
      </Bloque>

      <Bloque id="limites" titulo="¿Qué NO se puede concluir?" tono="danger" icono="lupa">
        <p>
          Tan importante como lo que mostramos es lo que no se puede afirmar con esta
          información:
        </p>
        <ul className="max-w-3xl list-disc space-y-2.5 pl-5 marker:text-danger">
          {[
            ['Que un contrato sea corrupto.', 'Las alertas señalan patrones que merecen revisión, no delitos. Determinar responsabilidad es competencia de los órganos de control y la justicia.'],
            ['Que no se pagó un contrato.', 'El campo de pagos está muy incompleto: incluso entre contratos "Cerrado", uno de cada tres reporta $0 pagado, algo imposible en la práctica. Ausencia de dato no es evidencia de ausencia de pago.'],
            ['Que una entidad contrata mal por tener contratación directa alta.', 'Depende de qué contrata. Una entidad cuyo trabajo es sobre todo profesional tendrá naturalmente más contratación directa.'],
            ['Que la contratación cayó en los últimos meses.', 'Los meses recientes están incompletos porque las entidades tardan en registrar en SECOP.'],
            ['Que un contrato vencido está paralizado.', 'Puede haber terminado y nadie actualizó el registro. Es, de hecho, el caso más frecuente.'],
          ].map(([negrita, resto]) => (
            <li key={negrita}>
              <span className="font-bold">{negrita}</span>{' '}
              <span className="text-textSecondary">{resto}</span>
            </li>
          ))}
        </ul>
      </Bloque>

      <Bloque id="construccion" titulo="¿Cómo se hizo la plataforma?" tono="success" icono="constructor">
        <p>
          El código de esta plataforma fue{' '}
          <strong>desarrollado con asistencia de Claude</strong>, el modelo de lenguaje de
          Anthropic. Lo decimos porque es información que un lector crítico querría tener,
          y porque cambia dónde conviene buscar errores.
        </p>
        <p>
          <strong>Ninguna cifra de este sitio la calcula una inteligencia artificial.</strong>{' '}
          Los conteos y los valores salen de los datos abiertos del Estado, consultados en el
          momento o una vez al día.
        </p>
        <p>
          Sí la usamos en dos partes de la <strong>búsqueda</strong>. Una convierte lo que
          escribes en filtros, que quedan a la vista y puedes quitar. La otra busca en la prensa
          y en páginas oficiales, y resume cada fuente con su enlace; también lo hace en la ficha
          de un contrato, si tocas «Buscar noticias» (ahí se envían los datos del contrato, sin el
          nombre del contratista si es una persona). Lo que escribes al buscar se envía a Claude,
          así que no pongas datos personales. Una IA se puede
          equivocar: revisa los filtros y abre la fuente.
        </p>
        <p>
          La consecuencia práctica es que{' '}
          <strong>el riesgo está en los criterios, no en los números</strong>: si una
          consulta está mal planteada, devolverá con toda exactitud una cifra que responde
          a la pregunta equivocada. Por eso cada criterio de cálculo está escrito en esta
          página, y por eso varias cifras que parecían obvias se corrigieron al
          verificarlas contra la fuente. Esa verificación es lo que sostiene el dato — no
          la herramienta con la que se escribió el código.
        </p>
      </Bloque>

      <Bloque id="correcciones" titulo="¿Viste un error?" tono="success" icono="noticias">
        <p>
          <strong>Es probable que en algo estemos equivocados.</strong> Trabajamos sobre
          datos con errores de digitación, campos incompletos y categorías ambiguas, y
          cada decisión metodológica de esta página es discutible.
        </p>
        <p>
          Si detectas un error — en una fórmula, en la interpretación de un campo, en un
          contrato mal clasificado — avísanos. Que un tercero pueda corregirnos no es una
          debilidad de la plataforma: es lo que la hace confiable.
        </p>
        <p className="text-textSecondary">
          Al reportar, ayuda mucho incluir el enlace a la sección donde viste el problema
          y, si aplica, la referencia del contrato.
        </p>
        <div className="pt-2">
          <Link
            to="/reportar"
            className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 font-semibold text-bg hover:bg-primary/90"
          >
            Enviarnos una corrección
          </Link>
        </div>
      </Bloque>

      <p className="text-nota text-textSecondary pt-2">
        Última revisión de esta metodología: diciembre de 2026.
      </p>
      </div>
    </div>
  )
}
