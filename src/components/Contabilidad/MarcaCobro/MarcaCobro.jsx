import { ETIQUETA_COBRO } from '../../../lib/facturacion'
import './MarcaCobro.css'

// estado: 'sin-facturar', 'no-pagado', 'pagado' o 'anulada'. El texto por
// defecto es el de la matrícula; una factura pasa el suyo como children.
function MarcaCobro({ estado, children }) {
  return (
    <span className={`marca-cobro marca-cobro_${estado}`}>
      {children ?? ETIQUETA_COBRO[estado]}
    </span>
  )
}

export default MarcaCobro
