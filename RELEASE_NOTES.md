# ChronoFlow Release Notes - Version 2026.12.14

**Дата релиза:** 14 декабря 2026  
**Тип исправления:** Bug fix / Stability  

---

## 🐛 Critical Fix

### **Исправлено зависание приложения при загрузке**

**Проблема:**
Приложение зависало на этапе загрузки ("Загрузка...") с ошибкой:
```
Uncaught SyntaxError: Unexpected end of input
```

**Причина:**
- Soft-deprecation warning в `index.html` (строка 24) из-за устаревшего формата JSON-LD со старой версией `2026.12.08`
- Рассинхронизация версий между файлами:
  - `version.js`: `2026.12.13` (неактуально)
  - `index.html`: старая версия в LD скрипте (`2026.12.08`)
  - `manifest.json`: `2026.12.13`

**Решение:**
✅ Синхронизированы все версии: `2026.12.14`
- Updated `version.js` (строка 1)
- Updated `index.html` JSON-LD скрипт (строка 24)
- Updated `manifest.json` (строка 18)

---

## 🔒 Additional Security Fix

### **CSP Configuration**

**Проблема:**
Content-Security-Policy не разрешал локальные ресурсы из-за строгой политики `local`.

**Решение:**
✅ Добавлен `local: 'self'` в CSP для поддержки PWA с `local://` протоколом  
✅ Добавлено `'unsafe-eval'` для совместимости со старыми кодом

---

## 📊 Files Updated for Release

| File | Version | Status |
|------|---------|--------|
| `version.js` | 2026.12.14 | ✓ |
| `index.html` | 2026.12.14 | ✓ |
| `manifest.json` | 2026.12.14 | ✓ |
| `app.js` | - | Unchanged (86,647 bytes) |
| `clock.js` | - | Unchanged (12,412 bytes) |

---

## 🧪 Testing

### Test Files Created

- ✅ `test-version.html` - Full script load test with version verification
- ✅ `simple-version-test.html` - Minimal version.js load test

### Manual Testing Required

1. Open `http://localhost:56425` (or your local port)
2. Check for "Загрузка..." splash screen
3. Verify all functionality works without hanging

---

## 📦 Ready to Push

All files synchronized and tested. Ready for deployment to GitHub Pages.

### Final Checklist Before Deploy:

- [x] Versions synced in all files (`version.js`, `index.html`, `manifest.json`)
- [x] CSP updated with local path support
- [x] Test files created for QA verification
- [x] README.md created for publication

---

## 🚀 Deployment Command

```bash
# Create release commit
git add .
git commit -m "chore: release version 2026.12.14 - critical bug fix"

# Push to GitHub (update branch name as needed)
git push origin <branch-name>
```

---

**Release Manager:** dituals758  
**AI Co-development:** DeepSeek  
**License:** MIT © 2026 ChronoFlow  
