const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.navigation');

function closeNavigation() {
  nav.classList.remove('open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Open navigation');
}
toggle.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeNavigation));
const yearLabel = document.getElementById('year');
if (yearLabel) yearLabel.textContent = new Date().getFullYear();

// Team login modal
const modal = document.getElementById('login-modal');
const closeModal = () => {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
};
document.querySelectorAll('[data-open-login]').forEach(trigger => trigger.addEventListener('click', event => {
  event.preventDefault();
  closeNavigation();
  if (isMenuAdmin) { openAdminDashboard(); return; }
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.getElementById('login-email').focus();
}));
modal.querySelector('.modal-close').addEventListener('click', closeModal);
modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });

// Offers card takes visitors directly to the menu items.
const offersCard = document.querySelector('.offers-card');
const goToMenuItems = () => document.getElementById('menu-grid').scrollIntoView({behavior:'smooth', block:'start'});
offersCard.addEventListener('click', goToMenuItems);
offersCard.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    goToMenuItems();
  }
});

// Expand/collapse additional menu cards.
const viewMoreButton = document.getElementById('view-more');
const initialVisibleCount = document.querySelectorAll('#menu-grid .menu-card:not(.extra-menu)').length;
let menuExpanded = false;
viewMoreButton?.addEventListener('click', () => { menuExpanded = !menuExpanded; filterMenuCards(); });

// The welcome hero starts directly with the burger-making video (no opening photo/modal).
const heroVideo = document.querySelector('.hero-video');
if (heroVideo) {
  const startHeroVideo = () => {
    const playback = heroVideo.play();
    if (playback && typeof playback.catch === 'function') playback.catch(() => {});
  };
  if (heroVideo.readyState >= 2) startHeroVideo();
  else heroVideo.addEventListener('canplay', startHeroVideo, { once: true });
}

// Unified gallery viewer: burger video is item 1, followed by the existing photos.
const galleryImages = Array.from(document.querySelectorAll('.gallery-photo img'));
const galleryVideoButton = document.querySelector('.gallery-video');
const galleryTileVideo = galleryVideoButton?.querySelector('video');
const lightbox = document.getElementById('gallery-lightbox');
const lightboxImage = document.getElementById('lightbox-image');
const lightboxVideo = document.getElementById('lightbox-video');
const lightboxCount = document.getElementById('lightbox-count');
let activeGalleryItem = 0;

function showGalleryItem(index) {
  const itemCount = galleryImages.length + 1;
  activeGalleryItem = (index + itemCount) % itemCount;
  if (activeGalleryItem === 0) {
    lightboxImage.hidden = true;
    lightboxVideo.hidden = false;
    lightboxVideo.currentTime = 0;
    const playback = lightboxVideo.play();
    if (playback && typeof playback.catch === 'function') playback.catch(() => {});
  } else {
    lightboxVideo.pause();
    lightboxVideo.hidden = true;
    lightboxImage.hidden = false;
    const source = galleryImages[activeGalleryItem - 1];
    lightboxImage.src = source.src;
    lightboxImage.alt = source.alt;
  }
  lightboxCount.textContent = `${activeGalleryItem + 1} / ${itemCount}`;
}
function openGalleryItem(index) {
  showGalleryItem(index);
  lightbox.classList.add('open');
  lightbox.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
function closePhoto() {
  lightbox.classList.remove('open');
  lightbox.setAttribute('aria-hidden', 'true');
  lightboxVideo.pause();
  document.body.style.overflow = '';
}
galleryVideoButton?.addEventListener('click', () => openGalleryItem(0));
document.querySelectorAll('.gallery-photo').forEach(button => {
  button.addEventListener('click', () => openGalleryItem(Number(button.dataset.galleryIndex) + 1));
});
document.querySelector('.lightbox-prev').addEventListener('click', () => showGalleryItem(activeGalleryItem - 1));
document.querySelector('.lightbox-next').addEventListener('click', () => showGalleryItem(activeGalleryItem + 1));
document.querySelector('.lightbox-close').addEventListener('click', closePhoto);
lightbox.addEventListener('click', event => { if (event.target === lightbox) closePhoto(); });

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeModal();
    closePhoto();
    closeNavigation();
    closeMenuItem();
    closeAdminEditor(); closeAdminDashboard();
  }
  if (lightbox.classList.contains('open') && event.key === 'ArrowRight') showGalleryItem(activeGalleryItem + 1);
  if (lightbox.classList.contains('open') && event.key === 'ArrowLeft') showGalleryItem(activeGalleryItem - 1);
});

// Secure server-side admin login. Credentials are verified by the API, never in browser code.
let isMenuAdmin = false;
let menuInitialized = false;
let menuLoadVersion = 0;
async function apiRequest(path, options = {}) {
  const response = await fetch(`/api${path}`, { ...options, credentials:'same-origin', headers:{ 'Content-Type':'application/json', ...(options.headers||{}) } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status===401 && isMenuAdmin && !path.startsWith('/auth/')) setAdmin(false);
    throw new Error(payload.error || `Request failed (${response.status})`);
  }
  return payload;
}
function setAdmin(active, username = '') {
  isMenuAdmin = active;
  const welcomeName = document.getElementById('admin-dashboard-name');
  if (welcomeName) welcomeName.textContent = active ? 'Tejaswini' : 'Admin';
  document.getElementById('admin-menu-toolbar').classList.toggle('hidden', !active);
  document.querySelectorAll('[data-open-login]').forEach(el => {el.textContent=active?'ADMIN PORTAL':(el.tagName==='A'?'Login':'LOGIN');});
  document.querySelectorAll('.admin-item-actions').forEach(el=>el.classList.toggle('hidden',!active||!menuInitialized));
  if (!active) { closeAdminDashboard(); closeAdminEditor(); resetOfferForm(); }
}
document.getElementById('login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form=event.currentTarget;
  const username=document.getElementById('login-email').value.trim(),password=document.getElementById('login-password').value;
  const button=form.querySelector('button[type="submit"]');
  button.disabled=true; button.textContent='PLEASE WAIT...';
  try {
    const loginResult = await apiRequest('/auth/login',{method:'POST',body:JSON.stringify({username,password})});
    form.reset(); document.getElementById('login-role').value='admin'; closeModal(); setAdmin(true, loginResult.username); openAdminDashboard();
    await refreshAdmin();
  } catch(error){alert(error.message);}
  finally{button.disabled=false;button.textContent='LOGIN';}
});
document.getElementById('login-role').value = 'admin';
document.getElementById('login-role').disabled = true;
document.getElementById('login-title').textContent = 'ADMIN LOGIN';
const loginNote = document.querySelector('.login-note');
if (loginNote) loginNote.textContent = 'Sign in using the administrator credentials configured for this website.';

// Click a menu item to view its larger photo and full details in a popup.
const menuItemModal = document.getElementById('menu-item-modal');
const menuItemImage = document.getElementById('menu-item-image');
const menuItemTitle = document.getElementById('menu-item-title');
const menuItemDescription = document.getElementById('menu-item-description');
const menuItemPrice = document.getElementById('menu-item-price');
const closeMenuItem = () => {
  if (!menuItemModal) return;
  menuItemModal.classList.remove('open');
  menuItemModal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
};
const openMenuItem = card => {
  if (!menuItemModal || !card) return;
  const photo = card.querySelector('.food-photo');
  const title = card.querySelector('h3');
  const description = card.querySelector('.menu-card-copy p');
  const price = card.querySelector('.menu-price');
  menuItemImage.src = photo ? photo.currentSrc || photo.src : '';
  menuItemImage.alt = photo ? photo.alt : (title ? title.textContent.trim() : 'Menu item');
  menuItemTitle.textContent = title ? title.textContent.trim() : 'Menu item';
  menuItemDescription.textContent = description ? description.textContent.trim() : '';
  menuItemPrice.textContent = price ? price.textContent.trim() : '';
  menuItemModal.classList.add('open');
  menuItemModal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  menuItemModal.querySelector('.menu-item-close').focus();
};
document.querySelectorAll('.menu-card').forEach(card => {
  card.addEventListener('click', () => openMenuItem(card));
  card.addEventListener('keydown', event => {
    if (event.target === card && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      openMenuItem(card);
    }
  });
});
if (menuItemModal) {
  menuItemModal.querySelector('.menu-item-close').addEventListener('click', closeMenuItem);
  menuItemModal.addEventListener('click', event => {
    if (event.target === menuItemModal) closeMenuItem();
  });
}





// Category-based menu navigation and admin menu management.
const MENU_CATEGORIES = [
  'All Items', 'Chicken & More Combos', 'Charbroiled Burgers', 'Chicken & More',
  'Beverages', "Biryani's", 'Starters', 'Veg', 'Non Veg',
  'Veg Starters', 'Non-Veg Starters', 'Sides', 'Breakfast', 'Desserts'
];
const categoryList = document.getElementById('menu-category-list');
const categorySelect = document.getElementById('admin-item-category');
const categoryPanel = document.getElementById('menu-category-panel');
const categoryToggle = document.getElementById('category-menu-toggle');
const menuGrid = document.getElementById('menu-grid');
const adminEditor = document.getElementById('admin-item-modal');
const adminForm = document.getElementById('admin-item-form');
let activeMenuCategory = 'All Items';
let editingMenuCard = null;

function guessMenuCategory(title) {
 const t=title.toLowerCase();
 if (/biryani/.test(t)) return "Biryani's";
 if (/non.?veg starter/.test(t)) return 'Non-Veg Starters';
 if (/veg starter/.test(t)) return 'Veg Starters';
 if (/starter/.test(t)) return 'Starters';
 if (/shake|coca-cola|coffee|drink|beverage|\bteas?\b|juice|water|lemonade|\bmilk\b/.test(t)) return 'Beverages';
 if (/pie|cinnamon|dessert|ice cream|turnover/.test(t)) return 'Desserts';
 if (/fries|hash rounds|crispy curls|onion rings|\bside\b|grits|cup of chili|apple sauce/.test(t)) return 'Sides';
 if (/biscuit|omelet|breakfast|burrito/.test(t)) return 'Breakfast';
 if (/burger|famous star|super star|frisco|mushroom & swiss/.test(t)) return 'Charbroiled Burgers';
 if (/combo/.test(t)) return 'Chicken & More Combos';
 if (/tender|chicken|steak|pork|sausage|bacon|ham|roast beef|hot dog|chili dog|sandwich|wrap/.test(t)) return 'Chicken & More';
 return 'All Items';
}
function makeCategoryButtons() {
  categoryList.innerHTML = '';
  MENU_CATEGORIES.forEach(category => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu-category-button' + (category === activeMenuCategory ? ' active' : '');
    button.textContent = category;
    button.addEventListener('click', () => {
      activeMenuCategory = category; menuExpanded = false;
      filterMenuCards();
      makeCategoryButtons();
      // On phones, close the side drawer after choosing a category so the matching items are immediately visible.
      if (window.matchMedia('(max-width: 560px)').matches) {
        categoryPanel.classList.add('hidden');
        categoryToggle.setAttribute('aria-expanded', 'false');
        document.getElementById('menu-grid').scrollIntoView({behavior:'smooth', block:'start'});
      } else {
        categoryPanel.classList.remove('hidden');
        categoryToggle.setAttribute('aria-expanded', 'true');
      }
    });
    categoryList.appendChild(button);
  });
}
function filterMenuCards() {
  let matching=0;
  menuGrid.querySelectorAll('.menu-card').forEach(card => {
    const match=activeMenuCategory==='All Items'||card.dataset.category===activeMenuCategory;
    card.classList.toggle('category-hidden',!match);
    if(match) matching++;
    const extra=match&&matching>initialVisibleCount;
    card.classList.toggle('extra-menu',extra);
    card.classList.toggle('hidden',extra&&!menuExpanded);
  });
  viewMoreButton.classList.toggle('hidden',matching<=initialVisibleCount);
  viewMoreButton.setAttribute('aria-expanded',String(menuExpanded));
  viewMoreButton.textContent=menuExpanded?'VIEW LESS':'VIEW MORE';
}
function addAdminActions(card) {
  if (card.querySelector('.admin-item-actions')) return;
  const actions = document.createElement('div');
  actions.className = 'admin-item-actions hidden';
  const edit = document.createElement('button');
  edit.type = 'button'; edit.textContent = 'EDIT';
  edit.addEventListener('click', event => { event.stopPropagation(); openAdminEditor(card); });
  const remove = document.createElement('button');
  remove.type = 'button'; remove.textContent = 'REMOVE';
  remove.addEventListener('click', event => {
    event.stopPropagation();
    const name = card.querySelector('h3')?.textContent || 'this item';
    if (confirm(`Remove ${name} from the menu?`)) {
      (async () => {
        try {
          if (!card.dataset.id) throw new Error('Initialize the menu first.');
          await apiRequest(`/menu/${card.dataset.id}`, { method: 'DELETE' });
          await loadDatabaseMenu(); renderAdminMenuList();
        } catch (error) { alert(error.message); }
      })();
    }
  });
  actions.append(edit, remove);
  card.querySelector('.menu-card-copy')?.appendChild(actions);
  if (isMenuAdmin && menuInitialized) actions.classList.remove('hidden');
}
function menuItemFromCard(card) {
  return { name: card.querySelector('h3')?.textContent || '', description: card.querySelector('.menu-card-copy p')?.textContent || '', price: card.dataset.price ?? card.querySelector('.menu-price')?.textContent ?? '', category: card.dataset.category || 'All Items', image: card.querySelector('.food-photo')?.getAttribute('src') || 'assets/menu-burger.jpg', available: card.dataset.available !== 'false' };
}
function createMenuCard(item) {
  const card = document.createElement('article');
  card.className = 'menu-card';
  card.dataset.price = item.price || '';
  if (item._id) card.dataset.id = item._id;
  card.dataset.available = String(item.available !== false);
  card.classList.toggle('menu-unavailable', item.available === false);
  card.setAttribute('role', 'button'); card.tabIndex = 0; card.setAttribute('aria-haspopup', 'dialog');
  const image = document.createElement('img');
  image.className = 'food-photo'; image.src = item.image || 'assets/menu-burger.jpg'; image.addEventListener('error',()=>{if(!image.src.endsWith('/assets/menu-burger.jpg'))image.src='assets/menu-burger.jpg';},{once:true}); image.alt = item.name; image.loading = 'lazy';
  const copy = document.createElement('div'); copy.className = 'menu-card-copy';
  const title = document.createElement('h3'); title.textContent = item.name;
  const description = document.createElement('p'); description.textContent = item.description || '';
  const price = document.createElement('strong'); price.className = 'menu-price'; price.textContent = item.price || 'View item details';
  copy.append(title, description, price); card.append(image, copy);
  card.dataset.category = MENU_CATEGORIES.includes(item.category) ? item.category : guessMenuCategory(item.name);
  card.addEventListener('click', () => openMenuItem(card));
  card.addEventListener('keydown', event => { if (event.target === card && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); openMenuItem(card); } });
  addAdminActions(card);
  return card;
}
function openAdminEditor(card = null) {
  if (!isMenuAdmin || !menuInitialized) return alert('Initialize the menu first.');
  editingMenuCard = card;
  document.getElementById('admin-item-heading').textContent = card ? 'EDIT MENU ITEM' : 'ADD MENU ITEM';
  document.getElementById('admin-item-name').value = card?.querySelector('h3')?.textContent || '';
  document.getElementById('admin-item-description').value = card?.querySelector('.menu-card-copy p')?.textContent || '';
  document.getElementById('admin-item-price').value = card?.dataset.price ?? card?.querySelector('.menu-price')?.textContent ?? '';
  document.getElementById('admin-item-upload').value='';
  document.getElementById('admin-item-category').value = card?.dataset.category || 'Charbroiled Burgers';
  document.getElementById('admin-item-image').value = card?.querySelector('.food-photo')?.getAttribute('src') || 'assets/menu-burger.jpg';
  document.getElementById('admin-item-available').checked = card ? card.dataset.available !== 'false' : true;
  adminEditor.classList.add('open'); adminEditor.setAttribute('aria-hidden', 'false');
}
function closeAdminEditor() {
  adminEditor.classList.remove('open'); adminEditor.setAttribute('aria-hidden', 'true');
  editingMenuCard = null;
}
MENU_CATEGORIES.forEach(category => {
  const option = document.createElement('option'); option.value = category; option.textContent = category;
  categorySelect.appendChild(option);
});
menuGrid.querySelectorAll('.menu-card').forEach(card => {
  const title = card.querySelector('h3')?.textContent || '';
  card.dataset.category = guessMenuCategory(title);
  if (!card.dataset.available) card.dataset.available = 'true';
  addAdminActions(card);
});
// Static menu remains visible until MongoDB data is loaded after admin authentication.
makeCategoryButtons();
categoryToggle.addEventListener('click', () => {
  const open = categoryPanel.classList.toggle('hidden') === false;
  categoryToggle.setAttribute('aria-expanded', String(open));
});

// Close the category menu when the user taps/clicks anywhere outside it.
document.addEventListener('pointerdown', event => {
  if (!categoryPanel || categoryPanel.classList.contains('hidden')) return;
  const control = document.querySelector('.menu-category-control');
  if (control && !control.contains(event.target)) {
    categoryPanel.classList.add('hidden');
    categoryToggle.setAttribute('aria-expanded', 'false');
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && categoryPanel && !categoryPanel.classList.contains('hidden')) {
    categoryPanel.classList.add('hidden');
    categoryToggle.setAttribute('aria-expanded', 'false');
    categoryToggle.focus();
  }
});
document.getElementById('admin-add-item').addEventListener('click', () => openAdminEditor());
document.querySelector('.admin-editor-close').addEventListener('click', () => {closeAdminEditor();openAdminDashboard();});
adminEditor.addEventListener('click', event => { if (event.target === adminEditor) {closeAdminEditor();openAdminDashboard();} });
adminForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!isMenuAdmin) return alert('Only an Admin can manage menu items.');
  const item = { name: document.getElementById('admin-item-name').value.trim(), description: document.getElementById('admin-item-description').value.trim(), price: document.getElementById('admin-item-price').value.trim(), category: categorySelect.value, image: document.getElementById('admin-item-image').value.trim() || 'assets/menu-burger.jpg', available: document.getElementById('admin-item-available').checked };
  const button = adminForm.querySelector('button[type="submit"]'); button.disabled = true;
  try {
    const id=editingMenuCard?.dataset.id;
    await apiRequest(id?`/menu/${id}`:'/menu',{method:id?'PUT':'POST',body:JSON.stringify(item)});
    closeAdminEditor(); await loadDatabaseMenu(); openAdminDashboard();

  } catch (error) { alert(error.message); } finally { button.disabled = false; }
});



// Admin portal and database state. Starter menu is never silently reinserted.
const adminDashboard=document.getElementById('admin-dashboard');
const searchField=document.getElementById('admin-menu-search');
const initBox=document.getElementById('admin-menu-initialize');
const starterCards=Array.from(menuGrid.querySelectorAll('.menu-card'));
let databaseOffers=[],adminOffers=[],editingOfferId=null;
const offerForm=document.getElementById('admin-offer-form');
const note=document.querySelector('.menu-price-note');const originalNote=note.textContent;
function updateInitControls(){initBox.classList.toggle('hidden',menuInitialized);document.getElementById('portal-add-menu').disabled=!menuInitialized;document.getElementById('admin-add-item').disabled=!menuInitialized;}
async function loadDatabaseMenu(){
  const version=++menuLoadVersion;
  try{
    const result=await apiRequest('/menu');if(version!==menuLoadVersion)return;
    if(!Array.isArray(result.items)||typeof result.initialized!=='boolean')throw new Error('Unexpected menu response.');
    menuInitialized=result.initialized; note.textContent=originalNote;
    const cards=menuInitialized?result.items.map(createMenuCard):starterCards;
    menuGrid.replaceChildren(...cards,viewMoreButton);filterMenuCards();
    document.querySelectorAll('.admin-item-actions').forEach(el=>el.classList.toggle('hidden',!isMenuAdmin||!menuInitialized));updateInitControls();renderAdminMenuList();
  }catch(error){if(version!==menuLoadVersion)return;note.textContent=originalNote+' Live menu temporarily unavailable; please confirm availability with the store.';if(isMenuAdmin)throw error;console.warn('Live menu unavailable.');}
}
async function loadDatabaseOffers(){databaseOffers=await apiRequest('/offers');renderPublicOffers();if(isMenuAdmin){adminOffers=await apiRequest('/offers?all=1');renderAdminOffers();}}
async function refreshAdmin(){const results=await Promise.allSettled([loadDatabaseMenu(),loadDatabaseOffers()]);const errors=results.filter(x=>x.status==='rejected');if(errors.length)throw new Error(errors.map(x=>x.reason.message).join(' / '));}
function openAdminDashboard(){if(!isMenuAdmin)return;adminDashboard.classList.add('open');adminDashboard.setAttribute('aria-hidden','false');updateInitControls();renderAdminMenuList();renderAdminOffers();}
function closeAdminDashboard(){adminDashboard.classList.remove('open');adminDashboard.setAttribute('aria-hidden','true');}
document.getElementById('admin-dashboard-close').addEventListener('click',closeAdminDashboard);
adminDashboard.addEventListener('click',e=>{if(e.target===adminDashboard)closeAdminDashboard();});
document.querySelectorAll('[data-admin-tab]').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.toggle('active',b===button));document.querySelectorAll('.admin-tab-content').forEach(p=>p.classList.add('hidden'));document.getElementById(`admin-tab-${button.dataset.adminTab}`).classList.remove('hidden');if(button.dataset.adminTab==='audit')loadAudit();
}));
document.getElementById('portal-add-menu').addEventListener('click',()=>{if(menuInitialized){closeAdminDashboard();openAdminEditor();}});
document.getElementById('admin-open-portal').addEventListener('click',openAdminDashboard);
document.getElementById('admin-refresh').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await refreshAdmin();}catch(error){alert(error.message);}finally{b.disabled=false;}});
document.getElementById('admin-logout').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{await apiRequest('/auth/logout',{method:'POST',body:'{}'});setAdmin(false);}catch(error){alert('Sign-out failed: '+error.message);}finally{b.disabled=false;}});
document.querySelectorAll('[data-init-mode]').forEach(b=>b.addEventListener('click',async()=>{const mode=b.dataset.initMode;if(!confirm(mode==='starter'?'Import the original starter menu into the empty database?':'Start with an empty menu? The sample menu will no longer be shown.'))return;const buttons=initBox.querySelectorAll('button');buttons.forEach(x=>x.disabled=true);try{await apiRequest('/menu/initialize',{method:'POST',body:JSON.stringify({mode})});await loadDatabaseMenu();}catch(error){alert(error.message);await loadDatabaseMenu().catch(()=>{});}finally{buttons.forEach(x=>x.disabled=false);}}));
searchField.addEventListener('input',renderAdminMenuList);
function renderAdminMenuList(){
 const list=document.getElementById('admin-menu-list');list.replaceChildren();if(!isMenuAdmin||!menuInitialized){document.getElementById('admin-menu-count').textContent='';return;}
 const query=searchField.value.trim().toLowerCase();const cards=Array.from(menuGrid.querySelectorAll('.menu-card')).filter(c=>`${c.querySelector('h3').textContent} ${c.dataset.category}`.toLowerCase().includes(query));
 document.getElementById('admin-menu-count').textContent=`${cards.length} matching items`;
 if(!cards.length){list.textContent='No menu items found.';return;}
 cards.forEach(card=>{const row=document.createElement('div');row.className='admin-management-row';const copy=document.createElement('div');const title=document.createElement('strong');title.textContent=card.querySelector('h3').textContent;const detail=document.createElement('small');detail.textContent=[card.dataset.category,card.dataset.price].filter(Boolean).join(' · ');copy.append(title,detail);const available=card.dataset.available!=='false';const status=document.createElement('span');status.className='admin-status '+(available?'is-available':'is-unavailable');status.textContent=available?'Available':'Unavailable';
 const edit=document.createElement('button');edit.type='button';edit.textContent='EDIT';edit.onclick=()=>{closeAdminDashboard();openAdminEditor(card);};
 const toggle=document.createElement('button');toggle.type='button';toggle.textContent=available?'MARK UNAVAILABLE':'MARK AVAILABLE';toggle.onclick=async()=>{toggle.disabled=true;try{const item=menuItemFromCard(card);item.available=!available;await apiRequest(`/menu/${card.dataset.id}`,{method:'PUT',body:JSON.stringify(item)});await loadDatabaseMenu();}catch(error){alert(error.message);}finally{toggle.disabled=false;}};
 const remove=document.createElement('button');remove.type='button';remove.textContent='REMOVE';remove.onclick=async()=>{if(!confirm(`Remove "${title.textContent}"?`))return;remove.disabled=true;try{await apiRequest(`/menu/${card.dataset.id}`,{method:'DELETE'});await loadDatabaseMenu();}catch(error){alert(error.message);}finally{remove.disabled=false;}};
 row.append(copy,status,toggle,edit,remove);list.append(row);});
}
function resetOfferForm(){editingOfferId=null;offerForm.reset();offerForm.querySelector('button[type=submit]').textContent='ADD OFFER';}
document.getElementById('admin-offer-cancel').onclick=resetOfferForm;
function renderAdminOffers(){const list=document.getElementById('admin-offer-list');list.replaceChildren();if(!isMenuAdmin)return;adminOffers.forEach(offer=>{const row=document.createElement('div');row.className='admin-management-row';const copy=document.createElement('div');const title=document.createElement('strong');title.textContent=offer.title;const details=document.createElement('small');details.textContent=[offer.description,offer.valid,offer.expiresAt?`Expires ${new Date(offer.expiresAt).toLocaleString()}`:'',offer.expiresAt&&Date.parse(offer.expiresAt)<=Date.now()?'Expired':''].filter(Boolean).join(' · ');copy.append(title,details);const edit=document.createElement('button');edit.type='button';edit.textContent='EDIT';edit.onclick=()=>{editingOfferId=offer._id;document.getElementById('admin-offer-title').value=offer.title;document.getElementById('admin-offer-description').value=offer.description||'';document.getElementById('admin-offer-valid').value=offer.valid||'';const expiry=document.getElementById('admin-offer-expiry');if(offer.expiresAt){const d=new Date(offer.expiresAt);expiry.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}else expiry.value='';offerForm.querySelector('button[type=submit]').textContent='SAVE OFFER';};const remove=document.createElement('button');remove.type='button';remove.textContent='REMOVE';remove.onclick=async()=>{if(!confirm(`Remove "${offer.title}"?`))return;remove.disabled=true;try{await apiRequest(`/offers/${offer._id}`,{method:'DELETE'});if(editingOfferId===offer._id)resetOfferForm();await loadDatabaseOffers();}catch(error){alert(error.message);}finally{remove.disabled=false;}};row.append(copy,edit,remove);list.append(row);});}
function renderPublicOffers(){const host=document.getElementById('public-offers-list');host.replaceChildren();databaseOffers.filter(o=>!o.expiresAt||Date.parse(o.expiresAt)>Date.now()).forEach(offer=>{const card=document.createElement('article');card.className='public-offer-card';const title=document.createElement('h4');title.textContent=offer.title;const desc=document.createElement('p');desc.textContent=offer.description||'';const valid=document.createElement('small');valid.textContent=offer.valid||'';card.append(title,desc,valid);host.append(card);});}
offerForm.addEventListener('submit',async event=>{event.preventDefault();if(!isMenuAdmin)return;const expiry=document.getElementById('admin-offer-expiry').value;const offer={title:document.getElementById('admin-offer-title').value.trim(),description:document.getElementById('admin-offer-description').value.trim(),valid:document.getElementById('admin-offer-valid').value.trim(),expiresAt:expiry?new Date(expiry).toISOString():null};const b=offerForm.querySelector('button[type=submit]');b.disabled=true;try{await apiRequest(editingOfferId?`/offers/${editingOfferId}`:'/offers',{method:editingOfferId?'PUT':'POST',body:JSON.stringify(offer)});resetOfferForm();await loadDatabaseOffers();}catch(error){alert(error.message);}finally{b.disabled=false;}});
async function loadAudit(){const list=document.getElementById('admin-audit-list');list.textContent='Loading activity…';try{const items=await apiRequest('/audit');list.replaceChildren();if(!items.length)list.textContent='No activity recorded yet.';items.forEach(item=>{const row=document.createElement('div');row.className='admin-management-row';row.textContent=`${new Date(item.createdAt).toLocaleString()} · ${item.username} · ${item.action} · ${item.entity} ${item.entityId||''}`;list.append(row);});}catch(error){list.textContent=error.message;}}
document.getElementById('admin-item-upload').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;const save=adminForm.querySelector('button[type=submit]');save.disabled=true;try{if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10000000)throw new Error('Choose a JPEG, PNG or WebP under 10 MB.');const bitmap=await createImageBitmap(file);const scale=Math.min(1,1000/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();let data=canvas.toDataURL('image/jpeg',.85);if(data.length>1000000)data=canvas.toDataURL('image/jpeg',.55);if(data.length>1000000)throw new Error('Image is too large after compression.');document.getElementById('admin-item-image').value=data;}catch(error){alert(error.message);event.target.value='';}finally{save.disabled=false;}});
filterMenuCards();
(async()=>{await Promise.allSettled([loadDatabaseMenu(),loadDatabaseOffers()]);try{const session=await apiRequest('/auth/session');if(session.authenticated){setAdmin(true, session.username);await refreshAdmin();}}catch(error){console.warn('Admin session unavailable.');}})();

// Play the promotional video automatically when the website opens.
const videoAdPopup = document.getElementById('video-ad-popup');
const videoAdPlayer = document.getElementById('video-ad-player');
const videoAdSound = document.getElementById('video-ad-sound');
const closeVideoAd = () => {
  if (!videoAdPopup) return;
  videoAdPopup.classList.remove('open');
  videoAdPopup.setAttribute('aria-hidden', 'true');
  videoAdPlayer.pause();
  document.body.style.overflow = '';
};
if (videoAdPopup && videoAdPlayer) {
  videoAdPopup.classList.add('open');
  videoAdPopup.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  const adPlayback = videoAdPlayer.play();
  if (adPlayback && typeof adPlayback.catch === 'function') adPlayback.catch(() => {});
  document.getElementById('video-ad-close').addEventListener('click', closeVideoAd);
  videoAdPopup.addEventListener('click', event => { if (event.target === videoAdPopup) closeVideoAd(); });
  videoAdSound.addEventListener('click', () => {
    videoAdPlayer.muted = !videoAdPlayer.muted;
    videoAdSound.setAttribute('aria-label', videoAdPlayer.muted ? 'Turn sound on' : 'Turn sound off');
    videoAdSound.setAttribute('aria-pressed', String(!videoAdPlayer.muted));
    if (!videoAdPlayer.paused) return;
    const playback = videoAdPlayer.play();
    if (playback && typeof playback.catch === 'function') playback.catch(() => {});
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeVideoAd(); });
}
