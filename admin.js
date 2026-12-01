const c = window.RADHA_CONFIG || {};
const ok = c.url && !c.url.includes('PASTE_') &&
  c.publishableKey && !c.publishableKey.includes('PASTE_');
const db = ok ? supabase.createClient(c.url, c.publishableKey) : null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, x => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[x]));

let ps = [];
let orderAlertChannel = null;
let radhaServiceWorker = null;
let codEnabled = true;

async function loadCodSetting() {
  const msg = $('#codSettingMsg');
  const result = await db.from('store_settings').select('cod_enabled').eq('id', 1).single();
  if (result.error) {
    if (msg) msg.textContent = 'COD setting load नहीं हुई: ' + result.error.message + ' — पहले SQL setup चलाएँ।';
    return;
  }
  codEnabled = result.data.cod_enabled !== false;
  if ($('#codEnabled')) $('#codEnabled').checked = codEnabled;
  if (msg) msg.textContent = codEnabled ? 'COD अभी चालू है।' : 'COD अभी बंद है।';
}

$('#saveCodSetting')?.addEventListener('click', async () => {
  const nextValue = $('#codEnabled').checked;
  const msg = $('#codSettingMsg');
  const result = await db.from('store_settings').update({ cod_enabled: nextValue }).eq('id', 1);
  if (result.error) {
    msg.textContent = 'Save नहीं हुआ: ' + result.error.message;
    return;
  }
  codEnabled = nextValue;
  msg.textContent = codEnabled ? 'COD चालू कर दिया गया है।' : 'COD बंद कर दिया गया है।';
});

async function registerRadhaServiceWorker() {
  if (!('serviceWorker' in navigator)) throw new Error('इस Chrome में Service Worker उपलब्ध नहीं है।');
  radhaServiceWorker = await navigator.serviceWorker.register('./sw.js');
  await navigator.serviceWorker.ready;
  return radhaServiceWorker;
}

async function check() {
  if (!db) {
    $('#loginMsg').textContent = 'config.js configure करें';
    return;
  }
  const { data: { session } } = await db.auth.getSession();
  if (!session) return;

  const profile = await db.from('profiles')
    .select('role').eq('id', session.user.id).single();

  if (profile.error || profile.data?.role !== 'admin') {
    await db.auth.signOut();
    $('#loginMsg').textContent = 'इस यूज़र को Admin अधिकार नहीं हैं';
    return;
  }

  $('#login').hidden = true;
  $('#dash').hidden = false;
  await loadCodSetting();
  await orders();
  await products();
  startOrderAlerts();
}

$('#loginForm').onsubmit = async e => {
  e.preventDefault();
  if (!db) {
    $('#loginMsg').textContent = 'config.js configure करें';
    return;
  }
  const f = new FormData(e.target);
  const result = await db.auth.signInWithPassword({
    email: f.get('email'),
    password: f.get('password')
  });
  if (result.error) $('#loginMsg').textContent = result.error.message;
  else await check();
};

$('#logout').onclick = async () => {
  if (orderAlertChannel && db) {
    await db.removeChannel(orderAlertChannel);
    orderAlertChannel = null;
  }
  await db.auth.signOut();
  location.reload();
};

async function products() {
  const result = await db.from('products').select('*').order('name_hi');
  if (result.error) {
    $('#adminProducts').textContent = result.error.message;
    return;
  }
  ps = result.data || [];
  $('#adminProducts').innerHTML = ps.map(p => `
    <div>
      <b>${esc(p.name_hi)}</b> · ₹${p.price ?? '—'} / ${p.selling_type === 'piece' ? '1 piece' : (p.category === 'vegetables' ? '250 g' : '500 g')}
      · Stock ${esc(p.stock)} ${p.selling_type === 'piece' ? 'pcs' : 'kg'} · ${p.is_active ? 'Visible' : 'Hidden'}
      <button data-edit="${p.id}">Edit</button>
      <button data-toggle="${p.id}">${p.is_active ? 'Hide' : 'Show'}</button>
      <button data-delete="${p.id}">Delete</button>
    </div>
  `).join('');
}

$('#adminProducts').onclick = async e => {
  const id = e.target.dataset.edit || e.target.dataset.toggle || e.target.dataset.delete;
  const product = ps.find(p => String(p.id) === String(id));
  if (!id || !product) return;

  if (e.target.dataset.edit) {
    const f = $('#productForm');
    ['id', 'name_hi', 'name_en', 'category', 'price', 'unit', 'stock', 'selling_type']
      .forEach(k => f.elements[k].value = product[k] ?? '');
    f.elements.selling_type.value = product.selling_type || 'weight';
    f.elements.is_active.checked = product.is_active;
    return;
  }

  if (e.target.dataset.toggle) {
    const result = await db.from('products')
      .update({ is_active: !product.is_active }).eq('id', id);
    if (result.error) return alert(result.error.message);
    await products();
  }

  if (e.target.dataset.delete && confirm('Delete करें?')) {
    const result = await db.from('products').delete().eq('id', id);
    if (result.error) return alert(result.error.message);
    await products();
  }
};

$('#productForm').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const id = f.get('id');
  const row = {
    name_hi: f.get('name_hi'),
    name_en: f.get('name_en'),
    category: f.get('category'),
    price: f.get('price') === '' ? null : Number(f.get('price')),
    unit: f.get('selling_type') === 'piece' ? 'piece' : 'kg',
    selling_type: f.get('selling_type') || 'weight',
    base_unit_grams: f.get('selling_type') === 'piece' ? 1 : (f.get('category') === 'vegetables' ? 250 : 500),
    stock: Number(f.get('stock')),
    is_active: f.has('is_active')
  };

  const file = f.get('image');
  if (file?.size) {
    const path = Date.now() + '-' + file.name.replace(/[^a-z0-9._-]/gi, '_');
    const upload = await db.storage.from('product-images').upload(path, file);
    if (upload.error) return alert(upload.error.message);
    row.image_url = db.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  }

  const result = id
    ? await db.from('products').update(row).eq('id', id)
    : await db.from('products').insert(row);

  if (result.error) return alert(result.error.message);
  e.target.reset();
  await products();
};

async function orders() {
  const result = await db.from('orders')
    .select('*,order_items(*)')
    .order('created_at', { ascending: false });

  if (result.error) {
    $('#adminOrders').textContent = result.error.message;
    return;
  }

  const list = result.data || [];
  $('#adminOrders').innerHTML = list.map(o => `
    <article class="order-card">
      <b>Order #${esc(o.order_number)}</b> · ${esc(o.customer_name)} · ${esc(o.customer_phone)}
      <p>${esc(o.delivery_address)}</p>
      ${o.notes ? `<p><b>Payment / Notes:</b> ${esc(o.notes).replace(/\n/g, '<br>')}</p>` : ''}
      <ul>${(o.order_items || []).map(i => `
        <li>${esc(i.product_name_hi)} × ${esc(i.quantity)} ${i.pack_grams ? (i.pack_grams >= 1000 ? (i.pack_grams/1000)+' kg' : i.pack_grams+' g') : esc(i.unit)} — ₹${esc(i.line_total)}</li>
      `).join('')}</ul>
      <p>Items: ₹${esc(o.items_subtotal ?? o.subtotal)} · Service: ₹${esc(o.service_charge ?? 0)} · Night: ₹${esc(o.night_fee ?? 0)}</p>
      <b>Grand Total ₹${esc(o.subtotal)}</b>
      <select data-status="${o.id}">
        ${['pending','confirmed','preparing','out_for_delivery','delivered','cancelled']
          .map(s => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`).join('')}
      </select>
    </article>
  `).join('') || 'अभी कोई ऑर्डर नहीं';
}

$('#adminOrders').onchange = async e => {
  const id = e.target.dataset.status;
  if (!id) return;
  const result = await db.from('orders')
    .update({ status: e.target.value }).eq('id', id);
  if (result.error) alert(result.error.message);
};

$('#enableNotifications').onclick = async () => {
  const msg = $('#notificationMsg');
  if (!('Notification' in window)) {
    msg.textContent = 'इस browser में notifications उपलब्ध नहीं हैं।';
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      msg.textContent = 'Permission नहीं मिली। Chrome Site Settings में Notifications को Allow करें।';
      return;
    }
    await registerRadhaServiceWorker();
    msg.textContent = 'Notification अनुमति और Service Worker चालू हैं। Admin Panel खुला रखें।';
  } catch (err) {
    console.error(err);
    msg.textContent = 'Notification setup error: ' + (err.message || err);
  }
};

function startOrderAlerts() {
  if (!db || orderAlertChannel) return;

  $('#notificationMsg').textContent =
    'Live order connection जोड़ा जा रहा है...';

  orderAlertChannel = db.channel('radha-admin-new-orders')
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'orders'
    }, async payload => {
      const order = payload.new || {};
      $('#newOrderAlert').textContent =
        `🔔 नया ऑर्डर आया! Order #${order.order_number ?? ''} · ` +
        `${order.customer_name ?? 'Customer'} · ₹${order.subtotal ?? ''}`;

      await orders();
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          const registration = radhaServiceWorker || await registerRadhaServiceWorker();
          await registration.showNotification('Radha: नया ऑर्डर मिला!', {
            body: `Order #${order.order_number ?? ''} · ${order.customer_name ?? 'Customer'} · ₹${order.subtotal ?? ''}`,
            icon: './favicon.ico',
            tag: `radha-order-${order.id ?? Date.now()}`,
            data: { url: './admin.html' },
            vibrate: [200, 100, 200]
          });
        } catch (err) {
          console.error('Notification error:', err);
          $('#notificationMsg').textContent = 'Notification error: ' + (err.message || err);
        }
      }
    })
    .subscribe(status => {
      const msg = $('#notificationMsg');
      if (status === 'SUBSCRIBED') {
        msg.textContent = 'Live connection चालू है। नया ऑर्डर आते ही ऊपर दिखेगा।';
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        msg.textContent =
          'Live connection नहीं जुड़ा। Supabase में orders Realtime चालू करना होगा।';
        console.error('Supabase Realtime status:', status);
      } else {
        console.log('Supabase Realtime status:', status);
      }
    });
}

window.addEventListener('beforeunload', () => {
  if (orderAlertChannel && db) db.removeChannel(orderAlertChannel);
});

check();
