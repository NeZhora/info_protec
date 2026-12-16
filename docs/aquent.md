# Photon Lab · Aquent 2000

Вариант интерфейса по [архивной странице Aquent от 15 августа 2000 года](https://web.archive.org/web/20000815071841/http://www.aquent.com/). От исходного оформления взяты принцип композиции, шрифт, узкие вкладки и расположение элементов. Для журнала и анимации ширина увеличена с 600 до 760 пикселей. Первая версия Photon Lab сохранена под тегом `photon-lab-delias-2000`.

Для сравнения с предыдущим вариантом можно создать отдельную рабочую копию в свободном каталоге и запустить её на втором порту.

```bash
git worktree add --detach ../photon-classic photon-lab-delias-2000
python3 ../photon-classic/app.py --port 8085
```

## Изображение

`web/leap.webp` — оригинальная иллюстрация для шапки. Создана встроенным ImageGen и преобразована в WebP с прозрачным фоном. Запрос для генерации

A single original black and white studio photograph, isolated full body cutout of an adult 25-year-old male student in a dramatic suspended sideways jumping pose, in the graphic editorial aesthetic of a 1999 creative agency website. Seen from the side in profile facing the RIGHT, he is frozen in mid-air in a very compact dynamic crouch, both knees pulled up toward his chest and feet completely off the ground in mid jump, one arm extended forward upward to the right as if reaching to touch a beam of light. Slightly tousled dark hair, black loose long-sleeve crewneck sweater and dark baggy jeans, classic white trainers. Expressive foreshortening. Clear sculptural silhouette forming a diagonal, composition approximately square. Whole person including head, hands and both shoes entirely visible with clear space around. Monochrome halftone newsprint texture, very high contrast black clothing with detailed highlights, like a photostat from a turn of the millennium magazine. Truly transparent background. No text, no lines, no circle, no lighting effects, no shadow, no props, no other elements.
