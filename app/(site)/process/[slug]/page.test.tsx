import { describe, it, expect, vi } from 'vitest';
import MovedProcessPage from './page';
import Process from '../page';

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  permanentRedirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

const open = (slug: string) => MovedProcessPage({ params: Promise.resolve({ slug }) });

describe('옮긴 제작 과정의 예전 주소', () => {
  it('새 자리로 보낸다', async () => {
    expect(() => Process()).toThrow('REDIRECT /join/schedule');
    await expect(open('schedule')).rejects.toThrow('REDIRECT /join/schedule');
    await expect(open('budget')).rejects.toThrow('REDIRECT /join/budget');
  });

  it('없던 주소는 그대로 404 다', async () => {
    await expect(open('support')).rejects.toThrow('NEXT_NOT_FOUND');
  });
});
