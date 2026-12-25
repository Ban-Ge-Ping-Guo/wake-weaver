'use strict';
const CSV=(()=>{
  function parse(text,separator=','){
    if(typeof text!=='string'||text.length>5000000)throw Error('CSV 内容过长');
    const rows=[];
    const lines=text.replace(/^\uFEFF/,'').split(/\r\n?|\n/);
    while(lines.length&&lines.at(-1).trim()==='')lines.pop();
    for(let i=0;i<lines.length;i++){
      const line=lines[i],row=[];
      let value='',quoted=false,closed=false;
      for(let j=0;j<line.length;j++){
        const c=line[j];
        if(quoted){
          if(c!=='"')value+=c;
          else if(line[j+1]==='"'){value+='"';j++}
          else{quoted=false;closed=true}
        }else if(c===separator){
          row.push(value.trim());value='';closed=false;
        }else if(c==='"'&&!value&&!closed)quoted=true;
        else if(c==='"'||closed)throw Error('第 '+(i+1)+' 行引号不匹配');
        else value+=c;
      }
      if(quoted)throw Error('第 '+(i+1)+' 行引号未闭合');
      row.push(value.trim());
      if(rows.length&&row.length!==rows[0].length)throw Error('第 '+(i+1)+' 行列数不一致');
      rows.push(row);
    }
    if(!rows.length)throw Error('CSV 内容为空');
    return rows;
  }
  function stringify(rows){
    return rows.map(row=>row.map(v=>{
      let s=String(v);
      if(typeof v==='string'&&/^\s*[=+@-]/.test(s))s="'"+s;
      return /[",\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
    }).join(',')).join('\r\n');
  }
  return {parse,stringify};
})();
if(typeof module!=='undefined')module.exports=CSV;
