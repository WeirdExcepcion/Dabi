-- Dabi · Contabilidad — vista general de facturas
-- Pendiente de correr en Supabase. Va después de 2026-12-05-03.
--
-- La sección Facturas lista las de todas las empresas, filtra por fecha de
-- emisión, estado de pago y vencimiento, suma lo que se está viendo y deja
-- registrar el pago de una factura completa sin pasar aprendiz por aprendiz.
--
-- Idempotente: se puede volver a correr completo.


-- ---------------------------------------------------------------------------
-- 1. contabilidad_facturas: cuándo vence cada factura
-- ---------------------------------------------------------------------------
-- El vencimiento sale de las condiciones de la empresa (2026-11-27-01):
--   - de contado: vence el día que se emite;
--   - con crédito y plazo: la emisión más el plazo;
--   - con crédito sin plazo, o sin condiciones: no hay con qué calcularlo.
-- Antes lo calculaba la pantalla de la ficha de empresa; ahora la regla vive
-- aquí una sola vez y la usan las dos pantallas.
--
-- "Hoy" es el de Colombia y no el del servidor, que está en UTC: de las 7 p. m.
-- a la medianoche el servidor ya va en el día siguiente, y una factura que
-- vence hoy saldría vencida antes de tiempo.
--
-- create or replace y no drop: las dos columnas van al final, y
-- contabilidad_empresas depende de esta vista, así que un drop no pasaría.
--
-- Esta versión no puede ir en 2026-08-27-02, porque usa empresas_facturacion,
-- que se crea después. Allá queda una nota apuntando aquí.

-- La versión vigente, que deja fuera las facturas sin número, está en
-- 2026-12-26-02.
create or replace view contabilidad_facturas as
select
  f.id,
  f.numero,
  f.empresa_id,
  e.razon_social as empresa,
  e.nit,
  f.fecha_emision,
  f.estado,
  f.estado_pago,
  f.fecha_pago,
  f.entidad_bancaria,
  f.observaciones,
  coalesce(r.total_aprendices, 0) as total_aprendices,
  coalesce(r.valor_sin_iva, 0) as valor_sin_iva,
  round(coalesce(r.valor_sin_iva, 0) * 1.19, 2) as valor_total,
  v.fecha_vencimiento,
  (
    f.estado = 'emitida'
    and f.estado_pago = 'no_pago'
    and v.fecha_vencimiento < (now() at time zone 'America/Bogota')::date
  ) is true as vencida
from facturas f
left join empresas e on e.id = f.empresa_id
left join empresas_facturacion ef on ef.empresa_id = f.empresa_id
left join lateral (
  select count(*) as total_aprendices, sum(fm.valor_sin_iva) as valor_sin_iva
  from factura_matriculas fm
  where fm.factura_id = f.id
) r on true
cross join lateral (
  select case
    when ef.empresa_id is null then null
    when not ef.tiene_credito then f.fecha_emision
    when ef.plazo_credito_dias is null then null
    else f.fecha_emision + ef.plazo_credito_dias
  end as fecha_vencimiento
) v
where mi_rol() = any (array[
  'admin', 'gerente-general', 'director-operaciones',
  'coordinador-procesos', 'contable', 'auxiliar-cont'
]::rol_usuario[]);

comment on view contabilidad_facturas is
  'Como contabilidad_matriculas: sin security_invoker a propósito.';

revoke all on contabilidad_facturas from public, anon;
grant select on contabilidad_facturas to authenticated;


-- ---------------------------------------------------------------------------
-- 2. buscar_facturas y resumen_facturas — un solo lugar para los filtros
-- ---------------------------------------------------------------------------
-- La lista y los totales de arriba tienen que contar exactamente las mismas
-- facturas. Si la pantalla filtrara la lista por su lado y los totales se
-- calcularan aparte, tarde o temprano dirían cosas distintas. Por eso el
-- filtro está una sola vez, en buscar_facturas, y resumen_facturas suma sobre
-- lo que ella devuelve.
--
-- buscar_facturas devuelve filas de contabilidad_facturas, así que desde la
-- pantalla se le puede pedir orden, paginación y conteo como a una tabla.
-- Las dos son security invoker: leen la vista, y la vista ya se filtra por rol.
--
-- p_estado: 'por_cobrar', 'pagadas', 'anuladas', o cualquier otro valor para
-- todas. Los totales nunca suman anuladas, aunque se estén mostrando.

create or replace function public.buscar_facturas(
  p_desde date default null,
  p_hasta date default null,
  p_estado text default null,
  p_solo_vencidas boolean default false,
  p_texto text default null
)
 returns setof contabilidad_facturas
 language sql
 stable
 set search_path to 'public'
as $$
  select cf.*
  from contabilidad_facturas cf
  where (p_desde is null or cf.fecha_emision >= p_desde)
    and (p_hasta is null or cf.fecha_emision <= p_hasta)
    and case p_estado
          when 'por_cobrar' then cf.estado = 'emitida' and cf.estado_pago = 'no_pago'
          when 'pagadas' then cf.estado = 'emitida' and cf.estado_pago = 'pago'
          when 'anuladas' then cf.estado = 'anulada'
          else true
        end
    and (not coalesce(p_solo_vencidas, false) or cf.vencida)
    and (
      nullif(btrim(p_texto), '') is null
      or cf.numero ilike '%' || btrim(p_texto) || '%'
      or cf.empresa ilike '%' || btrim(p_texto) || '%'
      or cf.nit ilike '%' || btrim(p_texto) || '%'
    );
$$;

-- drop primero: create or replace no deja cambiar las columnas que devuelve,
-- y si algún día se agrega un total más, el archivo tiene que poder correr igual.
drop function if exists public.resumen_facturas(date, date, text, boolean, text);

create function public.resumen_facturas(
  p_desde date default null,
  p_hasta date default null,
  p_estado text default null,
  p_solo_vencidas boolean default false,
  p_texto text default null
)
 returns table (
   facturas integer,
   anuladas integer,
   facturado numeric,
   por_cobrar numeric,
   pagado numeric,
   vencido numeric
 )
 language sql
 stable
 set search_path to 'public'
as $$
  select
    (count(*) filter (where b.estado = 'emitida'))::integer,
    (count(*) filter (where b.estado = 'anulada'))::integer,
    coalesce(sum(b.valor_total) filter (where b.estado = 'emitida'), 0),
    coalesce(sum(b.valor_total) filter (where b.estado = 'emitida' and b.estado_pago = 'no_pago'), 0),
    coalesce(sum(b.valor_total) filter (where b.estado = 'emitida' and b.estado_pago = 'pago'), 0),
    coalesce(sum(b.valor_total) filter (where b.vencida), 0)
  from buscar_facturas(p_desde, p_hasta, p_estado, p_solo_vencidas, p_texto) b;
$$;

revoke all on function public.buscar_facturas(date, date, text, boolean, text) from public, anon;
grant execute on function public.buscar_facturas(date, date, text, boolean, text) to authenticated;
revoke all on function public.resumen_facturas(date, date, text, boolean, text) from public, anon;
grant execute on function public.resumen_facturas(date, date, text, boolean, text) to authenticated;


-- ---------------------------------------------------------------------------
-- 3. registrar_pago_factura — el pago de la factura completa
-- ---------------------------------------------------------------------------
-- Hace con el pago lo mismo que diligenciar_matricula, con las mismas reglas,
-- pero sin tocar los renglones: sin pago no hay fecha de pago ni banco, y lo
-- que llegue vacío se guarda como nada. La auditoría la pone el trigger
-- de facturas, como en cualquier cambio de pago.
--
-- Una factura anulada no se cobra, así que no se le registra pago.

create or replace function public.registrar_pago_factura(
  p_factura_id bigint,
  p_estado_pago estado_pago,
  p_fecha_pago date default null,
  p_entidad_bancaria text default null,
  p_observaciones text default null
)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $$
declare
  v_rol rol_usuario;
  v_estado estado_factura;
  v_fecha_pago date;
begin
  select rol into v_rol from profiles where id = auth.uid();
  if v_rol is null or v_rol not in (
    'admin', 'gerente-general', 'director-operaciones',
    'coordinador-procesos', 'contable', 'auxiliar-cont'
  ) then
    raise exception 'Tu rol no permite registrar pagos';
  end if;

  select estado into v_estado from facturas where id = p_factura_id for update;
  if not found then
    raise exception 'La factura no existe';
  end if;

  if v_estado = 'anulada' then
    raise exception 'La factura está anulada: no se le registra pago';
  end if;

  if p_estado_pago = 'pago' then
    v_fecha_pago := coalesce(p_fecha_pago, (now() at time zone 'America/Bogota')::date);
    if v_fecha_pago > (now() at time zone 'America/Bogota')::date then
      raise exception 'La fecha de pago no puede ser futura';
    end if;
  else
    v_fecha_pago := null;
  end if;

  update facturas set
    estado_pago = p_estado_pago,
    fecha_pago = v_fecha_pago,
    entidad_bancaria = case
      when p_estado_pago = 'pago' then nullif(btrim(coalesce(p_entidad_bancaria, '')), '')
    end,
    observaciones = nullif(btrim(coalesce(p_observaciones, '')), '')
  where id = p_factura_id;
end;
$$;

revoke all on function public.registrar_pago_factura(bigint, estado_pago, date, text, text) from public, anon;
grant execute on function public.registrar_pago_factura(bigint, estado_pago, date, text, text) to authenticated;
