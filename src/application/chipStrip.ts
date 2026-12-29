export function mountChipStrips(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.pick-line ul, .contest-strip ul').forEach(ul=>{
    function fade(){ ul.classList.toggle('more-r',ul.scrollWidth-ul.clientWidth-ul.scrollLeft>2); }
    function reveal(){
      const a=ul.querySelector<HTMLElement>(':focus') ?? ul.querySelector<HTMLElement>('.on');
      if (a) {
        const b=a.getBoundingClientRect(), c=ul.getBoundingClientRect();
        if (b.left<c.left || b.right>c.right-28) ul.scrollLeft+=b.left-c.left-12;
      }
      fade();
    }
    if (ul.closest('.b-chips')?.querySelector('a[href^="/c/contest/"]')) {
      ul.addEventListener('click', e => {
        const link = (e.target as Element).closest('a');
        if (link) history.replaceState({...history.state, contestStrip: {x: ul.scrollLeft, path: link.pathname}}, '');
      });
      const saved = history.state?.contestStrip;
      if (saved) {
        ul.scrollLeft = saved.x;
        const link = [...ul.querySelectorAll('a')].find(a => a.pathname === saved.path);
        link?.focus({preventScroll: true});
      }
    }
    ul.addEventListener('scroll',fade,{passive:true}); ul.addEventListener('focusin',reveal);
    new ResizeObserver(reveal).observe(ul); root.addEventListener('index-filter',reveal); reveal();
  });
}
