-- Dabi · Contabilidad — diligenciar sin número de factura, y numerar después
-- Pendiente de correr en Supabase. Va después de 2026-12-26-01.
--
-- El registro diario se lleva al día, pero las facturas no se emiten al día:
-- muchas empresas se facturan cada quince días o cada mes. Hasta ahora no se
-- podía guardar nada de un aprendiz sin número de factura, ni siquiera su valor
-- o que ya pagó.
--
-- Cómo queda:
--   - Diligenciar sin número guarda el valor y el pago en una "factura sin
--     número": una fila de facturas con numero vacío, de un solo aprendiz.
--     Así el pago tiene dónde vivir, con las mismas columnas de siempre.
--   - Cuando se emite la factura, numerar_matriculas() junta a varios de esos
--     aprendices bajo un número de una vez. También se puede poner el número
--     uno por uno con Diligenciar, como antes.
--   - Una factura sin número no es una factura todavía: no sale en la sección
--     Facturas ni suma en lo facturado o lo por cobrar, y el aprendiz sigue
--     contando como "por facturar".
--
-- Las definiciones vigentes de las tres vistas y de diligenciar_matricula
-- quedan en este archivo; los archivos anteriores tienen una nota apuntando
-- aquí. Idempotente: se puede volver a correr completo.


-- ---------------------------------------------------------------------------
-- 1. El número deja de ser obligatorio
-- ---------------------------------------------------------------------------
-- Sigue siendo único: Postgres no considera iguales dos nulos, así que puede
-- haber muchas facturas sin número y ningún número repetido.

alter table facturas alter column numero drop not null;


-- ---------------------------------------------------------------------------
-- 2. contabilidad_matriculas: tres estados de facturación
-- ---------------------------------------------------------------------------
-- 'pendiente'  : no se ha diligenciado.
-- 'sin_numero' : tiene valor (y quizá pago), falta el número.
-- 'facturado'  : está en una factura con número.
--
-- Al final, tres columnas nuevas con el pago de su factura: Diligenciar las
-- necesita para mostrar lo que ya estaba guardado. Antes las traía de la lista
-- de facturas de la empresa, pero una factura sin número no está en esa lista.

create or replace view contabilidad_matriculas as
select
  m.id as matricula_id,
  m.fecha_ingreso,
  m.empresa_id,
  g.curso_id,
  a.nombres,
  a.apellidos,
  a.nombres || ' ' || a.apellidos as nombre_completo,
  a.tipo_documento,
  a.numero_documento,
  split_part(a.nombres, ' ', 1) || ' ' ||
    split_part(a.apellidos, ' ', 1) || ' ' ||
    lower(a.tipo_documento::text) || ' ' ||
    a.numero_documento as identificacion,
  c.nombre as curso,
  e.razon_social as empresa,
  e.nit,
  fac.id as factura_id,
  fac.numero as numero_factura,
  case
    when fac.id is null then 'pendiente'
    when fac.numero is null then 'sin_numero'
    else 'facturado'
  end as estado_facturacion,
  coalesce(fac.estado_pago, 'no_pago'::estado_pago) as estado_pago,
  fac.valor_sin_iva,
  coalesce(pe.valor_sin_iva, pc.valor_sin_iva) as valor_sugerido,
  fac.total_sin_iva as total_factura_sin_iva,
  fac.aprendices as aprendices_factura,
  fac.fecha_pago,
  fac.entidad_bancaria,
  fac.observaciones as observaciones_factura
from matriculas m
join aprendices a on a.id = m.aprendiz_id
join grupos g on g.id = m.grupo_id
join cursos c on c.id = g.curso_id
left join empresas e on e.id = m.empresa_id
left join precios_empresa pe on pe.empresa_id = m.empresa_id and pe.curso_id = g.curso_id
left join precios_curso pc on pc.curso_id = g.curso_id
left join lateral (
  select
    f.id, f.numero, f.estado_pago, f.fecha_pago, f.entidad_bancaria, f.observaciones,
    fm.valor_sin_iva, t.total_sin_iva, t.aprendices
  from factura_matriculas fm
  join facturas f on f.id = fm.factura_id
  cross join lateral (
    select sum(r.valor_sin_iva) as total_sin_iva, count(*)::int as aprendices
    from factura_matriculas r
    where r.factura_id = f.id
  ) t
  where fm.matricula_id = m.id
    and f.estado <> 'anulada'
  limit 1
) fac on true
where m.estado <> 'anulado'
  and mi_rol() = any (array[
    'admin', 'gerente-general', 'director-operaciones',
    'coordinador-procesos', 'contable', 'auxiliar-cont'
  ]::rol_usuario[]);

revoke all on contabilidad_matriculas from public, anon;
grant select on contabilidad_matriculas to authenticated;


-- ---------------------------------------------------------------------------
-- 3. contabilidad_facturas: solo facturas con número
-- ---------------------------------------------------------------------------
-- Igual que en 2026-12-26-01, con una condición más al final. Como
-- contabilidad_empresas y buscar_facturas leen de aquí, lo facturado, lo por
-- cobrar y la sección Facturas quedan sin las facturas sin número.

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
where f.numero is not null
  and mi_rol() = any (array[
    'admin', 'gerente-general', 'director-operaciones',
    'coordinador-procesos', 'contable', 'auxiliar-cont'
  ]::rol_usuario[]);

revoke all on contabilidad_facturas from public, anon;
grant select on contabilidad_facturas to authenticated;


-- ---------------------------------------------------------------------------
-- 4. contabilidad_empresas: "por facturar" cuenta también los sin número
-- ---------------------------------------------------------------------------
-- Lo único que cambia frente a 2026-11-27-01 es "and f.numero is not null":
-- un aprendiz en una factura sin número todavía está por facturar.

create or replace view contabilidad_empresas as
select
  e.id,
  e.razon_social,
  e.nit,
  e.representante_legal,
  e.correo,
  e.telefono,
  e.arl_id,
  e.sector_id,
  e.rut_path,
  e.activo,
  e.created_at,
  e.total_aprendices,
  coalesce(pend.por_facturar, 0) as por_facturar,
  coalesce(fac.por_cobrar, 0) as valor_por_cobrar,
  coalesce(fac.pagado, 0) as valor_pagado
from empresas_con_conteo e
left join lateral (
  select count(*)::int as por_facturar
  from matriculas m
  where m.empresa_id = e.id
    and m.estado <> 'anulado'
    and not exists (
      select 1
      from factura_matriculas fm
      join facturas f on f.id = fm.factura_id
      where fm.matricula_id = m.id
        and f.estado <> 'anulada'
        and f.numero is not null
    )
) pend on true
left join lateral (
  select
    sum(cf.valor_total) filter (where cf.estado_pago = 'no_pago') as por_cobrar,
    sum(cf.valor_total) filter (where cf.estado_pago = 'pago') as pagado
  from contabilidad_facturas cf
  where cf.empresa_id = e.id
    and cf.estado = 'emitida'
) fac on true
where mi_rol() = any (array[
  'admin', 'gerente-general', 'director-operaciones',
  'coordinador-procesos', 'contable', 'auxiliar-cont'
]::rol_usuario[]);

revoke all on contabilidad_empresas from public, anon;
grant select on contabilidad_empresas to authenticated;


-- ---------------------------------------------------------------------------
-- 5. diligenciar_matricula: el número es opcional
-- ---------------------------------------------------------------------------
-- Con número, todo igual que antes. Sin número:
--   - si el aprendiz ya está en su factura sin número, se actualizan el valor
--     y el pago ahí;
--   - si no, se le crea una.
-- Al pasar de una factura a otra (por ejemplo, de sin número a FE-1234), la
-- factura sin número que queda vacía se borra: no es un documento emitido, y
-- sin aprendiz no representa nada.

create or replace function public.diligenciar_matricula(
  p_matricula_id bigint,
  p_numero text,
  p_valor_sin_iva numeric,
  p_estado_pago estado_pago default 'no_pago',
  p_fecha_pago date default null,
  p_entidad_bancaria text default null,
  p_observaciones text default null
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_rol rol_usuario;
  v_numero text;
  v_empresa_id bigint;
  v_estado_matricula estado_matricula;
  v_actual record;
  v_factura record;
  v_creada boolean := false;
  v_fecha_pago date;
  v_total integer;
  v_movida_desde text;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;

  select rol into v_rol from profiles where id = auth.uid();

  if v_rol is null or v_rol not in (
    'admin','gerente-general','director-operaciones',
    'coordinador-procesos','contable','auxiliar-cont'
  ) then
    raise exception 'Tu rol no permite diligenciar facturación';
  end if;

  v_numero := nullif(btrim(coalesce(p_numero, '')), '');

  if p_valor_sin_iva is null or p_valor_sin_iva < 0 then
    raise exception 'El valor sin IVA debe ser un número positivo';
  end if;

  select empresa_id, estado into v_empresa_id, v_estado_matricula
  from matriculas where id = p_matricula_id;

  if not found then
    raise exception 'La matrícula no existe';
  end if;

  if v_estado_matricula = 'anulado' then
    raise exception 'Esta matrícula está anulada: no se puede facturar';
  end if;

  if v_empresa_id is null then
    raise exception 'Esta matrícula no tiene empresa asignada. Alturas debe completarla antes de facturar.';
  end if;

  -- El pago es de la factura, no del aprendiz. Sin pago no hay fecha de pago.
  if p_estado_pago = 'pago' then
    v_fecha_pago := coalesce(p_fecha_pago, (now() at time zone 'America/Bogota')::date);
  else
    v_fecha_pago := null;
  end if;

  -- Dónde está hoy el aprendiz, con o sin número.
  select f.id, f.numero into v_actual
  from factura_matriculas fm
  join facturas f on f.id = fm.factura_id
  where fm.matricula_id = p_matricula_id
    and f.estado <> 'anulada'
  limit 1;

  if v_numero is null then
    if v_actual.id is not null and v_actual.numero is null then
      select * into v_factura from facturas where id = v_actual.id;
    else
      insert into facturas (numero, empresa_id, creada_por)
      values (null, v_empresa_id, auth.uid())
      returning * into v_factura;
      v_creada := true;
    end if;
  else
    select * into v_factura from facturas where numero = v_numero;

    if found then
      -- El número es único en toda la base, así que una factura de otra
      -- empresa con ese número es un error de digitación.
      if v_factura.empresa_id <> v_empresa_id then
        raise exception 'La factura % es de otra empresa', v_numero;
      end if;

      if v_factura.estado = 'anulada' then
        raise exception 'La factura % está anulada. Usa otro número.', v_numero;
      end if;
    else
      insert into facturas (numero, empresa_id, creada_por)
      values (v_numero, v_empresa_id, auth.uid())
      returning * into v_factura;
      v_creada := true;
    end if;
  end if;

  update facturas set
    estado_pago = p_estado_pago,
    fecha_pago = v_fecha_pago,
    entidad_bancaria = case
      when p_estado_pago = 'pago' then nullif(btrim(coalesce(p_entidad_bancaria, '')), '')
    end,
    observaciones = nullif(btrim(coalesce(p_observaciones, '')), '')
  where id = v_factura.id;

  -- Si estaba en otra factura, esto es una corrección: se mueve. El trigger
  -- factura_matricula_sin_duplicar no deja insertar sin quitar antes.
  if v_actual.id is not null and v_actual.id <> v_factura.id then
    delete from factura_matriculas
    where matricula_id = p_matricula_id and factura_id = v_actual.id;

    if v_actual.numero is null then
      delete from facturas where id = v_actual.id;
    else
      v_movida_desde := v_actual.numero;
    end if;
  end if;

  insert into factura_matriculas (factura_id, matricula_id, valor_sin_iva)
  values (v_factura.id, p_matricula_id, p_valor_sin_iva)
  on conflict (factura_id, matricula_id)
    do update set valor_sin_iva = excluded.valor_sin_iva;

  select count(*) into v_total
  from factura_matriculas where factura_id = v_factura.id;

  return jsonb_build_object(
    'factura_id', v_factura.id,
    'numero', v_factura.numero,
    'creada', v_creada and v_numero is not null,
    'total_aprendices', v_total,
    'movida_desde', v_movida_desde
  );
end;
$function$;

revoke all on function public.diligenciar_matricula(
  bigint, text, numeric, estado_pago, date, text, text
) from public, anon;

grant execute on function public.diligenciar_matricula(
  bigint, text, numeric, estado_pago, date, text, text
) to authenticated;


-- ---------------------------------------------------------------------------
-- 6. numerar_matriculas: ponerle número a varios a la vez
-- ---------------------------------------------------------------------------
-- Recibe aprendices que están en facturas sin número y los deja todos en la
-- factura con ese número: la crea si no existe, o los suma si ya existe.
-- Conserva el valor de cada uno.
--
-- Una factura tiene un solo estado de pago, así que no se pueden juntar
-- aprendices pagados con otros sin pagar: el pago quedaría a medias. Mejor
-- decirlo que elegir uno de los dos en silencio. Si todos están pagados, la
-- factura queda pagada en la fecha del último pago, con el banco si fue el
-- mismo para todos, y las observaciones de todos juntas.
--
-- La fecha de emisión es la de hoy: es cuando se le pone el número.

create or replace function public.numerar_matriculas(
  p_matricula_ids bigint[],
  p_numero text
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_rol rol_usuario;
  v_numero text;
  v_hoy date := (now() at time zone 'America/Bogota')::date;
  v_pedidos integer;
  v_origen record;
  v_destino record;
  v_creada boolean := false;
  v_total integer;
begin
  select rol into v_rol from profiles where id = auth.uid();
  if v_rol is null or v_rol not in (
    'admin','gerente-general','director-operaciones',
    'coordinador-procesos','contable','auxiliar-cont'
  ) then
    raise exception 'Tu rol no permite numerar facturas';
  end if;

  v_numero := nullif(btrim(coalesce(p_numero, '')), '');
  if v_numero is null then
    raise exception 'Escribe el número de la factura';
  end if;

  select count(distinct x) into v_pedidos from unnest(p_matricula_ids) x;
  if v_pedidos = 0 then
    raise exception 'Elige al menos un aprendiz';
  end if;

  -- Las facturas sin número de esos aprendices, bloqueadas mientras se juntan.
  perform 1
  from facturas f
  join factura_matriculas fm on fm.factura_id = f.id
  where fm.matricula_id = any(p_matricula_ids)
  for update of f;

  select
    count(distinct fm.matricula_id) as aprendices,
    array_agg(distinct f.id) as facturas,
    count(distinct f.empresa_id) as empresas,
    min(f.empresa_id) as empresa_id,
    bool_and(f.estado_pago = 'pago') as todos_pagos,
    bool_or(f.estado_pago = 'pago') as alguno_pago,
    max(f.fecha_pago) as fecha_pago,
    count(distinct f.entidad_bancaria) as bancos,
    min(f.entidad_bancaria) as banco,
    string_agg(distinct f.observaciones, ' · ') as observaciones
  into v_origen
  from factura_matriculas fm
  join facturas f on f.id = fm.factura_id
  where fm.matricula_id = any(p_matricula_ids)
    and f.estado <> 'anulada'
    and f.numero is null;

  if v_origen.aprendices <> v_pedidos then
    raise exception 'Solo se puede numerar a quien ya está diligenciado sin número. Revisa la selección.';
  end if;

  if v_origen.empresas > 1 then
    raise exception 'Los aprendices elegidos son de empresas distintas';
  end if;

  if v_origen.alguno_pago and not v_origen.todos_pagos then
    raise exception 'Hay aprendices pagados y otros sin pagar: una factura tiene un solo estado de pago. Numéralos por separado.';
  end if;

  select * into v_destino from facturas where numero = v_numero for update;

  if found then
    if v_destino.empresa_id <> v_origen.empresa_id then
      raise exception 'La factura % es de otra empresa', v_numero;
    end if;
    if v_destino.estado = 'anulada' then
      raise exception 'La factura % está anulada. Usa otro número.', v_numero;
    end if;
    if (v_destino.estado_pago = 'pago') <> v_origen.todos_pagos then
      raise exception 'La factura % está %, y los aprendices elegidos no: una factura tiene un solo estado de pago.',
        v_numero, case when v_destino.estado_pago = 'pago' then 'pagada' else 'sin pagar' end;
    end if;
  else
    -- Una de las facturas sin número recibe el número; las demás se vacían en
    -- ella.
    select * into v_destino from facturas where id = v_origen.facturas[1];

    update facturas set
      numero = v_numero,
      fecha_emision = v_hoy,
      estado_pago = case when v_origen.todos_pagos then 'pago'::estado_pago else 'no_pago'::estado_pago end,
      fecha_pago = case when v_origen.todos_pagos then v_origen.fecha_pago end,
      entidad_bancaria = case when v_origen.todos_pagos and v_origen.bancos = 1 then v_origen.banco end,
      observaciones = v_origen.observaciones
    where id = v_destino.id;

    v_creada := true;
  end if;

  update factura_matriculas set factura_id = v_destino.id
  where factura_id = any(v_origen.facturas) and factura_id <> v_destino.id;

  delete from facturas where id = any(v_origen.facturas) and id <> v_destino.id;

  select count(*) into v_total from factura_matriculas where factura_id = v_destino.id;

  return jsonb_build_object(
    'numero', v_numero,
    'creada', v_creada,
    'numerados', v_pedidos,
    'total_aprendices', v_total
  );
end;
$function$;

revoke all on function public.numerar_matriculas(bigint[], text) from public, anon;
grant execute on function public.numerar_matriculas(bigint[], text) to authenticated;
