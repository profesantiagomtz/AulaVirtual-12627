-- Panel docente casi en tiempo real (2026-12-11).
-- El panel ya se actualiza solo cada 45 segundos sin esto. Con este SQL, además, Supabase le avisa al panel
-- en cuanto un alumno entrega o avanza, y se refresca a los pocos segundos.
-- Solo agrega las tablas a la publicación de Realtime: no cambia ni borra datos. Las reglas de acceso (RLS)
-- siguen igual: cada quien recibe avisos solo de lo que ya puede ver.
do $$
declare t text;
begin
  foreach t in array array['submissions', 'learning_progress', 'edoa_practice_submissions'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- Comprobar: deben salir las 3 tablas.
select tablename from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' order by tablename;
