import type { PhotoKind } from './image/upload';

export type ListColumn = {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'image' | 'clip';
  options?: { value: string; label: string }[];
  markdown?: boolean;
  /** image 전용: 저장 폴더(기본 characters)와 긴 변의 최대 길이. */
  photo?: { kind: PhotoKind; maxPx: number };
};

/** 이 목록이 실제로 나오는 공개 화면. 미리보기 제목과 `↗` 링크에 쓴다. */
export type ListWhere = { path: string; label: string };

export type ListConfig = {
  key: string;
  table: string;
  title: string;
  columns: ListColumn[];
  where: ListWhere;
  /** 행 수가 정해진 목록. 추가·삭제를 막고 고치기와 순서 변경만 받는다. */
  fixed?: boolean;
};

export const ADMIN_LISTS: Record<string, ListConfig> = {
  facts: {
    key: 'facts',
    where: { path: '/about/work', label: '〈나지르〉에 대하여 03 · 작품 개요' },
    table: 'facts',
    title: '작품 개요',
    columns: [
      { key: 'key', label: '항목 (예: FORM)', type: 'text' },
      { key: 'value', label: '내용', type: 'text' },
    ],
  },
  characters: {
    key: 'characters',
    where: { path: '/about/characters', label: '〈나지르〉에 대하여 04 · 작품 속 인물' },
    table: 'characters',
    title: '주요 등장인물',
    columns: [
      { key: 'photo_url', label: '사진', type: 'image' },
      { key: 'name', label: '이름', type: 'text' },
      { key: 'description', label: '설명', type: 'textarea', markdown: true },
    ],
  },
  timeline: {
    key: 'timeline',
    where: { path: '/join/schedule', label: '후원과 기도 02 · 제작 과정' },
    table: 'timeline_events',
    title: '제작 일정',
    columns: [
      { key: 'period', label: '기간 (예: 26.01.12 ~ 26.06.28)', type: 'text' },
      { key: 'title', label: '내용', type: 'text' },
      {
        key: 'status',
        label: '상태',
        type: 'select',
        options: [
          { value: '완료', label: '완료' },
          { value: '진행 중', label: '진행 중' },
          { value: '예정', label: '예정' },
        ],
      },
    ],
  },
  budget: {
    key: 'budget',
    where: { path: '/join/budget', label: '후원과 기도 03 · 제작 예산' },
    table: 'budget_items',
    title: '제작 예산 항목',
    columns: [{ key: 'name', label: '항목명', type: 'text' }],
  },
  prayers: {
    key: 'prayers',
    where: { path: '/join/prayer', label: '후원과 기도 04 · 기도 제목' },
    table: 'prayers',
    title: '기도제목',
    columns: [{ key: 'text', label: '내용', type: 'textarea' }],
  },
  letters: {
    key: 'letters',
    where: { path: '/about/greeting', label: '〈나지르〉에 대하여 01 · 02' },
    table: 'about_letters',
    title: '편지 이미지 (〈나지르〉에 대하여 01·02)',
    columns: [
      {
        key: 'section',
        label: '들어갈 페이지',
        type: 'select',
        options: [
          { value: 'greeting', label: '01 대표의 인사말' },
          { value: 'praysound', label: '02 Praysound에 대하여' },
        ],
      },
      { key: 'image_url', label: '이미지', type: 'image' },
      { key: 'caption', label: '설명 (화면에는 안 보이고, 이미지가 안 뜰 때·낭독기에서 읽힘)', type: 'text' },
    ],
  },  numbers: {
    key: 'numbers',
    where: { path: '/numbers', label: '넘버 소개' },
    table: 'number_songs',
    title: '넘버 소개 (제목 · 이미지 · 음원)',
    // 하트 집계가 곡 id 에 묶여 있다(0016).
    fixed: true,
    columns: [
      { key: 'title_ko', label: '한글 제목', type: 'text' },
      { key: 'title_en', label: '영문 제목', type: 'text' },
      {
        key: 'image_url',
        label: '이미지 (세로 3:4 · 화면에는 위쪽 70%만 보입니다)',
        type: 'image',
        // 원본 1268×1691. 손글씨가 흐려지지 않게 사진보다 크게 남긴다.
        photo: { kind: 'numbers', maxPx: 1700 },
      },
      { key: 'clip_path', label: '하이라이트 음원', type: 'clip' },
    ],
  },
};
