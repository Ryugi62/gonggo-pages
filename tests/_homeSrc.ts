// 첫 화면 원문 = index.astro + 빠른 길(HomeQuick) + 첫 화면 틀 CSS(home.css). 곧 열릴 쪽이 같은 틀을 쓰려고 둘을 따로 뺐다(12/27)
import { readFileSync } from 'node:fs';
export const homeSrc = (): string => {
  const quick = readFileSync('src/components/HomeQuick.astro', 'utf8').replace(/^---\n([\s\S]*?)\n---\n/, '{/*$1*/}\n').trim();
  return readFileSync('src/pages/index.astro', 'utf8').replace('<HomeQuick home />', quick) + '\n<style is:global>\n' + readFileSync('src/styles/home.css', 'utf8') + '</style>\n';
};
