import {expect,it} from 'vitest';
import {filterTeams,NO_FILTER,draftFrom,postBody} from '../src/domain/teamHub.ts';
it('AC-129-4 남은 역할로만 검색하고 옛 초안도 보낸다',()=>{
 const p={id:'b1',slug:'x',region:'온라인',mine:false,state:null,until:'2027-01-01',role:'개발',slots:2,remaining:2,needs:[{role:'개발',slots:2,remaining:2},{role:'디자인',slots:1,remaining:0},{role:'기획',slots:1,remaining:1}]};
 expect(filterTeams([p],{...NO_FILTER,role:'기획'})).toEqual([p]);
 expect(filterTeams([p],{...NO_FILTER,role:'디자인'})).toEqual([]);
 expect(postBody(draftFrom(JSON.stringify({role:'개발',slots:2})))).toMatchObject({needs:[{role:'개발',slots:2}]});
});
