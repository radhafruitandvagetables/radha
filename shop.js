const cfg=window.RADHA_CONFIG||{},ready=cfg.url&&cfg.publishableKey&&window.supabase,db=ready?supabase.createClient(cfg.url,cfg.publishableKey):null;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let products=[],cart=new Map(),active='all',codEnabled=true;
const categories={all:{title:'All products',kicker:'SHOP ALL'},vegetables:{title:'Fresh Vegetables',kicker:'FRESH PICKS'},fruits:{title:'Fresh Fruits',kicker:'SWEET & FRESH'},exotics:{title:'Exotics',kicker:'SPECIAL PRODUCE'},herbs:{title:'Coriander & Others',kicker:'HERBS & DAILY ESSENTIALS'},cut:{title:'Freshly Cut & Sprouts',kicker:'READY TO COOK'}};
const emojiHints=[[/potato|आलू/,'🥔'],[/onion|प्याज/,'🧅'],[/tomato|टमाटर/,'🍅'],[/brinjal|eggplant|बैंगन/,'🍆'],[/okra|lady finger|भिंडी/,'🥬'],[/gourd|लौकी|तुरई|करेला|टिंडा|परवल/,'🥒'],[/carrot|गाजर/,'🥕'],[/cauliflower|फूलगोभी/,'🥦'],[/cabbage|पत्तागोभी/,'🥬'],[/spinach|पालक|मेथी/,'🥬'],[/coriander|धनिया/,'🌿'],[/chilli|मिर्च/,'🌶️'],[/apple|सेब/,'🍎'],[/banana|केला/,'🍌'],[/grape|अंगूर/,'🍇'],[/orange|संतरा|मौसंबी/,'🍊'],[/mango|आम/,'🥭'],[/watermelon|तरबूज/,'🍉'],[/papaya|पपीता/,'🍈'],[/guava|अमरूद/,'🍐'],[/pineapple|अनानास/,'🍍'],[/lemon|नींबू/,'🍋'],[/coconut|नारियल/,'🥥'],[/kiwi/,'🥝'],[/mushroom|मशरूम/,'🍄'],[/corn|मक्का/,'🌽']];
function emoji(p){let s=(p.name_en+' '+p.name_hi).toLowerCase();return (emojiHints.find(([re])=>re.test(s))||[])[1]||'🥗'}
function group(p){let c=(p.category||'').toLowerCase(),s=(p.name_en+' '+p.name_hi).toLowerCase();if(['exotics','exotic'].includes(c)||/dragon fruit|kiwi|avocado|strawberry|lychee|peach|plum|fig|jamun|custard apple|ड्रैगन|कीवी|एवोकाडो|स्ट्रॉबेरी|लीची|आड़ू|आलूबुखारा|अंजीर|जामुन/.test(s))return'exotics';if(['herbs','coriander','others'].includes(c)||/coriander|mint|ginger|garlic|curry leaves|lemon|धनिया|पुदीना|अदरक|लहसुन|करी पत्ता|नींबू/.test(s))return'herbs';if(['cut','sprouts','freshly-cut'].includes(c)||/sprout|cut|अंकुरित|कटे/.test(s))return'cut';if(c==='fruits'||/apple|banana|pomegranate|grape|orange|papaya|guava|sapodilla|pear|watermelon|muskmelon|mango|lychee|jamun|custard|strawberry|peach|plum|fig|pineapple|coconut|kiwi|dragon|avocado|सेब|केला|अनार|अंगूर|संतरा|मौसंबी|पपीता|अमरूद|चीकू|नाशपाती|तरबूज|खरबूजा|आम|लीची|जामुन|सीताफल|स्ट्रॉबेरी|आड़ू|आलूबुखारा|अंजीर|अनानास|नारियल/.test(s))return'fruits';return'vegetables'}
function visible(){let q=($('#search').value||$('#desktopSearch').value||'').trim().toLowerCase(),sort=$('#sort').value,stock=$('#availability').value;let a=products.filter(p=>(active==='all'||group(p)===active)&&(`${p.name_hi} ${p.name_en||''}`).toLowerCase().includes(q)&&(stock!=='available'||Number(p.stock)>0));if(sort==='name')a.sort((x,y)=>x.name_en.localeCompare(y.name_en));if(sort==='price-low')a.sort((x,y)=>(x.price??1e12)-(y.price??1e12));if(sort==='price-high')a.sort((x,y)=>(y.price??-1)-(x.price??-1));return a}
function draw(){let a=visible();$('#categoryTitle').textContent=categories[active].title;$('#categoryKicker').textContent=categories[active].kicker;$('#resultCount').textContent=a.length+' items';$('#products').innerHTML=a.map(p=>`<article class="product"><div class="product-photo">${p.image_url?`<img loading="lazy" src="${esc(p.image_url)}" alt="${esc(p.name_en||p.name_hi)}">`:`<span class="placeholder">${emoji(p)}</span>`}</div><div class="weight-row"><span>${esc(p.unit||'1 kg')}</span><button class="add" data-add="${esc(p.id)}" ${p.price==null||Number(p.stock)<=0?'disabled':''}>ADD +</button></div><div class="price">${p.price==null?'Price soon':`₹${Number(p.price).toFixed(0)}`} ${p.price==null?'':`<small>/${esc(p.unit||'unit')}</small>`}</div><h3>${esc(p.name_en||p.name_hi)}${p.name_en&&p.name_hi?` <span style="color:#aeb5b0;font-weight:400">(${esc(p.name_hi)})</span>`:''}</h3><div class="meta">${Number(p.stock)>0?'● In stock':'Currently unavailable'}</div></article>`).join('')||'<p class="message">इस category में अभी कोई product नहीं है। Admin Panel से सामान जोड़ सकते हैं।</p>';$('#message').textContent='';cartDraw()}
function feeBreakdown(itemsSubtotal, at = new Date()) {
  const serviceCharge = itemsSubtotal <= 150 ? 45 : itemsSubtotal < 200 ? 30 : itemsSubtotal < 500 ? 25 : 0;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  const hour = Number(parts.find(x => x.type === 'hour').value);
  const minute = Number(parts.find(x => x.type === 'minute').value);
  const minutes = hour * 60 + minute;
  const nightFee = (minutes >= 23 * 60 || minutes < 6 * 60) ? 30 : 0;
  return { itemsSubtotal, serviceCharge, nightFee, grandTotal: itemsSubtotal + serviceCharge + nightFee };
}
function cartDraw(){
  let count=[...cart.values()].reduce((a,b)=>a+b,0);
  $('#cartCount').textContent=count;
  $('#cartItems').innerHTML=[...cart].map(([id,n])=>{let p=products.find(x=>String(x.id)===String(id));return p?`<div class="cart-line"><span>${esc(p.name_hi)} × ${n}<br><small>₹${p.price==null?'—':(p.price*n).toFixed(2)}</small></span><span><button data-minus="${esc(id)}">−</button> ${n} <button data-plus="${esc(id)}">+</button></span></div>`:''}).join('')||'Your cart is empty.';
  let total=[...cart].reduce((s,[id,n])=>s+Number(products.find(p=>String(p.id)===String(id))?.price||0)*n,0);
  $('#total').textContent='₹'+total.toFixed(2);
  const fees=feeBreakdown(total);
  const breakdown=$('#feeBreakdown');
  if(breakdown) breakdown.innerHTML=`<div class="fee-row"><span>Service Charge</span><b>${fees.serviceCharge?'₹'+fees.serviceCharge:'FREE'}</b></div><div class="fee-row"><span>Late Night Convenience Fee</span><b>${fees.nightFee?'₹'+fees.nightFee:'₹0'}</b></div><div class="fee-row fee-grand"><span>Grand Total</span><b>₹${fees.grandTotal.toFixed(2)}</b></div>`;
}
function openCart(v){$('#cartPanel').classList.toggle('open',v);$('#shade').classList.toggle('open',v)}
document.querySelectorAll('.cat').forEach(b=>b.onclick=()=>{active=b.dataset.cat;document.querySelectorAll('.cat').forEach(x=>x.classList.toggle('active',x===b));draw()});
$('#search').oninput=()=>{$('#desktopSearch').value=$('#search').value;draw()};$('#desktopSearch').oninput=()=>{$('#search').value=$('#desktopSearch').value;draw()};$('#sort').onchange=draw;$('#availability').onchange=draw;
$('#products').onclick=e=>{let id=e.target.dataset.add;if(!id)return;let p=products.find(x=>String(x.id)===String(id));if(!p)return;cart.set(String(id),Math.min((cart.get(String(id))||0)+1,Number(p.stock)));cartDraw()};
$('#cartItems').onclick=e=>{let id=e.target.dataset.plus||e.target.dataset.minus;if(!id)return;let p=products.find(x=>String(x.id)===String(id)),n=(cart.get(String(id))||0)+(e.target.dataset.plus?1:-1);if(n<=0)cart.delete(String(id));else cart.set(String(id),Math.min(n,Number(p.stock)));cartDraw()};
$('#cartOpen').onclick=()=>openCart(true);$('#cartClose').onclick=()=>openCart(false);$('#shade').onclick=()=>openCart(false);
async function loadPaymentSettings(){if(!db)return;const r=await db.from('store_settings').select('cod_enabled').eq('id',1).single();if(!r.error)codEnabled=r.data.cod_enabled!==false;const cod=document.querySelector('input[name=payment_method][value=cod]');if(cod){cod.disabled=!codEnabled;const label=cod.closest('label');if(label)label.hidden=!codEnabled;}const upi=document.querySelector('input[name=payment_method][value=upi]');if(!codEnabled&&cod?.checked&&upi){upi.checked=true;$('#upiPaymentBox').hidden=false;}if(!codEnabled){const legend=document.querySelector('.payment-choice legend');if(legend)legend.textContent='Payment Method / भुगतान का तरीका (COD अभी उपलब्ध नहीं है)';}}
$('#checkoutForm').onsubmit=async e=>{
  e.preventDefault();
  if(!db)return alert('Supabase config.js सेट नहीं है।');
  if(!cart.size)return alert('Cart खाली है।');
  await loadPaymentSettings();
  let f=new FormData(e.target),items=[...cart].map(([product_id,quantity])=>({product_id,quantity}));
  let method=f.get('payment_method')||'upi';
  if(method==='cod'&&!codEnabled)return alert('अभी Cash on Delivery उपलब्ध नहीं है। कृपया UPI चुनें।');
  let paymentNote=method==='upi'?'[PAYMENT: UPI | STATUS: PENDING VERIFICATION]':'[PAYMENT: CASH ON DELIVERY]';
  let customerNotes=String(f.get('notes')||'').trim();
  let combinedNotes=[paymentNote,customerNotes].filter(Boolean).join('\n');
  const fees=feeBreakdown([...cart].reduce((sum,[id,q])=>sum+Number(products.find(p=>String(p.id)===String(id))?.price||0)*q,0));
  let {data,error}=await db.rpc('place_order',{p_customer_name:f.get('name'),p_customer_phone:f.get('phone'),p_delivery_address:f.get('address'),p_notes:combinedNotes,p_items:items});
  if(error)return alert('Order नहीं हुआ: '+error.message);
  alert('Order सफल! Order #'+(data?.order_number||'')+'\nItems: ₹'+fees.itemsSubtotal.toFixed(2)+'\nService Charge: ₹'+fees.serviceCharge+'\nLate Night Fee: ₹'+fees.nightFee+'\nGrand Total: ₹'+fees.grandTotal.toFixed(2)+'\nPayment: '+(method==='upi'?'UPI — पुष्टि बाकी':'Cash on Delivery'));
  cart.clear();cartDraw();e.target.reset();$('#upiPaymentBox').hidden=true;openCart(false);load();
};

// Show UPI QR only when the customer selects UPI.
document.querySelectorAll('input[name="payment_method"]').forEach(r=>r.addEventListener('change',()=>{$('#upiPaymentBox').hidden=document.querySelector('input[name="payment_method"]:checked').value!=='upi'}));
const copyUpi=$('#copyUpiId');if(copyUpi)copyUpi.onclick=async()=>{try{await navigator.clipboard.writeText('8733042025@kotakbank');copyUpi.textContent='Copied!';}catch(_){alert('UPI ID: 8733042025@kotakbank')}};
async function load(){if(!db){$('#message').textContent='config.js में Supabase URL और Publishable Key जाँचें।';return}let {data,error}=await db.from('products').select('*').eq('is_active',true).order('name_hi');if(error){$('#message').textContent=error.message;return}products=data||[];draw()}
$('#year').textContent=new Date().getFullYear();loadPaymentSettings();load();
