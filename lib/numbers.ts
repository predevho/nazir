import { NUMBER_SONGS, numberSongFromRow, type NumberSong, type NumberSongRow } from '@/content/numbers';
import { createReadClient } from './supabase/read';

/** 관리자에서 고친 곡 목록. DB 가 없거나 0018 적용 전이면 코드에 적힌 목록을 쓴다. */
export async function getNumberSongs(): Promise<NumberSong[]> {
  const client = createReadClient();
  if (!client) return NUMBER_SONGS;
  try {
    const { data, error } = await client
      .from('number_songs')
      .select('id,title_ko,title_en,image_url,clip_path')
      .order('sort_order');
    if (error || !data?.length) return NUMBER_SONGS;
    return (data as NumberSongRow[]).map(numberSongFromRow);
  } catch {
    return NUMBER_SONGS;
  }
}
