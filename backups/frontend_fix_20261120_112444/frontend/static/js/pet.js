(() => {
  const spriteMap = { idle:'/static/images/pet/dragon_idle.png', happy:'/static/images/pet/dragon_happy.png', superhappy:'/static/images/pet/dragon_superhappy.png', tired:'/static/images/pet/dragon_tired.png', sleeping:'/static/images/pet/dragon_sleeping.png' };
  const needs = { hunger:80, energy:80, fun:70, affection:60 };
  let sleeping = false;
  const img = document.getElementById('pet-image');
  const wrapper = document.getElementById('pet-wrapper');
  const status = document.getElementById('pet-status');
  const message = document.getElementById('message');
  const sleepLabel = document.getElementById('sleep-label');
  const clamp = n => Math.max(0, Math.min(100, n));
  function setSprite(state){ if(img){ img.style.display=''; img.src=spriteMap[state] || spriteMap.idle; img.onerror=()=>{img.style.display='none'; const f=document.getElementById('pet-fallback'); if(f) f.style.display='block';}; const f=document.getElementById('pet-fallback'); if(f) f.style.display='none'; } }
  function refresh(){ Object.entries(needs).forEach(([key,val])=>{ const bar=document.getElementById(key+'-bar'); const label=document.getElementById(key+'-value'); if(bar) bar.style.width=val+'%'; if(label) label.textContent=val+'%'; }); }
  function animate(kind){ wrapper.classList.remove('jump','shake'); void wrapper.offsetWidth; wrapper.classList.add(kind); setTimeout(()=>wrapper.classList.remove(kind),600); }
  function action(a){ if(sleeping && a!=='sleep'){ message.textContent='Blue schlÃ¤ft gerade. Weck ihn zuerst auf. ðŸŒ™'; return; }
    if(a==='sleep'){ sleeping=!sleeping; if(sleeping){ setSprite('sleeping'); status.textContent='Ich schlafe geradeâ€¦'; message.textContent='Gute Nacht, Blue. ðŸŒ™'; sleepLabel.textContent='Aufwecken'; wrapper.classList.add('sleeping'); } else { setSprite('idle'); status.textContent='Ich bin wieder wach!'; message.textContent='Guten Morgen! â˜€ï¸'; sleepLabel.textContent='Schlafen'; wrapper.classList.remove('sleeping'); } return; }
    if(a==='feed'){ needs.hunger=clamp(needs.hunger+20); needs.fun=clamp(needs.fun+3); status.textContent='Mmmh, lecker!'; message.textContent='Blue hat sein Futter genÃ¼sslich verspeist. ðŸŽ'; setSprite('happy'); animate('jump'); }
    if(a==='play'){ if(needs.energy<15){message.textContent='Blue ist zu mÃ¼de zum Spielen. Er braucht etwas Schlaf. ðŸ˜´';setSprite('tired');status.textContent='Ich bin mÃ¼deâ€¦';return;} needs.fun=clamp(needs.fun+20);needs.energy=clamp(needs.energy-12);needs.hunger=clamp(needs.hunger-5);status.textContent='Das macht SpaÃŸ!';message.textContent='Blue hatte richtig SpaÃŸ beim Spielen! ðŸŽ¾';setSprite('superhappy');animate('jump'); }
    if(a==='pet'){needs.affection=clamp(needs.affection+12);status.textContent='Das ist schÃ¶nâ€¦';message.textContent='Blue schnurrt zufrieden und freut sich Ã¼ber deine NÃ¤he. ðŸ’™';setSprite('happy');animate('shake');}
    refresh(); setTimeout(()=>{if(!sleeping){setSprite('idle');status.textContent='Mir geht es gut!';}},2200);
  }
  document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>action(btn.dataset.action)));
  if(img) img.addEventListener('click',()=>action('pet'));
  refresh();
})();
