create table public.todos (
  id bigint generated always as identity primary key,
  content text,
  created_at timestamptz not null default now()
);

alter table public.todos enable row level security;

grant select, insert, update, delete on public.todos to anon, authenticated;

create policy "todos_select_public"
  on public.todos for select
  to anon, authenticated
  using (true);

create policy "todos_insert_public"
  on public.todos for insert
  to anon, authenticated
  with check (true);

create policy "todos_update_public"
  on public.todos for update
  to anon, authenticated
  using (true)
  with check (true);

create policy "todos_delete_public"
  on public.todos for delete
  to anon, authenticated
  using (true);
