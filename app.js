'use strict';
const demo="task,release,deadline,duration,fixed\n采温,10,22,3,0\n读电量,14,27,2,0\n按键,19,21,1,1\n发包,36,47,4,0\n写记录,41,53,3,0\n读状态,58,70,2,0\n校表,63,78,3,0";
const conflict="task,release,deadline,duration,fixed\nA,10,16,5,0\nB,12,17,5,0";
let result,mode;

function timeline(s){
  const end=Math.max(1,result.baseline.finish,result.plan?.finish||0,...result.jobs.map(j=>j.deadline));
  const chart=$('timeline');
  chart.replaceChildren();
  const row=(name,cls)=>{
    const line=el('div',''),label=el('label',name),track=el('div','',cls);
    label.title=name;line.append(label,track);chart.append(line);return track;
  };
  const mark=(rail,a,b,cls)=>{
    const bar=el('i','',cls);
    bar.style.left=(100*a/end)+'%';bar.style.width=(100*(b-a)/end)+'%';
    bar.title=a+'–'+b+' ms';rail.append(bar);
  };
  const axis=row('时间 / ms','axis');
  for(let i=0;i<=4;i++){
    const tick=el('span',String(Number((end*i/4).toFixed(2))));
    if(end>=10000&&i%2)tick.textContent='';
    axis.append(tick);
  }
  const lane=row('唤醒','rail');
  for(const b of s.batches)mark(lane,b.wake,b.wake+result.latency,'wake');
  for(const j of result.jobs){
    const run=s.batches.flatMap(b=>b.items).find(t=>t.task===j.task);
    const track=row((j.fixed?'◆ ':'')+j.task,'rail');
    mark(track,j.release,j.deadline,'window');
    mark(track,run.start,run.end,run.miss?'bad':'bar');
  }
}
function render(){
  const {baseline,plan}=result;
  if(!plan)mode='baseline';
  const s=result[mode];
  $('before').textContent=baseline.wakes+' 次';
  $('after').textContent=plan?plan.wakes+' 次':'无解';
  $('saved').textContent=plan?(baseline.overhead-plan.overhead)+' ms':'—';
  $('plan').disabled=!plan;
  for(const key of ['baseline','plan'])$(key).setAttribute('aria-pressed',key===mode);
  timeline(s);
  $('note').className=plan&&!s.missed?'':'warn';
  $('note').textContent=(plan?'':'无可行合并方案。下方仅列逐次排程。')+
    '违规 '+s.missed+' 项 · 唤醒耗时 '+s.overhead+' ms · 最短批间休眠 '+
    (s.minSleep===null?'无批间间隔':s.minSleep+' ms')+' · 完成于 '+s.finish+' ms';
  $('rows').replaceChildren();
  s.batches.forEach((b,i)=>b.items.forEach(j=>{
    const tr=el('tr','',j.miss?'warn':'');
    for(const value of [i+1,b.wake,j.task,j.start,j.end,j.deadline-j.end,j.miss?'违规':'准时'])tr.append(el('td',value));
    $('rows').append(tr);
  }));
}
function install(text,L){
  const next=Wake.solve(text,L);
  result=next;
  $('csv').value=text;$('latency').value=L;
  $('draft').textContent='';
  $('export').disabled=false;mode='plan';render();
}
$('solve').onclick=()=>run(()=>install($('csv').value,$('latency').value));
$('demo').onclick=()=>run(()=>install(demo,1));
$('conflict').onclick=()=>run(()=>install(conflict,1));
$('open').onclick=()=>$('file').click();
onFile('file',100000,text=>install(text,$('latency').value));
$('export').onclick=()=>save('schedule.csv','\uFEFF'+Wake.serialize(result));
$('raw').onclick=()=>run(()=>{
  Wake.parse($('csv').value);
  save('tasks.csv','\uFEFF'+$('csv').value.replace(/^\uFEFF/,''));
});
for(const id of ['csv','latency'])$(id).oninput=()=>{
  $('draft').textContent='输入已修改，当前图表仍为上次结果。';
  $('export').disabled=true;
};
for(const key of ['baseline','plan'])$(key).onclick=()=>{mode=key;render()};
install(demo,1);
