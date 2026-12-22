import { randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import type { GuestbookEntry, GuestbookReply } from '@/lib/guestbook';
import type { HoldReason } from '@/lib/moderation';
import { isLocalTest } from './localMode';

/**
 * 로컬 테스트 모드의 저장소. 프로젝트 폴더의 JSON 파일 하나다.
 * 폴더 이름이 `.local` 로 끝나 .gitignore 의 `*.local` 에 걸린다. 지우면 처음 상태로 돌아간다.
 */
export interface LocalEntry extends GuestbookEntry {
  isHeld: boolean;
  holdReasons: HoldReason[];
}

export interface LocalData {
  entries: LocalEntry[];
  replies: GuestbookReply[];
  /** 곡 id → 하트를 켠 브라우저 id. 사람 수가 아니라 브라우저 수다. */
  numberHearts: Record<string, string[]>;
  /** 글 id → 삭제 비밀번호의 해시와 틀린 기록. 글과 따로 두어 화면으로 새지 않게 한다. */
  deleteKeys: Record<string, DeleteKey>;
}

interface DeleteKey {
  salt: string;
  hash: string;
  failed: number;
  lockedUntil: number;
}

const folder = () => join(/* turbopackIgnore: true */ process.cwd(), '.nazir-test.local');
const file = () => join(folder(), 'data.json');

async function load(): Promise<LocalData> {
  let text: string;
  try {
    text = await readFile(file(), 'utf8');
  } catch (e) {
    // 파일이 없을 때만 빈 상태로 본다. 다른 오류까지 비었다고 보면 다음 저장이 기존 글을 덮는다.
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
    return { entries: [], replies: [], numberHearts: {}, deleteKeys: {} };
  }
  const data = JSON.parse(text) as LocalData;
  // 삭제 비밀번호가 생기기 전에 저장한 파일. 그 글들은 비밀번호를 정하지 않은 글과 같다.
  data.deleteKeys ??= {};
  for (const entry of data.entries) entry.canSelfDelete ??= false;
  return data;
}

/**
 * 읽고 고치고 쓰는 일을 한 줄로 세운다. 동시에 들어온 요청이 서로의 변경을 지우지 않는다.
 * 화면과 API 가 따로 묶여 모듈이 두 벌 생길 수 있어, 줄은 globalThis 에 하나만 둔다.
 */
const shared = globalThis as typeof globalThis & { __nazirLocalQueue?: Promise<unknown> };

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  if (!isLocalTest()) return Promise.reject(new Error('로컬 테스트 모드가 아닙니다.'));
  const run = (shared.__nazirLocalQueue ?? Promise.resolve()).then(job, job);
  shared.__nazirLocalQueue = run.catch(() => {});
  return run;
}

export function readLocal(): Promise<LocalData> {
  return enqueue(load);
}

export function changeLocal<T>(change: (data: LocalData) => T | Promise<T>): Promise<T> {
  return enqueue(async () => {
    const data = await load();
    const result = await change(data);
    await mkdir(folder(), { recursive: true });
    // 쓰는 도중 꺼져도 원래 파일이 반쪽이 되지 않게 다른 이름으로 쓰고 바꿔치운다.
    await writeFile(`${file()}.tmp`, JSON.stringify(data, null, 2), 'utf8');
    await rename(`${file()}.tmp`, file());
    return result;
  });
}

const derive = (password: string, salt: string) =>
  (promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>)(password, salt, 32);

/** 글에 딸린 답글과 비밀번호까지 함께 지운다. */
export function removeEntry(data: LocalData, id: string): void {
  data.entries = data.entries.filter((e) => e.id !== id);
  data.replies = data.replies.filter((r) => r.entryId !== id);
  delete data.deleteKeys[id];
}

/** 운영의 `delete_guestbook_entry`(0015) 자리. 글마다 거는 잠금은 같은 규칙이고, IP 제한은 없다. */
export function deleteLocalEntry(
  id: string,
  password: string,
): Promise<{ ok: true } | { ok: false; reason: 'missing' | 'locked' | 'wrong' }> {
  return changeLocal(async (data) => {
    const key = data.deleteKeys[id];
    if (!key) return { ok: false, reason: 'missing' };
    if (key.lockedUntil > Date.now()) return { ok: false, reason: 'locked' };
    if (timingSafeEqual(await derive(password, key.salt), Buffer.from(key.hash, 'hex'))) {
      removeEntry(data, id);
      return { ok: true };
    }
    key.failed += 1;
    if (key.failed % 5 !== 0) return { ok: false, reason: 'wrong' };
    const minutes = Math.min(15 * 2 ** (key.failed / 5 - 1), 24 * 60);
    key.lockedUntil = Date.now() + minutes * 60_000;
    return { ok: false, reason: 'locked' };
  });
}

/** 운영의 `submit_guestbook_entry` 자리. 사유가 있으면 숨긴 채 저장한다. */
export function addLocalEntry(
  name: string,
  message: string,
  password: string,
  reasons: HoldReason[],
): Promise<{ held: boolean }> {
  return changeLocal(async (data) => {
    const held = reasons.length > 0;
    const id = randomUUID();
    if (password) {
      const salt = randomBytes(16).toString('hex');
      data.deleteKeys[id] = { salt, hash: (await derive(password, salt)).toString('hex'), failed: 0, lockedUntil: 0 };
    }
    // 새 글을 앞에 넣어 파일 순서가 곧 최신순이다.
    data.entries.unshift({
      id,
      name,
      message,
      isHeld: held,
      isHearted: false,
      canSelfDelete: password !== '',
      holdReasons: reasons,
      createdAt: new Date().toISOString(),
    });
    return { held };
  });
}

/** 이 브라우저의 하트를 원하는 상태로 맞춘다. 같은 요청이 두 번 와도 한 번만 센다. */
export function setNumberHeart(songId: string, browserId: string, on: boolean): Promise<void> {
  return changeLocal((data) => {
    const others = (data.numberHearts[songId] ?? []).filter((id) => id !== browserId);
    data.numberHearts[songId] = on ? [...others, browserId] : others;
  });
}
