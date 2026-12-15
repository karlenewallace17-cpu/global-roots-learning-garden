import random

DOMAINS = {
    "bonds": "Mental Bonds (Make 10 / 100 / 1000)",
    "nikhilam": "All from 9, Last from 10 (Nikhilam)",
    "x11": "Multiply by 11 (Vedic Pattern)",
    "fractions": "Fraction Equivalence",
}
FOCUS_SKILLS = {**DOMAINS, "comprehension": "Book Ticket Comprehension (ELA)"}
CHECK_SIZE = 5


def _bonds(level):
    target = 10 if level <= 3 else 100 if level <= 6 else 1000
    a = random.randint(1, target - 1)
    if level in (5, 6, 9, 10):
        a = random.randint(target // 10, target - 1)
    return f"{a} + ? = {target}", target - a


def _nikhilam(level):
    base = 100 if level <= 3 else 1000 if level <= 7 else 10000
    n = random.randint(base // 10 + 1, base - 1)
    return f"{base} − {n} = ?", base - n


def _x11(level):
    if level <= 3:
        a = random.randint(1, 8)
        n = a * 10 + random.randint(0, 9 - a)
    elif level <= 6:
        n = random.randint(19, 99)
    else:
        n = random.randint(100, 999)
    return f"{n} × 11 = ?", n * 11


def _fractions(level):
    b = random.randint(2, 4 + level)
    a = random.randint(1, b - 1)
    k = random.randint(2, 2 + level)
    return f"{a}/{b} = ?/{b * k}", a * k


GENERATORS = {"bonds": _bonds, "nikhilam": _nikhilam, "x11": _x11, "fractions": _fractions}


def make_check(domain: str, level: int):
    items = [GENERATORS[domain](level) for _ in range(CHECK_SIZE)]
    return [q for q, _ in items], [a for _, a in items]
