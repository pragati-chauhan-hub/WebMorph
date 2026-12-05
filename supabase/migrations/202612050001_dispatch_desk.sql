-- Local and hosted Supabase use the same schema and row-level policies.
create table public.dispatch_products (
  sku text primary key,
  name text not null,
  stock integer not null check (stock >= 0)
);

create table public.dispatch_orders (
  id integer primary key,
  destination text not null,
  sku text not null references public.dispatch_products (sku),
  quantity integer not null check (quantity > 0),
  cutoff integer not null check (cutoff between 0 and 1439),
  prep integer not null check (prep >= 0),
  stage text not null check (stage in ('Picking', 'Packing', 'Ready'))
);
create index dispatch_orders_sku_idx on public.dispatch_orders (sku);

create table public.dispatch_payments (
  id text primary key,
  checkout text not null,
  minutes integer not null check (minutes between 0 and 1439),
  day text not null check (day in ('today', 'yesterday')),
  amount integer not null check (amount > 0),
  method text not null,
  outcome jsonb not null check (coalesce(
    (outcome->>'status' = 'failed' and outcome->>'cause' in ('declined', 'timeout', 'authentication'))
    or outcome->>'status' in ('pending', 'succeeded'), false)),
  events jsonb not null check (jsonb_typeof(events) = 'array')
);

create table public.dispatch_priorities (
  user_id uuid not null references auth.users (id) on delete cascade,
  order_id integer not null references public.dispatch_orders (id),
  prioritized_at timestamptz not null default clock_timestamp(),
  primary key (user_id, order_id)
);

create table public.dispatch_restock (
  user_id uuid not null references auth.users (id) on delete cascade,
  sku text not null references public.dispatch_products (sku),
  quantity integer not null check (quantity > 0),
  primary key (user_id, sku)
);

create table public.dispatch_reviews (
  user_id uuid not null references auth.users (id) on delete cascade,
  payment_id text not null references public.dispatch_payments (id),
  primary key (user_id, payment_id)
);

create table public.dispatch_task_choices (
  user_id uuid not null references auth.users (id) on delete cascade,
  phrase text not null check (phrase ~ '^[a-z0-9]+( [a-z0-9]+)*$' and length(phrase) <= 180),
  task text not null check (task in ('shipping', 'restock', 'payments')),
  primary key (user_id, phrase)
);

-- The sample catalog is read-only for operators. Guest mode uses the bundled copy.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['dispatch_products', 'dispatch_orders', 'dispatch_payments'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy read_demo_catalog on public.%I for select to authenticated using (true)', table_name);
  end loop;
  foreach table_name in array array['dispatch_priorities', 'dispatch_restock', 'dispatch_reviews', 'dispatch_task_choices'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', table_name);
    execute format('create policy own_workspace on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', table_name);
  end loop;
end $$;

create function public.get_dispatch_workspace() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'catalog', jsonb_build_object(
      'products', coalesce((select jsonb_agg(to_jsonb(p) order by p.sku) from public.dispatch_products p), '[]'::jsonb),
      'orders', coalesce((select jsonb_agg(to_jsonb(o) order by o.id desc) from public.dispatch_orders o), '[]'::jsonb),
      'payments', coalesce((select jsonb_agg(to_jsonb(p) order by p.id desc) from public.dispatch_payments p), '[]'::jsonb)
    ),
    'workspace', jsonb_build_object(
      'prioritized', coalesce((select jsonb_agg(order_id order by prioritized_at, order_id) from public.dispatch_priorities where user_id = (select auth.uid())), '[]'::jsonb),
      'restock', coalesce((select jsonb_object_agg(sku, quantity) from public.dispatch_restock where user_id = (select auth.uid())), '{}'::jsonb),
      'reviewedPayments', coalesce((select jsonb_agg(payment_id order by payment_id) from public.dispatch_reviews where user_id = (select auth.uid())), '[]'::jsonb),
      'remembered', coalesce((select jsonb_object_agg(phrase, task) from public.dispatch_task_choices where user_id = (select auth.uid())), '{}'::jsonb),
      'intentVersion', 2
    )
  );
$$;

create function public.apply_dispatch_action(action jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  operator_id uuid := auth.uid();
  order_no integer;
  product_sku text;
  payment_ref text;
  restock_quantity integer;
begin
  if operator_id is null then
    raise exception using errcode = '42501', message = 'Sign-in required';
  end if;

  case action->>'kind'
    when 'priority' then
      order_no := (action->>'id')::integer;
      if jsonb_typeof(action->'prioritized') is distinct from 'boolean'
        or not exists (select 1 from public.dispatch_orders where id = order_no) then
        raise exception using errcode = '22023', message = 'Invalid order priority';
      end if;
      if (action->>'prioritized')::boolean then
        insert into public.dispatch_priorities (user_id, order_id) values (operator_id, order_no)
        on conflict (user_id, order_id) do nothing;
      else
        delete from public.dispatch_priorities where user_id = operator_id and order_id = order_no;
      end if;
    when 'restock' then
      product_sku := action->>'sku';
      if jsonb_typeof(action->'listed') is distinct from 'boolean'
        or not exists (select 1 from public.dispatch_products where sku = product_sku) then
        raise exception using errcode = '22023', message = 'Invalid restock request';
      end if;
      if (action->>'listed')::boolean then
        select greatest(coalesce(sum(o.quantity), 0) - p.stock, 0)::integer
          into restock_quantity
          from public.dispatch_products p left join public.dispatch_orders o using (sku)
          where p.sku = product_sku group by p.stock;
        if coalesce(restock_quantity, 0) < 1 then
          raise exception using errcode = '22023', message = 'Product has no shortage';
        end if;
        insert into public.dispatch_restock (user_id, sku, quantity)
          values (operator_id, product_sku, restock_quantity)
          on conflict (user_id, sku) do update set quantity = excluded.quantity;
        return jsonb_build_object('quantity', restock_quantity);
      end if;
      delete from public.dispatch_restock where user_id = operator_id and sku = product_sku;
    when 'review' then
      payment_ref := action->>'id';
      if not exists (select 1 from public.dispatch_payments where id = payment_ref and outcome->>'status' = 'failed') then
        raise exception using errcode = '22023', message = 'Only failed payments can be reviewed';
      end if;
      insert into public.dispatch_reviews (user_id, payment_id) values (operator_id, payment_ref)
        on conflict (user_id, payment_id) do nothing;
    when 'task' then
      insert into public.dispatch_task_choices (user_id, phrase, task)
        values (operator_id, action->>'phrase', action->>'task')
        on conflict (user_id, phrase) do update set task = excluded.task;
    else
      raise exception using errcode = '22023', message = 'Unsupported action';
  end case;
  return '{}'::jsonb;
end;
$$;

revoke execute on function public.get_dispatch_workspace() from public, anon;
revoke execute on function public.apply_dispatch_action(jsonb) from public, anon;
grant execute on function public.get_dispatch_workspace() to authenticated;
grant execute on function public.apply_dispatch_action(jsonb) to authenticated;
