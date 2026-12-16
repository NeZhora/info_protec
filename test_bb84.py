import unittest
from random import Random
from unittest.mock import Mock, patch

from bb84 import measure, photon, transmit


class BB84Tests(unittest.TestCase):
    def test_measurement(self):
        for outcome in (0, 1):
            rng = Mock()
            rng.randrange.return_value = outcome
            self.assertEqual(measure(1, 0, 0, rng), 1)
            rng.randrange.assert_not_called()
            self.assertEqual(measure(1, 0, 1, rng), outcome)

    def test_resend(self):
        rng = Mock()
        # Алиса, её базис, базис Боба, базис Евы, измерения Евы и Боба.
        rng.randrange.side_effect = [1, 0, 0, 1, 1, 0]
        p = photon(True, rng)
        self.assertEqual((p["eveReading"], p["reading"]), (1, 0))
        rng.randrange.side_effect = [1, 0, 0, 0]
        self.assertEqual(photon(True, rng)["reading"], 1)

    def test_direct(self):
        message = "Привет, Боб! 🌍"
        r = transmit(message, rng=Random(10))
        self.assertEqual(r["received"], message)
        self.assertEqual(r["qber"], 0)
        self.assertEqual(r["checked"], 16)
        self.assertEqual(r["aliceKey"], r["bobKey"])
        self.assertEqual(r["keyLength"], 8 * len(message.encode()))
        self.assertEqual(r["matched"], r["keyLength"] + 16)
        self.assertEqual(r["aliceKey"], "".join(
            str(p["bit"]) for p in r["photons"] if p["use"] == "key"))
        for p in r["photons"]:
            self.assertIsNone(p["eveBasis"])
            self.assertEqual(p["use"] == "drop", p["basis"] != p["detector"])

    def test_threshold(self):
        r = transmit("A", True, 1, rng=Random(3))
        self.assertGreater(r["qber"], 0)
        self.assertEqual(transmit("A", True, r["qber"], rng=Random(3))["status"], "ok")

    @patch("bb84.xor")
    def test_abort(self, xor):
        for threshold, size, status in [(0, 0, "insufficient_data"),
                                        (0, 16, "interference_detected"),
                                        (1, 16, "key_mismatch")]:
            r = transmit("A", True, threshold, size, rng=Random(1))
            self.assertEqual(r["status"], status)
            self.assertTrue(r["aborted"])
            self.assertEqual(r["keyLength"], 0)
            self.assertFalse({"aliceKey", "bobKey", "ciphertext", "received"} & r.keys())
            if not size:
                self.assertIsNone(r["qber"])
        xor.assert_not_called()

    def test_missed_interception(self):
        r = transmit("A", True, 0, 1, rng=Random(0))
        self.assertEqual(r["qber"], 0)
        self.assertEqual(r["status"], "key_mismatch")
        self.assertNotIn("received", r)

    def test_invalid_settings(self):
        for args in [("",), ("я" * 65,), ("A", 1), ("A", False, True),
                     ("A", False, -1), ("A", False, 1.1), ("A", False, 0, 1025),
                     ("A", False, 0, 0.5)]:
            with self.assertRaises(ValueError):
                transmit(*args)

    def test_statistics(self):
        rng = Random(42)
        sent = checked = errors = matched = 0
        for _ in range(24):
            r = transmit("A", True, check_bits=1024, rng=rng)
            sent += len(r["photons"])
            matched += r["matched"]
            sample = [p for p in r["photons"] if p["use"] == "check"]
            self.assertEqual(len(sample), r["checked"])
            self.assertEqual(sum(p["bit"] != p["reading"] for p in sample), r["errors"])
            checked += r["checked"]
            errors += r["errors"]
        self.assertAlmostEqual(matched / sent, .5, delta=.015)
        self.assertAlmostEqual(errors / checked, .25, delta=.015)
