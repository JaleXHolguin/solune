// Sin esto, Prism recorre la página al cargar
(globalThis as { Prism?: unknown }).Prism = { manual: true };
