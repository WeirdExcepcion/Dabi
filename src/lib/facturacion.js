// Reglas de facturación que comparten las pantallas de Contabilidad.

export const IVA = 0.19

export function conIva(valor) {
  return Math.round(Number(valor) * (1 + IVA))
}

// Un solo estado de cobro por matrícula, en orden de avance: sin factura con
// número no hay nada que cobrar todavía; con factura, está pagada o no.
// Diligenciada sin número sigue en rojo: falta facturarla, aunque ya tenga
// valor o incluso pago. Lo que cambia es el texto, con etiquetaCobro.
export function estadoCobro(fila) {
  if (fila.estado_facturacion !== 'facturado') return 'sin-facturar'
  return fila.estado_pago === 'pago' ? 'pagado' : 'no-pagado'
}

export const ETIQUETA_COBRO = {
  'sin-facturar': 'Sin facturar',
  'no-pagado': 'Facturado · No pagado',
  pagado: 'Facturado · Pagado',
}

export function etiquetaCobro(fila) {
  if (fila.estado_facturacion === 'sin_numero') {
    return fila.estado_pago === 'pago' ? 'Sin número · Pagado' : 'Sin número'
  }
  return ETIQUETA_COBRO[estadoCobro(fila)]
}

// El botón de cada fila: lo que ya tiene algo guardado se corrige.
export function accionFila(fila) {
  return fila.estado_facturacion === 'pendiente' ? 'Diligenciar' : 'Corregir'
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
  if (resultado && !resultado.numero) {
    return 'Se guardó sin número de factura. Pónselo cuando se emita.'
  }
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
