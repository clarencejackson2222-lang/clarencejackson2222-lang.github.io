const storageKey = 'cj-service-desk-v1';
let state = readStore(storageKey, seedDesk()), token = '', view = 'overview', filter = '', statusFilter = 'All', directoryResults = null;
const content = document.getElementById('workspace-content');
const modal = document.getElementById('modal');
const modalContent = document.getElementById('modal-content');
const statuses = ['Open','In progress','Resolved'], priorities = ['Low','Normal','High','Urgent'], categories = ['Endpoint','Identity','Network','Software','Other'];
const label = id => 'SD-' + String(id).padStart(4,'0');
const options = (items, selected) => items.map(v => '<option'+(v===selected?' selected':'')+'>'+esc(v)+'</option>').join('');
const badge = value => '<span class="badge '+(value==='Resolved'?'resolved':value==='In progress'?'progress':value==='Urgent'||value==='High'?'urgent':'')+'">'+esc(value)+'</span>';
const head = (title, subtitle, action='') => '<div class="workspace-heading"><div><div class="eyebrow"><span class="line"></span> SERVICE DESK</div><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></div>'+action+'</div>';
const action = (name, text, ico='plus') => '<button class="button primary" data-action="'+name+'">'+icon(ico)+esc(text)+'</button>';
const field = (name, title, input) => '<label>'+esc(title)+input.replace('NAME', 'name="'+name+'"')+'</label>';
const input = (name, max=100, required=true) => '<input name="'+name+'" maxlength="'+max+'" '+(required?'required':'')+'>';
const select = (name, values, selected) => '<select name="'+name+'">'+options(values,selected)+'</select>';
const area = (name, max=4000) => '<textarea name="'+name+'" maxlength="'+max+'" required></textarea>';
function showModal(title, body) {
  modalContent.innerHTML = '<div class="modal-head"><h2>'+esc(title)+'</h2><button class="icon-button" type="button" data-action="close" aria-label="Close">'+icon('close')+'</button></div>'+body;
  if (!modal.open) modal.showModal();
}
function form(type, fields, title) {
  return '<form class="form-grid" data-form="'+type+'">'+fields+'<div class="form-actions"><button class="button primary" type="submit">'+esc(title)+'</button></div></form>';
}
async function api(path, method='GET', body) {
  const response = await fetch(path, {method, headers:{Authorization:'Bearer '+token, ...(body?{'Content-Type':'application/json'}:{})}, ...(body?{body:JSON.stringify(body)}:{})});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed');
  return result;
}
async function reload() { if (token) state = await api('/api/state'); else writeStore(storageKey,state); }
function localMutation(path, method, body) {
  const nextId = items => Math.max(0,...items.map(x=>x.id))+1;
  const log = (event,detail) => state.audit.unshift({id:nextId(state.audit),event,detail,created:stamp()});
  if (path==='/api/tickets' && method==='POST') {
    const id=nextId(state.tickets); state.tickets.unshift({...body,id,status:'Open',assignee:'',created:stamp()}); log('Ticket created',label(id));
  } else if (/^\/api\/tickets\/\d+$/.test(path) && method==='PATCH') {
    const t=state.tickets.find(t=>t.id===Number(path.split('/')[3])); if(!t) throw new Error('Ticket not found');
    if(t.status==='Resolved' && !['Resolved','Open'].includes(body.status)) throw new Error('Reopen the ticket first');
    Object.assign(t,body); log('Ticket updated',label(t.id)+' · '+t.status);
  } else if (/^\/api\/tickets\/\d+\/comments$/.test(path)) {
    const id=Number(path.split('/')[3]); state.comments.unshift({id:nextId(state.comments),ticket_id:id,body:body.body,created:stamp()}); log('Comment added',label(id));
  } else if (path==='/api/articles') {
    state.articles.unshift({...body,id:nextId(state.articles),created:stamp()}); log('Article created','Knowledge base');
  } else throw new Error('This action requires a connected workspace');
}
async function mutate(path, method, body) {
  const result = token ? await api(path,method,body) : localMutation(path,method,body);
  await reload(); return result;
}
function ticketTable(items) {
  if (!items.length) return '<div class="panel empty">No tickets match this view.</div>';
  return '<div class="table-wrap"><table><thead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Assignee</th></tr></thead><tbody>'+
    items.map(t=>'<tr><td><button class="row-button" data-ticket="'+t.id+'"><span class="row-id">'+label(t.id)+'</span>'+esc(t.title)+'</button></td><td>'+esc(t.category)+'</td><td>'+badge(t.priority)+'</td><td>'+badge(t.status)+'</td><td>'+esc(t.assignee||'Unassigned')+'</td></tr>').join('')+'</tbody></table></div>';
}
function renderTickets() {
  const query=filter.toLowerCase();
  const items=state.tickets.filter(t=>(statusFilter==='All'||t.status===statusFilter)&&[t.title,t.requester,t.category,label(t.id)].join(' ').toLowerCase().includes(query));
  document.getElementById('ticket-table').innerHTML=ticketTable(items);
}
function render() {
  document.querySelectorAll('[data-view]').forEach(b=>{b.classList.toggle('selected',b.dataset.view===view); b.setAttribute('aria-current',b.dataset.view===view?'page':'false');});
  document.getElementById('mode-label').textContent=token?'Connected workspace':'Browser demo';
  if(view==='overview') {
    const count=s=>state.tickets.filter(t=>t.status===s).length;
    content.innerHTML=head('Ticket overview','A live view of the current workspace.',action('new-ticket','New ticket'))+
      '<div class="metrics">'+statuses.map(s=>'<div class="metric"><span>'+s+'</span><strong>'+String(count(s)).padStart(2,'0')+'</strong></div>').join('')+'</div>'+
      '<div class="workspace-heading"><div><h2 style="font-size:26px">Recent tickets</h2></div><button class="text-link row-button" data-view="tickets">All tickets →</button></div>'+ticketTable(state.tickets.slice(0,6));
  } else if(view==='tickets') {
    content.innerHTML=head('Tickets','Search, assign, and resolve support requests.',action('new-ticket','New ticket'))+
      '<div class="toolbar"><input id="ticket-search" aria-label="Search tickets" placeholder="Search tickets…" value="'+esc(filter)+'"><select id="status-filter" aria-label="Filter status">'+options(['All',...statuses],statusFilter)+'</select></div><div id="ticket-table"></div>';
    renderTickets();
  } else if(view==='directory') {
    content.innerHTML=head('Directory lookup',state.directoryMode+' · Read-only identity search.')+
      '<div class="panel">'+form('directory',field('query','Name, account, or department','<input name="query" minlength="2" maxlength="60" required placeholder="Search directory">'),'Search directory')+'</div><div id="directory-results"></div>';
    renderDirectory();
  } else if(view==='remote') {
    content.innerHTML=head('Remote access','Prepare a Remote Desktop connection for an approved device.')+
      '<div class="notice">'+(state.remoteEnabled?'RDP files are generated from the server’s approved inventory. Confirm authorization before opening a session.':'Demo inventory. Configure the local server with an approved inventory to generate real RDP files.')+'</div>'+
      '<div class="article-grid">'+state.assets.map(a=>'<div class="panel"><h3>'+esc(a.name)+'</h3><p class="muted">'+esc(a.id)+' · '+esc(a.host)+'</p><button class="button secondary" data-remote="'+esc(a.id)+'">Prepare session '+icon('arrow-right')+'</button></div>').join('')+'</div>';
  } else if(view==='knowledge') {
    content.innerHTML=head('Knowledge base','Support procedures and troubleshooting notes.',action('new-article','New article'))+
      '<div class="article-grid">'+state.articles.map(a=>'<article class="panel"><h3>'+esc(a.title)+'</h3><p class="detail-text">'+esc(a.body)+'</p><span class="muted">'+formatDate(a.created)+'</span></article>').join('')+'</div>';
  } else if(view==='activity') {
    content.innerHTML=head('Activity log','Recorded changes in this workspace.')+
      '<div class="table-wrap"><table><thead><tr><th>Event</th><th>Detail</th><th>Time</th></tr></thead><tbody>'+
      state.audit.map(a=>'<tr><td>'+esc(a.event)+'</td><td>'+esc(a.detail)+'</td><td>'+formatDate(a.created)+'</td></tr>').join('')+'</tbody></table></div>';
  } else if(view==='settings') {
    content.innerHTML=head('Workspace settings','Connect to a local service desk server or use the browser demo.')+
      '<div class="panel"><h3>Local server</h3><p class="muted">Start server.py, open this workspace from the server address, and enter the token printed in the terminal. The token stays in memory for this page session.</p>'+
      form('connect','<label>Workspace token<input type="password" name="token" required autocomplete="off"></label>','Connect')+
      (token?'<p><button class="button secondary" data-action="disconnect">Disconnect</button></p>':'')+'</div>'+
      '<div class="panel"><h3>Browser demo</h3><p class="muted">Demo changes are stored on this browser only.</p><button class="button secondary" data-action="reset">Reset demo data</button></div>';
  }
}
function renderDirectory() {
  const el=document.getElementById('directory-results'); if(!el||!directoryResults) return;
  el.innerHTML=directoryResults.length?'<div class="article-grid">'+directoryResults.map(p=>'<div class="panel"><h3>'+esc(p.name)+'</h3><p class="muted">'+esc(p.account)+' · '+esc(p.department||'No department')+'</p>'+badge(p.enabled?'Enabled':'Disabled')+'</div>').join('')+'</div>':'<div class="panel empty">No matching identities.</div>';
}
function newTicket() {
  showModal('New ticket',form('new-ticket',
    field('title','Title',input('title',120))+field('requester','Requester',input('requester',100))+
    '<div class="form-row">'+field('category','Category',select('category',categories,'Endpoint'))+field('priority','Priority',select('priority',priorities,'Normal'))+'</div>'+
    field('description','Description',area('description')),'Create ticket'));
}
function ticketDetail(id) {
  const t=state.tickets.find(x=>x.id===id); if(!t) return;
  const comments=state.comments.filter(c=>c.ticket_id===id).slice().reverse();
  const allowed=t.status==='Resolved'?['Resolved','Open']:statuses;
  showModal(label(id)+' · '+t.title,
    '<p class="muted">'+esc(t.requester)+' · '+esc(t.category)+' · '+formatDate(t.created)+'</p><p class="detail-text">'+esc(t.description)+'</p>'+
    form('update-ticket','<input type="hidden" name="id" value="'+id+'"><div class="form-row">'+
    field('status','Status',select('status',allowed,t.status))+field('priority','Priority',select('priority',priorities,t.priority))+'</div>'+
    field('assignee','Assignee','<input name="assignee" maxlength="100" value="'+esc(t.assignee)+'">'),'Save changes')+
    '<h3>Notes</h3>'+comments.map(c=>'<div class="history-item"><span class="muted">'+formatDate(c.created)+'</span><p class="detail-text">'+esc(c.body)+'</p></div>').join('')+
    form('comment','<input type="hidden" name="id" value="'+id+'">'+field('body','Add a note',area('body')),'Add note'));
}
document.addEventListener('click', async e=>{
  const b=e.target.closest('button'); if(!b) return;
  try {
    if(b.dataset.view) { view=b.dataset.view; filter=''; statusFilter='All'; directoryResults=null; render(); }
    else if(b.dataset.ticket) ticketDetail(Number(b.dataset.ticket));
    else if(b.dataset.remote) {
      const a=state.assets.find(x=>x.id===b.dataset.remote);
      showModal('Prepare remote session','<p class="muted">'+esc(a.name)+' · '+esc(a.host)+'</p>'+form('remote',
        '<input type="hidden" name="assetId" value="'+esc(a.id)+'">'+field('reason','Reason for access',input('reason',300))+
        '<label><span><input type="checkbox" required> I have authorization to access this device.</span></label>',
        state.remoteEnabled?'Download RDP file':'Record demo session'));
    } else if(b.dataset.action==='close') modal.close();
    else if(b.dataset.action==='new-ticket') newTicket();
    else if(b.dataset.action==='new-article') showModal('New knowledge article',form('article',field('title','Title',input('title',120))+field('body','Procedure',area('body',10000)),'Publish article'));
    else if(b.dataset.action==='disconnect') { token=''; state=readStore(storageKey,seedDesk()); render(); notify('Disconnected'); }
    else if(b.dataset.action==='reset' && confirm('Reset all browser demo tickets, notes, and articles?')) {
      state=seedDesk(); writeStore(storageKey,state); if(!token) render(); notify('Browser demo reset');
    }
  } catch(err) { notify(err.message); }
});
document.addEventListener('input',e=>{if(e.target.id==='ticket-search'){filter=e.target.value;renderTickets();}});
document.addEventListener('change',e=>{if(e.target.id==='status-filter'){statusFilter=e.target.value;renderTickets();}});
document.addEventListener('submit',async e=>{
  const f=e.target; if(!f.dataset.form) return; e.preventDefault();
  const b=Object.fromEntries(new FormData(f)); const submit=f.querySelector('[type=submit]'); submit.disabled=true;
  try {
    switch(f.dataset.form) {
      case 'new-ticket': await mutate('/api/tickets','POST',b); modal.close(); render(); notify('Ticket created'); break;
      case 'update-ticket': {const id=Number(b.id); delete b.id; await mutate('/api/tickets/'+id,'PATCH',b); render(); ticketDetail(id); notify('Ticket updated'); break;}
      case 'comment': {const id=Number(b.id); await mutate('/api/tickets/'+id+'/comments','POST',{body:b.body}); render(); ticketDetail(id); notify('Note added'); break;}
      case 'article': await mutate('/api/articles','POST',b); modal.close(); render(); notify('Article published'); break;
      case 'directory':
        directoryResults=token?await api('/api/directory?q='+encodeURIComponent(b.query)):sampleDirectory.filter(p=>[p.name,p.account,p.department].join(' ').toLowerCase().includes(b.query.toLowerCase()));
        renderDirectory(); break;
      case 'connect': {
        const old=token; token=b.token;
        try { state=await api('/api/state'); } catch(err) {token=old; throw err;}
        render(); notify('Local workspace connected'); break;
      }
      case 'remote':
        if(token && state.remoteEnabled) {
          const file=await api('/api/remote','POST',b);
          const url=URL.createObjectURL(new Blob([file.content],{type:'application/x-rdp'}));
          const a=document.createElement('a'); a.href=url; a.download=file.filename; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
          await reload();
        } else {
          state.audit.unshift({id:Math.max(0,...state.audit.map(x=>x.id))+1,event:'Demo session recorded',detail:b.assetId+' · '+b.reason,created:stamp()}); await reload();
        }
        modal.close(); render(); notify(state.remoteEnabled?'RDP file downloaded':'Demo session recorded'); break;
    }
  } catch(err) { notify(err.message); }
  finally { submit.disabled=false; }
});
render();
