// 첫 화면 원문. 12/28 새 틀부터 첫 화면 틀은 index.astro와 FindScreen, shelf.css에 있다
import { readFileSync } from 'node:fs';
export const homeSrc = (): string => readFileSync('src/pages/index.astro', 'utf8');
