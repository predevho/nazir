// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { NUMBER_SONGS } from '@/content/numbers';
import { PIECE_COUNT, SAMPLE_RATE, renderPiece, score, toWav } from './testPiano';

const pieces = Array.from({ length: PIECE_COUNT }, (_, i) => i);

describe('testPiano', () => {
  it('곡마다 가락이 다르고 길이는 20~40초다', () => {
    expect(PIECE_COUNT).toBe(NUMBER_SONGS.length);
    const tunes = pieces.map((i) => {
      const { notes, seconds } = score(i);
      expect(seconds).toBeGreaterThanOrEqual(20);
      expect(seconds).toBeLessThanOrEqual(40);
      // 조성과 빠르기를 뺀 음의 오르내림으로 비교한다
      return notes.filter((n) => n.gain >= 0.7).map((n, j, all) => n.midi - all[Math.max(0, j - 1)].midi).join();
    });
    expect(new Set(tunes).size).toBe(PIECE_COUNT);
  });

  it('찢어지지 않고, 조용히 시작해 조용히 끝난다', () => {
    for (const i of pieces) {
      const samples = renderPiece(i);
      let peak = 0;
      let sum = 0;
      let jump = 0;
      for (let k = 0; k < samples.length; k++) {
        peak = Math.max(peak, Math.abs(samples[k]));
        sum += samples[k];
        if (k) jump = Math.max(jump, Math.abs(samples[k] - samples[k - 1]));
      }
      expect(peak).toBeGreaterThan(0.5);
      expect(peak).toBeLessThanOrEqual(0.71);
      expect(Math.abs(sum / samples.length)).toBeLessThan(0.001);
      expect(jump).toBeLessThan(0.25); // 뚝 끊기는 잡음
      expect(Math.abs(samples[0])).toBeLessThan(0.001);
      expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
    }
  }, 30000);

  it('WAV 머리말이 실제 길이와 맞는다', () => {
    const wav = toWav(new Float32Array([0, 1, -1]));
    const v = new DataView(wav.buffer);
    expect(new TextDecoder().decode(wav.subarray(0, 4))).toBe('RIFF');
    expect(v.getUint32(4, true)).toBe(wav.length - 8);
    expect(v.getUint32(24, true)).toBe(SAMPLE_RATE);
    expect(v.getUint32(40, true)).toBe(6);
    expect([v.getInt16(46, true), v.getInt16(48, true)]).toEqual([32767, -32767]);
  });
});
