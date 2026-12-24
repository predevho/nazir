-- 넘버 소개를 관리자에서 고치기: 곡 제목 · 이미지 · 하이라이트 음원
--
-- 곡은 12개로 고정한다. 하트(0016)가 곡 id(number-1 ~ number-12)에 묶여 있어 추가·삭제는 받지 않는다.
-- 이 파일을 적용하기 전에는 코드에 적힌 곡 목록(content/numbers.ts)이 그대로 나온다.
-- 코드보다 먼저 적용해도, 나중에 적용해도 공개 화면은 달라지지 않는다.
--
-- 배포 Supabase 대시보드 SQL Editor 에서 1회 실행. 재실행해도 이미 고친 값은 덮어쓰지 않는다.

begin;

create table if not exists number_songs (
  id text primary key check (id ~ '^number-([1-9]|1[0-2])$'),
  title_ko text not null,
  title_en text not null default '',
  image_url text,
  -- 공개 버킷 `numbers` 안의 파일 이름. 비면 음원 없음.
  clip_path text,
  sort_order int not null default 0,
  updated_at timestamptz default now()
);

alter table number_songs enable row level security;

drop policy if exists "public read" on number_songs;
drop policy if exists "auth write" on number_songs;
create policy "public read" on number_songs for select using (true);
create policy "auth write" on number_songs for all to authenticated using (true) with check (true);

insert into number_songs (id, title_ko, title_en, image_url, clip_path, sort_order) values
  ('number-1',  '나지르 선서',         'The Nazir Pledge',        '/images/number-1.webp',  '01.mp3', 0),
  ('number-2',  '찬란하게 빛날거야',   'Shining Tomorrow',        '/images/number-2.webp',  '02.mp3', 1),
  ('number-3',  '꿈쟁이',              'Dreamer',                 '/images/number-3.webp',  '03.mp3', 2),
  ('number-4',  '한 번뿐인 인생',      'Live It Up',              '/images/number-4.webp',  '04.mp3', 3),
  ('number-5',  '주님 말씀하시면',     'If the Lord tells me so', null,                     null,     4),
  ('number-6',  '어두운 밤',           'A Night Without You',     null,                     null,     5),
  ('number-7',  '그를 위한 기도',      'Lord, Be with Him',       '/images/number-7.webp',  '07.mp3', 6),
  ('number-8',  '똑같은 하루',         'Just Another Day',        '/images/number-8.webp',  '08.mp3', 7),
  ('number-9',  '검은 목소리',         'The Dark Whispers',       '/images/number-9.webp',  '09.mp3', 8),
  ('number-10', '내 삶에 찾아온 노래', 'More Than a Song',        '/images/number-10.webp', '10.mp3', 9),
  ('number-11', '기회가 있다면',       'Is It Too Late?',         '/images/number-11.webp', '11.mp3', 10),
  ('number-12', '한 걸음 한 걸음',     'Walk with You',           '/images/number-12.webp', '12.mp3', 11)
on conflict (id) do nothing;

-- 음원 버킷은 이미 있다. 관리자가 올리고 바꾸고 지울 수 있게 한다(images 버킷의 0001·0003 과 같은 규칙).
-- 같은 이름으로 다시 올리려면(upsert) 조회 권한도 있어야 한다. 방문자는 공개 주소로 듣기만 한다.
insert into storage.buckets (id, name, public) values ('numbers', 'numbers', true) on conflict (id) do nothing;

drop policy if exists "auth read numbers" on storage.objects;
drop policy if exists "auth write numbers" on storage.objects;
drop policy if exists "auth update numbers" on storage.objects;
drop policy if exists "auth delete numbers" on storage.objects;
create policy "auth read numbers"   on storage.objects for select to authenticated using (bucket_id = 'numbers');
create policy "auth write numbers"  on storage.objects for insert to authenticated with check (bucket_id = 'numbers');
create policy "auth update numbers" on storage.objects for update to authenticated using (bucket_id = 'numbers') with check (bucket_id = 'numbers');
create policy "auth delete numbers" on storage.objects for delete to authenticated using (bucket_id = 'numbers');

commit;
