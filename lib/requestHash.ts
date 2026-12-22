import { createHash } from 'node:crypto';

const salted = (value: string) =>
  createHash('sha256').update(`${value}:${process.env.VISIT_IP_SALT || 'nazir-visit'}`).digest('hex');

/** 접속 IP 의 해시. 원본 IP는 저장하지 않는다. 알 수 없으면 빈 문자열. */
export function hashIp(req: Request): string {
  const ip =
    req.headers.get('x-real-ip') ||
    (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  return ip ? salted(ip) : '';
}

/** 방문자 쿠키(lib/visits.ts)의 해시. 브라우저를 구분하는 데만 쓴다. 쿠키가 없거나 이상하면 null. */
export function hashBrowser(cookieValue: string | undefined): string | null {
  const id = cookieValue ?? '';
  return id.length >= 8 && id.length <= 64 ? salted(`browser:${id}`) : null;
}
