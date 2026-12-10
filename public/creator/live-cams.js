const directory = document.querySelector('.live-directory');
const grid = directory.querySelector('.live-grid');
const cards = [...grid.querySelectorAll('.live-card')];
const search = directory.querySelector('#room-search');
const sort = directory.querySelector('#room-sort');
const savedOnly = directory.querySelector('#saved-only');
const results = directory.querySelector('.live-results');
const empty = directory.querySelector('.live-empty');
const dialog = directory.querySelector('.live-room-dialog');
const storageKey = 'sinfinity-saved-rooms';

function loadSavedRooms() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

const saved = loadSavedRooms();

function updateRooms() {
  const category = directory.querySelector('[name="room-category"]:checked').value;
  const query = search.value.trim().toLowerCase();
  const ordered = sort.value === 'name'
    ? [...cards].sort((first, second) => first.querySelector('strong').textContent.localeCompare(second.querySelector('strong').textContent))
    : cards;
  let visible = 0;
  for (const card of ordered) {
    const match = (category === 'All rooms' || card.dataset.category === category)
      && (!savedOnly.checked || saved.has(card.dataset.room))
      && (card.querySelector('.room-info').textContent + ' ' + card.dataset.category).toLowerCase().includes(query);
    card.hidden = !match;
    if (match) visible++;
    grid.append(card);
  }
  results.textContent = visible === 1 ? '1 room' : visible + ' rooms';
  empty.hidden = visible > 0;
}

for (const card of cards) {
  const title = card.querySelector('strong').textContent;
  const open = card.querySelector('.room-open');
  const save = card.querySelector('.room-save');
  const room = card.dataset.room;

  function showSavedState() {
    const isSaved = saved.has(room);
    save.setAttribute('aria-pressed', String(isSaved));
    save.textContent = isSaved ? '♥' : '♡';
  }

  open.disabled = false;
  save.disabled = false;
  showSavedState();
  open.addEventListener('click', () => {
    dialog.querySelector('h2').textContent = title;
    dialog.showModal();
  });
  save.addEventListener('click', () => {
    if (saved.has(room)) saved.delete(room);
    else saved.add(room);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...saved]));
    } catch {
      // The current page can still remember rooms if browser storage is unavailable.
    }
    showSavedState();
    if (savedOnly.checked) {
      updateRooms();
      savedOnly.focus();
    }
  });
}

directory.querySelector('#room-close').addEventListener('click', () => dialog.close());
directory.querySelector('.live-sidebar').addEventListener('change', updateRooms);
sort.addEventListener('change', updateRooms);
search.addEventListener('input', updateRooms);
directory.querySelector('.live-sidebar').hidden = false;
directory.querySelector('.live-toolbar').hidden = false;
results.hidden = false;
updateRooms();
