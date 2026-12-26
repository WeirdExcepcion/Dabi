import { formatearFechaCorta } from '../../../lib/fechas'
import MarcaCobro from './MarcaCobro'

// El estado de una factura completa, con los colores del estado de cobro. Una
// vencida sigue siendo "no pagada": lo de vencida lo dice la columna Vence.
function MarcaFactura({ factura }) {
  if (factura.estado === 'anulada') return <MarcaCobro estado="anulada">Anulada</MarcaCobro>
  if (factura.estado_pago === 'pago') {
    return (
      <MarcaCobro estado="pagado">
        Pagada{factura.fecha_pago && ` · ${formatearFechaCorta(factura.fecha_pago)}`}
      </MarcaCobro>
    )
  }
  return <MarcaCobro estado="no-pagado">No pagada</MarcaCobro>
}

export default MarcaFactura
