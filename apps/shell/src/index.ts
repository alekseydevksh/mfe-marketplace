// Async bootstrap: shared modules must not be consumed eagerly (design.md 6.1, gotcha 1).
void import('./bootstrap');
