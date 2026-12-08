(() => {
  const experience = document.body.dataset.experience;

  function disclose(form, label) {
    if (!form || form.closest('details')) return;
    const panel = document.createElement('details');
    panel.className = 'evolve-disclosure';
    const summary = document.createElement('summary');
    summary.textContent = label;
    form.before(panel);
    panel.append(summary, form);
  }

  const forms = {
    member: {plannerForm: 'Edit this day', workoutForm: 'Build a workout', mealForm: 'Plan a meal',
      lifeForm: 'Log lifestyle activity', measureForm: 'Add measurements', redeemForm: 'Redeem a code',
      privateForm: 'Request a private session', contactPrefs: 'Edit contact preferences', profileForm: 'Edit profile'},
    trainer: {programme: 'Create or edit a programme'},
    admin: {assignment: 'Assign a client', classForm: 'Create or edit a class',
      mediaForm: 'Add or edit content', codeForm: 'Create an access code'},
    coaching: {message: 'Write a private message', programme: 'Create or edit a programme'},
    visitor: {contactForm: 'Write a WhatsApp enquiry', v30PublicContact: 'Send a secure enquiry'}
  };
  for (const [id, label] of Object.entries(forms[experience] || {})) {
    disclose(document.getElementById(id), label);
  }

  if (experience === 'member') {
    const habits = document.getElementById('habits');
    const meter = document.getElementById('meter');
    if (habits && meter) {
      const ring = document.createElement('div');
      ring.className = 'evolve-habit-ring';
      ring.setAttribute('aria-hidden', 'true');
      const count = document.createElement('strong');
      ring.append(count);
      meter.after(ring);
      meter.setAttribute('aria-label', 'Daily habits selected');
      const update = () => {
        count.textContent = meter.value + '/' + meter.max;
        ring.style.setProperty('--completion', (meter.position * 100) + '%');
      };
      new MutationObserver(update).observe(meter, {attributes: true, attributeFilter: ['value', 'max']});
      update();
    }
  }

  const studio = document.getElementById('studio');
  if (!studio || !['trainer', 'admin', 'coaching'].includes(experience)) return;
  const screens = [...studio.querySelectorAll(':scope > section')];
  if (!screens.length) return;
  const navigation = document.createElement('nav');
  navigation.className = 'evolve-workspace-nav';
  navigation.setAttribute('aria-label', 'Studio sections');
  const shared = [...studio.children].filter(node => node.matches('button, .actions') ||
    node.querySelector('#logout, #refresh') && !screens.includes(node));
  const overview = [...studio.children].filter(node => !screens.includes(node) && !shared.includes(node));
  // The assigned client controls both the message and programme lists.
  if (experience !== 'admin') {
    const client = document.getElementById('client');
    const controls = client?.closest('section');
    controls?.classList.add('evolve-client-context');
  }
  const labels = {
    admin: ['Members', 'Classes', 'Library', 'Access codes', 'Client CRM', 'Appointments'],
    trainer: ['Clients', 'Client workspace', 'Programmes'],
    coaching: ['Clients', 'Messages', 'Programmes']
  }[experience];
  const sections = screens.map((section, index) => {
    section.id ||= 'studio-' + labels[index].toLowerCase().replaceAll(' ', '-');
    return {id: section.id, label: labels[index], nodes: [section]};
  });
  if (experience === 'admin') {
    const shortcuts = document.createElement('div');
    shortcuts.className = 'admin-shortcuts';
    for (const screen of sections) {
      const link = document.createElement('a');
      link.href = '#' + screen.id;
      link.textContent = screen.label;
      shortcuts.append(link);
    }
    studio.prepend(shortcuts);
    overview.unshift(shortcuts);
  }
  if (experience === 'admin') sections.unshift({id: 'studio-overview', label: 'Overview', nodes: overview});
  const links = sections.map(({id, label}) => {
    const link = document.createElement('a');
    link.href = '#' + id;
    link.textContent = label;
    navigation.append(link);
    return link;
  });
  studio.prepend(navigation);
  function showScreen() {
    const current = sections.findIndex(({id}) => location.hash === '#' + id);
    const active = Math.max(0, current);
    sections.forEach(({nodes}, index) => {
      for (const node of nodes) node.classList.toggle('evolve-inactive-screen', index !== active && !node.classList.contains('evolve-client-context'));
      if (index === active) links[index].setAttribute('aria-current', 'location');
      else links[index].removeAttribute('aria-current');
    });
  }
  if (experience === 'admin') {
    new MutationObserver(records => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node instanceof HTMLElement && !overview.includes(node)) overview.push(node);
        }
      }
      showScreen();
    }).observe(studio, {childList: true});
  }
  window.addEventListener('hashchange', showScreen);
  showScreen();
})();
