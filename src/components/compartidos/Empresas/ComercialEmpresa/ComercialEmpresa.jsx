import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { invalidarCatalogo } from '../../../../lib/catalogos'
import { formatearFechaCorta, hoyISO, sumarDias } from '../../../../lib/fechas'
import { PUEDE_EDITAR_EMPRESAS } from '../../../../constants/permisos'
import { useCatalogos } from '../../../../hooks/useCatalogos'
import SelectorBuscable from '../../SelectorBuscable/SelectorBuscable'
import './ComercialEmpresa.css'

const CATALOGOS = ['comerciales']

const MODOS = [
  { id: 'existente', etiqueta: 'Elegir de la lista' },
  { id: 'nuevo', etiqueta: 'Registrar uno nuevo' },
]

// Mensajes que asignar_comercial lanza pensados para leerse tal cual.
const ERRORES_PROPIOS = ['rol', 'fecha', 'comercial', 'empresa', 'periodo']

// En la base el periodo es [desde, hasta): `hasta` es el día en que empezó el
// siguiente. Para leerlo, el último día es el anterior.
function describirPeriodo(p) {
  const fin = p.hasta ? formatearFechaCorta(sumarDias(p.hasta, -1)) : 'hoy'
  return `${formatearFechaCorta(p.desde)} – ${fin}`
}

// El comercial de la empresa y su historial. Se usa igual en la ficha de
// Alturas y en la de Contabilidad.
function ComercialEmpresa({ empresaId, rol }) {
  const puedeAsignar = PUEDE_EDITAR_EMPRESAS.includes(rol)

  const [periodos, setPeriodos] = useState([])
  const [estado, setEstado] = useState('cargando')
  const [version, setVersion] = useState(0)
  const [editando, setEditando] = useState(false)
  const [verHistorial, setVerHistorial] = useState(false)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const { data, error } = await supabase
        .from('empresa_comerciales')
        .select('id, desde, hasta, comerciales ( id, nombre, telefono, correo )')
        .eq('empresa_id', empresaId)
        .order('desde', { ascending: false })
      if (!vigente) return

      if (error) {
        console.error(error.message)
        setEstado('error')
        return
      }

      setPeriodos(data || [])
      setEstado('lista')
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [empresaId, version])

  if (estado === 'cargando') return null
  if (estado === 'error') {
    return <p className="comercial-emp__nota">No se pudo cargar el comercial.</p>
  }

  const actual = periodos.find((p) => p.hasta === null) || null
  const anteriores = periodos.filter((p) => p.hasta !== null)

  return (
    <div className="comercial-emp">
      <div className="comercial-emp__fila">
        <span className="comercial-emp__etiqueta">Comercial</span>

        {actual ? (
          <span className="comercial-emp__actual">
            <span className="comercial-emp__nombre">{actual.comerciales.nombre}</span>
            {actual.comerciales.telefono && (
              <span className="comercial-emp__dato">{actual.comerciales.telefono}</span>
            )}
            {actual.comerciales.correo && (
              <span className="comercial-emp__dato">{actual.comerciales.correo}</span>
            )}
            <span className="comercial-emp__dato">desde {formatearFechaCorta(actual.desde)}</span>
          </span>
        ) : (
          <span className="comercial-emp__vacio">Sin comercial asignado</span>
        )}

        <span className="comercial-emp__acciones">
          {puedeAsignar && !editando && (
            <button type="button" className="comercial-emp__enlace" onClick={() => setEditando(true)}>
              {actual ? 'Cambiar' : 'Asignar'}
            </button>
          )}
          {anteriores.length > 0 && (
            <button
              type="button"
              className="comercial-emp__enlace"
              onClick={() => setVerHistorial((v) => !v)}
            >
              {verHistorial ? 'Ocultar historial' : `Historial (${anteriores.length})`}
            </button>
          )}
        </span>
      </div>

      {editando && (
        <AsignarComercial
          empresaId={empresaId}
          actual={actual}
          onListo={() => {
            setEditando(false)
            setVersion((v) => v + 1)
          }}
          onCancelar={() => setEditando(false)}
        />
      )}

      {verHistorial && (
        <ul className="comercial-emp__historial">
          {anteriores.map((p) => (
            <li key={p.id} className="comercial-emp__periodo">
              <span className="comercial-emp__periodo-nombre">{p.comerciales.nombre}</span>
              <span className="comercial-emp__periodo-fechas">{describirPeriodo(p)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function AsignarComercial({ empresaId, actual, onListo, onCancelar }) {
  const { catalogos } = useCatalogos(CATALOGOS)
  const comerciales = catalogos.comerciales || []

  const [modo, setModo] = useState('existente')
  const [comercialId, setComercialId] = useState(actual ? String(actual.comerciales.id) : '')
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [correo, setCorreo] = useState('')
  const [desde, setDesde] = useState(hoyISO())

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  async function asignar(idComercial) {
    const { error: errorRpc } = await supabase.rpc('asignar_comercial', {
      p_empresa_id: empresaId,
      p_comercial_id: idComercial,
      p_desde: desde,
    })

    if (errorRpc) {
      const propio = ERRORES_PROPIOS.some((t) => errorRpc.message.includes(t))
      setError(propio ? errorRpc.message : 'No se pudo asignar el comercial')
      console.error(errorRpc.message)
      return false
    }
    return true
  }

  async function guardar(e) {
    e.preventDefault()
    setError('')

    if (!desde) {
      setError('Indica desde cuándo.')
      return
    }
    if (modo === 'existente' && !comercialId) {
      setError('Elige un comercial de la lista, o registra uno nuevo.')
      return
    }
    if (modo === 'nuevo' && nombre.trim() === '') {
      setError('Escribe el nombre del comercial.')
      return
    }

    setGuardando(true)

    let idComercial = Number(comercialId)

    if (modo === 'nuevo') {
      const { data, error: errorNuevo } = await supabase
        .from('comerciales')
        .insert({
          nombre: nombre.trim(),
          telefono: telefono.trim() || null,
          correo: correo.trim() || null,
        })
        .select('id')
        .single()

      if (errorNuevo) {
        setGuardando(false)
        setError(
          errorNuevo.code === '23505'
            ? 'Ya existe un comercial con ese nombre: elígelo de la lista.'
            : 'No se pudo registrar el comercial'
        )
        console.error(errorNuevo.message)
        return
      }

      // Ya existe aunque la asignación falle: si se reintenta, se elige en
      // vez de registrarlo dos veces.
      invalidarCatalogo('comerciales')
      idComercial = data.id
      setComercialId(String(data.id))
      setModo('existente')
    }

    const ok = await asignar(idComercial)
    setGuardando(false)
    if (ok) onListo()
  }

  async function quitar() {
    setError('')
    setGuardando(true)
    const ok = await asignar(null)
    setGuardando(false)
    if (ok) onListo()
  }

  return (
    <form className="comercial-emp__form" onSubmit={guardar} noValidate>
      <div className="comercial-emp__modos" role="radiogroup" aria-label="Comercial">
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={modo === m.id}
            className={modo === m.id ? 'comercial-emp__modo comercial-emp__modo_activo' : 'comercial-emp__modo'}
            onClick={() => {
              setModo(m.id)
              setError('')
            }}
          >
            {m.etiqueta}
          </button>
        ))}
      </div>

      {modo === 'existente' ? (
        <div className="comercial-emp__campo comercial-emp__campo_ancho">
          <label className="comercial-emp__label" htmlFor={`comercial_${empresaId}`}>Comercial</label>
          <SelectorBuscable
            id={`comercial_${empresaId}`}
            opciones={comerciales}
            valor={comercialId}
            onCambio={setComercialId}
            vacioTexto="Elige uno…"
          />
        </div>
      ) : (
        <div className="comercial-emp__campos">
          <div className="comercial-emp__campo comercial-emp__campo_ancho">
            <label className="comercial-emp__label" htmlFor="comercial_nombre">Nombre *</label>
            <input
              id="comercial_nombre"
              className="comercial-emp__input"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="comercial-emp__campo">
            <label className="comercial-emp__label" htmlFor="comercial_telefono">Teléfono</label>
            <input
              id="comercial_telefono"
              type="tel"
              className="comercial-emp__input"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>
          <div className="comercial-emp__campo">
            <label className="comercial-emp__label" htmlFor="comercial_correo">Correo</label>
            <input
              id="comercial_correo"
              type="email"
              className="comercial-emp__input"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="comercial-emp__campo">
        <label className="comercial-emp__label" htmlFor={`comercial_desde_${empresaId}`}>Desde</label>
        <input
          id={`comercial_desde_${empresaId}`}
          type="date"
          className="comercial-emp__input"
          value={desde}
          min={actual?.desde}
          max={hoyISO()}
          onChange={(e) => setDesde(e.target.value)}
        />
      </div>

      {actual && (
        <p className="comercial-emp__ayuda">
          {actual.comerciales.nombre} quedará en el historial hasta el día anterior a
          esa fecha. Si solo te equivocaste al elegirlo, usa la fecha en que empezó
          ({formatearFechaCorta(actual.desde)}) y se corrige sin dejar rastro.
        </p>
      )}

      {error && <p className="comercial-emp__error">{error}</p>}

      <div className="comercial-emp__botones">
        {actual && (
          <button
            type="button"
            className="comercial-emp__boton comercial-emp__boton_quitar"
            onClick={quitar}
            disabled={guardando}
          >
            Dejar sin comercial
          </button>
        )}
        <button
          type="button"
          className="comercial-emp__boton comercial-emp__boton_secundario"
          onClick={onCancelar}
          disabled={guardando}
        >
          Cancelar
        </button>
        <button type="submit" className="comercial-emp__boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}

export default ComercialEmpresa
