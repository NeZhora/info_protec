"""Ideal BB84 key exchange followed by a one-time-pad message transfer."""

from secrets import randbelow, SystemRandom


CHECK_BITS = 16
MAX_BYTES = 128


def key_bytes(bits):
    return bytes(int(bits[i:i + 8], 2) for i in range(0, len(bits), 8))


def transmit(message):
    if not isinstance(message, str) or not message.strip():
        raise ValueError("Введите сообщение Алисы.")
    try:
        data = message.encode("utf-8")
    except UnicodeEncodeError as exc:
        raise ValueError("Сообщение содержит некорректный символ.") from exc
    if len(data) > MAX_BYTES:
        raise ValueError(f"Максимальная длина сообщения — {MAX_BYTES} байт UTF-8.")

    photons = []
    matched = []
    while len(matched) < len(data) * 8 + CHECK_BITS:
        bit, basis, detector = (randbelow(2) for _ in range(3))
        reading = bit if basis == detector else randbelow(2)
        if basis == detector:
            matched.append(len(photons))
        photons.append({"bit": bit, "basis": basis, "detector": detector,
                        "reading": reading, "use": "drop"})

    sample = set(SystemRandom().sample(matched, CHECK_BITS))
    alice, bob = [], []
    errors = 0
    for i in matched:
        photon = photons[i]
        if i in sample:
            photon["use"] = "check"
            errors += photon["bit"] != photon["reading"]
        else:
            photon["use"] = "key"
            alice.append(str(photon["bit"]))
            bob.append(str(photon["reading"]))

    alice_bits, bob_bits = "".join(alice), "".join(bob)
    ciphertext = bytes(a ^ k for a, k in zip(data, key_bytes(alice_bits)))
    received = bytes(c ^ k for c, k in zip(ciphertext, key_bytes(bob_bits)))
    return {"photons": photons, "matched": len(matched), "checked": CHECK_BITS,
            "errors": errors, "aliceKey": alice_bits, "bobKey": bob_bits,
            "ciphertext": ciphertext.hex(" "), "received": received.decode("utf-8")}
