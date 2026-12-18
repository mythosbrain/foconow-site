const $ = selector => document.querySelector(selector);
const root = document.documentElement;
const menu = $('#menu');
// Animate link jumps only. Keyboard focus must scroll into view immediately.
document.addEventListener('click', event => {
  const link=event.target.closest('a[href^="#"]');
  if(!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.classList.contains('skip-link') || root.dataset.motion!=='on')return;
  const target=document.getElementById(link.hash.slice(1));
  if(!target)return;
  event.preventDefault();
  if (location.hash!==link.hash) history.pushState(null,'',link.hash);
  if (!target.matches('a,button,summary,input,textarea')) target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView({behavior:'smooth'});
});
function setMenu(open) {
  $('#links').classList.toggle('open',open);
  menu.setAttribute('aria-expanded',open);
  menu.setAttribute('aria-label',open?'Close navigation':'Open navigation');
}
menu.onclick=()=>setMenu(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))setMenu(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && menu.getAttribute('aria-expanded')==='true'){setMenu(false);menu.focus();}
});
function openHelp() {
  if(['#first-launch','#terminal-title'].includes(location.hash)) {
    $('#first-launch').open=true;
    document.querySelector(location.hash)?.scrollIntoView();
  }
}
window.addEventListener('hashchange',openHelp);
document.querySelectorAll('a[href="#first-launch"]').forEach(a=>a.onclick=()=>{$('#first-launch').open=true;});
openHelp();

const motion=$('#motion');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=false, liquid, liquidModule;
try { paused=localStorage.getItem('foconow-site-motion')==='paused'; } catch {}
function mountType() {
  liquid?.destroy?.();
  liquid=null;
  if(root.dataset.motion!=='on'||!liquidModule)return;
  liquid=liquidModule.default($('#install-title'),{strength:.52},{
    reduced:()=>reduced.matches,coarse:()=>matchMedia('(pointer:coarse)').matches,
    clamp:(n,min=0,max=1)=>Math.max(min,Math.min(max,n))
  });
}
function applyMotion() {
  root.dataset.motion=paused||reduced.matches?'off':'on';
  motion.hidden=reduced.matches;
  motion.setAttribute('aria-pressed',String(paused));
  const label=paused?'Resume motion':'Pause motion';
  motion.setAttribute('aria-label',label);
  motion.querySelector('span').textContent=label;
  motion.querySelector('use').setAttribute('href',paused?'#play':'#pause');
  mountType();
  document.dispatchEvent(new Event('foco-motion'));
}
motion.onclick=()=>{
  paused=!paused;
  try {localStorage.setItem('foconow-site-motion',paused?'paused':'on');} catch {}
  applyMotion();
};
reduced.addEventListener('change',applyMotion);
applyMotion();
import('./moments/liquid-type/moment.js').then(module=>{liquidModule=module;mountType();}).catch(()=>{});

const views={
  day:['my-day','Which task comes first?','Start with overdue tasks, then see today’s deadlines and priorities. Choose Focus next to start a timer for the first task.','My Day showing tasks, a live timer and daily review.'],
  focus:['tasks-focus','How much work is left?','Estimate tasks in focus sessions. As you work, the time left on your list updates. Close the window and your timer keeps going in the menu bar.','A task list with estimated work and a Pomodoro timer.'],
  calendar:['calendar','What’s due this week?','Drag a task to reschedule it. Set it to repeat daily, on weekdays, weekly, or monthly. Change a single date without losing the rest of the series.','FocoNow calendar with repeating tasks and deadlines in amber.'],
  room:['focus-room','One task for the next 25 minutes.','Open Focus Space to hide the rest of the list. When time is up, take a short break or ask for another reminder in five minutes.','Focus Space with a timer and the selected task.'],
  insights:['insights','Where did the hours go?','See the time you spent in focus each day. Even a session you stopped early counts toward your total. Pauses and breaks stay separate.','A week of focus time, completed tasks and session history.']
};
const tabs=[...document.querySelectorAll('[role=tab]')];
const image=$('#preview-image');
let selection=0;
function showTab(tab) {
  tabs.forEach(t=>{t.setAttribute('aria-selected',t===tab);t.tabIndex=t===tab?0:-1;});
  const [file,title,description,alt]=views[tab.dataset.view];
  $('#preview-content').setAttribute('aria-labelledby',tab.id);
  $('#preview-label').textContent=tab.textContent;
  $('#view-title').textContent=title;
  $('#preview-description').textContent=description;
  $('#preview-full').href='assets/'+file+'.png';
  image.alt=alt;
  image.src='assets/'+file+'-preview.jpg';
  const id=++selection;
  image.decode().then(()=>{
    if(selection===id && root.dataset.motion==='on')image.animate([{opacity:.55},{opacity:1}],{duration:150});
  }).catch(()=>{});
}
tabs.forEach((tab,i)=>{
  tab.onclick=()=>showTab(tab);
  tab.onkeydown=event=>{
    const n=tabs.length;
    const dest={ArrowLeft:(i+n-1)%n, ArrowRight:(i+1)%n, Home:0, End:n-1}[event.key];
    if(dest===undefined)return;
    event.preventDefault();showTab(tabs[dest]);tabs[dest].focus();
  };
});

const player=new Audio();
let tone='', active=null;
const buttons=[...document.querySelectorAll('[data-cue]')];
function paintAudio(button) {
  active=button;
  buttons.forEach(b=>{
    b.setAttribute('aria-pressed',b===button);
    b.querySelector('use').setAttribute('href',b===button?'#pause':'#play');
  });
  scheduleWave();
}
function stopAudio(){player.pause();paintAudio(null);}
window.playFocoSound=cue=>{
  const button=buttons.find(b=>b.dataset.cue===cue);
  stopAudio();
  player.src='assets/'+cue+(cue==='CheckIn'?'':tone)+'.wav';
  $('.audio-status').textContent='';
  paintAudio(button);
  player.play().catch(error=>{
    if(error.name==='AbortError')return;
    paintAudio(null);$('.audio-status').textContent='Audio unavailable. Try again with sound enabled.';
  });
};
player.onended=()=>paintAudio(null);
buttons.forEach(b=>b.onclick=()=>active===b?stopAudio():window.playFocoSound(b.dataset.cue));
document.querySelectorAll('[data-tone]').forEach(b=>b.onclick=()=>{
  tone=b.dataset.tone;
  document.querySelectorAll('[data-tone]').forEach(o=>o.setAttribute('aria-pressed',b===o));
  window.playFocoSound('FocusFinished');
});

// Project a stack of ripples in perspective. A chime expands the rings.
const wave=$('#wave'), c=wave.getContext('2d');
let inView=false, animation=0, lastDraw=0;
function scheduleWave() {
  if(!animation && inView && !document.hidden) animation=requestAnimationFrame(drawWave);
}
function drawWave(ms) {
  animation=0;
  if(!inView || document.hidden)return;
  const moving=root.dataset.motion==='on';
  if(moving && ms-lastDraw<33){scheduleWave();return;}
  lastDraw=ms;
  const t=moving?ms*.001:0;
  const impulse=active && moving?Math.exp(-player.currentTime*.92):0;
  const w=wave.width,h=wave.height;
  c.clearRect(0,0,w,h);
  const amplitude=tone==='Glass'?7:tone==='Dusk'?3:5;
  for(let i=0;i<42;i++) {
    const f=i/41;
    const radius=.49+.46*f;
    c.beginPath();
    for(let n=0;n<=200;n++) {
      const a=n*Math.PI/100;
      const x=Math.cos(a)*radius;
      const z=radius*Math.sin(a);
      const y=(f-.5)*.57+.08*Math.sin(a*amplitude+t*1.1+f*3)+(.095+.16*impulse)*Math.cos(3*a-t*.8-f*4);
      const k=.372*w/(1-z*.21);
      const v=y+z*.37;
      c.lineTo(w*.5+(x*.95+v*.31)*k,h*.5+(v*.95-x*.31)*k);
    }
    c.strokeStyle='hsla('+(18+f*12)+',100%,'+(52+30*f+impulse*15)+'%,'+(.35+.53*f)+')';
    c.lineWidth=w*.00155;c.stroke();
  }
  if(moving)scheduleWave();
}
new ResizeObserver(()=>{
  wave.width=Math.min(1480,wave.clientWidth*devicePixelRatio);
  wave.height=wave.width/1.4;scheduleWave();
}).observe(wave);
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;scheduleWave();}).observe(wave);
document.addEventListener('visibilitychange',scheduleWave);
document.addEventListener('foco-motion',scheduleWave);

const commandField = document.querySelector('#launch-command');
const copyButton = document.querySelector('.copy-command');
const copyStatus = document.querySelector('#copy-status');
if (commandField && copyButton && copyStatus) {
  copyButton.hidden = false;
  copyButton.addEventListener('click', async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(commandField.value);
      copyButton.textContent = 'Copied ✓';
      copyStatus.textContent = 'Copied. Open Terminal, paste with ⌘ V, then press Return.';
    } catch {
      commandField.focus({ preventScroll: true });
      commandField.select();
      copyButton.textContent = 'Copy command';
      copyStatus.textContent = 'Command selected. Press ⌘ C to copy, then paste it in Terminal.';
    }
  });
}
