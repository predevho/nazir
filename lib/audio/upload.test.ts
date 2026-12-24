import { expect, it } from 'vitest';
import { checkClip, MAX_CLIP_BYTES } from './upload';

const mp3 = { type: 'audio/mpeg', size: 500_000 };

it('짧은 MP3 만 받는다', () => {
  expect(checkClip(mp3, 35)).toBeNull();
  expect(checkClip({ ...mp3, type: 'audio/wav' }, 35)).toContain('MP3');
  expect(checkClip({ ...mp3, size: MAX_CLIP_BYTES + 1 }, 35)).toContain('너무 큽니다');
  expect(checkClip(mp3, NaN)).toContain('읽지 못했습니다');
});

it('원곡 전체로 보이는 긴 음원은 막는다', () => {
  expect(checkClip(mp3, 214)).toContain('214초');
});
