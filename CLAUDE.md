# El Veedor — guía para trabajar en este repositorio

Plataforma de veeduría ciudadana de la contratación pública de Colombia (SECOP II y
SECOP I, datos abiertos de datos.gov.co). Principio: **señala patrones, no acusa**.
Las conversaciones con el dueño del proyecto son en español; las respuestas también.

## Reglas de trabajo

- **Identidad de git:** commitear siempre como CiudadanoKane:
  `git -c user.name=CiudadanoKane -c user.email=306812831+CiudadanoKane@users.noreply.github.com commit ...`.
  Nunca un correo personal: el proyecto es anticorrupción y el autor teme represalias.
  La difusión va desde las cuentas de El Veedor, nunca personales.
- **Publicar = push a `main`** (Vercel despliega solo). Cada publicación necesita la
  aprobación explícita del dueño, aunque antes haya aprobado otra.
- **Rama de trabajo del rediseño:** `ideas-lectura`. Tiene vista previa propia en Vercel
  (dirección de la rama, pide iniciar sesión en Vercel). Se sube con
  `git push origin ideas-lectura`; eso no toca elveedor.co.
- **No commitear el `package-lock.json`** que cambie un `npm install` local
  (`git checkout -- package-lock.json`). `.env` y `.env.local` tienen secretos: no
  imprimirlos.
- `gh` no tiene permiso `workflow`: los cambios en `.github/workflows` los hace el dueño
  en GitHub. Lo de los paneles de Vercel, GitHub y Anthropic, también.
- **Vercel: tope de 12 funciones** en `api/` (hoy 8, tras quitar las de Señales).
- Nada se implementa sin aprobación. **Las sugerencias de diseño del dueño suelen ser
  ideas para probar, no órdenes:** probarlas y dar una valoración franca (qué gana, qué
  pierde, si se recomienda); si de entrada no va a aportar, decirlo antes de construir.
- Verificar en el navegador (teléfono 375 px y escritorio 1366 px) antes de dar algo por
  hecho, y correr `npx eslint src --quiet` y `npx vitest run`.

## Criterios visuales (dic 2026)

**Identidad que se conserva:** azul tinta, letra Manrope, tono sobrio. Se probaron y se
descartaron: otras letras, fondo crema, fondos teñidos por tarjeta (desordenan), bordes de
color, barra o línea de color arriba o al lado de la tarjeta, título con línea, 3D, mapas
de rectángulos, diagramas de flujo.

**Tarjeta (`.modulo`):** blanca, esquinas redondeadas, borde fino y sombra suave abajo a
la derecha. El color de cada tema va **solo** en el ícono, la cifra grande, las barras y
las etiquetas sólidas. Temas: azul = dinero / quién; ámbar = cómo se escoge (sin
concurso); rojo = plazos vencidos; verde = registro y cierre.

**Organizar por preguntas:** cada tarjeta responde una pregunta («¿Cuánto se contrata?»,
«¿Se cumplen los plazos?») con **una cifra principal grande**; lo demás la acompaña. Cada
dato con la forma que mejor lo muestra (cifra, barra, cuadros de 10, barra partida, lista
con puesto), no todo igual. Las explicaciones largas van en «¿Cómo se calcula esto?» o en
«Ver detalle», no en la vista.

**Lectura guiada:**
- Pocos tamaños de letra (cifra grande, texto, nota). Cifras clave en negrita dentro de
  la frase y sin partirse entre renglones.
- La cifra grande lleva su unidad en el mismo renglón («**+807%** de plazo»).
- Comparación con el país: **una barra con una marca negra rotulada «País X%»**, más una
  etiqueta sólida («13 puntos más que el país», roja si peor, verde si mejor, gris si
  menos de 2 puntos). Para tasas muy pequeñas, comparar en veces, no en puntos.
- Barras: gruesas y redondeadas; deben medir contra un 100% claro. Si no hay un 100%
  claro (rankings), no usar barra contra el primero: usar el **podio proporcional** de los
  tres primeros y la pastilla «N veces el siguiente» solo donde hay un salto (≥ 1,3).
- Animaciones cortas (aparecer al bajar, cifras que cuentan, barras que crecen) y
  respetando «reducir movimiento».

**Espacio y teléfono:**
- **Nunca desplazamiento horizontal:** ni tablas con barra lateral ni filas de chips que
  se deslizan. Envolver, plegar, abreviar o pasar a tarjetas. Si una tabla no cabe, se
  muestra como tarjetas (DataTable lo hace solo). Sin
  excepciones: la tabla deslizable de Investigar se probó y se descartó (dic 2026).
- En el teléfono, el primer elemento de una lista debe verse en la primera pantalla.
  Controles en un renglón que se lee como frase («Contratos firmados en los últimos 5
  años») o un selector «Ver: … ▾»; nada de tres filas de botones antes del dato.
- Sin tarjeta dentro de tarjeta en el teléfono; sin listas de un dato por renglón que no
  aporten. Listas largas: 10 al inicio y «Ver más».
- Tarjetas de lista: toda la tarjeta es tocable y lleva a un solo lugar; «Ver detalle»
  despliega datos **solo del tema de esa lista** y, si se puede, un caso concreto
  revisable (el contrato, con enlace a SECOP).

- Todo lo que se despliega termina con «Ocultar» (`BotonOcultar` + `volverA`), que devuelve
  a donde se abrió.

**Controles y cifras:**
- El lugar elegido va en amarillo (`bg-lugar`) en la barra de arriba; «Colombia», sin relleno.
- Las barras de conjunto (`ListaBarra apilada`) se tocan: un globo dice qué es el tramo.
- Las comprobaciones de que las filas suman lo de su tarjeta son internas (`Cierre` avisa solo
  en la consola de desarrollo). Una diferencia que el lector sí ve entre dos tarjetas se
  explica en una frase, sin tecnicismos.
- Selectores de orden o vista debajo del título, a la izquierda y con etiqueta
  («Ordenar por:», «Fuente:») — `FilaControl`. Sin repetir la palabra de la etiqueta.
- Plata siempre con `formatCOP` / `formatCOPLista` / `formatCOPCorto`: desde 100 en su
  unidad se trunca el decimal; nunca «B» ni «M» sueltas (se leen como billion); en una
  misma lista, una sola unidad.
- Nombres de SECOP con `limpiarNombre`; en espacios estrechos `nombreCorto` (siglas
  conocidas, «Distrito de Barranquilla», «Gobernación del Atlántico», sin S.A.S.), con el
  nombre completo en el título.
- Investigar: cada clase de control tiene su forma (aprobado 28 dic 2026). Filtro rápido =
  ícono redondo con el color de su tema; filtro puesto = etiqueta rectangular con ×; fuente
  y vista = grupo gris; el azul pleno queda para «Buscar» y «Aplicar». «Aplicar» cierra el
  panel y lleva a los resultados. Contratación directa en ámbar, salvo créditos con bancos.
- Ventana de filtros (`PanelFiltros.jsx`): cada grupo es una pregunta («¿Qué tipo de
  contrato?»), lo más usado se toca y el resto va en una lista corta; opción puesta = borde
  y fondo azul claro. En el teléfono sube desde abajo (`<dialog>`), con el botón siempre a la
  vista y la cuenta de contratos; en escritorio, columnas sueltas, no cuadrícula. Lugar: botón negro con buscador (`SelectorLugar.jsx`).
- Tipo de contrato: pastilla con ícono y palabra; si SECOP dice «Otro», se deduce del
  objeto y se marca como estimado («≈ Obra», borde punteado).

## Datos: trampas conocidas

- Departamento y ciudad en SECOP son la **sede de la entidad**, no dónde se gasta.
- SECOP I repite contratos en varias filas y tiene registros de prueba.
- El sector de la entidad no es el tema del contrato (usar UNSPSC).
- Los datasets pueden quedar truncados sin error: revisar `count(*)`.
- La API distingue tildes en búsquedas de texto.

## Carga y unidades (30 dic 2026)

- **Perfiles por partes:** la ficha sale con el resumen de SECOP II y cada tarjeta llega
  sola (`hooks/usePartes.js` + `<Parte>` en `Tarjetas.jsx`). No volver a un solo
  `Promise.all`: SECOP a veces se demora 17 s en una consulta y retiene toda la página.
- **Listas nacionales de Alertas** (adiciones de costo, de plazo y las dos a la vez) salen de
  `public/adiciones-ambitos/_*-nacional.json` y los resúmenes del Panorama por lugar
  (`_panorama-*.json` y `_secop1-lugares.json`, de `scripts/panorama-lugares.mjs`), que escribe `scripts/calcular-adiciones.mjs`
  cada día; si falta el archivo, se consulta en vivo. Ese script corre sin `npm install`: lo
  que importe no puede usar React y sus rutas llevan `.js`.
- **Reintentos:** los hace `socrataClient.js` (tres intentos en total, con espera) y React
  Query no repite encima (`lib/errores.js`). Los mensajes a la persona salen de
  `mensajeDeError`, nunca del error crudo.
- **Lo que está muy abajo** (gráfica, mapa, ciudades) va en `<AlAcercarse>`: su código y sus
  datos se piden al acercarse.
- **Selectores dentro de una frase:** siempre `components/ui/Selector.jsx`, nunca un `<select>`
  suelto. Mide lo que mide la opción elegida, con letra del tamaño del texto; el `<select>`
  nativo va encima, transparente y a 16 px (sin eso el iPhone amplía la página). En el
  teléfono la frase cabe en UN renglón: una opción larga lleva un tercer texto, corto.
- **Barras angostas:** una sola unidad para todas, dicha en el título (`unidadDeBarras`).
  Nada de «mil M».
- **Dominio:** elveedor.co. `vercel.json` redirige el-veedor.vercel.app, salvo `/api`.

## Estado y siguientes pasos (18 dic 2026)

Publicado en elveedor.co el 18 dic 2026: Panorama, perfiles de entidad y contratista,
ficha del contrato, Alertas, Errores, Rankings (podio, «veces el siguiente», detalle por
tema), barra superior de un renglón en el teléfono, «Volver» flotante. Se **retiraron**
«Señales del día» y «Graficar» (sus rutas redirigen).

**Investigar** (`/investigar`, `src/pages/Investigar.jsx` + `src/hooks/useInvestigar.js`)
es la herramienta central: al entrar muestra una tabla de contratos como base de datos.
- Filtros iniciales: el lugar de la barra de arriba y los últimos 12 meses (`desde`); todo
  vive en la URL (q, fuente, periodo=todo, desde, hasta, entidad, contratista,
  modalidad, tipo, estado, valorMin, valorMax, segmento, orden, dir, p, vista,
  agrupar, medida, abierto, ia, numero, sector, tema, quien, plazo, prorroga, competencia,
  nivel). Otras páginas enlazan a vistas filtradas.
- Caja de búsqueda con IA (`/api/buscar-ia?interpretar=1`, solo en producción) que llena
  los filtros. Un n.º de proceso (`numero`) muestra sus contratos de SECOP II, SECOP I y
  procesos en lugar de la tabla, en la misma página.
- Los últimos 12 meses son solo para la tabla inicial: una frase sin fecha busca en todos los
  años (`periodo=todo`).
- SECOP II por defecto, SECOP I en pestaña. Páginas de 50 (`$offset`), orden por firma o
  valor, la fila abre la ficha.
- Vista Gráfica: grafica lo filtrado y lo dice arriba. Sin elección propia, se agrupa según
  los filtros (`lib/filtrosInvestigar.js`): por año, por mes o, en un solo mes, por entidad.
  Tocar una barra filtra la lista.
- «Obra paralizada» salió de Alertas (23 dic 2026): las obras vencidas se ven en «Contratos
  vencidos» (`tipo=Obra`) y las suspendidas, en Investigar.
- CSV directo de datos.gov.co con los mismos filtros (columnas crudas, hasta 50.000).
- Búsqueda completa en la misma página (`components/investigar/BusquedaCompleta.jsx`):
  con texto suma bajo la tabla los documentos anexos, las palabras no juntas y lo que nombra
  la prensa (estas dos si hay menos de 5), lo adjudicado sin contrato y las noticias.
  `/investigar/ampliada` y `/buscar` redirigen a Investigar (dic 2026; `Buscar.jsx` se borró).
- «Buscar noticias» en la ficha (`NoticiasContrato.jsx`, `lib/noticiasContrato.js`): solo al tocarlo,
  separa «este contrato» de «contexto» y **nunca envía el nombre de una persona natural**.
  El número que cita una noticia se busca entre procesos Y contratos (`lib/numeroEnSecop.js`): en
  SECOP son distintos. Si SECOP no responde, no se dice que «no está».
- Por debajo de 1024 px, una tarjeta por contrato (`TarjetasContratos.jsx`) y el orden en un
  selector. Se probó una tabla que se deslizaba de lado, con columnas a elección, y el dueño
  la descartó (23 dic 2026): no se veía la información de un vistazo. Nada se desliza de lado.
- El texto se busca por el índice (`consultasDeTexto`: `$q` + frase exacta, una consulta por
  escritura de tilde, sin repetir contratos). Una frase poco común responde en ~1 s en todo el
  país; una palabra muy común («hospital») puede tardar un minuto en contarse la primera vez: la
  tabla no espera y la página lo avisa a los 8 s. Con otras formas de decirlo (`terminos`) sigue
  la condición completa.

Siguen, en orden:
1. Revisar Investigar en producción (la IA solo se puede probar ahí). De la respuesta de la
   IA a los filtros: `lib/interpretacion.js` (con pruebas). Quita del texto el lugar y el
   tipo que ya son filtro, activa filtros según la pregunta y, si la frase trae menos de 5
   contratos y hay lugar, suma los `terminos` de la IA avisándolo. El texto también se busca
   en el nombre del contratista. Límite de uso: una cuenta por clase de llamada.
2. Entrega 2 de Investigar: los filtros por señales ya están (`lib/senalesInvestigar.js`:
   quién recibe, plazo, prórroga, competencia y nivel, en las dos fuentes). Faltan el de
   adición de presupuesto (está en otro conjunto de datos), más órdenes, y el enlace «Ver sus contratos prorrogados» desde Rankings → Quién más
   prorroga. Considerar el CSV con nombres de columna legibles.
3. Tutoriales de uso sobre la página real, en Aprende.

Aprende enseña con casos: cinco contratos reales en `src/lib/casosAprende.js`, donde primero se
decide y después se explica. Son datos copiados a mano: revisarlos cada cierto tiempo y cambiar
`FECHA_CASOS`. En los casos que dejan dudas no se nombra al contratista privado.

**Contrato abierto** = `ESTADOS_ABIERTOS` (`constants.js`): En ejecución, Modificado, Prorrogado y
cedido. Vencidos, plazo vigente, mapa, ciudades, categorías y Errores usan `ABIERTO_SOQL`; no
escribir `estado_contrato = 'En ejecución'` a mano. Suspendido va aparte.
Los créditos con bancos (`NO_ES_CREDITO`, en `soql.js`) no cuentan como vencidos.
Vencido = terminó hace más de 30 días (`DIAS_DE_MARGEN`, `finVencido()`); los de menos van en la
base de la tasa, nunca entre los vencidos. El tramo reciente se llama «1 a 6 meses».
Al cambiar las consultas del Panorama: actualizar `REGLA_RESUMEN` (la prueba da el valor) y, al
publicar, correr `adiciones.yml` y `/api/panorama?refresh=1`; si no, los lugares van en vivo.

**Facturado, no pagado** (`src/lib/facturado.js`): `valor_facturado` incluye lo pagado y muchas
entidades aprueban facturas sin registrar el pago. `valor_pendiente_de_ejecucion` es valor menos
PAGADO: no llamarlo «sin ejecutar». Decir «facturado», nunca «avance de obra», y no usarlo para
comparar ciudades (algunas casi no registran facturas). En Rankings solo es una columna de contexto.

La petición de información (`src/lib/peticion.js`, `Peticion.jsx`) está en Aprende y en la ficha de
cada contrato. Se arma en el navegador y no envía ni guarda nada; pide documentos, no afirma
irregularidades y no nombra al contratista.

Aprende, Metodología y Escríbenos ya siguen el estilo de tarjetas (dic 2026): una pregunta
por tarjeta y los textos largos en `Plegable` (`<details>`). El panel izquierdo se abre en el
teléfono deslizando desde el borde (`src/hooks/useDeslizarMenu.js`; franja de 56 px porque
los primeros ~25 se los queda el gesto «atrás» del teléfono).

## Investigar: cuando la frase exacta no está
La lista busca la frase tal cual. Si da cero, muestra los contratos con todas sus palabras (o equivalentes) en cualquier orden y lo avisa; si da menos de 50, ofrece verlos con un enlace (`sueltas=1`). La regla está en `consultasPalabras` (busquedaAproximada.js).
