import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { existsSync } from 'node:fs';
import userEvent from '@testing-library/user-event';
import { NumberIntro, formatTime } from './NumberIntro';
import { NUMBER_SONGS, type NumberSong } from '@/content/numbers';

const song = (n: number, over: Partial<NumberSong> = {}): NumberSong => ({
  id: `s${n}`,
  titleKo: `곡${n}`,
  titleEn: `Song ${n}`,
  imageUrl: `/test/${n}.webp`,
  clipUrl: `/test/${n}.mp3`,
  ...over,
});
const songs = [song(1), song(2), song(3)];

/** jsdom 은 소리를 재생하지 않는다. 실제 브라우저처럼 상태를 바꾸고 이벤트를 흘린다. */
let paused: WeakMap<HTMLMediaElement, boolean>;
beforeEach(() => {
  paused = new WeakMap();
  const proto = window.HTMLMediaElement.prototype;
  vi.spyOn(proto, 'paused', 'get').mockImplementation(function (this: HTMLMediaElement) {
    return paused.get(this) ?? true;
  });
  vi.spyOn(proto, 'play').mockImplementation(async function (this: HTMLMediaElement) {
    paused.set(this, false);
    fireEvent.play(this);
  });
  vi.spyOn(proto, 'pause').mockImplementation(function (this: HTMLMediaElement) {
    if (paused.get(this) ?? true) return;
    paused.set(this, true);
    fireEvent.pause(this);
  });
});
afterEach(() => vi.restoreAllMocks());

const audio = () => document.querySelector('audio')!;
const slider = () => screen.getByRole('slider', { name: '재생 위치' }) as HTMLInputElement;
const load = (duration: number) => {
  Object.defineProperty(audio(), 'duration', { value: duration, configurable: true });
  fireEvent.loadedMetadata(audio());
};
const tick = (time: number) => {
  audio().currentTime = time;
  fireEvent.timeUpdate(audio());
};

describe('NumberIntro', () => {
  it('곡 목록을 한글과 영어로 보여주고 첫 곡을 고른 채 시작한다', () => {
    render(<NumberIntro songs={songs} />);
    const items = within(screen.getByRole('list', { name: '넘버 목록' })).getAllByRole('button');
    expect(items.map((b) => b.textContent)).toEqual(['1. 곡1 – Song 1', '2. 곡2 – Song 2', '3. 곡3 – Song 3']);
    expect(items[0]).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('img', { name: '곡1 이미지' })).toHaveAttribute('src', '/test/1.webp');
  });

  it('목록에서 고르면 이미지와 클립이 함께 바뀐다', async () => {
    render(<NumberIntro songs={songs} />);
    await userEvent.click(screen.getByRole('button', { name: /곡3/ }));
    expect(screen.getByRole('img', { name: '곡3 이미지' })).toBeInTheDocument();
    expect(audio()).toHaveAttribute('src', '/test/3.mp3');
  });

  it('이전·다음은 끝에서 반대쪽으로 이어진다', async () => {
    render(<NumberIntro songs={songs} />);
    await userEvent.click(screen.getByRole('button', { name: '이전 곡' }));
    expect(screen.getByRole('button', { name: /곡3/ })).toHaveAttribute('aria-current', 'true');
    await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
    expect(screen.getByRole('button', { name: /곡1/ })).toHaveAttribute('aria-current', 'true');
  });

  it('재생과 일시정지를 오간다', async () => {
    render(<NumberIntro songs={songs} />);
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    await userEvent.click(screen.getByRole('button', { name: '일시정지' }));
    expect(screen.getByRole('button', { name: '재생' })).toBeEnabled();
    expect(audio().paused).toBe(true);
  });

  it('진행바는 클립의 실제 시간과 길이를 따른다', () => {
    render(<NumberIntro songs={songs} />);
    expect(slider()).toBeDisabled();
    load(75);
    tick(30);
    expect(slider()).toBeEnabled();
    expect(slider().max).toBe('75');
    expect(slider().value).toBe('30');
    expect(slider()).toHaveAttribute('aria-valuetext', '00:30 / 01:15');
  });

  it('진행바를 옮기면 클립 위치도 옮겨진다', () => {
    render(<NumberIntro songs={songs} />);
    load(75);
    fireEvent.change(slider(), { target: { value: '50' } });
    expect(audio().currentTime).toBe(50);
    fireEvent.keyDown(slider(), { key: 'ArrowRight' });
    expect(audio().currentTime).toBe(55);
    for (let i = 0; i < 6; i++) fireEvent.keyDown(slider(), { key: 'ArrowRight' });
    expect(audio().currentTime).toBe(75);
  });

  it('곡을 바꾸면 이전 소리를 멈추고 시간을 처음으로 되돌린다', async () => {
    render(<NumberIntro songs={songs} />);
    load(75);
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    tick(30);
    const before = audio();
    await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
    expect(before.paused).toBe(true);
    expect(audio()).not.toBe(before);
    expect(screen.getByRole('button', { name: '재생' })).toBeInTheDocument();
    expect(slider()).toHaveAttribute('aria-valuetext', '00:00 / 00:00');
    // 돌아와도 이전 위치가 되살아나지 않는다
    await userEvent.click(screen.getByRole('button', { name: '이전 곡' }));
    expect(slider()).toHaveAttribute('aria-valuetext', '00:00 / 00:00');
  });

  it('화면을 떠나면 소리를 멈춘다', async () => {
    const { unmount } = render(<NumberIntro songs={songs} />);
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    const el = audio();
    unmount();
    expect(el.paused).toBe(true);
  });

  it('클립이 없으면 재생과 탐색을 막지만 곡은 넘길 수 있다', () => {
    render(<NumberIntro songs={[song(1, { clipUrl: null, imageUrl: null }), song(2)]} />);
    expect(audio()).toBeNull();
    expect(screen.getByRole('button', { name: '재생' })).toBeDisabled();
    expect(slider()).toBeDisabled();
    expect(screen.getByRole('button', { name: '다음 곡' })).toBeEnabled();
    expect(screen.getByText('음원이 아직 준비되지 않았습니다.')).toBeInTheDocument();
    expect(screen.getByText('이미지가 아직 등록되지 않았습니다.')).toBeInTheDocument();
  });

  it('클립을 못 읽으면 알리고 재생을 막는다', () => {
    render(<NumberIntro songs={songs} />);
    act(() => void fireEvent.error(audio()));
    expect(screen.getByRole('button', { name: '재생' })).toBeDisabled();
    expect(screen.getByText('음원을 불러오지 못했습니다.')).toBeInTheDocument();
  });

  it('하트와 다운로드는 없다', () => {
    const { container } = render(<NumberIntro songs={songs} />);
    expect(screen.queryByRole('button', { name: /하트|좋아요|다운로드/ })).not.toBeInTheDocument();
    expect(container.querySelector('a, [download], audio[controls]')).toBeNull();
  });

  it('곡이 하나도 없어도 깨지지 않는다', () => {
    render(<NumberIntro songs={[]} />);
    expect(screen.getByText('등록된 넘버가 없습니다.')).toBeInTheDocument();
  });
});

describe('NUMBER_SONGS', () => {
  it('시안의 12곡이고, 받지 않은 5·6번 이미지와 음원은 비어 있다', () => {
    expect(NUMBER_SONGS).toHaveLength(12);
    expect(NUMBER_SONGS.at(-1)).toMatchObject({ titleKo: '한 걸음 한 걸음', titleEn: 'Walk with You' });
    expect(NUMBER_SONGS.every((s) => s.clipUrl === null)).toBe(true);
    const missing = NUMBER_SONGS.filter((s) => !s.imageUrl).map((s) => s.titleKo);
    expect(missing).toEqual(['주님 말씀하시면', '어두운 밤']);
  });

  it('연결한 이미지 파일이 실제로 있다', () => {
    for (const s of NUMBER_SONGS) if (s.imageUrl) expect(existsSync(`public${s.imageUrl}`), s.titleKo).toBe(true);
  });
});

describe('formatTime', () => {
  it.each([[0, '00:00'], [75.9, '01:15'], [NaN, '00:00'], [Infinity, '00:00']])('%s → %s', (n, out) => {
    expect(formatTime(n)).toBe(out);
  });
});
