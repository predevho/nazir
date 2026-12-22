-- 넘버 하트 (사용자 확정 2026-12-22): 브라우저마다 곡당 하나, 집계는 관리자만.
-- 응원 쪽지의 제작팀 하트(0014)와는 별개다.
--
-- 새 코드를 배포하기 전에 적용한다. 배포 Supabase 대시보드 SQL Editor 에서 1회 실행. 재실행 안전.

begin;

create table if not exists number_hearts (
  song_id text not null,
  -- 방문자 쿠키의 해시. 방문 기록(visits)의 id 와 바로 이어지지 않게 서버가 해시해서 넘긴다.
  browser_hash text not null,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  primary key (song_id, browser_hash)
);
create index if not exists number_hearts_browser_idx on number_hearts (browser_hash);
create index if not exists number_hearts_ip_recent_idx on number_hearts (ip_hash, created_at);

-- 정책을 두지 않는다. 읽기도 쓰기도 아래 함수로만 한다.
alter table number_hearts enable row level security;
revoke all on number_hearts from public, anon, authenticated;

-- 이 브라우저가 켠 곡만 돌려준다. 개수는 알려주지 않는다.
create or replace function get_my_number_hearts(p_browser_hash text)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(array_agg(song_id), '{}') from number_hearts where browser_hash = p_browser_hash;
$$;

-- 원하는 상태로 맞춘다. 같은 요청이 두 번 와도 한 번만 센다.
create or replace function set_number_heart(
  p_song_id text,
  p_browser_hash text,
  p_on boolean,
  p_ip_hash text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ip text := coalesce(p_ip_hash, '');
begin
  if p_song_id is null or p_song_id !~ '^number-([1-9]|1[0-2])$'
     or p_browser_hash is null or char_length(p_browser_hash) <> 64 or p_on is null then
    return json_build_object('ok', false, 'reason', 'input');
  end if;

  if not p_on then
    delete from number_hearts where song_id = p_song_id and browser_hash = p_browser_hash;
    return json_build_object('ok', true);
  end if;

  -- 같은 와이파이에서 20명쯤이 12곡에 모두 누르는 정도까지 받는다.
  if v_ip <> '' and (
    select count(*) from number_hearts
    where ip_hash = v_ip and created_at > now() - interval '1 hour'
  ) >= 240 then
    return json_build_object('ok', false, 'reason', 'rate');
  end if;

  insert into number_hearts (song_id, browser_hash, ip_hash)
  values (p_song_id, p_browser_hash, v_ip)
  on conflict (song_id, browser_hash) do nothing;
  return json_build_object('ok', true);
end;
$$;

-- 곡별 집계. 관리자만.
create or replace function get_number_heart_counts()
returns table (song_id text, hearts bigint)
language sql
stable
security definer
set search_path = public
as $$
  select h.song_id, count(*) from number_hearts h group by h.song_id;
$$;

-- anon 에 자동으로 붙는 실행 권한까지 걷어야 집계가 정말 관리자 전용이 된다.
revoke all on function get_my_number_hearts(text) from public, anon, authenticated;
revoke all on function set_number_heart(text, text, boolean, text) from public, anon, authenticated;
revoke all on function get_number_heart_counts() from public, anon, authenticated;
grant execute on function get_my_number_hearts(text) to anon, authenticated;
grant execute on function set_number_heart(text, text, boolean, text) to anon, authenticated;
grant execute on function get_number_heart_counts() to authenticated;

commit;
