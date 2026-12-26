export const VERSION_ACTUAL = '2026.12.05'

export const NOVEDADES = [
  {
    version: '2026.12.05',
    fecha: '5 de diciembre de 2026',
    titulo: 'Carga masiva y comerciales',
    cambios: [
      { tipo: 'nuevo', texto: 'En Registro diario, el botón "Importar CSV" carga muchas matrículas de una vez desde un Excel guardado como CSV. Puedes descargar la plantilla con las columnas que espera.' },
      { tipo: 'nuevo', texto: 'Antes de cargar ves una vista previa fila por fila: cuáles están listas, cuáles tienen algo que revisar y cuáles no se pueden cargar y por qué. Las que tienen errores se omiten; el resto se carga.' },
      { tipo: 'nuevo', texto: 'Si el archivo trae un grupo o una empresa que no existe, puedes crearlos ahí mismo con su formulario de siempre, o elegir uno que ya esté. Los demás datos que no coincidan se eligen de la lista o se dejan vacíos.' },
      { tipo: 'mejora', texto: 'Para un independiente escribe "independiente" en el NIT o en la empresa. También se reconoce cuando el NIT es la misma cédula del aprendiz.' },
      { tipo: 'mejora', texto: 'El NIT se acepta con o sin dígito de verificación, y si trae el dígito se comprueba que sea correcto.' },
      { tipo: 'mejora', texto: 'Si el archivo no trae las fechas del curso, se calculan con la duración del curso y la fecha de ingreso.' },
      { tipo: 'mejora', texto: 'Un aprendiz que ya existe conserva sus datos: el archivo solo llena lo que estaba vacío.' },
      { tipo: 'nuevo', texto: 'Cada empresa tiene ahora su comercial: la persona que la trajo y la atiende. Se asigna desde la ficha de la empresa, y si cambia queda el historial con fechas.' },
    ],
  },
  {
    version: '2026.08.27',
    fecha: '27 de agosto de 2026',
    titulo: 'Observaciones y documentos',
    cambios: [
      { tipo: 'nuevo', texto: 'Cada matrícula tiene un campo de observaciones para notas internas. Cambiarlo en una matrícula ya certificada no la manda a aprobación, porque no sale en el certificado.' },
      { tipo: 'nuevo', texto: 'En Documentos hay un espacio "Otro" para permisos, aclaraciones o correos. Di de qué se trata en las observaciones.' },
      { tipo: 'mejora', texto: 'Si el certificado previo es del SENA, basta con marcar la casilla: ya no cuenta como documento faltante.' },
      { tipo: 'mejora', texto: 'En los aprendices de una empresa puedes buscar escribiendo primero el apellido.' },
      { tipo: 'arreglo', texto: 'Director de operaciones y coordinador de procesos ya pueden aprobar y rechazar cambios. Antes veían los botones, pero no funcionaban.' },
      { tipo: 'arreglo', texto: 'Una matrícula que ya está en una factura vigente no se puede eliminar. Si esa factura se anuló, sí.' },
      { tipo: 'arreglo', texto: 'Se cerraron permisos internos que permitían saltarse la aprobación desde fuera del sistema.' },
    ],
  },
  {
    version: '2026.08.21',
    fecha: '21 de agosto de 2026',
    titulo: 'Velocidad y menú lateral',
    cambios: [
      { tipo: 'mejora', texto: 'Los formularios de matrícula abren mucho más rápido. Las listas de empresas, ARL, EPS, áreas y cargos se cargan una sola vez al entrar, en vez de volver a pedirse cada vez que abres una ventana.' },
      { tipo: 'mejora', texto: 'Empresas ahora se muestra por páginas y la búsqueda recorre toda la base, no solo lo que estaba cargado. Escribe y espera un instante a que traiga los resultados.' },
      { tipo: 'mejora', texto: 'La lista de aprendices de una empresa también va por páginas, y puedes buscar por nombre, apellido o documento, en el orden que quieras.' },
      { tipo: 'mejora', texto: 'Al eliminar una empresa ya no sale el aviso gris del navegador: ahora es una ventana del sistema, con el mismo aspecto que el resto.' },
      { tipo: 'arreglo', texto: 'Al plegar y desplegar el menú lateral ya no se mueve el texto ni aparece una barra de desplazamiento por un momento.' },
      { tipo: 'arreglo', texto: 'El indicador de la sección activa se desliza de una sección a otra y se queda en su sitio aunque cambies el tamaño de la ventana.' },
      { tipo: 'arreglo', texto: 'En el selector de cargos, el botón "Aun así, crear" ya funciona. Antes no hacía nada al pulsarlo.' },
      { tipo: 'arreglo', texto: 'El encabezado de la ventana de editar matrícula ya se ve con el estilo correcto.' },
    ],
  },
  {
    version: '2026.08.15',
    fecha: '15 de agosto de 2026',
    titulo: 'Navegación y detalles visuales',
    cambios: [
      { tipo: 'mejora', texto: 'El menú lateral ahora te acompaña al desplazarte: el correo y el botón de cerrar sesión siempre quedan a la vista.' },
      { tipo: 'mejora', texto: 'El indicador de la sección activa se desliza suavemente al cambiar de una a otra.' },
      { tipo: 'mejora', texto: 'Las tablas y listas aparecen de forma escalonada al cargar, en vez de saltar de golpe.' },
      { tipo: 'mejora', texto: 'Entrar a un módulo desde la pantalla de inicio tiene una transición más limpia.' },
      { tipo: 'arreglo', texto: 'Los avisos de datos faltantes y de auditoría ya se muestran completos, sin quedar recortados dentro de la tabla.' },
      { tipo: 'arreglo', texto: 'Al abrir uno de esos avisos, el otro se cierra automáticamente.' },
      { tipo: 'arreglo', texto: 'Cambiar el coordinador en el Listado General ya no recarga toda la tabla.' },
    ],
  },
  {
    version: '2026.08.12',
    fecha: '12 de agosto de 2026',
    titulo: 'Traslados y detalles',
    cambios: [
      { tipo: 'nuevo', texto: 'Ahora puedes trasladar a un aprendiz de un grupo a otro con el botón "Trasladar". Si ya tiene certificado, el sistema te avisa que sus datos van a cambiar y te pide confirmarlo.' },
      { tipo: 'nuevo', texto: 'Entrar a un módulo desde la pantalla de inicio ahora tiene una transición más fluida.' },
      { tipo: 'mejora', texto: 'En Grupos, "Activos" y "Cerrados" ahora dependen de si el grupo ya se reportó al ministerio, no de la fecha. Un grupo de días pasados sigue abierto hasta que lo reportas.' },
      { tipo: 'mejora', texto: 'El grupo ya no se cambia desde "Editar": ahora es su propia acción, para no mezclarla con la corrección de datos.' },
      { tipo: 'arreglo', texto: 'El formulario para crear un grupo ya no aparece incompleto ni con campos repetidos.' },
      { tipo: 'arreglo', texto: 'Cada módulo verifica que tu rol tenga acceso antes de abrirse.' },
    ],
  },
  {
    version: '2026.08.11',
    fecha: '11 de agosto de 2026',
    titulo: 'Documentos y personal',
    cambios: [
      { tipo: 'nuevo', texto: 'Al subir la ARL puedes marcar si es una planilla, y en el certificado previo si es del SENA.' },
      { tipo: 'nuevo', texto: 'En Personal ahora eliges las funciones con casillas: entrenador, supervisor y coordinador, marcando las que apliquen.' },
      { tipo: 'nuevo', texto: 'Un coordinador solo necesita nombre y documento; la licencia y el título son opcionales para esa función.' },
      { tipo: 'mejora', texto: 'La bolita amarilla de datos faltantes se actualiza al instante cuando completas la información, sin recargar la página.' },
      { tipo: 'mejora', texto: 'Al desactivar a alguien en Personal, el sistema explica qué va a pasar antes de confirmarlo.' },
      { tipo: 'arreglo', texto: 'La fecha límite para reportar al ministerio ahora se calcula sola al crear cada grupo.' },
      { tipo: 'arreglo', texto: 'El nivel educativo ya aparece completo al abrir la edición de un aprendiz.' },
      { tipo: 'arreglo', texto: 'Las tablas anchas ya no descuadran el encabezado de la página.' },
    ],
  },
  {
    version: '2026.08.08',
    fecha: '8 de agosto de 2026',
    titulo: 'Permisos por rol y cargos',
    cambios: [
      { tipo: 'nuevo', texto: 'Cada rol ve solo las secciones y los botones que necesita para su trabajo.' },
      { tipo: 'nuevo', texto: 'Ahora puedes crear un cargo nuevo desde el mismo formulario de matrícula, sin salir a otra pantalla.' },
      { tipo: 'nuevo', texto: 'Si escribes un cargo parecido a uno que ya existe, el sistema te lo muestra antes de crear uno repetido.' },
      { tipo: 'nuevo', texto: 'Desde la ficha del aprendiz puedes corregir sus datos personales: nombres, sexo, RH, fecha de nacimiento, país y nivel educativo.' },
      { tipo: 'nuevo', texto: 'Se agregaron 10 EPS que faltaban en la lista.' },
      { tipo: 'mejora', texto: 'Un entrenador ahora solo ve los grupos pendientes de reportar, sin las secciones administrativas.' },
      { tipo: 'arreglo', texto: 'El nivel educativo ya aparece correctamente al editar un aprendiz.' },
      { tipo: 'arreglo', texto: 'El formulario para crear un grupo desde la matrícula ya no aparece duplicado y permite elegir supervisor.' },
      { tipo: 'arreglo', texto: 'Se corrigieron permisos internos que permitían acciones desde fuera del sistema.' },
    ],
  },
  {
    version: '2026.08.02',
    fecha: '2 de agosto de 2026',
    titulo: 'Listado General y control del ministerio',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva sección "Listado General": el control de qué grupos hay que subir al Ministerio de Trabajo, con la fecha límite calculada y aviso de los que están por vencer o vencidos.' },
      { tipo: 'nuevo', texto: 'Desde ahí puedes descargar el archivo CSV con el formato que pide el ministerio, revisando antes cómo quedaron separados los nombres y apellidos.' },
      { tipo: 'nuevo', texto: 'Cuando registras el ID que devuelve el ministerio, el grupo queda cerrado y ya no admite más aprendices.' },
      { tipo: 'nuevo', texto: 'Los grupos ahora tienen supervisor y coordinador, además del entrenador.' },
      { tipo: 'nuevo', texto: 'Cada persona en Personal puede ser entrenador, supervisor, coordinador o varias cosas a la vez.' },
      { tipo: 'nuevo', texto: 'El menú lateral se puede plegar para darle más espacio a las tablas.' },
      { tipo: 'mejora', texto: 'Ya puedes matricular aprendices en grupos de días pasados, mientras no se hayan reportado al ministerio.' },
      { tipo: 'mejora', texto: 'Cada rol ve solo lo que necesita para su trabajo.' },
      { tipo: 'arreglo', texto: 'Los formularios ya no se cierran al hacer clic fuera ni al cambiar de pestaña del navegador: lo que estabas llenando se conserva.' },
      { tipo: 'arreglo', texto: 'La ARL ahora sí se guarda al crear una empresa nueva.' },
    ],
  },
  
  {
    version: '2026.07.29',
    fecha: '29 de julio de 2026',
    titulo: 'Empresas y documentos',
    cambios: [
      { tipo: 'nuevo', texto: 'Ahora puedes filtrar las empresas por sector, ARL y cantidad de aprendices, y ordenarlas como prefieras.' },
      { tipo: 'nuevo', texto: 'Al hacer clic en una empresa ves todos sus aprendices y puedes entrar a la ficha de cada uno.' },
      { tipo: 'nuevo', texto: 'El sistema avisa si estás creando una empresa que ya existe, para evitar duplicados.' },
      { tipo: 'nuevo', texto: 'Los aprendices independientes ya salen correctamente en el certificado con sus propios datos.' },
      { tipo: 'nuevo', texto: 'Puedes subir los documentos de cada aprendiz (cédula, ARL, EPS, examen médico) desde la pestaña Documentos.' },
      { tipo: 'nuevo', texto: 'Una bolita amarilla te señala qué información falta en cada matrícula.' },
      { tipo: 'mejora', texto: 'Los desplegables de empresa, ARL, EPS y cargo ahora tienen buscador.' },
      { tipo: 'mejora', texto: 'Las imágenes se comprimen al subirlas, así ocupan menos y cargan más rápido.' },
    ],
  },
]

export const VERSION_CONTABILIDAD = '2026.12.26'

export const NOVEDADES_CONTABILIDAD = [
  {
    version: '2026.12.26',
    fecha: '26 de diciembre de 2026',
    titulo: 'Vista general de facturas',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva sección Facturas: todas las facturas de todas las empresas, de la más reciente a la más antigua.' },
      { tipo: 'nuevo', texto: 'Puedes filtrar por fechas de emisión, por estado (por cobrar, pagadas, anuladas), ver solo las vencidas y buscar por número, empresa o NIT.' },
      { tipo: 'nuevo', texto: 'Arriba ves cuánto suma lo que estás filtrando: facturado, por cobrar, vencido y pagado, con IVA.' },
      { tipo: 'nuevo', texto: 'Al abrir una factura ves sus aprendices, cursos y valores, y puedes registrar el pago de la factura completa sin ir aprendiz por aprendiz.' },
      { tipo: 'mejora', texto: 'En la ficha de cada empresa, las facturas también se abren con su detalle y su pago.' },
      { tipo: 'mejora', texto: 'Una factura vence según las condiciones de su empresa: de contado, el día que se emite; con crédito, después de su plazo. Si no hay plazo definido, no se marca vencida.' },
    ],
  },
  {
    version: '2026.12.05',
    fecha: '5 de diciembre de 2026',
    titulo: 'Empresas, estados de cobro y total de la factura',
    cambios: [
      { tipo: 'nuevo', texto: 'Nueva sección Empresas: cada empresa con cuántos aprendices faltan por facturar y cuánto debe, con IVA. Puedes ordenarlas por lo que falta facturar o por lo que se debe.' },
      { tipo: 'nuevo', texto: 'Al pasar el puntero por una empresa aparece un borde a la izquierda: rojo si tiene algún curso por facturar, verde si ya está todo facturado.' },
      { tipo: 'nuevo', texto: 'La ficha de cada empresa resume lo que falta por facturar, lo que se debe y lo pagado. Si tiene crédito con cupo, muestra cuánto le queda disponible o en cuánto lo superó.' },
      { tipo: 'nuevo', texto: 'Condiciones: cada cuánto se le factura (semanal, quincenal, mensual, otra o "No definido") y si paga de contado o con crédito, con su cupo y su plazo.' },
      { tipo: 'nuevo', texto: 'Tarifas: el precio de la empresa para cada curso. Es el valor que Diligenciar propone al facturar. Solo lo ve Contabilidad.' },
      { tipo: 'nuevo', texto: 'Facturas: todas las de la empresa con su total con IVA. Si tiene plazo de pago, sale cuándo vence cada una y las vencidas en rojo.' },
      { tipo: 'nuevo', texto: 'Aprendices: los cursos de la empresa filtrados por estado de cobro, y desde ahí mismo puedes diligenciarlos.' },
      { tipo: 'nuevo', texto: 'Cada empresa muestra su comercial y quién la tuvo antes.' },
      { tipo: 'mejora', texto: 'El estado de cada fila se lee por color: rojo sin facturar, amarillo facturado sin pagar y verde pagado. Al pasar el puntero la fila se resalta con el color de su estado.' },
      { tipo: 'mejora', texto: 'Debajo del valor de cada aprendiz sale el total de su factura, para cuando una factura junta cursos con precios distintos. Al pasar el puntero ves cuántos aprendices cubre y el total con IVA.' },
      { tipo: 'mejora', texto: 'Al diligenciar contra una factura que ya existe, ves cuánto suma hoy y en cuánto quedará al guardar.' },
    ],
  },
  {
    version: '2026.10.08',
    fecha: '8 de octubre de 2026',
    titulo: 'Diligenciar facturación',
    cambios: [
      { tipo: 'nuevo', texto: 'Desde el registro diario puedes diligenciar cada matrícula: número de factura, valor sin IVA, estado de pago, fecha, banco y observaciones.' },
      { tipo: 'nuevo', texto: 'Mientras escribes el número, se sugieren las facturas que ya tiene la empresa. Si eliges una existente, el aprendiz se suma a ella.' },
      { tipo: 'mejora', texto: 'El pago, el banco y las observaciones son de la factura completa: cambiarlos desde un aprendiz les aplica a todos los de esa factura.' },
      { tipo: 'mejora', texto: 'Si un aprendiz estaba en otra factura y lo pasas a una nueva, se mueve, y el sistema te dice de cuál salió.' },
      { tipo: 'mejora', texto: 'Ves el valor con IVA mientras escribes el valor sin IVA.' },
    ],
  },
  {
    version: '2026.08.26',
    fecha: '26 de agosto de 2026',
    titulo: 'Primer registro diario',
    cambios: [
      { tipo: 'nuevo', texto: 'Contabilidad tiene su propio módulo, con el registro diario de matrículas del día que elijas.' },
      { tipo: 'nuevo', texto: 'La columna "Aprendiz" trae el nombre, el tipo y el número de documento en un solo texto, listo para copiar y pegar al software contable.' },
      { tipo: 'nuevo', texto: 'Con el botón "Ver datos separados" puedes cambiar a tres columnas — nombre completo, tipo y número — y el sistema recuerda cómo lo prefieres.' },
    ],
  },
]

// Cada módulo lleva sus propias novedades y su propia marca de "ya visto",
// para que entrar a uno no dé por leídas las novedades del otro.
export const NOVEDADES_MODULO = {
  alturas: {
    version: VERSION_ACTUAL,
    clave: 'dabi_version_vista',
    entradas: NOVEDADES,
  },
  contabilidad: {
    version: VERSION_CONTABILIDAD,
    clave: 'dabi_version_vista_contabilidad',
    entradas: NOVEDADES_CONTABILIDAD,
  },
}