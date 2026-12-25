import os
import json
import re
import shutil
from pathlib import Path

import htmlmin
import csscompressor
import rjsmin

TEXT_EXTENSIONS = {'.html', '.css', '.js', '.json', '.xml', '.txt', '.svg', '.md'}
SPECIAL_FILES = {'LICENSE', '.nojekyll', 'robots.txt'}

# Файлы, которые нужно просто скопировать без изменений (бинарники и т.п.)
BINARY_EXTENSIONS = {'.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.woff', '.woff2', '.ttf', '.eot'}


def minify_html(content: str) -> str:
    return htmlmin.minify(
        content,
        remove_comments=True,
        remove_empty_space=True,
        reduce_boolean_attributes=True
    )


def minify_css(content: str) -> str:
    return csscompressor.compress(content)


def minify_js(content: str) -> str:
    return rjsmin.jsmin(content)


def minify_json(content: str) -> str:
    data = json.loads(content)
    return json.dumps(data, separators=(',', ':'), ensure_ascii=False)


def minify_xml(content: str) -> str:
    content = re.sub(r'<!--.*?-->', '', content, flags=re.DOTALL)
    content = re.sub(r'>\s+<', '><', content)
    return content.strip()


def minify_svg(content: str) -> str:
    content = re.sub(r'<!--.*?-->', '', content, flags=re.DOTALL)
    content = re.sub(r'\s+', ' ', content)
    content = re.sub(r'>\s+<', '><', content)
    return content.strip()


def minify_text(content: str) -> str:
    lines = [line.rstrip() for line in content.splitlines()]
    lines = [line for line in lines if line]
    return '\n'.join(lines)


def minify_content(content: str, ext: str) -> str:
    if ext == '.html':
        return minify_html(content)
    if ext == '.css':
        return minify_css(content)
    if ext == '.js':
        return minify_js(content)
    if ext == '.json':
        return minify_json(content)
    if ext == '.xml':
        return minify_xml(content)
    if ext == '.svg':
        return minify_svg(content)
    return minify_text(content)


def process_file(src: Path, dst: Path) -> str:
    """Возвращает статус: 'minified', 'copied', 'skipped'."""
    ext = src.suffix.lower()
    name = src.name

    dst.parent.mkdir(parents=True, exist_ok=True)

    # Бинарные файлы — просто копируем
    if ext in BINARY_EXTENSIONS:
        shutil.copy2(src, dst)
        return 'copied'

    # Текстовые — минифицируем
    if ext in TEXT_EXTENSIONS or name in SPECIAL_FILES:
        try:
            content = src.read_text(encoding='utf-8')
        except UnicodeDecodeError:
            shutil.copy2(src, dst)
            return 'copied'

        original_size = len(content.encode('utf-8'))
        try:
            new_content = minify_content(content, ext)
        except Exception as e:
            print(f"[ERROR] {src}: {e} — копирую без изменений")
            shutil.copy2(src, dst)
            return 'copied'

        dst.write_text(new_content, encoding='utf-8')
        new_size = len(new_content.encode('utf-8'))
        saved = original_size - new_size
        percent = (saved / original_size * 100) if original_size else 0
        print(f"[MIN] {src} -> {dst} ({original_size} -> {new_size} байт, -{percent:.1f}%)")
        return 'minified'

    # Всё остальное — копируем как есть
    shutil.copy2(src, dst)
    return 'copied'


def main(src_dir: str = '.', dist_dir: str = 'dist'):
    src_root = Path(src_dir).resolve()
    dist_root = Path(dist_dir).resolve()

    if not src_root.exists():
        print(f"Исходная папка не найдена: {src_root}")
        return

    # Очищаем dist перед сборкой (чтобы не оставалось старых файлов)
    if dist_root.exists():
        print(f"Очищаю {dist_root}...")
        shutil.rmtree(dist_root)
    dist_root.mkdir(parents=True)

    stats = {'minified': 0, 'copied': 0}

    for src in src_root.rglob('*'):
        if not src.is_file():
            continue

        # Пропускаем саму папку dist (если она внутри src)
        try:
            src.relative_to(dist_root)
            continue
        except ValueError:
            pass

        # Пропускаем скрытые служебные файлы git и прочее
        if any(part.startswith('.') and part not in ('.nojekyll',) for part in src.relative_to(src_root).parts):
            # кроме .nojekyll — его копируем
            if src.name != '.nojekyll':
                continue

        rel = src.relative_to(src_root)
        dst = dist_root / rel
        status = process_file(src, dst)
        stats[status] += 1

    print(f"\nГотово.")
    print(f"  Минифицировано: {stats['minified']}")
    print(f"  Скопировано:    {stats['copied']}")
    print(f"  Результат:      {dist_root}")


if __name__ == '__main__':
    import sys
    src = sys.argv[1] if len(sys.argv) > 1 else '.'
    dist = sys.argv[2] if len(sys.argv) > 2 else 'dist'
    main(src, dist)