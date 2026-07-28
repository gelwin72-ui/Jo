/* ================================================================
   FIREBASE & LOCAL STORAGE SETUP
   Products metadata and Settings are stored in Firebase Realtime Database.
   Product Images are stored locally in the browser (localStorage) as base64 URLs.
   The shopping cart stays in browser localStorage per shopper.
================================================================ */
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";
import {
  getDatabase,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  push,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyCXAxF1jEfsD9tlIG_MQFgH5MFsrdfoQco",
  authDomain: "datafom-f6c83.firebaseapp.com",
  projectId: "datafom-f6c83",
  storageBucket: "datafom-f6c83.firebasestorage.app",
  messagingSenderId: "1088943976163",
  appId: "1:1088943976163:web:86dd62f34dd21d5ec31fd6",
  measurementId: "G-YD6CH240GG"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const productsRef = ref(database, "products");
const settingsRef = ref(database, "settings");
const ordersRef = ref(database, "orders");
const categoriesRef = ref(database, "categories");

/* ---------------- Default data ---------------- */
const DEFAULT_PRODUCTS = [
  {name:'Fuji Apples', price:2.99, oldPrice:3.99, unit:'per kg', category:'Fruits & Vegetables', emoji:'🍎', image:'images/Fuji_Apples.png', inStock:true, featured:true},
  {name:'Bananas', price:1.49, oldPrice:null, unit:'per kg', category:'Fruits & Vegetables', emoji:'🍌', image:'images/Bananas.png', inStock:true},
  {name:'Vine Tomatoes', price:2.49, oldPrice:null, unit:'per kg', category:'Fruits & Vegetables', emoji:'🍅', image:'images/Vine_Tomatoes.png', inStock:true},
  {name:'Avocado', price:1.20, oldPrice:1.60, unit:'each', category:'Fruits & Vegetables', emoji:'🥑', image:'images/Avocado.png', inStock:true},
  {name:'Whole Milk', price:1.79, oldPrice:null, unit:'1L bottle', category:'Dairy & Eggs', emoji:'🥛', image:'images/Whole_Milk.png', inStock:true, featured:true},
  {name:'Free Range Eggs', price:3.49, oldPrice:null, unit:'pack of 12', category:'Dairy & Eggs', emoji:'🥚', image:'images/Free_Range_Eggs.png', inStock:true},
  {name:'Cheddar Cheese', price:4.29, oldPrice:5.00, unit:'250g block', category:'Dairy & Eggs', emoji:'🧀', image:'images/Cheddar_Cheese.png', inStock:true},
  {name:'Greek Yogurt', price:2.10, oldPrice:null, unit:'500g tub', category:'Dairy & Eggs', emoji:'🥣', image:'images/Greek_Yogurt.png', inStock:true},
  {name:'Sourdough Loaf', price:3.20, oldPrice:null, unit:'each', category:'Bakery', emoji:'🍞', image:'images/Sourdough_Loaf.png', inStock:true, featured:true},
  {name:'Croissants', price:3.99, oldPrice:null, unit:'pack of 4', category:'Bakery', emoji:'🥐', image:'images/Croissants.png', inStock:true},
  {name:'Chicken Breast', price:6.99, oldPrice:8.49, unit:'per kg', category:'Meat & Fish', emoji:'🍗', image:'images/Chicken_Breast.png', inStock:true, featured:true},
  {name:'Atlantic Salmon', price:9.99, oldPrice:null, unit:'per kg', category:'Meat & Fish', emoji:'🐟', image:'images/Atlantic_Salmon.png', inStock:false},
  {name:'Basmati Rice', price:5.49, oldPrice:null, unit:'2kg bag', category:'Pantry', emoji:'🍚', image:'images/Basmati_Rice.png', inStock:true},
  {name:'Penne Pasta', price:1.35, oldPrice:null, unit:'500g pack', category:'Pantry', emoji:'🍝', image:'images/Penne_Pasta.png', inStock:true},
  {name:'Olive Oil', price:7.20, oldPrice:8.99, unit:'750ml bottle', category:'Pantry', emoji:'🫒', image:'images/Olive_Oil.png', inStock:true},
  {name:'Orange Juice', price:2.60, oldPrice:null, unit:'1L carton', category:'Beverages', emoji:'🧃', image:'images/Orange_Juice.png', inStock:true},
  {name:'Sparkling Water', price:0.99, oldPrice:null, unit:'1.5L bottle', category:'Beverages', emoji:'💧', image:'images/Sparkling_Water.png', inStock:true},
  {name:'Ground Coffee', price:6.50, oldPrice:null, unit:'250g bag', category:'Beverages', emoji:'☕', image:'images/Ground_Coffee.png', inStock:true},
];

const DEFAULT_SETTINGS = {
  storeName:'Jo Mart',
  subtitle:"Everything your kitchen needs — fresh produce, pantry staples, and daily essentials, all in one place.",
  currency:'$',
  editDefault:false,
  showOOS:true,
  adminPassword:'jomart123'
};

const ADMIN_SESSION_KEY = 'jomart_admin_session';

let products = [];
let settings = {...DEFAULT_SETTINGS};
let cart = {}; 
let orders = [];
let categories = []; 
let activeCategory = 'All';
let editMode = false;
let isAdmin = false;
let localImageData = {};
let currentSelectedBase64 = null;

/* ---------------- Local image storage (browser-based) ---------------- */
function loadLocalImages(){
  try {
    const stored = localStorage.getItem('jomart_local_images');
    localImageData = stored ? JSON.parse(stored) : {};
  } catch(e) {
    localImageData = {};
  }
}

function saveLocalImage(key, base64Str){
  localImageData[key] = base64Str;
  try {
    localStorage.setItem('jomart_local_images', JSON.stringify(localImageData));
  } catch(e) {
    showToast('Browser storage full. Image saved in memory for this session.');
  }
}

function deleteLocalImage(key){
  if(localImageData[key]){
    delete localImageData[key];
    try {
      localStorage.setItem('jomart_local_images', JSON.stringify(localImageData));
    } catch(e) {
      console.error(e);
    }
  }
}

/* ---------------- Local cart storage ---------------- */
function loadCart(){
  try{
    const c = localStorage.getItem('jomart_cart');
    cart = c ? JSON.parse(c) : {};
  }catch(e){ cart = {}; }
}
function saveCart(){ localStorage.setItem('jomart_cart', JSON.stringify(cart)); }

/* ---------------- Toast ---------------- */
let toastTimer;
function showToast(msg){
  const t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> t.classList.remove('show'), 2200);
}

/* ---------------- Firebase: seed + live sync ---------------- */
async function ensureSeedData(){
  try{
    const prodSnap = await get(productsRef);
    if(!prodSnap.exists()){
      const seed = {};
      DEFAULT_PRODUCTS.forEach(p=>{
        seed[sanitizeKey(p.name)] = p;
      });
      await set(productsRef, seed);
    }
    const setSnap = await get(settingsRef);
    if(!setSnap.exists()){
      await set(settingsRef, {...DEFAULT_SETTINGS});
    }
    const catSnap = await get(categoriesRef);
    if(!catSnap.exists()){
      const seedCats = {};
      Array.from(new Set(DEFAULT_PRODUCTS.map(p=>p.category))).forEach((name, i)=>{
        seedCats['c' + i] = name;
      });
      await set(categoriesRef, seedCats);
    }
  }catch(err){
    console.error('Firebase seed error:', err);
    showToast('Could not connect to the database. Check your connection.');
  }
}

function listenToProducts(){
  onValue(productsRef, (snapshot)=>{
    const data = snapshot.val() || {};
    products = Object.entries(data).map(([id, val])=>({id, ...val}));
    renderCategories();
    renderProducts();
    renderAdminProductList();
  }, (err)=>{
    console.error('Firebase products read error:', err);
    showToast('Could not load products from database.');
  });
}

function listenToSettings(){
  onValue(settingsRef, (snapshot)=>{
    const data = snapshot.val() || {};
    settings = {...DEFAULT_SETTINGS, ...data};
    applySettingsToUI();
    renderProducts();
    renderAdminProductList();
  }, (err)=>{
    console.error('Firebase settings read error:', err);
  });
}

function listenToOrders(){
  onValue(ordersRef, (snapshot)=>{
    const data = snapshot.val() || {};
    orders = Object.entries(data).map(([id, val])=>({id, ...val}));
    renderOrdersList();
  }, (err)=>{
    console.error('Firebase orders read error:', err);
  });
}

function listenToCategories(){
  onValue(categoriesRef, (snapshot)=>{
    const data = snapshot.val() || {};
    categories = Object.entries(data).map(([id, name])=>({id, name}));
    renderCategories();
    renderProducts();
    renderAdminCategoryList();
  }, (err)=>{
    console.error('Firebase categories read error:', err);
  });
}

/* ---------------- Rendering ---------------- */
function applySettingsToUI(){
  const storeNameDisplay = document.getElementById('storeNameDisplay');
  if(storeNameDisplay) storeNameDisplay.textContent = settings.storeName;
  
  const footerStoreName = document.getElementById('footerStoreName');
  if(footerStoreName) footerStoreName.textContent = settings.storeName + ' Supermarket';
  
  document.title = settings.storeName + ' Supermarket';
  
  const heroTitle = document.getElementById('heroTitle');
  if(heroTitle) heroTitle.innerHTML = 'Welcome to <span class="accent">' + escapeHtml(settings.storeName) + '</span> Supermarket';
  
  const heroSub = document.getElementById('heroSub');
  if(heroSub) heroSub.textContent = settings.subtitle;

  const setStoreName = document.getElementById('setStoreName');
  if(setStoreName) setStoreName.value = settings.storeName;

  const setSubtitle = document.getElementById('setSubtitle');
  if(setSubtitle) setSubtitle.value = settings.subtitle;

  const setEditDefault = document.getElementById('setEditDefault');
  if(setEditDefault) setEditDefault.checked = settings.editDefault;

  const setShowOOS = document.getElementById('setShowOOS');
  if(setShowOOS) setShowOOS.checked = settings.showOOS;

  populateCurrencyDropdown(settings.currency);
}

function populateCurrencyDropdown(currentSymbol){
  const select = document.getElementById('setCurrencySelect');
  const customWrapper = document.getElementById('customCurrencyWrapper');
  const customInput = document.getElementById('setCustomCurrency');
  if(!select) return;

  let foundPreset = false;
  for(let i=0; i<select.options.length; i++){
    if(select.options[i].value === currentSymbol){
      select.selectedIndex = i;
      foundPreset = true;
      break;
    }
  }

  if(!foundPreset){
    select.value = 'custom';
    if(customWrapper) customWrapper.style.display = 'block';
    if(customInput) customInput.value = currentSymbol || '';
  } else {
    if(customWrapper) customWrapper.style.display = 'none';
    if(customInput) customInput.value = '';
  }
}

function handlePresetCurrencyChange(selectElem){
  const customWrapper = document.getElementById('customCurrencyWrapper');
  if(selectElem.value === 'custom'){
    if(customWrapper) customWrapper.style.display = 'block';
    document.getElementById('setCustomCurrency')?.focus();
  } else {
    if(customWrapper) customWrapper.style.display = 'none';
  }
}

function getCategories(){
  if(categories.length){
    return ['All', ...categories.map(c=>c.name).sort()];
  }
  const cats = Array.from(new Set(products.map(p=>p.category))).sort();
  return ['All', ...cats];
}

const HOMEPAGE_PRODUCT_LIMIT = 4;
function getHomepageProducts(){
  const featured = products.filter(p=>p.featured===true);
  const base = featured.length ? featured : products;
  return base.slice(0, HOMEPAGE_PRODUCT_LIMIT);
}
function getHomeCategories(){
  const cats = Array.from(new Set(getHomepageProducts().map(p=>p.category))).sort();
  return ['All', ...cats];
}

function renderCategories(){
  const row = document.getElementById('catsRow');
  if(!row) return;
  row.innerHTML = '';
  getHomeCategories().forEach(cat=>{
    const btn = document.createElement('button');
    btn.className = 'cat-chip' + (cat===activeCategory ? ' active':'');
    btn.textContent = cat;
    btn.onclick = ()=>{ activeCategory = cat; renderCategories(); renderProducts(); };
    row.appendChild(btn);
  });
}

function renderProducts(){
  const grid = document.getElementById('productGrid');
  if(!grid) return;
  const searchInput = document.getElementById('searchInput');
  const search = searchInput ? searchInput.value.trim().toLowerCase() : '';
  
  let list = getHomepageProducts().filter(p=>{
    const matchesCat = activeCategory==='All' || p.category===activeCategory;
    const matchesSearch = !search || p.name.toLowerCase().includes(search) || p.category.toLowerCase().includes(search);
    const stockOk = settings.showOOS || p.inStock;
    return matchesCat && matchesSearch && stockOk;
  });

  const secTitle = document.getElementById('sectionTitle');
  if(secTitle) secTitle.textContent = activeCategory==='All' ? 'Featured Picks' : activeCategory;

  const prodCount = document.getElementById('productCount');
  if(prodCount) prodCount.textContent = list.length + (list.length===1 ? ' item':' items');

  grid.innerHTML = '';
  grid.classList.toggle('edit-mode', editMode);

  if(list.length===0){
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1;">
      <h3>No products found</h3>
      <p>Try a different search or category — or add one from Settings.</p>
    </div>`;
    return;
  }

  list.forEach(p=>{
    const card = document.createElement('div');
    card.className = 'card';
    const qty = cart[p.id] || 0;
    const badge = p.oldPrice ? `<div class="card-badge">SALE</div>` : (!p.inStock ? `<div class="card-badge" style="background:#8a8175;">SOLD OUT</div>` : '');
    
    const imgSrc = localImageData[p.id] || p.imageUrl;
    const media = imgSrc
      ? `<img class="card-image" src="${imgSrc}" alt="${escapeHtml(p.name)}">`
      : `<div class="card-emoji">${p.emoji || '🛒'}</div>`;

    card.innerHTML = `
      ${badge}
      <button class="card-edit" onclick="openProductEditor('${p.id}')">✏️</button>
      ${media}
      <p class="card-name">${escapeHtml(p.name)}</p>
      <p class="card-unit">${escapeHtml(p.unit || '')}</p>
      <div class="card-bottom">
        <div class="card-price">${settings.currency}${Number(p.price).toFixed(2)}${p.oldPrice ? `<small>${settings.currency}${Number(p.oldPrice).toFixed(2)}</small>`:''}</div>
        <div id="ctrl-${p.id}"></div>
      </div>
    `;
    grid.appendChild(card);
    renderCardControl(p, qty);
  });
}

function renderCardControl(p, qty){
  const el = document.getElementById('ctrl-' + p.id);
  if(!el) return;
  if(!p.inStock){
    el.innerHTML = `<button class="add-btn" style="background:#c9c2b4;cursor:not-allowed;" disabled>+</button>`;
    return;
  }
  if(qty>0){
    el.innerHTML = `<div class="stepper">
      <button onclick="changeQty('${p.id}',-1)">−</button>
      <span>${qty}</span>
      <button onclick="changeQty('${p.id}',1)">+</button>
    </div>`;
  }else{
    el.innerHTML = `<button class="add-btn" onclick="changeQty('${p.id}',1)">+</button>`;
  }
}

function changeQty(id, delta){
  const p = products.find(x=>x.id===id);
  if(!p) return;
  const current = cart[id] || 0;
  const next = Math.max(0, current + delta);
  if(next===0){ delete cart[id]; } else { cart[id] = next; }
  saveCart();
  renderCardControl(p, next);
  updateCartCount();
  renderCartBody();
}

function updateCartCount(){
  const total = Object.values(cart).reduce((a,b)=>a+b,0);
  const cartCountEl = document.getElementById('cartCount');
  if(cartCountEl) cartCountEl.textContent = total;
}

/* ---------------- Cart Drawer ---------------- */
function renderCartBody(){
  const body = document.getElementById('cartBody');
  if(!body) return;
  const ids = Object.keys(cart);
  if(ids.length===0){
    body.innerHTML = `<div class="empty"><h3>Your cart is empty</h3><p>Add some groceries to get started.</p></div>`;
    const cartTotalEl = document.getElementById('cartTotal');
    if(cartTotalEl) cartTotalEl.textContent = settings.currency + '0.00';
    return;
  }
  let total = 0;
  body.innerHTML = ids.map(id=>{
    const p = products.find(x=>x.id===id);
    if(!p) return '';
    const qty = cart[id];
    total += qty * Number(p.price);
    return `<div class="cart-item">
      <div class="em">${p.emoji||'🛒'}</div>
      <div class="ci-info">
        <div class="ci-name">${escapeHtml(p.name)}</div>
        <div class="ci-price">${settings.currency}${Number(p.price).toFixed(2)} × ${qty}</div>
      </div>
      <div class="stepper">
        <button onclick="changeQty('${id}',-1)">−</button>
        <span>${qty}</span>
        <button onclick="changeQty('${id}',1)">+</button>
      </div>
    </div>`;
  }).join('');
  const cartTotalEl = document.getElementById('cartTotal');
  if(cartTotalEl) cartTotalEl.textContent = settings.currency + total.toFixed(2);
}

async function checkout(){
  const ids = Object.keys(cart);
  if(ids.length===0){ showToast('Your cart is empty'); return; }

  const nameEl = document.getElementById('checkoutName');
  const customerName = nameEl.value.trim();
  if(!customerName){
    showToast('Please enter your name to place the order');
    nameEl.focus();
    return;
  }

  const orderItems = ids.map(id=>{
    const p = products.find(x=>x.id===id);
    if(!p) return null;
    const qty = cart[id];
    return {
      id,
      name: p.name,
      price: Number(p.price),
      qty,
      subtotal: +(Number(p.price) * qty).toFixed(2)
    };
  }).filter(Boolean);

  const total = +orderItems.reduce((sum,i)=>sum + i.subtotal, 0).toFixed(2);

  try{
    await set(ref(database, 'orders/' + customerName), {
      name: customerName,
      items: orderItems,
      total,
      currency: settings.currency,
      status: 'new',
      createdAt: serverTimestamp()
    });

    cart = {};
    saveCart();
    updateCartCount();
    nameEl.value = '';
    renderCartBody();
    renderProducts();
    closeAllDrawers();
    showToast('Order placed! Thank you for shopping at ' + settings.storeName + '.');
  }catch(err){
    console.error('Checkout error:', err);
    showToast('Could not place order. Check your connection and try again.');
  }
}

/* ---------------- Customer Sign Up ---------------- */
function isValidEmail(email){
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function submitSignup(){
  const nameEl = document.getElementById('signupName');
  const emailEl = document.getElementById('signupEmail');
  const name = nameEl.value.trim();
  const email = emailEl.value.trim();

  if(!name){ showToast('Please enter your name'); return; }
  if(!email || !isValidEmail(email)){ showToast('Please enter a valid email address'); return; }

  try{
    await set(ref(database, 'signup/' + name), {
      name,
      email,
      createdAt: serverTimestamp()
    });
    nameEl.value = '';
    emailEl.value = '';
    closeAllDrawers();
    showToast('Thanks for signing up, ' + name + '!');
  }catch(err){
    console.error('Signup error:', err);
    showToast('Could not sign up. Check your connection and try again.');
  }
}

/* ---------------- Admin authentication ---------------- */
function getAdminPassword(){
  return settings.adminPassword || DEFAULT_SETTINGS.adminPassword;
}
function checkAdminSession(){
  isAdmin = sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}
function openLoginModal(){
  if(isAdmin) return;
  document.getElementById('loginError').textContent = '';
  document.getElementById('loginPassword').value = '';
  document.getElementById('loginOverlay').classList.add('show');
  setTimeout(()=>document.getElementById('loginPassword').focus(), 100);
}
function closeLoginModal(){
  document.getElementById('loginOverlay').classList.remove('show');
}
function doLogin(){
  const entered = document.getElementById('loginPassword').value;
  if(entered === getAdminPassword()){
    isAdmin = true;
    sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
    closeLoginModal();
    updateAdminUI();
    renderProducts();
    showToast('Welcome back, Admin');
  }else{
    document.getElementById('loginError').textContent = 'Incorrect password. Try again.';
  }
}
function adminLogout(){
  isAdmin = false;
  editMode = false;
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  updateAdminUI();
  closeAllDrawers();
  renderProducts();
  showToast('Logged out');
}
function updateAdminUI(){
  const editModeBtn = document.getElementById('editModeBtn');
  if(editModeBtn) editModeBtn.style.display = isAdmin ? 'flex' : 'none';

  const settingsBtn = document.getElementById('settingsBtn');
  if(settingsBtn) settingsBtn.style.display = isAdmin ? 'flex' : 'none';

  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn) logoutBtn.style.display = isAdmin ? 'flex' : 'none';

  const adminLoginBtn = document.getElementById('adminLoginBtn');
  if(adminLoginBtn) adminLoginBtn.style.display = isAdmin ? 'none' : 'flex';

  if(!isAdmin && editModeBtn){
    editModeBtn.style.background = '';
  }
}
async function updateAdminPassword(){
  const val = document.getElementById('setNewPassword').value.trim();
  if(!val){ showToast('Enter a new password first'); return; }
  try{
    await update(settingsRef, {adminPassword: val});
    document.getElementById('setNewPassword').value = '';
    showToast('Password updated');
  }catch(err){
    console.error(err);
    showToast('Could not update password. Check your connection.');
  }
}

/* ---------------- Drawers ---------------- */
function openDrawer(id){
  if((id==='settingsDrawer' || id==='productDrawer') && !isAdmin){
    openLoginModal();
    return;
  }
  document.getElementById('overlay').classList.add('show');
  document.getElementById(id).classList.add('show');
  if(id==='cartDrawer') renderCartBody();
  if(id==='settingsDrawer') renderAdminProductList();
}
function closeAllDrawers(){
  document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('show'));
  document.getElementById('overlay').classList.remove('show');
  closeLoginModal();
}

/* ---------------- Edit mode (on grid) ---------------- */
function toggleEditMode(){
  if(!isAdmin){ openLoginModal(); return; }
  editMode = !editMode;
  const editBtn = document.getElementById('editModeBtn');
  if(editBtn) editBtn.style.background = editMode ? 'rgba(244,163,0,0.35)' : '';
  renderProducts();
  showToast(editMode ? 'Edit mode on — tap ✏️ on any product' : 'Edit mode off');
}

/* ---------------- Settings ---------------- */
async function saveSettings(){
  const storeName = document.getElementById('setStoreName').value.trim() || 'Jo Mart';
  const subtitle = document.getElementById('setSubtitle').value.trim();
  
  const selectVal = document.getElementById('setCurrencySelect')?.value;
  let currency = selectVal;
  if(selectVal === 'custom'){
    currency = document.getElementById('setCustomCurrency')?.value.trim();
  }
  currency = currency || '$';

  const editDefault = document.getElementById('setEditDefault').checked;
  const showOOS = document.getElementById('setShowOOS').checked;
  try{
    await update(settingsRef, {storeName, subtitle, currency, editDefault, showOOS});
    showToast('Settings saved');
  }catch(err){
    console.error(err);
    showToast('Could not save settings. Check your connection.');
  }
}

async function resetAllData(){
  if(!confirm('This will restore the default product list and settings for EVERYONE using this store. Continue?')) return;
  try{
    await remove(productsRef);
    await remove(settingsRef);
    localStorage.removeItem('jomart_local_images');
    localImageData = {};
    await ensureSeedData();
    cart = {};
    saveCart();
    activeCategory = 'All';
    updateCartCount();
    showToast('Store reset to defaults');
  }catch(err){
    console.error(err);
    showToast('Could not reset store. Check your connection.');
  }
}

/* ---------------- Admin product list (inside settings) ---------------- */
function renderAdminProductList(){
  const el = document.getElementById('adminProductList');
  if(!el) return;
  if(!products.length){
    el.innerHTML = `<p style="color:#8a8175;font-size:13px;">No products yet. Add your first one above.</p>`;
    return;
  }
  el.innerHTML = products.map(p=>{
    const imgSrc = localImageData[p.id] || p.imageUrl;
    const thumb = imgSrc
      ? `<img src="${imgSrc}" style="width:32px;height:32px;object-fit:cover;border-radius:6px;">`
      : `<div class="em">${p.emoji||'🛒'}</div>`;

    return `<div class="pl-row">
      ${thumb}
      <div class="plinfo"><b>${escapeHtml(p.name)}</b>${settings.currency}${Number(p.price).toFixed(2)} · ${escapeHtml(p.category||'Uncategorized')}${!p.inStock ? ' · Out of stock':''}</div>
      <div class="pl-actions">
        <button onclick="openProductEditor('${p.id}')" title="Edit">✏️</button>
        <button onclick="quickDelete('${p.id}')" title="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

async function quickDelete(id){
  const p = products.find(x=>x.id===id);
  if(!p) return;
  if(!confirm(`Delete "${p.name}"?`)) return;
  try{
    await remove(ref(database, 'products/' + id));
    deleteLocalImage(id);
    delete cart[id];
    saveCart();
    updateCartCount();
    showToast('Product deleted');
  }catch(err){
    console.error(err);
    showToast('Could not delete product. Check your connection.');
  }
}

/* ---------------- Category management (admin) ---------------- */
function renderAdminCategoryList(){
  const el = document.getElementById('adminCategoryList');
  if(!el) return;
  if(!categories.length){
    el.innerHTML = `<p style="color:#8a8175;font-size:13px;">No categories yet. Add one above.</p>`;
    return;
  }
  const sorted = [...categories].sort((a,b)=>a.name.localeCompare(b.name));
  el.innerHTML = sorted.map(c=>{
    const count = products.filter(p=>p.category===c.name).length;
    return `<div class="pl-row">
      <div class="em">🏷️</div>
      <div class="plinfo"><b>${escapeHtml(c.name)}</b>${count} product${count===1?'':'s'}</div>
      <div class="pl-actions">
        <button onclick="renameCategory('${c.id}')" title="Rename">✏️</button>
        <button onclick="deleteCategory('${c.id}')" title="Delete">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

async function addCategory(){
  const input = document.getElementById('newCategoryName');
  const name = input.value.trim();
  if(!name){ showToast('Enter a category name first'); return; }
  if(categories.some(c=>c.name.toLowerCase()===name.toLowerCase())){
    showToast('That category already exists');
    return;
  }
  try{
    const newRef = push(categoriesRef);
    await set(newRef, name);
    input.value = '';
    showToast('Category added');
  }catch(err){
    console.error(err);
    showToast('Could not add category. Check your connection.');
  }
}

async function renameCategory(id){
  const cat = categories.find(c=>c.id===id);
  if(!cat) return;
  const newName = prompt('Rename category', cat.name);
  if(!newName || !newName.trim() || newName.trim()===cat.name) return;
  const trimmed = newName.trim();
  if(categories.some(c=>c.id!==id && c.name.toLowerCase()===trimmed.toLowerCase())){
    showToast('A category with that name already exists');
    return;
  }
  try{
    await set(ref(database, 'categories/' + id), trimmed);
    const affected = products.filter(p=>p.category===cat.name);
    await Promise.all(affected.map(p=>update(ref(database, 'products/' + p.id), {category: trimmed})));
    if(activeCategory===cat.name) activeCategory = trimmed;
    showToast('Category renamed');
  }catch(err){
    console.error(err);
    showToast('Could not rename category. Check your connection.');
  }
}

async function deleteCategory(id){
  const cat = categories.find(c=>c.id===id);
  if(!cat) return;
  const count = products.filter(p=>p.category===cat.name).length;
  const warning = count ? ` ${count} product${count===1?'':'s'} will move to "Uncategorized".` : '';
  if(!confirm(`Delete "${cat.name}"?${warning}`)) return;
  try{
    await remove(ref(database, 'categories/' + id));
    const affected = products.filter(p=>p.category===cat.name);
    await Promise.all(affected.map(p=>update(ref(database, 'products/' + p.id), {category: 'Uncategorized'})));
    if(activeCategory===cat.name) activeCategory = 'All';
    showToast('Category deleted');
  }catch(err){
    console.error(err);
    showToast('Could not delete category. Check your connection.');
  }
}

/* ---------------- Customer orders (admin view) ---------------- */
function renderOrdersList(){
  const el = document.getElementById('ordersList');
  const countEl = document.getElementById('orderCount');
  if(!el) return;

  const sorted = [...orders].sort((a,b)=>(b.createdAt||0) - (a.createdAt||0));
  if(countEl) countEl.textContent = orders.length + (orders.length===1 ? ' order' : ' orders');

  el.innerHTML = sorted.map(o=>{
    const itemsHtml = (o.items||[]).map(i=>`${i.qty}× ${escapeHtml(i.name)}`).join(', ');
    const dateStr = o.createdAt ? new Date(o.createdAt).toLocaleString() : 'Just now';
    const isFulfilled = o.status === 'fulfilled';
    const statusBadge = isFulfilled
      ? `<span style="color:#2e7d32;font-weight:800;font-size:11px;letter-spacing:.3px;">FULFILLED</span>`
      : `<span style="color:var(--tomato);font-weight:800;font-size:11px;letter-spacing:.3px;">NEW</span>`;
    return `<div class="pl-row" style="flex-direction:column;align-items:stretch;gap:6px;">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <b style="font-size:14px;color:var(--forest-dark);">${settings.currency}${Number(o.total||0).toFixed(2)}</b>
        ${statusBadge}
      </div>
      <div style="font-size:12.5px;color:#5c554a;line-height:1.4;">${itemsHtml || 'No items'}</div>
      <div style="font-size:11px;color:#8a8175;">${dateStr}</div>
      <div class="pl-actions" style="align-self:flex-end;">
        ${!isFulfilled ? `<button onclick="markOrderFulfilled('${o.id}')" title="Mark fulfilled">✅</button>` : ''}
        <button onclick="deleteOrder('${o.id}')" title="Delete order">🗑️</button>
      </div>
    </div>`;
  }).join('') || `<p style="color:#8a8175;font-size:13px;">No orders yet. They'll show up here as soon as a customer checks out.</p>`;
}

async function markOrderFulfilled(id){
  try{
    await update(ref(database, 'orders/' + id), {status:'fulfilled'});
    showToast('Order marked as fulfilled');
  }catch(err){
    console.error(err);
    showToast('Could not update order. Check your connection.');
  }
}

async function deleteOrder(id){
  if(!confirm('Delete this order record?')) return;
  try{
    await remove(ref(database, 'orders/' + id));
    showToast('Order deleted');
  }catch(err){
    console.error(err);
    showToast('Could not delete order. Check your connection.');
  }
}

/* ---------------- Product Editor Drawer ---------------- */
function openProductEditor(id){
  if(!isAdmin){ openLoginModal(); return; }
  const catList = document.getElementById('catList');
  if(catList){
    catList.innerHTML = getCategories().filter(c=>c!=='All').map(c=>`<option value="${escapeHtml(c)}">`).join('');
  }

  document.getElementById('editProductId').value = id || '';
  document.getElementById('pDeleteBtn').style.display = id ? 'inline-block' : 'none';
  document.getElementById('pImage').value = '';
  const preview = document.getElementById('pImagePreview');
  currentSelectedBase64 = null;

  if(id){
    const p = products.find(x=>x.id===id);
    document.getElementById('productDrawerTitle').textContent = 'Edit Product';
    document.getElementById('pName').value = p.name;
    document.getElementById('pPrice').value = p.price;
    document.getElementById('pOldPrice').value = p.oldPrice || '';
    document.getElementById('pUnit').value = p.unit || '';
    document.getElementById('pCategory').value = p.category || '';
    document.getElementById('pEmoji').value = p.emoji || '';
    document.getElementById('pStock').checked = p.inStock !== false;
    document.getElementById('pFeatured').checked = p.featured === true;

    const imgSrc = localImageData[id] || p.imageUrl;
    if(imgSrc && preview){
      preview.src = imgSrc;
      preview.style.display = 'block';
    }else if(preview){
      preview.src = '';
      preview.style.display = 'none';
    }
  }else{
    document.getElementById('productDrawerTitle').textContent = 'Add Product';
    document.getElementById('pName').value = '';
    document.getElementById('pPrice').value = '';
    document.getElementById('pOldPrice').value = '';
    document.getElementById('pUnit').value = '';
    document.getElementById('pCategory').value = '';
    document.getElementById('pEmoji').value = '🛒';
    document.getElementById('pStock').checked = true;
    document.getElementById('pFeatured').checked = false;
    if(preview){
      preview.src = '';
      preview.style.display = 'none';
    }
  }
  openDrawer('productDrawer');
}

function previewProductImage(event){
  const file = event.target.files[0];
  const preview = document.getElementById('pImagePreview');
  currentSelectedBase64 = null;
  if(!file){ 
    if(preview){ preview.style.display = 'none'; preview.src = ''; }
    return; 
  }

  const reader = new FileReader();
  reader.onload = function(e){
    currentSelectedBase64 = e.target.result;
    if(preview){
      preview.src = currentSelectedBase64;
      preview.style.display = 'block';
    }
  };
  reader.readAsDataURL(file);
}

async function saveProductFromEditor(){
  const id = document.getElementById('editProductId').value;
  const name = document.getElementById('pName').value.trim();
  const price = parseFloat(document.getElementById('pPrice').value);
  const oldPriceRaw = document.getElementById('pOldPrice').value;
  const oldPrice = oldPriceRaw ? parseFloat(oldPriceRaw) : null;
  const unit = document.getElementById('pUnit').value.trim();
  const category = document.getElementById('pCategory').value.trim() || 'Uncategorized';
  const emoji = document.getElementById('pEmoji').value.trim() || '🛒';
  const inStock = document.getElementById('pStock').checked;
  const featured = document.getElementById('pFeatured').checked;

  if(!name){ showToast('Please enter a product name'); return; }
  if(isNaN(price) || price < 0){ showToast('Please enter a valid price'); return; }

  const productData = {name, price, oldPrice, unit, category, emoji, inStock, featured};

  try{
    const key = id || sanitizeKey(name);

    if(currentSelectedBase64){
      saveLocalImage(key, currentSelectedBase64);
    }

    if(!categories.some(c=>c.name.toLowerCase()===category.toLowerCase())){
      const newCatRef = push(categoriesRef);
      await set(newCatRef, category);
    }
    if(id){
      await update(ref(database, 'products/' + id), productData);
      showToast('Product updated');
    }else{
      await set(ref(database, 'products/' + key), productData);
      showToast('Product added');
    }
    closeAllDrawers();
  }catch(err){
    console.error(err);
    showToast('Could not save product. Check your connection.');
  }
}

async function deleteProductFromEditor(){
  const id = document.getElementById('editProductId').value;
  if(!id) return;
  try{
    await remove(ref(database, 'products/' + id));
    deleteLocalImage(id);
    delete cart[id];
    saveCart();
    updateCartCount();
    closeAllDrawers();
    showToast('Product deleted');
  }catch(err){
    console.error(err);
    showToast('Could not delete product. Check your connection.');
  }
}

/* ---------------- Utils ---------------- */
function escapeHtml(str){
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function sanitizeKey(name){
  return name
    .trim()
    .replace(/[.#$/\[\]]/g, '')
    .replace(/\s+/g, '_');
}

/* ---------------- Init ---------------- */
async function init(){
  loadLocalImages();
  loadCart();
  checkAdminSession();
  updateAdminUI();
  await ensureSeedData();
  listenToProducts();
  listenToSettings();
  listenToOrders();
  listenToCategories();
  updateCartCount();
}
init();

/* Expose handlers globally */
window.toggleEditMode = toggleEditMode;
window.openDrawer = openDrawer;
window.closeAllDrawers = closeAllDrawers;
window.changeQty = changeQty;
window.checkout = checkout;
window.openLoginModal = openLoginModal;
window.closeLoginModal = closeLoginModal;
window.doLogin = doLogin;
window.adminLogout = adminLogout;
window.updateAdminPassword = updateAdminPassword;
window.handlePresetCurrencyChange = handlePresetCurrencyChange;
window.saveSettings = saveSettings;
window.resetAllData = resetAllData;
window.openProductEditor = openProductEditor;
window.previewProductImage = previewProductImage;
window.saveProductFromEditor = saveProductFromEditor;
window.deleteProductFromEditor = deleteProductFromEditor;
window.quickDelete = quickDelete;
window.markOrderFulfilled = markOrderFulfilled;
window.deleteOrder = deleteOrder;
window.addCategory = addCategory;
window.renameCategory = renameCategory;
window.deleteCategory = deleteCategory;
window.renderProducts = renderProducts;
window.submitSignup = submitSignup;