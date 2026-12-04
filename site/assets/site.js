const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const folderGroup = document.querySelector('#folders');
const allButton = document.querySelector('#all');
const folders = [...folderGroup.querySelectorAll('.folder')].map((section) => ({
  section,
  heading: section.querySelector('.folder-heading'),
  button: section.querySelector('button'),
  action: section.querySelector('.folder-action span'),
  content: section.querySelector('.reveal'),
}));

const appearanceObserver = 'IntersectionObserver' in window && !reducedMotion.matches
  ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.target.closest('[inert]')) continue;

        entry.target.classList.add('entered');
        appearanceObserver.unobserve(entry.target);
      }
    }, { threshold: .15 })
  : null;

let closeFrame = 0;

function isOpen(folder) {
  return folder.button.getAttribute('aria-expanded') === 'true';
}

function setOpen(folder, open) {
  if (!open && folder.content.contains(document.activeElement)) {
    folder.button.focus({ preventScroll: true });
  }

  folder.section.classList.toggle('is-open', open);
  folder.button.setAttribute('aria-expanded', String(open));
  folder.action.textContent = open ? 'Свернуть' : 'Открыть';
  folder.content.inert = !open;

  if (open) {
    for (const template of folder.content.querySelectorAll('.folder-image')) {
      const image = template.content.firstElementChild;
      template.replaceWith(template.content);
      if (image.closest('.project')) appearanceObserver?.observe(image);
    }
  }
}

function updateAll() {
  const label = folders.every(isOpen) ? 'Свернуть все папки' : 'Раскрыть все папки';
  allButton.setAttribute('aria-label', label);
  allButton.title = label;
}

function stopKeepingTabInView() {
  cancelAnimationFrame(closeFrame);
}

function keepClosingTabInView(folder) {
  const until = performance.now() + 520;

  function pinTab(now) {
    if (isOpen(folder)) return;

    const top = folder.heading.getBoundingClientRect().top;
    if (top < -1) window.scrollBy({ top, behavior: 'instant' });

    if (!reducedMotion.matches && now < until) {
      closeFrame = requestAnimationFrame(pinTab);
    }
  }

  closeFrame = requestAnimationFrame(pinTab);
}

function toggleFolder(folder) {
  stopKeepingTabInView();

  const open = !isOpen(folder);
  const wasPinned = folder.section.getBoundingClientRect().top < -1
    && Math.abs(folder.heading.getBoundingClientRect().top) < 2;

  setOpen(folder, open);
  updateAll();
  if (!open && wasPinned) keepClosingTabInView(folder);
}

for (const folder of folders) {
  folder.heading.querySelector('.folder-head-static').hidden = true;
  folder.button.hidden = false;
  folder.section.classList.add('is-enhanced');
  folder.content.inert = true;
  folder.button.addEventListener('click', () => toggleFolder(folder));
}

allButton.hidden = false;
allButton.addEventListener('click', () => {
  stopKeepingTabInView();

  const open = !folders.every(isOpen);
  for (const folder of folders) {
    setOpen(folder, open);
  }

  updateAll();
  if (open) {
    folders[0].button.focus({ preventScroll: true });
    folderGroup.scrollIntoView({ block: 'start' });
  }
});

for (const link of document.querySelectorAll('a[href^="#"]')) {
  const target = document.getElementById(link.hash.slice(1));
  if (!target) continue;

  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    event.preventDefault();
    stopKeepingTabInView();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start' });
  });
}

for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
  window.addEventListener(event, stopKeepingTabInView, { passive: true });
}

for (const stat of document.querySelectorAll('.stat')) {
  appearanceObserver?.observe(stat);
}

const form = document.querySelector('.form');
const formStatus = form.querySelector('#form-status');
const requiredFields = [...form.querySelectorAll('[required]')];

function isContact(value) {
  const contact = value.replace(/^(?:telegram|whatsapp|тел(?:ефон)?|wa)\s*:\s*/i, '');
  const digits = contact.replace(/[\s().-]/g, '');

  return /^\+?\d{7,15}$/.test(digits)
    || /^@?[a-z][a-z0-9_]{3,31}$/i.test(contact)
    || /^(?:https:\/\/)?(?:t\.me\/[a-z][a-z0-9_]{3,31}|wa\.me\/\d{7,15})\/?$/i.test(contact);
}

function validate(field) {
  const value = field.value.trim();
  const isName = field.name === 'name';
  const error = form.querySelector('#' + field.name + '-error');
  let message = '';

  if (!value) {
    message = isName ? 'Укажите ваше имя.' : 'Укажите телефон или имя пользователя Telegram.';
  } else if (!isName && !isContact(value)) {
    message = 'Введите номер телефона, имя пользователя Telegram или ссылку t.me либо wa.me.';
  }

  field.setCustomValidity(message);
  if (message) {
    field.setAttribute('aria-invalid', 'true');
  } else {
    field.removeAttribute('aria-invalid');
  }
  error.textContent = message;
  error.hidden = !message;

  return !message;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();

  const invalid = requiredFields.filter((field) => !validate(field));
  if (invalid.length) {
    formStatus.textContent = 'Проверьте выделенные поля.';
    invalid[0].focus();
    return;
  }

  formStatus.textContent = 'Данные прошли проверку. Для связи с SKARB напишите в Instagram.';
});

form.addEventListener('input', (event) => {
  formStatus.textContent = '';
  if (event.target.matches('[required][aria-invalid]')) validate(event.target);
});

form.noValidate = true;
form.querySelector('fieldset').disabled = false;
form.querySelector('button').disabled = false;
