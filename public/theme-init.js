// Runs before first paint (external file so the CSP can forbid inline scripts).
try{document.documentElement.dataset.theme=localStorage.getItem('theme')||(matchMedia('(prefers-color-scheme:dark)').matches?'night':'day')}catch(e){document.documentElement.dataset.theme='day'}
