import { formatearFechaCorta } from '../../../lib/fechas'
import './VenceFactura.css'

// Cuándo vence lo que todavía se debe. Una factura pagada o anulada ya no
// vence, y una sin plazo conocido (sin condiciones, o crédito sin plazo) no
// tiene fecha que mostrar. La fecha y si está vencida vienen calculadas de la
// base, en contabilidad_facturas.
function VenceFactura({ factura }) {
  const pendiente = factura.estado === 'emitida' && factura.estado_pago === 'no_pago'
  if (!pendiente || !factura.fecha_vencimiento) return '—'

  return (
    <span className={factura.vencida ? 'vence-factura vence-factura_vencida' : 'vence-factura'}>
      {formatearFechaCorta(factura.fecha_vencimiento)}
      {factura.vencida && ' · vencida'}
    </span>
  )
}

export default VenceFactura
