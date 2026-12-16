// Only split recognized source formats. Unknown passages remain verbatim.
const Reading = (() => {
  const esc = value => escapeHtml(String(value));
  const para = text => '<p>'+esc(text)+'</p>';
  function table(caption, columns, rows, numeric = false) {
    const head=columns.map(c=>'<th scope="col">'+esc(c)+'</th>').join('');
    const body=rows.map(row=>'<tr>'+row.map((cell,i)=>{
      const tag=i?'td':'th scope="row"';
      const label=i?'<span class="rd-label" aria-hidden="true">'+esc(columns[i])+'</span>':'';
      return '<'+tag+'>'+label+'<span>'+esc(cell)+'</span></'+(i?'td':'th')+'>';
    }).join('')+'</tr>').join('');
    return '<table class="rd-table'+(numeric?' rd-numeric':'')+'">'+
      (caption?'<caption>'+esc(caption)+'</caption>':'')+
      '<thead><tr>'+head+'</tr></thead><tbody>'+body+'</tbody></table>';
  }
  function fields(raw) {
    if (!raw) return '';
    const lines=raw.split(/\n|\s+\|\s+/);
    const pairs=lines.map(line=>line.match(/^([^:]{1,32})\s*:\s+(.+)$/));
    if (!pairs.every(Boolean)) return '<div class="rd-meta">'+esc(lines.join('\n'))+'</div>';
    return '<dl class="rd-fields">'+pairs.map(([,key,value])=>
      '<div><dt>'+esc(key.trim())+'</dt><dd>'+esc(value)+'</dd></div>').join('')+'</dl>';
  }
  function list(items,ordered=false) {
    const tag=ordered?'ol':'ul';
    return '<'+tag+'>'+items.map(s=>'<li>'+esc(s.trim())+'</li>').join('')+'</'+tag+'>';
  }
  function sourceTable(lines) {
    const caption=lines[0].startsWith('|')?'':lines.shift();
    const cells=line=>line.slice(1,-1).split('|').map(s=>s.trim());
    if (lines.length<3 || !lines.every(line=>line.startsWith('|') && line.endsWith('|'))) return '';
    let headings=cells(lines[0]), rows=lines.slice(2).map(cells);
    if (!rows.length || !cells(lines[1]).every(s=>/^:?-{3,}:?$/.test(s)) ||
        !rows.every(row=>row.length===headings.length)) return '';
    let style='';
    if(headings.join('/')==='Time/Route/Airline/Flight'){
      const times=rows.map(r=>r[0].match(/^Depart (\d+:\d+) Arrive (\d+:\d+)$/));
      if(times.every(Boolean)){
        headings=['Flight','Airline','Route','Depart','Arrive'];
        rows=rows.map(([,route,airline,flight],i)=>[flight,airline,route,times[i][1],times[i][2]]);
        style='rd-flights';
      }
    }else if(headings[0]==='Time') style='rd-agenda';
    else if(headings[0]==='Item') style='rd-bill';
    else if(headings[0]==='Doctor'){
      const parts=rows.map(r=>r[0].split(' - '));
      if(parts.every(p=>p.length===2)){
        headings=['Doctor','Specialty','Office'];
        rows=rows.map((r,i)=>[...parts[i],r[1]]);
      }
    }
    return table(caption,headings,rows,style==='rd-bill').replace('class="rd-table','class="rd-table '+style);
  }
  function block(raw) {
    const [first,...rest]=raw.split('\n');
    const title='<h4>'+esc(first)+'</h4>';
    if (first.startsWith('|') || rest[0]?.startsWith('|')) {
      return sourceTable([first,...rest]) || para(raw);
    }
    if (first.startsWith('Customer Service:') && rest.length) return fields(raw);
    if (/^(WEDNESDAY|THURSDAY|FRIDAY), /.test(first))
      return '<h4 class="rd-day">'+esc(first)+'</h4>'+block(rest.join('\n'));
    if (/^\d+ [ap]\.m\./.test(first) && rest.length)
      return '<section class="rd-event">'+title+para(rest.join('\n'))+'</section>';

    if (first.startsWith('Validity:') && rest.length) {
      const rows=rest.filter(s=>!s.startsWith('*')).map(s=>s.split(': '));
      if (rows.every(r=>r.length===2)) return table(first,['Suite','Rate'],rows,true)+rest.filter(s=>s.startsWith('*')).map(para).join('');
    }
    if (first.startsWith('Price List (') || /^(City|Country) Guide Books/.test(first)) {
      const [pattern,labels]=first.startsWith('Price')
        ? [/^• (.+?): (\$[\d.]+) \/ (\$[\d.]+)$/,['Model','Regular price','Discount price']]
        : first.startsWith('City')
          ? [/^• (.+) \(ref\. (\d+)\)$/,['Title','Ref.']]
          : [/^• (.+) — ref\. (\d+) — (\$[\d.]+)$/,['Title','Ref.','Price']];
      const rows=rest.map(s=>s.match(pattern));
      if (rows.length && rows.every(Boolean)) return table(first,labels,rows.map(m=>m.slice(1)),true);
    }
    if (rest[0]?.startsWith('Entry deadline:') && rest[1]?.startsWith('Entry fee:') && rest.length===2) {
      const dates=rest[0].slice(16).split(' | ').map(s=>s.split(' - '));
      const fees=rest[1].slice(11).split(', ');
      if (dates.length===fees.length && dates.every(d=>d.length===2))
        return para(first)+table('',['Period','Entry deadline','Entry fee'],dates.map(([name,date],i)=>[name,date,fees[i]]));
    }
    if (first.startsWith('Name:') && first.includes(' | ') && rest.length) {
      const answers=rest.map(s=>s.match(/^(.+?\?) (.+?) \(Options: (.+)\)$/));
      if (answers.every(Boolean)) return fields(first)+answers.map(([,q,a,opts])=>
        '<section class="rd-survey"><h4>'+esc(q)+'</h4><strong>'+esc(a)+'</strong><p>Options: '+esc(opts)+'</p></section>').join('');
    }
    if (first==='SHOWTIMES:' && rest.every(s=>s.includes(': ')))
      return table(first,['Day','Time'],rest.map(s=>s.split(': ')));
    if (raw.includes(' ... ') && raw.split('\n').every(s=>s.includes(' ... ')))
      return table('',['Role','Name'],raw.split('\n').map(s=>s.split(' ... ')));
    if (first==='Exhibits:' && rest.some(s=>s.startsWith('•')))
      return title+list(rest.filter(s=>s.startsWith('•')).join('').split('•').filter(Boolean))+rest.filter(s=>!s.startsWith('•')).map(para).join('');
    if (rest.length && rest.every(s=>s.startsWith('• '))) return title+list(rest.map(s=>s.slice(2)));
    if (raw.startsWith('1. ') && rest.every((s,i)=>s.startsWith((i+2)+'. ')))
      return list(raw.split('\n').map(s=>s.replace(/^\d+\. /,'')),true);
    if (raw.includes(' | ') && !rest.length) return fields(raw);
    if (/^(Duties|Requirements|Starring): /.test(raw))
      return '<p><b>'+esc(first.split(':')[0])+':</b> '+esc(raw.slice(first.indexOf(':')+2))+'</p>';
    if (rest.length && first.length<48 && (first.endsWith(':') || rest[0].length>95))
      return title+para(rest.join('\n'));
    return para(raw);
  }
  return {fields,block};
})();
