import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearFechaCorta } from '../../../../lib/fechas'
import { accionFila, conIva, estadoCobro, etiquetaCobro, mensajeDiligenciado } from '../../../../lib/facturacion'
import { limpiarParaFiltro } from '../../../../lib/postgrest'
import Modal from '../../../compartidos/Modal/Modal'
import Paginacion from '../../../compartidos/Paginacion/Paginacion'
import MarcaCobro from '../../MarcaCobro/MarcaCobro'
import ValorFactura from '../../ValorFactura/ValorFactura'
import Diligenciar from '../../RegistroContabilidad/Diligenciar/Diligenciar'
import './MatriculasEmpresa.css'

const POR_PAGINA = 25

const FILTROS = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'sin-facturar', etiqueta: 'Sin facturar' },
  { id: 'sin-numero', etiqueta: 'Sin número' },
  { id: 'no-pagado', etiqueta: 'Facturados sin pagar' },
  { id: 'pagado', etiqueta: 'Pagados' },
]

// Los estados de estadoCobro, traducidos a columnas de la vista para que el
// filtro lo haga la base y la paginación cuente bien. "Sin facturar" incluye a
// los diligenciados sin número: a esos también les falta la factura.
function filtrarPorCobro(consulta, filtro) {
  if (filtro === 'sin-facturar') return consulta.neq('estado_facturacion', 'facturado')
  if (filtro === 'sin-numero') return consulta.eq('estado_facturacion', 'sin_numero')
  if (filtro === 'no-pagado') return consulta.eq('estado_facturacion', 'facturado').eq('estado_pago', 'no_pago')
  if (filtro === 'pagado') return consulta.eq('estado_facturacion', 'facturado').eq('estado_pago', 'pago')
  return consulta
}

const numerable = (fila) => fila.estado_facturacion === 'sin_numero'

// Mensajes de numerar_matriculas pensados para leerse tal cual.
const ERRORES_NUMERAR = ['rol', 'número', 'aprendiz', 'diligenciado', 'empresa', 'pago', 'anulada']

// Lee contabilidad_matriculas y no aprendices_por_empresa como la ficha de
// Alturas: los roles contables no tienen select sobre aprendices, y esta vista
// ya trae el estado de cobro de cada curso.
function MatriculasEmpresa({ empresaId, filtro, onFiltro, onCambioCartera }) {
  const [filas, setFilas] = useState([])
  const [total, setTotal] = useState(0)
  const [pagina, setPagina] = useState(0)
  const [estado, setEstado] = useState('cargando')
  const [cargando, setCargando] = useState(true)

  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')

  const [diligenciando, setDiligenciando] = useState(null)
  // Ids de los aprendices sin número marcados para ponerles el mismo número.
  const [seleccion, setSeleccion] = useState([])
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState('')

  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setPagina(0)
    }, 400)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  useEffect(() => {
    let vigente = true

    async function cargar() {
      setCargando(true)

      let consulta = supabase
        .from('contabilidad_matriculas')
        .select('*', { count: 'exact' })
        .eq('empresa_id', empresaId)

      consulta = filtrarPorCobro(consulta, filtro)

      const termino = limpiarParaFiltro(busquedaAplicada)
      if (termino) {
        consulta = consulta.or(`nombre_completo.ilike.%${termino}%,numero_documento.ilike.%${termino}%`)
      }

      const desde = pagina * POR_PAGINA
      const { data, error, count } = await consulta
        .order('fecha_ingreso', { ascending: false })
        .order('matricula_id', { ascending: false })
        .range(desde, desde + POR_PAGINA - 1)
      if (!vigente) return

      if (error) {
        console.error(error.message)
        setEstado('error')
      } else {
        setFilas(data || [])
        setTotal(count || 0)
        setEstado('lista')
        // Lo marcado era de la página anterior: con otra lista no aplica.
        setSeleccion([])
      }
      setCargando(false)
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [empresaId, filtro, busquedaAplicada, pagina, version])

  function elegirFiltro(id) {
    onFiltro(id)
    setPagina(0)
    setAviso('')
  }

  function alternar(id) {
    setSeleccion((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
    setAviso('')
  }

  function alNumerar(resultado) {
    const { numero, numerados, total_aprendices: n } = resultado
    setAviso(
      resultado.creada
        ? `Se creó la factura ${numero} con ${numerados} ${numerados === 1 ? 'aprendiz' : 'aprendices'}.`
        : `Se sumaron a la factura ${numero}, que ahora cubre ${n} ${n === 1 ? 'aprendiz' : 'aprendices'}.`
    )
    setVersion((v) => v + 1)
    onCambioCartera()
  }

  function alGuardar(resultado) {
    setDiligenciando(null)
    setAviso(mensajeDiligenciado(resultado))
    setVersion((v) => v + 1)
    onCambioCartera()
  }

  if (estado === 'cargando') return <p className="mat-emp__mensaje">Cargando…</p>
  if (estado === 'error') return <p className="mat-emp__mensaje">No se pudieron cargar los aprendices.</p>

  const hayCriterio = filtro !== 'todos' || busquedaAplicada
  const numerables = filas.filter(numerable)
  const todasMarcadas = numerables.length > 0 && numerables.every((f) => seleccion.includes(f.matricula_id))
  const marcadas = filas.filter((f) => seleccion.includes(f.matricula_id))

  return (
    <div className="mat-emp">
      <div className="mat-emp__controles">
        <input
          type="text"
          className="mat-emp__busqueda"
          placeholder="Buscar por nombre o documento…"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
        />

        <div className="mat-emp__filtros" role="radiogroup" aria-label="Estado de cobro">
          {FILTROS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filtro === f.id}
              className={filtro === f.id ? 'mat-emp__filtro mat-emp__filtro_activo' : 'mat-emp__filtro'}
              onClick={() => elegirFiltro(f.id)}
            >
              {f.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div className="mat-emp__resumen">
        <span className="mat-emp__conteo">
          {total} {total === 1 ? 'curso' : 'cursos'}
        </span>
        {aviso && <span className="mat-emp__aviso">{aviso}</span>}
        {numerables.length > 0 && seleccion.length === 0 && (
          <span className="mat-emp__pista">
            Marca los que van en la misma factura para ponerles el número de una vez.
          </span>
        )}
      </div>

      {seleccion.length > 0 && (
        <NumerarSeleccion
          marcadas={marcadas}
          onNumerado={alNumerar}
          onCancelar={() => setSeleccion([])}
        />
      )}

      {total === 0 ? (
        <p className="mat-emp__mensaje">
          {hayCriterio
            ? 'Ningún aprendiz coincide con la búsqueda o el filtro.'
            : 'Esta empresa aún no tiene aprendices matriculados.'}
        </p>
      ) : (
        <>
          <div className="mat-emp__tabla-wrap">
            <table className="mat-emp__tabla">
              <thead>
                <tr>
                  <th className="mat-emp__th mat-emp__th_marca">
                    {numerables.length > 0 && (
                      <input
                        type="checkbox"
                        className="mat-emp__casilla"
                        checked={todasMarcadas}
                        onChange={() =>
                          setSeleccion(todasMarcadas ? [] : numerables.map((f) => f.matricula_id))
                        }
                        aria-label="Marcar todos los sin número de esta página"
                      />
                    )}
                  </th>
                  <th className="mat-emp__th">Ingreso</th>
                  <th className="mat-emp__th">Aprendiz</th>
                  <th className="mat-emp__th">Curso</th>
                  <th className="mat-emp__th">Estado</th>
                  <th className="mat-emp__th">Factura</th>
                  <th className="mat-emp__th mat-emp__th_cifra">Valor</th>
                  <th className="mat-emp__th" />
                </tr>
              </thead>
              <tbody>
                {filas.map((fila) => (
                  <tr
                    key={fila.matricula_id}
                    className={
                      seleccion.includes(fila.matricula_id)
                        ? 'mat-emp__fila mat-emp__fila_marcada'
                        : 'mat-emp__fila'
                    }
                  >
                    <td className="mat-emp__td mat-emp__td_marca">
                      {numerable(fila) && (
                        <input
                          type="checkbox"
                          className="mat-emp__casilla"
                          checked={seleccion.includes(fila.matricula_id)}
                          onChange={() => alternar(fila.matricula_id)}
                          aria-label={`Marcar a ${fila.nombre_completo}`}
                        />
                      )}
                    </td>
                    <td className="mat-emp__td mat-emp__td_fecha">
                      {formatearFechaCorta(fila.fecha_ingreso)}
                    </td>
                    <td className="mat-emp__td">
                      <span className="mat-emp__nombre">{fila.nombre_completo}</span>
                      <span className="mat-emp__documento">
                        {fila.tipo_documento} {fila.numero_documento}
                      </span>
                    </td>
                    <td className="mat-emp__td">{fila.curso}</td>
                    <td className="mat-emp__td">
                      <MarcaCobro estado={estadoCobro(fila)}>{etiquetaCobro(fila)}</MarcaCobro>
                    </td>
                    <td className="mat-emp__td mat-emp__td_factura">{fila.numero_factura || '—'}</td>
                    <td className="mat-emp__td mat-emp__td_cifra">
                      <ValorFactura fila={fila} />
                    </td>
                    <td className="mat-emp__td mat-emp__td_accion">
                      <button
                        type="button"
                        className="mat-emp__boton-fila"
                        onClick={() => {
                          setAviso('')
                          setDiligenciando(fila)
                        }}
                      >
                        {accionFila(fila)}
                      </button>
                    </td>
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

      {diligenciando && (
        <Modal onCerrar={() => setDiligenciando(null)}>
          <Diligenciar
            fila={diligenciando}
            onGuardada={alGuardar}
            onCancelar={() => setDiligenciando(null)}
          />
        </Modal>
      )}
    </div>
  )
}

// La barra que aparece al marcar aprendices sin número: el total de lo
// marcado y el número que van a compartir. Las reglas (misma empresa, mismo
// estado de pago) las revisa numerar_matriculas, que es quien escribe.
function NumerarSeleccion({ marcadas, onNumerado, onCancelar }) {
  const [numero, setNumero] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')

  const total = marcadas.reduce((suma, f) => suma + Number(f.valor_sin_iva || 0), 0)

  async function numerar(e) {
    e.preventDefault()
    setError('')

    if (numero.trim() === '') {
      setError('Escribe el número de la factura')
      return
    }

    setGuardando(true)
    const { data, error: errorRpc } = await supabase.rpc('numerar_matriculas', {
      p_matricula_ids: marcadas.map((f) => f.matricula_id),
      p_numero: numero.trim(),
    })
    setGuardando(false)

    if (errorRpc) {
      const propio = ERRORES_NUMERAR.some((t) => errorRpc.message.includes(t))
      setError(propio ? errorRpc.message : 'No se pudo poner el número')
      console.error(errorRpc.message)
      return
    }

    onNumerado(data)
  }

  return (
    <form className="mat-emp__numerar" onSubmit={numerar} noValidate>
      <p className="mat-emp__numerar-resumen">
        <strong>
          {marcadas.length} {marcadas.length === 1 ? 'marcado' : 'marcados'}
        </strong>
        {' · '}
        {formatearPesos(total)} sin IVA ({formatearPesos(conIva(total))} con IVA)
      </p>

      <div className="mat-emp__numerar-campos">
        <label className="mat-emp__numerar-label" htmlFor="numerar_numero">Número de factura</label>
        <input
          id="numerar_numero"
          className="mat-emp__numerar-input"
          value={numero}
          onChange={(e) => {
            setNumero(e.target.value)
            setError('')
          }}
          placeholder="FE-1234"
          autoComplete="off"
        />
        <button type="submit" className="mat-emp__numerar-boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Poner número'}
        </button>
        <button type="button" className="mat-emp__numerar-cancelar" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
      </div>

      {error && <p className="mat-emp__numerar-error">{error}</p>}
    </form>
  )
}

export default MatriculasEmpresa
