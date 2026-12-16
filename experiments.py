"""Воспроизводимые опыты BB84 с выводом графиков в HTML."""

import argparse
from pathlib import Path
from random import Random

from bb84 import photon, transmit


def error_rate(count, fraction, rng):
    """Раскрываем все совпавшие позиции. Ключ в этом опыте не нужен."""
    matched = errors = 0
    for _ in range(count):
        p = photon(rng.random() < fraction, rng)
        if p["basis"] == p["detector"]:
            matched += 1
            errors += p["bit"] != p["reading"]
    return errors / matched if matched else None


def detection_rate(size, trials, rng):
    detected = 0
    for _ in range(trials):
        result = transmit("A", True, check_bits=size, rng=rng)
        detected += result["status"] == "interference_detected"
    return detected / trials


def chart(title, rows):
    content = [f"<h2>{title}</h2>"]
    print(title)
    for label, observed, expected in rows:
        measured = "нет данных" if observed is None else f"{observed:.3%}"
        print(f"{label:>12}   опыт {measured:>10}   теория {expected:.3%}")
        content.append(f"""<div><span>{label}</span>
          <section><b style="width:{(observed or 0):.6%}"></b>
          <i style="left:{expected:.6%}"></i></section>
          <span>{measured}</span><span>{expected:.3%}</span></div>""")
    return "\n".join(content)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seed", type=int, default=84)
    parser.add_argument("--trials", type=int, default=1000)
    parser.add_argument("--output", type=Path, default=Path("experiments.html"))
    args = parser.parse_args()
    if args.trials < 1:
        parser.error("Нужен хотя бы один повтор.")
    rng = Random(args.seed)
    report = f"""<!doctype html><html lang="ru"><meta charset="utf-8">
    <title>Опыты BB84</title><style>
    body{{font:16px/1.5 sans-serif;max-width:900px;margin:4% auto;padding:16px;color:#213b35}}
    h2{{margin-top:32px;font-size:20px}} div{{display:grid;grid-template-columns:90px 1fr 90px 90px;
    text-align:right;align-items:center;gap:12px;font-variant-numeric:tabular-nums;margin:8px 0}}
    section{{position:relative;background:#ecf0ee}} b{{display:block;background:#22765e;height:16px}}
    i{{position:absolute;top:-3px;height:22px;border-left:3px solid #ca5417}}</style>
    <h1>BB84 · Результаты экспериментов</h1>
    <p>Начальное значение генератора — {args.seed}. Зелёная полоса и первое число справа показывают
    опыт, оранжевая метка и второе число — теорию. Шкала от 0 до 100%.</p>
    <p>В первых двух опытах раскрыты все биты с совпавшими базисами Алисы и Боба.</p>"""
    report += chart("QBER при полном перехвате · число фотонов", (
        (str(n), error_rate(n, 1, rng), .25) for n in (32, 128, 512, 2048, 10000, 50000)))
    report += chart("QBER при разной вероятности перехвата · 10 000 фотонов", (
        (f"{p}%", error_rate(10000, p / 100, rng), p / 400) for p in range(0, 101, 20)))
    report += chart("Обнаружение Евы · число проверочных битов", (
        (str(n), detection_rate(n, args.trials, rng), 1 - .75 ** n)
        for n in (1, 4, 8, 16, 32, 64)))
    report += f"""<p>Полный перехват, порог 0%, по {args.trials} запусков на размер выборки.
    Учитывается только превышение порога. Теоретическая вероятность равна 1 − (¾)ⁿ.
    Проценты округлены до тысячных.</p></html>"""
    args.output.write_text(report, encoding="utf-8")
    print("Отчёт сохранён в", args.output)


if __name__ == "__main__":
    main()
