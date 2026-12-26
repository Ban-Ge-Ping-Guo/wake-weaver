const samples=['task,release,deadline,duration,fixed\n采温,10,22,3,0\n读电量,14,27,2,0\n按键,19,21,1,1\n发包,36,47,4,0\n写记录,41,53,3,0\n读状态,58,70,2,0\n校表,63,78,3,0','task,release,deadline,duration,fixed\nA,10,16,5,0\nB,12,17,5,0'];
const colors=['#1569b9','#d96827','#146b73','#a87926','#284985','#4c809e','#515a68','#8d451f'],amber='#e17426';
let result,mode='plan',terrain=false,index=0,curr,items,span,step,undo=[],redo=[],drag,preview,angle=.31;
const code=j=>CSV.stringify([['task','release','deadline','duration','fixed'],...j.map(t=>[t.task,t.release,t.deadline,t.duration,+t.fixed])]);
const clone=jobs=>jobs.map(j=>({...j}));
begin('唤醒合并器','WAKE WEAVER',btn('sample|0','传感器')+btn('sample|1','总线冲突')+btn('import','编辑 CSV')+btn('data','保存任务')+btn('export','导出时序 ↓'),
 '<main><section><div class="bar"><div><h1 id="head"></h1><p id="summary"></p></div><div class="row" id="switch"></div></div><div id="plot"></div><button id="magnify">放大细看　＋</button><div class="bar"><small id="legend"></small><b id="cursor" class="mono"></b></div><p id="usage"></p></section><aside><div class="bar"><h2>任务窗口</h2><div class="row">'+btn('undo','↶ 撤销')+btn('redo','↷ 重做')+'</div></div><div id="rows"></div><div class="bar"><div class="row">'+btn('new','＋ 新任务')+btn('copy','复制')+btn('drop','删除')+'</div><label>启动延迟 <input type="number" min="0" max="1000000" id="lat"> ms</label></div><div id="detail"></div></aside></main><footer id="batches" class="bar"></footer>',
 svg(38,32,line('M1 24H6V7H12V24H18V7H24V24H30V7H36',colors[0],4)))
function saveState(){return [result,index]}
function keep(){undo.push(saveState());if(undo.length>80)undo.shift();redo=[]}
function apply(text,l=result.latency,pick=index){
 let r=Wake.solve(text,l);if(result)keep();result=r;index=clip(pick,0,r.jobs.length-1);draw()
}
function select(i){index=i;draw()}
function draw(){
 let {plan,baseline,jobs,latency}=result;
 curr=result[mode]||baseline
 items=jobs.map(j=>curr.batches.flatMap(b=>b.items.map(it=>({...it,wake:b.wake}))).find(a=>a.task===j.task))
 let max=Math.max(1,baseline.finish,...jobs.map(j=>j.deadline),curr.finish)
 let pow=10**Math.floor(Math.log10(max/8))
 step=Math.max(1,[1,2,2.5,5,10].find(z=>z*pow>=max/8)*pow);span=Math.ceil(max/step)*step;
 put('head',plan?'唤醒 '+baseline.wakes+' 次 <span>→</span> <em>'+plan.wakes+' 次</em>':'<strong>没有可行排程</strong>')
 set('summary',plan?'最少唤醒方案减少 '+(baseline.overhead-plan.overhead)+' ms 启动开销。逐次执行违约 '+baseline.missed+' 项。':'当前只显示逐次执行，'+baseline.missed+' 项违约。放宽期限、减少耗时，或解除固定启动。')
 put('switch',btn('base','逐次',curr===baseline?'on':'')+btn('plan','合并',curr===plan?'on':'',!plan)+btn('terrain',terrain?'切回时序图':'立体地形',terrain?'on':''))
 const titles=['任务','最早','期限','耗时','固定'],fields=['task','release','deadline','duration','fixed']
 put('rows','<div class="grid thead">'+titles.map(t=>'<span>'+t+'</span>').join('')+'</div>'+jobs.map((j,i)=>'<div class="grid '+(index===i?'sel':'')+'" style="--tone:'+colors[i]+'">'+fields.map((f,k)=>'<input aria-label="'+esc(j.task+' '+titles[k])+'" data-id="'+i+'" data-f="'+f+'" '+(k===4?'type="checkbox" '+(j.fixed?'checked':''):'type="'+(k?'number':'text')+'" value="'+esc(j[f])+'" '+(k?'min="0" max="1000000"':'maxlength="32"'))+'>').join('')+'</div>').join(''))
 $('lat').value=latency
 for(let [k,off] of [['new',jobs.length>=8],['copy',jobs.length>=8],['drop',jobs.length<2],['undo',!undo.length],['redo',!redo.length]])document.querySelector('[data-do="'+k+'"]').disabled=off
 detail();plot()
 put('batches','<div><b>'+(curr===plan?'合并执行':'逐次执行')+'</b>　<small>'+curr.wakes+' 批 · 启动 '+curr.overhead+' ms · 结束 '+curr.finish+' ms</small></div><div class="row">'+curr.batches.map((b,i)=>btn('batch|'+i,'↑ '+b.wake+' ms　'+b.items.map(t=>esc(t.task.slice(0,6))).join(' → '),b.items.some(j=>jobs[index].task===j.task)?'on':'')).join('')+'</div>')
}
function detail(){
 let j=items[index];put('detail','<div class="bar"><b style="color:'+colors[index]+'">'+esc(j.task)+'</b><b>'+(j.miss?'<strong>违约</strong>':'按时')+'　'+j.start+' – '+j.end+' ms</b></div><p>在 '+j.wake+' ms 唤醒，'+(j.fixed?'必须从 '+j.release+' ms 开始。':'只要在 '+j.release+' – '+j.deadline+' ms 内完成即可。')+' '+(j.miss?'请检查固定时刻与期限。':'距期限还剩 '+(j.deadline-j.end)+' ms。')+'</p>')
}
$('rows').onchange=e=>{
 let el=e.target,f=el.dataset.f,i=+el.dataset.id,jobs=clone(result.jobs)
 if(!f)return;
 let v=el.type==='checkbox'?el.checked:el.value
 if(f==='task'&&/^\s*[-+=@]/.test(v)){draw();return warn('不能以公式符号开始')}
 jobs[i][f]=v;try{apply(code(jobs),result.latency,i)}catch(err){draw();warn(err.message)}
}
$('rows').onfocusin=e=>{
 if(e.target.dataset.id==null)return;index=+e.target.dataset.id;document.querySelectorAll('.grid:not(.thead)').forEach((n,i)=>n.classList.toggle('sel',i===index));plot();detail();document.querySelectorAll('#batches button').forEach((n,i)=>n.classList.toggle('on',curr.batches[i].items.some(t=>t.task===items[index].task)))
}
$('rows').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
$('lat').onchange=e=>{try{apply(code(result.jobs),e.target.value)}catch(err){draw();warn(err.message)}}
function plot(){
 if(terrain)return map()
 let w=960,H=570,n=items.length,gap=Math.min(82,422/n),X=t=>110+816*t/span;
 let rect=(x,y,b,h,c,extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(.8,b)+'" height="'+h+'" fill="'+c+'" '+extra+'/>';
 let s='<defs><pattern id="dots" width="5" height="5" patternUnits="userSpaceOnUse">'+dot(1,1,.88,'#ffffffa8')+'</pattern><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse">'+line('M0 7L7 0','#8fabbf',1.25)+'</pattern></defs>';
 for(let i=0;i<=Math.round(span/step)*5;i++){
  let t=step*i/5,x=X(t)
  s+=line('M'+x+' 35V553',i%5?'#e7edf0':'#c3d0d9',i%5?.65:1)
  if(!(i%5))s+=txt(x,23,t,'#607281',15)
 }
 s+=txt(10,23,'时间 / ms','#64757f',14,'start')+txt(10,85,'处理器','#162738',17,'start')
 let d='M110 113'
 for(let b of curr.batches){
  let x=X(b.wake),a=X(b.wake+result.latency)
  d+='H'+x+'V56H'+X(b.end)+'V113'
  s+=rect(x,56,X(b.end)-x,57,'#1668b319')+(a>x?rect(x,56,a-x,57,'#ec833a9c'):'')+line('M'+x+' 55V552',amber,1.4,'stroke-dasharray="4 5"')
 }
 s+=line(d+'H926','#15568c',2.2)
 for(let [i,j] of items.entries()){
  let y=128+gap*(i+.5),c=j.miss?'#c83e25':colors[i],a=X(j.release),b=X(j.deadline),l=X(j.start),u=X(j.end);
  if(index===i)s+=rect(0,y-gap*.48,960,gap*.96,c+'0b')
  s+='<g data-row="'+i+'">'+rect(0,y-gap*.5,960,gap,'transparent')+line('M0 '+(y+gap*.5)+'h952','#dce4e8')+txt(8,y+6,j.task.slice(0,5)+(j.fixed?' ◆':''),c,16,'start')
  s+=rect(a,y-16,b-a,32,'url(#hatch)','stroke="'+c+'" stroke-width="1" opacity=".62"')+rect(l,y-14,u-l,28,c)+rect(l,y-14,u-l,28,'url(#dots)')
  if(u-l>20)s+=txt((u+l)/2,y+5,j.duration,'white',15)
  s+=rect(a,y-18,b-a,36,'transparent','data-edge="move"')+rect(a-5,y-19,10,38,'transparent','data-edge="release"')+rect(b-5,y-19,10,38,'transparent','data-edge="deadline"')+rect(a-8,y-24,16,8,'transparent','data-edge="release"')+rect(b-8,y-24,16,8,'transparent','data-edge="deadline"')
  if(index===i){
   s+=line('M'+a+' '+(y-19)+'v38M'+b+' '+(y-19)+'v38',c,2,'pointer-events="none"')
   s+='<g data-edge="duration">'+dot(u,y,7,'white',c,2)+dot(u,y,2.3,c)+'</g>'
  }
  if(j.miss)s+=txt(u+13,y+6,'!',c,21)
  s+='</g>'
 }
 put('plot',svg(w,H,s+'<g id="scan" pointer-events="none"></g>'))
 set('legend','斜纹　允许窗口　　 实色　执行段　　 橙线　唤醒　　 ◆　固定开始')
 set('usage','拖动斜纹区平移窗口，拖左右边改最早时间和期限。选中后拖白色圆点改耗时。右表可直接输入，单位 ms。')
 set('cursor',items[index].start+' – '+items[index].end+' ms')
}
function map(){
 let n=items.length,X=(t,i,h=0)=>[116+647*t/span+165*(i+.5)/n,215+302*(i+.5)/n-angle*425*t/span-h],poly=(p,c,s)=>'<path d="M'+p.map(a=>a.join(' ')).join('L')+'Z" stroke="'+s+'" fill="'+c+'"/>',
 plane=(a,b,i,j,h=0)=>[X(a,i,h),X(b,i,h),X(b,j,h),X(a,j,h)],segment=(p,q,c)=>line('M'+p.join(' ')+'L'+q.join(' '),c),max=Math.max(1,...items.map(j=>j.duration));
 let s='<defs><pattern id="pat" width="4" height="4" patternUnits="userSpaceOnUse">'+dot(1,1,.85,'#ffffffa0')+'</pattern></defs>'+poly(plane(0,span,-.5,n-.5),'#f3f6f7','#bcc8cf')
 for(let j=0;j<=n*4;j++)s+=segment(X(0,j/4-.5),X(span,j/4-.5),j%4?'#d9e1e5':'#c0cbd1')
 for(let i=0;i<=Math.round(span/step)*8;i++){
  let t=i*step/8,p=X(t,n-.5);s+=segment(X(t,-.5),p,i%8?'#dae0e5':'#acbcc9');if(!(i%8))s+=txt(p[0]+5,p[1]+22,t,'#476077',15)
 }
 for(let b of curr.batches){let [x,y]=X(b.wake,-.5);s+=segment([x,y],X(b.wake,n-.5),amber)+txt(x-6,y-10,b.wake,amber,15)}
 for(let [i,j] of items.entries()){
  let a=i-.35,b=i+.35,l=j.start,u=j.end,c=j.miss?'#c83e25':colors[i],z=Math.max(2,j.duration*102/max),p=X(0,i),q=X((l+u)/2,i,z)
  s+='<g data-row="'+i+'">'+poly(plane(0,span,i-.5,i+.5),i===index?c+'10':'transparent',i===index?c:'none')+txt(p[0]-12,p[1]+4,j.task.slice(0,6),c,16,'end')+poly(plane(j.release,j.deadline,a,b),c+'27',c)
  let front=[X(l,b),X(u,b),X(u,b,z),X(l,b,z)],side=[X(u,a),X(u,b),X(u,b,z),X(u,a,z)]
  s+=poly(front,c,'white')+poly(front,'url(#pat)','none')+poly(side,c,'white')+poly(side,'#0003','none')+poly(plane(l,u,a,b,z),c,'white')+txt(q[0],q[1]-31,j.duration+' ms',c,15)+'</g>'
 }
 put('plot',svg(980,570,s));set('legend','浅色　允许窗口　　 柱高　耗时　　 橙线　唤醒时刻');set('usage','在地形上左右拖动改变视角，点柱体检查执行时间。右表直接改动，或切回时序图拖动窗口。');set('cursor',items[index].start+' – '+items[index].end+' ms')
}
function point(e){
 let m=$('plot').querySelector('svg').getScreenCTM().inverse(),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m)
 return clip((p.x-110)/816*span,0,span)
}
$('plot').onpointerdown=e=>{
 if(e.button!==0)return
 const row=e.target.closest('[data-row]'),edge=e.target.closest('[data-edge]')?.dataset.edge
 if(row)index=+row.dataset.row
 drag={edge,start:point(e),x:e.clientX,angle,r:result,old:index};$('plot').setPointerCapture(e.pointerId);draw()
}
$('plot').onpointermove=e=>{
 if(!drag&&e.pointerType==='touch')return
 if(terrain){if(drag){angle=clip(drag.angle+(e.clientX-drag.x)*.001,-.04,.30);map()}return}
 let t=point(e),x=110+816*t/span
 if(drag?.edge){
  let jobs=clone(drag.r.jobs),j=jobs[index],delta=Math.round(t-drag.start);
  if(drag.edge==='release')j.release=clip(j.release+delta,0,j.deadline-j.duration)
  if(drag.edge==='deadline')j.deadline=clip(j.deadline+delta,j.release+j.duration,1000000)
  if(drag.edge==='move'){delta=clip(delta,-j.release,1000000-j.deadline);j.release+=delta;j.deadline+=delta}
  if(drag.edge==='duration')j.duration=clip(j.duration+delta,0,j.deadline-j.release)
  let next=code(jobs);if(next===code(result.jobs))return
  result=Wake.solve(next,result.latency);draw();set('cursor',j.release+' – '+j.deadline+' · '+j.duration+' ms');return
 }
 put('scan',line('M'+x+' 33V552','#405268',1.6))
 let live=items.find(j=>t>=j.start&&t<j.end)?.task|| (curr.batches.some(b=>t>=b.wake&&t<b.wake+result.latency)?'启动':'休眠')
 set('cursor',t.toFixed(1)+' ms · '+live)
}
$('plot').onpointerup=e=>{if(drag?.edge&&code(result.jobs)!==code(drag.r.jobs)){undo.push([drag.r,drag.old]);redo=[]}drag=null;draw()}
$('plot').onpointercancel=()=>{if(drag)result=drag.r;drag=null;draw()}
$('plot').onpointerleave=()=>{if(!drag)plot()}
act((k,v)=>{
 let jobs=clone(result.jobs),lat=result.latency;
 if(k==='sample')return apply(samples[v],1,0)
 if(k==='new'||k==='copy'){
  let n=jobs.length+1;while(jobs.some(j=>j.task==='任务'+n))n++;
  let t=Math.max(...jobs.map(j=>j.deadline))
  jobs.push({...k==='copy'?jobs[index]:{release:Math.min(t,999990),deadline:Math.min(t+10,1000000),duration:2,fixed:false},task:'任务'+n})
  return apply(code(jobs),lat,jobs.length-1)
 }
 if(k==='drop'){jobs.splice(index,1);return apply(code(jobs))}
 if(k==='undo'){redo.push(saveState());[result,index]=undo.pop()}
 if(k==='redo'){undo.push(saveState());[result,index]=redo.pop()}
 if(k==='base')mode='baseline'
 if(k==='plan')mode='plan'
 if(k==='terrain')terrain=!terrain
 if(k==='batch')index=jobs.findIndex(j=>j.task===curr.batches[v].items[0].task)
 if(k==='import')return edit('编辑任务 CSV',code(jobs),'1–8 个不同名称。最早开始、最晚完成、耗时均为整数毫秒。fixed 为 1 表示必须在最早时刻开始。',s=>apply(s,$('startCost').value,0),'<label>启动延迟 <input id="startCost" type="number" value="'+lat+'"> ms</label>','重新排程')
 if(k==='data')return save('jobs.csv','\ufeff'+code(jobs))
 if(k==='export')return save('trace.csv','\ufeff'+Wake.serialize(result))
 draw()
})
apply(samples[0],1,0)
const canvasPanel=$('magnify').previousElementSibling;
$('magnify').onclick=()=>{
 let expanded=canvasPanel.classList.toggle('expanded')
 $('magnify').textContent=expanded?'适应窗口　−':'放大细看　＋'
}
