// Kayıtlı temayı sayfa çizilmeden önce uygular (açık tema seçiliyken koyu temanın bir an görünmesini önler).
try { if (JSON.parse(localStorage.getItem('alphaPanel.v1') || '{}').tema === 'light') document.documentElement.dataset.theme = 'light'; } catch { /* ayar okunamazsa koyu tema kalır */ }
