import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  describe('목록 선택 시 모바일 플레이어 위치', () => {
    afterEach(() => vi.unstubAllGlobals());

    function setup(top: number, width = 390, height = 844, reduce = false) {
      const scroll = vi.fn();
      vi.stubGlobal('innerWidth', width);
      vi.stubGlobal('innerHeight', height);
      vi.stubGlobal('scrollBy', scroll);
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: reduce && query === '(prefers-reduced-motion: reduce)',
      }));
      render(<><header /><NumberIntro songs={songs} /></>);
      const player = screen.getByRole('group', { name: '넘버 플레이어' });
      const row = screen.getByRole('button', { name: '이전 곡' }).parentElement!;
      vi.spyOn(screen.getByRole('banner'), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, width, 56));
      vi.spyOn(player, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top - 460, width, 600));
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, top, width, 60));
      const buttons = within(screen.getByRole('list')).getAllByRole('button');
      return { scroll, buttons };
    }

    it('헤더에 1px 가려져도 같은 곡을 다시 누르면 이동하고 초점을 유지한다', () => {
      const { scroll, buttons } = setup(55);
      buttons[0].focus();
      fireEvent.click(buttons[0]);
      expect(scroll).toHaveBeenCalledWith({ top: -461, behavior: 'smooth' });
      expect(buttons[0]).toHaveFocus();
    });

    it.each([56, 784])('버튼 줄 전체가 보이면 이동하지 않는다 (y=%i)', (top) => {
      const { scroll, buttons } = setup(top);
      fireEvent.click(buttons[1]);
      expect(scroll).not.toHaveBeenCalled();
    });

    it('낮은 화면에서는 조작부를 우선하고 동작 줄이기 설정을 따른다', () => {
      const { scroll, buttons } = setup(-100, 844, 390, true);
      fireEvent.click(buttons[1]);
      expect(scroll).toHaveBeenCalledWith({ top: -414, behavior: 'instant' });
    });

    it.each([1024, 1366])('데스크톱 %i에서는 목록을 눌러도 이동하지 않는다', (width) => {
      const { scroll, buttons } = setup(-100, width);
      fireEvent.click(buttons[1]);
      expect(scroll).not.toHaveBeenCalled();
    });

    it('첫 진입과 플레이어 버튼 조작으로는 이동하지 않는다', async () => {
      const { scroll } = setup(-100);
      for (const name of ['일시정지', '재생', '다음 곡', '이전 곡']) {
        await userEvent.click(screen.getByRole('button', { name }));
      }
      expect(scroll).not.toHaveBeenCalled();
    });
  });

  it('제목과 소개 문구 다음에 플레이어, 곡 목록 순으로 DOM에 배치한다', () => {
    render(<NumberIntro songs={songs} />);
    const heading = screen.getByRole('heading', { name: '넘버 소개' });
    const intro = screen.getByText(/넘버를 소개합니다/);
    const player = screen.getByRole('group', { name: '넘버 플레이어' });
    const list = screen.getByRole('list', { name: '넘버 목록' });
    const order = [heading, intro, player, list];
    for (const [i, element] of order.slice(1).entries()) {
      expect(order[i].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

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
    await userEvent.click(screen.getByRole('button', { name: '일시정지' }));
    expect(audio().paused).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: '재생' }));
    expect(screen.getByRole('button', { name: '일시정지' })).toBeEnabled();
    expect(audio().paused).toBe(false);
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
    tick(30);
    const before = audio();
    await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
    expect(before.paused).toBe(true);
    expect(audio()).not.toBe(before);
    expect(slider()).toHaveAttribute('aria-valuetext', '00:00 / 00:00');
    // 돌아와도 이전 위치가 되살아나지 않는다
    await userEvent.click(screen.getByRole('button', { name: '이전 곡' }));
    expect(slider()).toHaveAttribute('aria-valuetext', '00:00 / 00:00');
  });

  it('화면을 떠나면 소리를 멈춘다', async () => {
    const { unmount } = render(<NumberIntro songs={songs} />);
    const el = audio();
    unmount();
    expect(el.paused).toBe(true);
  });

  describe('자동재생', () => {
    const pick = (n: number) => userEvent.click(screen.getByRole('button', { name: new RegExp(`^${n}\\. `) }));
    const plays = () => vi.mocked(window.HTMLMediaElement.prototype.play).mock.contexts as HTMLAudioElement[];

    it('들어오면 첫 곡을, 목록·이전·다음으로 옮기면 그 곡을 바로 재생한다', async () => {
      render(<NumberIntro songs={songs} />);
      expect(audio().paused).toBe(false);
      expect(audio().volume).toBeCloseTo(0.3);
      await pick(3);
      await userEvent.click(screen.getByRole('button', { name: '이전 곡' }));
      await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
      expect(plays().map((el) => el.getAttribute('src'))).toEqual(['/test/1.mp3', '/test/3.mp3', '/test/2.mp3', '/test/3.mp3']);
      // 떠난 곡은 모두 멈췄고 지금 곡만 소리가 난다
      expect(plays().map((el) => el.paused)).toEqual([true, true, true, false]);
    });

    it('다시 그리기 전에 여러 번 눌려도 누른 만큼 넘어가고 마지막 곡만 재생한다', () => {
      render(<NumberIntro songs={songs} />);
      const next = screen.getByRole('button', { name: '다음 곡' });
      act(() => {
        for (let i = 0; i < 5; i++) next.click();
      });
      expect(audio()).toHaveAttribute('src', '/test/3.mp3');
      expect(plays().filter((el) => !el.paused)).toEqual([audio()]);
    });

    it('손으로 멈추면 음량을 바꾸거나 다시 그려도 멈춘 채고, 끝나도 다음 곡으로 넘어가지 않는다', async () => {
      const { rerender } = render(<NumberIntro songs={songs} />);
      await userEvent.click(screen.getByRole('button', { name: '일시정지' }));
      fireEvent.change(screen.getByRole('slider', { name: '음량' }), { target: { value: '60' } });
      rerender(<NumberIntro songs={songs} />);
      expect(plays()).toHaveLength(1);
      expect(audio().paused).toBe(true);
      paused.set(audio(), true);
      fireEvent.ended(audio());
      expect(audio()).toHaveAttribute('src', '/test/1.mp3');
      expect(plays()).toHaveLength(1);
    });

    it('멈춘 곡을 목록에서 다시 누르면 이어서, 재생 중이면 그대로 둔다', async () => {
      render(<NumberIntro songs={songs} />);
      await pick(1);
      expect(plays()).toHaveLength(1);
      await userEvent.click(screen.getByRole('button', { name: '일시정지' }));
      await pick(1);
      expect(plays()).toHaveLength(2);
      expect(audio().paused).toBe(false);
    });

    it('소리가 없는 곡에서는 멈추고 다음 곡에서 다시 재생하며, 음소거는 이어진다', async () => {
      render(<NumberIntro songs={[song(1), song(2, { clipUrl: null, imageUrl: null, invite: 'moon' }), song(3)]} />);
      const first = audio();
      await userEvent.click(screen.getByRole('button', { name: '음소거' }));
      await pick(2);
      expect(first.paused).toBe(true);
      expect(audio()).toBeNull();
      await pick(3);
      expect(audio().paused).toBe(false);
      expect(audio().muted).toBe(true);
    });

    it('브라우저가 막으면 고장으로 보지 않고, 누르면 재생된다', async () => {
      vi.mocked(window.HTMLMediaElement.prototype.play).mockRejectedValueOnce(new DOMException('막힘', 'NotAllowedError'));
      render(<NumberIntro songs={songs} />);
      const button = await screen.findByRole('button', { name: '재생' });
      expect(button).toBeEnabled();
      expect(screen.queryByText('음원을 불러오지 못했습니다.')).toBeNull();
      await userEvent.click(button);
      expect(audio().paused).toBe(false);
    });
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

  it('다운로드는 없고, 저장할 곳이 없으면 하트도 없다', () => {
    const { container } = render(<NumberIntro songs={songs} />);
    expect(screen.queryByRole('button', { name: /하트|좋아요|다운로드/ })).not.toBeInTheDocument();
    expect(container.querySelector('a, [download], audio[controls]')).toBeNull();
  });

  it('음량은 30%로 시작하고 곡을 바꿔도 고른 값과 음소거가 이어진다', async () => {
    render(<NumberIntro songs={songs} />);
    const volume = () => screen.getByRole('slider', { name: '음량' }) as HTMLInputElement;
    const mute = () => screen.getByRole('button', { name: '음소거' });
    expect(volume().value).toBe('30');
    expect(audio().volume).toBeCloseTo(0.3);

    fireEvent.change(volume(), { target: { value: '65' } });
    await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
    expect(audio()).toHaveAttribute('src', '/test/2.mp3');
    expect(audio().volume).toBeCloseTo(0.65);

    await userEvent.click(mute());
    await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
    expect(audio().muted).toBe(true);
    expect(mute()).toHaveAttribute('aria-pressed', 'true');
    expect(volume().value).toBe('0');
    await userEvent.click(mute());
    expect(audio().muted).toBe(false);
    expect(volume().value).toBe('65');
  });

  it('음량을 0까지 내리면 음소거가 되고, 풀면 들리는 크기로 돌아온다', async () => {
    render(<NumberIntro songs={songs} />);
    fireEvent.change(screen.getByRole('slider', { name: '음량' }), { target: { value: '0' } });
    expect(audio().muted).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: '음소거' }));
    expect(audio().muted).toBe(false);
    expect(audio().volume).toBeCloseTo(0.3);
  });

  it('음량을 바꿀 수 없는 기기에서는 막대를 감추고 음소거만 남긴다', async () => {
    vi.spyOn(window.HTMLMediaElement.prototype, 'volume', 'get').mockReturnValue(1);
    render(<NumberIntro songs={songs} />);
    await waitFor(() => expect(screen.queryByRole('slider', { name: '음량' })).toBeNull());
    expect(screen.getByRole('button', { name: '음소거' })).toBeInTheDocument();
  });

  describe('공연 초대 카드', () => {
    const empty = { imageUrl: null, clipUrl: null };
    const invites = [song(1, { ...empty, invite: 'light' }), song(2, { ...empty, invite: 'moon' }), song(3)];

    it('자료가 없는 곡은 초대 문구를 보이고 재생에 쓰는 것을 감춘다', async () => {
      const { container } = render(<NumberIntro songs={invites} />);
      const player = within(screen.getByRole('group', { name: '넘버 플레이어' }));
      expect(player.getByText(/만나요!/)).toHaveTextContent('이 곡은 공연장에서 만나요!');
      expect(screen.queryByText(/준비되지 않았습니다|등록되지 않았습니다/)).toBeNull();
      expect(player.getAllByText('곡1')).toHaveLength(1);
      expect(screen.queryByRole('slider', { name: '음량' })).toBeNull();
      expect(screen.getByLabelText('재생 위치').parentElement).toHaveClass('invisible');
      expect(screen.queryByLabelText('재생')).toBeNull();
      expect(screen.getByLabelText('음소거')).toHaveClass('invisible');
      expect(container.querySelector('[data-motif]')).toHaveAttribute('data-motif', 'light');
      await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
      expect(container.querySelector('[data-motif]')).toHaveAttribute('data-motif', 'moon');
      await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
      expect(container.querySelector('[data-motif]')).toBeNull();
      expect(screen.getByLabelText('일시정지')).toBeEnabled();
      expect(screen.getByRole('slider', { name: '음량' })).toBeInTheDocument();
    });

    it.each([{ imageUrl: '/a.webp' }, { clipUrl: '/a.mp3' }])('자료 %o 가 생기면 일반 플레이어로 돌아간다', (over) => {
      const { container } = render(<NumberIntro songs={[song(1, { ...empty, invite: 'light', ...over })]} />);
      expect(container.querySelector('[data-motif]')).toBeNull();
      expect(screen.queryByText(/만나요!/)).toBeNull();
      expect(screen.getByLabelText(/^(재생|일시정지)$/)).toBeInTheDocument();
    });

    it('실제 곡에서는 5번과 6번만 초대 카드다', () => {
      expect(NUMBER_SONGS.filter((s) => s.invite).map((s) => [s.id, s.invite])).toEqual([
        ['number-5', 'light'],
        ['number-6', 'moon'],
      ]);
    });
  });

  describe('하트', () => {
    const heart = (n: number) => screen.getByRole('button', { name: `곡${n} 하트` });
    afterEach(() => vi.unstubAllGlobals());

    it('곡마다 따로 켜고 끄며 개수는 보이지 않는다', async () => {
      const calls = vi.fn(async (_url: string, init?: RequestInit) =>
        Response.json(init ? { ok: true } : { hearted: ['s2'] }),
      );
      vi.stubGlobal('fetch', calls);
      render(<NumberIntro songs={songs} heartsUrl="/h" />);
      expect(heart(1)).toBeDisabled();
      await waitFor(() => expect(heart(1)).toBeEnabled());

      await userEvent.click(heart(1));
      expect(heart(1)).toHaveAttribute('aria-pressed', 'true');
      expect(heart(1)).toHaveTextContent('');
      await userEvent.click(heart(1));
      expect(heart(1)).toHaveAttribute('aria-pressed', 'false');
      expect(calls.mock.calls.slice(1).map(([, init]) => JSON.parse(String(init!.body)))).toEqual([
        { songId: 's1', on: true },
        { songId: 's1', on: false },
      ]);
      await userEvent.click(screen.getByRole('button', { name: '다음 곡' }));
      expect(heart(2)).toHaveAttribute('aria-pressed', 'true');
    });

    it('저장하지 못하면 원래대로 돌리고 알린다', async () => {
      vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) =>
        init ? new Response(null, { status: 500 }) : Response.json({ hearted: [] }),
      );
      render(<NumberIntro songs={songs} heartsUrl="/h" />);
      await waitFor(() => expect(heart(1)).toBeEnabled());
      await userEvent.click(heart(1));
      expect(await screen.findByText('하트를 처리하지 못했습니다.')).toBeInTheDocument();
      expect(heart(1)).toHaveAttribute('aria-pressed', 'false');
    });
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
