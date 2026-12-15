// Limpieza de los textos de SECOP para MOSTRARLOS. Nunca para consultar: el
// nombre de una entidad es la clave con la que se filtra y se arma el enlace
// a su perfil, y "GOBERNACION DEL HUILA*" con asterisco es como está en la
// fuente. Aquí solo se quita lo que estorba al leer.
//
// Salió de la revisión del sitio de nov 2026, que encontró:
//   - Símbolos pegados al nombre: "GOBERNACION DEL HUILA*", "DEPARTAMENTO DEL
//     ATLANTICO**", "DEPARTAMENTO DE ANTIOQUIA//", "SANIDAD MILITAR+", un
//     punto final ("SERVICIOS PÚBLICOS."), "S.A.S.." y nombres enteros entre
//     paréntesis ("(Secretaría Distrital de Integración Social)").
//   - Dobles espacios: "CONSORCIO YDN  ARN".
//   - La coma cambiada por punto y coma en la exportación de datos abiertos:
//     "2;65 KM", "San Martín; Cesar", "MEJORAMIENTO; MANTENIMIENTO".
//   - Las tildes de SECOP I convertidas en minúscula: "PRESTACIoN",
//     "CONTADOR PuBLICO", "BOYACa".

const TILDE = { a: 'Á', e: 'É', i: 'Í', o: 'Ó', u: 'Ú', n: 'Ñ' }

// Una palabra en mayúsculas con UNA sola minúscula, que es una vocal o una n:
// es la tilde (o la eñe) que se perdió. Se exigen al menos dos mayúsculas para
// no tocar palabras normales como "De" o "La".
function recuperarTildes(texto) {
  return texto.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/g, (palabra) => {
    const minusculas = palabra.match(/[a-záéíóúüñ]/g) || []
    if (minusculas.length !== 1) return palabra
    const m = minusculas[0]
    if (!TILDE[m]) return palabra
    if ((palabra.match(/[A-ZÁÉÍÓÚÜÑ]/g) || []).length < 2) return palabra
    return palabra.replace(m, TILDE[m])
  })
}

export function limpiarTexto(texto) {
  if (texto == null) return texto
  return recuperarTildes(
    String(texto)
      // "2;65 KM" → "2,65 KM"; el resto de punto y coma, como coma.
      .replace(/(\d);(\d)/g, '$1,$2')
      .replace(/\s*;\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .trim(),
  )
}

// Nombres escritos enteros en mayúsculas ("DISTRITO ESPECIAL INDUSTRIAL Y
// PORTUARIO DE BARRANQUILLA"): en tablas y listas se leen como gritos y
// cansan (revisión de nov 2026). Se pasan a mayúscula inicial, con los
// conectores en minúscula y las siglas intactas. Solo si el nombre viene casi
// todo en mayúsculas: "Fe y Alegría" ya está como debe.
const SIGLAS = new Set(`SAS SA SCA ESP ESE IPS EPS ICBF SENA DIAN DANE INVIAS ANI IDU EAAB EPM ETB
  EMCALI UNGRD ICETEX ADRES FINDETER FONADE INPEC USPEC IGAC UAE UT CI ONG JAC ARL EICE ICA INS FNA
  UNP SAE DPS EDUBAR ESAP UAESP IDRD SDIS CAR CRA CVC CAS DAPRE MINTIC TIC NIT BID ONU OEI PNUD FAO
  OIM IPSE ISA EAT EMSA EMPAS AMB SITP TM IDIGER IDPC IDEAM INCI INSOR COLDEPORTES RTVC SIC UGPP
  DNP DAFP CNSC FGN SAS. LTDA. II III IV VI VII VIII IX XI XII
  IE IED IEM INEM CASD ITM ESU UPTC CINDE ICFES ICANH IDEP IET IESFA PAE ZOMAC BIC EDS CTA ESAL CENAC
  RNEC ANLA ANH UPRA UPME APC FONAM IPC FAC ARC CACOM ESM ASPC BASPC EPMSC DIGSA CAMU HUV IMDER INDER
  IMDERS IMDERT IMRD IDER IDERF IERD IRDS ICRD ICTRD IBAL EMTEL ESSMAR DAGMA IPES CIS EDU EDUR EDUP
  EDRU UNE PAP RAP DADSA DTCA DTPA DTAM ITBOY ITRC SETP ICCU CPAMS ESPD APEC ACPC CIDTCA IMTRAC AAPSA
  AMV EPU EMTSI ESPMP HMEP CRIT MADS HIDC IDCBIS IMC ABC ETCR ETCRS CONPES PTAR PTAP CDA CDI QHSE
  BBVA BPO IBM AREMCA EDUBAR`.split(/\s+/))
const CONECTORES = new Set('de del y e en para por a al con o u sin sobre entre'.split(' '))
// Los artículos solo tras una preposición: "Secretaría de la Mujer", pero
// "Club PFC Las Palmas", donde son parte del nombre propio.
const ARTICULOS = new Set('la las los el'.split(' '))
const PREPOSICIONES = new Set('de en para por a con sin sobre entre'.split(' '))

function mayusculaInicial(palabra) {
  return palabra.charAt(0).toUpperCase() + palabra.slice(1).toLowerCase()
}

function aTitulo(nombre) {
  const letras = nombre.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) || []
  const mayusculas = nombre.match(/[A-ZÁÉÍÓÚÜÑ]/g) || []
  if (letras.length < 4 || mayusculas.length / letras.length < 0.8) return nombre
  const tokens = nombre.split(' ')
  return tokens
    .map((token, i) =>
      // Cada trozo entre guiones, barras o paréntesis por separado.
      token.replace(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9.&]+/g, (w) => {
        const sinPunto = w.replace(/\.$/, '')
        if (/\d/.test(w)) return w
        if (/[A-Za-zÑ]\.[A-Za-zÑ]/.test(w)) return w.toUpperCase() // S.A.S., D.C.
        if (SIGLAS.has(w.toUpperCase()) || SIGLAS.has(sinPunto.toUpperCase())) {
          return /^LTDA/i.test(w) ? mayusculaInicial(w) : w.toUpperCase()
        }
        const minuscula = w.toLowerCase()
        if (i > 0 && token === w) {
          if (CONECTORES.has(minuscula)) return minuscula
          if (ARTICULOS.has(minuscula) && PREPOSICIONES.has(tokens[i - 1].toLowerCase())) return minuscula
        }
        if (!/[AEIOUÁÉÍÓÚÜaeiouáéíóúü]/.test(w)) return w.toUpperCase() // sin vocales: sigla
        return mayusculaInicial(w)
      }),
    )
    .join(' ')
}

export function limpiarNombre(nombre) {
  if (nombre == null) return nombre
  let s = limpiarTexto(nombre)
  // Entre paréntesis de punta a punta.
  const entre = s.match(/^\((.*)\)$/)
  if (entre && !entre[1].includes(')')) s = entre[1].trim()
  // Símbolos sueltos al final o al principio.
  s = s.replace(/[\s*/+\\_,;:-]+$/, '').replace(/^[\s*/+\\_,;:.-]+/, '')
  // Un dígito pegado al final de una palabra: "USPEC1", "ESE HOSPITAL LAURA
  // PERDOMO DE GARCIA2". Con espacio ("JUZGADO 1") puede ser parte del nombre
  // y no se toca.
  s = s.replace(/([A-Za-zÁÉÍÓÚÑáéíóúñ]{4,})\d$/, '$1')
  // Puntos repetidos ("S.A.S..") y punto final tras una palabra entera
  // ("PÚBLICOS."), pero no el de una sigla ("S.A.", "LTDA.").
  s = s.replace(/\.{2,}$/, '.')
  if (/[A-Za-zÁÉÍÓÚÑáéíóúñ]{5,}\.$/.test(s) && !/\b(LTDA|Ltda)\.$/.test(s)) s = s.slice(0, -1)
  return conTildes(aTitulo(s))
}

// Departamentos y capitales que SECOP escribe sin tilde ("Departamento del
// Atlantico", "Alcaldia de Ibague"). Es una lista cerrada de nombres
// propios, así que se puede reponer la tilde sin adivinar. Solo palabras
// enteras y con mayúscula inicial: "BOLIVAR" ya pasó por aTitulo.
const TILDES = Object.fromEntries(
  `Atlántico Bolívar Boyacá Caquetá Chocó Córdoba Guainía Quindío Vaupés Nariño
  Bogotá Medellín Ibagué Cúcuta Popayán Montería Quibdó Bucaramanga Valledupar
  Alcaldía Gobernación Educación Institución Región Nación Rehabilitación
  Policía Atención Corporación Administración Dirección Gestión Información
  Electrificadora Público Pública Públicos Públicas Técnico Técnica Básica
  Tecnológico Tecnológica Tecnología Ingeniería Asociación Fundación Construcción`
    .split(/\s+/)
    .map((w) => [w.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), w])
    .filter(([sin, con]) => sin !== con),
)

function conTildes(s) {
  return s.replace(/[A-Za-z]+/g, (w) => {
    const con = TILDES[w] ?? TILDES[w.charAt(0).toUpperCase() + w.slice(1)]
    if (!con) return w
    // Conserva la capitalización: "alcaldia" → "alcaldía".
    return w.charAt(0) === w.charAt(0).toLowerCase() ? con.charAt(0).toLowerCase() + con.slice(1) : con
  })
}
