// SPEC §72 — 상세의 공유. 폰은 폰의 공유 창, PC와 공유 창이 없는 폰은 주소 복사. 보내는 것은 공고 이름과 주소뿐이다.
import { copyText } from './copyText.ts';
import { showToast } from './toast.ts';

export const shareUrl = (origin: string, slug: string): string => `${origin}/g/${slug}/?from=share`;
const say = (msg: string) => showToast(msg, { ms: 2000, gap: 10 });

export async function shareListing(name: string, url: string): Promise<void> {
  if (matchMedia('(pointer: coarse)').matches && navigator.share) {
    try { await navigator.share({ title: name, text: name, url }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }   // 그냥 닫으면 아무 말도 하지 않는다
  }
  say(await copyText(url) ? '링크를 복사했어요' : '복사하지 못했어요. 주소창의 주소를 복사해 주세요');
}
