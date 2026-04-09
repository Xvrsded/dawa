(function initStickyTableHeader() {
  var containers = document.querySelectorAll('.table-container');

  containers.forEach(function (container) {
    var table = container.querySelector('.sticky-header');
    if (!table) return;

    var thead = table.querySelector('thead');
    if (!thead) return;

    function updateScrolledClass() {
      if (container.scrollTop > 0) {
        thead.classList.add('scrolled');
      } else {
        thead.classList.remove('scrolled');
      }
    }

    container.addEventListener('scroll', updateScrolledClass, { passive: true });
    updateScrolledClass();
  });
})();
