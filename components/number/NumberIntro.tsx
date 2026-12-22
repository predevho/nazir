'use client';
import { useEffect, useRef, useState } from 'react';
import { HeartIcon } from '@/components/guestbook/HeartIcon';
import type { NumberSong } from '@/content/numbers';
import { InviteArt } from './InviteArt';
import { useSongHearts } from './useSongHearts';

type Playback = { clip: string; time: number; duration: number; playing: boolean; failed: boolean };

const idle = (clip: string): Playback => ({ clip, time: 0, duration: 0, playing: false, failed: false });

/**
 * lg(1024)부터는 목록과 플레이어 전체가 창 높이에 들어오게 맞춘다. 휴대폰·태블릿은 그대로 쌓인다.
 *
 * --number-top  이 화면 위에 이미 쓰인 높이. 기본은 헤더(56, xl 80)이고, 위에 다른 것을 얹는
 *               쪽이 --number-extra 로 더한다.
 * --number-g    조작부와 위아래 여백의 단위. 창 높이를 따라 10~24px.
 * --number-w    이미지 폭. 남은 높이에서 비율(1268:1177)로 구한다. 152px 는 조작부에서 여백을
 *               뺀 높이(제목 58 + 막대 15 + 버튼 56 + 안내 21, 반올림 여유 2)다.
 *
 * 높이 680 이하에서 이대로 쌓으면 이미지가 270px 까지 줄어 손글씨를 읽을 수 없다. 그때만
 * 조작부를 이미지 오른쪽에 세워 이미지를 크게 둔다. 목록도 행을 조금 좁혀 아래 64px 을 비운다
 * (제목 묶음 76 + 목록 위 8 + 64 = 148). 왼쪽 아래 모서리에 뜨는 버튼이 마지막 곡을 가리지 않는다.
 */
const fit = [
  '[--number-top:calc(56px+var(--number-extra,0px))] xl:[--number-top:calc(80px+var(--number-extra,0px))]',
  '[--number-g:clamp(10px,2.3svh,24px)]',
  '[--number-w:min(634px,calc((100svh-var(--number-top)-6*var(--number-g)-152px)*1.0773))]',
].join(' ');

/** 처음 음량. 0까지 내렸다가 음소거를 풀 때도 이 값으로 돌아온다. */
const START_VOLUME = 0.3;

const thumb =
  '[&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ds-key2 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-ds-key2';

/** 75.4 → `01:15` */
export function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * 시안 `넘버 소개`: 좌측 제목 + 한영 곡 목록, 우측 이미지 + 클립 플레이어.
 *
 * 상단 메뉴 `넘버 소개`(/numbers)가 쓴다. 시안의 다운로드 자리에는 음량을 둔다.
 * 하트는 저장할 곳(heartsUrl)을 받았을 때만 나온다. 개수는 화면에 보이지 않는다.
 *
 * 화면의 시간과 재생 상태는 버튼을 누른 순간이 아니라 audio 이벤트를 따른다.
 * 브라우저가 재생을 막거나 이어폰 버튼으로 멈춰도 화면이 실제 소리와 어긋나지 않는다.
 */
export function NumberIntro({ songs, heartsUrl }: { songs: NumberSong[]; heartsUrl?: string }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const [sound, setSound] = useState({ level: START_VOLUME, muted: false });
  // 아이폰은 웹에서 음량을 바꿀 수 없다. 움직여도 소용없는 막대는 감추고 음소거만 남긴다.
  const [volumeLocked, setVolumeLocked] = useState(false);
  const hearts = useSongHearts(heartsUrl);

  const index = Math.max(0, songs.findIndex((s) => s.id === selectedId));
  const song: NumberSong | undefined = songs[index];

  // 어느 클립의 상태인지 함께 들고 있다가, 곡이 바뀌면 그리는 중에 바로 비운다.
  // effect 로 비우면 새 곡 제목 옆에 이전 곡의 시간이 한 번 그려진다.
  const clip = `${song?.id}|${song?.clipUrl}`;
  const [state, setState] = useState<Playback>(() => idle(clip));
  if (state.clip !== clip) setState(idle(clip));
  // 이미 떠난 곡이 뒤늦게 보내는 소식은 버린다.
  const update = (patch: Partial<Playback>) => setState((p) => (p.clip === clip ? { ...p, ...patch } : p));

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    // 서버가 그린 audio 는 이벤트를 붙이기 전에 이미 읽혔을 수 있다.
    if (el.error) update({ failed: true });
    else if (Number.isFinite(el.duration)) update({ duration: el.duration });
    // 곡을 바꾸거나 화면을 떠나면 소리를 멈춘다.
    return () => el.pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);

  // 곡이 바뀌면 audio 가 새로 만들어지므로 고른 음량을 다시 넣는다.
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = sound.level;
    el.muted = sound.muted;
    // 기기에 따라 넣은 값이 잠시 뒤에 되돌아가므로 한 박자 늦게 확인한다.
    const timer = setTimeout(() => setVolumeLocked(Math.abs(el.volume - sound.level) > 0.01));
    return () => clearTimeout(timer);
  }, [clip, sound]);

  async function play() {
    const el = audioRef.current;
    if (!el) return;
    try {
      await el.play();
    } catch (e) {
      // 재생이 시작되기 전에 멈추거나 곡을 바꾸면 AbortError 가 난다. 고장이 아니다.
      // 브라우저가 자동재생을 막아도(NotAllowedError) 버튼을 누르면 되므로 잠그지 않는다.
      if (audioRef.current === el && (e as Error)?.name === 'NotSupportedError') update({ failed: true });
    }
  }

  // 화면에 들어오거나 곡이 바뀌면 바로 재생한다(12/22 확정). 음량을 넣은 뒤라 처음부터 고른 크기로 들린다.
  // 곡이 바뀔 때만 돌기 때문에 손으로 멈춘 곡이나 끝난 곡을 다시 틀지 않는다.
  useEffect(() => {
    void play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip]);

  if (!song) {
    return <p className="py-16 text-center font-heir text-[16px] text-ds-text/60">등록된 넘버가 없습니다.</p>;
  }

  const playable = Boolean(song.clipUrl) && !state.failed;
  const seekable = playable && state.duration > 0;
  const progress = seekable ? Math.min(100, (state.time / state.duration) * 100) : 0;

  // 화면에 그려진 곡이 아니라 직전에 고른 곡에서 센다. 다시 그리기 전에 여러 번 눌려도 누른 만큼 움직인다.
  const step = (delta: number) =>
    setSelectedId((id) => {
      const from = Math.max(0, songs.findIndex((s) => s.id === id));
      return songs[(from + delta + songs.length) % songs.length].id;
    });

  /** 이미 고른 곡을 목록에서 다시 누르면 멈춰 있을 때만 이어서 재생한다. */
  function select(id: string) {
    if (id !== song?.id) setSelectedId(id);
    else if (audioRef.current?.paused) void play();

    // 목록에서 누른 순간의 위치만 본다. 버튼 조작과 첫 재생에는 스크롤하지 않는다.
    if (window.innerWidth >= 1024 || !playerRef.current || !controlsRef.current) return;
    const headerBottom = document.querySelector('header')?.getBoundingClientRect().bottom ?? 0;
    const controls = controlsRef.current.getBoundingClientRect();
    if (controls.top >= headerBottom && controls.bottom <= window.innerHeight) return;

    const playerTop = playerRef.current.getBoundingClientRect().top;
    // 낮은 가로 화면에서는 카드 상단보다 버튼 아래 16px 여백을 우선한다.
    const offset = Math.max(playerTop - headerBottom, controls.bottom + 16 - window.innerHeight);
    window.scrollBy({
      top: offset,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  }

  function toggle() {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    void play();
  }

  function seek(value: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = value;
    update({ time: value });
  }

  const volume = sound.muted ? 0 : sound.level;
  const isHearted = hearts.hearted?.has(song.id) ?? false;
  // 이미지도 소리도 없는 곡은 초대 카드로 보인다. 자료가 하나라도 생기면 플레이어로 돌아간다.
  const invite = !song.imageUrl && !song.clipUrl ? song.invite : undefined;
  const notice = !song.clipUrl && !invite
    ? '음원이 아직 준비되지 않았습니다.'
    : state.failed
      ? '음원을 불러오지 못했습니다.'
      : hearts.failed
        ? '하트를 처리하지 못했습니다.'
        : '';

  const bare =
    'tap-target flex h-6 w-6 shrink-0 items-center justify-center text-[24px] text-ds-key2 transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35';
  const round =
    'tap-target flex shrink-0 items-center justify-center rounded-full bg-ds-key2 text-ds-key1 transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35';

  const heart = (
    <button
      type="button"
      aria-label={`${song.titleKo} 하트`}
      aria-pressed={isHearted}
      disabled={!hearts.hearted}
      onClick={() => hearts.toggle(song.id)}
      className={`${bare} ${invite ? '!h-8 !w-8' : ''}`}
    >
      <HeartIcon className="h-full w-full" filled={isHearted} />
    </button>
  );

  return (
    <section
      className={`mx-auto max-w-content px-6 py-[clamp(48px,7vw,88px)] lg:py-[var(--number-g)] xl:px-8 ${fit} low:[--number-w:min(634px,calc((100svh-var(--number-top)-2*var(--number-g))*1.0773),calc(100vw-640px))]`}
    >
      <div className="grid grid-cols-1 gap-y-6 lg:grid-cols-[minmax(300px,1fr)_auto] lg:grid-rows-[auto_1fr] lg:gap-x-8 lg:gap-y-0">
        <div>
          <h1 className="font-heir text-[clamp(30px,4vw,45px)] leading-[1.4] lg:text-[clamp(30px,5svh,45px)] lg:leading-[1.3] tracking-[-0.025em] text-ds-text">
            넘버 소개
          </h1>
          <p className="mt-3 font-desc text-[15px] font-extralight leading-[2] text-ds-text/80 lg:mt-1 lg:leading-[1.7]">
            창작 뮤지컬 &lt;나지르&gt;의 넘버를 소개합니다
          </p>
        </div>

        <div
          ref={playerRef}
          role="group"
          aria-label="넘버 플레이어"
          className="mx-auto w-full max-w-[634px] overflow-hidden rounded-lg lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:w-[var(--number-w)] low:flex low:!w-auto low:max-w-none low:self-start"
        >
          {/*
            받은 이미지(3:4)는 아래 30%에 제목·시간·하트·다운로드까지 플레이어 그림이 그려져 있다.
            그대로 두면 눌리지 않는 가짜 버튼이 진짜 버튼 위에 하나 더 보이므로, 악보 종이가
            끝나는 69.6% 지점까지만 보여준다. 파일은 자르지 않았다.
            아래 조작부 배경의 시작색 #242A2A 는 그 지점의 이미지 배경색이라 이음매가 보이지 않는다.
          */}
          {invite ? (
            <div className="relative aspect-[1268/1177] w-full bg-gradient-to-b from-[#101215] to-[#242A2A] [container-type:inline-size] lg:w-[var(--number-w)] lg:shrink-0 low:self-start">
              <InviteArt motif={invite} />
              {/* 글자 크기는 카드 폭을 따른다. 그림의 음표·안개 아래, 장식 별 위의 빈자리다. */}
              <p className="absolute inset-x-0 top-[61%] break-keep text-center font-heir text-[7.4cqw] leading-[1.45] tracking-[-0.02em] text-ds-text">
                이 곡은 <br />
                <span className="text-ds-key2">공연장</span>에서 만나요!
              </p>
            </div>
          ) : song.imageUrl ? (
            <img
              src={song.imageUrl}
              alt={`${song.titleKo} 이미지`}
              className="block aspect-[1268/1177] w-full object-cover object-top lg:w-[var(--number-w)] lg:shrink-0 low:self-start"
            />
          ) : (
            <div className="flex aspect-[1268/1177] w-full lg:w-[var(--number-w)] lg:shrink-0 low:self-start items-center justify-center bg-ds-panel px-6 text-center font-heir text-[15px] leading-[2] text-ds-text/50">
              이미지가 아직 등록되지 않았습니다.
            </div>
          )}

          <div className="bg-gradient-to-b from-[#242A2A] to-ds-panel pb-10 pt-6 lg:pb-[calc(var(--number-g)/2)] lg:pt-[var(--number-g)] low:flex low:w-[240px] low:shrink-0 low:flex-col low:justify-center">
            <div aria-live="polite" className="px-6 text-center text-ds-key2">
              <p className="font-heir text-[22px] font-bold leading-[1.4]">{song.titleKo}</p>
              <p lang="en" className="mt-1 font-heir text-[16px] leading-[1.4]">
                {song.titleEn}
              </p>
            </div>

            {song.clipUrl && (
              <audio
                key={clip}
                ref={audioRef}
                src={song.clipUrl}
                preload="metadata"
                onLoadedMetadata={(e) => update({ duration: finite(e.currentTarget.duration) })}
                onDurationChange={(e) => update({ duration: finite(e.currentTarget.duration) })}
                onTimeUpdate={(e) => update({ time: e.currentTarget.currentTime })}
                onPlay={() => update({ playing: true })}
                onPause={() => update({ playing: false })}
                onEnded={() => update({ playing: false })}
                onError={() => update({ failed: true, playing: false })}
              />
            )}

            {/*
              초대 카드에서는 재생에 쓰는 것(시간·막대·재생·음량)을 감춘다. 자리는 그대로 남겨
              카드 높이와 이전·다음의 위치가 다른 곡과 같다. 넘겨 볼 때 버튼이 움직이지 않는다.
              하트는 비게 된 재생 버튼 자리로 온다.
            */}
            <div className={`${invite ? 'invisible' : ''} mx-auto mt-6 flex max-w-[496px] items-center gap-3 px-4 sm:px-6 lg:mt-[var(--number-g)] lg:w-full low:!px-3 font-heir text-[15px] leading-none text-ds-key2`}>
              <span>{formatTime(state.time)}</span>
              <input
                type="range"
                aria-label="재생 위치"
                aria-valuetext={`${formatTime(state.time)} / ${formatTime(state.duration)}`}
                min={0}
                max={seekable ? state.duration : 1}
                step="any"
                value={seekable ? Math.min(state.time, state.duration) : 0}
                disabled={!seekable}
                onChange={(e) => seek(Number(e.target.value))}
                onKeyDown={(e) => {
                  // step="any" 는 키보드 이동 폭이 브라우저마다 달라 5초로 고정한다.
                  const delta = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5 }[e.key];
                  if (!delta || !seekable) return;
                  e.preventDefault();
                  seek(Math.min(state.duration, Math.max(0, state.time + delta)));
                }}
                className={`h-[3px] min-w-0 flex-1 cursor-pointer appearance-none rounded-full disabled:cursor-not-allowed disabled:opacity-35 ${thumb}`}
                style={{
                  background: `linear-gradient(to right, #DAC32D ${progress}%, rgba(218, 195, 45, 0.3) ${progress}%)`,
                }}
              />
              <span>{formatTime(state.duration)}</span>
            </div>

            <div
              ref={controlsRef}
              className="mx-auto mt-6 flex max-w-[496px] items-center justify-between px-4 sm:px-6 lg:mt-[var(--number-g)] lg:w-full low:!px-3"
            >
              {invite || !heartsUrl ? <span aria-hidden className="w-6 shrink-0" /> : heart}
              <button
                type="button"
                aria-label="이전 곡"
                disabled={songs.length < 2}
                onClick={() => step(-1)}
                className={`${round} h-11 w-11 low:h-10 low:w-10`}
              >
                <Icon d="M6 5h3v14H6zM19 5v14L9 12z" />
              </button>
              {invite ? (
                <span className="flex h-[60px] w-[60px] shrink-0 items-center justify-center lg:h-14 lg:w-14 low:!h-12 low:!w-12">
                  {heartsUrl && heart}
                </span>
              ) : (
                <button
                  type="button"
                  aria-label={state.playing ? '일시정지' : '재생'}
                  disabled={!playable}
                  onClick={toggle}
                  className={`${round} h-[60px] w-[60px] text-[28px] lg:h-14 lg:w-14 low:!h-12 low:!w-12`}
                >
                  <Icon d={state.playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'} />
                </button>
              )}
              <button
                type="button"
                aria-label="다음 곡"
                disabled={songs.length < 2}
                onClick={() => step(1)}
                className={`${round} h-11 w-11 low:h-10 low:w-10`}
              >
                <Icon d="M15 5h3v14h-3zM5 5v14l10-7z" />
              </button>
              <button
                type="button"
                aria-label="음소거"
                aria-pressed={sound.muted}
                onClick={() => setSound((s) => ({ ...s, muted: !s.muted }))}
                className={`${bare} ${invite ? 'invisible' : ''}`}
              >
                <Icon
                  d={`M3 9v6h4l5 5V4L7 9z${
                    sound.muted
                      ? 'M21 9.4 19.6 8 17.5 10.1 15.4 8 14 9.4 16.1 11.5 14 13.6 15.4 15 17.5 12.9 19.6 15 21 13.6 18.9 11.5z'
                      : 'M14 8v8a4.5 4.5 0 0 0 0-8zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z'
                  }`}
                />
              </button>
            </div>

            {/* 음량 막대는 음량 버튼 바로 아래에 둔다. 비어 있던 안내 줄을 같이 써서 높이가 늘지 않는다. */}
            <div className="mx-auto mt-4 flex max-w-[496px] items-center gap-3 px-4 sm:px-6 lg:mt-[calc(var(--number-g)/2)] lg:w-full low:!px-3">
              <p role="status" className="min-h-[21px] min-w-0 flex-1 break-keep font-heir text-[13px] leading-[1.6] text-ds-text/60">
                {notice}
              </p>
              {!volumeLocked && !invite && (
                <input
                  type="range"
                  aria-label="음량"
                  aria-valuetext={`${Math.round(volume * 100)}%`}
                  min={0}
                  max={100}
                  value={Math.round(volume * 100)}
                  onChange={(e) => {
                    const level = Number(e.target.value) / 100;
                    setSound(level > 0 ? { level, muted: false } : { level: START_VOLUME, muted: true });
                  }}
                  className={`h-[21px] w-[88px] shrink-0 cursor-pointer appearance-none bg-transparent low:w-[72px] ${thumb}`}
                  style={{
                    // 눌리는 높이는 21px, 보이는 선은 3px.
                    background: `linear-gradient(to right, #DAC32D ${volume * 100}%, rgba(218, 195, 45, 0.3) ${volume * 100}%) center / 100% 3px no-repeat`,
                  }}
                />
              )}
            </div>
          </div>
        </div>

        <ol aria-label="넘버 목록" className="m-0 list-none p-0 lg:col-start-1 lg:row-start-2 lg:mt-[var(--number-g)] lg:self-start low:!mt-2">
          {songs.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                aria-current={i === index ? 'true' : undefined}
                onClick={() => select(s.id)}
                className={`min-h-[44px] w-full py-1 text-left font-desc text-[16px] font-extralight leading-[1.6] transition-colors lg:min-h-[clamp(28px,calc((100svh-var(--number-top)-3*var(--number-g)-92px)/12),36px)] lg:py-0 low:!min-h-[clamp(26px,calc((100svh-var(--number-top)-var(--number-g)-148px)/12),36px)] ${
                  i === index ? 'text-ds-key2' : 'text-ds-text/80 hover:text-ds-text'
                }`}
              >
                {i + 1}. {s.titleKo} – <span lang="en">{s.titleEn}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/** 길이를 아직 모르거나(NaN) 끝이 없는 스트림(Infinity)이면 탐색할 수 없으므로 0으로 둔다. */
function finite(n: number): number {
  return Number.isFinite(n) ? n : 0;
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden focusable="false" className="h-[1em] w-[1em]" fill="currentColor">
      <path d={d} />
    </svg>
  );
}
