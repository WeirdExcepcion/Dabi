import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearFechaCorta } from '../../../../lib/fechas'
import MarcaFactura from '../../MarcaCobro/MarcaFactura'
import VenceFactura from '../../MarcaCobro/VenceFactura'
import DetalleFactura from '../../DetalleFactura/DetalleFactura'
import Paginacion from '../../../compartidos/Paginacion/Paginacion'
import './FacturasEmpresa.css'

const POR_PAGINA = 25

const CAMPOS = `
  id, numero, fecha_emision, estado, estado_pago, fecha_pago,
  total_aprendices, valor_sin_iva, valor_total, fecha_vencimiento, vencida
`

// Las facturas de una empresa. El vencimiento viene calculado de la base con
// las condiciones de la empresa, igual que en la sección Facturas.
// onCambioCartera: registrar un pago cambia el resumen de la ficha.
function FacturasEmpresa({ empresaId, onCambioCartera }) {
  const [facturas, setFacturas] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(0)
  const [estado, setEstado] = useState('cargando')
  const [cargando, setCargando] = useState(true)

  const [abierta, setAbierta] = useState(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      setCargando(true)
      const desde = pagina * POR_PAGINA

      const { data, error, count } = await supabase
        .from('contabilidad_facturas')
        .select(CAMPOS, { count: 'exact' })
        .eq('empresa_id', empresaId)
        .order('fecha_emision', { ascending: false })
        .order('id', { ascending: false })
        .range(desde, desde + POR_PAGINA - 1)
      if (!vigente) return

      if (error) {
        console.error(error.message)
        setEstado('error')
      } else {
        setFacturas(data || [])
        setTotal(count || 0)
        setEstado('lista')
      }
      setCargando(false)
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [empresaId, pagina, version])

  if (estado === 'cargando') return <p className="fact-emp__mensaje">Cargando…</p>
  if (estado === 'error') return <p className="fact-emp__mensaje">No se pudieron cargar las facturas.</p>
  if (total === 0) return <p className="fact-emp__mensaje">Esta empresa todavía no tiene facturas.</p>

  return (
    <div className="fact-emp">
      <div className="fact-emp__tabla-wrap">
        <table className="fact-emp__tabla">
          <thead>
            <tr>
              <th className="fact-emp__th">Número</th>
              <th className="fact-emp__th">Emitida</th>
              <th className="fact-emp__th fact-emp__th_cifra">Aprendices</th>
              <th className="fact-emp__th fact-emp__th_cifra">Sin IVA</th>
              <th className="fact-emp__th fact-emp__th_cifra">Total con IVA</th>
              <th className="fact-emp__th">Estado</th>
              <th className="fact-emp__th">Vence</th>
            </tr>
          </thead>
          <tbody>
            {facturas.map((f) => (
              <tr
                key={f.id}
                className={f.estado === 'anulada' ? 'fact-emp__fila fact-emp__fila_anulada' : 'fact-emp__fila'}
                tabIndex={0}
                onClick={() => setAbierta(f.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setAbierta(f.id)
                }}
              >
                <td className="fact-emp__td fact-emp__td_numero">{f.numero}</td>
                <td className="fact-emp__td">{formatearFechaCorta(f.fecha_emision)}</td>
                <td className="fact-emp__td fact-emp__td_cifra">{f.total_aprendices}</td>
                <td className="fact-emp__td fact-emp__td_cifra">{formatearPesos(f.valor_sin_iva)}</td>
                <td className="fact-emp__td fact-emp__td_cifra fact-emp__td_total">
                  {formatearPesos(f.valor_total)}
                </td>
                <td className="fact-emp__td"><MarcaFactura factura={f} /></td>
                <td className="fact-emp__td"><VenceFactura factura={f} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Paginacion
        pagina={pagina}
        totalPaginas={Math.ceil(total / POR_PAGINA)}
        cargando={cargando}
        onCambio={setPagina}
      />

      {abierta && (
        <DetalleFactura
          facturaId={abierta}
          onCerrar={() => setAbierta(null)}
          onCambio={() => {
            setVersion((v) => v + 1)
            onCambioCartera()
          }}
        />
      )}
    </div>
  )
}

export default FacturasEmpresa
