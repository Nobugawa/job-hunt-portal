const A=window.APPS,TODAY=window.DATA_AS_OF,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const route=r=>{r=r.toLowerCase();if(!r)return'Unknown';if(r.includes('easy apply'))return'LinkedIn Easy Apply';if(r.includes('email'))return'Email';if(r.includes('linkedin'))return'LinkedIn → company site';if(r.includes('agency'))return'Agency';return'Company site / ATS'};
/* v1.7.8: interview/reply evidence. status2 stays the CURRENT interview flag used by the pipeline
   and follow-ups. The dashboard KPI uses everReachedInterviewReply so a later Rejected/Closed
   status does not erase an interview that already happened.
   ATS notes such as "previously interviewed No", "previously interviewed = No", and "no interview"
   are stripped before matching, and pasted job descriptions are ignored. */
const INTERVIEW_NEG=/previously interviewed\s*[=:]?\s*no|interviewed\s*[=:]?\s*no|\bno interviews?\b|\bnot interviewed\b|\bnever interviewed\b|\bwithout (?:an )?interview\b/gi;
const isJdDump=t=>/^FULL JOB DESCRIPTION/i.test(String(t||'').trim());
function interviewTextHit(text){
  if(!text||isJdDump(text))return false;
  const t=String(text).replace(INTERVIEW_NEG,' ').replace(/\bscreening questions?\b/gi,' ').replace(/\binterview-only\b/gi,' ');
  if(/\b(interview invite|interview scheduled|interview rescheduled|interview confirmed|phone screen|recruiter screen|screening booked|teams screening|next round|call scheduled)\b/i.test(t))return true;
  if(/\bstatus\s*(?:->|→|set to|remains|unchanged)\s*\(?interview\)?/i.test(t))return true;
  if(/\bafter (?:the )?interview(?: stage)?\b/i.test(t))return true;
  return /\binterviews?\b/i.test(t);
}
function replyTextHit(text){
  if(!text||isJdDump(text))return false;
  const t=String(text);
  if(/\b(?:philos kim|philos|he|she|user) replied\b/i.test(t)&&!/\b(?!philos\b|he\b|she\b|user\b)[A-Za-z][\w.'-]* replied\b/i.test(t))return false;
  return /\breplied\b[\s\S]{0,140}\b(invite|availability|interview|screen|schedule)\b/i.test(t);
}
function roleInterviewTexts(a){
  const out=[a.notes||''];
  (window.ACTIVITIES||[]).forEach(x=>{if(x.appId===a.id)out.push(x.text||'')});
  (window.COMMS||[]).forEach(c=>{if(c.appId===a.id){out.push(c.summary||'');out.push(c.text||'')}});
  return out;
}
function interviewEvidence(a){return roleInterviewTexts(a).some(t=>interviewTextHit(t)||replyTextHit(t))}
A.forEach(a=>{a.routeN=route(a.route);if(a.status==='Applied'&&interviewEvidence(a))a.status2='Interview'});
const stCls=s=>'s-'+(s||'').split(' ')[0];const chip=s=>`<span class="chip ${stCls(s)}">${esc(s)}</span>`;
const tchip=a=>`<span class="chip t-${a.track}" title="${a.trackInferred?'Inferred from role/pay':'From notes'}">Track ${a.track}${a.trackInferred?'*':''}</span>`;
const TR={A:'Director, $150k+',B:'Founder-led manager, ~$110k+',C:'Supply chain software'};
const fmtD=d=>d?new Date(d+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric'}):'—';
const addD=(d,n)=>{const x=new Date(d+'T12:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const fu=a=>a.followup||(a.status==='Applied'&&a.applied?addD(a.applied,7):'');
/* v1.2.1: single pay helper used by list AND detail so they cannot disagree */
const payTxt=(mn,mx)=>mn?(mn===mx||!mx?`$${Math.round(mn/1000)}k`:`$${Math.round(mn/1000)}k–$${Math.round(mx/1000)}k`):'';
/* v1.5.9: open-ended posted pay ("$170,000+") keeps its "+" — a floor is not the same as a flat number */
const payOpen=a=>/\$\s?[\d,.]+\s*[kK]?\+|\band up\b|\bor more\b|\bstarting at\b/i.test(a.payText||'');
const payPosted=a=>{const t=payTxt(a.payMin,a.payMax);if(t)return t+(payOpen(a)&&(!a.payMax||a.payMin===a.payMax)?'+':'');return a.payText&&!/not posted/i.test(a.payText)?a.payText:''};
const payEst=a=>payTxt(a.estMin,a.estMax)?'est. '+payTxt(a.estMin,a.estMax):'';
const pay=a=>payPosted(a)?esc(payPosted(a)):payEst(a)?`<span class="muted">${esc(payEst(a))}</span>`:'—';
const pct=(n,d)=>d?Math.round(n/d*100)+'%':'—';
const greet=()=>{const h=new Date().getHours();return h<12?'Good morning':h<17?'Good afternoon':'Good evening'};
/* Pipeline bucket: Interview is remapped to Applied in the loader, so use status2.
   Skipped variants and Closed/Offer must be included so bars add up to total roles. */
const pipeStatus=a=>{
  if(a.status2==='Interview'||a.status==='Interview'||a.statusRaw==='Interview')return'Interview';
  if(/^(Skipped)\b/i.test(a.status||'')||/^(Skipped)\b/i.test(a.statusRaw||''))return'Skipped';
  if(a.status==='Closed'||a.statusRaw==='Closed')return'Closed';
  if(a.status==='Offer'||a.statusRaw==='Offer')return'Offer';
  return a.status||'Found';
};
/* Total applied = every role that was ever submitted, not only current status Applied. */
const everApplied=a=>!!(a.applied||['Applied','Interview','Rejected','Offer'].includes(pipeStatus(a)));
/* Interviews / replies = every role that ever reached an interview or a positive reply,
   including roles whose current status is Rejected, Closed, or Offer. */
const everReachedInterviewReply=a=>{
  if(a.status2==='Interview'||a.status==='Interview'||a.statusRaw==='Interview')return true;
  if(a.status==='Offer'||/^Offer\b/i.test(a.statusRaw||''))return true;
  if((window.PP||[]).some(p=>p.application_id===a.id))return true;
  return interviewEvidence(a);
};
function dash(){
 const total=A.length,ap=A.filter(everApplied),wk=addD(TODAY,-7);
 const week=ap.filter(a=>a.applied>wk);
 const replies=A.filter(everReachedInterviewReply);
 const rejections=A.filter(a=>pipeStatus(a)==='Rejected');
 const pr=A.filter(a=>a.status==='Package ready');
 const skipped=A.filter(a=>pipeStatus(a)==='Skipped');
 const k=[
  ['Total roles',total,'#1d2433',''],
  ['Total applied',ap.length,'#2f5bea',pct(ap.length,total)+' of roles'],
  ['Applied this week',week.length,'#7a5cff',pct(week.length,ap.length)+' of applied'],
  ['Interviews / replies',replies.length,'#12b76a',pct(replies.length,ap.length)+' response rate'],
  ['Rejections',rejections.length,'#f04438',pct(rejections.length,ap.length)+' rejection rate'],
  ['Packages ready',pr.length,'#f79009',pct(pr.length,total)+' of roles'],
  ['Skipped',skipped.length,'#98a2b3',pct(skipped.length,total)+' of roles']
 ];
 const order=[['Found','#98a2b3'],['Package ready','#f79009'],['Applied','#2f5bea'],['Interview','#12b76a'],['Rejected','#f04438'],['Offer','#067647'],['Closed','#667085'],['Skipped','#c0c5d0']];
 const counts={};A.forEach(a=>{const s=pipeStatus(a);counts[s]=(counts[s]||0)+1});
 const shown=order.filter(([l])=>counts[l]);
 Object.keys(counts).filter(s=>!order.some(([l])=>l===s)&&counts[s]).forEach(s=>shown.push([s,'#98a2b3']));
 const mx=Math.max(1,...shown.map(([l])=>counts[l]));
 const bars=shown.map(([l,c])=>{const n=counts[l];return`<div class="bar"><span class="lb">${l}</span><div class="tr"><div class="fi" style="width:${Math.max(4,n/mx*100)}%;background:${c}">${n}</div></div><span class="small muted pctlb">${pct(n,total)}</span></div>`}).join('');
 const tr=['A','B','C'].map(t=>{const x=A.filter(a=>a.track===t);return`<div class="bar"><span class="lb">${tchip({track:t})}</span><div class="tr"><div class="fi" style="width:${Math.max(4,x.length/A.length*100)}%;background:${{A:'#7a5cff',B:'#14a38b',C:'#e07b1a'}[t]}">${x.length}</div></div><span class="small muted" style="width:90px">${x.filter(everApplied).length} applied</span></div><div class="small muted" style="margin:-4px 0 6px 130px">${TR[t]}</div>`}).join('');
 const open=A.filter(a=>a.status==='Applied'||a.status==='Interview'||a.status2==='Interview');
 const due=open.map(a=>({a,d:fu(a)})).filter(x=>x.d).sort((x,y)=>x.d<y.d?-1:1).slice(0,7);
 const pipeSum=shown.reduce((s,[l])=>s+(counts[l]||0),0);
 $('#app').innerHTML=`<h1>${greet()}, Philos</h1><p class="sub">${ap.length} applications out · ${pr.length} packages ready to send</p>
 <div class="kpis">${k.map(([l,n,c,p])=>`<div class="card kpi" style="--c:${c}"><div class="n">${n}</div><div class="l">${l}</div>${p?`<div class="pct">${p}</div>`:''}</div>`).join('')}</div>
 <p class="small muted kpi-note">Total applied counts every role that was submitted — Applied, Interview, Rejected, and Closed after applying. Interviews / replies counts every role that reached an interview or reply, even if it was later marked Rejected or Closed.</p>
 <div class="grid2"><div class="card"><h2>Pipeline by status</h2>${bars}<div class="small muted" style="margin-top:8px">${pipeSum} of ${total} roles</div></div>
 <div class="card"><h2>⚡ Action needed</h2><ul class="list">
 ${(window.ACTION_ITEMS||[]).map(i=>`<li><b>${esc(i.title)}</b><div class="small muted">${esc(i.detail||'')}${i.due_date?' · due '+fmtD(i.due_date):''}</div></li>`).join('')}
 ${pr.length?`<li><b>${pr.length} packages ready, not yet submitted</b><div class="small muted">${pr.slice(0,4).map(a=>esc(a.company)).join(', ')}${pr.length>4?'…':''}</div></li>`:''}</ul></div></div>
 <div class="grid2"><div class="card"><h2>Applications by track</h2>${tr}<div class="small muted">* track inferred from role & pay (no track column in tracker yet)</div></div>
 <div class="card"><h2>📅 Follow-ups due</h2><ul class="list">${due.map(({a,d})=>`<li><a href="#/app/${a.id}"><b>${esc(a.company)}</b></a>, ${esc(a.role)}<div class="small ${d<=TODAY?'':'muted'}" style="${d<=TODAY?'color:#b42318':''}">${d<=TODAY?'Overdue · ':''}${fmtD(d)}${a.followup?'':' (auto: applied + 7d)'}</div></li>`).join('')}</ul></div></div>`}
let F={q:'',st:'',tr:'',rt:'',from:'',to:'',sort:'smart',dir:1};
function list(){const opts=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('');
 $('#app').innerHTML=`<h1>Applications</h1><p class="sub">${A.length} roles tracked</p><div class="card"><div class="filters">
 <input type="search" id="q" placeholder="Search company, role, notes…" value="${esc(F.q)}">
 <select id="st"><option value="">All statuses</option>${opts([...new Set(A.map(a=>a.status))],F.st)}</select>
 <select id="tr"><option value="">All tracks</option>${['A','B','C'].map(t=>`<option value="${t}" ${F.tr===t?'selected':''}>Track ${t}</option>`).join('')}</select>
 <select id="rt"><option value="">All routes</option>${opts([...new Set(A.map(a=>a.routeN))],F.rt)}</select>
 <input type="date" id="from" value="${F.from}" title="Applied from"><input type="date" id="to" value="${F.to}" title="Applied to"></div>
 <table><thead><tr>${[['company','Company / role'],['status','Status'],['track','Track'],['found','Found'],['applied','Applied'],['pay','Pay range'],['asked','Salary asked'],['medical','Medical'],['routeN','Route']].map(([k,l])=>`<th data-k="${k}">${l}${F.sort===k?(F.dir>0?' ▲':' ▼'):''}</th>`).join('')}</tr></thead><tbody id="tb"></tbody></table><div id="cnt" class="small muted" style="margin-top:10px"></div></div>`;
 ['q','st','tr','rt','from','to'].forEach(id=>$('#'+id).oninput=e=>{F[id]=e.target.value;rows()});
 document.querySelectorAll('th').forEach(th=>th.onclick=()=>{const k=th.dataset.k;F.dir=F.sort===k?-F.dir:1;F.sort=k;list()});rows()}
function rows(){const q=F.q.toLowerCase();let r=A.filter(a=>(!q||[a.company,a.role,a.notes,a.location,a.id].join(' ').toLowerCase().includes(q))&&(!F.st||a.status===F.st)&&(!F.tr||a.track===F.tr)&&(!F.rt||a.routeN===F.rt)&&(!F.from||a.applied>=F.from)&&(!F.to||(a.applied&&a.applied<=F.to)));
 r.sort((x,y)=>String(x[F.sort]||'').localeCompare(String(y[F.sort]||''))*F.dir);
 $('#tb').innerHTML=r.map(a=>`<tr class="r" data-id="${a.id}"><td class="k"><div class="co">${esc(a.company)}</div><div>${esc(a.role)}</div><div class="small muted">${esc(a.location)}</div><div class="mob small">${chip(a.status)} ${tchip(a)} · found ${fmtD(a.found)}${a.applied?' · applied '+fmtD(a.applied):''}</div></td><td>${chip(a.status)}</td><td>${tchip(a)}</td><td class="small">${fmtD(a.found)}</td><td>${fmtD(a.applied)}</td><td class="small">${pay(a)}</td><td>${a.asked?esc(a.asked):'<span class="muted">—</span>'}</td><td class="small" title="${esc(a.medical||'')}">${medS(a.medical)}</td><td class="small">${esc(a.routeN)}</td></tr>`).join('');
 $('#cnt').textContent=`Showing ${r.length} of ${A.length}`;document.querySelectorAll('tr.r').forEach(t=>t.onclick=()=>location.hash='#/app/'+t.dataset.id)}
function detail(id){const a=A.find(x=>x.id===id);if(!a)return dash();const fn=p=>p?esc(p.split('/').pop()):'—';
 const conf=/confirm/i.test(a.notes),rep=a.status2||a.status==='Rejected';
 $('#app').innerHTML=`<a class="back" href="#/list">← All applications</a><div class="card" style="margin-bottom:16px"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><div class="small muted">${a.id} · ${esc(a.industry)}</div><h1>${esc(a.company)}</h1><div style="font-size:16px">${esc(a.role)}</div><div class="muted">${esc(a.location)}</div><div style="margin-top:8px">${chip(a.statusRaw)} ${tchip(a)} <span class="chip s-Found">Fit ${esc(a.fit)}/5</span></div></div>
 <div>${a.url?`<a class="btn" href="${esc(a.url)}" target="_blank" rel="noopener">Open posting ↗</a>`:''}</div></div></div>
 <div class="dgrid"><div><div class="card" style="margin-bottom:16px"><h2>Fit notes</h2><p style="margin:0">${esc(a.fitNotes)||'—'}</p></div><div class="card" style="margin-bottom:16px"><h2>Notes</h2><p style="margin:0;white-space:pre-wrap">${esc(a.notes)||'—'}</p></div>
 <div class="card"><h2>Details</h2><dl class="kv"><dt>Pay (posted)</dt><dd>${esc(payPosted(a))||'—'}${a.payText&&payPosted(a)!==a.payText?`<div class="small muted">${esc(a.payText)}</div>`:''}</dd><dt>Pay (estimate)</dt><dd>${esc(payEst(a))||'—'}</dd><dt>Salary asked</dt><dd>${esc(a.asked)||'<span class="muted">not recorded</span>'}</dd><dt>Apply route</dt><dd>${esc(a.route)||'—'}</dd><dt>Source</dt><dd>${esc(a.source)}</dd><dt>Commute</dt><dd>${esc(a.commute)}</dd><dt>Company</dt><dd>${esc(a.size)}</dd></dl></div></div>
 <div><div class="card" style="margin-bottom:16px"><h2>Timeline</h2><div class="tl">
 <div style="--d:#98a2b3"><b>Found</b><div class="small muted">${fmtD(a.found)} · posted ${fmtD(a.posted)}</div></div>
 <div style="--d:${a.applied?'#2f5bea':'#d0d5dd'}"><b>Applied</b><div class="small muted">${a.applied?fmtD(a.applied):'Not yet'}</div></div>
 <div style="--d:${conf?'#2f5bea':'#d0d5dd'}"><b>Confirmation</b><div class="small muted">${conf?'Received':'—'}</div></div>
 <div style="--d:${rep?(a.status==='Rejected'?'#f04438':'#12b76a'):'#d0d5dd'}"><b>Reply</b><div class="small muted">${a.status==='Rejected'?'Rejected':a.status2?'Replied':'Waiting'}</div></div>
 <div style="--d:#d0d5dd"><b>Follow-up</b><div class="small muted">${fu(a)?fmtD(fu(a)):'—'}</div></div></div></div>
 <div class="card"><h2>Files & contact</h2><dl class="kv"><dt>Resume</dt><dd class="small">📄 ${fn(a.resume)}</dd><dt>Cover letter</dt><dd class="small">📄 ${fn(a.letter)}</dd><dt>Contact</dt><dd>${esc(a.contact)||'—'}</dd><dt>Follow-up</dt><dd>${fu(a)?fmtD(fu(a)):'—'}</dd></dl></div></div></div>`}
function nav(){const h=location.hash.slice(1)||'/';document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('on',(h.startsWith('/list')||h.startsWith('/app'))?x.dataset.v==='list':x.dataset.v==='dash'));
 if(h.startsWith('/app/'))detail(h.slice(5));else if(h.startsWith('/list'))list();else dash();scrollTo(0,0)}
$('#asof').textContent=fmtD(TODAY)+', '+TODAY.slice(0,4);addEventListener('hashchange',nav);nav();
/* ===== v0.2.0 detail enhancements ===== */
const ICON={package:['📦','Package built'],submitted:['🚀','Submitted'],confirmation:['✅','Confirmation'],email:['✉️','Email'],followup:['🔔','Follow-up'],note:['📝','Note'],update:['🗂️','Update']};
const CH={Email:'✉️',LinkedIn:'in',InMail:'in',Phone:'📞'};
const host=u=>{try{return new URL(u).hostname.replace('www.','')}catch(e){return u}};
const src=u=>u?`<a class="src" href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`:'';
function companyFor(a){const L=window.COMPANIES||[];const c=(a.companyId&&L.find(c=>c.id===a.companyId))||L.find(c=>c.match.some(m=>a.company.includes(m)));return c&&c.status!=='pending'?c:null}/* v1.3.1: match by company_id first */
function fact(label,f){const v=f&&f.value;return`<dt>${label}</dt><dd>${v?`${esc(v)}${f.estimate?' <span class="est">est.</span>':''}${f.note?`<div class="small muted">${esc(f.note)}</div>`:''}<div>${src(f.source)}</div>`:'<span class="muted">—</span>'}</dd>`}
function companyPanel(a){const c=companyFor(a);
 if(!c)return`<div class="card"><h2>🏢 Company profile</h2><div class="empty"><b>Research pending</b><div class="small muted">Employees, revenue, founded, HQ, ownership, history, recent news and competitors for ${esc(a.company)} haven't been researched yet.</div></div><dl class="kv ghost">${['Employees','Revenue','Founded','HQ','Ownership'].map(l=>`<dt>${l}</dt><dd>—</dd>`).join('')}</dl></div>`;
 return`<div class="card"><h2>🏢 Company profile <span class="small muted">· ${esc(c.name)}</span></h2><dl class="kv">${fact('Employees',c.employees)}${fact('Revenue / sales',c.revenue)}${fact('Founded',c.founded)}${fact('HQ',c.hq)}${fact('Ownership',c.ownership)}</dl>
 <h3>History</h3><p>${esc(c.history)}</p><h3>Recent news</h3>${c.news.length?`<ul class="news">${c.news.map(n=>`<li><span class="small muted">${esc(n.date)}</span> <a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a> ${src(n.url)}</li>`).join('')}</ul>`:`<p class="small muted">${esc(c.newsNote||'None found')}</p>`}
 <h3>Likely competitors</h3><div>${c.competitors.map(x=>`<span class="chip s-Found">${esc(x)}</span>`).join(' ')||''}<div class="small muted">${esc(c.competitorsNote||'')}</div></div></div>`}
/* v1.4.2: real "Find people" / "Find profile" links (were placeholder spans). Plain <a target=_blank> so popup blockers don't interfere. */
const coName=a=>{let n=String(a.company||'');n=n.split(/\s+\(|\s+-\s+|\s+\|\s+|,?\s+(?:LLC|Inc\.?)(?:\s|$)/)[0].replace(/[®™]/g,'').replace(/,?\s*(LLC|Inc\.?|Ltd\.?|Co\.)\s*$/i,'').replace(/,\s*$/,'').trim();return n};
const isAgency=a=>/agency|recruit|staffing|search group|client:|confidential|jobot/i.test(a.company+' '+(a.size||''));
const roleFn=r=>{r=String(r||'').toLowerCase();return /customer success|account manag|implementation|professional services|client success/.test(r)?'"customer success" OR implementation OR "professional services"':/sourc/.test(r)?'sourcing':/procure|purchas/.test(r)?'procurement':/logistic|warehouse|distribution|import|fulfil/.test(r)?'logistics':/supply chain|planning|inventory|demand/.test(r)?'"supply chain"':/product develop|production|merchandis/.test(r)?'production':/customer success|account|implementation|professional services|client success/.test(r)?'"customer success" OR implementation':/quality|compliance/.test(r)?'quality':'operations'};
const liS=k=>'https://www.linkedin.com/search/results/people/?keywords='+encodeURIComponent(k)+'&origin=GLOBAL_SEARCH_HEADER';
const gS=k=>'https://www.google.com/search?q='+encodeURIComponent(k);
const fpA=(u,t,tip)=>`<a class="fp" href="${esc(u)}" target="_blank" rel="noopener" title="${esc(tip||'')}">${t}</a>`;
function findProfile(c,a){const co=c.company||coName(a);return`<span class="small muted">No LinkedIn yet:</span> ${fpA(liS(`"${c.name}" ${co}`),'🔍 LinkedIn','Search LinkedIn for this person')} ${fpA(gS(`site:linkedin.com/in "${c.name}" "${co}"`),'🔍 Google','Google their LinkedIn profile')}`}
function findPeople(a,empty){const co=coName(a),fn=roleFn(a.role);
 if(!co||/^confidential$/i.test(co))return`<div class="fpw"><span class="small muted">Company is confidential, so there's no one to search for. Ask the recruiter who the hiring manager is.</span></div>`;
 const ag=isAgency(a),q=`"${co}"`;
 const links=ag?[[liS(`${q} (recruiter OR "talent acquisition" OR partner)`),'Recruiters','Recruiters at the agency'],[liS(q),'Everyone',`Everyone on LinkedIn at ${co}`],[gS(`site:linkedin.com/in ${q} recruiter`),'Google','Google LinkedIn profiles']]
  :[[liS(`${q} ${fn} (VP OR director OR head OR manager)`),'Hiring manager',`${fn} leaders at ${co}`],[liS(`${q} (CEO OR founder OR president OR owner OR COO)`),'CEO / founder','Top leadership'],[liS(`${q} (recruiter OR "talent acquisition" OR HR OR "people operations")`),'Recruiter / HR','Recruiting & HR'],[liS(q),'Everyone',`Everyone on LinkedIn at ${co}`],[gS(`site:linkedin.com/in ${q} (${fn} OR CEO OR founder OR "hiring manager")`),'Google','Google LinkedIn profiles (works without LinkedIn sign-in)']];
 return`<div class="fpw"><div class="small" style="margin-bottom:4px"><b>🔍 ${empty?'Find people':'Find more people'}</b> <span class="muted">at ${esc(co)}${ag?' (recruiter)':''} · opens LinkedIn / Google in a new tab</span></div>${links.map(([u,t,tip])=>fpA(u,t,tip)).join(' ')}</div>`}
function peoplePanel(a){const cs=(window.CONTACTS||[]).filter(c=>(a.companyId&&c.companyId)?a.companyId===c.companyId:(a.company.includes(c.company)||c.company.includes(a.company.split(' (')[0])));
 const body=cs.length?cs.map(c=>{const log=(window.INTERACTIONS||[]).filter(i=>i.contact===c.id).sort((x,y)=>y.date.localeCompare(x.date));const last=log.find(i=>i.status==='sent');
 return`<div class="person"><div class="ph"><div class="av">${esc(c.name.split(' ').map(w=>w[0]).slice(0,2).join(''))}</div><div><b>${c.linkedin?`<a class="pn" href="${esc(c.linkedin)}" target="_blank" rel="noopener">${esc(c.name)}</a>`:esc(c.name)}</b><div class="small">${esc(c.title)}</div><span class="chip rel">${esc(c.relationship)}</span></div></div>
 <div class="small pl">${c.linkedin?`<a href="${esc(c.linkedin)}" target="_blank" rel="noopener">LinkedIn ↗</a> `:findProfile(c,a)}${c.email?` · <a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`:''}${c.phone?` · ${esc(c.phone)}`:''}</div>
 ${c.bio?`<p class="small">${esc(c.bio)}</p><div class="small muted">Sources: ${c.sources.map(src).join(', ')}</div>`:`<p class="small muted">No bio yet. Nothing researched for this contact.</p>`}
 <div class="small" style="margin-top:6px"><b>Last contacted:</b> ${last?fmtD(last.date):'<span class="muted">never</span>'}</div>
 <table class="crm"><thead><tr><th>Date</th><th>Channel</th><th>Dir.</th><th>Summary</th><th>Next step</th></tr></thead><tbody>${log.length?log.map(i=>`<tr><td>${fmtD(i.date)}</td><td>${CH[i.channel]||''} ${esc(i.channel)}</td><td>${i.direction==='Outbound'?'→ Out':'← In'}</td><td>${i.status==='drafted'?'<span class="chip s-Package">drafted, not sent</span> ':''}${esc(i.summary)}</td><td>${esc(i.next)}</td></tr>`).join(''):'<tr><td colspan="5" class="muted">No interactions yet</td></tr>'}</tbody></table></div>`}).join('')
 :`<div class="empty"><b>No people yet</b><div class="small muted">Hiring manager / recruiter not identified. </div>${findPeople(a,1)}</div>`;
 return`<div class="card"><h2>👥 Key people${cs.length?` <span class="small muted">· ${cs.length}</span>`:''}</h2>${body}${cs.length?findPeople(a,0):''}</div>`}
/* v1.7.5 helpers: must exist before the v0.2 nav() that renders the activity log */
const REAL_UPD=/(?:^|\n)\s*(?:[-*•]\s*)?\*{0,2}Update\s+20\d{2}-\d{2}-\d{2}/;
const PATH_RE=/(?:\/workspace\/|\b(?:applications|backup|job-hunt|scripts|docs)\/)[^\s,;:)'"`]+/g;
const fileName=p=>String(p||'').replace(/\/$/,'').split('/').pop();
const shortPaths=s=>String(s||'').replace(PATH_RE,p=>fileName(p));
function mdLite(s){let t=esc(shortPaths(s));t=t.replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>');t=t.replace(/`([^`]+)`/g,'<code>$1</code>');t=t.replace(/\*{2,}/g,'');t=t.replace(/\n+/g,'<br>');return t}
function splitReal(text){const s=String(text||'');const m=s.search(REAL_UPD);if(m<0)return{plain:s.trim(),updates:[]};
 const plain=s.slice(0,m).trim();const rest=s.slice(m);
 const updates=[];const re=/(?:^|\n)\s*(?:[-*•]\s*)?\*{0,2}Update\s+(20\d{2}-\d{2}-\d{2})(\s+\d{1,2}:\d{2}\s*(?:AM|PM)(?:\s*ET)?)?((?:\s*\([^)]+\))?)?\s*:?\*{0,2}\s*/gi;
 const hits=[...rest.matchAll(re)];
 hits.forEach((h,i)=>{const end=i+1<hits.length?hits[i+1].index:rest.length;const when=[h[2],h[3]].filter(Boolean).join('').trim();
  updates.push({date:h[1],when,text:rest.slice(h.index+h[0].length,end).trim()})});
 return{plain,updates}}
const ACT_CAP=5;
const ICON_FALLBACK=['📝','Update'];
function actIcon(ty){return ICON[ty]||ICON_FALLBACK}
function actMins(x){const m=String(x.text||x.when||'').match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);if(!m)return x.seq||0;let h=+m[1]%12;if(/pm/i.test(m[3]))h+=12;return h*60+(+m[2])}
function actWhen(x){const d=x.date?fmtD(x.date):'';const tm=String(x.when||x.text||'').match(/(\d{1,2}:\d{2}\s*(?:AM|PM)(?:\s*ET)?)/i);return(d||'')+(tm?' · '+tm[1].replace(/\s+/g,' '):'')+(x.dateInferred?' (approx.)':'')}
function actSort(list){return list.slice().sort((a,b)=>{const dc=(b.date||'').localeCompare(a.date||'');if(dc)return dc;const tm=actMins(b)-actMins(a);if(tm)return tm;return(b.seq||0)-(a.seq||0)})}
function mergeActs(a){const base=(window.ACTIVITIES||[]).filter(x=>x.appId===a.id).map(x=>({...x,details:x.details||[]}));
 const extra=(splitReal(a.real).updates||[]).map((u,i)=>({appId:a.id,date:u.date,when:u.when,type:'update',text:(u.when?`Update ${u.date} ${u.when}: `:`Update ${u.date}: `)+u.text,details:[],seq:800+i,fromReal:true}));
 const key=x=>((x.date||'')+'|'+String(x.text||'').replace(/^Update\s+20\d{2}-\d{2}-\d{2}[^:]*:\s*/i,'').slice(0,80)).toLowerCase();
 const seen=new Set(base.map(key));
 extra.forEach(x=>{if(!seen.has(key(x))){base.push(x);seen.add(key(x))}});
 return actSort(base)}
function actFiles(x){const ds=(x.details||[]).filter(Boolean);if(!ds.length)return'';
 return`<details class="actfiles"><summary>${ds.length} file${ds.length===1?'':'s'}</summary>${ds.map(d=>`<code title="${esc(d)}">${esc(fileName(d))}</code>`).join(' ')}</details>`}
function actItem(x){const ic=actIcon(x.type);
 return`<div class="ai"><div class="ic">${ic[0]}</div><div><div class="small muted">${esc(actWhen(x))} · ${esc(ic[1])}</div><div class="acttxt">${mdLite(x.text)}</div>${actFiles(x)}</div></div>`}
function activityPanel(a){const acts=mergeActs(a);const n=acts.length;const cap=window._ACT_ALL&&window._ACT_ALL[a.id]?n:ACT_CAP;
 const shown=acts.slice(0,cap);const more=n-shown.length;
 return`<div class="card" id="actlog"><h2>🗂 Activity & update log${n?` <span class="small muted">· ${n}</span>`:''}</h2>${n?`<div class="act">${shown.map(actItem).join('')}</div>${more?`<button type="button" class="btn ghost actmore" data-id="${esc(a.id)}">Show all ${n} entries</button>`:n>ACT_CAP?`<button type="button" class="btn ghost actmore" data-id="${esc(a.id)}" data-fewer="1">Show fewer</button>`:''}`:'<p class="muted">No activity</p>'}</div>`}
window._ACT_ALL=window._ACT_ALL||{};
if(!window._ACT_MORE_BOUND){window._ACT_MORE_BOUND=true;
 document.addEventListener('click',e=>{const b=e.target.closest('#actlog .actmore');if(!b)return;
  window._ACT_ALL[b.dataset.id]=!b.dataset.fewer;const a=A.find(x=>x.id===b.dataset.id);if(!a)return;
  const el=$('#actlog');if(el)el.outerHTML=activityPanel(a)})}

const _detail=detail;
detail=function(id){_detail(id);const a=A.find(x=>x.id===id);if(!a)return;
 const cards=[...document.querySelectorAll('.dgrid > div:first-child > .card')];const notes=cards.find(c=>c.querySelector('h2')?.textContent==='Notes');if(notes)notes.outerHTML=activityPanel(a);
 document.querySelector('.dgrid').insertAdjacentHTML('afterend',`<div class="dgrid2">${companyPanel(a)}${peoplePanel(a)}</div>`)};
nav();
/* ===== v1.1.0: dates/applicants, signed doc links, user notes ===== */
/* ===== v1.2.0: medical_paid + travel on detail ===== */
async function openDoc(path,el,filename){const download=filename||'';
 const w=download?'':window.open('','_blank');
 const{data,error}=await window.SB.storage.from('docs').createSignedUrl(path,300,download?{download}:undefined);
 if(error||!data){if(w)w.close();el.insertAdjacentHTML('afterend',` <span class="small" style="color:#b42318">Couldn't open file (${esc(error?error.message:'unknown')})</span>`);return}
 if(download){const a=document.createElement('a');a.href=data.signedUrl;a.download=download;a.rel='noopener';document.body.appendChild(a);a.click();a.remove();return}
 if(w)w.location=data.signedUrl;else location.href=data.signedUrl}
function notesCard(){return`<div class="card" id="unotes" style="margin-bottom:16px"><h2>📝 My notes</h2>
 <textarea id="unb" rows="3" placeholder="Add a note…" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #d9dde6;border-radius:8px;font:inherit"></textarea>
 <div style="margin:6px 0 10px"><button id="una" class="btn" style="border:0;cursor:pointer">Add note</button> <span id="unm" class="small muted"></span></div><div id="unl" class="small muted">Loading…</div></div>`}
const fmtTS=t=>new Date(t).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
/* v1.5.8: say what actually went wrong (was: "table missing" for every error, incl. an expired sign-in) */
function notesErrHTML(error){const c=String(error&&error.code||''),st=Number(error&&error.status||0),m=String(error&&error.message||'');
 if(c==='42P01'||c==='PGRST205')return'Notes aren\'t set up yet (database table missing).';
 if(st===401||st===403||c==='42501'||/^PGRST30/.test(c)||/jwt|token|expired/i.test(m))return'Your sign-in has expired. <a href="#" id="unrelog">Sign in again</a> to see your notes.';
 return'Couldn\'t load notes: '+esc(m||'unknown error')+'. Try reloading the page.'}
/* v1.5.4: edit + delete own notes (original date kept; "edited" marker) */
async function loadNotes(a){const l=$('#unl');if(!l)return;const{data,error}=await window.SB.from('user_notes').select('*').eq('application_id',a.id).order('created_at',{ascending:false});
 if(error){l.innerHTML=notesErrHTML(error);$('#una').disabled=true;const r=$('#unrelog');if(r)r.onclick=async e=>{e.preventDefault();await window.SB.auth.signOut({scope:'local'});location.hash='';location.reload()};return}
 const bs='border:0;cursor:pointer;padding:2px 8px;font-size:12px;margin-left:6px';
 l.className='';l.innerHTML=data.length?data.map(n=>`<div class="un" data-id="${esc(n.id)}" style="border-top:1px solid #eef0f4;padding:8px 0"><div class="small muted">${fmtTS(n.created_at)}${n.updated_at?` <span class="ued" title="Edited ${esc(fmtTS(n.updated_at))}">· edited ${esc(fmtTS(n.updated_at))}</span>`:''}<span style="float:right"><button class="btn une" style="${bs}">Edit</button><button class="btn und" style="${bs};background:#fdecec;color:#b42318">Delete</button></span></div><div class="unbody" style="white-space:pre-wrap">${esc(n.body)}</div></div>`).join(''):'<span class="muted small">No notes yet.</span>';
 l.querySelectorAll('.un').forEach(el=>{const id=el.dataset.id;const n=data.find(x=>x.id===id);
  el.querySelector('.und').onclick=async()=>{if(!confirm('Delete this note? This can\'t be undone.'))return;
   const{error}=await window.SB.from('user_notes').delete().eq('id',id);if(error){$('#unm').textContent='Error: '+error.message;return}$('#unm').textContent='Deleted';loadNotes(a)};
  el.querySelector('.une').onclick=()=>{const b=el.querySelector('.unbody');
   b.innerHTML=`<textarea rows="3" style="width:100%;box-sizing:border-box;padding:8px;border:1px solid #d9dde6;border-radius:8px;font:inherit">${esc(n.body)}</textarea><div style="margin-top:4px"><button class="btn uns" style="border:0;cursor:pointer;padding:4px 10px;font-size:12px">Save</button> <button class="btn unc" style="border:0;cursor:pointer;padding:4px 10px;font-size:12px;background:#eef0f4;color:#333">Cancel</button> <span class="small muted">Keeps the original date</span></div>`;
   const ta=b.querySelector('textarea');ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
   b.querySelector('.unc').onclick=()=>loadNotes(a);
   b.querySelector('.uns').onclick=async()=>{const v=ta.value.trim();if(!v){$('#unm').textContent='Note can\'t be empty (use Delete instead)';return}
    if(v===n.body){loadNotes(a);return}b.querySelector('.uns').disabled=true;
    const{data:u,error}=await window.SB.from('user_notes').update({body:v,updated_at:new Date().toISOString()}).eq('id',id).select();
    if(error||!u||!u.length){$('#unm').textContent='Error: '+(error?error.message:'not saved (permission)');b.querySelector('.uns').disabled=false;return}
    $('#unm').textContent='Updated';loadNotes(a)}}})}
const _detail11=detail;
detail=function(id){_detail11(id);const a=A.find(x=>x.id===id);if(!a)return;
 const kv=document.querySelector('.dgrid .card dl.kv');
 if(kv)kv.insertAdjacentHTML('afterbegin',`<dt>Found</dt><dd>${a.found?fmtD(a.found)+', '+a.found.slice(0,4):'—'}</dd><dt>Posted</dt><dd>${a.posted?fmtD(a.posted)+', '+a.posted.slice(0,4):'—'}</dd><dt>Applicants</dt><dd>${a.applicants!=null?esc(a.applicants):'—'}</dd><dt>Medical (employer-paid)</dt><dd>${a.medical?esc(a.medical):'—'}</dd><dt>Travel</dt><dd>${a.travel?esc(a.travel):'—'}</dd>`);
 const docs=[...document.querySelectorAll('dd.small')].filter(d=>d.textContent.startsWith('📄'));
 [a.resume,a.letter].forEach((p,i)=>{const d=docs[i];if(!d)return;if(p&&p.endsWith('.pdf')){d.innerHTML=`<a href="#" class="doclink">📄 ${esc(p.split('/').pop())}</a>`;d.querySelector('a').onclick=ev=>{ev.preventDefault();openDoc(p,ev.target)}}else d.innerHTML=p?`<span class="muted">${esc(p)}</span>`:'<span class="muted">—</span>'});
 const col=document.querySelector('.dgrid > div:first-child');if(col){col.insertAdjacentHTML('afterbegin',notesCard());
  $('#una').onclick=async()=>{const b=$('#unb').value.trim();if(!b)return;$('#una').disabled=true;$('#unm').textContent='Saving…';
   const{error}=await window.SB.from('user_notes').insert({application_id:a.id,company_id:null,body:b});$('#una').disabled=false;
   if(error){$('#unm').textContent='Error: '+error.message;return}$('#unb').value='';$('#unm').textContent='Saved';loadNotes(a)};loadNotes(a)}};
nav();

/* v1.2.2 compact medical */
function medS(m){if(!m)return '<span class="muted">—</span>';const t=String(m).toLowerCase();if(/^\s*not stated|^n\/s|^unknown/.test(t))return '<span class="muted">—</span>';const up=/up to\s*100/.test(t);if(up)return 'Up to 100%';if(/fully (company|employer)[- ]paid medical|100%[^.]{0,20}(medical|health)|medical[^.]{0,20}\(100%\)/.test(t))return '100%';const p=(t.match(/(\d{1,3})\s*%[^.]{0,25}(medical|health)/)||[])[1];if(p)return p+'%';return '% n/s';}
/* ===== v1.3.0: Communications log ===== */
const KIND={decision:['🧭','Decision'],update:['📣','Update'],draft:['✍️','Draft'],reply:['📨','Reply'],rule:['📏','Rule'],answer:['📝','App answers']};
const CF={q:'',co:'',k:''};
function cmItem(c,showCo){const k=KIND[c.kind]||['•',c.kind];const a=c.appId&&A.find(x=>x.id===c.appId);
 return`<div class="ai"><div class="ic">${k[0]}</div><div style="flex:1;min-width:0"><div class="small muted">${fmtD(c.date)} · ${k[1]}${showCo?` · ${a?`<a href="#/app/${a.id}">${esc(c.company)}</a>`:esc(c.company)}`:''}</div><div><b>${esc(c.summary)}</b></div>
 ${c.text&&c.text!==c.summary?`<div style="white-space:pre-wrap;margin-top:4px;${c.kind==='draft'?'background:#f6f7fb;border:1px solid #e5e8ef;border-radius:8px;padding:8px;font-family:ui-monospace,monospace;font-size:13px':''}">${esc(c.text)}</div>`:''}
 ${c.kind==='draft'?`<button class="btn cmcp" data-id="${esc(c.id)}" style="border:0;cursor:pointer;margin-top:6px;padding:4px 10px;font-size:12px">Copy</button>`:''}</div></div>`}
const cmSort=l=>l.slice().sort((x,y)=>(y.date||'').localeCompare(x.date||'')||x.id.localeCompare(y.id));
document.addEventListener('click',e=>{const b=e.target.closest('.cmcp');if(!b)return;const c=(window.COMMS||[]).find(x=>x.id===b.dataset.id);
 navigator.clipboard.writeText(c.text).then(()=>{b.textContent='Copied ✓';setTimeout(()=>b.textContent='Copy',1500)})});
function comms(){const C=window.COMMS||[];const cos=[...new Set(C.map(c=>c.company))].sort();const o=(arr,v,lab)=>`<option value="">${lab}</option>`+arr.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
 $('#app').innerHTML=`<div class="card"><h1>Communications</h1><p class="sub muted">Key findings, decisions, application answers, replies, drafts and rules from the Job Hunter chat.</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><input id="cq" placeholder="Search…" value="${esc(CF.q)}" style="flex:1;min-width:200px;padding:8px;border:1px solid #d9dde6;border-radius:8px">
 <select id="cco">${o(cos,CF.co,'All companies')}</select><select id="ck"><option value="">All kinds</option>${Object.entries(KIND).map(([k,v])=>`<option value="${k}" ${k===CF.k?'selected':''}>${v[1]}</option>`).join('')}</select></div><div id="cl" class="act"></div><div id="cc" class="small muted"></div></div>`;
 const draw=()=>{const q=CF.q.toLowerCase();const r=cmSort(C.filter(c=>(!q||[c.company,c.summary,c.text,c.appId].join(' ').toLowerCase().includes(q))&&(!CF.co||c.company===CF.co)&&(!CF.k||c.kind===CF.k)));
  $('#cl').innerHTML=r.map(c=>cmItem(c,1)).join('')||'<p class="muted">No matches</p>';$('#cc').textContent=`${r.length} of ${C.length} entries`};
 $('#cq').oninput=e=>{CF.q=e.target.value;draw()};$('#cco').onchange=e=>{CF.co=e.target.value;draw()};$('#ck').onchange=e=>{CF.k=e.target.value;draw()};draw()}
const _dash13=dash;dash=function(){if(location.hash.startsWith('#/comms')){document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('on',x.dataset.v==='comms'));return comms()}return _dash13()};
const _detail13=detail;detail=function(id){_detail13(id);const a=A.find(x=>x.id===id);if(!a)return;const l=cmSort((window.COMMS||[]).filter(c=>c.appId===a.id));
 const g=document.querySelector('.dgrid2')||document.querySelector('.dgrid');g&&g.insertAdjacentHTML('afterend',`<div class="card" style="margin-top:16px"><h2>💬 Communications</h2>${l.length?`<div class="act">${l.map(c=>cmItem(c,0)).join('')}</div>`:'<p class="muted">No communications logged</p>'}</div>`)};
nav();

/* ===== v1.4.0: Found date in header + Best / Worst / What the job really is ===== */
const insList=t=>{const l=String(t||'').split('\n').map(x=>x.trim()).filter(Boolean);return l.length?`<ul class="ins">${l.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p class="muted small">Not written yet</p>'};
function realBlock(text){const{plain}=splitReal(text);if(!plain)return'<p class="muted small">Not written yet</p>';
 let p=plain.replace(/^Plain English:\s*/i,'').replace(/(?<=\.)\s+(Recommendation:)/i,'\n\n$1').trim();if(p)p=p[0].toUpperCase()+p.slice(1);
 if(/^[-*•]\s/m.test(p)&&p.split('\n').every(l=>!l.trim()||/^[-*•]\s/.test(l)))return insList(p);
 const paras=p.split(/\n{2,}/).map(x=>x.trim()).filter(Boolean);
 return paras.map(x=>`<p>${esc(x).replace(/\n/g,'<br>')}</p>`).join('')}
function insightsCard(a){return`<div class="card insights" style="margin-bottom:16px"><h2>🧭 My take on this job</h2>
 <div class="insg"><div class="ib good"><h3>👍 Best aspects</h3>${insList(a.best)}</div><div class="ib bad"><h3>👎 Worst aspects</h3>${insList(a.worst)}</div></div>
 <div class="ib real"><h3>🗣 What the job really is</h3>${a.real?realBlock(a.real):'<p class="muted small">Not written yet</p>'}</div>
 <div class="small muted">Opinion, based on the posting and your background.</div></div>`}
const _detail14=detail;detail=function(id){_detail14(id);const a=A.find(x=>x.id===id);if(!a)return;
 const hd=document.querySelector('#app > .card .small.muted');if(hd&&!hd.querySelector('.fd'))hd.insertAdjacentHTML('beforeend',` · <span class="fd">Found ${a.found?fmtD(a.found)+', '+a.found.slice(0,4):'—'}</span>`);
 const col=document.querySelector('.dgrid');if(col)col.insertAdjacentHTML('beforebegin',insightsCard(a))};
nav();

/* ===== v1.5.2: Applications list checkboxes + JH-ID + portal_actions queue ===== */
const SEL_KEY='jhp_checked_ids';
const loadSel=()=>{try{return new Set(JSON.parse(localStorage.getItem(SEL_KEY)||'[]'))}catch(e){return new Set()}};
const saveSel=s=>{try{localStorage.setItem(SEL_KEY,JSON.stringify([...s]))}catch(e){}};
let SEL=loadSel();
F.checkedOnly=F.checkedOnly||false;
const todayISO=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'}); /* YYYY-MM-DD in ET */
function selCnt(){const n=SEL.size;const el=$('#selCnt');if(el)el.textContent=n?`${n} selected`:'0 selected';
 document.querySelectorAll('#actApply,#actPass,#actPackage,#actHold').forEach(b=>{if(b)b.disabled=!n});
 const msg=$('#actMsg');if(msg&&!msg.dataset.sticky)msg.textContent=''}
function setActMsg(t,ok){const m=$('#actMsg');if(!m)return;m.dataset.sticky='1';m.style.color=ok?'#067647':'#b42318';m.textContent=t;
 setTimeout(()=>{m.dataset.sticky='';if(m.textContent===t)m.textContent=''},5000)}
async function queueActions(action){const ids=[...SEL];if(!ids.length)return;
 let note=null;
 if(action==='pass'){const d=todayISO();const r=prompt('Pass reason (optional):',`user pass ${d}`);if(r===null)return;note=(r.trim()||`user pass ${d}`)}
 if(action==='hold'){const r=prompt('Hold note / until date (optional):','');if(r===null)return;note=r.trim()||null}
 const labels={apply:'Apply',pass:'Pass',package:'Package',hold:'Hold'};
 const btns=['#actApply','#actPass','#actPackage','#actHold'].map(s=>$(s)).filter(Boolean);
 btns.forEach(b=>b.disabled=true);
 const row={action,application_ids:ids,note,status:'pending'};
 try{const{data:{session}}=await window.SB.auth.getSession();if(session?.user?.email)row.created_by=session.user.email}catch(e){}
 const{error}=await window.SB.from('portal_actions').insert(row);
 if(error){setActMsg('Could not queue: '+error.message+(/relation|schema cache|does not exist/i.test(error.message)?' (run alter_portal_actions.sql in Supabase)':''),0);selCnt();return}
 setActMsg(`Queued ${ids.length} role${ids.length===1?'':'s'} for ${labels[action]}`,1);
 SEL=new Set();saveSel(SEL);rows()}
const _list152=list,_rows152=rows;
list=function(){const opts=(arr,v)=>arr.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('');
 $('#app').innerHTML=`<h1>Applications</h1><p class="sub">${A.length} roles tracked</p><div class="card"><div class="filters">
 <input type="search" id="q" placeholder="Search company, role, notes, JH-ID…" value="${esc(F.q)}">
 <select id="st"><option value="">All statuses</option>${opts([...new Set(A.map(a=>a.status))],F.st)}</select>
 <select id="tr"><option value="">All tracks</option>${['A','B','C'].map(t=>`<option value="${t}" ${F.tr===t?'selected':''}>Track ${t}</option>`).join('')}</select>
 <select id="rt"><option value="">All routes</option>${opts([...new Set(A.map(a=>a.routeN))],F.rt)}</select>
 <input type="date" id="from" value="${F.from}" title="Applied from"><input type="date" id="to" value="${F.to}" title="Applied to">
 <label class="chkf" title="Show only rows you have checked"><input type="checkbox" id="checkedOnly" ${F.checkedOnly?'checked':''}> Checked only</label></div>
 <div class="searchopts" role="group" aria-label="Search options"><span class="small muted">Search options:</span>
  <label class="chkf" title="Match the search only as whole words (e.g. &quot;dat&quot; matches DAT-Schaub but not candidates or data)"><input type="checkbox" id="wholeWords" ${F.wholeWords?'checked':''}> Whole words</label>
  <label class="chkf" title="Search only the company name and role title, not notes or other text"><input type="checkbox" id="titleOnly" ${F.titleOnly?'checked':''}> Title only</label></div>
 <div class="bulkbar"><div class="bulkt">
  <button type="button" class="btn ghost" id="selAll">Select all (visible)</button>
  <button type="button" class="btn ghost" id="selClear">Clear</button>
  <button type="button" class="btn ghost" id="selInv">Invert</button>
  <span id="selCnt" class="small muted">0 selected</span></div>
 <div class="bulkacts">
  <button type="button" class="btn" id="actApply" disabled>Apply</button>
  <button type="button" class="btn warn" id="actPass" disabled>Pass</button>
  <button type="button" class="btn" id="actPackage" disabled>Package</button>
  <button type="button" class="btn ghost" id="actHold" disabled>Hold</button></div></div>
 <div id="actMsg" class="small" style="min-height:1.2em;margin:4px 0 8px"></div>
 <table><thead><tr>
 <th class="cb" title="Select"></th>
 ${[['id','ID'],['company','Company / role'],['status','Status'],['track','Track'],['found','Found'],['applied','Applied'],['pay','Pay range'],['asked','Salary asked'],['medical','Medical'],['routeN','Route']].map(([k,l])=>`<th data-k="${k}">${l}${F.sort===k?(F.dir>0?' ▲':' ▼'):''}</th>`).join('')}
 </tr></thead><tbody id="tb"></tbody></table><div id="cnt" class="small muted" style="margin-top:10px"></div></div>`;
 ['q','st','tr','rt','from','to'].forEach(id=>$('#'+id).oninput=e=>{F[id]=e.target.value;rows()});
 $('#checkedOnly').onchange=e=>{F.checkedOnly=e.target.checked;rows()};
 ['wholeWords','titleOnly'].forEach(id=>{const c=$('#'+id);if(c)c.onchange=e=>{F[id]=e.target.checked;rows()}});/* v1.7.7 */
 document.querySelectorAll('th[data-k]').forEach(th=>th.onclick=()=>{const k=th.dataset.k;F.dir=F.sort===k?-F.dir:1;F.sort=k;list()});
 $('#selAll').onclick=()=>{const vis=window._LIST_VIS||[];vis.forEach(a=>SEL.add(a.id));saveSel(SEL);rows()};
 $('#selClear').onclick=()=>{SEL=new Set();saveSel(SEL);rows()};
 $('#selInv').onclick=()=>{const vis=window._LIST_VIS||[];vis.forEach(a=>{if(SEL.has(a.id))SEL.delete(a.id);else SEL.add(a.id)});saveSel(SEL);rows()};
 $('#actApply').onclick=()=>queueActions('apply');
 $('#actPass').onclick=()=>queueActions('pass');
 $('#actPackage').onclick=()=>queueActions('package');
 $('#actHold').onclick=()=>queueActions('hold');
 rows()};
rows=function(){const q=F.q.toLowerCase();let r=A.filter(a=>(!q||[a.company,a.role,a.notes,a.location,a.id].join(' ').toLowerCase().includes(q))&&(!F.st||a.status===F.st)&&(!F.tr||a.track===F.tr)&&(!F.rt||a.routeN===F.rt)&&(!F.from||a.applied>=F.from)&&(!F.to||(a.applied&&a.applied<=F.to))&&(!F.checkedOnly||SEL.has(a.id)));
 r.sort((x,y)=>String(x[F.sort]||'').localeCompare(String(y[F.sort]||''),undefined,{numeric:true})*F.dir);
 window._LIST_VIS=r;
 $('#tb').innerHTML=r.map(a=>`<tr class="r${SEL.has(a.id)?' on':''}" data-id="${a.id}">
 <td class="cb"><input type="checkbox" class="rowcb" data-id="${esc(a.id)}" ${SEL.has(a.id)?'checked':''} aria-label="Select ${esc(a.id)}"></td>
 <td class="idcol"><code>${esc(a.id)}</code></td>
 <td class="k"><div class="co">${esc(a.company)}</div><div>${esc(a.role)}</div><div class="small muted">${esc(a.location)}</div><div class="mob small"><code>${esc(a.id)}</code> · ${chip(a.status)} ${tchip(a)} · found ${fmtD(a.found)}${a.applied?' · applied '+fmtD(a.applied):''}</div></td>
 <td>${chip(a.status)}</td><td>${tchip(a)}</td><td class="small">${fmtD(a.found)}</td><td>${fmtD(a.applied)}</td><td class="small">${pay(a)}</td><td>${a.asked?esc(a.asked):'<span class="muted">—</span>'}</td><td class="small" title="${esc(a.medical||'')}">${medS(a.medical)}</td><td class="small">${esc(a.routeN)}</td></tr>`).join('');
 $('#cnt').textContent=`Showing ${r.length} of ${A.length}`+(SEL.size?` · ${SEL.size} checked (all filters)`:'');
 document.querySelectorAll('tr.r').forEach(t=>{
  t.onclick=e=>{if(e.target.closest('.rowcb')||e.target.closest('td.cb'))return;location.hash='#/app/'+t.dataset.id};
 });
 document.querySelectorAll('.rowcb').forEach(cb=>{
  cb.onclick=e=>e.stopPropagation();
  cb.onchange=e=>{e.stopPropagation();const id=cb.dataset.id;if(cb.checked)SEL.add(id);else SEL.delete(id);saveSel(SEL);
   const tr=cb.closest('tr');if(tr)tr.classList.toggle('on',cb.checked);selCnt();
   if(F.checkedOnly&&!cb.checked)rows()};
 });
 selCnt()};
if((location.hash.slice(1)||'/').startsWith('/list'))list();

/* ===== v1.5.3: Detail carousel prev/next (list order) ===== */
const F_KEY='jhp_list_filters';
(function restoreF(){try{const s=JSON.parse(sessionStorage.getItem(F_KEY)||'null');if(s&&typeof s==='object'){
  ['q','st','tr','rt','from','to','sort'].forEach(k=>{if(s[k]!=null)F[k]=s[k]});
  if(s.dir===1||s.dir===-1)F.dir=s.dir;
  if(s.sort==='applied'&&s.dir===-1&&!s.v155){F.sort='smart';F.dir=1}
  if(typeof s.checkedOnly==='boolean')F.checkedOnly=s.checkedOnly;
  if(typeof s.wholeWords==='boolean')F.wholeWords=s.wholeWords;if(typeof s.titleOnly==='boolean')F.titleOnly=s.titleOnly;/* v1.7.7 */
}}catch(e){}})();
const saveF=()=>{try{sessionStorage.setItem(F_KEY,JSON.stringify({q:F.q,st:F.st,tr:F.tr,rt:F.rt,from:F.from,to:F.to,sort:F.sort,dir:F.dir,checkedOnly:!!F.checkedOnly,wholeWords:!!F.wholeWords,titleOnly:!!F.titleOnly,v155:1}))}catch(e){}};
/* v1.7.7: optional search options. Default (both off) = the original case-insensitive substring match over company, role, notes(+outstanding), location, JH-ID. */
const reEsc177=s=>String(s).replace(/[.*+?^{}()|[\]\\]/g,'\\$&');
const isWordCh177=c=>/[\p{L}\p{N}_]/u.test(c);
function wholeWordRe177(q){const t=String(q).trim();if(!t)return null;
 const body=t.split(/\s+/).map(reEsc177).join('[\\s\\-\u2010-\u2015\\/]+');/* multi-word: words in order, separated by spaces, hyphens or slashes */
 const pre=isWordCh177(t[0])?'(?<![\\p{L}\\p{N}_])':'', post=isWordCh177(t[t.length-1])?'(?![\\p{L}\\p{N}_])':'';
 try{return new RegExp(pre+body+post,'iu')}catch(e){return null}}
function searchHit177(a,q){ /* q is already lower-cased */
 const hay=(F.titleOnly?[a.company,a.role]:[a.company,a.role,a.notes,a.location,a.id]).map(x=>x==null?'':String(x)).join(' ').toLowerCase();
 if(!F.wholeWords)return hay.includes(q);
 const re=wholeWordRe177(F.q);return re?re.test(hay):hay.includes(q)}
function filteredApps(){const q=(F.q||'').toLowerCase();let r=A.filter(a=>(!q||searchHit177(a,q))&&(!F.st||a.status===F.st)&&(!F.tr||a.track===F.tr)&&(!F.rt||a.routeN===F.rt)&&(!F.from||a.applied>=F.from)&&(!F.to||(a.applied&&a.applied<=F.to))&&(!F.checkedOnly||SEL.has(a.id)));
 if(F.sort==='smart'){const nd=a=>a.found>a.posted?a.found:(a.posted||a.found||'');r.sort((x,y)=>{const xa=x.applied?1:0,ya=y.applied?1:0;if(xa!==ya)return xa-ya;return xa?String(y.applied).localeCompare(String(x.applied)):nd(y).localeCompare(nd(x))});return r}/* v1.5.5 default: not-applied first (newest found/posted), then applied newest */
 r.sort((x,y)=>String(x[F.sort]||'').localeCompare(String(y[F.sort]||''),undefined,{numeric:true})*(F.dir||1));return r}
rows=function(){saveF();const r=filteredApps();window._LIST_VIS=r;
 $('#tb').innerHTML=r.map(a=>`<tr class="r${SEL.has(a.id)?' on':''}" data-id="${a.id}">
 <td class="cb"><input type="checkbox" class="rowcb" data-id="${esc(a.id)}" ${SEL.has(a.id)?'checked':''} aria-label="Select ${esc(a.id)}"></td>
 <td class="idcol"><code>${esc(a.id)}</code></td>
 <td class="k"><div class="co">${esc(a.company)}</div><div>${esc(a.role)}</div><div class="small muted">${esc(a.location)}</div><div class="mob small"><code>${esc(a.id)}</code> · ${chip(a.status)} ${tchip(a)} · found ${fmtD(a.found)}${a.applied?' · applied '+fmtD(a.applied):''}</div></td>
 <td>${chip(a.status)}</td><td>${tchip(a)}</td><td class="small">${fmtD(a.found)}</td><td>${fmtD(a.applied)}</td><td class="small">${pay(a)}</td><td>${a.asked?esc(a.asked):'<span class="muted">—</span>'}</td><td class="small" title="${esc(a.medical||'')}">${medS(a.medical)}</td><td class="small">${esc(a.routeN)}</td></tr>`).join('');
 $('#cnt').textContent=`Showing ${r.length} of ${A.length}`+(SEL.size?` · ${SEL.size} checked (all filters)`:'');
 document.querySelectorAll('tr.r').forEach(t=>{
  t.onclick=e=>{if(e.target.closest('.rowcb')||e.target.closest('td.cb'))return;location.hash='#/app/'+t.dataset.id};
 });
 document.querySelectorAll('.rowcb').forEach(cb=>{
  cb.onclick=e=>e.stopPropagation();
  cb.onchange=e=>{e.stopPropagation();const id=cb.dataset.id;if(cb.checked)SEL.add(id);else SEL.delete(id);saveSel(SEL);
   const tr=cb.closest('tr');if(tr)tr.classList.toggle('on',cb.checked);selCnt();
   if(F.checkedOnly&&!cb.checked)rows()};
 });
 selCnt()};
function carouselBar(id){const ids=filteredApps().map(a=>a.id);const i=ids.indexOf(id);const n=ids.length;
 const prev=i>0?ids[i-1]:null;const next=i>=0&&i<n-1?ids[i+1]:null;
 const pos=i>=0?`<code>${esc(id)}</code> · ${i+1} of ${n}`:`<code>${esc(id)}</code> · <span class="muted">not in current list</span>`;
 return`<div class="carbar" role="navigation" aria-label="Application navigation">
  <a class="back" href="#/list">← All applications</a>
  <span class="carpos">${pos}</span>
  <div class="carnav">
   <button type="button" class="btn ghost carn" id="carPrev" ${prev?'':'disabled'} data-id="${prev||''}" title="Previous (←)" aria-label="Previous application">‹ Prev</button>
   <button type="button" class="btn ghost carn" id="carNext" ${next?'':'disabled'} data-id="${next||''}" title="Next (→)" aria-label="Next application">Next ›</button>
  </div></div>`}
const _detail153=detail;
detail=function(id){_detail153(id);const a=A.find(x=>x.id===id);if(!a)return;
 const back=document.querySelector('#app > a.back');
 if(back)back.outerHTML=carouselBar(id);
 else{const root=$('#app');if(root)root.insertAdjacentHTML('afterbegin',carouselBar(id))}
 const go=btn=>{const nid=btn&&btn.dataset.id;if(nid)location.hash='#/app/'+nid};
 const p=$('#carPrev'),n=$('#carNext');
 if(p)p.onclick=e=>{e.preventDefault();if(!p.disabled)go(p)};
 if(n)n.onclick=e=>{e.preventDefault();if(!n.disabled)go(n)}};
if(!window._carKeys){window._carKeys=1;addEventListener('keydown',e=>{
 if(e.defaultPrevented||(e.key!=='ArrowLeft'&&e.key!=='ArrowRight'))return;
 const t=e.target;if(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable))return;
 const h=location.hash.slice(1)||'/';if(!h.startsWith('/app/'))return;
 const btn=e.key==='ArrowLeft'?$('#carPrev'):$('#carNext');
 if(btn&&!btn.disabled&&btn.dataset.id){e.preventDefault();location.hash='#/app/'+btn.dataset.id}
})}
if((location.hash.slice(1)||'/').startsWith('/app/'))nav();

/* ===== v1.5.7: My rating (Philos's own 1–5 ratings; separate from computed Fit) ===== */
const MR_F=[['enjoyment','Enjoyment'],['culture','Culture'],['people','People'],['growth','Future growth'],['mission','Mission'],['workload','Workload','how manageable the workload looks'],['pay','Pay','how good the pay is']];/* v1.7.3: + Workload, Pay */
const MR_KEY='jhp_list_mr';
F.mr=(()=>{try{return sessionStorage.getItem(MR_KEY)||''}catch(e){return''}})();
const mrCalc=r=>{r=r||{};const v=MR_F.map(([k])=>r[k]).filter(x=>x!=null&&x!=='');
 const avg=v.length?Math.round(v.reduce((s,x)=>s+Number(x),0)/v.length*10)/10:null;
 const man=r.overall_manual!=null&&r.overall_manual!==''?Number(r.overall_manual):null;
 return{avg,n:v.length,man,overall:man!=null?man:avg,src:man!=null?'manual':(avg!=null?'avg':'')}};
const mrApply=a=>{const c=mrCalc((window.RATINGS||{})[a.id]);a.myOverall=c.overall;a.myOverallSrc=c.src;a.myN=c.n;return c};
A.forEach(mrApply);
const mrFmt=x=>x==null?'':Number(x).toFixed(1);
const isChisholm=a=>/chisholm|track\s*f\b/i.test([a.notes,a.fitNotes,a.company].join(' '));
function mrBadge(a){if(a.myOverall==null)return'<span class="muted">—</span>';
 const r=(window.RATINGS||{})[a.id]||{};const tip=MR_F.map(([k,l])=>`${l}: ${r[k]??'–'}`).join(' · ')+(a.myOverallSrc==='manual'?' · Overall set by you':` · Overall = average of ${a.myN}`);
 return`<span class="mrb mr${Math.round(a.myOverall)}" title="${esc(tip)}">★ ${mrFmt(a.myOverall)}</span><span class="mrsrc">${a.myOverallSrc==='manual'?'set':'avg'}</span>`}
const _fa157=filteredApps;
filteredApps=function(){let r=_fa157();const m=F.mr||'';
 if(m==='unrated')r=r.filter(a=>a.myOverall==null);else if(m==='rated')r=r.filter(a=>a.myOverall!=null);else if(m)r=r.filter(a=>a.myOverall!=null&&a.myOverall>=Number(m));
 if(F.sort==='myOverall')r.sort((x,y)=>{const a=x.myOverall,b=y.myOverall;if(a==null&&b==null)return 0;if(a==null)return 1;if(b==null)return-1;return(a-b)*(F.dir||1)});/* unrated always last */
 return r};
const _list157=list,_rows157=rows;
list=function(){_list157();
 const st=document.querySelector('th[data-k="status"]');if(st){st.classList.add('stcol');
  st.insertAdjacentHTML('afterend',`<th data-k="myOverall" class="mrcol" title="Your own rating (Overall). Click to sort; unrated roles stay at the bottom.">My rating${F.sort==='myOverall'?(F.dir>0?' ▲':' ▼'):''}</th>`);
  const th=document.querySelector('th[data-k="myOverall"]');th.onclick=()=>{F.dir=F.sort==='myOverall'?-F.dir:-1;F.sort='myOverall';list()}}
 const fl=document.querySelector('.filters');const sel=$('#mr');
 if(fl&&!sel){const o=[['','Any my rating'],['rated','Rated'],['unrated','Unrated'],['4.5','My rating ≥ 4.5'],['4','My rating ≥ 4'],['3.5','My rating ≥ 3.5'],['3','My rating ≥ 3'],['2','My rating ≥ 2']];
  const chk=fl.querySelector('.chkf');const h=`<select id="mr" title="Filter by your Overall rating">${o.map(([v,l])=>`<option value="${v}" ${F.mr===v?'selected':''}>${l}</option>`).join('')}</select>`;
  if(chk)chk.insertAdjacentHTML('beforebegin',h);else fl.insertAdjacentHTML('beforeend',h);
  $('#mr').onchange=e=>{F.mr=e.target.value;try{sessionStorage.setItem(MR_KEY,F.mr)}catch(_){}rows()}}
 rows()};
rows=function(){_rows157();
 const vis=window._LIST_VIS||[];
 document.querySelectorAll('#tb tr.r').forEach(tr=>{const a=A.find(x=>x.id===tr.dataset.id);if(!a)return;const tds=tr.children;
  if(tds[3]){tds[3].classList.add('stcol');tds[3].insertAdjacentHTML('afterend',`<td class="mrcol">${mrBadge(a)}</td>`)}
  const mob=tr.querySelector('.mob');if(mob&&a.myOverall!=null)mob.insertAdjacentHTML('beforeend',` · ${mrBadge(a)}`)});
 if(F.mr){const c=$('#cnt');if(c&&!/rating/.test(c.textContent))c.textContent+=` · my rating filter: ${$('#mr')?$('#mr').selectedOptions[0].textContent:F.mr}`}};
function mrCard(a){const r=(window.RATINGS||{})[a.id]||{};const c=mrCalc(r);const ch=isChisholm(a);
 const row=(f)=>{const [k,l]=f;return `<div class="mrrow${k==='mission'&&ch?' hl':''}" data-f="${k}"><span class="mrl">${l}${f[2]?`<span class="small muted"> · ${esc(f[2])}</span>`:''}${k==='mission'?`<span class="small muted"> ${ch?'· key for this Chisholm / Track F role':'· esp. Chisholm roles'}</span>`:''}</span><span class="mrbtns">${[1,2,3,4,5].map(n=>`<button type="button" class="mrn${r[k]===n?' on':''}${r[k]!=null&&n<=r[k]?' fill':''}" data-v="${n}" title="${r[k]===n?'Click again to clear':l+': '+n}">${n}</button>`).join('')}</span></div>`};
 return`<div class="card" id="myrate" style="margin-bottom:16px"><h2>⭐ My rating <span class="small muted" style="font-weight:400">· how much you like this role (separate from Fit)</span></h2>
 ${window.RATINGS_OK===false?'<p class="small" style="color:#b42318">Ratings table not set up yet (run alter_v157_role_ratings.sql).</p>':''}
 <div class="mrgrid">${MR_F.map(row).join('')}</div>
 <div class="mrov"><div><span class="mrl"><b>Overall</b></span> <span class="mrbig">${c.overall!=null?'★ '+mrFmt(c.overall):'—'}</span>
  <span class="chip ${c.src==='manual'?'s-Interview':'s-Found'}" id="mrSrc">${c.src==='manual'?'Set by you':c.src==='avg'?`Average of ${c.n}`:'Not rated'}</span>${c.src==='manual'&&c.avg!=null?` <span class="small muted">(average would be ${mrFmt(c.avg)})</span>`:''}</div>
  <div class="mrovin"><input id="mrOvIn" type="number" min="1" max="5" step="0.1" placeholder="Your Overall, 1–5" title="Type your own Overall (1–5, one decimal). Leave blank to use the average." value="${c.man!=null?mrFmt(c.man):''}">
  <button type="button" class="btn" id="mrOvSet" style="border:0;cursor:pointer">Set Overall</button>
  <button type="button" class="btn ghost" id="mrOvClr" ${c.man==null?'disabled':''} title="Remove your own Overall and go back to the average">Use average</button></div></div>
 <div class="small muted">Click a number to rate; click it again to clear. Leave Overall blank to use the average of the ones you rate. <span id="mrMsg"></span></div></div>`}
async function mrSave(a,patch){const cur=Object.assign({},(window.RATINGS||{})[a.id]||{});const r=Object.assign(cur,patch);
 const row={application_id:a.id};MR_F.forEach(([k])=>row[k]=r[k]??null);row.overall_manual=r.overall_manual??null;
 const empty=MR_F.every(([k])=>row[k]==null)&&row.overall_manual==null;
 const m=$('#mrMsg');if(m){m.style.color='';m.textContent='Saving…'}
 let res;if(empty)res=await window.SB.from('role_ratings').delete().eq('application_id',a.id);
 else res=await window.SB.from('role_ratings').upsert(row,{onConflict:'application_id'}).select();
 if(res.error||(!empty&&(!res.data||!res.data.length))){const mm=$('#mrMsg');if(mm){mm.style.color='#b42318';mm.textContent='Error: '+(res.error?res.error.message:'not saved (permission)')}return}
 window.RATINGS=window.RATINGS||{};if(empty)delete window.RATINGS[a.id];else window.RATINGS[a.id]=res.data[0];
 mrApply(a);mrMount(a);const mm=$('#mrMsg');if(mm){mm.style.color='#067647';mm.textContent='Saved ✓'}}
function mrHeader(a){const h=document.querySelector('#app .card .chip.mrhd');const t=a.myOverall!=null?`My rating ★ ${mrFmt(a.myOverall)}${a.myOverallSrc==='manual'?'':' (avg)'}`:'My rating —';
 if(h){h.textContent=t;return}const fit=[...document.querySelectorAll('#app .card .chip')].find(x=>/^Fit /.test(x.textContent));
 if(fit)fit.insertAdjacentHTML('afterend',` <a href="#myrate" class="chip mrhd s-Found" onclick="event.preventDefault();document.getElementById('myrate').scrollIntoView({behavior:'smooth'})">${esc(t)}</a>`)}
function mrMount(a){const old=$('#myrate');const html=mrCard(a);
 if(old)old.outerHTML=html;else{const col=document.querySelector('.dgrid > div:first-child');if(!col)return;col.insertAdjacentHTML('afterbegin',html)}
 mrHeader(a);const card=$('#myrate');
 card.querySelectorAll('.mrrow').forEach(rw=>{const k=rw.dataset.f;rw.querySelectorAll('.mrn').forEach(b=>b.onclick=()=>{const v=Number(b.dataset.v);const cur=((window.RATINGS||{})[a.id]||{})[k];mrSave(a,{[k]:cur===v?null:v})})});
 const inp=$('#mrOvIn');const set=()=>{const s=inp.value.trim();if(!s){const m=$('#mrMsg');if(m){m.style.color='#b42318';m.textContent='Type a number from 1 to 5, or use "Use average"'}return}
  const v=Math.round(Number(s)*10)/10;if(!(v>=1&&v<=5)){const m=$('#mrMsg');if(m){m.style.color='#b42318';m.textContent='Overall must be between 1 and 5'}return}mrSave(a,{overall_manual:v})};
 $('#mrOvSet').onclick=set;inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();set()}};
 $('#mrOvClr').onclick=()=>mrSave(a,{overall_manual:null})}
const _detail157=detail;
detail=function(id){_detail157(id);const a=A.find(x=>x.id===id);if(!a)return;mrApply(a);mrMount(a)};
nav();

/* ===== v1.5.9: Questions for Philos (application_questions; answered here, read by the assistant) ===== */
const AQ_KEY='jhp_list_aq';
F.aq=(()=>{try{return sessionStorage.getItem(AQ_KEY)||''}catch(e){return''}})();
const aqFor=id=>(window.AQ||[]).filter(q=>q.application_id===id&&q.status!=='withdrawn');
const aqOpenN=id=>aqFor(id).filter(q=>q.status==='open').length;
const aqAnsN=id=>aqFor(id).filter(q=>q.status==='answered').length;
function aqBadge(a){const n=aqOpenN(a.id);return n?`<span class="aqb" title="${n} open question${n>1?'s':''} for you on this role">❓ ${n} open</span>`:''}
const _fa159=filteredApps;
filteredApps=function(){let r=_fa159();if(F.aq==='open')r=r.filter(a=>aqOpenN(a.id));else if(F.aq==='answered')r=r.filter(a=>aqAnsN(a.id));else if(F.aq==='any')r=r.filter(a=>aqFor(a.id).length);return r};
const _list159=list,_rows159=rows;
list=function(){_list159();const fl=document.querySelector('.filters');
 if(fl&&!$('#aqf')){const tot=(window.AQ||[]).filter(q=>q.status==='open').length;
  const o=[['','Any questions'],['open',`Has open questions (${tot})`],['answered','Has answered questions'],['any','Has any questions']];
  const h=`<select id="aqf" title="Questions for Philos">${o.map(([v,l])=>`<option value="${v}" ${F.aq===v?'selected':''}>${l}</option>`).join('')}</select>`;
  const chk=fl.querySelector('.chkf');if(chk)chk.insertAdjacentHTML('beforebegin',h);else fl.insertAdjacentHTML('beforeend',h);
  $('#aqf').onchange=e=>{F.aq=e.target.value;try{sessionStorage.setItem(AQ_KEY,F.aq)}catch(_){}rows()}}
 rows()};
rows=function(){_rows159();
 document.querySelectorAll('#tb tr.r').forEach(tr=>{const a=A.find(x=>x.id===tr.dataset.id);if(!a)return;const b=aqBadge(a);if(!b)return;
  const co=tr.querySelector('.co');if(co)co.insertAdjacentHTML('beforeend',' '+b)});
 if(F.aq){const c=$('#cnt');if(c&&!/question/.test(c.textContent))c.textContent+=` · questions filter: ${$('#aqf')?$('#aqf').selectedOptions[0].textContent:F.aq}`}};
const _dash159=dash;
dash=function(){_dash159();const open=(window.AQ||[]).filter(q=>q.status==='open');if(!open.length)return;
 const ids=[...new Set(open.map(q=>q.application_id))];const names=ids.map(id=>(A.find(a=>a.id===id)||{}).company||id);
 const ul=[...document.querySelectorAll('#app .card h2')].find(h=>/Action needed/.test(h.textContent));const list_=ul&&ul.parentElement.querySelector('ul.list');
 if(list_)list_.insertAdjacentHTML('afterbegin',`<li><a href="#/list" id="aqgo"><b>❓ ${open.length} question${open.length>1?'s':''} waiting for you on ${ids.length} role${ids.length>1?'s':''}</b></a><div class="small muted">${names.slice(0,5).map(esc).join(', ')}${names.length>5?'…':''} — answer them right on each role</div></li>`);
 const go=$('#aqgo');if(go)go.onclick=()=>{F.aq='open';try{sessionStorage.setItem(AQ_KEY,'open')}catch(_){}}};
function aqItem(q){const ans=q.status==='answered';const nm='aq_'+q.id;
 const inp=q.kind==='choice'?`<div class="aqopts">${(q.options||[]).map(o=>`<label class="aqopt${q.answer===o?' on':''}"><input type="radio" name="${nm}" value="${esc(o)}" ${q.answer===o?'checked':''}> ${esc(o)}</label>`).join('')}</div>
  <input type="text" class="aqnote" placeholder="Optional comment" value="${esc(q.answer_note||'')}">`
  :`<textarea class="aqtext" rows="4" placeholder="Type your answer…">${esc(q.answer||'')}</textarea>`;
 return`<div class="aqq ${ans?'ans':'open'}" data-id="${q.id}"><div class="aqhd"><b>${esc(q.question)}</b> <span class="chip ${ans?'s-Applied':'s-Found'}">${ans?'Answered '+fmtTS(q.answered_at):'Open'}</span></div>
 ${q.detail?`<div class="small muted aqdet">${esc(q.detail)}</div>`:''}${inp}
 <div class="aqbtns"><button type="button" class="btn aqsave" style="border:0;cursor:pointer">${ans?'Update answer':'Save answer'}</button>${ans?' <button type="button" class="btn ghost aqclr">Clear (reopen)</button>':''} <span class="small aqmsg"></span></div></div>`}
function aqCard(a){const qs=aqFor(a.id);if(!qs.length&&window.AQ_OK!==false)return'';
 const open=qs.filter(q=>q.status==='open');const sorted=[...open,...qs.filter(q=>q.status!=='open')];
 return`<div class="card aqcard" id="aqcard" style="margin-bottom:16px"><h2>❓ Questions for you <span class="small muted" style="font-weight:400">· ${open.length} open of ${qs.length} · your answers save here and I'll read them before submitting</span></h2>
 ${window.AQ_OK===false?'<p class="small" style="color:#b42318">Questions table not set up yet (run alter_v159_application_questions.sql).</p>':''}${sorted.map(aqItem).join('')}</div>`}
function aqHeader(a){const n=aqOpenN(a.id);const h=$('#app .chip.aqhd');if(h){if(!n)h.remove();else h.textContent=`❓ ${n} open question${n>1?'s':''}`;return}if(!n)return;
 const fit=[...document.querySelectorAll('#app .card .chip')].find(x=>/^Fit /.test(x.textContent));
 if(fit)fit.insertAdjacentHTML('afterend',` <a href="#aqcard" class="chip aqhd" onclick="event.preventDefault();document.getElementById('aqcard').scrollIntoView({behavior:'smooth'})">❓ ${n} open question${n>1?'s':''}</a>`)}
function aqMount(a){const html=aqCard(a);const old=$('#aqcard');
 if(old){if(html)old.outerHTML=html;else old.remove()}else if(html){const col=document.querySelector('.dgrid > div:first-child');if(!col)return;col.insertAdjacentHTML('afterbegin',html)}
 aqHeader(a);const card=$('#aqcard');if(!card)return;
 card.querySelectorAll('.aqq').forEach(el=>{const q=(window.AQ||[]).find(x=>x.id===el.dataset.id);if(!q)return;
  el.querySelectorAll('input[type=radio]').forEach(r=>r.onchange=()=>el.querySelectorAll('.aqopt').forEach(l=>l.classList.toggle('on',l.querySelector('input').checked)));
  el.querySelector('.aqsave').onclick=()=>{let ans,note=null;
   if(q.kind==='choice'){const c=el.querySelector('input[type=radio]:checked');ans=c?c.value:'';note=(el.querySelector('.aqnote')||{}).value||null}else ans=(el.querySelector('.aqtext')||{}).value||'';
   if(!String(ans).trim()){const m=el.querySelector('.aqmsg');m.style.color='#b42318';m.textContent=q.kind==='choice'?'Pick one of the choices first':'Type an answer first';return}
   aqSave(a,q,{answer:String(ans).trim(),answer_note:note&&note.trim()?note.trim():null},el)};
  const clr=el.querySelector('.aqclr');if(clr)clr.onclick=()=>aqSave(a,q,{answer:null,answer_note:null},el)})}
async function aqSave(a,q,patch,el){const m=el.querySelector('.aqmsg');m.style.color='';m.textContent='Saving…';
 const res=await window.SB.from('application_questions').update(patch).eq('id',q.id).select();
 if(res.error||!res.data||!res.data.length){m.style.color='#b42318';m.textContent='Error: '+(res.error?res.error.message:'not saved (permission or sign-in expired)');return}
 const i=window.AQ.findIndex(x=>x.id===q.id);if(i>=0)window.AQ[i]=res.data[0];aqMount(a);
 const el2=document.querySelector(`.aqq[data-id="${q.id}"] .aqmsg`);if(el2){el2.style.color='#067647';el2.textContent='Saved ✓'}}
const _detail159=detail;
detail=function(id){_detail159(id);const a=A.find(x=>x.id===id);if(!a)return;aqMount(a)};
nav();
/* ===== v1.5.10: Outstanding column next to Status (tracker blocking items + last discussed) ===== */
const OUT_KEY='jhp_list_out';
F.out=(()=>{try{return sessionStorage.getItem(OUT_KEY)||''}catch(e){return''}})();
function outLast(s){
  s=String(s||'');
  let m=s.match(/last discussed\s+(\d{4}-\d{2}-\d{2})/i); if(m)return m[1];
  m=s.match(/\((\d{4}-\d{2}-\d{2})\)\s*$/); if(m)return m[1];
  m=s.match(/\(([A-Za-z]{3,9})\s+(\d{1,2})\)\s*$/);
  if(m){const months={jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12'};
    const mon=months[m[1].slice(0,3).toLowerCase()]; if(mon)return `${(window.DATA_AS_OF||'2026').slice(0,4)}-${mon}-${String(m[2]).padStart(2,'0')}`;}
  return '';
}
function outShort(s){
  let t=String(s||'').replace(/\s*\(last discussed\s+\d{4}-\d{2}-\d{2}\)\s*$/i,'').trim();
  if(t.length>120)t=t.slice(0,117).replace(/\s+\S*$/,'')+'…';
  return t;
}
function outCell(a){
  const t=(a.outstanding||'').trim();
  if(!t)return '<span class="muted">—</span>';
  const last=outLast(t);
  return `<div class="outcell" title="${esc(t)}"><div class="outtxt">${esc(outShort(t))}</div>${last?`<div class="small muted">Last discussed ${fmtD(last)}</div>`:''}</div>`;
}
function outTh(){return `<th data-k="outstanding" class="outcol" title="Decisions and approvals still needed, plus the last date they were discussed.">Outstanding${F.sort==='outstanding'?(F.dir>0?' ▲':' ▼'):''}</th>`}
const _fa1510=filteredApps;
filteredApps=function(){
  const q=(F.q||'').toLowerCase();
  const bak=A.map(a=>a.notes);
  A.forEach(a=>{if((a.outstanding||'').trim())a.notes=(a.notes||'')+' '+a.outstanding});
  let r=_fa1510();
  A.forEach((a,i)=>a.notes=bak[i]);
  if(q)r=r.filter(a=>{ /* inner search already ran on notes+outstanding; keep r */ return true});
  if(F.out==='yes')r=r.filter(a=>(a.outstanding||'').trim());
  if(F.sort==='outstanding'){
    r.sort((x,y)=>{
      const xt=(x.outstanding||'').trim(),yt=(y.outstanding||'').trim();
      if(!xt&&!yt)return 0; if(!xt)return 1; if(!yt)return-1;
      const xd=outLast(xt)||'',yd=outLast(yt)||'';
      if(xd!==yd)return xd.localeCompare(yd)*(F.dir||1);
      return xt.localeCompare(yt)*(F.dir||1);
    });
  }
  return r;
};
const _list1510=list,_rows1510=rows;
list=function(){_list1510();
  const st=document.querySelector('th[data-k="status"]');
  if(st&&!document.querySelector('th[data-k="outstanding"]')){
    st.insertAdjacentHTML('afterend',outTh());
    const th=document.querySelector('th[data-k="outstanding"]');
    if(th)th.onclick=()=>{F.dir=F.sort==='outstanding'?-F.dir:-1;F.sort='outstanding';list()};
  }
  const fl=document.querySelector('.filters');
  if(fl&&!$('#outf')){
    const n=A.filter(a=>(a.outstanding||'').trim()).length;
    const o=[['','Any outstanding'],['yes',`Has outstanding (${n})`]];
    const h=`<select id="outf" title="Outstanding (blocking items)">${o.map(([v,l])=>`<option value="${v}" ${F.out===v?'selected':''}>${l}</option>`).join('')}</select>`;
    const aqf=$('#aqf'); if(aqf)aqf.insertAdjacentHTML('afterend',h); else{const chk=fl.querySelector('.chkf'); if(chk)chk.insertAdjacentHTML('beforebegin',h); else fl.insertAdjacentHTML('beforeend',h);}
    $('#outf').onchange=e=>{F.out=e.target.value;try{sessionStorage.setItem(OUT_KEY,F.out)}catch(_){}rows()};
  }
  rows()};
rows=function(){_rows1510();
  document.querySelectorAll('#tb tr.r').forEach(tr=>{
    const a=A.find(x=>x.id===tr.dataset.id); if(!a)return;
    const tds=tr.children; if(!tds[3]||tr.querySelector('td.outcol'))return;
    tds[3].insertAdjacentHTML('afterend',`<td class="outcol">${outCell(a)}</td>`);
  });
  if(F.out==='yes'){const c=$('#cnt'); if(c&&!/outstanding/.test(c.textContent))c.textContent+=' · outstanding only'}};
const _dash1510=dash;
dash=function(){_dash1510();
  const held=A.filter(a=>(a.outstanding||'').trim()&&!['Applied','Interview','Offer','Rejected','Closed','Skipped'].includes(a.statusRaw||a.status));
  if(!held.length)return;
  const ul=[...document.querySelectorAll('#app .card h2')].find(h=>/Action needed/.test(h.textContent));
  const list_=ul&&ul.parentElement.querySelector('ul.list');
  if(list_&&!list_.querySelector('#outgo'))list_.insertAdjacentHTML('afterbegin',`<li><a href="#/list" id="outgo"><b>⏳ ${held.length} role${held.length===1?'':'s'} with outstanding items</b></a><div class="small muted">${held.slice(0,5).map(a=>esc(a.company)).join(', ')}${held.length>5?'…':''} — what's still holding a package or submission</div></li>`);
  const go=$('#outgo'); if(go)go.onclick=()=>{F.out='yes';try{sessionStorage.setItem(OUT_KEY,'yes')}catch(_){}}};
function outCard(a){
  const t=(a.outstanding||'').trim(); if(!t)return'';
  const last=outLast(t);
  return `<div class="card outcard" id="outcard" style="margin-bottom:16px"><h2>⏳ Outstanding <span class="small muted" style="font-weight:400">${last?' · last discussed '+fmtD(last):' · decisions still needed'}</span></h2><p style="white-space:pre-wrap">${esc(t)}</p></div>`;
}
function outMount(a){
  const html=outCard(a); const old=$('#outcard');
  if(old){if(html)old.outerHTML=html;else old.remove()}
  else if(html){const col=document.querySelector('.dgrid > div:first-child'); if(!col)return;
    const aq=$('#aqcard'); if(aq)aq.insertAdjacentHTML('beforebegin',html); else col.insertAdjacentHTML('afterbegin',html)}
}
const _detail1510=detail;
detail=function(id){_detail1510(id); const a=A.find(x=>x.id===id); if(!a)return; outMount(a)};
nav();
/* ===== v1.6.0: Standard Answers (standard_answers; canned answers for ALL applications, editable here, read by the assistant) ===== */
const fmtET=t=>t?new Date(t).toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})+' ET':'—';
let SA=null,SAQ='';
async function saLoad(){const r=await window.SB.from('standard_answers').select('*').order('sort').order('question').limit(1000);if(r.error)throw r.error;SA=r.data||[]}
async function stdAnswers(){
 document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('on',x.dataset.v==='std'));
 $('#app').innerHTML='<div class="card"><h1>Standard Answers</h1><p class="muted">Loading…</p></div>';
 try{if(!SA)await saLoad()}catch(err){$('#app').innerHTML=`<div class="card"><h1>Standard Answers</h1><p class="small" style="color:#b42318">Couldn't load: ${esc(err.message)}${/does not exist|relation/.test(err.message)?' (run alter_v160_standard_answers.sql)':''}</p></div>`;return}
 const last=SA.reduce((m,r)=>r.updated_at>m?r.updated_at:m,'');
 $('#app').innerHTML=`<div class="card"><h1>Standard Answers</h1><p class="sub">Canned answers that apply to <b>every</b> application. Edit an answer or note and press Save; I read this page before filling any form. Anything not here still gets asked first.</p>
 <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px"><input id="saq" placeholder="Search answers…" value="${esc(SAQ)}" style="flex:1;min-width:200px;padding:8px;border:1px solid #d9dde6;border-radius:8px"><span class="small muted">${SA.length} answers · last updated ${fmtET(last)}</span></div></div><div id="sal"></div>`;
 const draw=()=>{const q=SAQ.toLowerCase();const rows=SA.filter(r=>!q||[r.category,r.question,r.answer,r.notes].join(' ').toLowerCase().includes(q));
  const cats=[...new Set(rows.map(r=>r.category))];
  $('#sal').innerHTML=cats.map(c=>`<div class="card sacat" style="margin-top:16px"><h2>${esc(c)} <span class="small muted" style="font-weight:400">· ${rows.filter(r=>r.category===c).length}</span></h2>
   ${rows.filter(r=>r.category===c).map(r=>`<div class="saq" data-id="${r.id}"><div class="saqh"><b>${esc(r.question)}</b><span class="small muted">updated ${fmtET(r.updated_at)}</span></div>
    <div class="saf"><label class="small muted">Answer<textarea class="saa" rows="1">${esc(r.answer||'')}</textarea></label><label class="small muted">Notes<textarea class="san" rows="1" placeholder="Optional">${esc(r.notes||'')}</textarea></label></div>
    <div class="sab"><button type="button" class="btn sas" style="border:0;cursor:pointer" disabled>Save</button> <span class="small sam"></span></div></div>`).join('')}</div>`).join('')||'<div class="card" style="margin-top:16px"><p class="muted">No matches</p></div>';
  document.querySelectorAll('#sal textarea').forEach(t=>{const fit=()=>{t.style.height='auto';t.style.height=(t.scrollHeight+2)+'px'};fit();t.addEventListener('input',fit)});
  document.querySelectorAll('.saq').forEach(el=>{const r=SA.find(x=>x.id===el.dataset.id);const b=el.querySelector('.sas'),m=el.querySelector('.sam');
   const dirty=()=>{const d=el.querySelector('.saa').value.trim()!==(r.answer||'')||el.querySelector('.san').value.trim()!==(r.notes||'');b.disabled=!d;if(d){m.style.color='#b54708';m.textContent='Unsaved changes'}else m.textContent=''};
   el.querySelectorAll('textarea').forEach(t=>t.addEventListener('input',dirty));
   b.onclick=async()=>{m.style.color='';m.textContent='Saving…';b.disabled=true;
    const patch={answer:el.querySelector('.saa').value.trim()||null,notes:el.querySelector('.san').value.trim()||null};
    const res=await window.SB.from('standard_answers').update(patch).eq('id',r.id).select();
    if(res.error||!res.data||!res.data.length){m.style.color='#b42318';m.textContent='Error: '+(res.error?res.error.message:'not saved (permission or sign-in expired)');b.disabled=false;return}
    Object.assign(r,res.data[0]);el.querySelector('.saqh .muted').textContent='updated '+fmtET(r.updated_at);m.style.color='#067647';m.textContent='Saved ✓'}})};
 $('#saq').oninput=e=>{SAQ=e.target.value;draw()};draw()}
const _dash160=dash;dash=function(){if(location.hash.startsWith('#/answers'))return stdAnswers();return _dash160()};
nav();

/* ===== v1.6.1: one Dashboard "Action needed" item for roles waiting on Philos ===== */
const FINAL_ST=['Applied','Interview','Offer','Rejected','Closed','Skipped'];
function hasOutstandingHeld(a){return !!(a.outstanding||'').trim()&&!FINAL_ST.includes(a.statusRaw||a.status)}
function waitingOnYou(a){return aqOpenN(a.id)>0||hasOutstandingHeld(a)}
function waitingRoles(){
  const seen=new Set(),out=[];
  (window.AQ||[]).filter(q=>q.status==='open').forEach(q=>{
    if(seen.has(q.application_id))return;
    const a=A.find(x=>x.id===q.application_id);
    if(a){seen.add(a.id);out.push(a)}
  });
  A.filter(hasOutstandingHeld).forEach(a=>{if(!seen.has(a.id)){seen.add(a.id);out.push(a)}});
  return out;
}
const _fa161=filteredApps;
filteredApps=function(){let r=_fa161();if(F.aq==='waiting')r=r.filter(waitingOnYou);return r};
const _list161=list;
list=function(){_list161();
  const sel=$('#aqf');
  if(sel&&!sel.querySelector('option[value="waiting"]')){
    const n=A.filter(waitingOnYou).length;
    sel.insertAdjacentHTML('beforeend',`<option value="waiting" ${F.aq==='waiting'?'selected':''}>Waiting on you (${n})</option>`);
  }
};
const _dash161=dash;
dash=function(){
  if(location.hash.startsWith('#/answers'))return stdAnswers();
  _dash161();
  if(location.hash.startsWith('#/comms'))return;
  ['#aqgo','#outgo'].forEach(id=>{const el=$(id);if(el){const li=el.closest('li');if(li)li.remove()}});
  const held=waitingRoles();
  if(!held.length)return;
  const ul=[...document.querySelectorAll('#app .card h2')].find(h=>/Action needed/.test(h.textContent));
  const list_=ul&&ul.parentElement.querySelector('ul.list');
  if(list_&&!list_.querySelector('#yougo'))list_.insertAdjacentHTML('afterbegin',`<li><a href="#/list" id="yougo"><b>🙋 ${held.length} role${held.length===1?'':'s'} waiting on you</b></a><div class="small muted">${held.slice(0,5).map(a=>esc(a.company)).join(', ')}${held.length>5?'…':''} — open questions or outstanding items</div></li>`);
  const go=$('#yougo');if(go)go.onclick=()=>{F.aq='waiting';try{sessionStorage.setItem(AQ_KEY,'waiting')}catch(_){}F.out='';try{sessionStorage.setItem(OUT_KEY,'')}catch(_){}};
};
nav();

/* ===== v1.6.2: work mode + office location (list column/filter; detail next to Commute) ===== */
const WM_KEY='jhp_list_wm';
F.wm=(()=>{try{return sessionStorage.getItem(WM_KEY)||''}catch(e){return''}})();
function wmLabel(a){
  const m=a.workMode||'';
  if(!m)return '';
  return a.workModeDetail?`${m} · ${a.workModeDetail}`:m;
}
function wmChip(a){
  const m=a.workMode||'';
  if(!m)return '<span class="muted">—</span>';
  const tip=esc(wmLabel(a)+(a.officeLocation?' · '+a.officeLocation:''));
  return `<span class="wmchip wm-${m}" title="${tip}">${esc(m)}</span>${a.workModeDetail?`<div class="small muted">${esc(a.workModeDetail)}</div>`:''}`;
}
function wmTh(){return `<th data-k="workMode" class="wmcol" title="On-site, Hybrid, or Remote">Work mode${F.sort==='workMode'?(F.dir>0?' ▲':' ▼'):''}</th>`}
const _fa162=filteredApps;
filteredApps=function(){
  const bak=A.map(a=>a.notes);
  A.forEach(a=>{a.notes=(a.notes||'')+' '+(a.workMode||'')+' '+(a.workModeDetail||'')+' '+(a.officeLocation||'')});
  let r=_fa162();
  A.forEach((a,i)=>a.notes=bak[i]);
  if(F.wm==='blank')r=r.filter(a=>!(a.workMode||'').trim());
  else if(F.wm)r=r.filter(a=>a.workMode===F.wm);
  if(F.sort==='workMode'){
    const rank=m=>({ 'On-site':1,'Hybrid':2,'Remote':3}[m]||9);
    r.sort((x,y)=>{
      const d=rank(x.workMode)-rank(y.workMode);
      if(d)return d*(F.dir||1);
      return String(x.workModeDetail||'').localeCompare(String(y.workModeDetail||''))*(F.dir||1);
    });
  }
  return r;
};
const _list162=list,_rows162=rows;
list=function(){_list162();
  const co=document.querySelector('th[data-k="company"]');
  if(co&&!document.querySelector('th[data-k="workMode"]')){
    co.insertAdjacentHTML('afterend',wmTh());
    const th=document.querySelector('th[data-k="workMode"]');
    if(th)th.onclick=()=>{F.dir=F.sort==='workMode'?-F.dir:1;F.sort='workMode';list()};
  }
  const fl=document.querySelector('.filters');
  if(fl&&!$('#wmf')){
    const counts={};
    A.forEach(a=>{const k=a.workMode||'blank';counts[k]=(counts[k]||0)+1});
    const o=[['',`All work modes`],[ 'On-site',`On-site (${counts['On-site']||0})`],[ 'Hybrid',`Hybrid (${counts['Hybrid']||0})`],[ 'Remote',`Remote (${counts['Remote']||0})`],[ 'blank',`Unspecified (${counts['blank']||0})`]];
    const h=`<select id="wmf" title="Work mode">${o.map(([v,l])=>`<option value="${v}" ${F.wm===v?'selected':''}>${l}</option>`).join('')}</select>`;
    const outf=$('#outf'); if(outf)outf.insertAdjacentHTML('afterend',h);
    else {const chk=fl.querySelector('.chkf'); if(chk)chk.insertAdjacentHTML('beforebegin',h); else fl.insertAdjacentHTML('beforeend',h);}
    $('#wmf').onchange=e=>{F.wm=e.target.value;try{sessionStorage.setItem(WM_KEY,F.wm)}catch(_){}rows()};
  }
  rows()};
rows=function(){_rows162();
  document.querySelectorAll('#tb tr.r').forEach(tr=>{
    const a=A.find(x=>x.id===tr.dataset.id); if(!a)return;
    if(tr.querySelector('td.wmcol'))return;
    const co=tr.querySelector('td.k');
    if(co)co.insertAdjacentHTML('afterend',`<td class="wmcol">${wmChip(a)}</td>`);
  });
  if(F.wm){const c=$('#cnt'); if(c&&!/work mode/.test(c.textContent))c.textContent+=` · work mode: ${F.wm==='blank'?'unspecified':F.wm}`}};
function wmMount(a){
  const dl=document.querySelector('.dgrid .kv')||document.querySelector('.kv');
  if(!dl||dl.querySelector('.wm-dt'))return;
  const dts=[...dl.querySelectorAll('dt')];
  const commute=dts.find(dt=>dt.textContent.trim()==='Commute');
  if(!commute)return;
  const dd=commute.nextElementSibling;
  if(!dd)return;
  const mode=a.workMode?`${esc(a.workMode)}${a.workModeDetail?`<div class="small muted">${esc(a.workModeDetail)}</div>`:''}`:'<span class="muted">—</span>';
  const off=a.officeLocation?esc(a.officeLocation):'<span class="muted">—</span>';
  dd.insertAdjacentHTML('afterend',`<dt class="wm-dt">Work mode</dt><dd class="wm-dd">${mode}</dd><dt class="wm-dt">Office</dt><dd class="wm-dd">${off}</dd>`);
}
const _detail162=detail;
detail=function(id){_detail162(id); const a=A.find(x=>x.id===id); if(!a)return; wmMount(a)};
nav();

/* ===== v1.6.4: Outreach tasks (outreach_tasks; InMail + connection request in one place) =====
   v1.7.0: compact tiles with a status color, filters, accordion expand/collapse, prev/next arrows,
   and ordered multi-step sequences (outreach_tasks.steps). Legacy cards (no steps) become 1–2 steps
   derived from inmail_subject/inmail_body/connection_note + status.
   v1.7.1: if a step has attachment_path in the private docs bucket, the Attach label is a download
   link; a signed URL is created on click for the signed-in user (same path as application PDFs).
   v1.7.2: the label and the download filename use the role page's descriptive date-stamped résumé
   (applications.resume_file), not a generic Philos_Kim_Resume.pdf. createSignedUrl is called with
   {download: filename} so the browser saves it under that name. When writing outreach_tasks.steps,
   set attachment and attachment_path to the role's resume_file; the UI also remaps a generic name
   to that file when the card has a jh_id. */
const OT_ST=[['to_send','To send'],['inmail_sent','InMail sent'],['connect_sent','Connection request sent'],['connected','Connected'],['replied','Replied'],['done','Done'],['dropped','Dropped']];
const OT_KEY='jhp_list_ot',OTF_KEY='jhp_ot_f170';
F.ot=(()=>{try{return sessionStorage.getItem(OT_KEY)||''}catch(e){return''}})();
const OTF=(()=>{try{return Object.assign({cat:'active',co:'',q:'',showDone:false,open:''},JSON.parse(sessionStorage.getItem(OTF_KEY)||'{}'))}catch(e){return{cat:'active',co:'',q:'',showDone:false,open:''}}})();
const otSaveF=()=>{try{sessionStorage.setItem(OTF_KEY,JSON.stringify(OTF))}catch(e){}};
const otOpen=t=>t.status!=='done'&&t.status!=='dropped';
const otFor=id=>(window.OT||[]).filter(t=>t.jh_id===id);
const otLabel=s=>(OT_ST.find(x=>x[0]===s)||[s,s])[1];
const otCo=t=>String(t.company||'').split(' (')[0]||t.jh_id||'';
const OT_KIND={thread_reply:'Thread reply',inmail:'InMail',connection_note:'Connection note',follow_up:'Follow-up'};
const OT_WHEN={now:'Now',right_after:'Right after',later:'Later'};
/* Steps: stored sequence, or derived from the v1.6.4 fields for older cards */
function otSteps(t){
  if(Array.isArray(t.steps)&&t.steps.length)return[...t.steps].sort((a,b)=>(a.n||0)-(b.n||0));
  const st=t.status,sent=['inmail_sent','connect_sent','connected','replied','done'].includes(st),conn=['connect_sent','connected','replied','done'].includes(st),out=[];
  if(t.inmail_body||t.inmail_subject)out.push({n:1,kind:'inmail',label:'Send InMail',when:'now',when_note:'Now',subject:t.inmail_subject,body:t.inmail_body,done:sent,legacy:'inmail_sent'});
  if(t.connection_note)out.push({n:out.length+1,kind:'connection_note',label:'Send connection request with note',when:'right_after',when_note:'Right after the InMail',body:t.connection_note,done:conn,legacy:'connect_sent'});
  return out}
const otNext=t=>otSteps(t).find(s=>!s.done)||null;
const otDueNow=(t,s)=>!!s&&(s.when==='now'||s.when==='right_after'||t.status==='connected'||(s.due_at?Date.parse(s.due_at)<=Date.now():false));
/* outstanding = a step is due (or they replied); waiting = everything due is sent; complete = done/dropped */
function otCat(t){if(!otOpen(t))return'complete';if(t.status==='replied')return'outstanding';const s=otNext(t);return s&&otDueNow(t,s)?'outstanding':'waiting'}
function otOverdue(t){if(otCat(t)!=='outstanding'||t.status==='replied')return false;const s=otNext(t);return!!(s&&s.due_at&&Date.now()-Date.parse(s.due_at)>864e5)}
const otOutN=()=>(window.OT||[]).filter(t=>otCat(t)==='outstanding').length;
const otToSendN=otOutN;
const otOpenN=id=>otFor(id).filter(otOpen).length;
const OT_CATL={outstanding:'Outstanding',waiting:'Waiting on reply',complete:'Complete'};
function otSort(list){const rk={outstanding:0,waiting:1,complete:2};return[...list].sort((a,b)=>{const d=rk[otCat(a)]-rk[otCat(b)];if(d)return d;const oa=otOverdue(a)?0:1,ob=otOverdue(b)?0:1;if(oa!==ob)return oa-ob;return String(b.revision_at||b.updated_at||'').localeCompare(String(a.revision_at||a.updated_at||''))})}
function otBadge(a){const ts=otFor(a.id),n=ts.filter(t=>otCat(t)==='outstanding').length,o=otOpenN(a.id);if(n)return`<span class="otb due" title="${n} outreach card${n>1?'s':''} with a step due">✉️ ${n} due</span>`;if(o)return`<span class="otb" title="${o} open outreach card${o>1?'s':''}">✉️ ${o} open</span>`;return''}
function otChar(s){const n=String(s||'').length;return`<span class="otcc${n>300?' over':''}">${n} / 300</span>`}
async function otCopy(btn,text){const prev=btn.textContent;try{await navigator.clipboard.writeText(text||'');btn.textContent='Copied'}catch(e){const ta=document.createElement('textarea');ta.value=text||'';ta.style.position='fixed';ta.style.left='-9999px';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');btn.textContent='Copied'}catch(_){btn.textContent='Copy failed'}ta.remove()}setTimeout(()=>{btn.textContent=prev},1200)}
const otCopyBtn=(n,part)=>`<button type="button" class="otcopy" data-n="${n}" data-part="${part}">Copy</button>`;
function otNextTxt(t){const ss=otSteps(t),s=otNext(t),c=otCat(t);
  if(c==='complete')return otLabel(t.status);
  if(t.status==='replied')return'They replied: respond in the thread';
  if(!s)return ss.length?'All steps sent: waiting on a reply':'No steps yet';
  const when=c==='waiting'?(s.due_at?` · from ${fmtET(s.due_at)}`:s.when_note?` · ${s.when_note}`:''):'';
  return`Step ${s.n} of ${ss.length}: ${s.label||OT_KIND[s.kind]||'Next step'}${when}`}
function otPill(t){const c=otCat(t);if(c==='complete')return`<span class="otpill c-complete">${esc(otLabel(t.status))}</span>`;if(c==='waiting')return`<span class="otpill c-waiting">Waiting</span>`;return`<span class="otpill c-outstanding${otOverdue(t)?' overdue':''}">${otOverdue(t)?'Overdue':'Due now'}</span>`}
function otPips(t){const ss=otSteps(t);if(!ss.length)return'';return`<span class="otpips" title="${ss.filter(s=>s.done).length} of ${ss.length} steps done">${ss.map(s=>`<i class="${s.done?'on':''}"></i>`).join('')}</span>`}
function otGenericResume(name){return /^Philos_Kim_Resume\.pdf$/i.test(String(name||'').split('/').pop()||'')}
function otRoleResume(t){const a=(window.A||[]).find(x=>x.id===t.jh_id);const p=a&&a.resume&&String(a.resume);return p&&/\.pdf$/i.test(p)?p:''}
function otAttPath(s,t){const raw=String(s&&s.attachment_path||'');const p=raw&&!raw.startsWith('/')&&!/^file:/i.test(raw)?raw:'';const role=t&&otRoleResume(t);if(role&&(otGenericResume(p)||otGenericResume(s&&s.attachment)))return role;return p}
function otAttLabel(s,t){const p=otAttPath(s,t);const raw=s&&s.attachment||(p&&p.split('/').pop())||'';return(otGenericResume(raw)&&p)?p.split('/').pop():raw}
function otAttHTML(s,t){const label=otAttLabel(s,t);if(!label)return'';const p=otAttPath(s,t);return p?`<span class="otatt"><a href="#" class="otattlink" data-path="${esc(p)}" data-name="${esc(label)}">📎 Attach ${esc(label)}</a></span>`:`<span class="otatt">📎 Attach ${esc(label)}</span>`}
function otStep(t,s){
  const isNote=s.kind==='connection_note',due=!s.done&&otNext(t)===s&&otDueNow(t,s);
  return`<div class="ots${s.done?' done':''}${due?' due':''}" data-n="${s.n}">
  <div class="otsh"><label class="otchk"><input type="checkbox" class="otdone" data-n="${s.n}" ${s.done?'checked':''}><span><b>Step ${s.n}</b> · ${esc(s.label||OT_KIND[s.kind]||'')}</span></label>
   <span class="small muted otwhen">${esc(s.when_note||OT_WHEN[s.when]||'')}</span></div>
  ${s.subject?`<div class="otf"><div class="otfh"><span class="small muted">Subject</span>${otCopyBtn(s.n,'subject')}</div><div class="otpre">${esc(s.subject)}</div></div>`:''}
  ${s.body?`<div class="otf"><div class="otfh"><span class="small muted">${esc(OT_KIND[s.kind]||'Message')}${isNote?' '+otChar(s.body):''}</span>${otCopyBtn(s.n,'body')}</div><div class="otpre">${esc(s.body)}</div></div>`:''}
  <div class="small muted otsm">${otAttHTML(s,t)}${s.done&&s.done_at?`<span>✓ Done ${esc(fmtET(s.done_at))}</span>`:''}${!s.done&&s.due_at&&s.when==='later'?`<span>Due ${esc(fmtET(s.due_at))}</span>`:''}</div></div>`}
function otTile(t,i,list){
  const open=OTF.open===t.id,c=otCat(t),ss=otSteps(t);
  const person=t.linkedin_url?`<a href="${esc(t.linkedin_url)}" target="_blank" rel="noopener">${esc(t.person_name||'LinkedIn profile')} ↗</a>`:esc(t.person_name||'');
  const role=t.jh_id?`<a href="#/app/${esc(t.jh_id)}">${esc(t.jh_id)}</a>`:'';
  const st=OT_ST.map(([v,l])=>`<option value="${v}" ${t.status===v?'selected':''}>${l}</option>`).join('');
  const rev=[t.revision_at?`Revised ${fmtET(t.revision_at)}`:'',t.updated_at?`updated ${fmtET(t.updated_at)}`:'',t.created_at?`added ${fmtET(t.created_at)}`:''].filter(Boolean).join(' · ');
  return`<div class="oti c-${c}${otOverdue(t)?' overdue':''}${open?' open':''}" data-id="${t.id}">
 <button type="button" class="otrow" aria-expanded="${open}"><span class="otdot"></span>
  <span class="otmain"><span class="otl1"><b>${esc(t.person_name||'Unknown')}</b> <span class="muted">· ${esc(otCo(t))}${t.jh_id?` · ${esc(t.jh_id)}`:''}</span></span>
  <span class="otl2 small">${esc(otNextTxt(t))}</span></span>
  ${otPips(t)}${otPill(t)}<span class="otchev" aria-hidden="true">▸</span></button>
 ${open?`<div class="otbody">
  <div class="otnav"><button type="button" class="otprev" ${i<=0?'disabled':''} aria-label="Previous card">‹</button><span class="small muted">${i+1} of ${list.length}</span><button type="button" class="otnextb" ${i>=list.length-1?'disabled':''} aria-label="Next card">›</button><span class="small muted otkb">← → keys</span></div>
  <div class="otwho"><span class="otin">in</span> ${person}${t.person_title?` <span class="muted">· ${esc(t.person_title)}</span>`:''}</div>
  <div class="small muted">${esc(t.company||'')}${role?` · ${role}`:''}${t.channel?` · ${esc(t.channel)}`:''}</div>
  <div class="otsteps">${ss.map(s=>otStep(t,s)).join('')||'<p class="small muted">No steps.</p>'}</div>
  ${t.notes?`<details class="otnotes"><summary>Notes</summary><div class="small">${esc(t.notes)}</div></details>`:''}
  <div class="otft"><label class="small muted">Card status <select class="otstatus">${st}</select></label><span class="small otmsg"></span></div>
  <div class="small muted">${esc(rev)}${t.chat_stamp?` · ${esc(t.chat_stamp)}`:''}</div>
 </div>`:''}</div>`}
let OTV=[];/* visible card order for prev/next */
function otTiles(list){OTV=list.map(t=>t.id);return list.map((t,i)=>otTile(t,i,list)).join('')}
function otRedraw(){if(location.hash.startsWith('#/outreach'))otDraw();else{const a=A.find(x=>x.id===(location.hash.split('/')[2]||''));if(a)otMount(a)}otNavBadge()}
function otToggle(id){OTF.open=OTF.open===id?'':id;otSaveF();otRedraw();if(OTF.open){const el=document.querySelector(`.oti[data-id="${OTF.open}"]`);if(el)el.scrollIntoView({block:'nearest',behavior:'smooth'})}}
function otGo(d){const i=OTV.indexOf(OTF.open);if(i<0)return;const j=i+d;if(j<0||j>=OTV.length)return;OTF.open=OTV[j];otSaveF();otRedraw();const el=document.querySelector(`.oti[data-id="${OTF.open}"]`);if(el)el.scrollIntoView({block:'start',behavior:'smooth'})}
function otBind(root){
  if(!root)return;
  root.querySelectorAll('.oti').forEach(el=>{
    const t=(window.OT||[]).find(x=>x.id===el.dataset.id);if(!t)return;
    el.querySelector('.otrow').onclick=()=>otToggle(t.id);
    const p=el.querySelector('.otprev'),n=el.querySelector('.otnextb');if(p)p.onclick=()=>otGo(-1);if(n)n.onclick=()=>otGo(1);
    el.querySelectorAll('.otcopy').forEach(btn=>btn.onclick=()=>{const s=otSteps(t).find(x=>String(x.n)===btn.dataset.n);otCopy(btn,s?(btn.dataset.part==='subject'?s.subject:s.body):'')});
    el.querySelectorAll('.otattlink').forEach(a=>a.onclick=ev=>{ev.preventDefault();ev.stopPropagation();openDoc(a.dataset.path,a,a.dataset.name)});
    el.querySelectorAll('.otdone').forEach(cb=>cb.onchange=()=>otSaveStep(t,+cb.dataset.n,cb.checked,el));
    const sel=el.querySelector('.otstatus');if(sel)sel.onchange=()=>otSaveStatus(t,sel.value,el);
  });
}
function otMsg(el,txt,ok){const m=el&&el.querySelector('.otmsg');if(m){m.style.color=ok===true?'#067647':ok===false?'#b42318':'';m.textContent=txt}}
function otPut(row){const i=(window.OT||[]).findIndex(x=>x.id===row.id);if(i>=0)window.OT[i]=row}
async function otSaveStep(t,n,done,el){
  const s=otSteps(t).find(x=>x.n===n);if(!s)return;
  if(s.legacy){/* older card without steps: a tick moves the card status */
    const target=done?s.legacy:(s.legacy==='connect_sent'?'inmail_sent':'to_send');return otSaveStatus(t,target,el)}
  otMsg(el,'Saving…');
  const res=await window.SB.rpc('outreach_set_step',{p_id:t.id,p_n:n,p_done:done});
  const row=Array.isArray(res.data)?res.data[0]:res.data;
  if(res.error||!row||!row.id){otMsg(el,'Error: '+(res.error?res.error.message:'not saved (sign-in expired?)'),false);const cb=el.querySelector(`.otdone[data-n="${n}"]`);if(cb)cb.checked=!done;return}
  otPut(row);otRedraw();otMsg(document.querySelector(`.oti[data-id="${t.id}"]`),'Saved ✓',true)}
async function otSaveStatus(t,status,el){
  otMsg(el,'Saving…');
  const res=await window.SB.from('outreach_tasks').update({status}).eq('id',t.id).select();
  if(res.error||!res.data||!res.data.length){otMsg(el,'Error: '+(res.error?res.error.message:'not saved (permission or sign-in expired)'),false);const sel=el.querySelector('.otstatus');if(sel)sel.value=t.status;return}
  otPut(res.data[0]);
  const a=A.find(x=>x.id===res.data[0].jh_id);
  if(!location.hash.startsWith('#/outreach')&&a){const row=document.querySelector(`#tb tr.r[data-id="${a.id}"]`);if(row){const old=row.querySelector('.otb');const b=otBadge(a);if(old&&b)old.outerHTML=b;else if(old&&!b)old.remove();else if(!old&&b){const co=row.querySelector('.co');if(co)co.insertAdjacentHTML('beforeend',' '+b)}}}
  otRedraw();otMsg(document.querySelector(`.oti[data-id="${t.id}"]`),'Saved ✓',true)}
function otNavBadge(){const a=document.querySelector('nav a[data-v="outreach"]');if(!a)return;let b=a.querySelector('.navb');const n=otOutN();
  if(!n){if(b)b.remove();return}if(!b){a.insertAdjacentHTML('beforeend',' <span class="navb"></span>');b=a.querySelector('.navb')}b.textContent=n;b.title=`${n} outreach card${n>1?'s':''} with a step due`}
/* Role detail: same compact tiles for this role's cards */
function otCard(a){
  const ts=otSort(otFor(a.id));
  if(!ts.length&&window.OT_OK!==false)return'';
  const due=ts.filter(t=>otCat(t)==='outstanding').length;
  return`<div class="card otcard" id="otcard" style="margin-bottom:16px"><h2>✉️ Outreach <span class="small muted" style="font-weight:400">· ${due?`<b class="otdue">${due} due</b> · `:''}${ts.length} card${ts.length>1?'s':''} · tap a card to open its steps</span></h2>
 ${window.OT_OK===false?'<p class="small" style="color:#b42318">Outreach table not set up yet (run alter_v164_outreach_tasks.sql).</p>':''}<div class="otlist">${otTiles(ts)}</div></div>`}
function otHeader(a){
  const ts=otFor(a.id),n=ts.filter(t=>otCat(t)==='outstanding').length,o=otOpenN(a.id);
  const label=n?`✉️ ${n} outreach due`:o?`✉️ ${o} open outreach`:'';
  const h=$('#app .chip.othd');
  if(h){if(!label)h.remove();else h.textContent=label;return}
  if(!label)return;
  const fit=[...document.querySelectorAll('#app .card .chip')].find(x=>/^Fit /.test(x.textContent));
  if(fit)fit.insertAdjacentHTML('afterend',` <a href="#otcard" class="chip othd" onclick="event.preventDefault();document.getElementById('otcard').scrollIntoView({behavior:'smooth'})">${label}</a>`);
}
function otMount(a){
  const html=otCard(a);const old=$('#otcard');
  if(old){if(html)old.outerHTML=html;else old.remove()}
  else if(html){const aq=$('#aqcard');if(aq)aq.insertAdjacentHTML('afterend',html);else{const col=document.querySelector('.dgrid > div:first-child');if(!col)return;col.insertAdjacentHTML('afterbegin',html)}}
  otHeader(a);otBind($('#otcard'));
}
/* Outreach tab */
function otPage(){
  document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('on',x.dataset.v==='outreach'));
  const deep=location.hash.split('/')[2];if(deep&&(window.OT||[]).some(t=>t.id===deep)){OTF.open=deep;otSaveF()}
  const all=window.OT||[];const cos=[...new Set(all.map(t=>`${t.jh_id||''}|${otCo(t)}`))].sort();
  $('#app').innerHTML=`<div class="card otpage"><div class="othd"><div><h1>Outreach</h1><p class="sub">LinkedIn and email outreach, one card per person. Copy each step, send it yourself, then tick it done.</p></div>
  <div class="otlegend small muted"><span><i class="lg c-outstanding"></i>Due now</span><span><i class="lg c-overdue"></i>Overdue</span><span><i class="lg c-waiting"></i>Waiting on reply</span><span><i class="lg c-complete"></i>Complete</span></div></div>
  <div class="otfilters"><div class="otseg" role="tablist">${['active','outstanding','waiting','complete','all'].map(k=>`<button type="button" data-cat="${k}" class="${OTF.cat===k?'on':''}">${{active:'Active',outstanding:'Outstanding',waiting:'Waiting<span class="hm"> on reply</span>',complete:'Complete',all:'All'}[k]} <span class="otn" data-n="${k}"></span></button>`).join('')}</div>
   <select id="otco"><option value="">All companies / JH</option>${cos.map(k=>{const[j,c]=k.split('|');return`<option value="${esc(k)}" ${OTF.co===k?'selected':''}>${esc(c)}${j?` · ${esc(j)}`:''}</option>`}).join('')}</select>
   <input id="otq" type="search" placeholder="Search name, company, text…" value="${esc(OTF.q)}">
   <label class="chkf otsd"><input type="checkbox" id="otsd" ${OTF.showDone?'checked':''}> Show completed</label></div>
  ${window.OT_OK===false?'<p class="small" style="color:#b42318">Outreach table not set up yet (run alter_v164_outreach_tasks.sql).</p>':''}
  <div id="otl" class="otlist"></div><div id="otdonewrap"></div><div id="otcnt" class="small muted" style="margin-top:8px"></div></div>`;
  $('#app').querySelectorAll('.otseg button').forEach(b=>b.onclick=()=>{OTF.cat=b.dataset.cat;otSaveF();$('#app').querySelectorAll('.otseg button').forEach(x=>x.classList.toggle('on',x===b));otDraw()});
  $('#otco').onchange=e=>{OTF.co=e.target.value;otSaveF();otDraw()};
  $('#otq').oninput=e=>{OTF.q=e.target.value;otSaveF();otDraw()};
  $('#otsd').onchange=e=>{OTF.showDone=e.target.checked;otSaveF();otDraw()};
  otDraw();
  if(OTF.open){const el=document.querySelector(`.oti[data-id="${OTF.open}"]`);if(el)el.scrollIntoView({block:'nearest'})}
}
function otDraw(){
  const all=window.OT||[],q=OTF.q.toLowerCase();
  const base=all.filter(t=>(!OTF.co||`${t.jh_id||''}|${otCo(t)}`===OTF.co)&&(!q||[t.person_name,t.person_title,t.company,t.jh_id,t.inmail_subject,t.inmail_body,t.connection_note,t.notes,JSON.stringify(t.steps||[])].join(' ').toLowerCase().includes(q)));
  const cnt={outstanding:0,waiting:0,complete:0};base.forEach(t=>cnt[otCat(t)]++);
  const nums={active:cnt.outstanding+cnt.waiting,outstanding:cnt.outstanding,waiting:cnt.waiting,complete:cnt.complete,all:base.length};
  document.querySelectorAll('.otseg .otn').forEach(s=>{s.textContent=nums[s.dataset.n];s.classList.toggle('hot',s.dataset.n==='outstanding'&&nums.outstanding>0)});
  const pick=OTF.cat==='active'?t=>otCat(t)!=='complete':OTF.cat==='all'?()=>true:t=>otCat(t)===OTF.cat;
  const main=otSort(base.filter(pick));
  const extra=(OTF.showDone&&(OTF.cat==='active'||OTF.cat==='outstanding'||OTF.cat==='waiting'))?otSort(base.filter(t=>otCat(t)==='complete')):[];
  const list=[...main,...extra];
  OTV=list.map(t=>t.id);
  const tile=(t)=>otTile(t,OTV.indexOf(t.id),list);
  const l=$('#otl');if(!l)return;
  l.innerHTML=main.map(tile).join('')||`<div class="otempty small muted">${OTF.cat==='outstanding'?'Nothing due right now. ✓':'No outreach cards match.'}${!OTF.showDone&&cnt.complete&&OTF.cat!=='complete'&&OTF.cat!=='all'?` ${cnt.complete} completed hidden.`:''}</div>`;
  $('#otdonewrap').innerHTML=extra.length?`<div class="otgrp small muted">Completed</div><div class="otlist done">${extra.map(tile).join('')}</div>`:'';
  $('#otcnt').textContent=`Showing ${list.length} of ${all.length}${!OTF.showDone&&cnt.complete&&!['complete','all'].includes(OTF.cat)?` · ${cnt.complete} completed hidden (tick “Show completed”)`:''}`;
  otBind($('#app'));otNavBadge();
}
document.addEventListener('keydown',ev=>{if(!OTF.open||ev.altKey||ev.ctrlKey||ev.metaKey)return;if(/^(INPUT|TEXTAREA|SELECT)$/.test((ev.target&&ev.target.tagName)||''))return;if(!document.querySelector(`.oti.open[data-id="${OTF.open}"]`))return;
  if(ev.key==='ArrowLeft'){ev.preventDefault();otGo(-1)}else if(ev.key==='ArrowRight'){ev.preventDefault();otGo(1)}else if(ev.key==='Escape'){otToggle(OTF.open)}});
const _fa164=filteredApps;
filteredApps=function(){let r=_fa164();if(F.ot==='to_send')r=r.filter(a=>otFor(a.id).some(t=>otCat(t)==='outstanding'));else if(F.ot==='open')r=r.filter(a=>otOpenN(a.id));else if(F.ot==='any')r=r.filter(a=>otFor(a.id).length);return r};
const _list164=list,_rows164=rows;
list=function(){_list164();const fl=document.querySelector('.filters');
 if(fl&&!$('#otf')){const n=otToSendN();
  const o=[['','Any outreach'],['to_send',`Outreach due (${n})`],['open','Has open outreach'],['any','Has any outreach']];
  const h=`<select id="otf" title="Outreach tasks">${o.map(([v,l])=>`<option value="${v}" ${F.ot===v?'selected':''}>${l}</option>`).join('')}</select>`;
  const aqf=$('#aqf');if(aqf)aqf.insertAdjacentHTML('afterend',h);else{const chk=fl.querySelector('.chkf');if(chk)chk.insertAdjacentHTML('beforebegin',h);else fl.insertAdjacentHTML('beforeend',h)}
  $('#otf').onchange=e=>{F.ot=e.target.value;try{sessionStorage.setItem(OT_KEY,F.ot)}catch(_){}rows()}}
 rows()};
rows=function(){_rows164();
 document.querySelectorAll('#tb tr.r').forEach(tr=>{const a=A.find(x=>x.id===tr.dataset.id);if(!a||tr.querySelector('.otb'))return;const b=otBadge(a);if(!b)return;const co=tr.querySelector('.co');if(co)co.insertAdjacentHTML('beforeend',' '+b)});
 if(F.ot){const c=$('#cnt');if(c&&!/outreach/.test(c.textContent))c.textContent+=` · outreach filter: ${$('#otf')?$('#otf').selectedOptions[0].textContent:F.ot}`}};
const _dash164=dash;
dash=function(){
  if(location.hash.startsWith('#/outreach'))return otPage();
  _dash164();
  if(location.hash.startsWith('#/comms')||location.hash.startsWith('#/answers')||location.hash.startsWith('#/outreach')||location.hash.startsWith('#/list')||location.hash.startsWith('#/app'))return;
  const n=otToSendN();if(!n)return;
  const ul=[...document.querySelectorAll('#app .card h2')].find(h=>/Action needed/.test(h.textContent));
  const list_=ul&&ul.parentElement.querySelector('ul.list');
  if(list_&&!list_.querySelector('#otgo')){
    const names=[...new Set((window.OT||[]).filter(t=>otCat(t)==='outstanding').map(t=>otCo(t)))];
    list_.insertAdjacentHTML('afterbegin',`<li><a href="#/outreach" id="otgo"><b>✉️ ${n} outreach card${n===1?'':'s'} with a step due</b></a><div class="small muted">${names.slice(0,5).map(esc).join(', ')}${names.length>5?'…':''} — messages ready to copy</div></li>`);
  }
};
const _detail164=detail;
detail=function(id){_detail164(id);const a=A.find(x=>x.id===id);if(!a)return;otMount(a)};
nav();
otNavBadge();
/* v1.7.0: on narrow screens the nav scrolls sideways; keep the current tab in view */
function navIntoView(){const n=document.getElementById('nav'),a=n&&n.querySelector('a.on');if(!a||n.scrollWidth<=n.clientWidth)return;const nr=n.getBoundingClientRect(),ar=a.getBoundingClientRect();n.scrollLeft+=ar.left-nr.left-(nr.width-ar.width)/2}
addEventListener('hashchange',()=>setTimeout(navIntoView,0));navIntoView();
/* v1.7.0: Applications table lives in a horizontal-scroll wrapper so it can never run off its card */
const _list170=list;
list=function(){_list170();const tb=document.getElementById('tb');const t=tb&&tb.closest('table');if(!t)return;const c=t.closest('.card');if(c)c.classList.add('lcard');
 if(!t.parentElement.classList.contains('tblwrap')){const w=document.createElement('div');w.className='tblwrap';t.parentNode.insertBefore(w,t);w.appendChild(t)}};
if(location.hash.startsWith('#/list'))list();

/* ===== v1.7.3: Prep Packages library (prep_packages table + files in the private docs bucket) =====
   A "Prep Packages" tab lists every interview prep document: company, role, interview date/time (ET),
   document date stamp, Upcoming/Past, and Open / Download links (PDF, DOCX). Files open through a
   signed URL created on click for the signed-in owner (same path as résumé PDFs).
   Upcoming/Past is computed from the interview date, so it never needs a manual update.
   Each role's detail page shows its own prep packages in a card. */
const ppTZ='America/New_York';
const ppDate=t=>t?new Date(t):null;
const ppDay=t=>t?new Date(t).toLocaleDateString('en-US',{timeZone:ppTZ,weekday:'short',month:'short',day:'numeric',year:'numeric'}):'';
const ppTime=t=>t?new Date(t).toLocaleTimeString('en-US',{timeZone:ppTZ,hour:'numeric',minute:'2-digit'}):'';
function ppWhen(p){const s=ppDate(p.interview_at);if(!s)return 'Interview date not recorded';const e=ppDate(p.interview_end);
 return ppDay(s)+' · '+ppTime(s)+(e?'–'+ppTime(e):'')+' ET'}
function ppEnd(p){return ppDate(p.interview_end)||ppDate(p.interview_at)}
function ppUpcoming(p){const e=ppEnd(p);return !!e&&e.getTime()>=Date.now()}
function ppSorted(list){const up=list.filter(ppUpcoming).sort((a,b)=>ppDate(a.interview_at)-ppDate(b.interview_at));
 const past=list.filter(p=>!ppUpcoming(p)).sort((a,b)=>(ppDate(b.interview_at)||0)-(ppDate(a.interview_at)||0));return up.concat(past)}
function ppStatus(p){return ppUpcoming(p)?'<span class="chip ppup">Upcoming</span>':'<span class="chip pppast">Past</span>'}
function ppFiles(p){const f=Array.isArray(p.files)?p.files:[];
 if(p.status==='not_built'||!f.length)return `<span class="ppnone">${esc(p.status==='not_built'?(p.title||'Prep package not built yet'):'No file')}</span>`;
 return f.map(x=>{
  if(x.url){const safe=/^https:\/\//i.test(x.url)?x.url:'#';
   return `<span class="ppfile pplink"><span class="ppfn">🔗 ${esc(x.name||x.url)}</span>
  <a href="${esc(safe)}" target="_blank" rel="noopener noreferrer" class="btn">${esc(x.label||'Open link')} ↗</a></span>`}
  const nm=x.name||(x.path||'').split('/').pop();
  return `<span class="ppfile"><span class="ppfn">📄 ${esc(nm)}</span>
  <a href="#" class="btn ppopen" data-p="${esc(x.path)}">Open ${esc(x.label||'')}</a>
  <a href="#" class="btn ghost ppdl" data-p="${esc(x.path)}" data-n="${esc(nm)}">Download</a></span>`}).join('')}
function ppItem(p,showApp,opt){const inGroup=!!(opt&&opt.inGroup);const a=p.application_id&&A.find(x=>x.id===p.application_id);
 return `<div class="ppitem${ppUpcoming(p)?'':' past'}"><div class="ppmain">
  ${inGroup?'':`<div class="ppco">${showApp&&p.application_id?(a?`<a href="#/app/${esc(p.application_id)}">${esc(p.company)}</a>`:esc(p.company))+` <span class="small muted">${esc(p.application_id)}</span>`:esc(p.company)}</div>
  <div class="pprole">${esc(p.role)} ${ppStatus(p)}</div>
  <div class="small"><b>Interview:</b> ${esc(ppWhen(p))}</div>`}
  ${p.interview_note&&!inGroup?`<div class="small muted">${esc(p.interview_note)}</div>`:''}
  ${p.status==='not_built'?'':`<div class="${inGroup?'ppdoctitle':'small'}"><b>Document:</b> ${esc(p.title)}${p.doc_stamp?` <span class="muted">· dated ${esc(p.doc_stamp)}</span>`:''}${p.doc_kind?` <span class="chip ppkind">${esc(p.doc_kind)}</span>`:''}</div>`}
  ${p.interview_note&&inGroup?`<div class="small muted">${esc(p.interview_note)}</div>`:''}
  ${p.notes?`<div class="small muted">${esc(p.notes)}</div>`:''}</div>
  <div class="ppfiles">${ppFiles(p)}</div></div>`}
function ppBind(root){if(!root)return;
 root.querySelectorAll('.ppopen').forEach(b=>b.onclick=ev=>{ev.preventDefault();openDoc(b.dataset.p,b)});
 root.querySelectorAll('.ppdl').forEach(b=>b.onclick=ev=>{ev.preventDefault();openDoc(b.dataset.p,b,b.dataset.n)})}
/* v1.7.4: group the Prep Packages tab by role (JH ID). Roles keep the upcoming-first / past order of their
   interview; inside a role, documents are ordered by doc_order (lower first), then newest document first. */
const ppKey=p=>p.application_id||('co:'+p.company);
function ppDocOrder(a,b){const x=a.doc_order==null?1e9:+a.doc_order,y=b.doc_order==null?1e9:+b.doc_order;if(x!==y)return x-y;
 return String(b.doc_stamp||'').localeCompare(String(a.doc_stamp||''))}
function ppGrouped(list){const groups=[],idx={};
 list.forEach(p=>{const k=ppKey(p);if(idx[k]==null){idx[k]=groups.length;groups.push([])}groups[idx[k]].push(p)});
 return groups.map(g=>{g=g.slice().sort(ppDocOrder);const h=g[0];const a=h.application_id&&A.find(x=>x.id===h.application_id);
  const up=g.some(ppUpcoming);
  const when=[...new Set(g.map(ppWhen))].map(esc).join('<br>');
  return `<section class="ppgroup${up?'':' past'}"><div class="ppgh"><div class="ppco">${h.application_id?(a?`<a href="#/app/${esc(h.application_id)}">${esc(h.company)}</a>`:esc(h.company)):esc(h.company)} ${h.application_id?`<span class="small muted">${esc(h.application_id)}</span>`:''} ${up?'<span class="chip ppup">Upcoming</span>':'<span class="chip pppast">Past</span>'}</div>
   <div class="pprole">${esc(h.role)}</div><div class="small"><b>Interview:</b> ${when}</div></div>
   <div class="ppdocs">${g.map(p=>ppItem(p,false,{inGroup:true})).join('')}</div></section>`}).join('')}
const PPF={f:'all'};
function ppPage(){document.querySelectorAll('nav a').forEach(x=>x.classList.toggle('on',x.dataset.v==='prep'));
 const all=ppSorted(window.PP||[]);const nUp=all.filter(ppUpcoming).length;
 const list=PPF.f==='upcoming'?all.filter(ppUpcoming):PPF.f==='past'?all.filter(p=>!ppUpcoming(p)):all;
 $('#app').innerHTML=`<div class="card" id="pppage"><div class="pphd"><div><h1>📚 Prep Packages</h1><p class="sub muted">Interview prep documents in one place, so you don't have to dig through the chat. Upcoming interviews first (soonest at the top), then past ones (most recent first). Files open from private storage with a short-lived link.</p></div></div>
  <div class="ppseg">${[['all',`All (${all.length})`],['upcoming',`Upcoming (${nUp})`],['past',`Past (${all.length-nUp})`]].map(([k,l])=>`<button type="button" data-f="${k}" class="${PPF.f===k?'on':''}">${l}</button>`).join('')}</div>
  ${window.PP_OK===false?'<p class="small" style="color:#b42318">Prep Packages table not set up yet (run alter_v173_prep_packages.sql).</p>':''}
  <div class="pplist">${list.length?ppGrouped(list):'<p class="muted">No prep packages here yet.</p>'}</div></div>`;
 document.querySelectorAll('#pppage .ppseg button').forEach(b=>b.onclick=()=>{PPF.f=b.dataset.f;ppPage()});
 ppBind($('#pppage'))}
function ppCard(a){const list=(window.PP||[]).filter(p=>p.application_id===a.id).slice().sort(ppDocOrder);
 return `<div class="card" id="ppcard" style="margin-bottom:16px"><h2>📚 Prep packages${list.length?` <span class="small muted">· ${list.length} document${list.length===1?'':'s'}</span>`:''} <a href="#/prep" class="small" style="font-weight:400;float:right">All prep packages →</a></h2>
  ${list.length?`<div class="pplist ppdocs ppdetail">${list.map(p=>ppItem(p,false,{inGroup:true})).join('')}</div>`:'<p class="small muted">No prep package for this role yet.</p>'}</div>`}
function ppMount(a){const old=$('#ppcard');const html=ppCard(a);
 if(old)old.outerHTML=html;else{const col=document.querySelector('.dgrid > div:first-child');if(!col)return;const mr=$('#myrate');
  if(mr&&mr.parentElement===col)mr.insertAdjacentHTML('afterend',html);else col.insertAdjacentHTML('afterbegin',html)}
 ppBind($('#ppcard'))}
const _dash173=dash;dash=function(){if(location.hash.startsWith('#/prep'))return ppPage();return _dash173()};
const _detail173=detail;detail=function(id){_detail173(id);const a=A.find(x=>x.id===id);if(!a)return;ppMount(a)};
nav();
