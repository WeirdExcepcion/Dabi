import { useState, useEffect } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { formatearPesos } from '../../../lib/dinero'
import { formatearFechaCorta, hoyISO } from '../../../lib/fechas'
import PanelLateral from '../../compartidos/PanelLateral/PanelLateral'
import MarcaFactura from '../MarcaCobro/MarcaFactura'
import VenceFactura from '../MarcaCobro/VenceFactura'
import './DetalleFactura.css'

// Mensajes de registrar_pago_factura pensados para leerse tal cual.
const ERRORES_PROPIOS = ['rol', 'no existe', 'anulada', 'futura']

const RENGLONES = `
  matricula_id, nombre_completo, tipo_documento, numero_documento,
  curso, fecha_ingreso, valor_sin_iva
`

// Una factura con todo lo que cubre, y el pago de la factura completa. Se abre
// desde la sección Facturas y desde la ficha de cada empresa.
// onCambio avisa a quien la abrió que el pago cambió, para que recargue.
function DetalleFactura({ facturaId, onCerrar, onCambio }) {
  const [factura, setFactura] = useState(null)
  const [renglones, setRenglones] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const [resFactura, resRenglones] = await Promise.all([
        supabase.from('contabilidad_facturas').select('*').eq('id', facturaId).maybeSingle(),
        supabase
          .from('contabilidad_matriculas')
          .select(RENGLONES)
          .eq('factura_id', facturaId)
          .order('apellidos')
          .order('nombres'),
      ])
      if (!vigente) return

      const fallo = resFactura.error || resRenglones.error
      if (fallo || !resFactura.data) {
        if (fallo) console.error(fallo.message)
        setEstado('error')
        return
      }

      setFactura(resFactura.data)
      setRenglones(resRenglones.data || [])
      setEstado('lista')
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [facturaId, version])

  function alGuardarPago() {
    setVersion((v) => v + 1)
    onCambio()
  }

  return (
    <PanelLateral onCerrar={onCerrar}>
      <div className="det-fact">
        <div className="det-fact__encabezado">
          <div>
            <p className="det-fact__eyebrow">Factura</p>
            <h2 className="det-fact__titulo">{factura?.numero ?? '…'}</h2>
          </div>
          <button type="button" className="det-fact__cerrar" onClick={onCerrar} aria-label="Cerrar">
            ×
          </button>
        </div>

        {estado === 'cargando' && <p className="det-fact__mensaje">Cargando…</p>}
        {estado === 'error' && <p className="det-fact__mensaje">No se pudo cargar la factura.</p>}

        {estado === 'lista' && (
          <>
            <p className="det-fact__empresa">{factura.empresa || 'Sin empresa'}</p>
            {factura.nit && <p className="det-fact__nit">NIT {factura.nit}</p>}

            <dl className="det-fact__datos">
              <div className="det-fact__dato">
                <dt className="det-fact__clave">Emitida</dt>
                <dd className="det-fact__valor">{formatearFechaCorta(factura.fecha_emision)}</dd>
              </div>
              <div className="det-fact__dato">
                <dt className="det-fact__clave">Vence</dt>
                <dd className="det-fact__valor"><VenceFactura factura={factura} /></dd>
              </div>
              <div className="det-fact__dato">
                <dt className="det-fact__clave">Estado</dt>
                <dd className="det-fact__valor"><MarcaFactura factura={factura} /></dd>
              </div>
            </dl>

            <div className="det-fact__totales">
              <div className="det-fact__total">
                <span className="det-fact__clave">Sin IVA</span>
                <span className="det-fact__cifra">{formatearPesos(factura.valor_sin_iva)}</span>
              </div>
              <div className="det-fact__total">
                <span className="det-fact__clave">IVA</span>
                <span className="det-fact__cifra">
                  {formatearPesos(Number(factura.valor_total) - Number(factura.valor_sin_iva))}
                </span>
              </div>
              <div className="det-fact__total det-fact__total_final">
                <span className="det-fact__clave">Total</span>
                <span className="det-fact__cifra">{formatearPesos(factura.valor_total)}</span>
              </div>
            </div>

            <h3 className="det-fact__subtitulo">
              {renglones.length} {renglones.length === 1 ? 'aprendiz' : 'aprendices'}
            </h3>
            <ul className="det-fact__renglones">
              {renglones.map((r) => (
                <li key={r.matricula_id} className="det-fact__renglon">
                  <div>
                    <span className="det-fact__nombre">{r.nombre_completo}</span>
                    <span className="det-fact__detalle">
                      {r.tipo_documento} {r.numero_documento} · {r.curso} · ingreso{' '}
                      {formatearFechaCorta(r.fecha_ingreso)}
                    </span>
                  </div>
                  <span className="det-fact__renglon-valor">{formatearPesos(r.valor_sin_iva)}</span>
                </li>
              ))}
            </ul>

            {factura.estado === 'anulada' ? (
              <p className="det-fact__mensaje">Esta factura está anulada: no se le registra pago.</p>
            ) : (
              // key: al recargar después de guardar, el formulario arranca de
              // lo que quedó en la base y no de lo que se escribió.
              <PagoFactura
                key={`${factura.id}-${version}`}
                factura={factura}
                onGuardado={alGuardarPago}
              />
            )}
          </>
        )}
      </div>
    </PanelLateral>
  )
}

function PagoFactura({ factura, onGuardado }) {
  const [estadoPago, setEstadoPago] = useState(factura.estado_pago)
  const [fechaPago, setFechaPago] = useState(factura.fecha_pago || '')
  const [banco, setBanco] = useState(factura.entidad_bancaria || '')
  const [observaciones, setObservaciones] = useState(factura.observaciones || '')

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const cambio =
    estadoPago !== factura.estado_pago ||
    (estadoPago === 'pago' && fechaPago !== (factura.fecha_pago || '')) ||
    banco.trim() !== (factura.entidad_bancaria || '') ||
    observaciones.trim() !== (factura.observaciones || '')

  function cambiarEstado(nuevo) {
    setEstadoPago(nuevo)
    if (nuevo === 'pago' && !fechaPago) setFechaPago(hoyISO())
    setError('')
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')
    setGuardando(true)

    const { error: errorRpc } = await supabase.rpc('registrar_pago_factura', {
      p_factura_id: factura.id,
      p_estado_pago: estadoPago,
      p_fecha_pago: estadoPago === 'pago' ? (fechaPago || hoyISO()) : null,
      p_entidad_bancaria: banco,
      p_observaciones: observaciones,
    })

    setGuardando(false)

    if (errorRpc) {
      const propio = ERRORES_PROPIOS.some((t) => errorRpc.message.includes(t))
      setError(propio ? errorRpc.message : 'No se pudo registrar el pago')
      console.error(errorRpc.message)
      return
    }

    onGuardado()
  }

  return (
    <form className="det-fact__pago" onSubmit={guardar} noValidate>
      <h3 className="det-fact__subtitulo det-fact__subtitulo_pago">Pago</h3>
      <p className="det-fact__ayuda">
        Es el pago de la factura completa: les aplica a todos sus aprendices.
      </p>

      <div className="det-fact__fila">
        <div className="det-fact__campo det-fact__campo_medio">
          <label className="det-fact__label" htmlFor="pago_estado">Estado</label>
          <select
            id="pago_estado"
            className="det-fact__input"
            value={estadoPago}
            onChange={(e) => cambiarEstado(e.target.value)}
          >
            <option value="no_pago">No pagada</option>
            <option value="pago">Pagada</option>
          </select>
        </div>

        {estadoPago === 'pago' && (
          <div className="det-fact__campo det-fact__campo_medio">
            <label className="det-fact__label" htmlFor="pago_fecha">Fecha de pago</label>
            <input
              id="pago_fecha"
              type="date"
              className="det-fact__input"
              value={fechaPago}
              max={hoyISO()}
              onChange={(e) => {
                setFechaPago(e.target.value)
                setError('')
              }}
            />
          </div>
        )}
      </div>

      {estadoPago === 'pago' && (
        <div className="det-fact__campo">
          <label className="det-fact__label" htmlFor="pago_banco">Entidad bancaria</label>
          <input
            id="pago_banco"
            className="det-fact__input"
            value={banco}
            onChange={(e) => setBanco(e.target.value)}
            placeholder="Bancolombia…"
          />
        </div>
      )}

      <div className="det-fact__campo">
        <label className="det-fact__label" htmlFor="pago_observaciones">Observaciones de la factura</label>
        <textarea
          id="pago_observaciones"
          className="det-fact__input det-fact__input_texto"
          rows={3}
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
          placeholder="Acuerdos de pago, retenciones, notas para contabilidad…"
        />
      </div>

      {error && <p className="det-fact__error">{error}</p>}

      <button type="submit" className="det-fact__boton" disabled={guardando || !cambio}>
        {guardando ? 'Guardando…' : 'Guardar pago'}
      </button>
    </form>
  )
}

export default DetalleFactura
