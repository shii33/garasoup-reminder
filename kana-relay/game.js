

const letters='あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわ'
const pick=s=>s[Math.floor(Math.random()*s.length)]
const card=()=>pick(letters+'いきくしすとうりるんんんんん').replace('ん',()=>Math.random()<.5?'長文':'中'+pick('いかきしつとまら'))
const deal=n=>Array.from({length:n},card)
const clean=w=>w.normalize('NFKC').trim().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))
const base=w=>w.normalize('NFD').replace(/[\u3099\u309a]/g,'').replace(/[ぁぃぅぇぉっゃゅょゎゕゖ]/g,c=>'あいうえおつやゆよわかけ'['ぁぃぅぇぉっゃゅょゎゕゖ'.indexOf(c)])
function fresh(v=0){
 return {v,h:[deal(5),deal(5)],left:[2,2],star:pick(letters),first:pick(letters),used:[],win:-1,again:[],log:[]}
}
function move(s,p,a){
 if(a.v!==s.v)return '先に場が変わったよ'
 if(s.win>=0){
  if(a.type!=='again')return '対戦終了'
  if(!s.again.includes(p))s.again.push(p)
  return
 }
 let h=s.h[p],i=a.i
 if(!Number.isInteger(i)||i< -1||i>=h.length)return '札を選び直してね'
 let label
 if(a.type==='swap'){
  if(i<0||!s.left[p])return '交換する札を選んでね'
  ;[h[i],s.star]=[s.star,h[i]]
  s.left[p]--
  label='おたすけ交換'
 }else if(a.type==='draw'){
  s.h[p]=deal(Math.min(h.length+1,10))
  label='引き直し'
 }else if(a.type==='word'&&typeof a.w==='string'&&a.w.length<=32){
  let w=clean(a.w),b=base(w),end=b.replace(/ー+$/,'').slice(-1)
  if(!/^[ぁ-ゖ][ぁ-ゖー]*$/.test(w))return 'かなで入力してね'
  if(b[0]!==s.first)return '「'+s.first+'」から始めてね'
  if(!letters.includes(end))return 'その文字では終われないよ'
  let min=h.length===1?4:3
  if(w.length<min)return min+'文字以上にしてね'
  if(s.used.includes(w))return 'もう出た言葉だよ'
  const fits=c=>c===end||(c==='長文'&&w.length>=5)||(c.startsWith('中')&&b.slice(1,-1).includes(c[1]))
  if(i===-1)i=h.includes(end)?h.indexOf(end):h.findIndex(fits)
  if(i<0||!fits(h[i]))return '使える札がないよ。選択中の札はもう一度押すと解除できるよ'
  h.splice(i,1)
  s.used.push(w)
  s.first=end
  if(!h.length)s.win=p
  label=w
 }else return '操作を確認してね'
 s.log.unshift([p,label])
 s.log.length=Math.min(5,s.log.length)
}

const $=id=>document.getElementById(id)
let peer,conn,me,state,prev,view,selected=-1,timer,dead=false
function render(x){
 view=x
 selected=-1
 $('lobby').hidden=true
 $('play').hidden=false
 $('status').textContent=x.win<0?'対戦中 ・ 早い者勝ち！':x.win===me?'あなたの勝ち！':'相手の勝ち！'
 const count=n=>n+'枚'+(n===1?' ・ リーチ！':'')
 $('mine').textContent='自分 '+count(x.hand.length)
 $('other').textContent='相手 '+count(x.other)
 $('start').textContent=x.first
 $('goal').textContent='から '+(x.hand.length===1?4:3)+'文字以上'
 $('hand').replaceChildren(...x.hand.map((c,i)=>{
  let b=document.createElement('button')
  b.textContent=c
  if(c.length>1)b.className='special'
  b.disabled=x.win>=0
  b.onclick=()=>{
   selected=selected===i?-1:i
   Array.from($('hand').children).forEach((el,j)=>el.setAttribute('aria-pressed',j===selected))
  }
  return b
 }))
 $('msg').textContent=x.msg||''
 $('swap').textContent='★ '+x.star+' と交換（残'+x.left+'）'
 $('swap').disabled=!x.left||x.win>=0
 $('draw').disabled=x.win>=0
 $('draw').textContent=x.hand.length>=10?'全交換（上限10枚）':'全交換（＋1枚）'
 $('answer').hidden=x.win>=0
 $('log').textContent=x.log.map(([p,l])=>(p===me?'自分':'相手')+'「'+l+'」').join(' ← ')
 $('undo').disabled=!x.undo
 $('again').hidden=x.win<0
 $('again').disabled=x.again.includes(me)
 $('again').textContent=$('again').disabled?'相手待ち':x.again.length?'再戦に応じる':'再戦する'
}
function sync(msg=''){
 for(let p of [0,1]){
  let {v,h,first,star,log,win,left,again}=state
  let data={v,hand:h[p],other:h[1-p].length,first,star,log,win,left:left[p],again,undo:!!prev,msg}
  if(p)conn.send(data)
  else render(data)
 }
}
function handle(p,a){
 if(!a||!state||dead)return
 if(a.type==='undo'&&prev&&a.v===state.v){
  prev.v=state.v+1
  state=prev
  prev=null
  return sync('直前の答えを戻したよ')
 }
 let before=structuredClone(state)
 let err=move(state,p,a)
 if(err){
  if(p)conn.send({err})
  else $('msg').textContent=err
  return
 }
 prev=a.type==='word'?before:null
 state.v++
 if(state.again.length===2)state=fresh(state.v)
 sync()
}
function send(type){
 if(!view||dead)return
 let a={type,i:selected,v:view.v,w:$('word').value}
 if(me)conn.send(a)
 else handle(0,a)
}
$('answer').onsubmit=e=>{e.preventDefault();send('word');$('word').select()}
for(let id of ['swap','draw','again','undo'])$(id).onclick=()=>send(id)
$('exit').onclick=()=>{peer?.destroy();parent.postMessage('reset','*')}
function stop(message){
 if(dead)return
 dead=true
 clearTimeout(timer)
 $('status').textContent=message
 $('lobby').hidden=$('play').hidden=true
 $('exit').hidden=false
 $('exit').textContent='部屋選びに戻る'
 peer?.destroy()
}
function link(c){
 if(conn||dead){c.close();return}
 conn=c
 clearTimeout(timer)
 timer=setTimeout(()=>stop('接続できませんでした。回線を変えて試してね。'),25000)
 c.on('close',()=>stop('相手との接続が切れました'))
 c.on('error',()=>stop('通信エラー。部屋を作り直してね'))
 c.on('data',d=>{
  if(!me)return handle(1,d)
  if(d.err)$('msg').textContent=d.err
  else render(d)
 })
 c.on('open',()=>{
  clearTimeout(timer)
  if(!me){state=fresh();sync()}
 })
}
function begin(code){
 me=code?1:0
 code=code||String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
 let id='kana-relay-v1-'+code
 $('create').hidden=$('join').hidden=true
 $('exit').hidden=false
 $('status').textContent='接続中…'
 timer=setTimeout(()=>stop('接続がタイムアウトしました'),25000)
 peer=me?new Peer():new Peer(id)
 peer.on('error',e=>stop(e.type==='peer-unavailable'?'部屋が見つかりません。番号を確認してね':'接続できませんでした。もう一度試してね'))
 peer.on('connection',c=>me?c.close():link(c))
 peer.on('open',()=>{
  if(dead||conn)return
  if(me)return link(peer.connect(id,{reliable:true}))
  clearTimeout(timer)
  $('status').textContent='相手の入室待ち'
  $('code').textContent=code
  $('note').textContent='この番号を長押しでコピーして相手に送ってね'
 })
}
$('create').onclick=()=>begin()
$('join').onsubmit=e=>{e.preventDefault();begin($('room').value)}
if(window.Peer){
 $('create').disabled=$('enter').disabled=false
 $('status').textContent='ふたりで、しりとり勝負。'
}else stop('通信機能を読み込めませんでした')
function resize(){parent.postMessage({height:document.body.scrollHeight+32},'*')}
new ResizeObserver(resize).observe(document.body)
