import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { GuestbookNote } from './GuestbookNote';

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('@/app/(site)/guestbook/actions', () => ({ toggleGuestbookHeart: vi.fn() }));

const note = (canSelfDelete: boolean) =>
  render(
    <GuestbookNote
      index={0}
      entry={{ id: 'e1', name: '가은', message: '응원', createdAt: '2026-12-22T00:00:00Z', isHearted: false, canSelfDelete }}
    />,
  );
afterEach(() => {
  vi.unstubAllGlobals();
  refresh.mockReset();
});

describe('본인 삭제', () => {
  it('비밀번호를 정하지 않은 글에는 삭제 버튼이 없다', () => {
    note(false);
    expect(screen.queryByRole('button', { name: /삭제/ })).toBeNull();
  });

  it('틀리면 알리고 칸을 비우며, 맞으면 목록을 새로 받는다', async () => {
    const answers = [{ ok: false, reason: 'wrong' }, { ok: true }];
    const fetch = vi.fn(async (_url: string, _init: RequestInit) => Response.json(answers.shift()));
    vi.stubGlobal('fetch', fetch);
    const user = userEvent.setup();
    note(true);
    await user.click(screen.getByRole('button', { name: '가은님의 글 삭제' }));
    const input = screen.getByLabelText('등록할 때 정한 비밀번호');
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveClass('font-mask');
    await user.type(input, 'nope');
    await user.click(screen.getByRole('button', { name: '글 지우기' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('맞지 않습니다');
    expect(input).toHaveValue('');
    expect(refresh).not.toHaveBeenCalled();
    await user.type(input, 'abcd');
    await user.click(screen.getByRole('button', { name: '글 지우기' }));
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledOnce());
    expect(JSON.parse(String(fetch.mock.calls[1][1].body))).toEqual({ id: 'e1', password: 'abcd' });
  });
});
