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
function loginForm(reason=''){
 root.innerHTML=`<main class="usr-login"><section class="usr-intro">${brand}<div class="usr-headline"><h1>${t('美股发行与<br>跨境融资研究','US equity issuance<br>and cross-border IPOs')}</h1><p>${t('追踪中概股与东南亚企业的赴美上市进程，对照发行条款、市场融资与 SEC 原始申报。','Follow issuers from China and Southeast Asia, review offering terms and trace each deal to its source.')}</p></div>${skyline()}<div class="usr-foot"><i></i> U.S. EQUITY CAPITAL MARKETS</div></section>
 <section class="usr-formside">${locales()}<form class="usr-form" id="login" method="post">
 <div class="overline">${lock} PRIVATE WORKSPACE</div><h2>${t('登录研究平台','Sign in')}</h2>
 <p>${t('请使用为本项目单独签发的账号。','Use the credentials issued for this workspace.')}</p>
 <label for="login-user">${t('账号','Username')}</label><input id="login-user" name="username" required autocapitalize="off" spellcheck="false" maxlength="32" autocomplete="username" placeholder="${t('请输入账号','Enter your username')}">
 <label for="login-pass">${t('密码','Password')}</label><input type="password" name="password" id="login-pass" required maxlength="128" autocomplete="current-password" placeholder="${t('请输入密码','Enter your password')}">
 <div class="usr-health" role="status" aria-live="polite"></div>
 <button type="submit">${t('登录','Sign in')}</button><div role="alert">${esc(reason)}</div>
 <p class="hint">${t('密码仅在本机处理。请只用本项目专用密码，勿输入 GitHub 密码。','Your password is processed locally. Use only your project password, never your GitHub password.')}</p></form></section></main>`
 root.setAttribute('aria-busy','false')
 showHealth()
 if(session){
  const input=root.querySelector('#login-user')
  input.value='trial'
  input.readOnly=true
  root.querySelector('#login-pass').focus()
  const back=document.createElement('button')
  back.type='button'
  back.className='usr-back'
  back.textContent=t('返回本人工作台','Back to my workspace')
  back.addEventListener('click',resumeOwner)
  root.querySelector('#login').append(back)
 }
}
async function getDesk(me){
 if(loaded?.mark===me.mark)return loaded.ready
 if(loaded||!me.mark||!['owner','trial'].includes(me.role))throw Error('Session changed')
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
 const head=`<div>${brand}<div class="usr-tools">${locales()}<div class="usr-user">${lock}<strong>${esc(me.username)}</strong><span>${me.role==='trial'?t('试用','Trial'):t('本人','Owner')}</span></div>${me.can_preview?'<button class="usr-signout" data-preview>'+t('内部试用','Trial view')+'</button>':''}<button class="usr-signout" data-out>${t('退出','Sign out')}</button></div></div>`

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
  await window.mountDesk(target,{...me,lang,api:read,onExpire:()=>{if(current())expired()}})
 }catch{if(current())signIn(t('工作台加载失败，请重新登录。','Unable to load the workspace. Please sign in again.'))}
}
async function resumeOwner(){
 const form=root.querySelector('#login')
 if(!form||!session||form.getAttribute('aria-busy')==='true')return
 form.elements.password.value=''
 pending(form,true)
 try{
  const me=await api('me')
  if(!root.contains(form))return
  if(me.role!=='owner'||me.mark!==session.me.mark)return expired()
  await enter()
 }catch{
  if(root.contains(form)){
   pending(form,false)
   form.querySelector('[role=alert]').textContent=t('暂时无法连接，请稍后重试。','Unable to connect. Try again later.')
  }
 }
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
 }else if(b.hasAttribute('data-preview')&&session?.me.can_preview&&session.me.role==='owner'){
  releaseDesk()
  loginForm()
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
     me.role!==(session?'trial':'owner'))throw Error('Invalid session')
  const {role,mark,expires_at,can_preview,trial_until}=me
  form.reset()
  clearSession()
  session={token,me:{role,username:me.username,mark,expires_at,can_preview,trial_until}}
  await enter()
 }catch(e){
  if(!root.contains(form))return
  error.textContent=e.message==='429'?t('操作频繁，请一分钟后再试。','Please wait a minute before trying again.'):e.message==='401'?t('账号、密码无效或试用已到期。','Invalid credentials or expired trial.'):t('暂时无法连接，请检查服务。','Unable to connect. Please check the server.')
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
   if(active===session&&(active.me.mark!==me.mark||active.me.role!==me.role))expired()
  }).catch(()=>{})
 }
})
addEventListener('pagehide',clearSession)
setLang()
loginForm()
health()
})()
