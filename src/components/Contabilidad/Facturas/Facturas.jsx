import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../../../lib/supabaseClient'
import { formatearPesos } from '../../../lib/dinero'
import { formatearFechaCorta } from '../../../lib/fechas'
import Paginacion from '../../compartidos/Paginacion/Paginacion'
import MarcaFactura from '../MarcaCobro/MarcaFactura'
import VenceFactura from '../MarcaCobro/VenceFactura'
import DetalleFactura from '../DetalleFactura/DetalleFactura'
import './Facturas.css'

const POR_PAGINA = 25

const ESTADOS = [
  { id: 'todas', etiqueta: 'Todas' },
  { id: 'por_cobrar', etiqueta: 'Por cobrar' },
  { id: 'pagadas', etiqueta: 'Pagadas' },
  { id: 'anuladas', etiqueta: 'Anuladas' },
]

const SIN_RESUMEN = { facturas: 0, anuladas: 0, facturado: 0, por_cobrar: 0, pagado: 0, vencido: 0 }

// El color del borde al pasar el puntero, como en Empresas y el registro
// diario: rojo vencida, amarillo por cobrar, verde pagada. Anulada, ninguno.
function claseFila(f) {
  if (f.estado === 'anulada') return 'facturas-conta__fila facturas-conta__fila_anulada'
  if (f.estado_pago === 'pago') return 'facturas-conta__fila facturas-conta__fila_pagada'
  if (f.vencida) return 'facturas-conta__fila facturas-conta__fila_vencida'
  return 'facturas-conta__fila facturas-conta__fila_por-cobrar'
}

// Todas las facturas de todas las empresas. Los filtros los aplica la base en
// buscar_facturas, y resumen_facturas suma sobre lo mismo: la lista y los
// totales de arriba no pueden contar cosas distintas.
function Facturas() {
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState('todas')
  const [soloVencidas, setSoloVencidas] = useState(false)
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [pagina, setPagina] = useState(0)

  const [facturas, setFacturas] = useState([])
  const [total, setTotal] = useState(0)
  const [resumen, setResumen] = useState(SIN_RESUMEN)
  const [estado, setEstado] = useState('cargando')
  const [cargando, setCargando] = useState(true)

  const [abierta, setAbierta] = useState(null)
  // Subirlo vuelve a consultar después de registrar un pago.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setPagina(0)
    }, 400)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  // Los mismos argumentos para las dos funciones. Con useMemo el objeto solo
  // cambia cuando cambia un filtro, y los efectos dependen de él sin dispararse
  // de más.
  const filtros = useMemo(() => ({
    p_desde: desde || null,
    p_hasta: hasta || null,
    p_estado: estadoFiltro,
    p_solo_vencidas: soloVencidas,
    p_texto: busquedaAplicada || null,
  }), [desde, hasta, estadoFiltro, soloVencidas, busquedaAplicada])

  useEffect(() => {
    let vigente = true

    async function cargar() {
      setCargando(true)
      const inicio = pagina * POR_PAGINA

      const { data, error, count } = await supabase
        .rpc('buscar_facturas', filtros, { count: 'exact' })
        .order('fecha_emision', { ascending: false })
        .order('id', { ascending: false })
        .range(inicio, inicio + POR_PAGINA - 1)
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
  }, [filtros, pagina, version])

  useEffect(() => {
    let vigente = true

    async function sumar() {
      const { data, error } = await supabase.rpc('resumen_facturas', filtros).single()
      if (!vigente) return
      if (error) {
        console.error(error.message)
        return
      }
      setResumen(data || SIN_RESUMEN)
    }

    sumar()
    return () => {
      vigente = false
    }
  }, [filtros, version])

  // Cada filtro vuelve a la primera página: la quinta página de otro filtro
  // no tiene por qué existir en este.
  function filtrar(setter) {
    return (valor) => {
      setter(valor)
      setPagina(0)
    }
  }

  const hayFiltros = desde || hasta || estadoFiltro !== 'todas' || soloVencidas || busquedaAplicada

  function limpiar() {
    setDesde('')
    setHasta('')
    setEstadoFiltro('todas')
    setSoloVencidas(false)
    setBusqueda('')
    setBusquedaAplicada('')
    setPagina(0)
  }

  return (
    <section className="facturas-conta">
      <header className="facturas-conta__header">
        <p className="facturas-conta__eyebrow">Contabilidad</p>
        <h1 className="facturas-conta__titulo">Facturas</h1>
      </header>

      <div className="facturas-conta__filtros">
        <input
          type="text"
          className="facturas-conta__busqueda"
          placeholder="Buscar por número, empresa o NIT…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <div className="facturas-conta__campo">
          <label className="facturas-conta__label" htmlFor="fact_desde">Emitidas desde</label>
          <input
            id="fact_desde"
            type="date"
            className="facturas-conta__fecha"
            value={desde}
            max={hasta || undefined}
            onChange={(e) => filtrar(setDesde)(e.target.value)}
          />
        </div>

        <div className="facturas-conta__campo">
          <label className="facturas-conta__label" htmlFor="fact_hasta">Hasta</label>
          <input
            id="fact_hasta"
            type="date"
            className="facturas-conta__fecha"
            value={hasta}
            min={desde || undefined}
            onChange={(e) => filtrar(setHasta)(e.target.value)}
          />
        </div>
      </div>

      <div className="facturas-conta__chips">
        <div className="facturas-conta__grupo" role="radiogroup" aria-label="Estado de pago">
          {ESTADOS.map((e) => (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={estadoFiltro === e.id}
              className={
                estadoFiltro === e.id
                  ? 'facturas-conta__chip facturas-conta__chip_activo'
                  : 'facturas-conta__chip'
              }
              onClick={() => filtrar(setEstadoFiltro)(e.id)}
            >
              {e.etiqueta}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-pressed={soloVencidas}
          className={
            soloVencidas
              ? 'facturas-conta__chip facturas-conta__chip_vencidas facturas-conta__chip_activo'
              : 'facturas-conta__chip facturas-conta__chip_vencidas'
          }
          onClick={() => filtrar(setSoloVencidas)(!soloVencidas)}
        >
          Solo vencidas
        </button>

        {hayFiltros && (
          <button type="button" className="facturas-conta__limpiar" onClick={limpiar}>
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Todo con IVA: es lo que la empresa paga de verdad. Las anuladas
          aparecen en la lista si se piden, pero no suman. */}
      <div className="facturas-conta__resumen">
        <div className="facturas-conta__tarjeta">
          <p className="facturas-conta__tarjeta-titulo">Facturado</p>
          <p className="facturas-conta__cifra">{formatearPesos(resumen.facturado)}</p>
          <p className="facturas-conta__nota">
            {resumen.facturas} {resumen.facturas === 1 ? 'factura' : 'facturas'}
            {resumen.anuladas > 0 &&
              ` · ${resumen.anuladas} ${resumen.anuladas === 1 ? 'anulada, que no suma' : 'anuladas, que no suman'}`}
          </p>
        </div>
        <div className="facturas-conta__tarjeta">
          <p className="facturas-conta__tarjeta-titulo">Por cobrar</p>
          <p className="facturas-conta__cifra facturas-conta__cifra_por-cobrar">
            {formatearPesos(resumen.por_cobrar)}
          </p>
        </div>
        <div className="facturas-conta__tarjeta">
          <p className="facturas-conta__tarjeta-titulo">Vencido</p>
          <p className="facturas-conta__cifra facturas-conta__cifra_vencido">
            {formatearPesos(resumen.vencido)}
          </p>
          <p className="facturas-conta__nota">Parte de lo por cobrar</p>
        </div>
        <div className="facturas-conta__tarjeta">
          <p className="facturas-conta__tarjeta-titulo">Pagado</p>
          <p className="facturas-conta__cifra facturas-conta__cifra_pagado">
            {formatearPesos(resumen.pagado)}
          </p>
        </div>
      </div>

      {estado === 'cargando' && <p className="facturas-conta__mensaje">Cargando…</p>}
      {estado === 'error' && <p className="facturas-conta__mensaje">No se pudieron cargar las facturas.</p>}

      {estado === 'lista' && total === 0 && (
        <p className="facturas-conta__mensaje">
          {hayFiltros ? 'Ninguna factura coincide con los filtros.' : 'Todavía no hay facturas.'}
        </p>
      )}

      {estado === 'lista' && total > 0 && (
        <>
          <div className="facturas-conta__tabla-wrap">
            <table className="facturas-conta__tabla">
              <thead>
                <tr>
                  <th className="facturas-conta__th">Número</th>
                  <th className="facturas-conta__th">Empresa</th>
                  <th className="facturas-conta__th">Emitida</th>
                  <th className="facturas-conta__th facturas-conta__th_cifra">Aprendices</th>
                  <th className="facturas-conta__th facturas-conta__th_cifra">Total</th>
                  <th className="facturas-conta__th">Estado</th>
                  <th className="facturas-conta__th">Vence</th>
                </tr>
              </thead>
              <tbody>
                {facturas.map((f) => (
                  <tr
                    key={f.id}
                    className={claseFila(f)}
                    tabIndex={0}
                    onClick={() => setAbierta(f.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setAbierta(f.id)
                    }}
                  >
                    <td className="facturas-conta__td facturas-conta__td_numero">{f.numero}</td>
                    <td className="facturas-conta__td">
                      <span className="facturas-conta__principal">{f.empresa || '—'}</span>
                      {f.nit && <span className="facturas-conta__secundario">NIT {f.nit}</span>}
                    </td>
                    <td className="facturas-conta__td facturas-conta__td_fecha">
                      {formatearFechaCorta(f.fecha_emision)}
                    </td>
                    <td className="facturas-conta__td facturas-conta__td_cifra">{f.total_aprendices}</td>
                    <td className="facturas-conta__td facturas-conta__td_cifra">
                      <span className="facturas-conta__principal">{formatearPesos(f.valor_total)}</span>
                      <span className="facturas-conta__secundario">
                        {formatearPesos(f.valor_sin_iva)} sin IVA
                      </span>
                    </td>
                    <td className="facturas-conta__td"><MarcaFactura factura={f} /></td>
                    <td className="facturas-conta__td"><VenceFactura factura={f} /></td>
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
        </>
      )}

      {abierta && (
        <DetalleFactura
          facturaId={abierta}
          onCerrar={() => setAbierta(null)}
          onCambio={() => setVersion((v) => v + 1)}
        />
      )}
    </section>
  )
}

export default Facturas
