import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearMarcaTiempo } from '../../../../lib/fechas'
import { conIva } from '../../../../lib/facturacion'
import './TarifasEmpresa.css'

function aTexto(valor) {
  return valor === null || valor === undefined ? '' : String(Number(valor))
}

// Se editan todas en la tabla y se guardan juntas: así se puede llenar la
// lista completa de corrido y revisar antes de que cambie nada.
function TarifasEmpresa({ empresaId }) {
  const [filas, setFilas] = useState([])
  const [valores, setValores] = useState({})
  const [estado, setEstado] = useState('cargando')
  const [version, setVersion] = useState(0)

  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const { data, error: errorConsulta } = await supabase
        .from('contabilidad_tarifas')
        .select('curso_id, curso, curso_activo, valor_sin_iva, actualizado_en')
        .eq('empresa_id', empresaId)
        .order('curso')
      if (!vigente) return

      if (errorConsulta) {
        console.error(errorConsulta.message)
        setEstado('error')
        return
      }

      setFilas(data || [])
      setValores(Object.fromEntries((data || []).map((f) => [f.curso_id, aTexto(f.valor_sin_iva)])))
      setEstado('lista')
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [empresaId, version])

  // Lo que difiere de lo guardado. Un campo vaciado es una tarifa por quitar.
  const cambios = filas
    .map((f) => ({ fila: f, texto: (valores[f.curso_id] ?? '').trim() }))
    .filter(({ fila, texto }) => texto !== aTexto(fila.valor_sin_iva))

  const invalidos = cambios.filter(({ texto }) => texto !== '' && !(Number(texto) > 0))

  function escribir(cursoId, texto) {
    setValores((v) => ({ ...v, [cursoId]: texto }))
    setError('')
    setAviso('')
  }

  function descartar() {
    setValores(Object.fromEntries(filas.map((f) => [f.curso_id, aTexto(f.valor_sin_iva)])))
    setError('')
  }

  async function guardar() {
    if (invalidos.length > 0) {
      setError('Revisa las tarifas marcadas: deben ser un valor mayor que cero, o quedar vacías.')
      return
    }

    setGuardando(true)
    setError('')

    const porGuardar = cambios
      .filter(({ texto }) => texto !== '')
      .map(({ fila, texto }) => ({ empresa_id: empresaId, curso_id: fila.curso_id, valor_sin_iva: Number(texto) }))
    const porQuitar = cambios.filter(({ texto }) => texto === '').map(({ fila }) => fila.curso_id)

    const [resGuardar, resQuitar] = await Promise.all([
      porGuardar.length > 0
        ? supabase.from('precios_empresa').upsert(porGuardar, { onConflict: 'empresa_id,curso_id' })
        : { error: null },
      porQuitar.length > 0
        ? supabase.from('precios_empresa').delete().eq('empresa_id', empresaId).in('curso_id', porQuitar)
        : { error: null },
    ])

    setGuardando(false)

    const fallo = resGuardar.error || resQuitar.error
    if (fallo) {
      setError('No se pudieron guardar las tarifas')
      console.error(fallo.message)
      // Si una de las dos sí pasó, la tabla tiene que mostrar lo que quedó.
      setVersion((v) => v + 1)
      return
    }

    const n = cambios.length
    setAviso(`Se ${n === 1 ? 'guardó 1 cambio' : `guardaron ${n} cambios`}.`)
    setVersion((v) => v + 1)
  }

  if (estado === 'cargando') return <p className="tarifas__mensaje">Cargando…</p>
  if (estado === 'error') return <p className="tarifas__mensaje">No se pudieron cargar las tarifas.</p>
  if (filas.length === 0) return <p className="tarifas__mensaje">No hay cursos activos.</p>

  const conTarifa = filas.filter((f) => f.valor_sin_iva !== null).length

  return (
    <div className="tarifas">
      <p className="tarifas__intro">
        Lo que se le cobra a esta empresa por aprendiz en cada curso, sin IVA. Es el
        valor que Diligenciar propone al facturar. Un curso sin tarifa se diligencia
        a mano. {conTarifa} de {filas.length} cursos con tarifa.
      </p>

      <div className="tarifas__tabla-wrap">
        <table className="tarifas__tabla">
          <thead>
            <tr>
              <th className="tarifas__th">Curso</th>
              <th className="tarifas__th">Tarifa sin IVA</th>
              <th className="tarifas__th tarifas__th_cifra">Con IVA</th>
              <th className="tarifas__th">Actualizada</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const texto = valores[f.curso_id] ?? ''
              const cambiada = texto.trim() !== aTexto(f.valor_sin_iva)
              const invalida = invalidos.some((c) => c.fila.curso_id === f.curso_id)
              const numero = Number(texto)

              return (
                <tr
                  key={f.curso_id}
                  className={cambiada ? 'tarifas__fila tarifas__fila_cambiada' : 'tarifas__fila'}
                >
                  <td className="tarifas__td tarifas__td_curso">
                    <label htmlFor={`tarifa_${f.curso_id}`}>{f.curso}</label>
                    {!f.curso_activo && <span className="tarifas__inactivo">Curso inactivo</span>}
                  </td>
                  <td className="tarifas__td">
                    <input
                      id={`tarifa_${f.curso_id}`}
                      type="number"
                      min="0"
                      step="1000"
                      className={invalida ? 'tarifas__input tarifas__input_invalido' : 'tarifas__input'}
                      value={texto}
                      onChange={(e) => escribir(f.curso_id, e.target.value)}
                      placeholder="Sin tarifa"
                    />
                    {cambiada && texto.trim() === '' && (
                      <span className="tarifas__quitar">Se quitará</span>
                    )}
                  </td>
                  <td className="tarifas__td tarifas__td_cifra">
                    {numero > 0 ? formatearPesos(conIva(numero)) : '—'}
                  </td>
                  <td className="tarifas__td tarifas__td_fecha">
                    {f.valor_sin_iva === null ? '—' : formatearMarcaTiempo(f.actualizado_en)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {error && <p className="tarifas__error">{error}</p>}

      <div className="tarifas__pie">
        <p className="tarifas__estado">
          {cambios.length > 0
            ? `${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'} sin guardar`
            : aviso || 'Sin cambios'}
        </p>
        <div className="tarifas__botones">
          {cambios.length > 0 && (
            <button type="button" className="tarifas__boton tarifas__boton_secundario" onClick={descartar} disabled={guardando}>
              Descartar
            </button>
          )}
          <button
            type="button"
            className="tarifas__boton"
            onClick={guardar}
            disabled={guardando || cambios.length === 0}
          >
            {guardando ? 'Guardando…' : 'Guardar tarifas'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default TarifasEmpresa
