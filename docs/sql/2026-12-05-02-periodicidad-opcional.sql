-- Dabi · La periodicidad de facturación deja de ser obligatoria
-- Pendiente de correr en Supabase.
--
-- Hay empresas de las que ya se sabe el crédito (cupo, plazo) pero todavía no
-- cada cuánto se les factura, y la pantalla no dejaba guardar lo primero sin lo
-- segundo. Ahora la periodicidad puede quedar vacía; en la pantalla es la
-- opción "No definido".
--
-- El cambio ya está incorporado en 2026-11-27-01-contabilidad-empresas.sql
-- para reconstruir desde cero; este archivo es lo que le falta a la base viva.
-- Se puede volver a correr: quitar un not null que ya no está no da error.

alter table empresas_facturacion
  alter column periodicidad_dias drop not null;
