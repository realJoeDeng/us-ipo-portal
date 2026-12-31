(() => {
'use strict'
const root=document.getElementById('root')
if(window.self!==window.top){root.replaceChildren();return}
const endpoint='https://saqcywhrzlfivvsdydos.supabase.co/functions/v1/ipo'
const request={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'}
let lang='CN',session=null,desk=null,loaded=null,expiry,access,offline=false
try{lang=localStorage.getItem('usrLocale')==='EN'?'EN':'CN'}catch{}
const t=(zh,en)=>lang==='CN'?zh:en
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const brand=`<div class="usr-brand"><svg viewBox="0 0 36 36" width="34" height="34" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#3464e8"/><path d="M9 27V16M18 27V8" stroke="white" stroke-width="5"/><path d="M27 27V12" stroke="#69e4d5" stroke-width="5"/></svg>US IPO Research</div>`
const lock=`<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0110 0v3m-5 5v3"/></svg>`
const locales=()=>`<div class="usr-locale" role="group" aria-label="Language">${['CN','EN'].map(x=>`<button type="button" data-locale="${x}" aria-pressed="${x===lang}">${x}</button>`).join('')}</div>`
function skyline(){
 const skyline=[125,110,176,158,201,146,210,187,254,236,227,159,144,193,167,229,264,312,279,348,259,240,296,225,209,187,237,253,312,298,256,229]
 return `<svg class="usr-city" viewBox="0 0 748 420" aria-hidden="true">
 <defs><pattern id="p" width="8" height="12" patternUnits="userSpaceOnUse"><path d="M2 3h2v4H2Z" fill="#8dbdff" opacity=".23"/></pattern><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#0c1e43" stop-opacity="0"/><stop offset="1" stop-color="#091d40" stop-opacity=".93"/></linearGradient></defs>
 ${skyline.map((h,i)=>`<path d="M${i*24} 412V${420-h}h${28+i%3*6}v${h}" stroke="#76b3f7" stroke-opacity=".16" fill="#174586" fill-opacity=".65"/><rect x="${i*24}" y="${420-h}" width="27" height="${h}" fill="url(#p)"/>`).join('')}
 <g fill="#0f2f68" stroke="#3d69aa"><path d="M540 420V215l12-134h5V42h2v39h6l14 134v205Z"/><path d="M558 83v337M541 217l17 28 19-28M558 83l-17 134h36Z"/><path d="M101 420V246h10v-13h40v13h10v174M326 420V222h30v-8h6v-9h4v-56h2v56h7v9h9v8h6v198"/></g>
 <path d="M0 342 80 286 126 300 202 248 266 255 343 193 403 207 491 134 553 153 674 47 748 61" fill="none" stroke="#61dace" stroke-width="2"/>
 <g stroke="#61dace" stroke-width="2" fill="#16336b">${[[80,286],[202,248],[343,193],[491,134],[674,47]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>
 <rect width="748" height="260" y="160" fill="url(#g)"/></svg>`
}
function setLang(){
 document.documentElement.lang=t('zh-CN','en')
 try{localStorage.setItem('usrLocale',lang)}catch{}
}

// A session lives only in this tab's memory. The workspace receives neither
// the credential proof nor the session token. Treat both as sensitive.
async function makeProof(username,password){
 const utf8=new TextEncoder()
 const secret=utf8.encode(password)
 const salt=utf8.encode('US-IPO-Research@saqcywhrzlfivvsdydos:'+username)
 try{
  const key=await crypto.subtle.importKey('raw',secret,'PBKDF2',false,['deriveBits'])
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},key,256)
  const bytes=new Uint8Array(bits)
  try{return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')}
  finally{bytes.fill(0)}
 }finally{secret.fill(0)}
}
function showHealth(){
 const notice=root.querySelector('.usr-health')
 if(notice)notice.textContent=offline?t('暂时无法连接研究服务。请检查网络，稍后再试。','The research service is unavailable. Check your connection and try again.'):''
}
async function health(){
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),15000)
 try{
  const response=await fetch(endpoint,{...request,method:'GET',signal:controller.signal})
  offline=!response.ok||(await response.json()).ok!==true
 }catch{offline=true}
 finally{clearTimeout(timer);if(!session)showHealth()}
}
async function api(action,params={}){
 const previous=session
 const headers={'Content-Type':'application/json','X-IPO-Client':'desk'}
 if(previous)headers['X-IPO-Session']=previous.token
 const response=await fetch(endpoint,{...request,method:'POST',headers,body:JSON.stringify({action,params})})
 if(previous!==session&&action!=='logout')throw Error('Session changed')
 offline=false
 showHealth()
 if(!response.ok){
  if(response.status===401&&previous&&action!=='auth'&&action!=='logout')expired()
  throw Error(String(response.status))
 }
 const result=await response.json()
 if(previous!==session&&action!=='logout')throw Error('Session changed')
 return result
}
function releaseDesk(){
 root.querySelector('.usr-panel')?.close()
 try{if(desk)window.unmountDesk?.(desk)}catch{}
 if(loaded){
  for(const asset of loaded.assets)asset.remove()
  for(const url of loaded.urls)URL.revokeObjectURL(url)
 }
 delete window.mountDesk
 delete window.unmountDesk
 loaded=null
 desk=null
 root.replaceChildren()
 document.title='US IPO Research'
}
function clearSession(){
 clearTimeout(expiry)
 clearTimeout(access)
 session=null
 releaseDesk()
}
function signIn(reason=''){
 clearSession()
 loginForm(reason)
}
function expired(){
 signIn(t('访问已过期，请重新登录。','Session expired. Please sign in again.'))
}
function loginForm(reason='',success=false){
 root.innerHTML=`<main class="usr-login"><section class="usr-intro">${brand}<div class="usr-headline"><h1>${t('美股发行与<br>跨境融资研究','US equity issuance<br>and cross-border IPOs')}</h1><p>${t('追踪中概股与东南亚企业的赴美上市进程，对照发行条款、市场融资与 SEC 原始申报。','Follow issuers from China and Southeast Asia, review offering terms and trace each deal to its source.')}</p></div>${skyline()}<div class="usr-foot"><i></i> U.S. EQUITY CAPITAL MARKETS</div></section>
 <section class="usr-formside">${locales()}<form class="usr-form" id="login" method="post">
 <div class="overline">${lock} PRIVATE WORKSPACE</div><h2>${t('登录研究平台','Sign in')}</h2>
 <p>${t('请使用超级管理员为你开通的账号。','Use the account issued by your workspace administrator.')}</p>
 <label for="login-user">${t('账号','Username')}</label><input id="login-user" name="username" required autocapitalize="off" spellcheck="false" maxlength="32" autocomplete="username" placeholder="${t('请输入账号','Enter your username')}">
 <label for="login-pass">${t('密码','Password')}</label><input type="password" name="password" id="login-pass" required maxlength="128" autocomplete="current-password" placeholder="${t('请输入密码','Enter your password')}">
 <div class="usr-health" role="status" aria-live="polite"></div>
 <button type="submit">${t('登录','Sign in')}</button><div role="alert" class="${success?'usr-success':''}">${esc(reason)}</div>
 <p class="hint">${t('密码仅在本机处理。请只用本项目专用密码，勿输入 GitHub 密码。','Your password is processed locally. Use only your project password, never your GitHub password.')}</p></form></section></main>`
 root.setAttribute('aria-busy','false')
 showHealth()
}
const roles=['superadmin','admin','user']
const plans=['free','plus','pro']
const roleName=role=>role==='superadmin'?t('超级管理员','Super Admin'):role==='admin'?t('管理员','Admin'):t('普通用户','User')
const planName=plan=>plan==='pro'?'Pro':plan==='plus'?'Plus':'Free'
const canList=me=>me.can_list===true&&['superadmin','admin'].includes(me.role)
const directoryTitle=me=>me.role==='superadmin'?t('账号管理','Accounts'):t('订阅列表','Subscriptions')
const validName=name=>typeof name==='string'&&/^[a-z0-9_-]{3,32}$/.test(name)
function toolbar(me){
 const quota=t('每 10 分钟最多查看 '+me.limit+' 个不同项目的详情','Up to '+me.limit+' distinct records every 10 minutes')
 const directory=canList(me)?'<button type="button" class="usr-nav" data-directory aria-haspopup="dialog">'+directoryTitle(me)+'</button>':''
 return '<div>'+brand+'<div class="usr-identity"><div class="usr-who"><strong>'+esc(me.username)+'</strong><span class="usr-role">'+roleName(me.role)+'</span><span class="usr-tier">'+planName(me.plan)+'</span></div><span class="usr-limit">'+quota+'</span></div><div class="usr-tools">'+locales()+directory+
 '<button type="button" class="usr-nav" data-own-password aria-haspopup="dialog">'+t('修改密码','Change password')+'</button><button type="button" class="usr-signout" data-out>'+t('退出','Sign out')+'</button></div></div>'
}
async function getDesk(me){
 if(loaded?.mark===me.mark)return loaded.ready
 if(loaded||!me.mark||!['full','sample'].includes(me.scope))throw Error('Session changed')
 const state={mark:me.mark,assets:[],urls:[]}
 loaded=state
 state.ready=(async()=>{
  const view=await api('view')
  if(loaded!==state||!view||typeof view.js!=='string'||typeof view.css!=='string')throw Error('Invalid view')
  const add=(source,isScript)=>new Promise((resolve,reject)=>{
   const element=document.createElement(isScript?'script':'link')
   const url=URL.createObjectURL(new Blob([source],{type:isScript?'text/javascript':'text/css'}))
   state.urls.push(url)
   state.assets.push(element)
   element.onload=()=>resolve()
   element.onerror=()=>reject(Error('Invalid asset'))
   if(isScript)element.src=url
   else{element.rel='stylesheet';element.href=url}
   document.head.append(element)
  })
  try{
   await add(view.css,false)
   if(loaded!==state)throw Error('Session changed')
   await add(view.js,true)
   if(loaded!==state||typeof window.mountDesk!=='function')throw Error('Invalid workspace')
  }finally{
   for(const url of state.urls)URL.revokeObjectURL(url)
   state.urls=[]
  }
 })()
 return state.ready
}
function arm(){
 clearTimeout(access)
 access=setTimeout(()=>signIn(t('操作超时，请重新登录。','Session timed out. Please sign in again.')),30*60000)
}
async function enter(){
 const active=session
 const me=active.me
 arm()
 clearTimeout(expiry)
 expiry=setTimeout(expired,Math.max(1,Date.parse(me.expires_at)-Date.now()))
 const head=toolbar(me)
 if(!desk){
  root.innerHTML='<header class="usr-bar"></header><main id="workspace" class="usr-wrap" aria-live="polite"><div class="splash"></div></main>'
  desk=document.getElementById('workspace')
  desk.querySelector('.splash').textContent=t('正在打开工作台…','Opening workspace…')
 }
 const target=desk
 const current=()=>active===session&&target===desk
 try{
  await getDesk(me)
  if(!current())return
  root.querySelector('header').innerHTML=head
  root.setAttribute('aria-busy','false')
  const read=async(action,params)=>{
   if(!current()||!['overview','list','detail'].includes(action))throw Error('Invalid request')
   const result=await api(action,params)
   if(!current())throw Error('Session changed')
   arm()
   return result
  }
  await window.mountDesk(target,{...me,role:me.scope==='sample'?'trial':'owner',lang,api:read,onExpire:()=>{if(current())expired()}})
 }catch{if(current())signIn(t('工作台加载失败，请重新登录。','Unable to load the workspace. Please sign in again.'))}
}

function messageFor(error,mode){
 switch(error.message){
  case '400':return t('请检查账号、权限和密码格式。','Check the username, permissions and password format.')
  case '403':return mode==='password'?t('当前密码不正确，请重新输入。','Check your current password and try again.'):t('你没有执行这项操作的权限。','You do not have permission for this action.')
  case '404':return t('找不到该账号，请刷新列表。','Account not found. Refresh the list.')
  case '409':return t('该账号已存在，请换一个账号名。','This username is already taken.')
  case '429':return t('操作频繁，请稍后重试。','Too many requests. Try again later.')
  default:return mode==='accounts'?t('无法读取账号，请检查网络后刷新。','Unable to load accounts. Check your connection and refresh.'):t('未能确认保存结果，请先检查账号状态再重试。','Could not confirm the change. Check the account before retrying.')
 }
}
function strongPassword(){
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-'
 let value
 do{value=Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>alphabet[n&63]).join('')}
 while(!/[A-Za-z]/.test(value)||!/[0-9]/.test(value))
 return value
}
function openPanel(initial){
 if(!session||root.querySelector('.usr-panel'))return
 const active=session,me=active.me
 if(initial!=='password'&&!canList(me))return
 const manage=me.role==='superadmin'&&canList(me)
 const panel=document.createElement('dialog')
 panel.className='usr-panel'
 panel.setAttribute('aria-labelledby','usr-panel-title')
 root.append(panel)
 let rows=[],busy=false,mode=initial,selected=null
 const live=()=>session===active&&root.contains(panel)&&panel.open
 const editable=row=>manage&&row&&row.role!=='superadmin'&&row.username!==me.username
 const q=selector=>panel.querySelector(selector)
 const clearPasswords=()=>panel.querySelectorAll('[data-secret]').forEach(el=>{el.value=''})
 const close=()=>{if(!busy)panel.close()}
 panel.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
 panel.addEventListener('close',()=>{clearPasswords();panel.replaceChildren();panel.remove();rows=[];selected=null})
 function setBusy(value){
  busy=value
  panel.setAttribute('aria-busy',String(value))
  for(const el of panel.querySelectorAll('button,input,select'))el.disabled=value
  if(!value)syncPlan()
 }
 function layout(title,description,content){
  clearPasswords()
  panel.classList.toggle('usr-directory',mode==='accounts')
  panel.innerHTML=`<div class="usr-panel-head"><div><div class="usr-label">US IPO RESEARCH</div>
  <h2 id="usr-panel-title" tabindex="-1">${esc(title)}</h2><p>${esc(description)}</p></div>
  <button type="button" class="usr-close" data-dismiss aria-label="${t('关闭','Close')}">×</button></div>
  <div class="usr-panel-body">${content}</div>`
  if(!panel.open)panel.showModal()
  q('h2').focus()
 }
 function listMarkup(){
  const table=rows.map((r,i)=>{
   const date=new Date(r.created_at)
   const created=r.created_at&&Number.isFinite(date.getTime())?date.toLocaleDateString(t('zh-CN','en-GB'),{timeZone:'Asia/Shanghai',year:'numeric',month:'short',day:'numeric'}):'—'
   const actions=editable(r)?`<button type="button" data-edit="${i}" aria-label="${t('编辑','Edit')} ${esc(r.username)}">${t('编辑','Edit')}</button>
   <button type="button" data-reset="${i}" aria-label="${t('重置密码','Reset password for')} ${esc(r.username)}">${t('重置密码','Reset password')}</button>`:`<span class="usr-protected">${lock} ${t('受保护','Protected')}</span>`
   return `<tr data-row="${i}"><th scope="row"><span class="usr-monogram" aria-hidden="true">${esc(r.username[0].toUpperCase())}</span>${esc(r.username)}</th>
   <td>${roleName(r.role)}</td><td><span class="usr-plan usr-${r.plan}">${planName(r.plan)}</span></td>
   <td><span class="usr-state ${r.enabled?'is-enabled':''}">${r.enabled?t('启用','Active'):t('停用','Disabled')}</span></td>
   <td class="usr-created">${esc(created)}</td>${manage?'<td class="usr-row-actions">'+actions+'</td>':''}</tr>`
  }).join('')
  const search=t('搜索账号','Search accounts')
  return `<div class="usr-list-tools">
   <input type="search" id="usr-find" autocomplete="off" aria-label="${search}" placeholder="${search}">
   <span class="usr-count" role="status"></span>
   <button type="button" class="usr-neutral" data-refresh>${t('刷新','Refresh')}</button>
   ${manage?'<button type="button" class="usr-primary" data-create>＋ '+t('新建账号','New account')+'</button>':''}</div>
   <div class="usr-table" role="region" tabindex="0" aria-label="${directoryTitle(me)}">
    <table><thead><tr><th>${t('账号','Account')}</th><th>${t('角色','Role')}</th><th>${t('订阅','Plan')}</th>
    <th>${t('状态','Status')}</th><th>${t('创建日期','Created')}</th>${manage?'<th>'+t('操作','Actions')+'</th>':''}</tr></thead>
    <tbody>${table}</tbody></table><div class="usr-empty" hidden>${rows.length?t('没有匹配的账号','No matching accounts'):t('暂无账号','No accounts yet')}</div></div>`
 }
 function filter(){
  const term=q('#usr-find').value.trim().toLowerCase()
  let count=0
  for(const item of panel.querySelectorAll('tr[data-row]')){
   item.hidden=!rows[item.dataset.row].username.includes(term)
   if(!item.hidden)count++
  }
  q('.usr-empty').hidden=count!==0
  q('.usr-count').textContent=t(count+' 个账号',count+(count===1?' account':' accounts'))
 }
 async function directory(notice=''){
  if(!canList(me)||active!==session||!root.contains(panel))return
  mode='accounts'
  selected=null
  const info=manage?t('编辑账号可调整角色、订阅和启用状态。超级管理员账号受保护。','Edit a member to change role, plan or access. The Super Admin account is protected.'):t('仅可查看普通用户的订阅和状态。','Read-only access to user subscriptions and status.')
  const draw=content=>layout(directoryTitle(me),info,(notice?`<p class="usr-notice" role="status">${esc(notice)}</p>`:'')+content)
  draw(`<p class="usr-empty" role="status">${t('正在读取账号…','Loading accounts…')}</p>`)
  const current=q('h2')
  try{
   const data=await api('accounts')
   if(!live()||q('h2')!==current)return
   if(!Array.isArray(data.accounts))throw Error('Malformed list')
   rows=data.accounts.filter(r=>r&&validName(r.username)&&roles.includes(r.role)&&plans.includes(r.plan)&&typeof r.enabled==='boolean'&&(manage||r.role==='user'))
   arm()
   draw(listMarkup());filter()
  }catch(e){
   if(live()&&q('h2')===current)draw(`<p role="alert">${messageFor(e,mode)}</p><button type="button" data-refresh class="usr-neutral">${t('刷新','Retry')}</button>`)
  }
 }
 function syncPlan(){
  const f=q('form')
  if(!f?.elements.role)return
  const plan=f.elements.plan,admin=f.elements.role.value==='admin'
  if(admin&&!plan.disabled)plan.dataset.previous=plan.value
  if(admin)plan.value='pro'
  else if(plan.dataset.previous){plan.value=plan.dataset.previous;delete plan.dataset.previous}
  plan.disabled=admin
  q('.usr-plan-hint').hidden=!admin
 }
 function editor(next,row){
  if(next!=='password'&&(!manage||next!=='create'&&!editable(row)))return
  mode=next
  selected=row||null
  const own=next==='password',creating=next==='create',editing=next==='update'
  const name=own?me.username:row?.username||''
  const role=row?.role||'user',plan=row?.plan||'free'
  const title=own?t('修改密码','Change password'):creating?t('新建账号','New account'):editing?t('编辑账号','Edit account'):t('重置密码','Reset password')
  const note=own?t('修改后请使用新密码重新登录。','Sign in again with your new password.'):editing?t('停用后，该账号将无法访问研究平台。','Disabled accounts cannot access the workspace.'):t('请在保存前妥善保管新密码，保存后无法查看。','Store the new password securely before saving. It cannot be viewed later.')
  const userField=`<label>${t('账号','Username')}<input name="username" value="${esc(name)}" required maxlength="32" autocapitalize="off" spellcheck="false" autocomplete="${own?'username':'off'}" ${creating?'autofocus':'readonly'}>
   ${creating?'<small>'+t('限 3–32 位小写英文字母、数字、下划线或短横线。','Use 3–32 lowercase letters, numbers, underscores or hyphens.')+'</small>':''}</label>`
  const accessFields=`<div class="usr-pair"><label>${t('角色','Role')}<select name="role">${['user','admin'].map(r=>`<option value="${r}" ${r===role?'selected':''}>${roleName(r)}</option>`).join('')}</select></label>
    <label>${t('订阅','Subscription')}<select name="plan">${plans.map(p=>`<option value="${p}" ${p===plan?'selected':''}>${planName(p)}</option>`).join('')}</select></label></div>
    <p class="usr-plan-hint" hidden>${t('管理员默认使用 Pro。','Admins always have Pro access.')}</p>`
  const stateField=editing?`<label>${t('账号状态','Account status')}<select name="enabled"><option value="true">${t('启用','Active')}</option><option value="false" ${row.enabled?'':'selected'}>${t('停用','Disabled')}</option></select></label>`:''
  const oldField=own?`<label>${t('当前密码','Current password')}<input name="current" type="password" data-secret autocomplete="current-password" required maxlength="128"></label>`:''
  const secretFields=`${oldField}<label>${t('新密码','New password')}<input type="password" name="fresh" data-secret autocomplete="new-password" required minlength="10" maxlength="128">
   <small>${t('10–128 位，至少包含一个英文字母和一个数字。','Use 10–128 characters with at least one letter (A–Z or a–z) and one digit.')}</small></label>
   <div class="usr-password-tools"><button type="button" data-generate>${t('生成强密码','Generate a strong password')}</button><button type="button" data-reveal aria-pressed="false">${t('显示新密码','Show new password')}</button></div>
   <label>${t('确认新密码','Confirm new password')}<input type="password" name="confirm" data-secret autocomplete="new-password" required minlength="10" maxlength="128"></label>`
  layout(title,note,`<form method="post" class="usr-editor">
   ${userField}${creating||editing?accessFields:''}${stateField}${editing?'':secretFields}
   <div role="alert"></div><div class="usr-editor-actions">
   <button type="button" class="usr-neutral" data-cancel>${t('取消','Cancel')}</button>
   <button class="usr-primary" type="submit">${creating?t('创建账号','Create account'):own?t('保存并重新登录','Save and sign in again'):t('保存更改','Save changes')}</button></div></form>`)
  syncPlan()
  q('form').querySelector('input:not([readonly]),select')?.focus()
 }

 panel.addEventListener('input',e=>{if(e.target.id==='usr-find')filter()})
 panel.addEventListener('change',e=>{
  if(e.target.name==='role')syncPlan()
  if(e.target.name==='username'&&mode==='create')e.target.value=e.target.value.trim().toLowerCase()
 })
 panel.addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||b.disabled||busy||!live())return
  const d=b.dataset
  if('dismiss' in d)return close()
  if('cancel' in d)return mode==='password'?close():directory()
  if('refresh' in d&&mode==='accounts')return directory()
  if('create' in d&&manage)return editor('create')
  if('edit' in d&&manage)return editor('update',rows[Number(d.edit)])
  if('reset' in d&&manage)return editor('reset',rows[Number(d.reset)])
  if('generate' in d||'reveal' in d){
   const fields=q('form').elements
   if('generate' in d){
    fields.fresh.value=strongPassword()
    fields.confirm.value=fields.fresh.value
    fields.fresh.focus()
   }else{
    const reveal=fields.fresh.type==='password'
    fields.fresh.type=reveal?'text':'password'
    b.setAttribute('aria-pressed',String(reveal))
    b.textContent=reveal?t('隐藏新密码','Hide new password'):t('显示新密码','Show new password')
   }
  }
 })
 panel.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy||!live())return
  const f=e.target,fields=f.elements,alert=q('[role=alert]'),save=q('[type=submit]')
  const own=mode==='password',creating=mode==='create',editing=mode==='update'
  if(!own&&(!manage||!creating&&!editable(selected)))return
  if(!['password','create','update','reset'].includes(mode))return
  const username=own?me.username:creating?fields.username.value.trim().toLowerCase():selected.username
  function invalid(field,message){
   alert.textContent=message
   field.focus()
  }
  if(!validName(username))return invalid(fields.username,t('账号限 3–32 位小写英文字母、数字、下划线或短横线。','Use 3–32 lowercase letters, digits, underscores or hyphens.'))
  const payload=own?{}:{username}
  if(creating||editing){
   payload.role=fields.role.value
   payload.plan=payload.role==='admin'?'pro':fields.plan.value
   if(!['user','admin'].includes(payload.role)||!plans.includes(payload.plan))return invalid(fields.role,t('请选择角色和订阅。','Choose a role and plan.'))
   if(editing)payload.enabled=fields.enabled.value==='true'
  }
  if(!editing){
   const next=fields.fresh.value
   if(next.length<10||next.length>128||!/[A-Za-z]/.test(next)||!/[0-9]/.test(next))
    return invalid(fields.fresh,t('新密码需为 10–128 位，并含英文字母和数字。','Use 10–128 characters including an English letter and a digit.'))
   if(next!==fields.confirm.value)return invalid(fields.confirm,t('两次输入的新密码不一致。','The new passwords do not match.'))
   if(own&&next===fields.current.value)return invalid(fields.fresh,t('新密码不能与当前密码相同。','Choose a password different from your current one.'))
  }
  const label=save.textContent
  setBusy(true)
  alert.textContent=''
  save.textContent=t('正在保存…','Saving…')
  try{
   if(!editing){
    const next=makeProof(username,fields.fresh.value)
    const old=own?makeProof(username,fields.current.value):null
    clearPasswords()
    const [proof,oldProof]=await Promise.all([next,old])
    payload.proof=proof
    if(own)payload.oldProof=oldProof
   }
   if(!live())return
   const result=await api(mode,payload)
   if(!live())return
   if(result?.ok!==true)throw Error('Unconfirmed')
   if(own){
    api('logout').catch(()=>{})
    clearSession()
    loginForm(t('密码已更新，请用新密码重新登录。','Password updated. Please sign in with your new password.'),true)
    return
   }
   arm()
   setBusy(false)
   const message=creating?t('已创建账号 ','Account created · '):editing?t('已更新账号 ','Account updated · '):t('已重置密码 · ','Password reset · ')
   await directory(message+username)
  }catch(error){
   if(!live())return
   clearPasswords()
   setBusy(false)
   save.textContent=label
   alert.textContent=messageFor(error,mode)
  }
 })
 if(initial==='accounts')directory()
 else editor('password')
}
function pending(form,value){
 form.setAttribute('aria-busy',String(value))
 for(const el of root.querySelectorAll('button,input'))el.disabled=value
}
async function signOut(){
 const done=api('logout')
 clearSession()
 root.setAttribute('aria-busy','true')
 try{await done;loginForm()}
 catch{loginForm(t('本页已退出，服务器退出状态待确认。','Signed out locally. Server sign-out could not be verified.'))}
}
root.addEventListener('click',async e=>{
 const b=e.target.closest('button')
 if(!b||b.disabled)return
 if(b.dataset.locale){
  if(b.dataset.locale===lang)return
  lang=b.dataset.locale
  setLang()
  if(desk)await enter()
  else{
   const name=root.querySelector('#login-user').value,pw=root.querySelector('#login-pass').value
   loginForm()
   root.querySelector('#login-user').value=name
   root.querySelector('#login-pass').value=pw
  }
 }else if(b.hasAttribute('data-directory')&&session&&canList(session.me)){
  openPanel('accounts')
 }else if(b.hasAttribute('data-own-password')&&session){
  openPanel('password')
 }else if(b.hasAttribute('data-out')&&session){
  await signOut()
 }
})
root.addEventListener('submit',async e=>{
 if(e.target.id!=='login')return
 e.preventDefault()
 const form=e.target,button=form.querySelector('button[type=submit]'),error=form.querySelector('[role=alert]')
 if(button.disabled)return
 pending(form,true)
 error.textContent=''
 button.textContent=t('验证中…','Signing in…')
 try{
  const username=form.elements.username.value.trim().toLowerCase()
  const derived=makeProof(username,form.elements.password.value)
  form.elements.password.value=''
  const proof=await derived
  if(!root.contains(form))return
  const result=await api('auth',{username,proof})
  if(!root.contains(form))return
  const {token,me}=result
  if(typeof token!=='string'||!token||!me?.mark||!Number.isFinite(Date.parse(me.expires_at))||
     !roles.includes(me.role)||!plans.includes(me.plan)||!['full','sample'].includes(me.scope)||
     !Number.isSafeInteger(me.limit)||me.limit<1||!validName(me.username)||me.username!==username)throw Error('Invalid session')
  const {role,mark,expires_at,plan,scope,limit,can_list}=me
  form.reset()
  clearSession()
  session={token,me:{role,username,mark,expires_at,plan,scope,limit,can_list:can_list===true}}
  await enter()
 }catch(e){
  if(!root.contains(form))return
  error.textContent=e.message==='429'?t('操作频繁，请一分钟后再试。','Please wait a minute before trying again.'):e.message==='401'?t('账号或密码有误，或账号已停用。','Invalid credentials or disabled account.'):t('暂时无法连接，请检查服务。','Unable to connect. Please check the server.')
  form.elements.password.value=''
  pending(form,false)
  button.textContent=t('登录','Sign in')
 }
})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&session){
  const active=session
  api('me').then(me=>{
   if(active===session&&(['mark','role','plan','scope','limit'].some(k=>active.me[k]!==me[k])||canList(active.me)!==canList(me)))expired()
  }).catch(()=>{})
 }
})
addEventListener('pagehide',clearSession)
setLang()
loginForm()
health()
})()
