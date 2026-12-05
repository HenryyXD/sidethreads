// Aplica o tema salvo antes do primeiro desenho, para não piscar escuro.
// Fica num arquivo (e não inline no index.html) porque a CSP só aceita scripts do próprio app.
try {
  document.documentElement.dataset.theme = localStorage.getItem('sidethreads.theme') === 'light' ? 'light' : 'dark';
} catch {
  // sem localStorage: fica o tema escuro do HTML
}
