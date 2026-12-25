const test=require('node:test');
const assert=require('node:assert/strict');
const {solve,serialize}=require('../core');
const csv=require('../csv');
const head='task,release,deadline,duration,fixed\n';
test('windows need two wake points',()=>{
 const {plan}=solve(head+'a,10,16,0,0\nb,14,20,0,0\nc,19,23,0,0',0);
 assert.equal(plan.wakes,2);
});
test('overlap does not guarantee a feasible serial order',()=>{
 assert.equal(solve(head+'a,10,16,5,0\nb,12,17,5,0',1).plan,null);
});
test('latency, fixed jobs and out-of-order execution',()=>{
 const x=solve(head+'a,5,20,8,0\nb,6,7,1,1',2);
 assert.equal(x.baseline.missed,1);
 assert.equal(x.plan.wakes,1);
 assert.equal(x.plan.batches[0].items[0].start,6);
 assert.equal(x.plan.missed,0);
 assert.equal(solve(head+'a,0,10,1,1',1).plan,null);
});
test('quoted labels and export',()=>{
 const x=solve('\ufeff'+head+'"a,b",5,15,1,0',1);
 assert.equal(csv.parse(serialize(x))[2][4],'a,b');
});
test('invalid rows are rejected',()=>{
 for(const bad of ['a,1,,2,0','a,1,2,3,0','a,1,5,1,2','a,1,4,1,0\na,2,6,1,1','=x,1,3,1,0'])
 assert.throws(()=>solve(head+bad,0));
});
// Independent oracle enumerating every order and every batch cut.
function brute(jobs,L){
 let best=Infinity;
 function visit(rest,time,count){
  if(!rest.length){best=Math.min(best,count);return}
  function grow(todo,order){
   for(let i=0;i<todo.length;i++){
    const next=[...order,todo[i]],left=todo.filter((_,k)=>k!==i);
    for(let wake=time;wake<=15;wake++){
     let t=wake+L,ok=true;
     for(const j of next){
      if(t<j.release||j.fixed&&t!==j.release||t+j.duration>j.deadline){ok=false;break}
      t+=j.duration;
     }
     if(ok){visit(left,t,count+1);break}
    }
    grow(left,next);
   }
  }
  grow(rest,[]);
 }
 visit(jobs,0,0);
 return best;
}
test('five-task cases agree with an independent integer-time oracle',()=>{
 for(let k=0;k<8;k++){
  const rows=Array.from({length:5},(_,i)=>[i,(k+i*3)%8,10+(k+i)%5,i%3,+(i===k)].join(','));
  const result=solve(head+rows.join('\n'),k%3);
  assert.equal(result.plan?.wakes??Infinity,brute(result.jobs,k%3));
 }
});
