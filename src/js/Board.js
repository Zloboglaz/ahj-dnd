import { loadState, saveState } from './storage';

let container = null;
let state = [];

let draggedCard = null;
let placeholder = null;
let startColumn = 0;
let startCard = 0;
let grabOffsetX = 0;
let grabOffsetY = 0;

function createDefaultState() {
  return [
    { id: 'todo', title: 'TODO', cards: [] },
    { id: 'in-progress', title: 'In Progress', cards: [] },
    { id: 'done', title: 'Done', cards: [] },
  ];
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

export function initBoard(root) {
  container = root;
  state = loadState() || createDefaultState();

  container.addEventListener('mousedown', onMouseDown);
  container.addEventListener('click', onClick);
  container.addEventListener('keydown', onKeydown);
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mouseup', onMouseUp);

  render();
}

function render() {
  const columns = state
    .map((column, index) => renderColumn(column, index))
    .join('');

  container.innerHTML = `<div class="board">${columns}</div>`;
  saveState(state);
}

function renderColumn(column, columnIndex) {
  const cards = column.cards
    .map((card, cardIndex) => renderCard(card, cardIndex))
    .join('');

  return `
    <div class="column" data-column-index="${columnIndex}">
      <h2 class="column-title">${column.title}</h2>
      <div class="column-cards">${cards}</div>
      <button class="add-card-btn" type="button">+ Add another card</button>
      <div class="add-card-form hidden">
        <textarea class="add-card-input" placeholder="Введите название карточки"></textarea>
        <button class="add-card-submit" type="button">Add card</button>
      </div>
    </div>
  `;
}

function renderCard(card, cardIndex) {
  return `
    <div class="card" data-card-index="${cardIndex}">
      <span class="card-text">${escapeHtml(card)}</span>
      <button class="card-delete" type="button" aria-label="Удалить карточку">&times;</button>
    </div>
  `;
}

function onClick(event) {
  const addButton = event.target.closest('.add-card-btn');
  if (addButton) {
    openForm(addButton.closest('.column'));
    return;
  }

  const deleteButton = event.target.closest('.card-delete');
  if (deleteButton) {
    const column = deleteButton.closest('.column');
    const card = deleteButton.closest('.card');
    removeCard(column.dataset.columnIndex, card.dataset.cardIndex);
    return;
  }

  const submitButton = event.target.closest('.add-card-submit');
  if (submitButton) {
    const column = submitButton.closest('.column');
    addCard(column.dataset.columnIndex, column.querySelector('.add-card-input').value);
  }
}

function onKeydown(event) {
  if (event.key === 'Enter' && event.target.classList.contains('add-card-input')) {
    event.preventDefault();
    const column = event.target.closest('.column');
    addCard(column.dataset.columnIndex, event.target.value);
  }
}

function openForm(column) {
  column.querySelector('.add-card-btn').classList.add('hidden');
  column.querySelector('.add-card-form').classList.remove('hidden');
  column.querySelector('.add-card-input').focus();
}

function addCard(columnIndex, text) {
  const value = text.trim();
  if (!value) {
    return;
  }
  state[Number(columnIndex)].cards.push(value);
  render();
}

function removeCard(columnIndex, cardIndex) {
  state[Number(columnIndex)].cards.splice(Number(cardIndex), 1);
  render();
}

function onMouseDown(event) {
  if (event.button !== 0) {
    return;
  }

  if (event.target.closest('.card-delete')) {
    return;
  }

  const card = event.target.closest('.card');
  if (!card) {
    return;
  }

  event.preventDefault();

  const columnElement = card.closest('.column');
  startColumn = Number(columnElement.dataset.columnIndex);
  startCard = Number(card.dataset.cardIndex);

  const rect = card.getBoundingClientRect();
  grabOffsetX = event.clientX - rect.left;
  grabOffsetY = event.clientY - rect.top;

  placeholder = document.createElement('div');
  placeholder.className = 'placeholder';
  placeholder.style.height = `${rect.height}px`;

  card.insertAdjacentElement('beforebegin', placeholder);

  card.classList.add('dragged');
  card.style.width = `${rect.width}px`;
  card.style.left = `${event.clientX - grabOffsetX}px`;
  card.style.top = `${event.clientY - grabOffsetY}px`;

  document.body.appendChild(card);
  draggedCard = card;
}

function onMouseMove(event) {
  if (!draggedCard) {
    return;
  }

  draggedCard.style.left = `${event.clientX - grabOffsetX}px`;
  draggedCard.style.top = `${event.clientY - grabOffsetY}px`;

  const position = findInsertPosition(event.clientX, event.clientY);
  if (position) {
    movePlaceholder(position);
  }
}

function onMouseUp(event) {
  if (!draggedCard) {
    return;
  }

  const position = findInsertPosition(event.clientX, event.clientY);

  let targetColumn = startColumn;
  let targetCard = startCard;

  if (position) {
    targetColumn = Number(position.columnElement.dataset.columnIndex);
    targetCard = position.cardIndex;
  }

  draggedCard.remove();
  placeholder.remove();
  draggedCard = null;
  placeholder = null;

  const changed = targetColumn !== startColumn || targetCard !== startCard;

  if (position && changed) {
    const card = state[startColumn].cards.splice(startCard, 1)[0];
    state[targetColumn].cards.splice(targetCard, 0, card);
  }

  render();
}

function findInsertPosition(clientX, clientY) {
  const columns = container.querySelectorAll('.column');

  for (const column of columns) {
    const rect = column.getBoundingClientRect();

    if (
      clientX < rect.left
      || clientX > rect.right
      || clientY < rect.top
      || clientY > rect.bottom
    ) {
      continue;
    }

    const cards = column.querySelectorAll('.column-cards .card');
    let cardIndex = cards.length;

    for (let i = 0; i < cards.length; i += 1) {
      const cardRect = cards[i].getBoundingClientRect();
      const middle = cardRect.top + cardRect.height / 2;

      if (clientY < middle) {
        cardIndex = i;
        break;
      }
    }

    return { columnElement: column, cardIndex };
  }

  return null;
}

function movePlaceholder(position) {
  const cardsContainer = position.columnElement.querySelector('.column-cards');
  const cards = cardsContainer.querySelectorAll('.card');
  const beforeCard = cards[position.cardIndex];

  if (beforeCard) {
    cardsContainer.insertBefore(placeholder, beforeCard);
  } else {
    cardsContainer.appendChild(placeholder);
  }
}
