#!/usr/bin/env python3
"""Minimal BibTeX replacement: writes <job>.bbl for natbib (numbers, unsrt order) from refs.bib.

Used only because the build container for this paper had no BibTeX binary. With a normal TeX
installation, run bibtex instead (the .tex uses \\bibliographystyle{unsrtnat}). Standard library only.

Usage: python3 tools/make_bbl.py plasticity_survey
"""
import re
import sys
import pathlib

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from check_refs import parse_bib  # noqa: E402

PAPER = pathlib.Path(__file__).resolve().parent.parent


def names(field):
    out = []
    for a in re.split(r"\s+and\s+", field):
        a = a.strip()
        if a == "others":
            out.append("others")
        elif a.startswith("{") and a.endswith("}"):
            out.append(a)
        elif "," in a:
            last, first = [x.strip() for x in a.split(",", 1)]
            out.append(f"{first} {last}")
        else:
            out.append(a)
    return out


def lastname(field):
    a = re.split(r"\s+and\s+", field)[0].strip()
    if "," in a:
        return a.split(",")[0].strip()
    if a.startswith("{") and a.endswith("}"):
        return a
    return a.split()[-1]


def fmt_authors(field):
    ns = names(field)
    etal = ns[-1] == "others" if ns else False
    ns = [n for n in ns if n != "others"]
    if etal:
        return ", ".join(ns) + ", et~al."
    if len(ns) == 1:
        return ns[0]
    if len(ns) == 2:
        return f"{ns[0]} and {ns[1]}"
    return ", ".join(ns[:-1]) + f", and {ns[-1]}"


def main():
    job = sys.argv[1]
    entries, _ = parse_bib((PAPER / "refs.bib").read_text())
    order = []
    tex = (PAPER / f"{job}.tex").read_text()
    for m in re.finditer(r"\\cite[pt]?\*?(?:\[[^\]]*\])?\{([^}]*)\}", tex):
        for k in m.group(1).split(","):
            k = k.strip()
            if k not in order:
                order.append(k)
    lines = [r"\begin{thebibliography}{%d}" % len(order),
             r"\providecommand{\natexlab}[1]{#1}", ""]
    for k in order:
        etype, f = entries[k]
        au = f.get("author", "")
        ns = [n for n in re.split(r"\s+and\s+", au)]
        short = lastname(au) + (" et~al." if len(ns) > 2 else (" and " + lastname(ns[1]) if len(ns) == 2 else ""))
        lines.append(r"\bibitem[{%s(%s)}]{%s}" % (short, f.get("year", ""), k))
        parts = [fmt_authors(au) + "."]
        parts.append(f"{f.get('title', '')}.")
        venue = f.get("journal") or f.get("booktitle") or f.get("institution") or f.get("howpublished")
        if etype == "inproceedings":
            venue = "In \\emph{" + venue + "}"
        elif venue and etype == "article":
            venue = "\\emph{" + venue + "}"
        v = venue or ""
        if f.get("volume"):
            v += f", {f['volume']}"
            if f.get("number"):
                v += f"({f['number']})"
        elif etype == "techreport" and f.get("number"):
            v += f", {f['number']}"
        if f.get("pages"):
            v += f":{f['pages']}" if f.get("volume") else f", {f['pages']}"
        if etype == "misc" and f.get("howpublished") and venue != f.get("howpublished"):
            v += f", {f['howpublished']}"
        v += f", {f.get('year', '')}."
        parts.append(v.lstrip(", "))
        if f.get("doi"):
            parts.append(r"\href{https://doi.org/%s}{doi:%s}." % (f["doi"], f["doi"].replace("_", r"\_")))
        elif f.get("url"):
            parts.append(r"\url{%s}." % f["url"])
        lines.append("\n".join(parts))
        lines.append("")
    lines.append(r"\end{thebibliography}")
    (PAPER / f"{job}.bbl").write_text("\n".join(lines) + "\n")
    print(f"wrote {job}.bbl with {len(order)} entries")


if __name__ == "__main__":
    main()
