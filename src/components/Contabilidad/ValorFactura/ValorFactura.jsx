import { formatearPesos } from '../../../lib/dinero'
import { conIva } from '../../../lib/facturacion'
import './ValorFactura.css'

// El valor de este aprendiz y, debajo, el total de su factura. Una factura
// puede juntar cursos con precios distintos, así que el valor de uno solo no
// dice cuánto se le cobró a la empresa.
// Si la factura es solo de este aprendiz el total sería la misma cifra, y no
// se repite. Sin número todavía no hay factura que sumar: solo su valor.
function ValorFactura({ fila }) {
  if (fila.estado_facturacion === 'pendiente') return '—'
  if (fila.estado_facturacion === 'sin_numero') {
    return <span className="valor-factura__propio">{formatearPesos(fila.valor_sin_iva)}</span>
  }

  const total = Number(fila.total_factura_sin_iva)
  const n = fila.aprendices_factura

  return (
    <>
      <span className="valor-factura__propio">{formatearPesos(fila.valor_sin_iva)}</span>
      {n > 1 && (
        // Sin IVA, como el valor de arriba, para que se puedan comparar. El
        // total con IVA queda al pasar el puntero: en la tabla no cabe.
        <span
          className="valor-factura__total"
          title={`Total de la factura: ${n} aprendices, ${formatearPesos(conIva(total))} con IVA`}
        >
          de {formatearPesos(total)}
        </span>
      )}
    </>
  )
}

export default ValorFactura
