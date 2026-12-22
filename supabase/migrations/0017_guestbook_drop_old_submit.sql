-- 더 쓰지 않는 예전 등록 함수(인자 4개)를 지운다. 새 코드는 0015 의 인자 5개짜리만 부른다.
--
-- 반드시 새 코드가 배포된 뒤에 실행한다. 먼저 실행하면 그때 떠 있는 코드의 응원글 등록이 멈춘다.
-- 정리용이라 늦어져도 사이트는 정상이다. 예전 함수로 들어온 글은 비밀번호가 없는 글과 똑같이 다뤄진다.
--
-- 배포 Supabase 대시보드 SQL Editor 에서 1회 실행. 재실행 안전.

drop function if exists submit_guestbook_entry(text, text, text, text[]);
