import zopfli from '@gfx/zopfli';
import { gunzipSync } from 'node:zlib';
export async function compressPool(input) {
  const raw = Buffer.from(input);
  const gz = await zopfli.gzipAsync(raw, {numiterations: 10});
  if (!gunzipSync(gz).equals(raw)) throw Error('추천 자료 압축 복원 불일치');
  return gz;
}
