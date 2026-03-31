// Auto-initialize sticky table headers for ALL tables on page
// Wraps tables with .table-container and adds .sticky-header class
// Monitors for dynamically added tables via MutationObserver

(function initStickyTableHeader() {
  function setupContainerScroll(container, thead) {
    if (!container || !thead) return;
    
    function updateScrolledClass() {
      if (container.scrollTop > 0) {
        thead.classList.add('scrolled');
      } else {
        thead.classList.remove('scrolled');
      }
    }
    
    container.removeEventListener('scroll', updateScrolledClass);
    container.addEventListener('scroll', updateScrolledClass, { passive: true });
    updateScrolledClass();
  }

  function wrapTableIfNeeded(table) {
    if (!table || table.closest('.table-container')) return table.closest('.table-container') || table.parentElement;
    var container = document.createElement('div');
    container.className = 'table-container';
    table.parentNode.insertBefore(container, table);
    container.appendChild(table);
    return container;
  }

  function applyTableClass(table) {
    if (table && !table.classList.contains('sticky-header')) {
      table.classList.add('sticky-header');
    }
  }

  function processTables() {
    // Handle already-wrapped tables (.table-container > .sticky-header)
    var wrappedTables = document.querySelectorAll('.table-container .sticky-header');
    wrappedTables.forEach(function (table) {
      var container = table.closest('.table-container');
      var thead = table.querySelector('thead');
      if (container && thead) {
        setupContainerScroll(container, thead);
      }
    });

    // Auto-wrap and apply sticky header to all other tables
    var allTables = document.querySelectorAll('table');
    allTables.forEach(function (table) {
      // Skip tables with no-sticky class
      if (table.classList.contains('no-sticky')) return;
      if (table.classList.contains('sticky-header')) return; // Already processed
      
      var thead = table.querySelector('thead');
      if (!thead) return; // No header, skip
      
      applyTableClass(table);
      var container = wrapTableIfNeeded(table);
      setupContainerScroll(container, thead);
    });
  }

  // Process tables when DOM is ready
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', processTables);
    } else {
      processTables();
    }
  }

  // Watch for dynamically added content
  if (typeof MutationObserver !== 'undefined') {
    var observer = new MutationObserver(function (mutations) {
      var hasTableChanges = false;
      mutations.forEach(function (mutation) {
        if (mutation.addedNodes.length > 0) {
          mutation.addedNodes.forEach(function (node) {
            if (node.nodeType === 1) { // Element node
              if (node.tagName === 'TABLE' || (node.querySelectorAll && node.querySelectorAll('table').length > 0)) {
                hasTableChanges = true;
              }
            }
          });
        }
      });
      
      if (hasTableChanges) {
        setTimeout(processTables, 100); // Debounce
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: false,
      characterData: false
    });
  }
})();
