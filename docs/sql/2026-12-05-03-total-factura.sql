-- Dabi · Total de la factura en cada matrícula de contabilidad_matriculas
-- Pendiente de correr en Supabase.
--
-- Una factura puede juntar aprendices de cursos distintos, con valores
-- distintos: uno de reentrenamiento y otro de trabajador autorizado, por
-- ejemplo. El registro diario mostraba solo el valor de cada aprendiz, y para
-- saber cuánto sumaba la factura había que ir a buscarla. Ahora cada fila
-- trae también el total de su factura y cuántos aprendices cubre.
--
-- Va sin IVA, igual que el valor de cada aprendiz; el IVA lo calcula la
-- pantalla con la misma regla que ya usa. Así la tasa no queda repetida en
-- otra vista.
--
-- create or replace, no drop: las columnas nuevas van al final, que es lo
-- único que create or replace permite. Si la vista viva no coincide con
-- 2026-08-27-02, Postgres lo rechaza con un error en vez de cambiar nada.
--
-- El total se suma en la misma consulta y no se toma de contabilidad_facturas:
-- así esta vista no queda dependiendo de aquella, y se puede rehacer una sin
-- tener que tumbar la otra.
--
-- Ya incorporado en 2026-08-27-02-contabilidad-modelo.sql. Se puede volver a
-- correr.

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
  -- Derivado: sin factura vigente, la matrícula está pendiente por facturar.
  case when fac.id is null then 'pendiente' else 'facturado' end as estado_facturacion,
  coalesce(fac.estado_pago, 'no_pago'::estado_pago) as estado_pago,
  fac.valor_sin_iva,
  -- El precio de la empresa manda; si no tiene, el del curso.
  coalesce(pe.valor_sin_iva, pc.valor_sin_iva) as valor_sugerido,
  -- Las dos columnas nuevas, al final.
  fac.total_sin_iva as total_factura_sin_iva,
  fac.aprendices as aprendices_factura
from matriculas m
join aprendices a on a.id = m.aprendiz_id
join grupos g on g.id = m.grupo_id
join cursos c on c.id = g.curso_id
left join empresas e on e.id = m.empresa_id
left join precios_empresa pe on pe.empresa_id = m.empresa_id and pe.curso_id = g.curso_id
left join precios_curso pc on pc.curso_id = g.curso_id
left join lateral (
  select f.id, f.numero, f.estado_pago, fm.valor_sin_iva, t.total_sin_iva, t.aprendices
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

comment on view contabilidad_matriculas is
  'Sin security_invoker a propósito: se filtra sola por rol para poder unir con '
  'aprendices y empresas sin dar select sobre esas tablas al área contable.';

revoke all on contabilidad_matriculas from public, anon;
grant select on contabilidad_matriculas to authenticated;
