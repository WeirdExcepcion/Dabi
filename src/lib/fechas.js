export function hoyISO() {
  const hoy = new Date()
  const yyyy = hoy.getFullYear()
  const mm = String(hoy.getMonth() + 1).padStart(2, '0')
  const dd = String(hoy.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

export function formatearFechaCorta(iso) {
  if (!iso) return '—'
  const [anio, mes, dia] = iso.split('-')
  return `${dia}/${mes}/${anio}`
}

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]

export function formatearFechaLarga(iso) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  return `${dia} de ${MESES[mes - 1]} de ${anio}`
}

// Aritmética en UTC: con la hora local, un cambio de horario podría correr el
// resultado un día.
export function sumarDias(iso, dias) {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const fecha = new Date(Date.UTC(anio, mes - 1, dia + dias))
  return fecha.toISOString().slice(0, 10)
}

// Para columnas timestamptz: llegan en UTC, y cortar el texto daría el día
// siguiente a cualquier cambio hecho en Colombia después de las 7 p. m.
export function formatearMarcaTiempo(marca) {
  if (!marca) return '—'
  return new Date(marca).toLocaleDateString('es-CO', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  })
}
