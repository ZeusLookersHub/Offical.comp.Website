-- Sessions live in the browser; the sessions table is never filled, so the FK made every
-- event (and any result carrying a session id) fail. Keep session_id as a grouping key only.
alter table public.lookers_engine_events drop constraint if exists lookers_engine_events_session_id_fkey;
alter table public.lookers_engine_results drop constraint if exists lookers_engine_results_session_id_fkey;
create index if not exists lookers_engine_events_session_idx on public.lookers_engine_events (session_id);
create index if not exists lookers_engine_results_session_idx on public.lookers_engine_results (session_id);
