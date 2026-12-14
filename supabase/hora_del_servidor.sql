-- La hora de entregas y avance la pone SIEMPRE el servidor (now()), no el reloj del celular o la PC del alumno.
-- Motivo (2026-12-11): a Dulce Herrera tres entregas le quedaron con 24 h de atraso porque su dispositivo tenía la fecha mal;
-- un alumno con el reloj atrasado se veía «a tiempo» aunque hubiera entregado tarde.
-- Solo crea funciones y disparadores: NO modifica ninguna fila existente. Se puede correr más de una vez.
-- Docentes (is_staff) y el editor SQL / service role (sin auth.uid()) conservan la fecha que escriban a propósito.
--
-- Para deshacer:
--   drop trigger if exists stamp_submission_times on public.submissions;
--   drop trigger if exists stamp_progress_times on public.learning_progress;
--   drop trigger if exists stamp_edoa_practice_times on public.edoa_practice_submissions;

create or replace function public.server_clock_applies()
returns boolean language sql stable as $$
  select auth.uid() is not null and not public.is_staff();
$$;

-- Tareas: started_at al crear la entrega y submitted_at cuando pasa de vacío a entregada.
create or replace function public.stamp_submission_times()
returns trigger language plpgsql as $$
begin
  if not public.server_clock_applies() then return new; end if;
  if tg_op = 'INSERT' then
    new.started_at := now();
    if new.submitted_at is not null then new.submitted_at := now(); end if;
  else
    new.started_at := old.started_at;
    if new.submitted_at is not null and new.submitted_at is distinct from old.submitted_at then
      new.submitted_at := now();
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists stamp_submission_times on public.submissions;
create trigger stamp_submission_times before insert or update on public.submissions
for each row execute procedure public.stamp_submission_times();

-- Avance del material: updated_at siempre del servidor; completed_at se fija la primera vez y ya no se mueve.
create or replace function public.stamp_progress_times()
returns trigger language plpgsql as $$
begin
  if not public.server_clock_applies() then return new; end if;
  new.updated_at := now();
  if new.completed_at is not null then
    if tg_op = 'UPDATE' and old.completed_at is not null then new.completed_at := old.completed_at;
    else new.completed_at := now();
    end if;
  end if;
  return new;
end; $$;
drop trigger if exists stamp_progress_times on public.learning_progress;
create trigger stamp_progress_times before insert or update on public.learning_progress
for each row execute procedure public.stamp_progress_times();

-- Prácticas de EDOA 1.1 (Word): submitted_at del servidor cada vez que el alumno sube o reemplaza el archivo.
create or replace function public.stamp_edoa_practice_times()
returns trigger language plpgsql as $$
begin
  if not public.server_clock_applies() then return new; end if;
  if tg_op = 'INSERT' or new.submitted_at is distinct from old.submitted_at then new.submitted_at := now(); end if;
  return new;
end; $$;
drop trigger if exists stamp_edoa_practice_times on public.edoa_practice_submissions;
create trigger stamp_edoa_practice_times before insert or update on public.edoa_practice_submissions
for each row execute procedure public.stamp_edoa_practice_times();
