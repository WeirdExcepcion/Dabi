import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearFechaCorta, hoyISO, sumarDias } from '../../../../lib/fechas'
import MarcaCobro from '../../MarcaCobro/MarcaCobro'
import Paginacion from '../../../compartidos/Paginacion/Paginacion'
import './FacturasEmpresa.css'

const POR_PAGINA = 25

const CAMPOS = `
  id, numero, fecha_emision, estado, estado_pago, fecha_pago,
  total_aprendices, valor_sin_iva, valor_total
`

function marcaDeFactura(f) {
  if (f.estado === 'anulada') return <MarcaCobro estado="anulada">Anulada</MarcaCobro>
  if (f.estado_pago === 'pago') {
    return (
      <MarcaCobro estado="pagado">
        Pagada{f.fecha_pago && ` · ${formatearFechaCorta(f.fecha_pago)}`}
      </MarcaCobro>
    )
  }
  return <MarcaCobro estado="no-pagado">No pagada</MarcaCobro>
}

// plazoDias: días que la empresa tiene para pagar (0 si es de contado), o null
// si no hay con qué calcular el vencimiento. En ese caso la columna no sale.
function FacturasEmpresa({ empresaId, plazoDias }) {
  const [facturas, setFacturas] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(0)
  const [estado, setEstado] = useState('cargando')
  const [cargando, setCargando] = useState(true)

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
  }, [empresaId, pagina])

  if (estado === 'cargando') return <p className="fact-emp__mensaje">Cargando…</p>
  if (estado === 'error') return <p className="fact-emp__mensaje">No se pudieron cargar las facturas.</p>
  if (total === 0) return <p className="fact-emp__mensaje">Esta empresa todavía no tiene facturas.</p>

  const conVencimiento = plazoDias !== null
  const hoy = hoyISO()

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
              {conVencimiento && <th className="fact-emp__th">Vence</th>}
            </tr>
          </thead>
          <tbody>
            {facturas.map((f) => {
              // Solo interesa cuándo vence lo que todavía se debe.
              const pendiente = f.estado === 'emitida' && f.estado_pago === 'no_pago'
              const vence = conVencimiento && pendiente ? sumarDias(f.fecha_emision, plazoDias) : null
              const vencida = vence !== null && vence < hoy

              return (
                <tr
                  key={f.id}
                  className={f.estado === 'anulada' ? 'fact-emp__fila fact-emp__fila_anulada' : 'fact-emp__fila'}
                >
                  <td className="fact-emp__td fact-emp__td_numero">{f.numero}</td>
                  <td className="fact-emp__td">{formatearFechaCorta(f.fecha_emision)}</td>
                  <td className="fact-emp__td fact-emp__td_cifra">{f.total_aprendices}</td>
                  <td className="fact-emp__td fact-emp__td_cifra">{formatearPesos(f.valor_sin_iva)}</td>
                  <td className="fact-emp__td fact-emp__td_cifra fact-emp__td_total">
                    {formatearPesos(f.valor_total)}
                  </td>
                  <td className="fact-emp__td">{marcaDeFactura(f)}</td>
                  {conVencimiento && (
                    <td className={vencida ? 'fact-emp__td fact-emp__td_vencida' : 'fact-emp__td'}>
                      {vence ? `${formatearFechaCorta(vence)}${vencida ? ' · vencida' : ''}` : '—'}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Paginacion
        pagina={pagina}
        totalPaginas={Math.ceil(total / POR_PAGINA)}
        cargando={cargando}
        onCambio={setPagina}
      />
    </div>
  )
}

export default FacturasEmpresa
