-- Noël sous l'harmattan : la base des vœux.
-- À coller en une fois dans Supabase > SQL Editor > New query > Run.
-- Peut être relancé sans danger : rien n'est effacé.

create table if not exists public.voeux (
  id bigint generated always as identity primary key,
  nom text not null check (char_length(nom) between 1 and 24),
  texte text not null check (char_length(texte) between 3 and 140),
  cree_le timestamptz not null default now(),
  masque boolean not null default false          -- passe à true pour cacher un vœu
);

-- Lecture : tout le monde voit les vœux non masqués, et rien d'autre.
alter table public.voeux enable row level security;
revoke all on public.voeux from public, anon, authenticated;
grant select (id, nom, texte, cree_le) on public.voeux to anon, authenticated;
drop policy if exists "lire les voeux visibles" on public.voeux;
create policy "lire les voeux visibles" on public.voeux for select to anon, authenticated using (not masque);

-- Zone privée, invisible depuis l'API : anti-abus.
create schema if not exists prive;
revoke all on schema prive from public;
create table if not exists prive.envois (empreinte text not null, cree_le timestamptz not null default now());
create index if not exists envois_idx on prive.envois (empreinte, cree_le);
create table if not exists prive.sel (valeur text not null);
insert into prive.sel select md5(random()::text || clock_timestamp()::text || random()::text) where not exists (select 1 from prive.sel);
-- Ajoute ici les mots que tu refuses : insert into prive.mots_interdits values ('...');
create table if not exists prive.mots_interdits (mot text primary key);

-- Écriture : uniquement par cette fonction, qui vérifie tout côté serveur.
create or replace function public.accrocher_voeu(p_nom text, p_texte text, p_piege text default '')
returns table (id bigint, nom text, texte text, cree_le timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  v_nom text := left(btrim(regexp_replace(coalesce(p_nom, ''), '[[:cntrl:][:space:]]+', ' ', 'g')), 24);
  v_texte text := btrim(regexp_replace(coalesce(p_texte, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
  v_entetes json := nullif(current_setting('request.headers', true), '')::json;
  v_ip text := coalesce(v_entetes ->> 'cf-connecting-ip', split_part(v_entetes ->> 'x-forwarded-for', ',', 1), 'inconnue');
  v_empreinte text;
begin
  if coalesce(p_piege, '') <> '' then raise exception 'Envoi refusé.' using errcode = 'P0001'; end if;
  if v_nom = '' then v_nom := 'Anonyme'; end if;
  if char_length(v_texte) < 3 then raise exception 'Écris au moins trois caractères.' using errcode = 'P0001'; end if;
  if char_length(v_texte) > 140 then raise exception 'Ton vœu dépasse 140 caractères.' using errcode = 'P0001'; end if;
  if (v_texte || ' ' || v_nom) ~* '(https?:|www\.|[a-z0-9-]+\.(com|net|org|bj|io|ru|xyz|app|dev)([^a-z]|$))' then
    raise exception 'Les liens ne sont pas acceptés, juste des mots.' using errcode = 'P0001';
  end if;
  if exists (select 1 from prive.mots_interdits m where position(lower(m.mot) in lower(v_texte || ' ' || v_nom)) > 0) then
    raise exception 'Choisis d’autres mots, ce sapin est pour tout le monde.' using errcode = 'P0001';
  end if;

  -- L'adresse IP n'est jamais gardée, seulement une empreinte salée, effacée après un jour.
  select md5(s.valeur || v_ip) into v_empreinte from prive.sel s limit 1;
  perform pg_advisory_xact_lock(hashtext(v_empreinte));
  delete from prive.envois e where e.cree_le < now() - interval '1 day';
  if (select count(*) from prive.envois e where e.empreinte = v_empreinte and e.cree_le > now() - interval '10 minutes') >= 12 then
    raise exception 'Doucement ! Attends quelques minutes avant le prochain vœu.' using errcode = 'P0001';
  end if;
  if (select count(*) from prive.envois e where e.cree_le > now() - interval '1 minute') >= 60 then
    raise exception 'Beaucoup de vœux arrivent en même temps. Réessaie dans une minute.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.voeux v where v.texte = v_texte and v.nom = v_nom and v.cree_le > now() - interval '1 day') then
    raise exception 'Ce vœu est déjà sur le sapin.' using errcode = 'P0001';
  end if;

  insert into prive.envois (empreinte) values (v_empreinte);
  return query insert into public.voeux as v (nom, texte) values (v_nom, v_texte) returning v.id, v.nom, v.texte, v.cree_le;
end $$;
revoke all on function public.accrocher_voeu(text, text, text) from public;
grant execute on function public.accrocher_voeu(text, text, text) to anon, authenticated;
