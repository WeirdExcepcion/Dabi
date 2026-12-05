import { useState } from 'react'
import { supabase } from '../../../../lib/supabaseClient'
import { formatearPesos } from '../../../../lib/dinero'
import { formatearMarcaTiempo } from '../../../../lib/fechas'
import { PERIODICIDADES } from '../../../../lib/facturacion'
import './CondicionesFacturacion.css'

const MAXIMO_DIAS = 365

// "No definido" es una respuesta, no un olvido: permite guardar el crédito de
// una empresa con la que todavía no se acordó cada cuánto se factura.
const NO_DEFINIDO = 'no-definido'

const OPCIONES_PERIODICIDAD = [
  ...PERIODICIDADES.map((p) => ({ id: String(p.dias), etiqueta: p.etiqueta })),
  { id: 'otra', etiqueta: 'Otra' },
  { id: NO_DEFINIDO, etiqueta: 'No definido' },
]

const OPCIONES_PAGO = [
  { valor: false, etiqueta: 'De contado' },
  { valor: true, etiqueta: 'Con crédito' },
]

// En la base la periodicidad es un número de días o null, así que al abrir hay
// que saber a qué opción corresponde. Null con condiciones guardadas es "No
// definido"; sin condiciones, todavía no se ha elegido nada.
function periodicidadInicial(condiciones) {
  if (!condiciones) return { opcion: '', otra: '' }
  const dias = condiciones.periodicidad_dias
  if (!dias) return { opcion: NO_DEFINIDO, otra: '' }
  if (PERIODICIDADES.some((p) => p.dias === dias)) return { opcion: String(dias), otra: '' }
  return { opcion: 'otra', otra: String(dias) }
}

// Lo contrario: de la opción elegida a lo que se guarda.
function diasElegidos({ opcion, otra }) {
  if (opcion === NO_DEFINIDO) return null
  return Number(opcion === 'otra' ? otra : opcion)
}

function textoInicial(valor) {
  return valor === null || valor === undefined ? '' : String(Number(valor))
}

function esEnteroEntre(texto, minimo, maximo) {
  const n = Number(texto)
  return texto !== '' && Number.isInteger(n) && n >= minimo && n <= maximo
}

function CondicionesFacturacion({ empresaId, condiciones, onGuardadas }) {
  const [periodicidad, setPeriodicidad] = useState(
    () => periodicidadInicial(condiciones)
  )
  // null mientras nadie lo haya dicho: sin condiciones guardadas no se da por
  // hecho que la empresa paga de contado.
  const [tieneCredito, setTieneCredito] = useState(condiciones?.tiene_credito ?? null)
  const [cupo, setCupo] = useState(textoInicial(condiciones?.cupo_credito))
  const [plazo, setPlazo] = useState(textoInicial(condiciones?.plazo_credito_dias))

  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [guardado, setGuardado] = useState(false)

  // Cualquier cambio después de guardar quita el "Guardado", que si no
  // seguiría afirmando algo que ya no es cierto.
  function cambiar(setter) {
    return (valor) => {
      setter(valor)
      setGuardado(false)
      setError('')
    }
  }

  const elegirPeriodicidad = cambiar(setPeriodicidad)
  const elegirCredito = cambiar(setTieneCredito)
  const escribirCupo = cambiar(setCupo)
  const escribirPlazo = cambiar(setPlazo)

  function validar() {
    if (periodicidad.opcion === '') return 'Elige cada cuánto se le factura, o "No definido".'
    if (periodicidad.opcion === 'otra' && !esEnteroEntre(periodicidad.otra, 1, MAXIMO_DIAS)) {
      return `La periodicidad debe ser un número entero de días, entre 1 y ${MAXIMO_DIAS}.`
    }
    if (tieneCredito === null) return 'Indica si la empresa paga de contado o tiene crédito.'
    if (!tieneCredito) return ''

    if (cupo === '' && plazo === '') return 'Con crédito, indica el cupo, el plazo o los dos.'
    if (cupo !== '' && !(Number(cupo) > 0)) return 'El cupo debe ser un valor mayor que cero.'
    if (plazo !== '' && !esEnteroEntre(plazo, 1, MAXIMO_DIAS)) {
      return `El plazo debe ser un número entero de días, entre 1 y ${MAXIMO_DIAS}.`
    }
    return ''
  }

  async function guardar(e) {
    e.preventDefault()

    const problema = validar()
    if (problema) {
      setError(problema)
      return
    }

    setGuardando(true)

    const dias = diasElegidos(periodicidad)

    // Sin crédito, cupo y plazo se mandan vacíos aunque el formulario los
    // tuviera escritos: la base no admite un cupo de un crédito que no existe.
    const datos = {
      empresa_id: empresaId,
      periodicidad_dias: dias,
      tiene_credito: tieneCredito,
      cupo_credito: tieneCredito && cupo !== '' ? Number(cupo) : null,
      plazo_credito_dias: tieneCredito && plazo !== '' ? Number(plazo) : null,
    }

    const { data, error: errorGuardar } = await supabase
      .from('empresas_facturacion')
      .upsert(datos, { onConflict: 'empresa_id' })
      .select()
      .single()

    setGuardando(false)

    if (errorGuardar) {
      setError('No se pudieron guardar las condiciones')
      console.error(errorGuardar.message)
      return
    }

    setGuardado(true)
    onGuardadas(data)
  }

  return (
    <form className="cond-fact" onSubmit={guardar} noValidate>
      <fieldset className="cond-fact__seccion">
        <legend className="cond-fact__legend">Cada cuánto se le factura</legend>

        <div className="cond-fact__opciones" role="radiogroup" aria-label="Periodicidad de facturación">
          {OPCIONES_PERIODICIDAD.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={periodicidad.opcion === o.id}
              className={
                periodicidad.opcion === o.id
                  ? 'cond-fact__opcion cond-fact__opcion_activa'
                  : 'cond-fact__opcion'
              }
              onClick={() => elegirPeriodicidad({ ...periodicidad, opcion: o.id })}
            >
              {o.etiqueta}
            </button>
          ))}
        </div>

        {periodicidad.opcion === 'otra' && (
          <div className="cond-fact__campo cond-fact__campo_suelto">
            <label className="cond-fact__label" htmlFor="cond_otra">Cada cuántos días</label>
            <input
              id="cond_otra"
              type="number"
              min="1"
              max={MAXIMO_DIAS}
              step="1"
              className="cond-fact__input"
              value={periodicidad.otra}
              onChange={(e) => elegirPeriodicidad({ ...periodicidad, otra: e.target.value })}
              placeholder="45"
            />
          </div>
        )}
      </fieldset>

      <fieldset className="cond-fact__seccion">
        <legend className="cond-fact__legend">Forma de pago</legend>

        <div className="cond-fact__opciones" role="radiogroup" aria-label="Forma de pago">
          {OPCIONES_PAGO.map((o) => (
            <button
              key={o.etiqueta}
              type="button"
              role="radio"
              aria-checked={tieneCredito === o.valor}
              className={
                tieneCredito === o.valor
                  ? 'cond-fact__opcion cond-fact__opcion_activa'
                  : 'cond-fact__opcion'
              }
              onClick={() => elegirCredito(o.valor)}
            >
              {o.etiqueta}
            </button>
          ))}
        </div>

        {tieneCredito && (
          <>
            <p className="cond-fact__ayuda">
              Puede tener cupo, plazo o los dos. Lo que no aplique, déjalo vacío.
            </p>

            <div className="cond-fact__fila">
              <div className="cond-fact__campo">
                <label className="cond-fact__label" htmlFor="cond_cupo">Cupo máximo</label>
                <input
                  id="cond_cupo"
                  type="number"
                  min="0"
                  step="1000"
                  className="cond-fact__input"
                  value={cupo}
                  onChange={(e) => escribirCupo(e.target.value)}
                  placeholder="Sin tope"
                />
                {/* Con varios ceros es fácil escribir uno de más: se repite
                    la cifra en pesos para leerla. */}
                {Number(cupo) > 0 && (
                  <p className="cond-fact__calculo">{formatearPesos(cupo)}, con IVA incluido</p>
                )}
              </div>

              <div className="cond-fact__campo cond-fact__campo_corto">
                <label className="cond-fact__label" htmlFor="cond_plazo">Plazo para pagar (días)</label>
                <input
                  id="cond_plazo"
                  type="number"
                  min="1"
                  max={MAXIMO_DIAS}
                  step="1"
                  className="cond-fact__input"
                  value={plazo}
                  onChange={(e) => escribirPlazo(e.target.value)}
                  placeholder="Sin plazo"
                />
              </div>
            </div>
          </>
        )}
      </fieldset>

      {error && <p className="cond-fact__error">{error}</p>}

      <div className="cond-fact__pie">
        <p className="cond-fact__sello">
          {guardado
            ? 'Guardado.'
            : condiciones
              ? `Última actualización: ${formatearMarcaTiempo(condiciones.actualizado_en)}`
              : 'Esta empresa todavía no tiene condiciones definidas.'}
        </p>
        <button type="submit" className="cond-fact__boton" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar condiciones'}
        </button>
      </div>
    </form>
  )
}

export default CondicionesFacturacion
