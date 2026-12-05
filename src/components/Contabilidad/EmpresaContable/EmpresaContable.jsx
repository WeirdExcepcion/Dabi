import { useState, useEffect } from 'react'
import { useParams, useNavigate, useOutletContext } from 'react-router-dom'
import { supabase } from '../../../lib/supabaseClient'
import { formatearPesos } from '../../../lib/dinero'
import { describirPeriodicidad } from '../../../lib/facturacion'
import Pestanas from '../../compartidos/Pestanas/Pestanas'
import ComercialEmpresa from '../../compartidos/Empresas/ComercialEmpresa/ComercialEmpresa'
import CondicionesFacturacion from './CondicionesFacturacion/CondicionesFacturacion'
import TarifasEmpresa from './TarifasEmpresa/TarifasEmpresa'
import FacturasEmpresa from './FacturasEmpresa/FacturasEmpresa'
import MatriculasEmpresa from './MatriculasEmpresa/MatriculasEmpresa'
import './EmpresaContable.css'

const PESTANAS = [
  { id: 'condiciones', etiqueta: 'Condiciones' },
  { id: 'tarifas', etiqueta: 'Tarifas' },
  { id: 'facturas', etiqueta: 'Facturas' },
  { id: 'aprendices', etiqueta: 'Aprendices' },
]

const CAMPOS_EMPRESA = `
  id, razon_social, nit, activo, total_aprendices,
  por_facturar, valor_por_cobrar, valor_pagado
`

// Días que tiene la empresa para pagar una factura. Contado es cero: se debe
// desde que se emite. Sin condiciones, o con crédito sin plazo, no hay fecha
// de vencimiento que calcular.
function plazoDePago(condiciones) {
  if (!condiciones) return null
  if (!condiciones.tiene_credito) return 0
  return condiciones.plazo_credito_dias ?? null
}

function EmpresaContable() {
  const { empresaId } = useParams()
  const { perfil } = useOutletContext()
  const navegar = useNavigate()

  const [empresa, setEmpresa] = useState(null)
  const [condiciones, setCondiciones] = useState(null)
  const [estado, setEstado] = useState('cargando')

  const [pestana, setPestana] = useState('condiciones')
  // El filtro de Aprendices vive aquí para que el resumen pueda abrir la
  // pestaña ya filtrada.
  const [filtroAprendices, setFiltroAprendices] = useState('todos')

  // Diligenciar desde Aprendices cambia la cartera: subirla vuelve a leer el
  // resumen sin recargar la página.
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let vigente = true

    async function cargar() {
      const [resEmpresa, resCondiciones] = await Promise.all([
        supabase.from('contabilidad_empresas').select(CAMPOS_EMPRESA).eq('id', empresaId).maybeSingle(),
        supabase.from('empresas_facturacion').select('*').eq('empresa_id', empresaId).maybeSingle(),
      ])
      if (!vigente) return

      const fallo = resEmpresa.error || resCondiciones.error
      if (fallo) {
        console.error(fallo.message)
        setEstado('error')
        return
      }

      if (!resEmpresa.data) {
        setEstado('no-existe')
        return
      }

      setEmpresa(resEmpresa.data)
      setCondiciones(resCondiciones.data)
      setEstado('lista')
    }

    cargar()
    return () => {
      vigente = false
    }
  }, [empresaId, version])

  function irA(idPestana, filtro) {
    if (filtro) setFiltroAprendices(filtro)
    setPestana(idPestana)
  }

  const volver = (
    <button className="emp-conta__volver" onClick={() => navegar('/contabilidad/empresas')}>
      ← Empresas
    </button>
  )

  if (estado === 'cargando') {
    return <p className="emp-conta__mensaje">Cargando…</p>
  }

  if (estado !== 'lista') {
    return (
      <section className="emp-conta">
        {volver}
        <p className="emp-conta__mensaje">
          {estado === 'no-existe' ? 'No se encontró la empresa.' : 'No se pudo cargar la empresa.'}
        </p>
      </section>
    )
  }

  return (
    <section className="emp-conta">
      {volver}

      <header className="emp-conta__header">
        <p className="emp-conta__eyebrow">Contabilidad</p>
        <h1 className="emp-conta__titulo">
          {empresa.razon_social}
          {!empresa.activo && <span className="emp-conta__inactiva">Inactiva</span>}
        </h1>
        <p className="emp-conta__detalle">
          {empresa.nit ? `NIT ${empresa.nit}` : 'Sin NIT'}
          {' · '}
          {empresa.total_aprendices} {empresa.total_aprendices === 1 ? 'aprendiz' : 'aprendices'}
        </p>
      </header>

      <ComercialEmpresa empresaId={empresa.id} rol={perfil.rol} />

      <Resumen empresa={empresa} condiciones={condiciones} onIr={irA} />

      <Pestanas activa={pestana} onCambio={setPestana} opciones={PESTANAS} />

      {pestana === 'condiciones' && (
        <CondicionesFacturacion
          empresaId={empresa.id}
          condiciones={condiciones}
          onGuardadas={setCondiciones}
        />
      )}

      {pestana === 'tarifas' && <TarifasEmpresa empresaId={empresa.id} />}

      {pestana === 'facturas' && (
        <FacturasEmpresa empresaId={empresa.id} plazoDias={plazoDePago(condiciones)} />
      )}

      {pestana === 'aprendices' && (
        <MatriculasEmpresa
          empresaId={empresa.id}
          filtro={filtroAprendices}
          onFiltro={setFiltroAprendices}
          onCambioCartera={() => setVersion((v) => v + 1)}
        />
      )}
    </section>
  )
}

// La foto de la cartera, siempre a la vista sobre las pestañas.
function Resumen({ empresa, condiciones, onIr }) {
  const porCobrar = Number(empresa.valor_por_cobrar)
  const pagado = Number(empresa.valor_pagado)

  return (
    <div className="emp-conta__resumen">
      <div className="emp-conta__tarjeta">
        <p className="emp-conta__tarjeta-titulo">Por facturar</p>
        <p
          className={
            empresa.por_facturar > 0
              ? 'emp-conta__cifra emp-conta__cifra_por-facturar'
              : 'emp-conta__cifra'
          }
        >
          {empresa.por_facturar} {empresa.por_facturar === 1 ? 'aprendiz' : 'aprendices'}
        </p>
        {empresa.por_facturar > 0 && (
          <button
            type="button"
            className="emp-conta__enlace"
            onClick={() => onIr('aprendices', 'sin-facturar')}
          >
            Ver cuáles
          </button>
        )}
      </div>

      <div className="emp-conta__tarjeta">
        <p className="emp-conta__tarjeta-titulo">Por cobrar</p>
        <p className={porCobrar > 0 ? 'emp-conta__cifra emp-conta__cifra_por-cobrar' : 'emp-conta__cifra'}>
          {formatearPesos(porCobrar)}
        </p>
        <p className="emp-conta__nota">Facturado sin pagar, con IVA</p>
        {porCobrar > 0 && (
          <button type="button" className="emp-conta__enlace" onClick={() => onIr('facturas')}>
            Ver facturas
          </button>
        )}
      </div>

      <div className="emp-conta__tarjeta">
        <p className="emp-conta__tarjeta-titulo">Pagado</p>
        <p className={pagado > 0 ? 'emp-conta__cifra emp-conta__cifra_pagado' : 'emp-conta__cifra'}>
          {formatearPesos(pagado)}
        </p>
        <p className="emp-conta__nota">Con IVA</p>
      </div>

      <div className="emp-conta__tarjeta">
        <p className="emp-conta__tarjeta-titulo">Facturación</p>
        {condiciones ? (
          <>
            <p
              className={
                condiciones.periodicidad_dias
                  ? 'emp-conta__cifra'
                  : 'emp-conta__cifra emp-conta__cifra_vacia'
              }
            >
              {describirPeriodicidad(condiciones.periodicidad_dias)}
            </p>
            <Credito condiciones={condiciones} porCobrar={porCobrar} />
          </>
        ) : (
          <>
            <p className="emp-conta__cifra emp-conta__cifra_vacia">Sin definir</p>
            <button type="button" className="emp-conta__enlace" onClick={() => onIr('condiciones')}>
              Definir condiciones
            </button>
          </>
        )}
      </div>
    </div>
  )
}

// El cupo se compara contra lo que se debe hoy, con IVA: es lo que la empresa
// tiene en uso de su crédito.
function Credito({ condiciones, porCobrar }) {
  if (!condiciones.tiene_credito) {
    return <p className="emp-conta__nota">De contado</p>
  }

  const plazo = condiciones.plazo_credito_dias
  const cupo = condiciones.cupo_credito === null ? null : Number(condiciones.cupo_credito)
  const disponible = cupo === null ? null : cupo - porCobrar

  return (
    <>
      <p className="emp-conta__nota">
        Crédito
        {plazo && ` a ${plazo} días`}
        {cupo !== null && ` · cupo ${formatearPesos(cupo)}`}
      </p>
      {disponible !== null && (
        disponible >= 0 ? (
          <p className="emp-conta__nota">Disponible {formatearPesos(disponible)}</p>
        ) : (
          <p className="emp-conta__nota emp-conta__nota_excedida">
            Supera el cupo por {formatearPesos(-disponible)}
          </p>
        )
      )}
    </>
  )
}

export default EmpresaContable
