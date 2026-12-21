-- Distrib Terrain : schéma Supabase (PostgreSQL) avec isolation des entreprises (multi-tenant)
-- À exécuter dans Supabase → SQL Editor (ou `supabase db push`).
-- Principe : chaque ligne porte company_id ; les règles RLS ne laissent voir que les lignes
-- de l'entreprise de l'utilisateur connecté, puis restreignent selon le rôle.


-- ------------------------------------------------------------------ tables
create table companies (
  id text primary key default gen_random_uuid()::text,
  company_id text not null check (company_id = id),
  name text not null, ice text default '', city text default '', phone text default '',
  max_discount_sales numeric not null default 10, max_discount_manager numeric not null default 25,
  gps_tolerance_m int not null default 300, signature_required boolean not null default true
);

create table users (
  id text primary key,                       -- = auth.users.id
  company_id text not null references companies(id) on delete cascade,
  role text not null check (role in ('admin','manager','sales','merch','customer')),
  name text not null, email text not null, phone text default '', lang text not null default 'fr',
  customer_id text, active boolean not null default true
);

create table categories (id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade, name text not null);

create table products (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  ref text not null, name_fr text not null, name_ar text default '', name_en text default '', category_id text references categories(id) on delete set null,
  brand text default '', price numeric(12,2) not null check (price >= 0), vat int not null check (vat in (0,7,10,14,20)),
  pack_size int not null default 1, barcode text default '', image text default '', active boolean not null default true,
  unique (company_id, ref)
);

create table price_lists (id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade, name text not null);
create table product_prices (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  price_list_id text not null references price_lists(id) on delete cascade, product_id text not null references products(id) on delete cascade,
  price numeric(12,2) not null, unique (price_list_id, product_id)
);

create table promotions (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  name text not null, type text not null check (type in ('percent','free')), product_ids text[] not null default '{}',
  percent numeric default 0, buy_qty int default 0, free_qty int default 0, start_date date not null, end_date date not null, active boolean default true
);

create table customers (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  name text not null, ice text default '', type text not null, city text default '', address text default '',
  lat double precision, lng double precision, phone text default '', contact text default '',
  sales_id text references users(id) on delete set null, price_list_id text references price_lists(id) on delete set null,
  credit_limit numeric(12,2) default 0, balance numeric(12,2) default 0, active boolean default true
);
alter table users add constraint users_customer_fk foreign key (customer_id) references customers(id) on delete set null;

create table routes (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  sales_id text not null references users(id) on delete cascade, weekday int not null check (weekday between 1 and 7),
  customer_ids text[] not null default '{}', unique (sales_id, weekday)
);

create table visits (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  customer_id text not null references customers(id) on delete cascade, sales_id text not null references users(id),
  date date not null, check_in_at timestamptz, check_in_lat double precision, check_in_lng double precision, distance_m int,
  check_out_at timestamptz, status text not null default 'en_cours', note text default ''
);

create table orders (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  number text not null, customer_id text not null references customers(id), sales_id text references users(id),
  visit_id text references visits(id) on delete set null, source text not null check (source in ('terrain','portail')),
  status text not null check (status in ('envoyee','a_valider','validee','refusee','livree','annulee')), status_reason text default '',
  lines jsonb not null default '[]', total_ht numeric(12,2) not null, total_vat numeric(12,2) not null, total_ttc numeric(12,2) not null,
  signature text, comment text default '', delivery_date date, created_at timestamptz not null default now(), created_by text not null,
  unique (company_id, number)
);

create table surveys (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  name text not null, customer_types text[] not null default '{}', questions jsonb not null default '[]', active boolean default true
);
create table audit_responses (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  visit_id text references visits(id) on delete cascade, survey_id text references surveys(id) on delete cascade,
  customer_id text not null references customers(id) on delete cascade, sales_id text not null, answers jsonb not null default '{}', created_at timestamptz default now()
);
create table photos (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  visit_id text references visits(id) on delete set null, customer_id text not null references customers(id) on delete cascade,
  data text not null, caption text default '', created_at timestamptz default now(), created_by text not null
);
create table claims (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  customer_id text not null references customers(id) on delete cascade, type text not null, text text not null, photo text,
  status text not null default 'ouverte', response text default '', created_at timestamptz default now()
);
create table targets (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  sales_id text not null references users(id) on delete cascade, month text not null, amount numeric(12,2) not null, unique (sales_id, month)
);

create index on orders (company_id, created_at desc);
create index on visits (company_id, date);
create index on customers (company_id, sales_id);

-- ----------------------------------------------- numérotation des commandes
-- R2 : CMD-AAAA-00001, séquentiel par entreprise et par année, attribué par le serveur
-- (les appareils hors ligne envoient un numéro provisoire TMP-…).
create table order_counters (company_id text not null, year int not null, last int not null default 0, primary key (company_id, year));

create or replace function assign_order_number() returns trigger language plpgsql security definer set search_path = public as $$
declare y int := extract(year from coalesce(new.created_at, now()))::int; n int;
begin
  if new.number is null or new.number like 'TMP-%' then
    insert into order_counters as c (company_id, year, last) values (new.company_id, y, 1)
      on conflict (company_id, year) do update set last = c.last + 1
      returning last into n;
    new.number := 'CMD-' || y || '-' || lpad(n::text, 5, '0');
  end if;
  return new;
end $$;
create trigger orders_number before insert on orders for each row execute function assign_order_number();

-- un upsert hors ligne rejoué ne doit pas écraser le numéro définitif
create or replace function keep_order_number() returns trigger language plpgsql as $$
begin
  if new.number like 'TMP-%' then new.number := old.number; end if;
  return new;
end $$;
create trigger orders_keep_number before update on orders for each row execute function keep_order_number();

-- ------------------------------------------------------------ fonctions RLS
create or replace function my_company() returns text language sql stable security definer set search_path = public as $$
  select company_id from users where id = auth.uid()::text and active $$;
create or replace function my_role() returns text language sql stable security definer set search_path = public as $$
  select role from users where id = auth.uid()::text and active $$;
create or replace function my_customer() returns text language sql stable security definer set search_path = public as $$
  select customer_id from users where id = auth.uid()::text and active $$;
create or replace function is_staff() returns boolean language sql stable as $$ select my_role() in ('admin','manager') $$;
create or replace function me() returns text language sql stable as $$ select auth.uid()::text $$;

-- ---------------------------------------------------------------- policies
do $$ declare t text; begin
  foreach t in array array['companies','users','categories','products','price_lists','product_prices','promotions','customers',
    'routes','visits','orders','surveys','audit_responses','photos','claims','targets'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- entreprise
create policy co_read on companies for select using (id = my_company());
create policy co_write on companies for update using (id = my_company() and my_role() = 'admin');

-- utilisateurs : chacun se voit ; l'équipe interne voit l'entreprise ; l'admin gère
create policy users_read on users for select using (company_id = my_company() and (my_role() <> 'customer' or id = me()));
create policy users_admin on users for all using (company_id = my_company() and my_role() = 'admin') with check (company_id = my_company() and my_role() = 'admin');

-- référentiels lisibles par toute l'entreprise, modifiables par l'admin
do $$ declare t text; begin
  foreach t in array array['categories','products','price_lists','product_prices','promotions','surveys'] loop
    execute format('create policy %1$s_read on %1$I for select using (company_id = my_company())', t);
    execute format('create policy %1$s_admin on %1$I for all using (company_id = my_company() and my_role() = ''admin'') with check (company_id = my_company() and my_role() = ''admin'')', t);
  end loop;
end $$;

-- clients
create policy cust_read on customers for select using (company_id = my_company() and (
  is_staff() or my_role() = 'merch' or (my_role() = 'sales' and sales_id = me()) or (my_role() = 'customer' and id = my_customer())));
create policy cust_staff on customers for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());
create policy cust_sales_ins on customers for insert with check (company_id = my_company() and my_role() = 'sales' and sales_id = me());
create policy cust_sales_upd on customers for update using (company_id = my_company() and my_role() = 'sales' and sales_id = me())
  with check (sales_id = me());

-- tournées et objectifs : gérés par l'encadrement, lus par le commercial concerné
create policy routes_read on routes for select using (company_id = my_company() and (is_staff() or sales_id = me()));
create policy routes_staff on routes for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());
create policy targets_read on targets for select using (company_id = my_company() and (is_staff() or sales_id = me()));
create policy targets_staff on targets for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());

-- visites, audits, photos : saisis par le terrain, lus par l'encadrement
create policy visits_read on visits for select using (company_id = my_company() and (is_staff() or sales_id = me()));
create policy visits_own on visits for insert with check (company_id = my_company() and sales_id = me());
create policy visits_own_upd on visits for update using (company_id = my_company() and sales_id = me());
create policy audits_read on audit_responses for select using (company_id = my_company() and (is_staff() or sales_id = me()));
create policy audits_own on audit_responses for insert with check (company_id = my_company() and sales_id = me());
create policy photos_read on photos for select using (company_id = my_company() and (is_staff() or created_by = me() or my_role() = 'merch'));
create policy photos_own on photos for insert with check (company_id = my_company() and created_by = me());

-- commandes
create policy orders_read on orders for select using (company_id = my_company() and (
  is_staff() or (my_role() = 'sales' and (sales_id = me() or created_by = me())) or (my_role() = 'customer' and customer_id = my_customer())));
create policy orders_staff on orders for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());
create policy orders_sales_ins on orders for insert with check (company_id = my_company() and my_role() = 'sales' and created_by = me()
  and status in ('envoyee','a_valider'));
create policy orders_cust_ins on orders for insert with check (company_id = my_company() and my_role() = 'customer'
  and customer_id = my_customer() and created_by = me() and source = 'portail' and status in ('envoyee','a_valider'));
-- l'auteur peut seulement annuler une commande encore « envoyée »
create policy orders_cancel on orders for update using (company_id = my_company() and created_by = me() and status = 'envoyee')
  with check (status = 'annulee');

-- réclamations
create policy claims_read on claims for select using (company_id = my_company() and (is_staff() or customer_id = my_customer()));
create policy claims_cust on claims for insert with check (company_id = my_company() and customer_id = my_customer());
create policy claims_staff on claims for update using (company_id = my_company() and is_staff());

-- ----------------------------------------------------------- stockage photos
insert into storage.buckets (id, name, public) values ('media', 'media', true) on conflict do nothing;
create policy media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = my_company());
create policy media_update on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = my_company());
