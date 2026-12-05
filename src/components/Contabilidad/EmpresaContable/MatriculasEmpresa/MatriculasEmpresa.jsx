import { useState, useEffect } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearFechaCorta } from '../../../../lib/fechas'
import { estadoCobro, mensajeDiligenciado } from '../../../../lib/facturacion'
import { limpiarParaFiltro } from '../../../../lib/postgrest'
import Modal from '../../../compartidos/Modal/Modal'
import Paginacion from '../../../compartidos/Paginacion/Paginacion'
import MarcaCobro from '../../MarcaCobro/MarcaCobro'
import Diligenciar from '../../RegistroContabilidad/Diligenciar/Diligenciar'
import './MatriculasEmpresa.css'

const POR_PAGINA = 25

const FILTROS = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'sin-facturar', etiqueta: 'Sin facturar' },
  { id: 'no-pagado', etiqueta: 'Facturados sin pagar' },
  { id: 'pagado', etiqueta: 'Pagados' },
]

// Los mismos tres estados de estadoCobro, traducidos a columnas de la vista
// para que el filtro lo haga la base y la paginación cuente bien.
function filtrarPorCobro(consulta, filtro) {
  if (filtro === 'sin-facturar') return consulta.eq('estado_facturacion', 'pendiente')
  if (filtro === 'no-pagado') return consulta.eq('estado_facturacion', 'facturado').eq('estado_pago', 'no_pago')
  if (filtro === 'pagado') return consulta.eq('estado_pago', 'pago')
  return consulta
}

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

  function alGuardar(resultado) {
    setDiligenciando(null)
    setAviso(mensajeDiligenciado(resultado))
    setVersion((v) => v + 1)
    onCambioCartera()
  }

  if (estado === 'cargando') return <p className="mat-emp__mensaje">Cargando…</p>
  if (estado === 'error') return <p className="mat-emp__mensaje">No se pudieron cargar los aprendices.</p>

  const hayCriterio = filtro !== 'todos' || busquedaAplicada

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
      </div>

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
                {filas.map((fila) => {
                  const facturado = fila.estado_facturacion === 'facturado'

                  return (
                    <tr key={fila.matricula_id} className="mat-emp__fila">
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
                        <MarcaCobro estado={estadoCobro(fila)} />
                      </td>
                      <td className="mat-emp__td mat-emp__td_factura">{fila.numero_factura || '—'}</td>
                      <td className="mat-emp__td mat-emp__td_cifra">
                        {facturado ? formatearPesos(fila.valor_sin_iva) : '—'}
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
                          {facturado ? 'Corregir' : 'Diligenciar'}
                        </button>
                      </td>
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

export default MatriculasEmpresa
