"""Учебный BB84 с перехватом и повторной отправкой фотонов."""

from secrets import SystemRandom


CHECK_BITS = 16
MAX_CHECK_BITS = 1024
MAX_BYTES = 128
SYSTEM = SystemRandom()


def measure(bit, basis, detector, rng=SYSTEM):
    """Измерение в другом базисе даёт равновероятный результат."""
    return bit if basis == detector else rng.randrange(2)


def photon(intercept, rng=SYSTEM):
    bit, basis, detector = (rng.randrange(2) for _ in range(3))
    source_bit, source_basis = bit, basis
    eve_basis = eve_reading = None
    if intercept:
        eve_basis = rng.randrange(2)
        eve_reading = measure(bit, basis, eve_basis, rng)
        source_bit, source_basis = eve_reading, eve_basis
    reading = measure(source_bit, source_basis, detector, rng)
    return {"bit": bit, "basis": basis, "detector": detector, "reading": reading,
            "eveBasis": eve_basis, "eveReading": eve_reading, "use": "drop"}


def distribute(key_size, eve_enabled, threshold, check_bits, rng):
    photons, matched = [], []
    while len(matched) < key_size + check_bits:
        p = photon(eve_enabled, rng)
        if p["basis"] == p["detector"]:
            matched.append(len(photons))
        photons.append(p)

    sample = set(rng.sample(matched, check_bits))
    errors = 0
    for i in matched:
        p = photons[i]
        p["use"] = "check" if i in sample else "key"
        if i in sample:
            errors += p["bit"] != p["reading"]

    qber = errors / check_bits if check_bits else None
    result = {"photons": photons, "matched": len(matched), "checked": check_bits,
              "errors": errors, "qber": qber, "threshold": threshold,
              "eveEnabled": eve_enabled, "aborted": True, "keyLength": 0}
    if qber is None:
        return dict(result, status="insufficient_data")
    if qber > threshold:
        return dict(result, status="interference_detected")

    # Полное сравнение доступно только симулятору и не участвует в оценке QBER.
    remaining = [photons[i] for i in matched if i not in sample]
    alice = "".join(str(p["bit"]) for p in remaining)
    bob = "".join(str(p["reading"]) for p in remaining)
    if alice != bob:
        return dict(result, status="key_mismatch")
    return dict(result, status="ok", aborted=False, aliceKey=alice, bobKey=bob,
                keyLength=len(alice))


def xor(data, bits):
    key = int(bits, 2).to_bytes(len(data), "big")
    return bytes(a ^ b for a, b in zip(data, key))


def transmit(message, eve_enabled=False, threshold=0.0, check_bits=CHECK_BITS, *, rng=SYSTEM):
    if not isinstance(message, str) or not message.strip():
        raise ValueError("Введите сообщение Алисы.")
    try:
        data = message.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValueError("Сообщение содержит некорректный символ.") from exc
    if len(data) > MAX_BYTES:
        raise ValueError(f"Максимальная длина сообщения — {MAX_BYTES} байт UTF-8.")
    if type(eve_enabled) is not bool:
        raise ValueError("Укажите логическое значение для режима перехвата.")
    if type(threshold) not in (int, float) or not 0 <= threshold <= 1:
        raise ValueError("Порог должен быть числом от 0 до 1.")
    if type(check_bits) is not int or not 0 <= check_bits <= MAX_CHECK_BITS:
        raise ValueError(f"Размер выборки — целое число от 0 до {MAX_CHECK_BITS}.")

    result = distribute(len(data) * 8, eve_enabled, threshold, check_bits, rng)
    if not result["aborted"]:
        ciphertext = xor(data, result["aliceKey"])
        received = xor(ciphertext, result["bobKey"])
        result.update(ciphertext=ciphertext.hex(" "), received=received.decode("utf-8"))
    return result
