// ═══════════════════════════════════════════════════════
//  near_store — app.js  (corrected + store account)
// ═══════════════════════════════════════════════════════

const API = '/api';

// ─── Auth helpers ───────────────────────────────────────

function getToken() {
  return localStorage.getItem('token');
}

function authHeaders() {
  const t = getToken();
  return {
    'Content-Type': 'application/json',
    ...(t && { 'Authorization': 'Bearer ' + t }),
  };
}

// Generic API fetch with JWT + 401 handling
async function apiFetch(url, options = {}) {
  let res;
  try {
    res = await fetch(url, { headers: authHeaders(), ...options });
  } catch {
    showFormError('Network error');
    return null;
  }

  if (res.status === 401) {
    // JWT invalid/expired → log out and go to login PAGE
    localStorage.clear();
    window.location.href = '/login/';
    return null;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return data;
}

function showToast(msg) {
  let t = document.getElementById('__toast');
  if (!t) {
    t = document.createElement('div');
    t.id = '__toast';
    t.style.cssText =
      'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);' +
      'background:#333;color:#fff;padding:10px 22px;border-radius:20px;font-size:14px;' +
      'z-index:9999;opacity:0;transition:opacity .3s;pointer-events:none;';
    document.body.appendChild(t);
  }
  t.textContent = msg;
  t.style.opacity = '1';
  setTimeout(() => { t.style.opacity = '0'; }, 2200);
}

// ─── Navigation (pages, not APIs) ───────────────────────

function goToHome()        { window.location.href = '/api/home/'; }
function goToCart()        { window.location.href = '/api/cart-page/'; }
function goToAccount()     { window.location.href = '/api/account/'; }
function goToReorder()     { window.location.href = '/api/reorder-page/'; }
function goToItems()       { window.location.href = '/api/home/'; }
function goToOrders()      { window.location.href = '/api/store/orders-page/'; }
function goToStockAlerts() { window.location.href = '/api/store/stock-page/'; }

function logout() {
  localStorage.clear();
  window.location.href = '/login/';
}

// ─── Auth: login & registration ────────────────────────

async function login() {
  const username = document.getElementById('username')?.value?.trim();
  const password = document.getElementById('password')?.value;
  if (!username || !password) {
    showFormError('Please fill in all fields');
    return;
  }

  const res = await fetch(`${API}/login/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    showFormError('Server error');
    return;
  }

  if (data.token) {
    localStorage.setItem('token',    data.token);
    localStorage.setItem('user_id',  data.user_id);
    localStorage.setItem('username', data.username);
    if (data.store_id) {
      localStorage.setItem('store_id', data.store_id);
    }
    goToHome();
  } else {
    showFormError(data.error || 'Login failed');
  }
}

async function registerCustomer() {
  const username = document.getElementById('reg_username')?.value?.trim();
  const password = document.getElementById('reg_password')?.value;
  const confirm  = document.getElementById('reg_confirm')?.value;
  const phone    = document.getElementById('reg_phone')?.value?.trim();
  const address  = document.getElementById('reg_address')?.value?.trim();

  if (!username || !password) {
    showFormError('Username and password are required');
    return;
  }
  if (password !== confirm) {
    showFormError('Passwords do not match');
    return;
  }

  const res = await fetch(`${API}/register/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, phone, address }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    showFormError('Server error');
    return;
  }

  if (data.token) {
    localStorage.setItem('token', data.token);
    goToHome();
  } else {
    showFormError(data.error || 'Registration failed');
  }
}

// Used by login.html to show error text
function showFormError(msg) {
  const el = document.getElementById('errorMsg');
  if (el) {
    el.textContent = msg;
    el.style.display = 'block';
    setTimeout(() => { el.style.display = 'none'; }, 4000);
  } else {
    alert(msg);
  }
}

// ─── Customer: Homepage (add to cart) ───────────────────

async function addToCart(productId) {
  const token = getToken();
  if (!token) {
    window.location.href = '/login/';
    return;
  }

  try {
    const res = await fetch('/api/cart/add/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        product_id: productId,
        quantity: 1,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to add to cart');
    }

    showToast('Item added to cart');
  } catch (err) {
    console.error(err);
    alert(err.message);
  }
}

// ─── Customer: Cart ─────────────────────────────────────

async function loadCart() {
  const data = await apiFetch(`${API}/cart/`);
  if (!data) return;

  const container = document.getElementById('cartContainer');
  if (!container) return;

  if (!data.items || data.items.length === 0) {
    container.innerHTML =
      '<p style="text-align:center;color:#888;padding:16px;">Your cart is empty</p>';
    const sub = document.getElementById('subtotal');
    const dis = document.getElementById('discount');
    const tot = document.getElementById('total');
    if (sub) sub.innerText = 'Subtotal: ₹0';
    if (dis) dis.innerText = 'Discount: ₹0';
    if (tot) tot.innerText = 'Total: ₹0';
    return;
  }

  container.innerHTML = data.items.map(item => `
    <div class="flex" style="justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #f0f0f0;">
      <div>
        <strong>${item.name}</strong>
        <div style="font-size:13px;color:#888;">₹${item.price} each</div>
      </div>
      <div class="flex" style="align-items:center;gap:8px;">
        <button class="btn btn-secondary" style="padding:4px 12px;font-size:16px;" onclick="updateQty(${item.id}, -1)">−</button>
        <span style="min-width:20px;text-align:center;">${item.quantity}</span>
        <button class="btn btn-secondary" style="padding:4px 12px;font-size:16px;" onclick="updateQty(${item.id}, 1)">+</button>
      </div>
    </div>
  `).join('');

  const sub = document.getElementById('subtotal');
  const dis = document.getElementById('discount');
  const tot = document.getElementById('total');
  if (sub) sub.innerText = `Subtotal: ₹${data.total}`;
  if (dis) dis.innerText = 'Discount: ₹0';
  if (tot) tot.innerText = `Total: ₹${data.total}`;
}

// Wrapper that matches the onclick in cart.html
function updateQty(itemId, change) {
  updateCart(itemId, change);
}

async function updateCart(itemId, change) {
  const token = getToken();
  if (!token) {
    window.location.href = '/login/';
    return;
  }

  const res = await fetch('/api/cart/update/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ item_id: itemId, change }),
  });

  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    showFormError((data && data.error) || 'Failed to update cart');
    return;
  }

  // Reload cart to reflect new quantities
  loadCart();
}

// ─── Customer: Orders / Reorder ─────────────────────────

async function loadOrders() {
  const data = await apiFetch(`${API}/orders/`);
  if (!data) return;

  const container = document.getElementById('ordersContainer');
  if (!container) return;

  if (!data.length) {
    container.innerHTML =
      '<div class="card"><p style="text-align:center;color:#888;">No orders yet</p></div>';
    return;
  }

  container.innerHTML = data.map(order => `
    <div class="card">
      <div class="flex" style="justify-content:space-between;margin-bottom:6px;">
        <strong>Order #${order.order_id}</strong>
        <span class="badge badge-${statusBadge(order.status)}">${order.status}</span>
      </div>
      <div style="font-size:13px;color:#666;margin-bottom:6px;">${order.store} · ${order.date}</div>
      <div style="font-size:13px;margin-bottom:10px;">
        ${order.items.map(i => `${i.name} ×${i.quantity}`).join(', ')}
      </div>
      <div class="flex" style="justify-content:space-between;align-items:center;">
        <strong>₹${order.total}</strong>
        <button class="btn btn-primary" onclick="reorderItems(${order.order_id})">Reorder</button>
      </div>
    </div>
  `).join('');
}

async function reorderItems(orderId) {
  const data = await apiFetch(`${API}/reorder/`, {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId }),
  });
  if (data) {
    showToast('Reordered! ✓');
    setTimeout(goToCart, 1200);
  }
}

function statusBadge(status) {
  if (status === 'Delivered') return 'success';
  if (status === 'Cancelled' || status === 'Rejected') return 'danger';
  return 'warning';
}

// ─── Customer: Account ──────────────────────────────────

async function loadUserDetails() {
  const data = await apiFetch(`${API}/profile/`);
  if (!data) return;

  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val || '—';
  };
  set('name',    data.name);
  set('phone',   data.phone);
  set('email',   data.email);
  set('address', data.address);
}

function editDetails() {
  alert('Edit details — coming soon');
}

// ─── Store: Dashboard ───────────────────────────────────

async function loadStoreDashboard() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) return;

  const data = await apiFetch(`${API}/store/dashboard/${storeId}/`);
  if (!data || data.error) {
    const el = document.getElementById('storeName');
    if (el) el.innerText = (data && data.error) || 'Error loading';
    return;
  }

  const nameEl = document.getElementById('storeName');
  if (nameEl) nameEl.innerText = data.store || 'My Store';

  const container = document.getElementById('productContainer');
  const emptyMsg  = document.getElementById('emptyMsg');
  if (!container) return;

  if (!data.products || data.products.length === 0) {
    if (emptyMsg) emptyMsg.style.display = 'block';
    container.innerHTML = '';
    return;
  }

  if (emptyMsg) emptyMsg.style.display = 'none';
  container.innerHTML = data.products.map(p => `
    <div class="card center" style="flex-direction:column;gap:6px;">
      <strong>${p.name}</strong>
      <div style="font-size:13px;color:#555;">₹${p.price} · Stock: ${p.quantity}</div>
      <div class="flex" style="gap:6px;margin-top:6px;">
        <button class="btn btn-secondary" onclick="editProduct(${p.id}, ${p.price}, ${p.quantity})">Edit</button>
        <button class="btn btn-danger"    onclick="deleteProduct(${p.id})">Delete</button>
      </div>
    </div>
  `).join('');
}

function openAddProduct() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) return;

  const name     = prompt('Product name:');           if (!name) return;
  const price    = prompt('Price (₹):');              if (!price) return;
  const quantity = prompt('Quantity in stock:');      if (!quantity) return;

  apiFetch(`${API}/store/add-product/`, {
    method: 'POST',
    body: JSON.stringify({ store_id: storeId, name, price, quantity }),
  }).then(() => {
    showToast('Product added ✓');
    loadStoreDashboard();
  });
}

function editProduct(id, currentPrice, currentQty) {
  const price    = prompt('New price:', currentPrice);
  if (price === null) return;
  const quantity = prompt('New quantity:', currentQty);
  if (quantity === null) return;

  apiFetch(`${API}/store/update-product/${id}/`, {
    method: 'POST',
    body: JSON.stringify({ price, quantity }),
  }).then(() => {
    showToast('Updated ✓');
    loadStoreDashboard();
  });
}

function deleteProduct(id) {
  if (!confirm('Delete this product?')) return;

  apiFetch(`${API}/store/delete-product/${id}/`, {
    method: 'DELETE',
  }).then(() => {
    showToast('Deleted');
    loadStoreDashboard();
  });
}

// ─── Store: Orders ──────────────────────────────────────

async function loadStoreOrders() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) return;

  const data = await apiFetch(`${API}/store/orders/${storeId}/`);
  if (!data) return;

  const container = document.getElementById('ordersContainer');
  if (!container) return;

  if (!data.length) {
    container.innerHTML =
      '<div class="card"><p style="text-align:center;color:#888;">No pending orders</p></div>';
    return;
  }

  container.innerHTML = data.map(order => `
    <div class="card">
      <div class="flex" style="justify-content:space-between;margin-bottom:6px;">
        <strong>Order #${order.order_id}</strong>
        <span style="font-size:12px;color:#888;">${order.date}</span>
      </div>
      <div style="font-size:13px;margin-bottom:10px;">
        ${order.items.map(i => `
          <div class="flex" style="justify-content:space-between;">
            <span>${i.name} ×${i.quantity}</span><span>₹${i.price * i.quantity}</span>
          </div>`).join('')}
      </div>
      <div class="flex" style="justify-content:space-between;align-items:center;">
        <strong>Total: ₹${order.total}</strong>
        <div class="flex" style="gap:8px;">
          <button class="btn btn-secondary" onclick="updateOrder(${order.order_id}, 'Rejected')">Reject</button>
          <button class="btn btn-primary"   onclick="updateOrder(${order.order_id}, 'Accepted')">Accept</button>
        </div>
      </div>
    </div>
  `).join('');
}

async function updateOrder(orderId, status) {
  await apiFetch(`${API}/store/update-order/`, {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId, status }),
  });
  showToast(`Order ${status} ✓`);
  loadStoreOrders();
}

// ─── Store: Stock alerts ────────────────────────────────

async function loadStockAlerts() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) return;

  const data = await apiFetch(`${API}/store/stock-data/${storeId}/`);
  if (!data) return;

  const lowEl  = document.getElementById('lowStock');
  const highEl = document.getElementById('highDemand');

  if (lowEl) {
    lowEl.innerHTML = data.low_stock.length
      ? data.low_stock.map(item => `
          <div class="card center" style="flex-direction:column;border-left:3px solid #ef4444;">
            <strong>${item.name}</strong>
            <span class="badge badge-danger" style="margin-top:4px;">Qty: ${item.quantity}</span>
          </div>`).join('')
      : '<p style="text-align:center;color:#888;">All good — no low stock!</p>';
  }

  if (highEl) {
    highEl.innerHTML = data.high_demand.length
      ? data.high_demand.map(item => `
          <div class="card center" style="flex-direction:column;border-left:3px solid #22c55e;">
            <strong>${item.name}</strong>
            <span class="badge badge-success" style="margin-top:4px;">Qty: ${item.quantity}</span>
          </div>`).join('')
      : '<p style="text-align:center;color:#888;">No high-demand items</p>';
  }
}

// ─── Store: Account ─────────────────────────────────────

// Load current store details into the account page
async function loadStoreAccount() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) return;

  const data = await apiFetch(`${API}/store/dashboard/${storeId}/`);
  if (!data || data.error) {
    const nameEl = document.getElementById('storeName');
    if (nameEl) nameEl.innerText = (data && data.error) || 'Error loading store';
    return;
  }

  const set = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.innerText = val || '–';
  };

  set('storeName',    data.store);
  set('ownerName',    data.owner_name);
  set('storePhone',   data.phone);
  set('storeEmail',   data.email);
  set('storeAddress', data.address);
}

// Edit and save store account details
async function editStoreDetails() {
  const storeId = localStorage.getItem('store_id');
  if (!storeId) {
    alert('No store linked to this login');
    return;
  }

  const currentName    = document.getElementById('storeName')?.innerText || '';
  const currentOwner   = document.getElementById('ownerName')?.innerText || '';
  const currentPhone   = document.getElementById('storePhone')?.innerText || '';
  const currentEmail   = document.getElementById('storeEmail')?.innerText || '';
  const currentAddress = document.getElementById('storeAddress')?.innerText || '';

  const name    = prompt('Store name:', currentName);
  if (name === null) return;
  const owner   = prompt('Owner name:', currentOwner);
  if (owner === null) return;
  const phone   = prompt('Phone:', currentPhone);
  if (phone === null) return;
  const email   = prompt('Email:', currentEmail);
  if (email === null) return;
  const address = prompt('Address:', currentAddress);
  if (address === null) return;

  const data = await apiFetch(`${API}/store/account/${storeId}/`, {
    method: 'POST',
    body: JSON.stringify({ name, owner_name: owner, phone, email, address }),
  });

  if (data && !data.error) {
    showToast('Store updated ✓');
    loadStoreAccount();
  } else {
    alert(data?.error || 'Update failed');
  }
}

// ─── Login page tab switching ───────────────────────────

document.addEventListener('DOMContentLoaded', function () {
  const ids = [
    'customerTab', 'storeTab',
    'customerLogin', 'storeLogin',
    'customerRegister', 'storeRegister',
    'showCustomerRegister', 'showStoreRegister',
    'backToCustomerLogin', 'backToStoreLogin',
  ];
  const el = {};
  ids.forEach(id => { el[id] = document.getElementById(id); });

  // If not on login page, skip
  if (!el.customerTab || !el.storeTab) return;

  function activateTab(active, inactive) {
    active.classList.add('active');
    inactive.classList.remove('active');
  }

  el.customerTab.onclick = () => {
    activateTab(el.customerTab, el.storeTab);
    show(el.customerLogin);
    hide(el.storeLogin, el.customerRegister, el.storeRegister);
  };
  el.storeTab.onclick = () => {
    activateTab(el.storeTab, el.customerTab);
    show(el.storeLogin);
    hide(el.customerLogin, el.customerRegister, el.storeRegister);
  };
  el.showCustomerRegister?.addEventListener('click', () => {
    show(el.customerRegister);
    hide(el.customerLogin);
  });
  el.showStoreRegister?.addEventListener('click', () => {
    show(el.storeRegister);
    hide(el.storeLogin);
  });
  el.backToCustomerLogin?.addEventListener('click', () => {
    show(el.customerLogin);
    hide(el.customerRegister);
  });
  el.backToStoreLogin?.addEventListener('click', () => {
    show(el.storeLogin);
    hide(el.storeRegister);
  });
});

function show(...els) {
  els.forEach(e => {
    if (e) {
      e.style.display = 'block';
      e.classList.add('visible');
    }
  });
}

function hide(...els) {
  els.forEach(e => {
    if (e) {
      e.style.display = 'none';
      e.classList.remove('visible');
    }
  });
}

// ─── Sidebar toggle (store pages) ───────────────────────

document.addEventListener('DOMContentLoaded', function () {
  const btn     = document.querySelector('.sidebar-toggle');
  const sidebar = document.querySelector('.sidebar');
  if (btn && sidebar) {
    btn.onclick = () => sidebar.classList.toggle('open');
  }
});