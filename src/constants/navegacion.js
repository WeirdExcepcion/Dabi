export const SECCIONES = [
  {
    ruta: '/alturas/registro',
    etiqueta: 'Registro diario',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'coordinador', 'supervisor', 'contable', 'auxiliar-admin', 'auxiliar-cont', 'entrenador', 'espectador'],
  },
  {
    ruta: '/alturas/aprobacion',
    etiqueta: 'Aprobación',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'coordinador', 'supervisor','espectador'],
  },
  {
    ruta: '/alturas/grupos',
    etiqueta: 'Grupos',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'coordinador', 'supervisor', 'contable', 'auxiliar-admin', 'auxiliar-cont', 'entrenador', 'espectador'],
  },
  {
    ruta: '/alturas/empresas',
    etiqueta: 'Empresas',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'coordinador', 'supervisor', 'contable', 'auxiliar-admin', 'auxiliar-cont','espectador'],
  },
  {
    ruta: '/alturas/aprendices',
    etiqueta: 'Aprendices',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'coordinador', 'supervisor', 'contable', 'auxiliar-admin', 'auxiliar-cont', 'espectador'],
  },
  {
    ruta: '/alturas/personal',
    etiqueta: 'Personal',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'director-operaciones', 'coordinador-procesos','espectador'],
  },
  {
    ruta: '/alturas/listado',
    etiqueta: 'Listado General',
    roles: ['admin', 'gerente-general','director-operaciones','coordinador-procesos', 'director-operaciones', 'coordinador-procesos', 'coordinador', 'supervisor','espectador'],
  },
]
export const SECCIONES_CONTABILIDAD = [
  {
    ruta: '/contabilidad/registro',
    etiqueta: 'Registro diario',
    roles: [
      'admin',
      'gerente-general',
      'director-operaciones',
      'coordinador-procesos',
      'contable',
      'auxiliar-cont',
    ],
  },
  {
    ruta: '/contabilidad/facturas',
    etiqueta: 'Facturas',
    roles: [
      'admin',
      'gerente-general',
      'director-operaciones',
      'coordinador-procesos',
      'contable',
      'auxiliar-cont',
    ],
  },
  {
    ruta: '/contabilidad/empresas',
    etiqueta: 'Empresas',
    roles: [
      'admin',
      'gerente-general',
      'director-operaciones',
      'coordinador-procesos',
      'contable',
      'auxiliar-cont',
    ],
  },
]