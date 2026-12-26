const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const products = [
  ['CalWeek 60K', 'calweek', 'capsule', 'Vitamin D3', 'विटामिन डी3'],
  ['Dashbeta 25', 'dashbeta25', 'tablet', 'Metoprolol succinate', 'मेटोप्रोलोल सक्सिनेट'],
  ['Dashbeta 50', 'dashbeta50', 'tablet', 'Metoprolol succinate', 'मेटोप्रोलोल सक्सिनेट'],
  ['Dashbeta AM 50', 'dashbetaam50', 'tablet', 'Metoprolol succinate & amlodipine', 'मेटोप्रोलोल सक्सिनेट और एम्लोडिपिन'],
  ['Dashglim 1', 'dashglim1', 'tablet', 'Glimepiride', 'ग्लिमेपिराइड'],
  ['Dashred XT', 'dashred', 'tablet', 'Ferrous ascorbate & folic acid', 'फेरस एस्कॉर्बेट और फोलिक एसिड']
].map(([name,id,type,en,hi]) => ({name,id,type,en,hi,src:'assets/'+id+'.webp'}));

let hindi = false;
let filter = 'all';
let selected = products[0];
const words = (en,hi) => hindi ? hi : en;
const formName = product => product.type === 'tablet' ? words('Tablet','टैबलेट') : words('Capsule','कैप्सूल');
const description = product => formName(product) + ' · ' + words(product.en,product.hi);
const dialog = $('dialog');
const photo = $('.inspection img');

function setImage(image, product) {
  image.src = product.src;
  image.alt = product.name;
}

function setZoom(on) {
  $('.inspection').classList.toggle('enlarged',on);
  $('.magnify').textContent = on ? words('Zoom out','छोटा करें') : words('Zoom in','ज़ूम करें');
}
function inspect(product) {
  setImage(photo,product);
  $('#product-title').textContent = product.name;
  $('.info p').textContent = description(product);
  $('.info a').href = 'mailto:info@dashakpharma.com?subject='+encodeURIComponent(product.name + words(' product enquiry',' की जानकारी'));
  setZoom(false);
  dialog.showModal();
}
$('.magnify').onclick = () => setZoom(!$('.inspection').classList.contains('enlarged'));
dialog.onclick = event => { if(event.target === dialog) dialog.close(); };
$('.zoom').onclick = () => inspect(selected);

function preview(product) {
  selected = product;
  const img = $('.viewer img');
  if(img.getAttribute('src') !== product.src) {
    setImage(img,product);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches && !document.body.classList.contains('paused'))
      img.animate([{opacity:.12,scale:'.96'},{opacity:1,scale:'1'}],{duration:420,easing:'ease-out'});
  }
  $('.summary').textContent = product.name + ' · ' + description(product);
  $('.zoom').ariaLabel = words('Enlarge ','बड़ा करें ') + product.name;
  $$('#list button').forEach(row => row.classList.toggle('current', row.dataset.product === product.id));
}

function catalog() {
  const matches = products.filter(product => filter === 'all' || product.type === filter);
  $('.viewer').hidden = $('#list').hidden = !matches.length;
  $$('[data-filter]').forEach(button => button.setAttribute('aria-pressed',button.dataset.filter === filter));
  $('#list').replaceChildren(...matches.map(product => {
    const row = document.createElement('button');
    row.dataset.product = product.id;
    row.style.setProperty('--thumb','url("'+product.src+'")');
    row.setAttribute('aria-haspopup','dialog');
    row.innerHTML = '<span>'+product.name+'<small>'+description(product)+'</small></span><span aria-hidden="true">+</span>';
    row.onpointerenter = event => { if(event.pointerType === 'mouse') preview(product); };
    row.onfocus = () => preview(product);
    row.onclick = () => { preview(product); inspect(product); };
    return row;
  }));
  if(matches.length) preview(matches.includes(selected) ? selected : matches[0]);
}
$$('[data-filter]').forEach(button => button.onclick = () => {
  filter = button.dataset.filter;
  catalog();
});
function menu(open) {
  $('#menu').classList.toggle('open',open);
  $('.hamburger').setAttribute('aria-expanded',open);
}
$('.hamburger').onclick = () => {
  const open = !$('#menu').classList.contains('open');
  menu(open);
  if(open) $('#menu a').focus({preventScroll:true});
};
document.addEventListener('click',event => { if(!event.target.closest('.hamburger')) menu(false); });
document.addEventListener('keydown', event => {
  if(event.key === 'Escape' && $('#menu').classList.contains('open')) {
    menu(false);
    $('.hamburger').focus();
  }
});
$('header').addEventListener('focusout', e => { if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) menu(false); });
const links = [...$$('nav a')];
function updateHeader() {
  $('header').classList.toggle('solid',scrollY > 20);
  const current = links.filter(link => $(link.hash).getBoundingClientRect().top < 150).pop();
  links.forEach(link => {
    if(link === current && $('#contact').getBoundingClientRect().top > 200) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
}
window.addEventListener('scroll',updateHeader,{passive:true});
$('.lang').onclick = () => {
  hindi = !hindi;
  document.documentElement.lang = hindi ? 'hi' : 'en';
  $$('[data-hi]').forEach(el => {
    el.dataset.en ??= el.textContent;
    el.textContent = words(el.dataset.en,el.dataset.hi);
  });
  $('.lang span').textContent = words('हिन्दी','EN');
  $('.lang').ariaLabel = words('हिन्दी में देखें','View in English');
  for(const [selector,en,hi] of [
    ['form button','Close','बंद करें'],['.hamburger','Menu','मेन्यू'],['#menu','Main','मुख्य'],
    ['.catalog-head .filters','Product type','उत्पाद का प्रकार'],
    ...Array.from($$('.chip'),(el,i)=>['.chip:nth-child('+(i+1)+')', ['About Dashak','Products','FAQs','Contact'][i],['हमारे बारे में','उत्पाद','सवाल-जवाब','संपर्क करें'][i]])
  ]) $(selector).setAttribute('aria-label',words(en,hi));
  catalog();
  updateHeader();
  document.dispatchEvent(new Event('languagechange'));
};
$('#year').textContent = new Date().getFullYear();
catalog();
updateHeader();

// Scroll choreography adapted from the supplied Kage page.
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)');
const vpH = () => innerHeight;
const cvs = (w,h) => Object.assign(document.createElement('canvas'),{width:w,height:h});
const clamp  = (v, a, b) => v < a ? a : (v > b ? b : v);
const sat    = v => clamp(v, 0, 1);
const lerp   = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function makeGrain() {
  const S = 180, c = cvs(S, S), x = c.getContext('2d');
  const im = x.createImageData(S, S), d = im.data, r = mulberry32(9);
  for (let i = 0; i < S * S; i++) {
    const v = 110 + r() * 90;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  $('#grain').style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
}
function wireReveals() {

  const groups = new Map();
  const items = $$('[data-rv], .mask-line');
  items.forEach(el => {
    const key = el.parentElement;
    const arr = groups.get(key) || []; arr.push(el); groups.set(key, arr);
  });
  groups.forEach(arr => arr.forEach((el, i) => el.dataset.rvd = i * 85));
  if (!window.IntersectionObserver) return;
  const io = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const d = parseFloat(e.target.dataset.rvd || 0);
      setTimeout(() => e.target.classList.add('rv-in'), REDUCE.matches ? 0 : d);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: .04 });
  items.forEach(el => { if (!el.closest('#hero')) io.observe(el); });
}
function wireHeroExit() {
  const hero = $('#hero'); if (!hero) return;
  /* at = where in the exit it starts, span = how long it takes to go */
  const seq = [
    { el: $('.intro'),      at: .00, span: .26, blur: 10 },
    { el: $('.hero-cue'),  at: .10, span: .30, shift: true },
    ...Array.from($$('.chip')).map((el, i) => ({ el: el, at: .20 + i * .10, span: .30, shift: true })),
    { el: $('.chapters'),  at: .60, span: .30 },  /* shifting it carries the chips twice */

  ].filter(o => o.el);
  let on = false;
  const apply = () => {
    const t = clamp(scrollY / Math.max(1, vpH() * .58), 0, 1);
    if (t <= 0) {
      if (!on) return;
      seq.forEach(o => {
        o.el.style.opacity = ''; o.el.style.transform = ''; o.el.style.filter = '';
        o.el.style.pointerEvents = ''; o.el.style.transition = '';
      });
      on = false; return;
    }
    on = true;
    seq.forEach(o => {
      /* these carry the reveal's own .9s opacity transition, which would
         animate every value written here — the fade would then trail the
         scroll by most of a second and stop reading as scroll-driven */
      o.el.style.transition = 'none';
      const a = 1 - smooth(o.at, o.at + o.span, t);
      o.el.style.opacity = a.toFixed(3);
      if (o.shift) o.el.style.transform = 'translate3d(0,' + ((1 - a) * 15).toFixed(1) + 'px,0)';
      if (o.blur) o.el.style.filter = a > .999 ? '' : 'blur(' + ((1 - a) * o.blur).toFixed(1) + 'px)';
      o.el.style.pointerEvents = a < .05 ? 'none' : '';
    });
  };
  addEventListener('scroll', apply, { passive: true });
  addEventListener('resize', apply, { passive: true });
  apply();
}
function scrollEffects(){
  const amount = scrollY / Math.max(1, document.documentElement.scrollHeight-innerHeight);
  $('.rail').style.transform = 'scaleX('+amount+')';
  const first = clamp(scrollY/innerHeight,0,1);
  $('#world').style.setProperty('--enter',first);
  $('.landing-type').style.opacity = 1-smooth(.02,.52,first);
  $('.fallback').style.opacity = 1-smooth(.02,.52,first);
  if(!REDUCE.matches) $('.landing-type').style.transform = 'translateY('+(-first*20)+'vh) scale('+(1+first*.55)+')';
}
addEventListener('scroll',scrollEffects,{passive:true});
addEventListener('resize',scrollEffects);
scrollEffects();
makeGrain();
wireReveals();
if(!REDUCE.matches) wireHeroExit();
