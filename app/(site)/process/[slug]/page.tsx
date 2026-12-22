import { notFound, permanentRedirect } from 'next/navigation';

/** 옮기기 전의 두 주소. `/process/schedule` → `/join/schedule`, `/process/budget` → `/join/budget`. */
const MOVED = ['schedule', 'budget'];

export function generateStaticParams() {
  return MOVED.map((slug) => ({ slug }));
}

export default async function MovedProcessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!MOVED.includes(slug)) notFound();
  permanentRedirect(`/join/${slug}`);
}
