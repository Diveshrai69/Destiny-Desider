document.addEventListener('DOMContentLoaded',()=>{
  const photosGrid=document.getElementById('photosGrid');
  const videosGrid=document.getElementById('videosGrid');
  const notesEl=document.getElementById('notes');
  const heartsContainer=document.getElementById('hearts');
  const typedEl=document.getElementById('typed');
  const bgVideo = document.getElementById('bgVideo');
  const bgToggle = document.getElementById('bgToggle');
  const menuToggle = document.getElementById('menuToggle');
  const sidebarOverlay = document.getElementById('sidebarOverlay');
  
  // Enhanced background video handling for mobile and desktop
  if(bgVideo){
    const attemptPlay = async ()=>{
      try{
        // Ensure video is unmuted for autoplay on desktop, keep muted for mobile
        await bgVideo.play();
        console.log('Background video playing');
      }catch(e){
        console.log('Video autoplay prevented:', e.message);
        // Set fallback gradient background
        bgVideo.style.background='linear-gradient(135deg,#fff0f6 0%,#ffe9f2 50%,#fff0f6 100%)';
      }
    }
    
    // Try autoplay on page load
    attemptPlay();
    
    // Re-attempt on first user interaction
    document.addEventListener('click', ()=>{
      if(bgVideo.paused) attemptPlay();
    }, {once:true});
  }

  // Background video toggle handling
  if(bgToggle && bgVideo){
    // try to autoplay muted background if present
    const tryPlay = async ()=>{
      if(!bgVideo.src) return;
      try{ await bgVideo.play(); bgToggle.textContent='Pause Background'; }
      catch(e){ bgToggle.textContent='Play Background' }
    }
    // try autoplay on load
    tryPlay();

    bgToggle.addEventListener('click', async ()=>{
      if(bgVideo.paused){ try{ await bgVideo.play(); bgToggle.textContent='Pause Background' }catch(e){ alert('Tap to play the background video on some devices.') }}
      else { bgVideo.pause(); bgToggle.textContent='Play Background' }
    });
  }

  if(menuToggle && sidebarOverlay){
    const sidebarClose = document.getElementById('sidebarClose');
    menuToggle.setAttribute('aria-expanded','false');
    menuToggle.addEventListener('click', ()=>{
      const open = document.body.classList.toggle('sidebar-open');
      menuToggle.setAttribute('aria-expanded', String(open));
    });
    sidebarOverlay.addEventListener('click', ()=>{
      document.body.classList.remove('sidebar-open');
      menuToggle.setAttribute('aria-expanded','false');
    });
    if(sidebarClose){
      sidebarClose.addEventListener('click', ()=>{
        document.body.classList.remove('sidebar-open');
        menuToggle.setAttribute('aria-expanded','false');
      });
    }
  }

  const staticVideoFiles = ['satyavd.mp4','satyavd1.mp4','satyavd2.mp4'];

  async function fetchJson(path){
    try {
      const resp = await fetch(path);
      if(!resp.ok) throw new Error('Fetch failed');
      return await resp.json();
    } catch (error) {
      if(path === 'assets/videos/videos.json') return staticVideoFiles;
      return [];
    }
  }
  const messagesList = [
    'I love the way you laugh like its our own secret song.',
    'Your kindness makes every day brighter.',
    'You make even the smallest moments feel magical.',
    'I feel safe and loved whenever Im with you.',
    'Your smile is the highlight of my every day.',
    'I love how you understand me without words.',
    'Your support gives me strength to keep dreaming.',
    'I adore the way you make ordinary things special.',
  ];

  messagesList.forEach((msg,i)=>{
    const d=document.createElement('div');d.className='note';d.textContent=msg;notesEl.appendChild(d);
    setTimeout(()=>d.classList.add('visible'), 300 + i*220);
  });

  // default romantic quotes to use if messages are fewer than photos
  const defaultQuotes=[
    'Every moment with you is a treasure.',
    'You are my today and all of my tomorrows.',
    'Your smile is my favorite sight.',
    'With you, love feels like home.',
    'I fall for you a little more every day.',
    'You are the song my heart loves to play.'
  ];
  // IndexedDB helpers to store uploaded files locally
  function openDb(){
    return new Promise((res,rej)=>{
      const rq=indexedDB.open('love-site',1);
      rq.onupgradeneeded=e=>{const db=e.target.result; if(!db.objectStoreNames.contains('files')) db.createObjectStore('files',{keyPath:'id'})};
      rq.onsuccess=()=>res(rq.result); rq.onerror=()=>rej(rq.error);
    });
  }
  async function saveFileToDB(kind, filename, blob, quote){
    const db=await openDb(); const tx=db.transaction('files','readwrite'); const store=tx.objectStore('files');
    const id=`${kind}/${filename}`;
    await new Promise((res,rej)=>{const rq=store.put({id,kind,filename,blob,quote}); rq.onsuccess=res; rq.onerror=rej});
    tx.commit?.(); db.close();
  }
  async function listFilesFromDB(kind){
    const db=await openDb(); const tx=db.transaction('files','readonly'); const store=tx.objectStore('files');
    return new Promise((res,rej)=>{
      const items=[]; const rq=store.openCursor();
      rq.onsuccess=(e)=>{const cur=e.target.result; if(cur){ if(cur.value.kind===kind) items.push(cur.value); cur.continue(); } else res(items)};
      rq.onerror=()=>rej(rq.error);
    });
  }

  async function deleteFileFromDB(kind, filename){
    const db=await openDb(); const tx=db.transaction('files','readwrite'); const store=tx.objectStore('files');
    const id = `${kind}/${filename}`;
    await new Promise((res,rej)=>{const rq=store.delete(id); rq.onsuccess=res; rq.onerror=rej});
    tx.commit?.(); db.close();
  }

  // undo support
  let lastDeleted = null; // {kind, filename, blob, quote}
  let undoTimer = null;
  function showUndoToast(){
    // remove existing toast
    const existing = document.querySelector('.undo-toast'); if(existing) existing.remove();
    const t=document.createElement('div'); t.className='undo-toast';
    const msg=document.createElement('div'); msg.className='undo-msg'; msg.textContent='Item deleted';
    const btn=document.createElement('button'); btn.className='undo-btn'; btn.textContent='Undo';
    btn.addEventListener('click',async ()=>{
      if(!lastDeleted) return;
      await saveFileToDB(lastDeleted.kind, lastDeleted.filename, lastDeleted.blob, lastDeleted.quote||'');
      lastDeleted=null; clearTimeout(undoTimer); undoTimer=null; document.body.removeChild(t); renderUploaded();
    });
    t.appendChild(msg); t.appendChild(btn); document.body.appendChild(t);
    // auto-hide after 6s
    undoTimer = setTimeout(()=>{ if(t.parentNode) t.parentNode.removeChild(t); lastDeleted=null; undoTimer=null; }, 6000);
  }

  // export DB uploads as zip (requires JSZip to be loaded on the page)
  async function exportUploads(){
    if(typeof JSZip === 'undefined'){alert('Export requires JSZip (CDN). Ensure you have network access.');return}
    const zip=new JSZip();
    const photosDB=await listFilesFromDB('photos');
    const videosDB=await listFilesFromDB('videos');
    // gather static manifests
    const staticPhotos = await fetchJson('assets/photos/photos.json');
    const staticVideos = await fetchJson('assets/videos/videos.json');
    const removedPhotos = getRemoved('photos');
    const removedVideos = getRemoved('videos');

    const photosManifest=[]; const videosManifest=[];

    // include static photos (unless removed)
    for(const entry of staticPhotos){
      const filename = (typeof entry === 'string')? entry : (entry.file||'');
      if(!filename) continue; if(removedPhotos.includes(filename)) continue;
      const quote = (typeof entry === 'string')? '' : (entry.quote||'');
      try{ const resp = await fetch('assets/photos/'+filename); if(resp.ok){ const blob = await resp.blob(); zip.file('assets/photos/'+filename, blob); photosManifest.push({file:filename,quote}); } }
      catch(e){ console.warn('Failed to fetch static photo',filename,e); }
    }

    // include DB photos
    for(const f of photosDB){ photosManifest.push({file:f.filename,quote:f.quote||''}); zip.file('assets/photos/'+f.filename,f.blob) }

    // include static videos (unless removed)
    for(const v of staticVideos){ const filename = (typeof v==='string')? v : (v.file||v); if(!filename) continue; if(removedVideos.includes(filename)) continue; try{ const resp=await fetch('assets/videos/'+filename); if(resp.ok){ const blob=await resp.blob(); zip.file('assets/videos/'+filename, blob); videosManifest.push(filename); } } catch(e){ console.warn('Failed to fetch static video',filename,e); } }

    // include DB videos
    for(const v of videosDB){ videosManifest.push(v.filename); zip.file('assets/videos/'+v.filename,v.blob) }

    zip.file('assets/photos/photos.json',JSON.stringify(photosManifest,null,2));
    zip.file('assets/videos/videos.json',JSON.stringify(videosManifest,null,2));
    const blob=await zip.generateAsync({type:'blob'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='love-site-uploads.zip'; document.body.appendChild(a); a.click(); a.remove();
  }

  // removed-items helpers (store lists in localStorage)
  function getRemoved(kind){ try{ return JSON.parse(localStorage.getItem('removed_'+kind) || '[]') } catch(e){ return []; } }
  function addRemoved(kind, filename){ const arr=getRemoved(kind); if(!arr.includes(filename)){ arr.push(filename); localStorage.setItem('removed_'+kind, JSON.stringify(arr)); } }
  function removeRemoved(kind, filename){ const arr=getRemoved(kind).filter(x=>x!==filename); localStorage.setItem('removed_'+kind, JSON.stringify(arr)); }

  // wire manage UI (if present)
  const photoInput=document.getElementById('photoInput');
  const videoInput=document.getElementById('videoInput');
  const photoQuoteInput=document.getElementById('photoQuote');
  const videoQuoteInput=document.getElementById('videoQuote');
  const exportBtn=document.getElementById('exportBtn');
  if(exportBtn) exportBtn.addEventListener('click',exportUploads);
  if(photoInput) photoInput.addEventListener('change',async (e)=>{
    const f=e.target.files[0]; if(!f) return;
    let quote = photoQuoteInput?.value?.trim() || '';
    // if no quote provided, pick one automatically from messagesList or defaultQuotes
    if(!quote){
      if(messagesList && messagesList.length) quote = messagesList[Math.floor(Math.random()*messagesList.length)];
      else quote = defaultQuotes[Math.floor(Math.random()*defaultQuotes.length)];
    }
    await saveFileToDB('photos',f.name,f,quote);
    if(photoQuoteInput) photoQuoteInput.value='';
    renderUploaded();
  });
  if(videoInput) videoInput.addEventListener('change',async (e)=>{
    const f=e.target.files[0]; if(!f) return;
    let quote = videoQuoteInput?.value?.trim() || '';
    if(!quote){
      if(messagesList && messagesList.length) quote = messagesList[Math.floor(Math.random()*messagesList.length)];
      else quote = defaultQuotes[Math.floor(Math.random()*defaultQuotes.length)];
    }
    await saveFileToDB('videos',f.name,f,quote);
    if(videoQuoteInput) videoQuoteInput.value='';
    renderUploaded();
  });

  // render uploaded files from DB first, then static assets
  async function renderUploaded(){
    photosGrid.innerHTML=''; videosGrid.innerHTML='';
    const dbPhotos = await listFilesFromDB('photos');
    dbPhotos.forEach((entry)=>{
      const wrapper=document.createElement('div');wrapper.className='photo-card';
      const img=document.createElement('img');img.src=URL.createObjectURL(entry.blob);img.alt=entry.filename;img.addEventListener('click',()=>openModal(img.src));
      const overlay=document.createElement('div');overlay.className='overlay';
      const badge=document.createElement('div');badge.className='media-badge uploaded-badge';badge.textContent='Uploaded';
      const quote=document.createElement('div');quote.className='quote';quote.textContent=entry.quote||'';overlay.appendChild(badge);overlay.appendChild(quote);
      const del=document.createElement('button');del.className='delete-btn';del.title='Delete photo';del.innerHTML='🗑';
      del.addEventListener('click',async (e)=>{e.stopPropagation(); if(!confirm('Delete this uploaded photo?')) return; lastDeleted={kind:'photos',filename:entry.filename,blob:entry.blob,quote:entry.quote}; await deleteFileFromDB('photos',entry.filename); renderUploaded(); showUndoToast(); });
      wrapper.appendChild(img);wrapper.appendChild(overlay);wrapper.appendChild(del);photosGrid.appendChild(wrapper);
    });
    const staticPhotos = await fetchJson('assets/photos/photos.json');
    const removedPhotos = getRemoved('photos');
    staticPhotos.forEach((entry,i)=>{
      const filename = (typeof entry === 'string')? entry : (entry.file||'');
      if(!filename) return;
      if(removedPhotos.includes(filename)) return; // respect removed list
      const quoteText = (typeof entry === 'string')? null : (entry.quote||null);
      const wrapper=document.createElement('div');wrapper.className='photo-card';
      const img=document.createElement('img');img.src='assets/photos/'+filename;img.alt=filename;img.addEventListener('click',()=>openModal(img.src));
      const overlay=document.createElement('div');overlay.className='overlay';const quote=document.createElement('div');quote.className='quote';
      let q = quoteText; if(!q && messagesList && messagesList.length) q = messagesList[i % messagesList.length]; if(!q) q = defaultQuotes[i % defaultQuotes.length];
      quote.textContent=q; overlay.appendChild(quote);
      const del=document.createElement('button');del.className='delete-btn';del.title='Remove photo from site';del.innerHTML='🗑';
      del.addEventListener('click',async (e)=>{ e.stopPropagation(); if(!confirm('Remove this photo from the site? You can undo.')) return; addRemoved('photos',filename); lastDeleted={kind:'static_photos',filename,blob:null,quote:q}; renderUploaded(); showUndoToast(); });
      wrapper.appendChild(img); wrapper.appendChild(overlay); wrapper.appendChild(del); photosGrid.appendChild(wrapper);
    });

    const dbVideos = await listFilesFromDB('videos');
    dbVideos.forEach(v=>{
      const wrapper=document.createElement('div');wrapper.className='media-card';
      const video=document.createElement('video');video.src=URL.createObjectURL(v.blob);video.controls=true;video.playsInline=true;video.preload='metadata';
      const overlay=document.createElement('div');overlay.className='overlay';
      const badge=document.createElement('div');badge.className='media-badge uploaded-badge';badge.textContent='Uploaded';
      const quote=document.createElement('div');quote.className='quote';quote.textContent=v.quote||'';overlay.appendChild(badge);overlay.appendChild(quote);
      const expand=document.createElement('button');expand.className='expand-btn';expand.title='Open video';expand.innerHTML='⤢';
      expand.addEventListener('click',(e)=>{e.stopPropagation(); openModal(video.src,'video');});
      const del=document.createElement('button');del.className='delete-btn';del.title='Delete video';del.innerHTML='🗑';
      del.addEventListener('click',async (e)=>{e.stopPropagation(); if(!confirm('Delete this uploaded video?')) return; lastDeleted={kind:'videos',filename:v.filename,blob:v.blob,quote:v.quote}; await deleteFileFromDB('videos',v.filename); renderUploaded(); showUndoToast(); });
      wrapper.appendChild(video);wrapper.appendChild(overlay);wrapper.appendChild(expand);wrapper.appendChild(del);videosGrid.appendChild(wrapper);
    });
    const staticVideos = await fetchJson('assets/videos/videos.json');
    const removedVideos = getRemoved('videos');
    staticVideos.forEach((src,i)=>{
      const filename = (typeof src === 'string')? src : (src.file||src);
      if(!filename) return; if(removedVideos.includes(filename)) return;
      const wrapper=document.createElement('div');wrapper.className='media-card';
      const video=document.createElement('video');video.src='assets/videos/'+filename;video.controls=true;video.playsInline=true;video.preload='metadata';
      const overlay=document.createElement('div');overlay.className='overlay';const quote=document.createElement('div');quote.className='quote';
      let q = (messagesList && messagesList.length) ? messagesList[i % messagesList.length] : defaultQuotes[i % defaultQuotes.length];
      quote.textContent=q; const expand=document.createElement('button');expand.className='expand-btn';expand.title='Open video';expand.innerHTML='⤢';
      expand.addEventListener('click',(e)=>{e.stopPropagation(); openModal(video.src,'video');});
      const del=document.createElement('button');del.className='delete-btn';del.title='Remove video from site';del.innerHTML='🗑';
      del.addEventListener('click',async (e)=>{e.stopPropagation(); if(!confirm('Remove this video from the site? You can undo.')) return; addRemoved('videos',filename); lastDeleted={kind:'static_videos',filename,blob:null,quote:q}; renderUploaded(); showUndoToast(); });
      overlay.appendChild(quote); wrapper.appendChild(video); wrapper.appendChild(overlay); wrapper.appendChild(expand); wrapper.appendChild(del); videosGrid.appendChild(wrapper);
    });

    updateOverviewCounts();
    observeGridItems(document);
  }

  // initial render combines DB and static assets
  renderUploaded();

  // simple modal for photos
  function openModal(src, type){
    const modal=document.createElement('div');modal.className='photo-modal';
    const closeModal = () => {
      const media = modal.querySelector('video'); if(media){ try{media.pause()}catch(e){} }
      if(modal.parentNode) modal.parentNode.removeChild(modal);
    };

    const closeBtn = document.createElement('button');
    closeBtn.className = 'modal-close-btn';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label','Close media preview');
    closeBtn.innerHTML = '✕';
    closeBtn.addEventListener('click',(e)=>{e.stopPropagation(); closeModal();});
    modal.appendChild(closeBtn);

    if(type==='video'){
      const v=document.createElement('video');v.src=src;v.controls=true;v.autoplay=true;v.playsInline=true;v.style.maxWidth='92%';v.style.maxHeight='88%';
      v.addEventListener('click',(e)=>e.stopPropagation());
      modal.appendChild(v);
    } else {
      const img=document.createElement('img');img.src=src;img.addEventListener('click',(e)=>e.stopPropagation());modal.appendChild(img);
    }
    modal.addEventListener('click',closeModal);
    document.body.appendChild(modal);
  }

  // floating hearts generator
  function createHeart(){
    if(!heartsContainer) return;
    const h=document.createElement('div');h.className='heart';
    const left=Math.random()*80; const size=10+Math.random()*18; const dur=2600+Math.random()*1200;
    h.style.left=left+'%'; h.style.width=size+'px'; h.style.height=size+'px';
    h.style.animationDuration=dur+'ms';
    heartsContainer.appendChild(h);
    // force reflow then animate
    requestAnimationFrame(()=>h.classList.add('animate'));
    setTimeout(()=>{ if(h.parentNode) h.parentNode.removeChild(h); }, dur+80);
  }
  // spawn periodically
  setInterval(()=>{ if(Math.random()>.3) createHeart(); }, 420);

  // simple typewriter effect for the hero text
  const typedStrings=["Memories, videos and little love notes — all for you.","You are my forever."];
  function typeLoop(idx=0){
    const str=typedStrings[idx%typedStrings.length];
    typedEl.textContent='';
    let p=0;
    const t=setInterval(()=>{
      typedEl.textContent += str[p++];
      if(p>=str.length){clearInterval(t);setTimeout(()=>typeLoop(idx+1),2500)}
    },40);
  }
  if(typedEl) typeLoop();

  function getElapsedTime(start, end){
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    let days = end.getDate() - start.getDate();
    let hours = end.getHours() - start.getHours();
    let minutes = end.getMinutes() - start.getMinutes();
    let seconds = end.getSeconds() - start.getSeconds();

    if(seconds < 0){ seconds += 60; minutes -= 1; }
    if(minutes < 0){ minutes += 60; hours -= 1; }
    if(hours < 0){ hours += 24; days -= 1; }
    if(days < 0){
      const prevMonth = new Date(end.getFullYear(), end.getMonth(), 0).getDate();
      days += prevMonth;
      months -= 1;
    }
    if(months < 0){ months += 12; years -= 1; }

    return { years, months, days, hours, minutes, seconds };
  }

  function startTimeTogether(){
    const yearsEl = document.getElementById('yearsCount');
    const monthsEl = document.getElementById('monthsCount');
    const daysEl = document.getElementById('daysCount');
    const hoursEl = document.getElementById('hoursCount');
    const minutesEl = document.getElementById('minutesCount');
    const secondsEl = document.getElementById('secondsCount');
    if(!yearsEl || !monthsEl || !daysEl || !hoursEl || !minutesEl || !secondsEl) return;

    const anniversary = new Date('2022-01-03T00:00:00');

    function updateCounter(){
      const now = new Date();
      const elapsed = getElapsedTime(anniversary, now);
      yearsEl.textContent = String(elapsed.years).padStart(2,'0');
      monthsEl.textContent = String(elapsed.months).padStart(2,'0');
      daysEl.textContent = String(elapsed.days).padStart(2,'0');
      hoursEl.textContent = String(elapsed.hours).padStart(2,'0');
      minutesEl.textContent = String(elapsed.minutes).padStart(2,'0');
      secondsEl.textContent = String(elapsed.seconds).padStart(2,'0');
    }

    updateCounter();
    setInterval(updateCounter, 1000);
  }

  function updateOverviewCounts(){
    const photosCount = document.getElementById('photosCount');
    const videosCount = document.getElementById('videosCount');
    const notesCount = document.getElementById('notesCount');
    const photoItems = document.querySelectorAll('#photosGrid .photo-card').length;
    const videoItems = document.querySelectorAll('#videosGrid .media-card').length;
    const noteItems = document.querySelectorAll('#notes .note').length;
    if(photosCount) photosCount.textContent = String(photoItems).padStart(2,'0');
    if(videosCount) videosCount.textContent = String(videoItems).padStart(2,'0');
    if(notesCount) notesCount.textContent = String(noteItems).padStart(2,'0');
  }

  function initAdventureWheel(){
    const adventureItems = [
      'Explore a New City',
      'Beach Day',
      'Mountain Hike',
      'Museum Visit',
      'Food Tour',
      'Sunset Watching',
      'Picnic in the Park',
      'Stargazing Night'
    ];
    const labelColors = [
      '#ff758f',
      '#ffb3c4',
      '#ffdfb5',
      '#98d8cb',
      '#82d1f2',
      '#7fc9b7',
      '#f7f39b',
      '#ff8aa8'
    ];
    const wheel = document.getElementById('adventureWheel');
    const labelContainer = wheel.querySelector('.wheel-labels');
    const resultDisplay = document.getElementById('wheelResult');
    const spinButton = document.getElementById('spinWheelBtn');
    if(!wheel || !labelContainer || !resultDisplay || !spinButton) return;

    const segmentAngle = 360 / adventureItems.length;
    labelContainer.innerHTML = '';
    adventureItems.forEach((label, index) => {
      const angle = index * segmentAngle + segmentAngle / 2;
      const labelEl = document.createElement('div');
      labelEl.className = 'wheel-label';
      labelEl.style.transform = `translate(-50%, -50%) rotate(${angle}deg) translate(0, -118px)`;
      labelEl.style.setProperty('--label-rotation', `${angle}deg`);
      labelEl.style.setProperty('--label-color', '#3b1c32');
      labelEl.style.setProperty('--label-bg', `${labelColors[index]}33`);
      labelEl.innerHTML = `<span>${label.replace(/\s+/g, '<br>')}</span>`;
      labelContainer.appendChild(labelEl);
    });

    let rotation = 0;

    spinButton.addEventListener('click',()=>{
      spinButton.disabled = true;
      wheel.classList.add('spinning');
      spinButton.classList.add('pulsing');
      const chosenIndex = Math.floor(Math.random()*adventureItems.length);
      const targetAngle = 360 * 6 + chosenIndex * segmentAngle + segmentAngle / 2;
      rotation += targetAngle;
      wheel.style.transform = `rotate(${rotation}deg)`;
      setTimeout(()=>{
        const choice = adventureItems[chosenIndex];
        resultDisplay.textContent = `Next adventure: ${choice}`;
        wheel.classList.remove('spinning');
        spinButton.classList.remove('pulsing');
        spinButton.disabled = false;
      }, 4200);
    });
  }

  function calculateCompatibility(nameA, nameB){
    const cleanA = nameA.trim().toLowerCase().replace(/[^a-z]/g,'');
    const cleanB = nameB.trim().toLowerCase().replace(/[^a-z]/g,'');
    if(!cleanA || !cleanB) return null;
    const combined = cleanA + cleanB;
    let value = 0;
    for(let i=0;i<combined.length;i++){ value += combined.charCodeAt(i) * (i + 1); }
    return 50 + (Math.abs(value) % 51);
  }

  function getCompatibilityMessage(score){
    if(score >= 90) return 'A magical match — your bond is glowing.';
    if(score >= 75) return 'Very strong chemistry — keep the love alive.';
    if(score >= 60) return 'Good connection — a sweet romance is brewing.';
    if(score >= 40) return 'Worth exploring — build moments together.';
    return 'Nice spark — let your friendship and love grow.';
  }

  function initCompatibilityCalculator(){
    const nameOne = document.getElementById('nameOne');
    const nameTwo = document.getElementById('nameTwo');
    const resultDisplay = document.getElementById('compatibilityResult');
    const button = document.getElementById('calcCompatibilityBtn');
    if(!nameOne || !nameTwo || !resultDisplay || !button) return;

    button.addEventListener('click',(e)=>{
      e.preventDefault();
      const nameA = nameOne.value.trim();
      const nameB = nameTwo.value.trim();
      if(!nameA || !nameB){
        resultDisplay.textContent = 'Please enter both names to calculate compatibility.';
        return;
      }
      const score = calculateCompatibility(nameA, nameB);
      resultDisplay.innerHTML = `<strong>${score}% compatibility</strong><br>${getCompatibilityMessage(score)}`;
    });
  }

  startTimeTogether();
  updateOverviewCounts();
  initAdventureWheel();
  initCompatibilityCalculator();

  // lazy reveal photos and videos when they enter viewport
  const observer=new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ if(e.isIntersecting) e.target.classList.add('fade-in-up') });
  },{threshold:0.12});
  // observe future grid items
  const observeGridItems=(root)=>{Array.from(root.querySelectorAll('img,video')).forEach(i=>observer.observe(i));}
  // when grids are populated, observe their children
  const gridsCheck=setInterval(()=>{
    if(photosGrid.children.length||videosGrid.children.length){observeGridItems(document);clearInterval(gridsCheck)}
  },150);
});
