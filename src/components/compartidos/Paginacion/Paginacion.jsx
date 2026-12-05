import './Paginacion.css'

// pagina empieza en 0. Sin más de una página no se dibuja nada.
function Paginacion({ pagina, totalPaginas, cargando, onCambio }) {
  if (totalPaginas <= 1) return null

  return (
    <div className="paginacion">
      <button
        type="button"
        className="paginacion__boton"
        onClick={() => onCambio(Math.max(pagina - 1, 0))}
        disabled={pagina === 0 || cargando}
      >
        ← Anterior
      </button>
      <span className="paginacion__info">
        Página {pagina + 1} de {totalPaginas}
      </span>
      <button
        type="button"
        className="paginacion__boton"
        onClick={() => onCambio(Math.min(pagina + 1, totalPaginas - 1))}
        disabled={pagina >= totalPaginas - 1 || cargando}
      >
        Siguiente →
      </button>
    </div>
  )
}

export default Paginacion
