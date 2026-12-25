'use strict';
const Wake=(()=>{
  const csv=typeof module==='undefined'?CSV:require('./csv');
  function number(raw){
    if(!/^\d{1,7}$/.test(String(raw))||Number(raw)>1000000)throw Error('时间须为 0–1000000 的整数毫秒');
    return Number(raw);
  }
  function parse(text){
    const [head,...rows]=csv.parse(text);
    if(head.join(',')!=='task,release,deadline,duration,fixed')throw Error('需要表头 task,release,deadline,duration,fixed');
    if(rows.length<1||rows.length>8)throw Error('请提供 1 至 8 个任务');
    const seen=new Set();
    return rows.map(([task,r,d,p,f])=>{
      if(!task||task.length>32||seen.has(task)||/^[=+@-]/.test(task))throw Error('任务名为空、重复、过长或含公式前缀');
      seen.add(task);
      const release=number(r),deadline=number(d),duration=number(p);
      if(deadline<release+duration||!['0','1'].includes(f))throw Error(task+' 的期限不足或 fixed 不是 0/1');
      return {task,release,deadline,duration,fixed:f==='1'};
    });
  }

  function batch(order,wake,latency){
    let end=wake+latency;
    const items=order.map(job=>{
      const start=end;
      end+=job.duration;
      const miss=end>job.deadline||start<job.release||job.fixed&&start!==job.release;
      return {...job,start,end,miss};
    });
    return {wake,end,items};
  }
  function stats(batches,latency){
    const gaps=batches.slice(1).map((b,i)=>b.wake-batches[i].end);
    return {batches,wakes:batches.length,overhead:batches.length*latency,
      missed:batches.flatMap(b=>b.items).filter(j=>j.miss).length,
      minSleep:gaps.length?Math.min(...gaps):null,finish:batches.at(-1).end};
  }
  function baseline(jobs,L){
    let t=0;
    const batches=[...jobs].sort((a,b)=>a.release-b.release).map(j=>{
      const b=batch([j],Math.max(t,j.release-L),L);
      t=b.end;
      return b;
    });
    return stats(batches,L);
  }

  // A batch has one wake and no idle time between tasks. Intersect the
  // start-time intervals after subtracting latency and preceding work.
  function optimize(jobs,L){
    const n=jobs.length,full=(1<<n)-1;
    const best=Array.from({length:full+1},()=>new Map());
    best[0].set(0,{finish:0,batches:[]});
    for(let mask=0;mask<full;mask++){
      if(!best[mask].size)continue;
      function extend(used,order,lo,hi,offset){
        for(let i=0;i<n;i++){
          if(used&(1<<i))continue;
          const job=jobs[i],next=used|(1<<i);
          const lower=Math.max(lo,job.release-offset);
          const latest=job.fixed?job.release:job.deadline-job.duration;
          const upper=Math.min(hi,latest-offset);
          if(lower>upper)continue;
          const group=[...order,job],length=offset+job.duration;
          for(const [k,prev] of best[mask]){
            const wake=Math.max(prev.finish,lower);
            if(wake>upper)continue;
            const old=best[next].get(k+1);
            if(!old||wake+length<old.finish)best[next].set(k+1,{
              finish:wake+length,batches:[...prev.batches,batch(group,wake,L)]
            });
          }
          extend(next,group,lower,upper,length);
        }
      }
      extend(mask,[],0,Infinity,L);
    }
    // For a fixed completed set and number of wakes, earlier completion
    // dominates later completion: the processor can always sleep longer.
    const k=Math.min(...best[full].keys());
    return Number.isFinite(k)?stats(best[full].get(k).batches,L):null;
  }
  function solve(text,latency){
    const jobs=parse(text),L=number(latency);
    return {jobs,latency:L,baseline:baseline(jobs,L),plan:optimize(jobs,L)};
  }
  function serialize({baseline,plan,latency}){
    const out=[['policy','batch','wake','latency','task','release','deadline','duration','fixed','start','end','miss']];
    for(const [policy,schedule] of Object.entries({baseline,plan})){
      if(!schedule)continue;
      schedule.batches.forEach((b,i)=>b.items.forEach(j=>out.push([
        policy,i+1,b.wake,latency,j.task,j.release,j.deadline,j.duration,+j.fixed,j.start,j.end,+j.miss
      ])));
    }
    return csv.stringify(out);
  }
  return {parse,solve,serialize};
})();
if(typeof module!=='undefined')module.exports=Wake;
