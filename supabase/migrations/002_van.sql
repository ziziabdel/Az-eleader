-- Distrib Terrain : vente en camion (van selling), livraisons, encaissements.
-- À exécuter APRÈS 001_schema.sql (Supabase → SQL Editor, ou `supabase db push`).
-- Le solde client (customers.balance) devient calculé par le serveur :
--   + total TTC quand une commande est validée ou livrée, − total TTC si elle sort de ces états,
--   − montant à chaque encaissement. Les téléphones ne font qu'un affichage provisoire.

-- ------------------------------------------------------------------ rôle livreur
alter table users drop constraint if exists users_role_check;
alter table users add constraint users_role_check check (role in ('admin','manager','sales','merch','driver','customer'));

-- ------------------------------------------------------------------ tables
create table vehicles (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  name text not null, plate text default '', driver_id text references users(id) on delete set null, active boolean not null default true
);

alter table orders
  add column mode text not null default 'prevente' check (mode in ('prevente','vente_directe')),
  add column vehicle_id text references vehicles(id) on delete set null,
  add column delivered_at timestamptz;

-- stock camion = somme des mouvements (jamais de compteur modifiable)
create table stock_moves (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  vehicle_id text not null references vehicles(id) on delete cascade, product_id text not null references products(id) on delete cascade,
  qty int not null check (qty <> 0),
  type text not null check (type in ('chargement','vente','livraison','retour','ajustement')),
  order_id text references orders(id) on delete set null, note text default '',
  created_at timestamptz not null default now(), created_by text not null
);
create index on stock_moves (vehicle_id, product_id);

create table payments (
  id text primary key default gen_random_uuid()::text, company_id text not null references companies(id) on delete cascade,
  customer_id text not null references customers(id) on delete cascade, order_id text references orders(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('especes','cheque','effet','virement')),
  reference text default '', due_date date, vehicle_id text references vehicles(id) on delete set null,
  created_at timestamptz not null default now(), created_by text not null
);
create index on payments (company_id, created_at desc);

-- ------------------------------------------------------------------ fonctions
create or replace function my_vehicle_ids() returns setof text language sql stable security definer set search_path = public as $$
  select id from vehicles where driver_id = auth.uid()::text and company_id = my_company() and active $$;

-- Hors encadrement, une mise à jour de commande ne peut toucher ni le contenu ni les montants
-- (le livreur passe seulement validee → livree, avec signature et heure de livraison).
create or replace function guard_order_update() returns trigger language plpgsql as $$
begin
  if auth.uid() is null or is_staff() then return new; end if;
  if new.lines is distinct from old.lines or new.total_ht <> old.total_ht or new.total_vat <> old.total_vat
     or new.total_ttc <> old.total_ttc or new.customer_id <> old.customer_id or new.company_id <> old.company_id
     or new.created_by <> old.created_by or new.mode <> old.mode then
    raise exception 'Modification non autorisée du contenu de la commande';
  end if;
  return new;
end $$;
create trigger orders_guard before update on orders for each row execute function guard_order_update();

-- Le solde et le plafond de crédit d'un client ne sont modifiables que par l'encadrement
-- ou par les déclencheurs ci-dessous (pg_trigger_depth() > 1).
create or replace function guard_customer_update() returns trigger language plpgsql as $$
begin
  if auth.uid() is null or pg_trigger_depth() > 1 or is_staff() then return new; end if;
  if new.balance is distinct from old.balance or new.credit_limit is distinct from old.credit_limit then
    raise exception 'Solde et plafond de crédit réservés à l''encadrement';
  end if;
  return new;
end $$;
create trigger customers_guard before update on customers for each row execute function guard_customer_update();

-- Solde client : une commande « compte » quand elle est validée ou livrée.
create or replace function order_balance() returns trigger language plpgsql security definer set search_path = public as $$
declare
  old_amt numeric := 0; new_amt numeric := 0;
begin
  if tg_op in ('UPDATE','DELETE') and old.status in ('validee','livree') then old_amt := old.total_ttc; end if;
  if tg_op in ('INSERT','UPDATE') and new.status in ('validee','livree') then new_amt := new.total_ttc; end if;
  if tg_op = 'UPDATE' and old.customer_id <> new.customer_id then
    update customers set balance = coalesce(balance, 0) - old_amt where id = old.customer_id;
    update customers set balance = coalesce(balance, 0) + new_amt where id = new.customer_id;
  elsif new_amt <> old_amt then
    update customers set balance = coalesce(balance, 0) + new_amt - old_amt where id = coalesce(new.customer_id, old.customer_id);
  end if;
  return null;
end $$;
create trigger orders_balance after insert or update or delete on orders for each row execute function order_balance();

create or replace function payment_balance() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then update customers set balance = coalesce(balance, 0) - new.amount where id = new.customer_id;
  elsif tg_op = 'DELETE' then update customers set balance = coalesce(balance, 0) + old.amount where id = old.customer_id;
  end if;
  return null;
end $$;
create trigger payments_balance after insert or delete on payments for each row execute function payment_balance();

-- ------------------------------------------------------------------ règles d'accès (RLS)
alter table vehicles enable row level security;
alter table stock_moves enable row level security;
alter table payments enable row level security;

-- camions : lus par toute l'entreprise (hors portail client), gérés par l'encadrement
create policy veh_read on vehicles for select using (company_id = my_company() and my_role() <> 'customer');
create policy veh_staff on vehicles for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());

-- le livreur voit les clients (pour livrer et encaisser)
create policy cust_driver_read on customers for select using (company_id = my_company() and my_role() = 'driver');

-- commandes : le livreur voit et livre celles affectées à son camion
create policy orders_driver_read on orders for select using (company_id = my_company() and vehicle_id in (select my_vehicle_ids()));
create policy orders_driver_deliver on orders for update
  using (company_id = my_company() and my_role() in ('driver','sales') and status = 'validee' and vehicle_id in (select my_vehicle_ids()))
  with check (status = 'livree' and vehicle_id in (select my_vehicle_ids()));
-- vente directe : le commercial vend depuis SON camion, la commande naît livrée
create policy orders_direct_sale on orders for insert with check (company_id = my_company() and my_role() in ('sales','driver')
  and created_by = me() and mode = 'vente_directe' and status = 'livree' and vehicle_id in (select my_vehicle_ids()));

-- mouvements de stock : chargement / ajustement par l'encadrement ; sorties par le chauffeur de son camion
create policy moves_read on stock_moves for select using (company_id = my_company() and (is_staff() or vehicle_id in (select my_vehicle_ids())));
create policy moves_staff on stock_moves for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());
create policy moves_driver on stock_moves for insert with check (company_id = my_company() and created_by = me()
  and vehicle_id in (select my_vehicle_ids()) and type in ('vente','livraison','retour') and qty < 0);

-- encaissements
create policy pay_read on payments for select using (company_id = my_company() and (
  is_staff() or created_by = me()
  or (my_role() = 'sales' and customer_id in (select id from customers where sales_id = me()))
  or (my_role() = 'customer' and customer_id = my_customer())));
create policy pay_staff on payments for all using (company_id = my_company() and is_staff()) with check (company_id = my_company() and is_staff());
create policy pay_field on payments for insert with check (company_id = my_company() and my_role() in ('sales','driver')
  and created_by = me() and (vehicle_id is null or vehicle_id in (select my_vehicle_ids())));
