'use client';
import { useEffect, useRef, useState } from 'react';
import type { NumberSong } from '@/content/numbers';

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

/** 75.4 → `01:15` */
export function formatTime(seconds: number): string {
  const s = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * 시안 `넘버 소개`: 좌측 제목 + 한영 곡 목록, 우측 이미지 + 클립 플레이어.
 *
 * 아직 어느 메뉴에도 연결하지 않은 독립 컴포넌트다. 시안의 하트와 다운로드는 범위에서 빠졌다.
 *
 * 화면의 시간과 재생 상태는 버튼을 누른 순간이 아니라 audio 이벤트를 따른다.
 * 브라우저가 재생을 막거나 이어폰 버튼으로 멈춰도 화면이 실제 소리와 어긋나지 않는다.
 */
export function NumberIntro({ songs }: { songs: NumberSong[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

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

  if (!song) {
    return <p className="py-16 text-center font-heir text-[16px] text-ds-text/60">등록된 넘버가 없습니다.</p>;
  }

  const playable = Boolean(song.clipUrl) && !state.failed;
  const seekable = playable && state.duration > 0;
  const progress = seekable ? Math.min(100, (state.time / state.duration) * 100) : 0;

  const step = (delta: number) => setSelectedId(songs[(index + delta + songs.length) % songs.length].id);

  async function toggle() {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    try {
      await el.play();
    } catch (e) {
      // 재생이 시작되기 전에 멈추거나 곡을 바꾸면 AbortError 가 난다. 고장이 아니다.
      // 자동재생 차단(NotAllowedError)도 다시 누르면 되므로 버튼을 잠그지 않는다.
      if (audioRef.current === el && (e as Error)?.name === 'NotSupportedError') update({ failed: true });
    }
  }

  function seek(value: number) {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = value;
    update({ time: value });
  }

  const round =
    'tap-target flex shrink-0 items-center justify-center rounded-full bg-ds-key2 text-ds-key1 transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-35';

  return (
    <section
      className={`mx-auto max-w-content px-6 py-[clamp(48px,7vw,88px)] lg:py-[var(--number-g)] xl:px-8 ${fit} low:[--number-w:min(634px,calc((100svh-var(--number-top)-2*var(--number-g))*1.0773),calc(100vw-640px))]`}
    >
      <div className="grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(300px,1fr)_auto] lg:gap-x-8">
        <div>
          <h1 className="font-heir text-[clamp(30px,4vw,45px)] leading-[1.4] lg:text-[clamp(30px,5svh,45px)] lg:leading-[1.3] tracking-[-0.025em] text-ds-text">
            넘버 소개
          </h1>
          <p className="mt-3 font-desc text-[15px] font-extralight leading-[2] text-ds-text/80 lg:mt-1 lg:leading-[1.7]">
            창작 뮤지컬 &lt;나지르&gt;의 넘버를 소개합니다
          </p>
          <ol aria-label="넘버 목록" className="m-0 mt-10 list-none p-0 lg:mt-[var(--number-g)] low:!mt-2">
            {songs.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-current={i === index ? 'true' : undefined}
                  onClick={() => setSelectedId(s.id)}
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

        <div
          role="group"
          aria-label="넘버 플레이어"
          className="mx-auto w-full max-w-[634px] overflow-hidden rounded-lg lg:w-[var(--number-w)] low:flex low:!w-auto low:max-w-none low:self-start"
        >
          {/*
            받은 이미지(3:4)는 아래 30%에 제목·시간·하트·다운로드까지 플레이어 그림이 그려져 있다.
            그대로 두면 눌리지 않는 가짜 버튼이 진짜 버튼 위에 하나 더 보이므로, 악보 종이가
            끝나는 69.6% 지점까지만 보여준다. 파일은 자르지 않았다.
            아래 조작부 배경의 시작색 #242A2A 는 그 지점의 이미지 배경색이라 이음매가 보이지 않는다.
          */}
          {song.imageUrl ? (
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

            <div className="mx-auto mt-6 flex max-w-[496px] items-center gap-3 px-6 lg:mt-[var(--number-g)] lg:w-full font-heir text-[15px] leading-none text-ds-key2">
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
                className="h-[3px] min-w-0 flex-1 cursor-pointer appearance-none rounded-full disabled:cursor-not-allowed disabled:opacity-35 [&::-moz-range-thumb]:h-3 [&::-moz-range-thumb]:w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-ds-key2 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-ds-key2"
                style={{
                  background: `linear-gradient(to right, #DAC32D ${progress}%, rgba(218, 195, 45, 0.3) ${progress}%)`,
                }}
              />
              <span>{formatTime(state.duration)}</span>
            </div>

            <div className="mt-6 flex items-center justify-center gap-10 sm:gap-16 lg:mt-[var(--number-g)] low:!gap-5">
              <button
                type="button"
                aria-label="이전 곡"
                disabled={songs.length < 2}
                onClick={() => step(-1)}
                className={`${round} h-11 w-11`}
              >
                <Icon d="M6 5h3v14H6zM19 5v14L9 12z" />
              </button>
              <button
                type="button"
                aria-label={state.playing ? '일시정지' : '재생'}
                disabled={!playable}
                onClick={toggle}
                className={`${round} h-[60px] w-[60px] text-[28px] lg:h-14 lg:w-14`}
              >
                <Icon d={state.playing ? 'M7 5h3v14H7zM14 5h3v14h-3z' : 'M8 5v14l11-7z'} />
              </button>
              <button
                type="button"
                aria-label="다음 곡"
                disabled={songs.length < 2}
                onClick={() => step(1)}
                className={`${round} h-11 w-11`}
              >
                <Icon d="M15 5h3v14h-3zM5 5v14l10-7z" />
              </button>
            </div>

            <p role="status" className="mt-6 min-h-[1.6em] lg:mt-[calc(var(--number-g)/2)] px-6 text-center font-heir text-[13px] leading-[1.6] text-ds-text/60">
              {!song.clipUrl ? '음원이 아직 준비되지 않았습니다.' : state.failed ? '음원을 불러오지 못했습니다.' : ''}
            </p>
          </div>
        </div>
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
