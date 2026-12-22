'use client';
import { Chevron } from '@/components/ui/Chevron';

/**
 * 좌우로 밀어 넘길 수 있다는 안내.
 *
 * 스와이프는 화면에 아무 흔적을 남기지 않아서, 알려주지 않으면 있는 줄도 모른다.
 * 언제 띄울지는 SwipeNavigator 가 정한다.
 *
 * `back` 은 다음 장이 없는 마지막 장이다. 손짓과 문구를 반대 방향으로 바꾼다.
 */
export function SwipeHint({
  visible,
  back,
  onDismiss,
}: {
  visible: boolean;
  back: boolean;
  onDismiss: () => void;
}) {
  return (
    <div
      aria-hidden={!visible}
      className={`pointer-events-none fixed inset-x-0 bottom-[max(32px,env(safe-area-inset-bottom))] z-50 flex justify-center px-6 transition-opacity duration-300 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <button
        type="button"
        // 눌러서 바로 치울 수 있다.
        onClick={onDismiss}
        tabIndex={visible ? 0 : -1}
        className={`${visible ? 'pointer-events-auto' : ''} flex w-full max-w-[342px] items-center gap-4 rounded-lg border border-ds-key2/60 bg-ds-panel/95 px-6 py-5 text-left font-heir text-ds-text shadow-lg backdrop-blur-sm`}
      >
        <span aria-hidden className={`flex shrink-0 items-center text-ds-key2 ${back ? '-scale-x-100' : ''}`}>
          <Chevron dir="left" className="text-[20px]" />
          <svg
            viewBox="0 0 24 24"
            focusable="false"
            className="ml-3 h-9 w-9 animate-swipe-nudge"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M18 11v-1a2 2 0 0 0-4 0M14 10V9a2 2 0 0 0-4 0v1M10 9.5V4a2 2 0 0 0-4 0v10" />
            <path d="M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" />
          </svg>
        </span>
        <span className="min-w-0 break-keep">
          <span className="block text-[17px] leading-[1.5]">옆으로 밀어서 넘겨 보세요</span>
          <span className="mt-1 block text-[14px] leading-[1.5] text-ds-text/70">
            {back ? '오른쪽으로 밀면 이전 화면' : '왼쪽으로 밀면 다음 화면'}
          </span>
        </span>
      </button>
    </div>
  );
}
