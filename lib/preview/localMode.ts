/**
 * 로컬 테스트 모드. `next dev` 이면서 Supabase 설정이 하나도 없을 때만 켜진다.
 *
 * 배포본은 NODE_ENV 가 production 이라 켜질 수 없다. 개발 서버라도 Supabase 가 연결돼 있으면
 * 꺼진다. 그때는 원래의 로그인과 DB 를 그대로 쓴다. 그래서 테스트 데이터와 운영 DB 가 한 화면에
 * 섞이지 않는다. 테스트용 화면·API·서버 액션은 저마다 이 함수를 먼저 확인한다.
 */
export function isLocalTest(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL &&
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}
