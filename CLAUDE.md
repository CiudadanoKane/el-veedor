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
  muestra como tarjetas (DataTable lo hace solo).
- En el teléfono, el primer elemento de una lista debe verse en la primera pantalla.
  Controles en un renglón que se lee como frase («Contratos firmados en los últimos 5
  años») o un selector «Ver: … ▾»; nada de tres filas de botones antes del dato.
- Sin tarjeta dentro de tarjeta en el teléfono; sin listas de un dato por renglón que no
  aporten. Listas largas: 10 al inicio y «Ver más».
- Tarjetas de lista: toda la tarjeta es tocable y lleva a un solo lugar; «Ver detalle»
  despliega datos **solo del tema de esa lista** y, si se puede, un caso concreto
  revisable (el contrato, con enlace a SECOP).

**Controles y cifras:**
- Selectores de orden o vista debajo del título, a la izquierda y con etiqueta
  («Ordenar por:», «Fuente:») — `FilaControl`. Sin repetir la palabra de la etiqueta.
- Plata siempre con `formatCOP` / `formatCOPLista` / `formatCOPCorto`: desde 100 en su
  unidad se trunca el decimal; nunca «B» ni «M» sueltas (se leen como billion); en una
  misma lista, una sola unidad.
- Nombres de SECOP con `limpiarNombre`; en espacios estrechos `nombreCorto` (siglas
  conocidas, «Distrito de Barranquilla», «Gobernación del Atlántico», sin S.A.S.), con el
  nombre completo en el título.
- Tipo de contrato: pastilla con ícono y palabra; si SECOP dice «Otro», se deduce del
  objeto y se marca como estimado («≈ Obra», borde punteado).

## Datos: trampas conocidas

- Departamento y ciudad en SECOP son la **sede de la entidad**, no dónde se gasta.
- SECOP I repite contratos en varias filas y tiene registros de prueba.
- El sector de la entidad no es el tema del contrato (usar UNSPSC).
- Los datasets pueden quedar truncados sin error: revisar `count(*)`.
- La API distingue tildes en búsquedas de texto.

## Estado y siguientes pasos (18 dic 2026)

Publicado en elveedor.co el 18 dic 2026: Panorama,
perfiles de entidad y contratista, ficha del contrato, Alertas, Rankings (podio, «veces
el siguiente», detalle por tema, «Qué se contrata» en tarjetas), barra superior de un
renglón en el teléfono, «Volver» flotante en los perfiles. Se **retiraron** «Señales del
día» (aportaba poco y variaba poco) y la sección «Graficar»; sus rutas redirigen al
Panorama y al Buscador.

En la rama `ideas-lectura` (sin publicar): Alertas rediseñada —tarjeta resumen por
pestaña, barra de antigüedad que filtra la lista (`rango` en la URL), controles en un
renglón-frase, y en el teléfono la cifra de la alerta en cada contrato—. El resumen de
Adiciones de presupuesto lee `total` de `public/adiciones-ambitos/*.json`, que
`scripts/calcular-adiciones.mjs` escribe desde dic 2026; hasta la primera corrida
después de publicar, cae a la suma de la lista y lo dice.

Siguen, en orden: Errores; Aprende, Metodología y Escríbenos. El Buscador NO se
rediseña aparte: se rehace dentro de la herramienta central. Después, la
**herramienta central**: Buscador + base de datos + Graficar en una sola sección, con
filtros en la URL (otras páginas enlazan a vistas ya filtradas; el primer enlace será
«sus contratos prorrogados» desde Rankings → Quién más prorroga). Riesgos: ordenar SECOP
II completo sin filtro tarda minutos (exigir un filtro o total aproximado); SECOP I y II
tienen campos distintos (una pestaña por fuente).
