const FIXED_CATEGORIES = [
  { label: 'All',         apiCategories: null },
  { label: 'Main Course', apiCategories: ['Beef', 'Chicken', 'Lamb', 'Pasta', 'Pork', 'Seafood', 'Miscellaneous', 'Goat', 'Vegan', 'Vegetarian'] },
  { label: 'Breakfast',   apiCategories: ['Breakfast'] },
  { label: 'Dessert',     apiCategories: ['Dessert'] },
  { label: 'Appetizer',   apiCategories: ['Starter'] },
  { label: 'Snack',       apiCategories: ['Side'] },
];

let recipes = [];
let filteredRecipes = [];
let favorites = [];
try { favorites = JSON.parse(localStorage.getItem('recipeFavorites') || '[]'); } catch(e) { favorites = []; }

let selectedCategory = 'All';
let selectedAreas = [];
let currentDetailId = null;
let previousPage = 'browse';



document.addEventListener('click', function(e) {
  if (!e.target.closest('.relative')) {
    document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
  }
});

function toggleDropdown(id) {
  const el = document.getElementById(id);
  const isOpen = el.classList.contains('open');
  document.querySelectorAll('.dropdown.open').forEach(d => d.classList.remove('open'));
  if (!isOpen) el.classList.add('open');
}



function saveFavorites() {
  try { localStorage.setItem('recipeFavorites', JSON.stringify(favorites)); } catch(e) {}
}

function isFavorite(id) {
  return favorites.some(f => f.idMeal === id);
}

function toggleFavorite(meal, e) {
  if (e) e.stopPropagation();
  if (isFavorite(meal.idMeal)) {
    favorites = favorites.filter(f => f.idMeal !== meal.idMeal);
  } else {
    favorites.push(meal);
  }
  saveFavorites();
  updateFavCount();
  updateHeartButtons(meal.idMeal);
}

function toggleFavFromDetail() {
  const meal = recipes.find(r => r.idMeal === currentDetailId) || favorites.find(r => r.idMeal === currentDetailId);
  if (!meal) return;
  toggleFavorite(meal, null);
  updateDetailFavBtn();
}

function updateDetailFavBtn() {
  const btn = document.getElementById('detail-fav-btn');
  const txt = document.getElementById('detail-fav-text');
  if (!btn || !currentDetailId) return;
  if (isFavorite(currentDetailId)) {
    btn.classList.add('active');
    txt.textContent = 'Remove from Favorites';
  } else {
    btn.classList.remove('active');
    txt.textContent = 'Add to Favorites';
  }
}

function updateHeartButtons(id) {
  document.querySelectorAll(`[data-meal-id="${id}"]`).forEach(btn => {
    if (isFavorite(id)) btn.classList.add('active');
    else btn.classList.remove('active');
  });
  if (document.getElementById('page-favorites').style.display !== 'none') renderFavorites();
}

function updateFavCount() {
  const count = favorites.length;
  const el = document.getElementById('fav-count');
  if (count > 0) { el.style.display = 'flex'; el.textContent = count; }
  else el.style.display = 'none';
}


function showSpinner() {
  const grid = document.getElementById('recipe-grid');
  grid.innerHTML = '';
  const wrapper = document.createElement('div');
  wrapper.className = 'col-span-full flex justify-center py-16';
  const spinner = document.createElement('div');
  spinner.className = 'w-14 h-14 border-4 border-gray-300 border-t-black rounded-full animate-spin';
  wrapper.appendChild(spinner);
  grid.appendChild(wrapper);
}


function getIngredients(meal) {
  const list = [];
  for (let i = 1; i <= 20; i++) {
    const ing = meal[`strIngredient${i}`];
    const meas = meal[`strMeasure${i}`];
    if (ing && ing.trim()) list.push({ ingredient: ing.trim(), measure: (meas || '').trim() });
  }
  return list;
}



function buildCategoryDropdown() {
  const dd = document.getElementById('cat-dropdown');
  dd.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'px-4 pt-2 pb-1 text-xs text-gray-400 font-semibold uppercase tracking-wide';
  header.textContent = 'Category';
  dd.appendChild(header);

  FIXED_CATEGORIES.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'cat-opt w-full text-left px-4 py-2.5 text-sm hover:bg-gray-50 flex items-center justify-between text-gray-700';
    const isSelected = selectedCategory === cat.label;

    const span = document.createElement('span');
    span.textContent = cat.label;

    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', `w-4 h-4 cat-check ${isSelected ? '' : 'invisible'}`);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('viewBox', '0 0 24 24');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-width', '2.5');
    path.setAttribute('d', 'M5 13l4 4L19 7');
    svg.appendChild(path);

    btn.appendChild(span);
    btn.appendChild(svg);
    btn.addEventListener('click', () => setCategory(cat.label));
    dd.appendChild(btn);
  });
}

function buildAreaDropdown() {
  const areas = [...new Set(recipes.map(r => r.strArea).filter(Boolean))].sort();
  const list = document.getElementById('area-list');
  list.innerHTML = '';
  areas.forEach(area => {
    const label = document.createElement('label');
    label.className = 'flex items-center gap-3 px-4 py-2 hover:bg-gray-50 cursor-pointer';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = area;
    checkbox.className = 'area-cb w-4 h-4 rounded border-gray-300 accent-gray-900';
    if (selectedAreas.includes(area)) checkbox.checked = true;
    checkbox.addEventListener('change', onAreaChange);

    const spanText = document.createElement('span');
    spanText.className = 'text-sm text-gray-700';
    spanText.textContent = area;

    label.appendChild(checkbox);
    label.appendChild(spanText);
    list.appendChild(label);
  });
}

function onAreaChange() {
  selectedAreas = [...document.querySelectorAll('.area-cb:checked')].map(cb => cb.value);
  const countEl = document.getElementById('area-count');
  if (selectedAreas.length > 0) { countEl.style.display = 'flex'; countEl.textContent = selectedAreas.length; }
  else countEl.style.display = 'none';
  filterRecipes();
}

function setCategory(catLabel) {
  selectedCategory = catLabel;
  document.getElementById('cat-label').textContent = catLabel;

  document.querySelectorAll('.cat-check').forEach(el => el.classList.add('invisible'));
  document.querySelectorAll('.cat-opt').forEach(btn => {
    if (btn.querySelector('span').textContent === catLabel) {
      btn.querySelector('.cat-check').classList.remove('invisible');
    }
  });

  document.getElementById('cat-dropdown').classList.remove('open');
  filterRecipes();
}


function filterRecipes() {
  const ingVal = document.getElementById('ingredient-input').value.toLowerCase().trim();
  const areaVal = selectedAreas;

  const catObj = FIXED_CATEGORIES.find(c => c.label === selectedCategory);
  const apiCats = catObj ? catObj.apiCategories : null;

  filteredRecipes = recipes.filter(meal => {
    const matchesCat = !apiCats || apiCats.includes(meal.strCategory);
    const matchesArea = areaVal.length === 0 || areaVal.includes(meal.strArea);

    let matchesIng = true;
    if (ingVal) {
      const ings = getIngredients(meal).map(i => i.ingredient.toLowerCase());
      matchesIng = ings.some(i => i.includes(ingVal));
    }

    return matchesCat && matchesArea && matchesIng;
  });

  renderRecipes(filteredRecipes);
}


function createCard(meal, clickHandler) {
  const isFav = isFavorite(meal.idMeal);
  const svgNS = 'http://www.w3.org/2000/svg';

  const card = document.createElement('div');
  card.className = 'card bg-white rounded-2xl overflow-hidden shadow-sm relative';

  const imgWrapper = document.createElement('div');
  imgWrapper.className = 'relative';

  const img = document.createElement('img');
  img.src = meal.strMealThumb || '';
  img.alt = meal.strMeal || '';
  img.className = 'w-full h-52 object-cover';

  const heartBtn = document.createElement('button');
  heartBtn.dataset.mealId = meal.idMeal;
  heartBtn.className = `heart-btn ${isFav ? 'active' : ''} absolute top-3 right-3 w-9 h-9 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm hover:border-gray-400`;

  const heartSvg = document.createElementNS(svgNS, 'svg');
  heartSvg.setAttribute('class', 'w-4 h-4 heart-icon');
  heartSvg.setAttribute('fill', isFav ? 'black' : 'none');
  heartSvg.setAttribute('stroke', isFav ? 'black' : 'currentColor');
  heartSvg.setAttribute('viewBox', '0 0 24 24');
  const heartPath = document.createElementNS(svgNS, 'path');
  heartPath.setAttribute('stroke-linecap', 'round');
  heartPath.setAttribute('stroke-linejoin', 'round');
  heartPath.setAttribute('stroke-width', '2');
  heartPath.setAttribute('d', 'M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z');
  heartSvg.appendChild(heartPath);
  heartBtn.appendChild(heartSvg);

  imgWrapper.appendChild(img);
  imgWrapper.appendChild(heartBtn);

  const body = document.createElement('div');
  body.className = 'p-5';

  const meta = document.createElement('div');
  meta.className = 'flex items-center justify-between mb-3';

  const catBadge = document.createElement('span');
  catBadge.className = 'bg-black text-white text-xs px-3 py-1 rounded-full';
  catBadge.textContent = meal.strCategory || '';

  const areaSpan = document.createElement('span');
  areaSpan.className = 'text-sm text-gray-500';
  areaSpan.textContent = meal.strArea || '';

  meta.appendChild(catBadge);
  meta.appendChild(areaSpan);

  const title = document.createElement('h3');
  title.className = 'text-xl font-bold mb-4 line-clamp-2';
  title.textContent = meal.strMeal || '';

  const viewBtn = document.createElement('button');
  viewBtn.className = 'view-btn w-full bg-black text-white py-3 rounded-xl hover:bg-gray-800 transition text-sm font-medium';
  viewBtn.textContent = 'View Recipe';

  body.appendChild(meta);
  body.appendChild(title);
  body.appendChild(viewBtn);

  card.appendChild(imgWrapper);
  card.appendChild(body);

  heartBtn.addEventListener('click', e => toggleFavorite(meal, e));
  viewBtn.addEventListener('click', e => { e.stopPropagation(); clickHandler(meal.idMeal); });
  card.addEventListener('click', () => clickHandler(meal.idMeal));

  return card;
}

function renderRecipes(data) {
  const grid = document.getElementById('recipe-grid');
  const noRes = document.getElementById('no-results');
  const countEl = document.getElementById('result-count');
  grid.innerHTML = '';

  if (!data || data.length === 0) {
    noRes.classList.remove('hidden');
    countEl.textContent = '0 recipes found';
    return;
  }

  noRes.classList.add('hidden');
  countEl.textContent = `${data.length} recipe${data.length !== 1 ? 's' : ''} found`;
  data.forEach(meal => grid.appendChild(createCard(meal, showRecipeDetail)));
}

function renderFavorites() {
  const grid = document.getElementById('fav-grid');
  const empty = document.getElementById('fav-empty');
  grid.innerHTML = '';

  if (favorites.length === 0) { empty.style.display = 'block'; return; }
  empty.style.display = 'none';
  favorites.forEach(meal => grid.appendChild(createCard(meal, showRecipeDetail)));
}


function showRecipeDetail(id) {
  const meal = recipes.find(r => r.idMeal === id) || favorites.find(r => r.idMeal === id);
  if (!meal) return;

  currentDetailId = id;
  previousPage = document.getElementById('page-browse').style.display !== 'none' ? 'browse' : 'favorites';

  document.getElementById('page-browse').style.display = 'none';
  document.getElementById('page-favorites').style.display = 'none';
  document.getElementById('page-detail').style.display = 'block';

  updateNavBtns('detail');
  updateDetailFavBtn();

  const ings = getIngredients(meal);
  const instructions = meal.strInstructions
    ? meal.strInstructions.split('\r\n').filter(s => s.trim())
    : [];

  const dc = document.getElementById('detail-content');
  dc.innerHTML = '';

  const svgNS = 'http://www.w3.org/2000/svg';

  const outerCard = document.createElement('div');
  outerCard.className = 'bg-white rounded-3xl overflow-hidden shadow-lg';

  const heroSection = document.createElement('div');
  heroSection.className = 'relative';

  const heroImg = document.createElement('img');
  heroImg.src = meal.strMealThumb || '';
  heroImg.alt = meal.strMeal || '';
  heroImg.className = 'w-full h-80 md:h-96 object-cover';

  const overlay = document.createElement('div');
  overlay.className = 'absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent';

  const heroTextBox = document.createElement('div');
  heroTextBox.className = 'absolute bottom-0 left-0 p-8';

  const badgesDiv = document.createElement('div');
  badgesDiv.className = 'flex gap-2 mb-3';

  const catBadge = document.createElement('span');
  catBadge.className = 'px-3 py-1 bg-white/20 backdrop-blur-sm text-white text-sm rounded-full border border-white/30';
  catBadge.textContent = meal.strCategory || '';
  badgesDiv.appendChild(catBadge);

  if (meal.strArea) {
    const areaBadge = document.createElement('span');
    areaBadge.className = 'px-3 py-1 bg-white/20 backdrop-blur-sm text-white text-sm rounded-full border border-white/30';
    areaBadge.textContent = meal.strArea;
    badgesDiv.appendChild(areaBadge);
  }

  const heroTitle = document.createElement('h2');
  heroTitle.className = 'serif text-4xl font-bold text-white mb-2';
  heroTitle.textContent = meal.strMeal || '';

  heroTextBox.appendChild(badgesDiv);
  heroTextBox.appendChild(heroTitle);

  heroSection.appendChild(heroImg);
  heroSection.appendChild(overlay);
  heroSection.appendChild(heroTextBox);

  const statsWrapper = document.createElement('div');
  statsWrapper.className = 'border-b border-gray-100';
  const statsGrid = document.createElement('div');
  statsGrid.className = 'grid grid-cols-2 md:grid-cols-4 divide-x divide-gray-100';

  const statsData = [
    { icon: '<circle cx="12" cy="12" r="10" stroke-width="2"/><path stroke-linecap="round" stroke-width="2" d="M12 6v6l4 2"/>', label: 'Cook Time', value: '30 minutes' },
    { icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0"/>', label: 'Servings', value: '4 people' },
    { icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z"/>', label: 'Difficulty', value: 'Medium' },
    { icon: '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4m0 0L7 13m0 0l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17"/>', label: 'Ingredients', value: `${ings.length} items` },
  ];

  statsData.forEach(stat => {
    const cell = document.createElement('div');
    cell.className = 'p-5 text-center';

    const iconSvg = document.createElementNS(svgNS, 'svg');
    iconSvg.setAttribute('class', 'w-5 h-5 text-gray-400 mx-auto mb-1');
    iconSvg.setAttribute('fill', 'none');
    iconSvg.setAttribute('stroke', 'currentColor');
    iconSvg.setAttribute('viewBox', '0 0 24 24');
    iconSvg.innerHTML = stat.icon; // static SVG path strings — not user data

    const labelEl = document.createElement('p');
    labelEl.className = 'text-xs text-gray-400 mb-0.5';
    labelEl.textContent = stat.label;

    const valueEl = document.createElement('p');
    valueEl.className = 'font-semibold text-gray-900 text-sm';
    valueEl.textContent = stat.value;

    cell.appendChild(iconSvg);
    cell.appendChild(labelEl);
    cell.appendChild(valueEl);
    statsGrid.appendChild(cell);
  });

  statsWrapper.appendChild(statsGrid);

  const bodyDiv = document.createElement('div');
  bodyDiv.className = 'p-8';

  const twoCol = document.createElement('div');
  twoCol.className = 'grid md:grid-cols-2 gap-8';

  const ingCol = document.createElement('div');
  ingCol.className = 'bg-gray-50 rounded-2xl p-6';

  const ingHeading = document.createElement('h3');
  ingHeading.className = 'text-xl font-semibold mb-5 flex items-center gap-2';
  ingHeading.textContent = 'Ingredients';
  ingCol.appendChild(ingHeading);

  const ingList = document.createElement('ul');
  ingList.className = 'space-y-2';

  ings.forEach(i => {
    const li = document.createElement('li');
    li.className = 'flex items-center gap-3 py-2 border-b border-gray-200 last:border-0';

    const dot = document.createElement('span');
    dot.className = 'w-2 h-2 bg-black rounded-full flex-shrink-0';

    const text = document.createElement('span');
    text.className = 'text-sm text-gray-700';

    const measureStrong = document.createElement('span');
    measureStrong.className = 'font-medium';
    measureStrong.textContent = i.measure;

    const ingredientText = document.createTextNode(' ' + i.ingredient);

    text.appendChild(measureStrong);
    text.appendChild(ingredientText);

    li.appendChild(dot);
    li.appendChild(text);
    ingList.appendChild(li);
  });

  ingCol.appendChild(ingList);

  const instrCol = document.createElement('div');

  const instrHeading = document.createElement('h3');
  instrHeading.className = 'text-xl font-semibold mb-5 flex items-center gap-2';
  instrHeading.textContent = 'Instructions';
  instrCol.appendChild(instrHeading);

  const instrDiv = document.createElement('div');
  instrDiv.className = 'space-y-4';

  if (instructions.length > 0) {
    instructions.slice(0, 10).forEach((step, idx) => {
      const stepDiv = document.createElement('div');
      stepDiv.className = 'flex gap-4';

      const numBadge = document.createElement('span');
      numBadge.className = 'w-7 h-7 bg-black text-white rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold';
      numBadge.textContent = idx + 1;

      const stepText = document.createElement('p');
      stepText.className = 'text-sm text-gray-600 leading-relaxed pt-0.5';
      stepText.textContent = step;

      stepDiv.appendChild(numBadge);
      stepDiv.appendChild(stepText);
      instrDiv.appendChild(stepDiv);
    });
  } else {
    const fallback = document.createElement('p');
    fallback.className = 'text-sm text-gray-600 leading-relaxed';
    fallback.textContent = meal.strInstructions || 'No instructions available.';
    instrDiv.appendChild(fallback);
  }

  instrCol.appendChild(instrDiv);

  twoCol.appendChild(ingCol);
  twoCol.appendChild(instrCol);
  bodyDiv.appendChild(twoCol);

  if (meal.strYoutube) {
    const ytSection = document.createElement('div');
    ytSection.className = 'mt-8 pt-8 border-t border-gray-100';

    const ytLink = document.createElement('a');
    ytLink.href = meal.strYoutube;
    ytLink.target = '_blank';
    ytLink.rel = 'noopener noreferrer';
    ytLink.className = 'inline-flex items-center gap-2 px-5 py-3 bg-red-600 text-white rounded-xl text-sm font-medium hover:bg-red-700 transition-colors';

    const ytIconSvg = document.createElementNS(svgNS, 'svg');
    ytIconSvg.setAttribute('class', 'w-5 h-5');
    ytIconSvg.setAttribute('fill', 'currentColor');
    ytIconSvg.setAttribute('viewBox', '0 0 24 24');
    const ytPath = document.createElementNS(svgNS, 'path');
    ytPath.setAttribute('d', 'M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z');
    ytIconSvg.appendChild(ytPath);

    const ytText = document.createTextNode('Watch on YouTube');
    ytLink.appendChild(ytIconSvg);
    ytLink.appendChild(ytText);
    ytSection.appendChild(ytLink);
    bodyDiv.appendChild(ytSection);
  }

  outerCard.appendChild(heroSection);
  outerCard.appendChild(statsWrapper);
  outerCard.appendChild(bodyDiv);
  dc.appendChild(outerCard);
}


function showPage(page) {
  document.getElementById('page-browse').style.display = page === 'browse' ? 'block' : 'none';
  document.getElementById('page-favorites').style.display = page === 'favorites' ? 'block' : 'none';
  document.getElementById('page-detail').style.display = page === 'detail' ? 'block' : 'none';
  updateNavBtns(page);
  if (page === 'favorites') renderFavorites();
}

function goBack() {
  showPage(previousPage);
}

function updateNavBtns(page) {
  const browse = document.getElementById('nav-browse');
  const fav = document.getElementById('nav-fav');
  browse.classList.toggle('nav-btn-active', page === 'browse');
  browse.classList.toggle('text-gray-600', page !== 'browse');
  browse.classList.toggle('border', page !== 'browse');
  browse.classList.toggle('border-gray-200', page !== 'browse');
  fav.classList.toggle('nav-btn-active', page === 'favorites');
  fav.classList.toggle('text-gray-600', page !== 'favorites');
  fav.classList.toggle('border', page !== 'favorites');
  fav.classList.toggle('border-gray-200', page !== 'favorites');
}



async function fetchAllRecipes() {
  showSpinner();
  try {
    const letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
    const results = await Promise.all(
      letters.map(l =>
        fetch(`https://www.themealdb.com/api/json/v1/1/search.php?f=${l}`)
          .then(r => r.json())
          .then(d => d.meals || [])
          .catch(() => [])
      )
    );
    const allMeals = results.flat();
    const seen = new Set();
    recipes = allMeals.filter(m => {
      if (seen.has(m.idMeal)) return false;
      seen.add(m.idMeal);
      return true;
    });
    filteredRecipes = recipes;
    buildCategoryDropdown();
    buildAreaDropdown();
    renderRecipes(filteredRecipes);
  } catch (err) {
    const grid = document.getElementById('recipe-grid');
    grid.innerHTML = '';
    const errMsg = document.createElement('p');
    errMsg.className = 'col-span-full text-center text-red-500 text-lg py-10';
    errMsg.textContent = 'Something went wrong. Please try again.';
    grid.appendChild(errMsg);
    console.error(err);
  }
}

async function fetchRecipes(query) {
  try {
    showSpinner();
    const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`);
    if (!res.ok) throw new Error('API error');
    const data = await res.json();
    recipes = data.meals || [];
    filteredRecipes = recipes;
    buildCategoryDropdown();
    buildAreaDropdown();
    renderRecipes(filteredRecipes);
  } catch (err) {
    const grid = document.getElementById('recipe-grid');
    grid.innerHTML = '';
    const errMsg = document.createElement('p');
    errMsg.className = 'col-span-full text-center text-red-500 text-lg py-10';
    errMsg.textContent = 'Something went wrong. Please try again.';
    grid.appendChild(errMsg);
    console.error(err);
  }
}


document.getElementById('search-input').addEventListener('keydown', async function(e) {
  if (e.key === 'Enter') {
    const val = this.value.trim();
    if (val) await fetchRecipes(val);
    else await fetchAllRecipes();
  }
});

document.getElementById('ingredient-input').addEventListener('input', filterRecipes);


updateFavCount();
fetchAllRecipes();