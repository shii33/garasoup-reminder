
wireLock()
const frame=document.querySelector('iframe')
window.addEventListener('message',e=>{
 if(e.source===frame.contentWindow&&e.data==='reset')location.reload()
 if(e.source===frame.contentWindow&&Number.isFinite(e.data?.height))frame.style.height=Math.min(2500,e.data.height)+'px'
})
WareraAuth.load('../data/auth.enc').then(()=>{
 frame.srcdoc='<!doctype html><html lang="ja"><meta charset="utf-8"><body>'+document.querySelector('#game').innerHTML
})
