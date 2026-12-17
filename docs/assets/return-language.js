try {
  const lang = localStorage.getItem('kimjang.lang');
  if (["en", "ko", "zh-CN", "ja", "pt-BR", "es", "ru", "fr", "de"].includes(lang)) {
    location.replace(lang + '/index.html' + location.search + location.hash);
  }
} catch {}
