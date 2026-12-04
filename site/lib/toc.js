// Builds the side table of contents (and the collapsed one for narrow screens) from h2/h3, numbers the headings,
// and highlights the section currently in view.
(function () {
  const heads = [...document.querySelectorAll('main h2[id], main h3[id]')];
  const toc = document.getElementById('toc'), mob = document.getElementById('toc-mobile');
  const top = document.createElement('ol');
  let n2 = 0, n3 = 0, sub = null;
  const links = [];
  for (const h of heads) {
    const isRef = h.id === 'references';
    let num = '';
    if (h.tagName === 'H2') { if (!isRef) { n2++; n3 = 0; num = `${n2}`; } }
    else { num = `${n2}.${n3++}`; }
    const text = h.textContent;
    if (num) h.insertAdjacentHTML('afterbegin', `<span class="num">${num}</span>`);
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = '#' + h.id; a.textContent = num ? `${num}  ${text}` : text; li.append(a); links.push([a, h]);
    if (h.tagName === 'H2') { top.append(li); sub = null; }
    else { if (!sub) { sub = document.createElement('ol'); top.lastElementChild.append(sub); } sub.append(li); }
  }
  toc.innerHTML = '<div class="toc-head">Contents</div>'; toc.append(top);
  mob.append(top.cloneNode(true));
  const spy = () => {
    let cur = links[0];
    for (const l of links) if (l[1].getBoundingClientRect().top < 120) cur = l;
    links.forEach(l => l[0].classList.toggle('active', l === cur));
  };
  addEventListener('scroll', spy, { passive: true }); spy();
})();
