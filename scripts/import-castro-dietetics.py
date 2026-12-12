#!/usr/bin/env python3
"""
Estrattore delle tabelle dietetiche ufficiali Vivenda (Economia Sapienza / Castro Laurenziano).
Legge tutte le 124 pagine del PDF, estrae per ciascuna delle 248 ricette:
- codice piatto, nome canonico e chiave normalizzata (`normalizeDishKey`)
- peso porzione a cotto e lista ingredienti con grammatura netta
- valori nutrizionali completi (kcal, proteine, lipidi, glucidi, fibre, minerali, % calorie)
- allergeni UE ricavati dagli hash SHA-1 delle icone raster incorporate nella pagina PDF

Uso:
  python3 scripts/import-castro-dietetics.py [/percorso/al/pdf]
"""

from __future__ import annotations

import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path
from pypdf import PdfReader

DEFAULT_PDF_PATH = Path(
    "/home/kalibaba/.t3/userdata/attachments/"
    "37302260-c799-4c91-826e-5f16302eee9a-14f13804-78c5-4c3e-a217-df29df87e961-pdf.pdf"
)
OUT_PATH = Path(__file__).resolve().parent.parent / "data" / "castro-dietetics.json"

# Mappa verificata tra hash SHA-1 (primi 10 caratteri) delle icone raster PDF e codice allergene UE (1..14)
ICON_HASH_TO_ALLERGEN: dict[str, int] = {
    "cdcbbbdda8": 1,   # Glutine / Cereali
    "23c63cd508": 2,   # Crostacei
    "5939968ca3": 3,   # Uova
    "5e09a58ce7": 4,   # Pesce
    "8e7221a978": 5,   # Arachidi
    "b3411398db": 6,   # Soia
    "b50fd03f33": 7,   # Latte e lattosio
    "059a0e14d3": 8,   # Frutta a guscio
    "ff7bedd4ae": 9,   # Sedano
    "5a6c036eb4": 10,  # Senape
    "96e16f5aaf": 12,  # Anidride solforosa e solfiti
    "7849117d22": 13,  # Lupini
    "054c4c782f": 14,  # Molluschi
}

DRAW_PATTERN = re.compile(
    r"[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+[\d.\-]+\s+([\d.\-]+)\s+([\d.\-]+)\s+cm\s*\n?\s*(/[A-Za-z0-9_]+)\s+Do"
)
BLOCK_PATTERN = re.compile(
    r"(?m)^(\d{5,7})\s+(.+?)\nIngredienti:\s*Peso netto\n(.*?)peso porzione a cotto g\.\s*([\d.]+)\s*"
    r"Contenuto nutrizionale\s*Kcal\s*([\d.]+)(.*?)(?=\n\d{5,7}\s+.+?\nIngredienti:|\Z)",
    re.S,
)


def normalize_dish_key(raw_name: str) -> str:
    """Replica `normalizeDishKey` in `src/lib/dish-db.ts` per garantire corrispondenze coerenti."""
    s = raw_name.lower().replace("’", "'").replace("‘", "'").replace("`", "'")
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = re.sub(r"\*\s*$", "", s)
    s = re.sub(r"\(uova\s+bio\)", "", s, flags=re.IGNORECASE)
    s = re.sub(r"\bbio\b", "", s, flags=re.IGNORECASE)
    s = s.replace("*", "")
    s = re.sub(r"[^a-z0-9'\s]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def extract_number(pattern: str, text: str, label: str, context: str) -> float:
    match = re.search(pattern, text)
    if not match:
        raise ValueError(f"Campo nutrizionale mancante ({label}) in: {context}")
    return float(match.group(1))


def extract_page_allergens(page, page_num: int) -> tuple[list[int], list[int]]:
    """Separa le icone allergeni della scheda superiore (y > 350) da quella inferiore (y <= 350)."""
    resources = page.get("/Resources")
    if hasattr(resources, "get_object"):
        resources = resources.get_object()
    xobjs = resources.get("/XObject") if resources is not None else None
    if hasattr(xobjs, "get_object"):
        xobjs = xobjs.get_object()

    xobject_hashes: dict[str, str] = {}
    if xobjs is not None:
        for name, ref in xobjs.items():
            obj = ref.get_object()
            if obj.get("/Subtype") == "/Image":
                xobject_hashes[str(name)] = hashlib.sha1(obj.get_data()).hexdigest()[:10]

    content_obj = page.get_contents()
    content = content_obj.get_data().decode("latin-1", errors="ignore") if content_obj is not None else ""
    top: set[int] = set()
    bottom: set[int] = set()

    for _, y_str, name in DRAW_PATTERN.findall(content):
        if name not in xobject_hashes:
            continue
        digest = xobject_hashes[name]
        if digest not in ICON_HASH_TO_ALLERGEN:
            raise ValueError(f"Pagina {page_num}: icona allergene sconosciuta ({digest})")
        code = ICON_HASH_TO_ALLERGEN[digest]
        if float(y_str) > 350:
            top.add(code)
        else:
            bottom.add(code)

    return sorted(top), sorted(bottom)


def parse_pdf(pdf_path: Path) -> list[dict]:
    reader = PdfReader(str(pdf_path))
    recipes: list[dict] = []

    for idx, page in enumerate(reader.pages):
        page_num = idx + 1
        text = page.extract_text() or ""
        top_allergens, bottom_allergens = extract_page_allergens(page, page_num)
        matches = list(BLOCK_PATTERN.finditer(text))
        if len(matches) != 2:
            raise ValueError(f"Pagina {page_num}: attesi 2 blocchi ricetta, trovati {len(matches)}")

        for slot, match in enumerate(matches):
            code = match.group(1).strip()
            name = match.group(2).strip()
            ing_block = match.group(3).strip()
            cooked_weight_g = float(match.group(4))
            kcal = round(float(match.group(5)))
            nut_block = match.group(6)

            ingredients: list[dict[str, float | str]] = []
            for raw_line in ing_block.splitlines():
                line = raw_line.strip()
                if not line:
                    continue
                ing_match = re.match(r"^(.+?)\s+([\d.]+)\s*g$", line)
                if not ing_match:
                    raise ValueError(
                        f"Pagina {page_num} ({name}): riga ingrediente non valida: {line!r}"
                    )
                ingredients.append(
                    {
                        "name": ing_match.group(1).strip(),
                        "grams": float(ing_match.group(2)),
                    }
                )

            nutrition = {
                "kcal": kcal,
                "proteinG": extract_number(r"Proteine\s+g\.\s*([\d.]+)", nut_block, "proteinG", name),
                "fatG": extract_number(r"Lipidi\s+g\.\s*([\d.]+)", nut_block, "fatG", name),
                "saturatedFatG": extract_number(
                    r"di cui saturi\s+g\.\s*([\d.]+)", nut_block, "saturatedFatG", name
                ),
                "carbsG": extract_number(r"Glucidi\s+g\.\s*([\d.]+)", nut_block, "carbsG", name),
                "starchG": extract_number(r"di cui amido\s+g\.\s*([\d.]+)", nut_block, "starchG", name),
                "sugarsG": extract_number(
                    r"di cui zuccheri\s+g\.\s*([\d.]+)", nut_block, "sugarsG", name
                ),
                "fiberG": extract_number(r"di cui fibra\s+g\.\s*([\d.]+)", nut_block, "fiberG", name),
                "cholesterolMg": extract_number(
                    r"Colesterolo\s+mg\.\s*([\d.]+)", nut_block, "cholesterolMg", name
                ),
                "sodiumMg": extract_number(r"Sodio\s+mg\.\s*([\d.]+)", nut_block, "sodiumMg", name),
                "potassiumMg": extract_number(
                    r"Potassio\s+mg\.\s*([\d.]+)", nut_block, "potassiumMg", name
                ),
                "calciumMg": extract_number(r"Calcio\s+mg\.\s*([\d.]+)", nut_block, "calciumMg", name),
                "ironMg": extract_number(r"Ferro\s+mg\.\s*([\d.]+)", nut_block, "ironMg", name),
                "proteinPct": extract_number(
                    r"Proteine\s+Kcal\s*[\d.]+\s+([\d.]+)\s*%", nut_block, "proteinPct", name
                ),
                "fatPct": extract_number(
                    r"Lipidi\s+Kcal\s*[\d.]+\s+([\d.]+)\s*%", nut_block, "fatPct", name
                ),
                "carbsPct": extract_number(
                    r"Glucidi\s+Kcal\s*[\d.]+\s+([\d.]+)\s*%", nut_block, "carbsPct", name
                ),
            }

            recipes.append(
                {
                    "code": code,
                    "name": name,
                    "normalizedKey": normalize_dish_key(name),
                    "cookedWeightG": cooked_weight_g,
                    "ingredients": ingredients,
                    "nutrition": nutrition,
                    "allergens": top_allergens if slot == 0 else bottom_allergens,
                }
            )

    return recipes


def main() -> None:
    pdf_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_PDF_PATH
    if not pdf_path.exists():
        raise FileNotFoundError(f"PDF tabelle dietetiche non trovato: {pdf_path}")

    recipes = parse_pdf(pdf_path)
    payload = {
        "source": "Tabelle dietetiche Vivenda · Economia Sapienza (Castro Laurenziano)",
        "updatedLabel": "09/2026",
        "canteenId": "castro-laurenziano",
        "recipes": recipes,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"[OK] Estratte {len(recipes)} ricette dietetiche in {OUT_PATH}")


if __name__ == "__main__":
    main()
