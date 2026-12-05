-- Dabi · Comerciales de cada empresa, con historial
-- Pendiente de correr en Supabase. Va después de 2026-11-27-01.
--
-- El comercial es quien tiene el trato con la empresa: quien la trajo y la
-- atiende. Se guarda en su propia lista y no como un usuario de Dabi, porque
-- hoy los comerciales no tienen cuenta. Cuando exista la sección de
-- comerciales, a cada uno se le enlazará su usuario con una columna nueva.
--
-- Es un dato de contacto, no de cobro: lo ven Alturas y Contabilidad.
--
-- Idempotente: se puede volver a correr completo.


-- ---------------------------------------------------------------------------
-- 1. La lista de comerciales
-- ---------------------------------------------------------------------------
-- El índice sobre el nombre normalizado evita registrar dos veces a la misma
-- persona escrita con otras mayúsculas o espacios.

create table if not exists comerciales (
  id bigint generated always as identity primary key,
  nombre text not null check (btrim(nombre) <> ''),
  telefono text,
  correo text,
  activo boolean not null default true,
  creado_por uuid references auth.users(id) default auth.uid(),
  creado_en timestamptz not null default now()
);

create unique index if not exists comerciales_nombre_unico
  on comerciales (lower(btrim(nombre)));


-- ---------------------------------------------------------------------------
-- 2. Quién fue el comercial de cada empresa, y desde cuándo
-- ---------------------------------------------------------------------------
-- Un renglón por periodo. `hasta` es el día en que empezó el siguiente
-- comercial, sin incluirlo, así que el periodo es [desde, hasta). El renglón
-- con `hasta` vacío es el comercial de hoy, y solo puede haber uno por
-- empresa: lo garantiza el índice único parcial.
--
-- Que los periodos no se pisen lo garantiza asignar_comercial(), que es la
-- única forma de escribir aquí: la tabla no tiene políticas de insert, update
-- ni delete.

create table if not exists empresa_comerciales (
  id bigint generated always as identity primary key,
  empresa_id bigint not null references empresas(id) on delete cascade,
  comercial_id bigint not null references comerciales(id) on delete restrict,
  desde date not null,
  hasta date,
  asignado_por uuid references auth.users(id),
  asignado_en timestamptz not null default now(),
  constraint periodo_valido check (hasta is null or hasta > desde)
);

create unique index if not exists empresa_comercial_vigente
  on empresa_comerciales (empresa_id) where hasta is null;

create index if not exists empresa_comerciales_por_comercial
  on empresa_comerciales (comercial_id);


-- ---------------------------------------------------------------------------
-- 3. Permisos
-- ---------------------------------------------------------------------------
-- Ver: cualquiera con perfil. Crear comerciales: quien puede editar empresas,
-- los mismos roles de PUEDE_EDITAR_EMPRESAS en constants/permisos.js.

alter table comerciales enable row level security;
alter table empresa_comerciales enable row level security;

drop policy if exists "Con perfil ve comerciales" on comerciales;
create policy "Con perfil ve comerciales" on comerciales for select
  using (mi_rol() is not null);

drop policy if exists "Editores de empresas crean comerciales" on comerciales;
create policy "Editores de empresas crean comerciales" on comerciales for insert
  with check (mi_rol() = any (array['admin','gerente-general','director-operaciones','coordinador-procesos','coordinador','supervisor']::rol_usuario[]));

drop policy if exists "Con perfil ve asignaciones" on empresa_comerciales;
create policy "Con perfil ve asignaciones" on empresa_comerciales for select
  using (mi_rol() is not null);


-- ---------------------------------------------------------------------------
-- 4. asignar_comercial
-- ---------------------------------------------------------------------------
-- Cerrar el periodo anterior y abrir el nuevo son dos escrituras; desde el
-- navegador, si la segunda falla, la empresa quedaría sin comercial o con
-- dos. Aquí van juntas o no va ninguna.
--
-- p_comercial_id null deja la empresa sin comercial desde p_desde.
-- Si p_desde es el mismo día en que empezó el actual, no se abre un periodo
-- de cero días: se corrige el actual, que es lo que significa en la práctica
-- (se eligió mal).

create or replace function public.asignar_comercial(
  p_empresa_id bigint,
  p_comercial_id bigint,
  p_desde date default current_date
)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $$
declare
  v_rol rol_usuario;
  v_actual empresa_comerciales%rowtype;
begin
  select rol into v_rol from profiles where id = auth.uid();
  if v_rol is null or v_rol not in ('admin', 'gerente-general', 'director-operaciones',
                                    'coordinador-procesos', 'coordinador', 'supervisor') then
    raise exception 'Tu rol no permite asignar comerciales';
  end if;

  if p_desde is null or p_desde > current_date then
    raise exception 'La fecha de inicio no puede ser futura';
  end if;

  if not exists (select 1 from empresas where id = p_empresa_id) then
    raise exception 'La empresa no existe';
  end if;

  if p_comercial_id is not null
     and not exists (select 1 from comerciales where id = p_comercial_id and activo) then
    raise exception 'El comercial no existe o está inactivo';
  end if;

  -- for update: dos personas asignando a la vez esperan su turno en vez de
  -- abrir dos periodos.
  select * into v_actual
  from empresa_comerciales
  where empresa_id = p_empresa_id and hasta is null
  for update;

  if found then
    if v_actual.comercial_id is not distinct from p_comercial_id then
      return;
    end if;

    if p_desde < v_actual.desde then
      raise exception 'La fecha de inicio debe ser igual o posterior al %',
        to_char(v_actual.desde, 'DD/MM/YYYY');
    end if;

    if p_desde = v_actual.desde then
      -- Si la corrección devuelve la empresa al comercial del periodo
      -- anterior, ese periodo se reabre: si no, quedarían dos periodos
      -- seguidos de la misma persona.
      if p_comercial_id is not null and exists (
        select 1 from empresa_comerciales
        where empresa_id = p_empresa_id and hasta = v_actual.desde
          and comercial_id = p_comercial_id
      ) then
        delete from empresa_comerciales where id = v_actual.id;
        update empresa_comerciales set hasta = null
        where empresa_id = p_empresa_id and hasta = v_actual.desde;
      elsif p_comercial_id is null then
        delete from empresa_comerciales where id = v_actual.id;
      else
        update empresa_comerciales
        set comercial_id = p_comercial_id, asignado_por = auth.uid(), asignado_en = now()
        where id = v_actual.id;
      end if;
      return;
    end if;

    update empresa_comerciales set hasta = p_desde where id = v_actual.id;
  end if;

  if p_comercial_id is not null then
    -- Tampoco puede empezar dentro de un periodo ya cerrado. El que se acaba
    -- de cerrar termina justo en p_desde, así que no cuenta.
    if exists (
      select 1 from empresa_comerciales
      where empresa_id = p_empresa_id and hasta > p_desde
    ) then
      raise exception 'Esa fecha cae dentro de un periodo anterior del historial';
    end if;

    insert into empresa_comerciales (empresa_id, comercial_id, desde, asignado_por)
    values (p_empresa_id, p_comercial_id, p_desde, auth.uid());
  end if;
end;
$$;

revoke all on function public.asignar_comercial(bigint, bigint, date) from public, anon;
grant execute on function public.asignar_comercial(bigint, bigint, date) to authenticated;
