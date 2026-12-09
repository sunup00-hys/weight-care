export const START='2026-12-01';
export const names={seojun:'서준',chaewon:'채원'};
export const labels={speak:'스픽',elihigh:'엘리하이',reading:'리딩게이트',writing:'한바닥 적기',diary:'일기',book:'독후감 적기',korean:'한글 일일 학습'};
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
export function addDays(date,n){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function week(date){const d=new Date(date+'T12:00:00Z').getUTCDay();return Array.from({length:7},(_,i)=>addDays(date,i-(d+6)%7));}
export function tasks(child,date){if(child==='chaewon')return ['writing','korean','diary'];const d=new Date(date+'T12:00:00Z').getUTCDay();return d===0?['writing','diary']:d===6?['writing','book','elihigh','diary']:['speak','elihigh','reading','writing','diary'];}
export function taskDefinitions(child,date,revisions=[]){
 const byId=new Map(Object.entries(labels).filter(([id])=>week('2026-12-07').some(d=>tasks(child,d).includes(id))).map(([task_id,label])=>[task_id,{child,task_id,label,active:true,weekdays:week('2026-12-07').filter(d=>tasks(child,d).includes(task_id)).map(d=>new Date(d+'T12:00:00Z').getUTCDay())}]));
 for(const r of revisions.filter(r=>r.child===child&&r.recorded_on<=date).sort((a,b)=>a.recorded_on.localeCompare(b.recorded_on)))byId.set(r.task_id,r);
 return [...byId.values()].filter(r=>r.active);
}
export function scheduledTasks(child,date,revisions=[]){const day=new Date(date+'T12:00:00Z').getUTCDay();return taskDefinitions(child,date,revisions).filter(r=>r.weekdays.includes(day));}
export function validateTask(row){if(!names[row.child]||!/^\d{4}-\d{2}-\d{2}$/.test(row.recorded_on)||row.recorded_on<START||!row.task_id||!row.label?.trim()||row.label.trim().length>60||!Array.isArray(row.weekdays)||!row.weekdays.length||row.weekdays.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('항목 이름, 적용 시작일과 요일을 확인해 주세요.');}
export function totals(rows,child){const a=rows.filter(r=>!r.deleted_at&&r.child===child);return {balance:a.reduce((s,r)=>s+Number(r.delta),0),earned:a.reduce((s,r)=>s+Math.max(0,Number(r.delta)),0),spent:a.reduce((s,r)=>s+Math.max(0,-Number(r.delta)),0)};}
export function validatePoint(rows,row,end=today()){if(!names[row.child]||!/^\d{4}-\d{2}-\d{2}$/.test(row.recorded_on)||row.recorded_on<START||row.recorded_on>end)throw Error('2026년 12월 1일부터 오늘까지 선택해 주세요.');if(!Number.isSafeInteger(row.delta)||!(row.delta===2||row.delta===1||row.delta===0||row.delta<0)||!row.reason?.trim()||row.reason.trim().length>300)throw Error('점수와 사용 내용을 확인해 주세요.');const a=rows.filter(r=>!r.deleted_at&&r.child===row.child);if(row.delta>0&&a.filter(r=>r.recorded_on===row.recorded_on&&r.delta>0).reduce((n,r)=>n+Number(r.delta),0)+row.delta>2)throw Error('하루 칭찬은 최대 2회(2점)입니다.');let balance=0;const days={};for(const r of [...a,row])days[r.recorded_on]=(days[r.recorded_on]||0)+Number(r.delta);for(const day of Object.keys(days).sort()){balance+=days[day];if(balance<0)throw Error('해당 날짜의 포인트 잔액이 부족합니다.');}}
export function monthDays(month){const first=month+'-01',offset=new Date(first+'T12:00:00Z').getUTCDay(),last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate();return Array.from({length:Math.ceil((offset+last)/7)*7},(_,i)=>addDays(first,i-offset));}
export function shiftMonth(month,delta){const d=new Date(month+'-01T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+delta);return d.toISOString().slice(0,7);}
export function earnedOn(rows,child,date){return rows.filter(r=>!r.deleted_at&&r.child===child&&r.recorded_on===date&&r.delta>0).reduce((n,r)=>n+Number(r.delta),0);}
