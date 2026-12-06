(() => {
  const home = document.querySelector('.learning-home');
  if (!home) return;
  const filters = home.querySelector('.learning-filters');
  const search = home.querySelector('#learning-search');
  const topics = [...home.querySelectorAll('.learning-topic')];
  const buttons = [...home.querySelectorAll('[data-category]')];
  let category = 'all';
  const normalize = text => text.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  function apply() {
    const query = normalize(search.value);
    let count = 0;
    topics.forEach(topic => {
      const visible = (category === 'all' || topic.dataset.topicCategory === category) && normalize(topic.textContent).includes(query);
      topic.hidden = !visible;
      if (visible) count++;
    });
    home.querySelector('#learning-empty').hidden = count > 0;
    home.querySelector('#learning-results').textContent = `학습 상황 ${count}개`;
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.category === category)));
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category;
    if (category === 'all') search.value = '';
    apply();
  }));
  search.addEventListener('input', apply);
  filters.hidden = false;
  apply();
})();
