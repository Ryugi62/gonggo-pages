import {it,expect} from 'vitest';
import {startPool} from '../src/adapters/site/startPool.ts';
import {GET} from '../src/pages/start/pool.json.ts';
import {decodePool} from '../src/application/startFlow.ts';
import {compressPool} from '../scripts/pool-gzip.mjs';
import {POOL_GZIP_MAX,supplyCap} from './_supplyFloor.ts';
it('AC-244a 추천 전송 후 전체 순서와 자격을 복원한다',async()=>{
  const original=JSON.parse(JSON.stringify(startPool())), raw=await GET().text(), wire=JSON.parse(raw);
  const bytes=(await compressPool(raw)).length;
  console.log(wire.length,wire.filter((r:unknown[][])=>!r[10].length).length,bytes);
  supplyCap('추천 자료 전송 크기',bytes,POOL_GZIP_MAX);
  expect(wire.every((r: unknown[][]) => r[10].length >= 5)).toBe(true); expect(decodePool(wire)).toStrictEqual(decodePool(original));
  for(const row of wire) if(row[10].length<6) row[10].push(...[null,null,0,null,null,0].slice(row[10].length));
  expect(wire).toStrictEqual(original);
},30000);
