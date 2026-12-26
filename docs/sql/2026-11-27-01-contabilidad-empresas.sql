-- Dabi · Contabilidad — empresas: condiciones de facturación, cartera y tarifas
-- Pendiente de correr en Supabase. Va después de los archivos de 2026-10-08.
--
-- Todo lo de aquí es información que Alturas no debe ver: cuánto se le cobra a
-- cada empresa, cada cuánto y con qué crédito. Por eso nada de esto entra como
-- columna en `empresas`. En Supabase todos los usuarios con sesión comparten el
-- rol `authenticated`, así que un GRANT por columna no separa a nadie, y la RLS
-- filtra filas, no columnas: si `empresas` tuviera el cupo de crédito, quien
-- puede ver la empresa vería también el cupo. En una tabla aparte, con su
-- propia RLS, el dato es de la empresa pero solo lo lee contabilidad.
-- Es el mismo criterio que ya siguen precios_empresa y facturas.
--
-- Idempotente: se puede volver a correr completo.


-- ---------------------------------------------------------------------------
-- 1. Quién cambió una tarifa o una condición, y cuándo
-- ---------------------------------------------------------------------------
-- Lo pone la base, no el navegador: un valor que manda el cliente se puede
-- falsear, y un default de columna no se aplica cuando el upsert termina en
-- update.

create or replace function sellar_actualizacion()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $$
begin
  new.actualizado_por := auth.uid();
  new.actualizado_en := now();
  return new;
end;
$$;

revoke all on function public.sellar_actualizacion() from public, anon, authenticated;

drop trigger if exists precios_empresa_sello on precios_empresa;
create trigger precios_empresa_sello
  before insert or update on precios_empresa
  for each row execute function sellar_actualizacion();


-- ---------------------------------------------------------------------------
-- 2. Condiciones de facturación
-- ---------------------------------------------------------------------------
-- Una fila por empresa, y solo cuando contabilidad ya las definió: sin fila,
-- las condiciones están "sin definir", que no es lo mismo que contado. Por eso
-- el crédito no tiene default: quien guarda tiene que haberlo dicho.
--
-- La periodicidad sí puede quedar vacía ("No definido" en la pantalla): a
-- veces ya se sabe el crédito de una empresa sin haber acordado cada cuánto se
-- le factura. Ver 2026-12-05-02.
--
-- periodicidad_dias en días y no como lista cerrada: semanal, quincenal y
-- mensual son 7, 15 y 30, y cualquier acuerdo raro ("cada 45 días") cabe sin
-- tocar la base. La pantalla ofrece las tres comunes y "otra".
--
-- El crédito puede tener cupo, plazo o los dos. Sin crédito no hay ni cupo ni
-- plazo: los checks impiden que quede un cupo huérfano de un crédito que se
-- quitó.

create table if not exists empresas_facturacion (
  empresa_id bigint primary key references empresas(id) on delete cascade,
  periodicidad_dias smallint check (periodicidad_dias > 0),
  tiene_credito boolean not null,
  cupo_credito numeric(14, 2) check (cupo_credito > 0),
  plazo_credito_dias smallint check (plazo_credito_dias > 0),
  actualizado_por uuid references auth.users(id),
  actualizado_en timestamptz not null default now(),
  constraint credito_coherente check (
    (tiene_credito and (cupo_credito is not null or plazo_credito_dias is not null))
    or (not tiene_credito and cupo_credito is null and plazo_credito_dias is null)
  )
);

comment on table empresas_facturacion is
  'Cada cuánto se factura a la empresa y con qué crédito. Aparte de empresas '
  'para que Alturas no lo vea: la RLS filtra filas, no columnas.';

drop trigger if exists empresas_facturacion_sello on empresas_facturacion;
create trigger empresas_facturacion_sello
  before insert or update on empresas_facturacion
  for each row execute function sellar_actualizacion();

alter table empresas_facturacion enable row level security;

-- Como en las tarifas: quien puede verlas puede editarlas.
drop policy if exists "Contabilidad gestiona condiciones" on empresas_facturacion;
create policy "Contabilidad gestiona condiciones" on empresas_facturacion for all
  using (mi_rol() = any (array['admin','gerente-general','director-operaciones','coordinador-procesos','contable','auxiliar-cont']::rol_usuario[]))
  with check (mi_rol() = any (array['admin','gerente-general','director-operaciones','coordinador-procesos','contable','auxiliar-cont']::rol_usuario[]));


-- ---------------------------------------------------------------------------
-- 3. contabilidad_empresas — la lista de empresas con su cartera
-- ---------------------------------------------------------------------------
-- Las mismas columnas que la lista de Alturas lee de empresas_con_conteo, más
-- tres de cartera. Así la pantalla es una sola y solo cambia de dónde lee.
--
-- Sin security_invoker, como las otras vistas de contabilidad: lee como dueña y
-- se filtra sola por rol.
--
-- valor_por_cobrar y valor_pagado van con IVA, porque es lo que la empresa
-- debe de verdad y contra lo que se compara el cupo de crédito. Las facturas
-- anuladas no cuentan para nada.

-- La versión vigente de contabilidad_empresas, que cuenta como por facturar a
-- los diligenciados sin número, está en 2026-12-26-02.
drop view if exists contabilidad_empresas;

create view contabilidad_empresas as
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
  -- Misma regla que contabilidad_matriculas: sin factura vigente, pendiente.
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

comment on view contabilidad_empresas is
  'Sin security_invoker a propósito, como contabilidad_matriculas.';

revoke all on contabilidad_empresas from public, anon;
grant select on contabilidad_empresas to authenticated;


-- ---------------------------------------------------------------------------
-- 4. contabilidad_tarifas — un renglón por empresa y curso
-- ---------------------------------------------------------------------------
-- La ficha consulta .eq('empresa_id', …) y recibe todos los cursos con la
-- tarifa de esa empresa, o null si no tiene. Se hace en una vista para no
-- depender de que el área contable tenga select sobre cursos.
--
-- Los cursos inactivos solo aparecen si la empresa ya tenía tarifa en ellos:
-- así no se pierde de vista un precio que sigue guardado.

drop view if exists contabilidad_tarifas;

create view contabilidad_tarifas as
select
  e.id as empresa_id,
  c.id as curso_id,
  c.nombre as curso,
  c.activo as curso_activo,
  pe.valor_sin_iva,
  pe.actualizado_en
from empresas e
cross join cursos c
left join precios_empresa pe on pe.empresa_id = e.id and pe.curso_id = c.id
where (c.activo or pe.curso_id is not null)
  and mi_rol() = any (array[
    'admin', 'gerente-general', 'director-operaciones',
    'coordinador-procesos', 'contable', 'auxiliar-cont'
  ]::rol_usuario[]);

comment on view contabilidad_tarifas is
  'Sin security_invoker a propósito, como contabilidad_matriculas.';

revoke all on contabilidad_tarifas from public, anon;
grant select on contabilidad_tarifas to authenticated;


-- ---------------------------------------------------------------------------
-- Nota: precios_curso
-- ---------------------------------------------------------------------------
-- Se acordó que cada empresa tiene sus propias tarifas, sin tarifa base por
-- curso. La tabla precios_curso queda como está y vacía: contabilidad_matriculas
-- la usa de respaldo en valor_sugerido y, sin filas, no cambia nada. Quitarla
-- obliga a rehacer esa vista; se deja para cuando se toque por otra razón.
