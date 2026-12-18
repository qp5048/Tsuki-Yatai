const models=[
 {name:'Nocturne',kind:'Open heart',size:'41 mm',drive:'Automatic',dial:'Onyx black',metal:'Yellow gold',price:1208,
 straps:['Black leather','Chestnut leather','Navy leather'],codes:[0,1,2],hue:'#503720',
 desc:'A fluted bezel frames the black dial. A small opening at six o’clock reveals the balance wheel, with a fine gold ring tracing its outline.'},
 {name:'Apex',kind:'Chronograph',size:'42 mm',drive:'Automatic chronograph',dial:'Silver with black counters',metal:'Brushed steel',price:1499,
 straps:['Steel bracelet','Black leather','Navy leather'],codes:[3,0,2],hue:'#36434c',
 desc:'Three black counters stand out against a silver dial. Twin pushers flank the crown, and the red timing hand picks up their lacquered accents.'},
 {name:'Portico',kind:'Small seconds',size:'29 × 40 mm',drive:'Hand-wound',dial:'Ivory guilloché',metal:'Rose gold',price:1134,
 straps:['Chestnut leather','Black leather','Navy leather'],codes:[1,0,2],hue:'#623d2e',
 desc:'Parallel rails of rose gold frame an ivory dial. Fine blue hands pass over a rectangular minute track, with small seconds on a separate register below.'},
 {name:'Mariner',kind:'Dive watch',size:'43 mm',drive:'Automatic',dial:'Ocean blue',metal:'Stainless steel',price:1319,
 straps:['Steel bracelet','Navy rubber','Black rubber'],codes:[3,2,0],hue:'#143a59',
 desc:'A wide, graduated bezel surrounds a wave-patterned dial. The arrow-shaped hour hand and luminous markers make the time easy to read at a glance.'},
 {name:'Selene',kind:'Moon phase',size:'38 mm',drive:'Automatic moon phase',dial:'Midnight blue',metal:'Rose gold',price:1683,
 straps:['Navy leather','Black leather','Chestnut leather'],codes:[2,0,1],hue:'#262b5d',
 desc:'A slender crescent sits inside a rose-gold ring at six. Tiny stars scatter across the dial, leaving space for two tapered hands and diamond-shaped markers.'},
 {name:'Meridian',kind:'Pilot watch',size:'40 × 40 mm',drive:'Automatic',dial:'Matte charcoal',metal:'Black-coated steel',price:1028,
 straps:['Olive canvas','Black canvas','Sand canvas'],codes:[0,1,2],hue:'#40452a',
 desc:'A rounded square case surrounds a circular instrument dial. A triangle marks twelve o’clock, while broad hands and warm numerals recall a cockpit clock.'}
];
const colors={Black:'#161617',Chestnut:'#773b24',Navy:'#19355a',Steel:'linear-gradient(125deg,#545961,#d6dbdd,#73787d)',Olive:'#656742',Sand:'#bc9363'};
const coin=n=>new Intl.NumberFormat('en-IE',{style:'currency',currency:'EUR',maximumFractionDigits:0}).format(n),modal=$('#modal'),content=$('#content');
let cart={},initialized=false;
const basketKey='velmont-collection-v2';
try{const data=JSON.parse(localStorage.getItem(basketKey)||'{}');Object.entries(data).forEach(([k,n])=>{if(/^[0-5][0-2]$/.test(k)&&Number.isInteger(n)&&n>0&&n<=99)cart[k]=n})}catch{}
function save(){
 try{localStorage.setItem(basketKey,JSON.stringify(cart))}catch{}
 $('#cart span').textContent=Object.values(cart).reduce((a,b)=>a+b,0)
}
save();
// The boutique sits right under the 3D story; links only glide the page to the right place
function route(instant=false){
 hide();cancelAnimationFrame(turnID);
 if(!initialized){init3D();initialized=true;updateSpin(0,0)}
 const h=location.hash;
 glideTo(h==='#shop'?shop.offsetTop:h==='#parts'?stepY(1):0,instant||reduce.matches);
 toggleMenu(false)
}
function toggleMenu(show){$('#hamb').setAttribute('aria-expanded',String(show));$('#shopnav').classList.toggle('open',show)}
$('#hamb').onclick=()=>toggleMenu(!$('#shopnav').classList.contains('open'));
history.scrollRestoration='manual';
addEventListener('hashchange',()=>route());
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');if(a){e.preventDefault();if(a.hash!==location.hash)history.pushState(null,'',a.hash);route()}
 if(!e.target.closest('#hamb'))toggleMenu(false);
 const info=e.target.closest('[data-info]');if(info)infoPage(info.dataset.info)
});
route(true);
$('.items').innerHTML=models.map((m,i)=>`<button class="item" data-model="${i}" style="--hue:${m.hue}">
 <div class="image"><img loading="lazy" src="v${i}0.webp" alt="${m.dial} dial on a ${m.straps[0].toLowerCase()}"></div>
 <div class="description"><div class="row"><h3>${m.name}</h3><strong>${coin(m.price)}</strong></div><span>${m.kind} · ${m.size}</span><span class="view">Explore watch</span></div></button>`).join('');
$('.items').onclick=e=>{let b=e.target.closest('[data-model]');if(b)product(+b.dataset.model)};
let hideTimer,release;
function show(html,cls=''){
 clearTimeout(hideTimer);release?.();release=null;
 const swap=modal.open;modal.className=cls;content.innerHTML=html;
 if(!swap)modal.showModal();else if(!reduce.matches)content.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:300,easing:'cubic-bezier(.2,.7,.2,1)'});
 modal.scrollTop=0;$('.close').focus({preventScroll:true})
}
// plays the closing animation before the dialog actually closes
function hide(){
 if(!modal.open||modal.classList.contains('out'))return;
 modal.classList.add('out');hideTimer=setTimeout(()=>{modal.close();modal.classList.remove('out')},reduce.matches?0:220)
}
modal.oncancel=e=>{e.preventDefault();hide()};
modal.onclose=()=>{release?.();release=null};
$('.close').onclick=hide;
modal.onclick=e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide()}};
function product(i,s=0){
 const m=models[i];let band=s;
 show(`<div class="product"><div class="gallery" style="--hue:${m.hue}">
 <div class="viewer" tabindex="0" role="slider" aria-label="Rotate ${m.name}" aria-valuemin="0" aria-valuemax="359" aria-valuenow="0">
 <img id="photo" draggable="false" src="v${i}${s}.webp" alt="Velmont ${m.name}"><canvas hidden></canvas></div>
 <span class="draghelp">Drag to rotate</span>
 <div class="tabs"><button data-view="side" class="selected">360°</button><button data-view="dial">Dial</button><button data-view="back">Caseback</button>${i===0?'<button data-view="movement">Movement</button>':''}<i class="bar"></i></div></div>
 <div class="details"><span class="kicker">${m.kind}</span><h2>${m.name}</h2><strong>${coin(m.price)}</strong><p>${m.desc}</p>
 <dl><dt>Case</dt><dd>${m.size} · ${m.metal}</dd><dt>Movement</dt><dd>${m.drive}</dd><dt>Dial</dt><dd>${m.dial}</dd><dt>Crystal</dt><dd>Sapphire</dd></dl>
 <div class="strapName">Band · <span>${m.straps[s]}</span></div><div class="swatches">${m.straps.map((a,j)=>`<button style="background:${colors[a.split(' ')[0]]}" data-strap="${j}" aria-label="${a}" title="${a}" aria-pressed="${s===j}"></button>`).join('')}</div>
 <button class="pill solid" id="add"><svg><use href="#bag"/></svg>Add to bag</button></div></div>`,'wide')
 const viewer=$('.viewer'),cv=$('.viewer canvas'),photo=$('#photo'),hint=$('.draghelp'),tabs=$('.tabs'),bar=$('.tabs .bar');
 let view='side',angle=0,tilt=0,goal=0,tiltGoal=0,steerID=0,steerLast=0,flick=null,grab,glDraw,anim,pending=0,request=0,reveal=false;
 const tabsObserver=new ResizeObserver(()=>placeBar(false));tabsObserver.observe(tabs);
 release=()=>{cancelAnimationFrame(anim);cancelAnimationFrame(steerID);cancelAnimationFrame(pending);tabsObserver.disconnect();glDraw?.dispose();glDraw=null};
 const preloads=new Map();
 function frame(t){
   if(t===0)return 'v'+i+band+'.webp';
   if(!i&&!band)return 'spin'+String(t).padStart(2,'0')+'.webp';
   return 'rot/'+i+band+'-'+t+'.webp'
 }
 function fetchView(url){
  if(!preloads.has(url)){const im=new Image();im.src=url;preloads.set(url,im);
   if(preloads.size>15)preloads.delete(preloads.keys().next().value)}
  return preloads.get(url)
 }
 function repaint(){if(!pending)pending=requestAnimationFrame(paint)}
 function paint(){
  pending=0;if(!modal.open||!viewer.isConnected)return;
  const rev=++request;
  viewer.setAttribute('aria-valuenow',(Math.round(angle*180/Math.PI)%360+360)%360);
  const rotate=view==='side', count=i||band?24:36;
  const step=(Math.round(angle*count/(Math.PI*2))%count+count)%count;
  viewer.className='viewer '+view+(rotate&&step?' revolving':'');
  if(glDraw&&rotate){
   const turn=sm(.03,.94,1-Math.cos(angle));
   glDraw({az:angle-.36,el:-.04+tilt,roll:-.39,width:4.2+1.6*turn,turn,side:viewer.clientWidth,strap:m.codes[band]});
   // the still photos sit 6% left; the live view drifts there as it comes back to the front
   cv.style.transform='translateX('+(-6*(1-turn))+'%)';
   cv.hidden=false;photo.hidden=true;fadeIn(cv);
  }else{
   const url=rotate?frame(step):view==='movement'?'movement.webp':view+i+(band||'')+'.webp';
   const im=fetchView(url);
   const apply=()=>{if(rev===request){cv.hidden=true;photo.hidden=false;photo.src=url;fadeIn(photo)}};
   if(im.complete&&im.naturalWidth)apply();else im.onload=apply;
   if(rotate)for(let k=1;k<=2;k++){fetchView(frame((step+k)%count));fetchView(frame((step+count-k)%count))}
  }
 }
 function fadeIn(el){if(reveal){reveal=false;if(!reduce.matches)el.animate([{opacity:0},{opacity:1}],{duration:340,easing:'ease-out'})}}
 function placeBar(animate=true){
  const on=tabs.querySelector('.selected');if(!on)return;
  bar.classList.toggle('still',!animate);
  bar.style.width=on.offsetWidth+'px';bar.style.transform='translate('+on.offsetLeft+'px,'+(on.offsetTop+on.offsetHeight-1)+'px)'
 }
 createRenderer(cv,i).then(draw=>{if(viewer.isConnected&&modal.open){glDraw=draw;repaint()}else draw?.dispose()}).catch(()=>repaint());
 cv.onwebglcontextlost=e=>{e.preventDefault();glDraw=null;repaint()};
 // same easing and flick as the big watch on the first screen
 function steer(now){
  const k=follow(now-(steerLast||now-16.7),.22);steerLast=now;
  angle+=(goal-angle)*k;tilt+=(tiltGoal-tilt)*k;
  if(Math.abs(goal-angle)+Math.abs(tiltGoal-tilt)<1e-4){angle=goal;tilt=tiltGoal;steerID=steerLast=0}else steerID=requestAnimationFrame(steer);
  pending||paint()
 }
 function aim(a,t=tiltGoal){goal=a;tiltGoal=t;if(reduce.matches){angle=a;tilt=t;return repaint()}if(!steerID)steerID=requestAnimationFrame(steer)}
 function snap(a,t=0){cancelAnimationFrame(steerID);steerID=steerLast=0;angle=goal=a;tilt=tiltGoal=t}
 viewer.onpointerdown=e=>{
  if(view!=='side'||e.button)return;cancelAnimationFrame(anim);flick=null;
  grab=[e.clientX,e.clientY,goal,tiltGoal];viewer.setPointerCapture(e.pointerId)
 };
 viewer.onpointermove=e=>{
  if(!grab)return;
  const a=grab[2]+(e.clientX-grab[0])*.016,now=performance.now();
  flick=[a,now,flick&&now>flick[1]?mix(flick[2],(a-flick[0])/(now-flick[1]),.6):0];
  aim(a,e.pointerType==='mouse'?clamp(grab[3]+(e.clientY-grab[1])*.004,-.36,.36):tiltGoal)
 };
 viewer.onlostpointercapture=()=>{if(grab&&flick&&performance.now()-flick[1]<90)aim(goal+clamp(flick[2]*260,-1.4,1.4));grab=flick=null};
 viewer.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();cancelAnimationFrame(anim);
  aim(e.key==='Home'?0:e.key==='End'?Math.PI:goal+(e.key==='ArrowRight'?.27:-.27),0)
 };
 function selectView(v,spin=false){
  cancelAnimationFrame(anim);if(v!==view)reveal=true;view=v;snap(0);
  $$('.tabs button').forEach(x=>{x.classList.toggle('selected',x.dataset.view===v);x.setAttribute('aria-pressed',String(x.dataset.view===v))});
  placeBar(spin);
  hint.style.visibility=v==='side'?'visible':'hidden';
  viewer.tabIndex=v==='side'?0:-1;viewer.setAttribute('role',v==='side'?'slider':'img');viewer.setAttribute('aria-label',(v==='side'?'Rotate ':v+' of ')+m.name);
  if(spin&&v==='side'&&!reduce.matches){
   const t=performance.now();
   const loop=now=>{if(!viewer.isConnected||!modal.open)return;const x=sm(0,2400,now-t);snap(x*2*Math.PI);repaint();if(x<1)anim=requestAnimationFrame(loop)};
   anim=requestAnimationFrame(loop)
  }
  repaint()
 }
 $$('[data-view]').forEach(x=>x.onclick=()=>selectView(x.dataset.view,true));
 $$('[data-strap]').forEach(x=>x.onclick=()=>{band=+x.dataset.strap;reveal=true;$$('[data-strap]').forEach(y=>y.setAttribute('aria-pressed',String(x===y)));$('.strapName span').textContent=m.straps[band];if(view==='movement')selectView('side');else repaint()});
 $('#add').onclick=()=>{let k=''+i+band;cart[k]=Math.min(99,(cart[k]||0)+1);save();basket()};
 selectView('side')
}
$('#compareAll').onclick=()=>{
 const picks=[0,1];
 show('<span class="kicker">Velmont</span><h2>Compare watches</h2><div class="compare"></div>','wide');
 function fill(){
  $('.compare').innerHTML=picks.map((id,j)=>{
   const m=models[id];
   return `<article><label>Watch ${j+1}<select aria-label="Watch ${j+1}">${models.map((m,i)=>`<option value="${i}" ${i===id?'selected':''}>${m.name}</option>`).join('')}</select></label>
   <img src="dial${id}.webp" alt="${m.name} dial"><strong>${coin(m.price)}</strong>
   <dl>${[['Style',m.kind],['Case size',m.size],['Material',m.metal],['Movement',m.drive],['Dial',m.dial],['Band',m.straps[0]]].map(([n,v])=>`<dt>${n}</dt><dd>${v}</dd>`).join('')}</dl>
   <button class="pill" data-open="${id}">View ${m.name}</button></article>`
  }).join('');
  $$('.compare select').forEach((el,j)=>el.onchange=()=>{if(picks[1-j]===+el.value)picks[1-j]=picks[j];picks[j]=+el.value;fill();$$('.compare select')[j].focus({preventScroll:true})});
  $$('[data-open]').forEach(b=>b.onclick=()=>product(+b.dataset.open))
 }
 fill()
};
$('#cart').onclick=basket;
function basket(){
 let total=0;
 let rows=Object.entries(cart).map(([k,n])=>{
 const m=models[k[0]];total+=n*m.price;
 return `<article class="basketRow"><button data-edit="${k}"><img src="v${k}.webp" alt="View ${m.name}"></button><div><h3>${m.name}</h3><div>${m.straps[k[1]]}</div><div class="qty"><button data-dec="${k}" aria-label="Decrease quantity">−</button>${n}<button aria-label="Increase quantity" data-inc="${k}" ${n>=99?'disabled':''}>+</button><button data-remove="${k}">Remove</button></div></div><strong>${coin(m.price*n)}</strong></article>`
 }).join('');
 show('<h2>Shopping bag</h2>'+ (rows?rows+`<div class="row sum">Total <strong>${coin(total)}</strong></div><button class="pill solid" id="checkout">Demo checkout</button>`:'<p>Your bag is empty. Explore the collection and try different straps on your favorite watches.</p>')+'<button id="back" class="pill">Continue shopping</button>','basket');
 $('#back').onclick=hide;
 if(!total)return;
 $$('[data-edit]').forEach(b=>b.onclick=()=>product(+b.dataset.edit[0],+b.dataset.edit[1]));
 function change(k,n){if(n<1)delete cart[k];else cart[k]=n;save();basket()}
 $$('[data-inc]').forEach(b=>b.onclick=()=>change(b.dataset.inc,cart[b.dataset.inc]+1));
 $$('[data-dec]').forEach(b=>b.onclick=()=>change(b.dataset.dec,cart[b.dataset.dec]-1));
 $$('[data-remove]').forEach(b=>b.onclick=()=>change(b.dataset.remove,0));
 $('#checkout').onclick=()=>{show(`<span class="kicker">Demo checkout</span><h2>Order summary</h2>${Object.entries(cart).map(([k,n])=>`<p>${models[k[0]].name} · ${models[k[0]].straps[k[1]]} × ${n}</p>`).join('')}<div class="row sum">Total<strong>${coin(total)}</strong></div><p>This is a demo. No payment will be taken and no order will be sent.</p><button class="pill solid" id="confirm">Finish demo</button><button class="pill" id="back">Back to bag</button>`,'basket');
 $('#back').onclick=basket;
 $('#confirm').onclick=()=>{cart={};save();show('<h2>Demo complete</h2><p>No payment or delivery has been arranged. Your bag is now empty.</p><button class="pill" id="finish">Back to collection</button>');$('#finish').onclick=hide}}
}
function infoPage(id){
 const data={
 about:['About Velmont','Velmont is a concept watch studio. Our first watch, Nocturne, leaves a small window over the balance wheel so you can see the part that keeps time.','The collection explores six approaches to reading time, from the railway minute track of Portico to the three counters of Apex. Each design has its own interactive 3D model.'],
 partner:['Partnerships','We imagine Velmont in independent watch boutiques and in collaborations with leatherworkers, textile designers and watchmakers.','This is a concept boutique. Partnership inquiries are currently closed.'],
 privacy:['Privacy','Your shopping bag is stored in this browser. It contains watch and strap selections and quantities. Remove items from your bag or clear this site’s local data in your browser settings to delete them.','The demo checkout does not collect contact or payment details or send your bag to a seller. The hosting platform manages access to this private site.']};
 let [title,a,b]=data[id];show(`<span class="kicker">Velmont</span><h2>${title}</h2><p>${a}</p><p>${b}</p>${id==='about'?'<a class="pill" href="#intro">Explore Nocturne in 3D</a>':''}`)
}
