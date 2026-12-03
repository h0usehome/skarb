# SKARB

Одностраничный сайт брендингового агентства на основе согласованного прототипа v3. Работает на HTML, CSS и JavaScript. Для запуска локальной версии достаточно статического HTTP-сервера.

## Запуск

Из корня проекта:

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory site
```

Откройте [локальный сайт](http://127.0.0.1:8765/).

## Редактирование

- В `site/index.html` хранятся тексты, статистика, порядок папок, кейсы, контакты и метаданные.
- В `site/assets/site.css` находятся переменные, сетки, адаптивная верстка и анимации.
- В `site/assets/site.js` находятся управление папками, прокрутка и проверка полей.
- В `site/assets/images/` хранятся материалы прототипа, favicon и карточка для соцсетей.

Чтобы добавить проект, создайте следующий `article.project` в `.project-grid`, добавьте название, описание, изображения и их реальные размеры. Скопируйте разметку изображения внутри `template.folder-image` и `noscript` из соседнего кейса. Укажите содержательный альтернативный текст и оставьте `loading="lazy"` в обеих копиях. Обновите количество проектов в превью папки. Для LEGGI потребуются оригинальные изображения. Для остальных кейсов сейчас доступны по одному листу из прототипа.

Neutral Face Bold и Inter предоставлены в исходных файлах OTF и перенесены в локальные WOFF2. В Inter сохранены прямые вариативные начертания 400–700 и наборы символов, используемые сайтом. Условия лицензирования находятся в [OFL.txt](site/assets/fonts/OFL.txt).

Форма проверяет поля в браузере. Для связи доступен Instagram. После выбора способа доставки заявок потребуется подключить обработчик, серверную проверку полей и отображение подтверждённого результата. Политика безопасности в `site/index.html` ограничивает форму и сетевые запросы, пока используется локальная проверка.

## Проверки

Смоук-тест проходит восемь ширин от 320 до 1920 px и проверяет папки, прокрутку, клавиатурную навигацию, контакты, поля, шрифты, изображения и загрузку без JavaScript. Playwright требуется только для проверки.

```sh
npm install --prefix .qa playwright@1.62.1
.qa/node_modules/.bin/playwright install chromium firefox webkit
NODE_PATH="$PWD/.qa/node_modules" node tests/browser-smoke.cjs http://127.0.0.1:8765/ chromium
NODE_PATH="$PWD/.qa/node_modules" node tests/browser-smoke.cjs http://127.0.0.1:8765/ firefox
NODE_PATH="$PWD/.qa/node_modules" node tests/browser-smoke.cjs http://127.0.0.1:8765/ webkit
```

Для установленного Google Chrome можно указать `SKARB_CHROME_CHANNEL=chrome` при запуске теста Chromium.

## GitHub Pages

Workflow запускается вручную с ветки по умолчанию. В репозитории GitHub откройте **Settings → Pages → Build and deployment** и выберите **GitHub Actions**, затем запустите workflow **GitHub Pages** в разделе **Actions**. [Документация GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)

Сборка использует адрес из настроек Pages, добавляет canonical и абсолютные ссылки Open Graph и генерирует sitemap и robots.txt. Все ресурсы сайта используют относительные пути. Для локальной проверки адреса проекта запустите сборку с Node.js в новый каталог:

```sh
mkdir -p .qa/pages
node scripts/prepare-pages.mjs https://h0usehome.github.io/skarb .qa/pages/skarb
python3 -m http.server 8766 --bind 127.0.0.1 --directory .qa/pages
```

Откройте [локальную проверку подкаталога](http://127.0.0.1:8766/skarb/). Для повторной сборки используйте новый каталог вывода. На Pages с адресом вида `owner.github.io/skarb/` файл robots.txt лежит внутри подкаталога. Поисковые роботы читают правила в корне хоста, поэтому sitemap проекта можно отправить напрямую в панели веб-мастера. На отдельном домене файл robots.txt будет в корне сайта. [Документация Google](https://developers.google.com/crawling/docs/robots-txt/create-robots-txt)
