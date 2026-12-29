// Los cinco casos de Aprende: contratos reales de SECOP II, copiados a mano.
// Envejecen: si una entidad corrige su registro, el caso deja de coincidir con
// el contrato enlazado. Al revisarlos, cambiar también FECHA_CASOS.
//
// En los casos que dejan dudas no se nombra al contratista privado: es material
// permanente y una señal no prueba nada contra nadie. El enlace sí lo muestra.
export const FECHA_CASOS = '29 de diciembre de 2026'

// `datos`: [clave, rótulo, valor, ancho completo]
export const CASOS = [
  {
    tono: 'primary', icono: 'documento', nombre: 'Leer la ficha', id: 'CO1.PCCNTR.7679144',
    titulo: 'Empieza por uno sin sorpresas',
    objeto: 'Servicios médicos y hospitalarios para usuarios de las Fuerzas Militares, en Malambo',
    datos: [
      ['ent', 'Contrata', 'Sanidad Militar, Comando Aéreo de Combate No. 3', true],
      ['con', 'Recibe', 'Fundación Hospital Universidad del Norte', true],
      ['val', 'Valor', '$213 millones'],
      ['pag', 'Pagado', '$213 millones'],
      ['mod', 'Cómo se escogió', 'Mínima cuantía'],
      ['fin', 'Terminó', '18 ago 2025'],
    ],
    rondas: [
      { pregunta: '¿De dónde sale la plata?', clave: 'ent', bien: 'La entidad pública paga. También es quien llena la ficha: si hay un error de registro, suele ser suyo.' },
      { pregunta: '¿Quién hace el trabajo?', clave: 'con', bien: 'Es el contratista. Con su NIT puedes ver qué otros contratos tiene.' },
      { pregunta: '¿Dónde ves si hubo competencia?', clave: 'mod', bien: '«Mínima cuantía» es una invitación pública para compras pequeñas. Gana la oferta más barata que cumpla.' },
      { pregunta: '¿Con qué dato comparas el valor?', clave: 'pag', bien: 'Se pagó lo mismo que se pactó.' },
    ],
    cierre: 'Terminó, se pagó completo y hubo invitación pública.',
    idea: 'Así se ve lo normal. Tenlo en la cabeza para los demás casos.',
  },
  {
    tono: 'danger', icono: 'reloj', nombre: 'El vencido', id: 'CO1.PCCNTR.3818463',
    titulo: 'Venció hace tres años y sigue abierto',
    objeto: 'Mejoras al acueducto que abastece a Usiacurí, Atlántico',
    datos: [
      ['ent', 'Contrata', 'Gobernación del Atlántico', true],
      ['val', 'Valor', '$10.389 millones'],
      ['pag', 'Pagado', '$0'],
      ['fin', 'Debía terminar', '19 dic 2023'],
      ['est', 'Estado', 'En ejecución'],
    ],
    dibujo: { tipo: 'plazo', corte: 30, tramo: '3 años vencido', marcas: ['sep 2022', 'dic 2023', 'hoy'] },
    pregunta: '¿Qué puedes afirmar con estos datos?',
    opciones: [
      { texto: 'La obra quedó abandonada', respuesta: 'Puede ser, pero estos datos no lo prueban.' },
      { texto: 'Nadie ha cerrado el registro', respuesta: 'Eso es lo único que dicen los datos.', correcta: true },
      { texto: 'Al contratista no le han pagado', respuesta: 'No necesariamente: muchos pagos se hacen y no se registran.' },
    ],
    explica: 'En la mayoría de los casos el trabajo se hizo y nadie actualizó SECOP. Para saber qué pasó aquí hay que mirar por fuera: noticias, una visita o el acta de recibo de la obra.',
    idea: '«Vencido» es una pregunta, no una respuesta.',
  },
  {
    tono: 'warning', icono: 'manos', nombre: 'Sin concurso', id: 'CO1.PCCNTR.9281738',
    titulo: '$344 mil millones sin concurso',
    objeto: 'Gerencia y mantenimiento de escenarios deportivos y parques de Barranquilla',
    datos: [
      ['ent', 'Contrata', 'Alcaldía de Barranquilla', true],
      ['con', 'Recibe', 'EDUBAR S.A.', true],
      ['val', 'Valor', '$344 mil millones'],
      ['mod', 'Cómo se escogió', 'Contratación directa'],
      ['raz', 'Razón que registra SECOP', 'Contrato o convenio interadministrativo', true],
    ],
    pregunta: '¿Que sea directo lo hace ilegal?',
    opciones: [
      { texto: 'Sí: por ese valor debía haber concurso', respuesta: 'El valor no lo define. La ley permite contratar directo entre entidades públicas.' },
      { texto: 'No, pero deja una pregunta por hacer', respuesta: 'La ley lo permite entre entidades públicas, y ahí empieza la pregunta.', correcta: true },
      { texto: 'No, y no hay nada que mirar', respuesta: 'Es permitido, pero sí queda algo por mirar.' },
    ],
    explica: 'Quien recibe un contrato de gerencia suele contratar a otros para hacer las obras. Ahí está lo que conviene revisar: a quién contrató y si esas empresas sí compitieron.',
    idea: '«Directo» no es «irregular». Sigue la plata un paso más.',
  },
  {
    tono: 'success', icono: 'adiciones', nombre: 'El que creció', id: 'CO1.PCCNTR.8721214',
    titulo: 'Este contrato subió 61% en menos de un año',
    objeto: 'Remodelación y ampliación del estadio Metropolitano Roberto Meléndez, Barranquilla',
    datos: [
      ['ent', 'Contrata', 'Alcaldía de Barranquilla', true],
      ['fir', 'Se firmó', '24 dic 2025'],
      ['mod', 'Cómo se escogió', 'Licitación pública'],
    ],
    dibujo: { tipo: 'valor', antes: '$172.970 millones', hoy: '$279.346 millones', proporcion: 62 },
    pregunta: '¿Dónde buscas primero la explicación?',
    opciones: [
      { texto: 'En las modificaciones del contrato', respuesta: 'Cada cambio de valor debe quedar registrado ahí.', correcta: true },
      { texto: 'En las redes sociales', respuesta: 'Pueden dar pistas, pero la razón oficial está en otro lado.' },
      { texto: 'En ningún lado: 61% ya es prueba', respuesta: 'Es una señal fuerte, no una prueba.' },
    ],
    cita: {
      texto: 'modificatorio No.3 mayores cantidades de obra y NP',
      nota: 'Así lo registró la entidad el 17 de septiembre de 2026. «NP» suele significar «no previsto».',
    },
    explica: 'Ya sabes qué documento pedir: el que justifica qué obra adicional hizo falta y por qué no estaba prevista.',
    idea: 'Primero la explicación oficial. Después, si convence.',
  },
  {
    tono: 'primary', icono: 'lupa', nombre: 'El dato raro', id: 'CO1.PCCNTR.8721214',
    titulo: 'Aquí hay un dato que casi seguro está mal',
    objeto: 'El mismo estadio, visto de nuevo',
    datos: [
      ['val', 'Valor', '$279.346 millones'],
      ['fac', 'Facturado', '92%'],
      ['pag', 'Pagado', '$0'],
      ['ini', 'Empezó', '19 ene 2026'],
      ['fin', 'Termina', '19 ene 2036'],
      ['est', 'Estado', 'Modificado'],
    ],
    rondas: [
      { pregunta: 'Tócalo en la ficha', clave: 'fin', bien: 'Diez años exactos de plazo, y en el primero ya se facturó el 92%. Lo más probable es que alguien escribiera mal el año.' },
    ],
    pistas: {
      pag: 'Buen ojo: también es raro. La entidad ya aprobó esas facturas, y suele faltar que alguien registre el pago. Pero hay otro más claro.',
      fac: 'Va muy avanzado, pero es posible. Compáralo con las fechas.',
      val: 'Ese valor coincide con la última modificación. Busca otro.',
      ini: 'Empezó 26 días después de la firma: normal. Busca otro.',
      est: 'Es correcto: el contrato ha tenido modificaciones. Busca otro.',
    },
    cierre: 'Un error así esconde retrasos: para SECOP, este contrato no vencerá hasta 2036.',
    idea: 'Compara los datos entre sí. Los errores se delatan solos.',
  },
]

// Los dos contratos con los que se practica la carta, con la forma que usa la
// ficha (ver secop2Adapter).
export const PARA_PREGUNTAR = [
  {
    nombre: 'Acueducto de Usiacurí', id: 'CO1.PCCNTR.3818463', source: 'SECOP II',
    entityName: 'Gobernación del Atlántico', contractType: 'Obra', modality: 'Licitación pública de obra',
    status: 'En ejecución', endDate: '2023-12-19T00:00:00',
    description: 'Optimización de la conducción y las redes de acueducto que abastecen al municipio de Usiacurí',
  },
  {
    nombre: 'Estadio Metropolitano', id: 'CO1.PCCNTR.8721214', source: 'SECOP II',
    entityName: 'Alcaldía de Barranquilla', contractType: 'Obra', modality: 'Licitación pública',
    status: 'Modificado', endDate: '2036-01-19T00:00:00',
    description: 'Obras para la remodelación y ampliación del estadio Metropolitano Roberto Meléndez',
  },
]

export const PALABRAS = [
  ['Adición', 'warning', 'Más plata para un contrato ya firmado. Pregunta qué cambió y quién lo justificó.'],
  ['Prórroga', 'danger', 'Más tiempo para el mismo contrato. Una es común; muchas hablan de mala planeación.'],
  ['Interventoría', 'primary', 'Quien vigila que otro contrato se cumpla. También es un contrato, y también se puede revisar.'],
  ['Contratación directa', 'warning', 'La entidad escoge sin concurso. Es legal en los casos que fija la ley.'],
  ['Objeto', 'primary', 'Lo que hay que entregar. Si es vago, como «aunar esfuerzos», cuesta saber qué se compró.'],
  ['Liquidación', 'success', 'Las cuentas finales: qué se entregó, qué se pagó y qué quedó debiendo.'],
]
