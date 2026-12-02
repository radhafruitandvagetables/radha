const cfg=window.RADHA_CONFIG||{},ready=cfg.url&&cfg.publishableKey&&window.supabase,db=ready?supabase.createClient(cfg.url,cfg.publishableKey):null;
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let products=[],cart=new Map(),active='all',codEnabled=true;
const categories={all:{title:'All products',kicker:'SHOP ALL'},vegetables:{title:'Fresh Vegetables',kicker:'FRESH PICKS'},fruits:{title:'Fresh Fruits',kicker:'SWEET & FRESH'},exotics:{title:'Exotics',kicker:'SPECIAL PRODUCE'},herbs:{title:'Coriander & Others',kicker:'HERBS & DAILY ESSENTIALS'},cut:{title:'Freshly Cut & Sprouts',kicker:'READY TO COOK'}};
const emojiHints=[[/potato|आलू/,'🥔'],[/onion|प्याज/,'🧅'],[/tomato|टमाटर/,'🍅'],[/brinjal|eggplant|बैंगन/,'🍆'],[/okra|lady finger|भिंडी/,'🥬'],[/gourd|लौकी|तुरई|करेला|टिंडा|परवल/,'🥒'],[/carrot|गाजर/,'🥕'],[/cauliflower|फूलगोभी/,'🥦'],[/cabbage|पत्तागोभी/,'🥬'],[/spinach|पालक|मेथी/,'🥬'],[/coriander|धनिया/,'🌿'],[/chilli|मिर्च/,'🌶️'],[/apple|सेब/,'🍎'],[/banana|केला/,'🍌'],[/grape|अंगूर/,'🍇'],[/orange|संतरा|मौसंबी/,'🍊'],[/mango|आम/,'🥭'],[/watermelon|तरबूज/,'🍉'],[/papaya|पपीता/,'🍈'],[/guava|अमरूद/,'🍐'],[/pineapple|अनानास/,'🍍'],[/lemon|नींबू/,'🍋'],[/coconut|नारियल/,'🥥'],[/kiwi/,'🥝'],[/mushroom|मशरूम/,'🍄'],[/corn|मक्का/,'🌽']];
function emoji(p){let s=(p.name_en+' '+p.name_hi).toLowerCase();return (emojiHints.find(([re])=>re.test(s))||[])[1]||'🥗'}
function group(p){let c=(p.category||'').toLowerCase(),s=(p.name_en+' '+p.name_hi).toLowerCase();if(/potato|आलू|onion|प्याज|प्याज़|tomato|टमाटर|green chilli|green chili|हरी मिर्च|hari mirch|ginger|अदरक|coriander|धनिया/.test(s))return'vegetables';if(['exotics','exotic'].includes(c)||/dragon fruit|kiwi|avocado|strawberry|lychee|peach|plum|fig|jamun|custard apple|ड्रैगन|कीवी|एवोकाडो|स्ट्रॉबेरी|लीची|आड़ू|आलूबुखारा|अंजीर|जामुन/.test(s))return'exotics';if(['herbs','coriander','others'].includes(c)||/coriander|mint|ginger|garlic|curry leaves|lemon|धनिया|पुदीना|अदरक|लहसुन|करी पत्ता|नींबू/.test(s))return'herbs';if(['cut','sprouts','freshly-cut'].includes(c)||/sprout|cut|अंकुरित|कटे/.test(s))return'cut';if(c==='fruits'||/apple|banana|pomegranate|grape|orange|papaya|guava|sapodilla|pear|watermelon|muskmelon|mango|lychee|jamun|custard|strawberry|peach|plum|fig|pineapple|coconut|kiwi|dragon|avocado|सेब|केला|अनार|अंगूर|संतरा|मौसंबी|पपीता|अमरूद|चीकू|नाशपाती|तरबूज|खरबूजा|आम|लीची|जामुन|सीताफल|स्ट्रॉबेरी|आड़ू|आलूबुखारा|अंजीर|अनानास|नारियल/.test(s))return'fruits';return'vegetables'}
function isPiece(p){return p.selling_type==='piece'||/piece|pc|पीस/i.test(p.unit||'')}
function packOptions(p){
 if(isPiece(p))return [{grams:0,label:'1 Piece',mult:1,discount:0}];
 const isGinger=/ginger|अदरक/i.test((p.name_en||'')+' '+(p.name_hi||''));
 if(isGinger)return [250,500,1000,2000,5000].map(g=>({grams:g,label:g>=1000?(g/1000)+' kg':g+' g',mult:g/Number(p.base_unit_grams||500),discount:g===5000?5:0}));
 return group(p)==='vegetables'?[250,500,1000,2000,5000,10000].map(g=>({grams:g,label:g>=1000?(g/1000)+' kg':g+' g',mult:g/Number(p.base_unit_grams||250),discount:g===10000?10:0})):
 [500,1000,2000,5000].map(g=>({grams:g,label:g>=1000?(g/1000)+' kg':g+' g',mult:g/Number(p.base_unit_grams||500),discount:g===5000?5:0}));
}
function priceFor(p,opt){let raw=Number(p.price||0)*(opt.mult||1);return Math.round(raw*(1-(opt.discount||0)/100)*100)/100}
function keyFor(id,g){return String(id)+'|'+String(g)}
function parseKey(k){let a=String(k).split('|');return {id:a[0],grams:Number(a[1])}}
function stockUsed(p,grams,qty){return isPiece(p)?qty:qty*grams/1000}
const vegetablePriority=[/potato|आलू/i,/onion|प्याज|प्याज़/i,/tomato|टमाटर/i,/green chilli|green chili|हरी मिर्च|hari mirch/i,/ginger|अदरक/i,/coriander|हरा धनिया|धनिया/i];
function vegetableRank(p){let s=(p.name_en||'')+' '+(p.name_hi||'');let i=vegetablePriority.findIndex(rx=>rx.test(s));return i<0?vegetablePriority.length:i}
function visible(){
 let q=($('#search').value||$('#desktopSearch').value||'').trim().toLowerCase(),sort=$('#sort').value,stock=$('#availability').value;
 let a=products.filter(p=>(active==='all'||group(p)===active)&&(`${p.name_hi} ${p.name_en||''}`).toLowerCase().includes(q)&&(stock!=='available'||Number(p.stock)>0));
 if(active==='all'){
   const allRank=p=>{
     const g=group(p);
     if(g==='vegetables'||g==='herbs'||g==='cut') return 0;
     if(g==='fruits') return 1;
     if(g==='exotics') return 2;
     return 3;
   };
   a.sort((x,y)=>{
     const d=allRank(x)-allRank(y);
     if(d!==0)return d;
     const rx=vegetableRank(x),ry=vegetableRank(y);
     if(allRank(x)===0 && rx!==ry)return rx-ry;
     return 0;
   });
   return a;
 }
 if(active==='vegetables'){
   a.sort((x,y)=>vegetableRank(x)-vegetableRank(y));
   let priority=a.filter(p=>vegetableRank(p)<vegetablePriority.length),rest=a.filter(p=>vegetableRank(p)===vegetablePriority.length);
   if(sort==='name')rest.sort((x,y)=>(x.name_en||'').localeCompare(y.name_en||''));
   if(sort==='price-low')rest.sort((x,y)=>(x.price??1e12)-(y.price??1e12));
   if(sort==='price-high')rest.sort((x,y)=>(y.price??-1)-(x.price??-1));
   return [...priority,...rest];
 }
 if(sort==='name')a.sort((x,y)=>(x.name_en||'').localeCompare(y.name_en||''));
 if(sort==='price-low')a.sort((x,y)=>(x.price??1e12)-(y.price??1e12));
 if(sort==='price-high')a.sort((x,y)=>(y.price??-1)-(x.price??-1));
 return a;
}
function draw(){let a=visible();$('#categoryTitle').textContent=categories[active].title;$('#categoryKicker').textContent=categories[active].kicker;$('#resultCount').textContent=a.length+' items';$('#products').innerHTML=a.map(p=>{let opts=packOptions(p),unitPrice=p.price==null?null:Number(p.price);return `<article class="product"><div class="product-photo">${p.image_url?`<img loading="lazy" src="${esc(p.image_url)}" alt="${esc(p.name_en||p.name_hi)}">`:`<span class="placeholder">${emoji(p)}</span>`}</div><h3>${esc(p.name_en||p.name_hi)}${p.name_en&&p.name_hi?` <span style="color:#aeb5b0;font-weight:400">(${esc(p.name_hi)})</span>`:''}</h3><div class="meta">${Number(p.stock)>0?'● In stock':'Currently unavailable'}</div><div class="pack-options">${opts.map(o=>{let pr=unitPrice==null?null:priceFor(p,o);let used=isPiece(p)?1:o.grams/1000;let available=Number(p.stock)>=used;return `<button class="pack-option" data-add="${esc(p.id)}" data-grams="${o.grams}" ${pr==null||!available?'disabled':''}><b>${o.label}</b><span>${pr==null?'Price soon':'₹'+pr.toFixed(2)}</span>${o.discount?`<small>${o.discount}% OFF</small>`:''}</button>`}).join('')}</div></article>`}).join('')||'<p class="message">इस category में अभी कोई product नहीं है। Admin Panel से सामान जोड़ सकते हैं।</p>';$('#message').textContent='';cartDraw()}
function feeBreakdown(itemsSubtotal, at = new Date()) {
 const serviceCharge=itemsSubtotal<=250?30:itemsSubtotal<=499?15:0;
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(at);
 const hour=Number(parts.find(x=>x.type==='hour').value),minute=Number(parts.find(x=>x.type==='minute').value),minutes=hour*60+minute;
 const nightFee=(minutes>=23*60||minutes<6*60)?30:0;
 return {itemsSubtotal,serviceCharge,nightFee,grandTotal:itemsSubtotal+serviceCharge+nightFee};
}
function lineDetails(k,n){let {id,grams}=parseKey(k),p=products.find(x=>String(x.id)===id);if(!p)return null;let opt=packOptions(p).find(o=>o.grams===grams)||packOptions(p)[0];return {p,opt,price:priceFor(p,opt),n,used:stockUsed(p,grams,n)}}
function cartDraw(){
 let count=[...cart.values()].reduce((a,b)=>a+b,0);$('#cartCount').textContent=count;
 $('#cartItems').innerHTML=[...cart].map(([k,n])=>{let d=lineDetails(k,n);return d?`<div class="cart-line"><span>${esc(d.p.name_hi||d.p.name_en)} · ${esc(d.opt.label)} × ${n}<br><small>₹${(d.price*n).toFixed(2)}</small></span><span class="cart-line-actions"><button type="button" data-minus="${esc(k)}" aria-label="Decrease quantity">−</button> <b>${n}</b> <button type="button" data-plus="${esc(k)}" aria-label="Increase quantity">+</button><button type="button" class="cart-remove" data-remove="${esc(k)}">हटाएँ</button></span></div>`:''}).join('')||'Your cart is empty.';
 let total=[...cart].reduce((s,[k,n])=>s+(lineDetails(k,n)?.price||0)*n,0);$('#total').textContent='₹'+total.toFixed(2);
 const fees=feeBreakdown(total),breakdown=$('#feeBreakdown');if(breakdown)breakdown.innerHTML=`<div class="fee-row"><span>Service Charge</span><b>${fees.serviceCharge?'₹'+fees.serviceCharge:'FREE'}</b></div><div class="fee-row"><span>Late Night Convenience Fee</span><b>${fees.nightFee?'₹'+fees.nightFee:'₹0'}</b></div><div class="fee-row fee-grand"><span>Grand Total</span><b>₹${fees.grandTotal.toFixed(2)}</b></div>`;
}
function openCart(v){$('#cartPanel').classList.toggle('open',v);$('#shade').classList.toggle('open',v)}
document.querySelectorAll('.cat').forEach(b=>b.onclick=()=>{active=b.dataset.cat;document.querySelectorAll('.cat').forEach(x=>x.classList.toggle('active',x===b));draw()});
$('#search').oninput=()=>{$('#desktopSearch').value=$('#search').value;draw()};$('#desktopSearch').oninput=()=>{$('#search').value=$('#desktopSearch').value;draw()};$('#sort').onchange=draw;$('#availability').onchange=draw;
$('#products').onclick=e=>{let id=e.target.closest('[data-add]')?.dataset.add;if(!id)return;let btn=e.target.closest('[data-add]'),p=products.find(x=>String(x.id)===String(id)),grams=Number(btn.dataset.grams),opt=packOptions(p).find(o=>o.grams===grams);if(!p||!opt)return;let k=keyFor(id,grams),next=(cart.get(k)||0)+1,used=stockUsed(p,grams,next);if(used>Number(p.stock))return alert('इस पैक का पर्याप्त स्टॉक उपलब्ध नहीं है।');cart.set(k,next);cartDraw()};
$('#cartItems').onclick=e=>{let remove=e.target.closest('[data-remove]')?.dataset.remove;if(remove){cart.delete(remove);cartDraw();return}let k=e.target.closest('[data-plus],[data-minus]')?.dataset.plus||e.target.closest('[data-plus],[data-minus]')?.dataset.minus;if(!k)return;let d=lineDetails(k,cart.get(k)||0);if(!d)return;let n=(cart.get(k)||0)+(e.target.closest('[data-plus]')?1:-1);if(n<=0)cart.delete(k);else if(stockUsed(d.p,d.opt.grams,n)<=Number(d.p.stock))cart.set(k,n);else return alert('इस पैक का पर्याप्त स्टॉक उपलब्ध नहीं है।');cartDraw()};
$('#cartOpen').onclick=()=>openCart(true);$('#cartClose').onclick=()=>openCart(false);$('#shade').onclick=()=>openCart(false);
async function loadPaymentSettings(){if(!db)return;const r=await db.from('store_settings').select('cod_enabled').eq('id',1).single();if(!r.error)codEnabled=r.data.cod_enabled!==false;const cod=document.querySelector('input[name=payment_method][value=cod]');if(cod){cod.disabled=!codEnabled;const label=cod.closest('label');if(label)label.hidden=!codEnabled;}const upi=document.querySelector('input[name=payment_method][value=upi]');if(!codEnabled&&cod?.checked&&upi){upi.checked=true;$('#upiPaymentBox').hidden=false;}if(!codEnabled){const legend=document.querySelector('.payment-choice legend');if(legend)legend.textContent='Payment Method / भुगतान का तरीका (COD अभी उपलब्ध नहीं है)';}}
$('#checkoutForm').onsubmit=async e=>{
 e.preventDefault();if(!db)return alert('Supabase config.js सेट नहीं है।');if(!cart.size)return alert('Cart खाली है।');await loadPaymentSettings();
 let f=new FormData(e.target),items=[...cart].map(([k,quantity])=>{let {id,grams}=parseKey(k);return {product_id:id,quantity,pack_grams:grams}});
 let method=f.get('payment_method')||'upi';if(method==='cod'&&!codEnabled)return alert('अभी Cash on Delivery उपलब्ध नहीं है। कृपया UPI चुनें।');
 let paymentNote=method==='upi'?'[PAYMENT: UPI | STATUS: PENDING VERIFICATION]':'[PAYMENT: CASH ON DELIVERY]',customerNotes=String(f.get('notes')||'').trim(),combinedNotes=[paymentNote,customerNotes].filter(Boolean).join('\n');
 let total=[...cart].reduce((s,[k,n])=>s+(lineDetails(k,n)?.price||0)*n,0),fees=feeBreakdown(total);
 let orderLines=[...cart].map(([k,n])=>{let d=lineDetails(k,n);return d?`- ${d.p.name_hi||d.p.name_en} (${d.p.name_en||''}) | ${d.opt.label} x ${n} = Rs. ${(d.price*n).toFixed(2)}`:''}).filter(Boolean);
 const waTab=window.open('about:blank','_blank');
 let {data,error}=await db.rpc('place_order',{p_customer_name:f.get('name'),p_customer_phone:f.get('phone'),p_delivery_address:f.get('address'),p_notes:combinedNotes,p_items:items});
 if(error){if(waTab)waTab.close();return alert('Order नहीं हुआ: '+error.message);}
 const orderNo=data?.order_number||'';
 const itemsSubtotal=Number(data?.items_subtotal??fees.itemsSubtotal);
 const serviceCharge=Number(data?.service_charge??fees.serviceCharge);
 const nightFee=Number(data?.night_fee??fees.nightFee);
 const grandTotal=Number(data?.grand_total??fees.grandTotal);
 const waMessage=[
   'NEW ORDER - Radha Fruit & Vegetables',
   'Order No: '+orderNo,
   'Customer: '+String(f.get('name')||''),
   'Phone: '+String(f.get('phone')||''),
   'Delivery Address: '+String(f.get('address')||''),
   '',
   'ORDER ITEMS:',
   ...orderLines,
   '',
   'Items Subtotal: Rs. '+itemsSubtotal.toFixed(2),
   'Service Charge: Rs. '+serviceCharge.toFixed(2),
   'Night Fee: Rs. '+nightFee.toFixed(2),
   'Grand Total: Rs. '+grandTotal.toFixed(2),
   'Payment: '+(method==='upi'?'UPI (verification pending)':'Cash on Delivery'),
   'Customer Notes: '+customerNotes
 ].join('\n');
 const waUrl='https://wa.me/918733042025?text='+encodeURIComponent(waMessage);
 if(waTab){waTab.location.href=waUrl;}
 else{alert('Order सफल! Order #'+orderNo+'\nWhatsApp अपने आप नहीं खुला। कृपया WhatsApp पर 8733042025 खोलें।');}
 alert('Order सफल! Order #'+orderNo+'\nWhatsApp खुलेगा। पूरी जानकारी भेजने के लिए Send दबाएँ।');
 cart.clear();cartDraw();e.target.reset();$('#upiPaymentBox').hidden=true;openCart(false);load();
};
document.querySelectorAll('input[name="payment_method"]').forEach(r=>r.addEventListener('change',()=>{$('#upiPaymentBox').hidden=document.querySelector('input[name="payment_method"]:checked').value!=='upi'}));
const copyUpi=$('#copyUpiId');if(copyUpi)copyUpi.onclick=async()=>{try{await navigator.clipboard.writeText('8733042025@kotakbank');copyUpi.textContent='Copied!';}catch(_){alert('UPI ID: 8733042025@kotakbank')}};
async function load(){if(!db){$('#message').textContent='config.js में Supabase URL और Publishable Key जाँचें।';return}let {data,error}=await db.from('products').select('*').eq('is_active',true).order('name_hi');if(error){$('#message').textContent=error.message;return}products=data||[];draw()}
$('#year').textContent=new Date().getFullYear();loadPaymentSettings();load();
