const projects = {
  assets:{number:'02',type:'ASSET MANAGEMENT',title:'Asset Ledger',icon:'box',
    intro:'A searchable device register for tracking ownership, location, and lifecycle status.',
    design:'A small browser-based register models each device as a unique asset record. Updates persist locally and the current register can be exported as CSV.',
    scope:'Sample data stays in this browser. Connect a managed inventory source and add role-based access before using real employee or device data.'},
  logs:{number:'03',type:'SYSTEM DIAGNOSTICS',title:'Log Lens',icon:'activity',
    intro:'A focused log inspection tool for finding repeated errors and reviewing event severity.',
    design:'The parser reads timestamped text lines, extracts severity and message, and groups repeated messages. Unrecognized lines remain visible as unparsed events.',
    scope:'Supports the documented plain-text format. Processing happens in the browser and log contents are not sent to a server.'},
  access:{number:'04',type:'IDENTITY GOVERNANCE',title:'Access Review',icon:'shield',
    intro:'A lightweight review queue for recording entitlement decisions and supporting evidence.',
    design:'Each entitlement starts pending. A reviewer records a decision and rationale, creating a local review history for the sample dataset.',
    scope:'This tool records review decisions only. It does not grant or revoke directory access. Production reviews need authenticated reviewers and durable audit storage.'},
  lab:{number:'LAB',type:'SYSTEMS LAB',title:'Operations Lab',icon:'network',
    intro:'A repeatable sandbox for testing service desk, identity, and endpoint workflows.',
    design:'The lab uses a loopback service desk and an isolated sample endpoint. Seeded identities make walkthroughs reproducible. The optional Windows directory adapter is configured separately.',
    scope:'The default directory is a fixture and the endpoint is a health-check simulator. Real Active Directory and RDP require an authorized Windows environment.'}
};
const id=new URLSearchParams(location.search).get('id');
const p=projects[id];
const main=document.getElementById('project-main');
const dialog=document.getElementById('project-modal');
const dialogContent=document.getElementById('project-modal-content');
let assetData=readStore('cj-assets-v1',[
  {id:'LT-104',name:'Dell Latitude 5440',owner:'Jordan Lee',location:'Finance',status:'In service'},
  {id:'DT-208',name:'OptiPlex 7010',owner:'Morgan Patel',location:'Operations',status:'In service'},
  {id:'LT-115',name:'ThinkPad T14',owner:'Unassigned',location:'Stockroom',status:'Available'},
  {id:'MN-031',name:'24-inch monitor',owner:'Unassigned',location:'Repair bench',status:'Repair'}
]);
let accessData=readStore('cj-access-v1',[
  {id:1,user:'Jordan Lee',group:'Finance Shared',level:'Read',decision:'Pending',reason:''},
  {id:2,user:'Morgan Patel',group:'Operations Reports',level:'Edit',decision:'Pending',reason:''},
  {id:3,user:'Taylor Brooks',group:'Support Queue',level:'Manage',decision:'Pending',reason:''}
]);
let reviewHistory=readStore('cj-access-history-v1',[]);
let labChecks=readStore('cj-lab-checks-v1',[]);
let assetQuery='', logFilter='All';
const sampleLogs='2026-10-12T08:15:01Z INFO Service started\n2026-10-12T08:16:22Z WARN Disk space below threshold\n2026-10-12T08:17:03Z ERROR Directory lookup timed out\n2026-10-12T08:17:14Z ERROR Directory lookup timed out\n2026-10-12T08:19:30Z INFO Retry succeeded';
let logText=sampleLogs, parsed=[];
const labSteps=[
  ['Start the environment','From the repository root, run docker compose -f lab/compose.yml up --build.'],
  ['Verify the endpoint','Open http://127.0.0.1:8081/health and confirm the response reports healthy.'],
  ['Connect the workspace','Open http://127.0.0.1:8080/desk.html and connect using the lab token in the compose file.'],
  ['Run an identity lookup','Search for Jordan in Directory and confirm the seeded account appears.'],
  ['Resolve a ticket','Create a ticket, assign an owner, and move it to Resolved. Check Activity for the record.'],
  ['Stop the environment','Run docker compose -f lab/compose.yml down when the walkthrough is complete.']
];
function btn(action,text,style='secondary') {return '<button type="button" class="button '+style+'" data-action="'+action+'">'+esc(text)+'</button>';}
function field(name,title,control) {return '<label>'+esc(title)+control.replace('NAME','name="'+name+'"')+'</label>';}
function select(name,values,selected) {return '<select name="'+name+'">'+values.map(v=>'<option'+(v===selected?' selected':'')+'>'+esc(v)+'</option>').join('')+'</select>';}
function openForm(title,kind,fields,submit) {
  dialogContent.innerHTML='<div class="modal-head"><h2>'+esc(title)+'</h2><button class="icon-button" data-action="close" aria-label="Close">'+icon('close')+'</button></div><form class="form-grid" data-form="'+kind+'">'+fields+'<div class="form-actions"><button type="submit" class="button primary">'+esc(submit)+'</button></div></form>';
  dialog.showModal();
}
function shell() {
  if(!p){main.innerHTML='<h1>Project not found</h1><a class="text-link" href="index.html#work">Return to projects</a>';return;}
  document.title=p.title+' — Clarence Jackson';
  main.innerHTML='<div class="project-heading"><a class="text-link" href="index.html#work">← Project index</a><div class="eyebrow"><span class="line"></span> '+esc(p.type)+' / '+p.number+'</div><h1>'+esc(p.title)+'<span class="period">.</span></h1><p>'+esc(p.intro)+'</p></div>'+
    '<div class="split-panel"><section class="panel"><div class="eyebrow"><span class="line"></span> INTERACTIVE WORKSPACE</div><div id="demo"></div></section>'+
    '<aside><div class="panel"><div class="project-icon">'+icon(p.icon)+'</div><h2 style="margin-top:14px">Implementation</h2><p class="muted">'+esc(p.design)+'</p></div><div class="panel"><h2>Scope</h2><p class="muted">'+esc(p.scope)+'</p></div>'+
    (id==='lab'?'<div class="panel"><a class="button secondary" href="desk.html">Open service desk '+icon('arrow-right')+'</a></div>':'')+'</aside></div>';
  renderDemo();
}
function renderDemo() {
  const el=document.getElementById('demo'); if(!el) return;
  if(id==='assets') {
    el.innerHTML='<div class="workspace-heading" style="margin-top:10px"><h2 style="font-size:25px">Device register</h2>'+btn('add-asset','Add asset','primary')+'</div>'+
      '<div class="toolbar"><input id="asset-search" placeholder="Search devices…" aria-label="Search devices" value="'+esc(assetQuery)+'">'+btn('export','Export CSV')+'</div><div id="asset-table"></div>';
    renderAssets();
  } else if(id==='logs') {
    el.innerHTML='<h2 style="font-size:25px;margin-top:12px">Log analyzer</h2><form class="form-grid" data-form="logs"><label>Log input<textarea name="logs" rows="7" required maxlength="100000">'+esc(logText)+'</textarea></label><div class="form-actions">'+btn('sample-logs','Load sample')+'<button class="button primary" type="submit">Analyze</button></div></form><div id="log-results"></div>';
    renderLogs();
  } else if(id==='access') {
    const pending=accessData.filter(x=>x.decision==='Pending').length;
    el.innerHTML='<h2 style="font-size:25px;margin-top:12px">Review queue</h2><p class="muted">'+pending+' pending · '+(accessData.length-pending)+' reviewed</p><div class="article-grid">'+accessData.map(a=>
      '<div class="panel"><h3>'+esc(a.user)+'</h3><p class="muted">'+esc(a.group)+' · '+esc(a.level)+'</p><span class="badge">'+esc(a.decision)+'</span>'+
      (a.reason?'<p class="detail-text">'+esc(a.reason)+'</p>':'')+'<div class="form-actions">'+
      '<button class="button secondary" data-review="'+a.id+'">Review</button></div></div>').join('')+'</div>'+
      '<h3 style="margin-top:20px">Review history</h3>'+(reviewHistory.length?reviewHistory.map(h=>'<div class="history-item"><span class="muted">'+formatDate(h.created)+'</span><p>'+esc(h.detail)+'</p></div>').join(''):'<p class="muted">No decisions recorded.</p>')+
      '<div class="form-actions">'+btn('reset-access','Reset sample')+'</div>';
  } else if(id==='lab') {
    el.innerHTML='<h2 style="font-size:25px;margin-top:12px">Lab walkthrough</h2><p class="muted">'+labChecks.length+' of '+labSteps.length+' steps checked</p>'+
      '<div class="lab-progress"><span style="width:'+labChecks.length/labSteps.length*100+'%"></span></div>'+
      labSteps.map((s,i)=>'<label class="lab-step"><input type="checkbox" data-step="'+i+'" '+(labChecks.includes(i)?'checked':'')+'><span><b>'+esc(s[0])+'</b><small>'+esc(s[1])+'</small></span></label>').join('')+
      '<div class="form-actions">'+btn('reset-lab','Reset checklist')+'</div>';
  }
}
function renderAssets() {
  const rows=assetData.filter(a=>Object.values(a).join(' ').toLowerCase().includes(assetQuery.toLowerCase()));
  document.getElementById('asset-table').innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>Device</th><th>Owner</th><th>Status</th><th></th></tr></thead><tbody>'+
    rows.map(a=>'<tr><td><span class="row-id">'+esc(a.id)+'</span>'+esc(a.name)+'<span class="row-id">'+esc(a.location)+'</span></td><td>'+esc(a.owner)+'</td><td><span class="badge">'+esc(a.status)+'</span></td><td><button class="row-button" data-asset="'+esc(a.id)+'">Edit</button></td></tr>').join('')+'</tbody></table></div>':'<div class="panel empty">No matching devices.</div>';
}
function assetForm(a) {
  const val=(name,value,required=true)=>'<input NAME maxlength="100" '+(required?'required':'')+' value="'+esc(value)+'">';
  openForm(a?'Edit asset':'Add asset','asset',
    (a?'<input type="hidden" name="original" value="'+esc(a.id)+'">':'')+
    field('id','Asset ID',val('id',a?.id||''))+field('name','Device name',val('name',a?.name||''))+
    field('owner','Owner',val('owner',a?.owner||'Unassigned'))+field('location','Location',val('location',a?.location||''))+
    field('status','Lifecycle status',select('status',['Available','In service','Repair','Retired'],a?.status||'Available')),'Save asset');
}
function parseLogs() {
  parsed=logText.split(/\r?\n/).filter(x=>x.trim()).map(line=>{
    const match=line.match(/^(\S+)\s+(INFO|WARN|ERROR|DEBUG)\s+(.+)$/i);
    return match?{time:match[1],level:match[2].toUpperCase(),message:match[3]}:{time:'—',level:'Unparsed',message:line};
  });
}
function renderLogs() {
  parseLogs();
  const levels=['All','INFO','WARN','ERROR','DEBUG','Unparsed'];
  const count=parsed.filter(x=>x.level==='ERROR').length;
  const groups=Object.entries(parsed.reduce((acc,x)=>{const k=x.level+' · '+x.message; acc[k]=(acc[k]||0)+1;return acc;},{})).filter(x=>x[1]>1).sort((a,b)=>b[1]-a[1]);
  const rows=parsed.filter(x=>logFilter==='All'||x.level===logFilter);
  document.getElementById('log-results').innerHTML='<div class="metrics" style="margin-top:20px"><div class="metric"><span>Events</span><strong>'+parsed.length+'</strong></div><div class="metric"><span>Errors</span><strong>'+count+'</strong></div><div class="metric"><span>Repeated groups</span><strong>'+groups.length+'</strong></div></div>'+
    '<div class="toolbar"><label>Severity <select id="log-filter">'+levels.map(l=>'<option '+(l===logFilter?'selected':'')+'>'+l+'</option>').join('')+'</select></label></div>'+
    (rows.length?'<div class="table-wrap"><table><thead><tr><th>Time</th><th>Level</th><th>Message</th></tr></thead><tbody>'+rows.map(x=>'<tr><td>'+esc(x.time)+'</td><td><span class="badge">'+esc(x.level)+'</span></td><td style="white-space:normal;overflow-wrap:anywhere">'+esc(x.message)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="muted">No events match.</p>')+
    (groups.length?'<h3 style="margin-top:18px">Recurring events</h3>'+groups.map(([k,n])=>'<div class="history-item">'+esc(k)+' <span class="badge">× '+n+'</span></div>').join(''):'');
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b)return;
  if(b.dataset.asset) assetForm(assetData.find(a=>a.id===b.dataset.asset));
  else if(b.dataset.review) {
    const a=accessData.find(x=>x.id===Number(b.dataset.review));
    openForm('Review '+a.user,'review','<input type="hidden" name="id" value="'+a.id+'"><p class="muted">'+esc(a.group)+' · '+esc(a.level)+'</p>'+
      field('decision','Decision',select('decision',['Approved','Revoke recommended','Needs follow-up'],a.decision))+
      field('reason','Review rationale','<textarea NAME required maxlength="1000">'+esc(a.reason)+'</textarea>'),'Record decision');
  } else switch(b.dataset.action) {
    case 'close':dialog.close();break;
    case 'add-asset':assetForm();break;
    case 'export': {
      const cols=['id','name','owner','location','status'];
      const csv=[cols.join(','),...assetData.map(a=>cols.map(k=>'"'+String(a[k]).replace(/^[=+@-]/,"'$&").replace(/"/g,'""')+'"').join(','))].join('\n');
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a=document.createElement('a');a.href=url;a.download='asset-ledger.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break;
    }
    case 'sample-logs':logText=sampleLogs;logFilter='All';renderDemo();break;
    case 'reset-access':if(confirm('Reset the sample review queue and history?')){localStorage.removeItem('cj-access-v1');localStorage.removeItem('cj-access-history-v1');location.reload();}break;
    case 'reset-lab':labChecks=[];writeStore('cj-lab-checks-v1',labChecks);renderDemo();break;
  }
});
document.addEventListener('input',e=>{if(e.target.id==='asset-search'){assetQuery=e.target.value;renderAssets();}});
document.addEventListener('change',e=>{
  if(e.target.id==='log-filter'){logFilter=e.target.value;renderLogs();}
  if(e.target.dataset.step!==undefined){const n=Number(e.target.dataset.step);labChecks=e.target.checked?[...labChecks,n]:labChecks.filter(x=>x!==n);writeStore('cj-lab-checks-v1',labChecks);renderDemo();}
});
document.addEventListener('submit',e=>{
  const f=e.target;if(!f.dataset.form)return;e.preventDefault();
  const b=Object.fromEntries(new FormData(f));
  if(f.dataset.form==='asset') {
    b.id=b.id.trim(); if(!b.id||assetData.some(a=>a.id===b.id&&a.id!==b.original)){notify('Asset ID must be unique.');return;}
    const original=b.original;delete b.original;
    if(original) assetData=assetData.map(a=>a.id===original?b:a);else assetData.unshift(b);
    writeStore('cj-assets-v1',assetData);dialog.close();renderDemo();notify('Asset saved');
  } else if(f.dataset.form==='logs') {logText=b.logs;logFilter='All';renderLogs();notify('Analysis complete');}
  else if(f.dataset.form==='review') {
    const a=accessData.find(x=>x.id===Number(b.id));a.decision=b.decision;a.reason=b.reason;
    reviewHistory.unshift({created:stamp(),detail:a.user+' · '+a.group+' · '+a.decision+' · '+a.reason});
    writeStore('cj-access-v1',accessData);writeStore('cj-access-history-v1',reviewHistory);dialog.close();renderDemo();notify('Review recorded');
  }
});
shell();
