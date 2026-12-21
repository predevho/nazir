import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { content } from '@/content/data';
import { Synopsis, synopsisParagraphs } from './Synopsis';

describe('synopsisParagraphs', () => {
  it('원문을 의미별 세 문단으로 나누고 글자는 그대로 둔다', () => {
    const parts = synopsisParagraphs(content.site.synopsis);
    expect(parts).toHaveLength(3);
    expect(parts[0]).toMatch(/무너진다\.$/);
    expect(parts[1]).toMatch(/알게 된다\.$/);
    expect(parts[2]).toMatch(/깨닫는다\.$/);
    expect(parts.join(' ')).toBe(content.site.synopsis);
  });

  it('관리자가 넣은 개행이 있으면 문장으로 다시 나누지 않는다', () => {
    expect(synopsisParagraphs('가. 나.\r\n\r\n다. 라.')).toEqual(['가. 나.', '다. 라.']);
    expect(synopsisParagraphs('가. 나.\n다.')).toEqual(['가. 나.\n다.']);
  });

  it('세 문장이 아닌 글은 한 문단으로 둔다', () => {
    expect(synopsisParagraphs('한 문장뿐이다.')).toEqual(['한 문장뿐이다.']);
    expect(synopsisParagraphs('가. 나. 다. 라.')).toEqual(['가. 나. 다. 라.']);
    expect(synopsisParagraphs('  ')).toEqual([]);
  });
});

describe('Synopsis', () => {
  it('왼쪽 정렬에 어절 단위로 줄을 바꾸고, 줄바꿈 하나도 살린다', () => {
    const { container } = render(<Synopsis text={'가. 나.\n다.'} />);
    expect(container.firstElementChild).toHaveClass('text-left', 'font-read', 'font-normal');
    expect(container.querySelector('p')).toHaveClass('break-keep', 'whitespace-pre-line');
  });
});
