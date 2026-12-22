-- 응원글 작성자 본인 삭제 (사용자 확정 2026-12-22: 삭제 비밀번호는 선택)
--
-- 비밀번호를 정한 글만 본인이 지울 수 있다. 정하지 않은 글과 기존 글은 지금처럼 운영진만 지운다.
--
-- 적용 순서: 0015 · 0016 → 새 코드 배포 → 0017.
--   새 코드는 can_self_delete 칸과 아래 함수를 부르므로 0015 가 먼저 있어야 한다.
--   지금 떠 있는 코드는 인자 4개짜리 등록 함수를 부르므로 여기서는 지우지 않는다. 0017 이 지운다.
--
-- 배포 Supabase 대시보드 SQL Editor 에서 1회 실행. 재실행 안전.

begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

-- 화면이 "이 글에 삭제 버튼을 둘지"만 알면 되므로 여부만 공개한다.
alter table guestbook_entries
  add column if not exists can_self_delete boolean not null default false;

-- 해시는 별도 테이블에 둔다. guestbook_entries 는 누구나 select 할 수 있어서
-- 거기에 칸을 더하면 브라우저에 공개된 anon 키로 해시를 통째로 읽어 갈 수 있다.
create table if not exists guestbook_delete_keys (
  entry_id uuid primary key references guestbook_entries (id) on delete cascade,
  password_hash text not null,
  failed_count int not null default 0,
  locked_until timestamptz
);
alter table guestbook_delete_keys enable row level security;
revoke all on guestbook_delete_keys from public, anon, authenticated;

-- 한 비밀번호를 여러 글에 돌려 가며 넣어 보는 시도를 막는 기록. 하루가 지나면 지운다.
create table if not exists guestbook_delete_failures (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists guestbook_delete_failures_recent_idx
  on guestbook_delete_failures (ip_hash, created_at);
alter table guestbook_delete_failures enable row level security;
revoke all on guestbook_delete_failures from public, anon, authenticated;

-- 등록. 0012 의 함수에 비밀번호가 더해졌다. 빈 문자열이나 null 이면 비밀번호 없는 글이다.
-- 인자에 기본값이 없어 인자 4개짜리와 헷갈리지 않는다.
create or replace function submit_guestbook_entry(
  p_name text,
  p_message text,
  p_ip_hash text,
  p_reasons text[],
  p_password text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_password text := coalesce(p_password, '');
  v_ip text := coalesce(p_ip_hash, '');
  v_cap constant int := 15;
  v_reasons text[] := coalesce(p_reasons, '{}');
  v_id uuid;
begin
  if v_name = '' or char_length(v_name) > 20 then
    return json_build_object('ok', false, 'reason', 'name');
  end if;
  if v_message = '' or char_length(v_message) > 300 then
    return json_build_object('ok', false, 'reason', 'message');
  end if;
  if v_password <> '' and char_length(v_password) not between 4 and 20 then
    return json_build_object('ok', false, 'reason', 'password');
  end if;

  if v_ip <> '' and (
    select count(*) from guestbook_entries
    where ip_hash = v_ip and created_at > now() - interval '1 hour'
  ) >= v_cap then
    return json_build_object('ok', false, 'reason', 'rate');
  end if;

  -- 우회 대비로 링크만은 DB 에서 한 번 더 본다 (0012 와 같다).
  if v_message ~* '(https?://|www\.|\.com|\.net|\.kr/|\.io/)' and not ('link' = any(v_reasons)) then
    v_reasons := array_append(v_reasons, 'link');
  end if;

  insert into guestbook_entries (name, message, ip_hash, is_held, hold_reasons, can_self_delete)
  values (v_name, v_message, v_ip, array_length(v_reasons, 1) is not null, v_reasons, v_password <> '')
  returning id into v_id;

  -- bcrypt. 글마다 솔트가 달라 같은 비밀번호라도 해시가 다르다.
  if v_password <> '' then
    insert into guestbook_delete_keys (entry_id, password_hash)
    values (v_id, extensions.crypt(v_password, extensions.gen_salt('bf', 10)));
  end if;

  return json_build_object(
    'ok', true,
    'held', array_length(v_reasons, 1) is not null,
    'reasons', to_jsonb(v_reasons)
  );
end;
$$;

-- Supabase 는 새 함수의 실행 권한을 anon·authenticated 에 자동으로 준다.
-- public 만 걷으면 남으므로 셋 다 걷고 필요한 것만 다시 준다.
revoke all on function submit_guestbook_entry(text, text, text, text[], text) from public, anon, authenticated;
grant execute on function submit_guestbook_entry(text, text, text, text[], text) to anon, authenticated;

-- 본인 삭제. 해시는 밖으로 나가지 않고 비교도 여기서 한다.
--
-- 시도 제한은 두 겹이다.
--   글마다: 5번 틀릴 때마다 잠근다. 15분에서 시작해 두 배씩, 최대 하루. 횟수는 줄지 않는다.
--   IP 마다: 1시간에 20번. anon 키로 이 함수를 직접 부르면 IP 를 속일 수 있지만 글마다 거는 잠금은 남는다.
-- 틀렸을 때 예외를 던지지 않는다. 던지면 방금 올린 횟수가 함께 취소된다.
create or replace function delete_guestbook_entry(
  p_id uuid,
  p_password text,
  p_ip_hash text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text := coalesce(p_ip_hash, '');
  v_key guestbook_delete_keys%rowtype;
  v_failed int;
begin
  delete from guestbook_delete_failures where created_at < now() - interval '1 day';
  if v_ip <> '' and (
    select count(*) from guestbook_delete_failures
    where ip_hash = v_ip and created_at > now() - interval '1 hour'
  ) >= 20 then
    return json_build_object('ok', false, 'reason', 'locked');
  end if;

  -- 행을 잠가 동시에 여러 번 넣어 보는 시도도 하나씩 센다.
  select * into v_key from guestbook_delete_keys where entry_id = p_id for update;
  if not found then
    return json_build_object('ok', false, 'reason', 'missing');
  end if;
  if v_key.locked_until > now() then
    return json_build_object('ok', false, 'reason', 'locked');
  end if;

  if v_key.password_hash = extensions.crypt(coalesce(p_password, ''), v_key.password_hash) then
    delete from guestbook_entries where id = p_id;
    return json_build_object('ok', true);
  end if;

  v_failed := v_key.failed_count + 1;
  update guestbook_delete_keys
  set failed_count = v_failed,
      locked_until = case
        when v_failed % 5 = 0 then
          now() + least(interval '15 minutes' * power(2, least(v_failed / 5 - 1, 10)), interval '1 day')
        else locked_until
      end
  where entry_id = p_id;
  if v_ip <> '' then
    insert into guestbook_delete_failures (ip_hash) values (v_ip);
  end if;
  return json_build_object('ok', false, 'reason', case when v_failed % 5 = 0 then 'locked' else 'wrong' end);
end;
$$;

revoke all on function delete_guestbook_entry(uuid, text, text) from public, anon, authenticated;
grant execute on function delete_guestbook_entry(uuid, text, text) to anon, authenticated;

commit;
