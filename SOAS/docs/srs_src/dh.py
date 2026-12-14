import copy, re
from docx import Document
from docx.shared import Pt, Inches, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.section import WD_ORIENT, WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
from PIL import Image

class Doc:
    def __init__(self, doc): self.d = doc; self.fig = 0; self.tab = 0; self.orient = 'portrait'
    # ---- paragraphs
    def p(self, text='', style='Normal', bold=False, italic=False, size=None, align=None, color=None, space_after=None, keep=False):
        para = self.d.add_paragraph(style=style)
        self._runs(para, text, bold, italic, size, color)
        if align == 'center': para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if space_after is not None: para.paragraph_format.space_after = Pt(space_after)
        if keep: para.paragraph_format.keep_with_next = True
        return para
    def _runs(self, para, text, bold=False, italic=False, size=None, color=None):
        # **bold** inline markup
        for i, part in enumerate(re.split(r'\*\*(.+?)\*\*', text)):
            if not part: continue
            r = para.add_run(part); r.bold = bold or (i % 2 == 1); r.italic = italic
            if size: r.font.size = Pt(size)
            if color: r.font.color.rgb = RGBColor.from_string(color)
    def h(self, text, level, numbered=True):
        para = self.d.add_paragraph(text, style=f'Heading {level}'); para.paragraph_format.keep_with_next = True
        if not numbered:
            pPr = para._p.get_or_add_pPr(); numPr = OxmlElement('w:numPr')
            ilvl = OxmlElement('w:ilvl'); ilvl.set(qn('w:val'), '0'); nid = OxmlElement('w:numId'); nid.set(qn('w:val'), '0')
            numPr.append(ilvl); numPr.append(nid); pPr.append(numPr)
            ind = OxmlElement('w:ind'); ind.set(qn('w:left'), '0'); ind.set(qn('w:firstLine'), '0'); pPr.append(ind)
        return para
    def bullets(self, items, style='Normal'):
        for t in items:
            para = self.d.add_paragraph(style=style); para.paragraph_format.left_indent = Inches(0.3); para.paragraph_format.first_line_indent = Inches(-0.18); para.paragraph_format.space_after = Pt(3)
            self._runs(para, '\u2022  ' + t)
    def num(self, items):
        for i, t in enumerate(items, 1):
            para = self.d.add_paragraph(); para.paragraph_format.left_indent = Inches(0.35); para.paragraph_format.first_line_indent = Inches(-0.25)
            para.paragraph_format.space_after = Pt(2); self._runs(para, f'{i}. {t}', size=10.5)
    def pagebreak(self): self.d.add_page_break()
    # ---- tables
    def table(self, rows, widths=None, header=True, size=9, caption=None, shade='D9E2F3', first_col_bold=False):
        if caption:
            self.tab += 1; self.p(f'Table {self.tab}: {caption}', bold=True, size=9.5, keep=True, space_after=2)
        t = self.d.add_table(rows=len(rows), cols=len(rows[0])); t.alignment = WD_TABLE_ALIGNMENT.CENTER
        tblPr = t._tbl.tblPr
        borders = OxmlElement('w:tblBorders')
        for b in ('top', 'left', 'bottom', 'right', 'insideH', 'insideV'):
            e = OxmlElement(f'w:{b}'); e.set(qn('w:val'), 'single'); e.set(qn('w:sz'), '4'); e.set(qn('w:space'), '0'); e.set(qn('w:color'), '808080'); borders.append(e)
        tblPr.append(borders)
        lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'fixed'); tblPr.append(lay)
        t.autofit = False
        if widths:
            for el in tblPr.findall(qn('w:tblW')): tblPr.remove(el)
            tw_ = OxmlElement('w:tblW'); tw_.set(qn('w:w'), str(int(sum(widths) * 1440))); tw_.set(qn('w:type'), 'dxa'); tblPr.append(tw_)
            for ci, w_ in enumerate(widths): t.columns[ci].width = Inches(w_)
        for ri, row in enumerate(rows):
            for ci, val in enumerate(row):
                c = t.cell(ri, ci); c.text = ''
                para = c.paragraphs[0]; para.paragraph_format.space_after = Pt(1); para.paragraph_format.space_before = Pt(1)
                lines = str(val).split('\n')
                for li, line in enumerate(lines):
                    if li: para = c.add_paragraph(); para.paragraph_format.space_after = Pt(1)
                    self._runs(para, line, bold=(header and ri == 0) or (first_col_bold and ci == 0), size=size)
                if header and ri == 0:
                    tcPr = c._tc.get_or_add_tcPr(); sh = OxmlElement('w:shd'); sh.set(qn('w:val'), 'clear'); sh.set(qn('w:color'), 'auto'); sh.set(qn('w:fill'), shade); tcPr.append(sh)
                if widths: c.width = Inches(widths[ci])
        if header:
            trPr = t.rows[0]._tr.get_or_add_trPr(); th = OxmlElement('w:tblHeader'); th.set(qn('w:val'), 'true'); trPr.append(th)
        for r in t.rows:
            trPr = r._tr.get_or_add_trPr(); cs = OxmlElement('w:cantSplit'); cs.set(qn('w:val'), 'true'); trPr.append(cs)
        self.d.add_paragraph().paragraph_format.space_after = Pt(4)
        return t
    # ---- sections / images
    def set_orient(self, orient):
        if orient == self.orient: return
        sec = self.d.add_section(WD_SECTION.NEW_PAGE)
        for e in sec._sectPr.findall(qn('w:pgNumType')): sec._sectPr.remove(e)
        w, h = sec.page_width, sec.page_height
        if (orient == 'landscape') != (w > h): sec.page_width, sec.page_height = h, w
        sec.orientation = WD_ORIENT.LANDSCAPE if orient == 'landscape' else WD_ORIENT.PORTRAIT
        sec.left_margin = sec.right_margin = Inches(0.6 if orient == 'landscape' else 0.8)
        sec.top_margin = Inches(0.8); sec.bottom_margin = Inches(0.65)
        self.orient = orient
    def figure(self, path, caption, orient=None, max_w=None, max_h=None, new_page=True):
        im = Image.open(path); w, h = im.size
        orient = orient or ('landscape' if w / h > 1.25 else 'portrait')
        self.set_orient(orient)
        if orient == 'landscape': mw, mh = max_w or 9.3, max_h or 5.7
        else: mw, mh = max_w or 6.4, max_h or 8.2
        sc = min(mw / (w / 144), mh / (h / 144), 1.0) if False else min(mw / w, mh / h) * 1.0
        wi, hi = w * sc, h * sc
        para = self.d.add_paragraph(); para.alignment = WD_ALIGN_PARAGRAPH.CENTER; para.paragraph_format.keep_with_next = True; para.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
        para.add_run().add_picture(path, width=Inches(wi))
        self.fig += 1
        c = self.p(f'Figure {self.fig}: {caption}', italic=True, size=9.5, align='center')
        return c

def _pair(self, items, orient='landscape', w_each=4.5, h_max=5.9):
        self.set_orient(orient)
        t = self.d.add_table(rows=2, cols=len(items)); t.alignment = WD_TABLE_ALIGNMENT.CENTER
        for i, (path, cap) in enumerate(items):
            im = Image.open(path); w, h = im.size; sc = min(w_each / w, h_max / h)
            c = t.cell(0, i); c.text = ''; para = c.paragraphs[0]; para.alignment = WD_ALIGN_PARAGRAPH.CENTER; para.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
            para.add_run().add_picture(path, width=Inches(w * sc))
            self.fig += 1
            c2 = t.cell(1, i); c2.text = ''; p2 = c2.paragraphs[0]; p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
            r = p2.add_run(f'Figure {self.fig}: {cap}'); r.italic = True; r.font.size = Pt(9)
        self.d.add_paragraph().paragraph_format.space_after = Pt(2)
Doc.pair = _pair

def set_cell_text(cell, text):
    for p in cell.paragraphs[1:]: p._p.getparent().remove(p._p)
    p = cell.paragraphs[0]
    if p.runs:
        p.runs[0].text = text
        for r in p.runs[1:]: r.text = ''
    else: p.add_run(text)

def replace_in_paragraph(p, old, new):
    full = ''.join(r.text for r in p.runs)
    if old in full and p.runs:
        p.runs[0].text = full.replace(old, new)
        for r in p.runs[1:]: r.text = ''

def toc_field(paragraph, levels='1-2'):
    r = paragraph.add_run()
    for kind, txt in (('begin', None), ('instr', f' TOC \\o "{levels}" \\h \\z \\u '), ('separate', None), ('text', 'Right-click and choose "Update field" (or press F9) to build the table of contents.'), ('end', None)):
        if kind == 'instr':
            e = OxmlElement('w:instrText'); e.set(qn('xml:space'), 'preserve'); e.text = txt; r._r.append(e)
        elif kind == 'text':
            t = OxmlElement('w:t'); t.text = txt; r._r.append(t)
        else:
            e = OxmlElement('w:fldChar'); e.set(qn('w:fldCharType'), kind); r._r.append(e)
