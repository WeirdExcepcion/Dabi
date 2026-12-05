// Reglas de facturación que comparten las pantallas de Contabilidad.

export const IVA = 0.19

export function conIva(valor) {
  return Math.round(Number(valor) * (1 + IVA))
}

// Un solo estado de cobro por matrícula, en orden de avance: sin factura
// vigente no hay nada que cobrar todavía; con factura, está pagada o no.
export function estadoCobro(fila) {
  if (fila.estado_facturacion !== 'facturado') return 'sin-facturar'
  return fila.estado_pago === 'pago' ? 'pagado' : 'no-pagado'
}

export const ETIQUETA_COBRO = {
  'sin-facturar': 'Sin facturar',
  'no-pagado': 'Facturado · No pagado',
  pagado: 'Facturado · Pagado',
}

// Las que se ofrecen de entrada. La base guarda días, así que cualquier otro
// acuerdo cabe como "otra".
export const PERIODICIDADES = [
  { dias: 7, etiqueta: 'Semanal' },
  { dias: 15, etiqueta: 'Quincenal' },
  { dias: 30, etiqueta: 'Mensual' },
]

export function describirPeriodicidad(dias) {
  if (!dias) return 'Periodicidad sin definir'
  const comun = PERIODICIDADES.find((p) => p.dias === dias)
  return comun ? comun.etiqueta : `Cada ${dias} días`
}

// Lo que pasó al diligenciar, dicho en una frase, a partir de lo que devuelve
// diligenciar_matricula.
export function mensajeDiligenciado(resultado) {
  if (resultado?.movida_desde) {
    return `Se movió de la factura ${resultado.movida_desde} a la ${resultado.numero}.`
  }
  if (resultado?.creada) {
    return `Se creó la factura ${resultado.numero}.`
  }
  if (resultado?.numero) {
    const n = resultado.total_aprendices
    return `Se agregó a la factura ${resultado.numero}, que ahora cubre ${n} ${n === 1 ? 'aprendiz' : 'aprendices'}.`
  }
  return ''
}
