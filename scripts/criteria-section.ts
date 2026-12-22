import { validateExtracted, type VerifiedItem } from '@gonggokok/core';
import { pageText } from './export-kit-lib.ts';

// Devpost의 정식 목록만 읽는다. 한 줄 설명 안의 임의 숫자와 다른 트랙의 심사표를 합치지 않는다.
// 결과는 규칙 쪽 후보일 뿐이다. 전체 원문에 대한 독립 판독과 일치해야 사용한다.
export function structuredRules(html:string):VerifiedItem[] {
  const sections=[...html.matchAll(/<article\s+id=["']judging-criteria["']\s*>([\s\S]*?)<\/article>/gi)];
  if(sections.length!==1)return [];
  const section=sections[0][1];
  if(!/<h3\b[^>]*>\s*Judging Criteria\s*<\/h3>/i.test(section))return [];
  const rows=[...section.matchAll(/<li>\s*<strong>([^<]+)<\/strong>([\s\S]*?)<\/li>/gi)];
  if(rows.length<2 || rows.length>10 || rows.length!==(section.match(/<li\b/gi)??[]).length)return [];
  const out:VerifiedItem[]=[];
  for(const [,head,rest] of rows){
    const label=pageText(head).trim();
    const end=label.match(/\s+(?:[-–—:]\s*)?\(?(\d{1,3})\s*(?:%|points?)\)?$/i);
    const start=pageText(rest).trim().match(/^(\d{1,3})\s*(?:%|points?\b)/i);
    const name=label.slice(0,end?.index).trim();
    const weight=end||start?Number((end??start)![1]):null;
    if((end&&start) || weight===0 || name.length<2 || name.length>80 ||
       /\b(eligibility|bonus|tbd|tba|weighted|track [0-9]|round \d|rules|prizes|points)\b|%/i.test(name))return [];
    out.push({name,weight});
  }
  const v=validateExtracted(out.map(x=>x.name),pageText(section));
  if(!v.ok || v.items.length!==out.length)return [];
  if(out.some(x=>x.weight!=null) && (out.some(x=>x.weight==null)||out.reduce((n,x)=>n+(x.weight??0),0)!==100))return [];
  return out;
}

// 평가지 전체의 경계가 명확할 때만 규칙 후보로 쓴다. 명칭은 번역하거나 요약하지 않는다.
export function koreanCriteria(source:string):VerifiedItem[] {
  const text=source.replace(/\s+/g,' ').trim();
  const headings=[...text.matchAll(/심사 ?(?:방법|기준)|평가 ?항목/g)];
  if(headings.length!==1)return [];
  const start=headings[0].index!;
  const section=text.slice(start,start+1500);
  const rows:VerifiedItem[]=[];
  const weighted=section.match(/^심사 ?방법 - (.{1,1100}?) - 총점\s*:\s*100점(?= [●■]|$)/);
  const questions=section.match(/^심사 ?기준 - (.{1,1100}?) 시상 ?내역/);
  const descriptions=section.match(/^심사 ?기준\s*:\s*(.{1,1000}?) - /);
  const rubric=section.match(/^심사 ?기준\] (.{1,600}?) [■●]/);
  const terms=section.match(/^평가 ?항목\s*:\s*(.{1,500}?) 등을 종합적으로 고려(?: |$)/);
  if(weighted){
    for(const s of weighted[1].split(' - ')){
      const m=s.match(/^([^:]+?)\s*:\s*(\d{1,3})점$/);
      if(!m||!Number(m[2]))return [];
      rows.push({name:m[1].trim(),weight:Number(m[2])});
    }
    if(rows.reduce((sum,x)=>sum+x.weight!,0)!==100)return [];
  }else if(questions||descriptions){
    const fields=questions?questions[1].split(' - '):descriptions![1].split(/(?<=\)),\s*/);
    for(const field of fields){
      const m=questions?field.match(/^([^:]+?)\s*:\s*[^?]+\?$/):field.match(/^([^(),]+)\([^()]+\)$/);
      if(!m || /\d+\s*(?:점|%)/.test(field))return [];
      rows.push({name:m[1].trim(),weight:null});
    }
  }else if(rubric||terms){
    for(const name of (rubric?rubric[1].split(' / '):terms![1].split(',')))rows.push({name:name.trim(),weight:null});
  }
  if(rows.length<2 || rows.length>10 || rows.some(x=>x.name.length<2 || x.name.length>60 ||
    /[0-9%■●:/,]|가점|감점|우대|제출서류|평가방법|시상내역/.test(x.name)))return [];
  const checked=validateExtracted(rows.map(x=>x.name),section);
  return checked.ok && checked.items.length===rows.length ? rows : [];
}
