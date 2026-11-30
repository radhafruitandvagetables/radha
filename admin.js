
const c = window.RADHA_CONFIG || {};
const ok =
  c.url &&
  !c.url.includes('PASTE_') &&
  c.publishableKey &&
  !c.publishableKey.includes('PASTE_');

const db = ok
  ? supabase.createClient(c.url, c.publishableKey)
  : null;

const $ = s => document.querySelector(s);

const esc = s =>
  String(s ?? '').replace(/[&<>"']/g, x => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[x]));

let ps = [];
let orderAlertChannel = null;

// ---------------- ADMIN LOGIN ----------------

async function check() {
  if (!db) {
    $('#loginMsg').textContent = 'config.js configure करें';
    return;
  }

  const { data: { session } } = await db.auth.getSession();

  if (!session) return;

  const r = await db
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  if (r.data?.role !== 'admin') {
    await db.auth.signOut();
    $('#loginMsg').textContent =
      'इस यूज़र को Admin अधिकार नहीं हैं';
    return;
  }

  $('#login').hidden = true;
  $('#dash').hidden = false;

  await products();
  await orders();

  startOrderAlerts();
}

$('#loginForm').onsubmit = async e => {
  e.preventDefault();

  if (!db) {
    $('#loginMsg').textContent = 'config.js configure करें';
    return;
  }

  const f = new FormData(e.target);

  const r = await db.auth.signInWithPassword({
    email: f.get('email'),
    password: f.get('password')
  });

  if (r.error) {
    $('#loginMsg').textContent = r.error.message;
  } else {
    await check();
  }
};

$('#logout').onclick = async () => {
  if (orderAlertChannel && db) {
    await db.removeChannel(orderAlertChannel);
    orderAlertChannel = null;
  }

  await db.auth.signOut();
  location.reload();
};

// ---------------- PRODUCTS ----------------

async function products() {
  const r = await db
    .from('products')
    .select('*')
    .order('name_hi');

  if (r.error) {
    $('#adminProducts').textContent = r.error.message;
    return;
  }

  ps = r.data || [];

  $('#adminProducts').innerHTML = ps.map(p => `
    <div>
      <b>${esc(p.name_hi)}</b>
      · ₹${p.price ?? '—'}
      · ${esc(p.unit || '1 kg')}
      · Stock ${p.stock}
      · ${p.is_active ? 'Visible' : 'Hidden'}

      <button data-edit="${p.id}">Edit</button>
      <button data-toggle="${p.id}">
        ${p.is_active ? 'Hide' : 'Show'}
      </button>
      <button data-delete="${p.id}">Delete</button>
    </div>
  `).join('');
}

$('#adminProducts').onclick = async e => {
  const id =
    e.target.dataset.edit ||
    e.target.dataset.toggle ||
    e.target.dataset.delete;

  const p = ps.find(x => String(x.id) === String(id));

  if (!id || !p) return;

  if (e.target.dataset.edit) {
    const f = $('#productForm');

    ['id', 'name_hi', 'name_en', 'category',
      'price', 'unit', 'stock'].forEach(k => {
      f.elements[k].value = p[k] ?? '';
    });

    f.elements.is_active.checked = p.is_active;
    return;
  }

  if (e.target.dataset.toggle) {
    const r = await db
      .from('products')
      .update({ is_active: !p.is_active })
      .eq('id', id);

    if (r.error) return alert(r.error.message);

    await products();
  }

  if (
    e.target.dataset.delete &&
    confirm('Delete करें?')
  ) {
    const r = await db
      .from('products')
      .delete()
      .eq('id', id);

    if (r.error) return alert(r.error.message);

    await products();
  }
};

// ---------------- SAVE PRODUCT ----------------

$('#productForm').onsubmit = async e => {
  e.preventDefault();

  const f = new FormData(e.target);
  const id = f.get('id');

  const row = {
    name_hi: f.get('name_hi'),
    name_en: f.get('name_en'),
    category: f.get('category'),
    price: f.get('price') === ''
      ? null
      : +f.get('price'),
    unit: (f.get('unit') || '1 kg').trim(),
    stock: +f.get('stock'),
    is_active: f.has('is_active')
  };

  const file = f.get('image');

  if (file?.size) {
    const path =
      Date.now() + '-' +
      file.name.replace(/[^a-z0-9._-]/gi, '_');

    const u = await db.storage
      .from('product-images')
      .upload(path, file);

    if (u.error) return alert(u.error.message);

    row.image_url = db.storage
      .from('product-images')
      .getPublicUrl(path).data.publicUrl;
  }

  const r = id
    ? await db.from('products').update(row).eq('id', id)
    : await db.from('products').insert(row);

  if (r.error) return alert(r.error.message);

  e.target.reset();
  await products();
};

// ---------------- ORDERS ----------------

async function orders() {
  const r = await db
    .from('orders')
    .select('*,order_items(*)')
    .order('created_at', { ascending: false });

  if (r.error) {
    $('#adminOrders').textContent = r.error.message;
    return;
  }

  $('#adminOrders').innerHTML =
    (r.data || []).map(o => `
      <article>
        <b>Order #${esc(o.order_number)}</b>
        · ${esc(o.customer_name)}
        · ${esc(o.customer_phone)}

        <p>${esc(o.delivery_address)}</p>

        <ul>
          ${(o.order_items || []).map(i => `
            <li>
              ${esc(i.product_name_hi)}
              × ${i.quantity}
              ${esc(i.unit)}
              — ₹${i.line_total}
            </li>
          `).join('')}
        </ul>

        <b>Total ₹${o.subtotal}</b>

        <select data-status="${o.id}">
          ${[
            'pending',
            'confirmed',
            'preparing',
            'out_for_delivery',
            'delivered',
            'cancelled'
          ].map(s => `
            <option ${o.status === s ? 'selected' : ''}>
              ${s}
            </option>
          `).join('')}
        </select>
      </article>
    `).join('') || 'अभी कोई ऑर्डर नहीं';
}

$('#adminOrders').onchange = async e => {
  const id = e.target.dataset.status;

  if (!id) return;

  const r = await db
    .from('orders')
    .update({ status: e.target.value })
    .eq('id', id);

  if (r.error) alert(r.error.message);
};

// ---------------- NOTIFICATION BUTTON ----------------

const notificationButton = $('#enableNotifications');
const notificationMsg = $('#notificationMsg');

if (notificationButton) {
  notificationButton.onclick = async () => {
    if (!('Notification' in window)) {
      if (notificationMsg) {
        notificationMsg.textContent =
          'इस Chrome में Notifications supported नहीं हैं।';
      }
      return;
    }

    const permission =
      await Notification.requestPermission();

    if (notificationMsg) {
      notificationMsg.textContent =
        permission === 'granted'
          ? 'Order notifications चालू हैं। Admin Panel खुला रखें।'
          : 'Notification permission नहीं मिली। Chrome Settings में Allow करें।';
    }
  };
}

// ---------------- LIVE ORDER ALERTS ----------------

function startOrderAlerts() {
  if (!db || orderAlertChannel) return;

  orderAlertChannel = db
    .channel('radha-admin-new-orders')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'orders'
      },
      async payload => {
        const o = payload.new || {};

        await orders();

        if (
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          const n = new Notification(
            'Radha: नया ऑर्डर मिला!',
            {
              body:
                `Order #${o.order_number ?? ''} · ` +
                `${o.customer_name ?? 'Customer'} · ` +
                `₹${o.subtotal ?? ''}`,
              icon: './favicon.ico',
              tag: `radha-order-${o.id ?? Date.now()}`
            }
          );

          n.onclick = () => {
            window.focus();
            n.close();
          };
        }
      }
    )
    .subscribe(status => {
      console.log('Order notification status:', status);
    });
}

// ---------------- CLEANUP ----------------

window.addEventListener('beforeunload', () => {
  if (orderAlertChannel && db) {
    db.removeChannel(orderAlertChannel);
  }
});

// ---------------- START ADMIN ----------------

check();
