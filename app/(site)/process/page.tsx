import { permanentRedirect } from 'next/navigation';

/** `제작 과정`은 후원과 기도 아래로 옮겼다. 예전 주소로 공유된 링크를 새 자리로 보낸다. */
export default function Process() {
  permanentRedirect('/join/schedule');
}
