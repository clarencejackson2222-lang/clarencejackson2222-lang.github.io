const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stamp = () => new Date().toISOString();
const formatDate = value => value ? new Date(value).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}) : '—';
function readStore(key, seed) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : structuredClone(seed); }
  catch { return structuredClone(seed); }
}
function writeStore(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function notify(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message; el.classList.add('show');
  clearTimeout(notify.timer); notify.timer = setTimeout(() => el.classList.remove('show'), 3200);
}
const sampleDirectory = [
  {name:'Jordan Lee',account:'jlee',department:'Finance',enabled:true},
  {name:'Morgan Patel',account:'mpatel',department:'Operations',enabled:true},
  {name:'Taylor Brooks',account:'tbrooks',department:'Support',enabled:false}
];
const sampleAssets = [
  {id:'WS-001',name:'Finance workstation',host:'finance-ws01.example.invalid'},
  {id:'WS-002',name:'Support workstation',host:'support-ws02.example.invalid'},
  {id:'SRV-001',name:'Lab application server',host:'app01.example.invalid'}
];
function seedDesk() {
  const created = stamp();
  return {
    tickets:[
      {id:4,title:'Finance workstation access',requester:'Jordan Lee',category:'Endpoint',priority:'Normal',status:'Open',assignee:'',description:'Review remote access to the finance workstation.',created},
      {id:3,title:'Printer queue unavailable',requester:'Taylor Brooks',category:'Endpoint',priority:'Low',status:'Resolved',assignee:'Service desk',description:'Print queue restored and tested.',created},
      {id:2,title:'New starter account',requester:'Morgan Patel',category:'Identity',priority:'Normal',status:'In progress',assignee:'Service desk',description:'Prepare access for a new operations employee.',created},
      {id:1,title:'VPN connection drops',requester:'Jordan Lee',category:'Network',priority:'High',status:'Open',assignee:'',description:'Connection drops after sign-in.',created}
    ],
    comments:[], articles:[{id:1,title:'Remote desktop checklist',body:'Verify the requester and device authorization. Confirm the host is in the approved inventory. Record the reason before opening a remote session.',created}],
    audit:[{id:1,event:'Initialize',detail:'Workspace seeded',created}],
    assets:sampleAssets,remoteEnabled:false,directoryMode:'Sample directory'
  };
}
