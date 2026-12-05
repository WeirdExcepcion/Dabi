// PostgREST separa los filtros de or() con comas y agrupa con paréntesis, así
// que esos caracteres dentro del término romperían la consulta.
export function limpiarParaFiltro(texto) {
  return texto.replace(/[,()]/g, ' ').trim()
}
