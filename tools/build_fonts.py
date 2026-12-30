"""Cut the Google Fonts sources into one small Latin TTF per weight.
Usage: python tools/build_fonts.py <folder with the source .ttf files>   (needs fonttools)"""
import sys, os
from concurrent.futures import ProcessPoolExecutor
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'fonts')
V = [('Geist', 'Geist', {}), ('Outfit', 'Outfit', {}), ('Archivo', 'Archivo', {'wdth': 100}), ('ArchivoNarrow', 'Archivo', {'wdth': 62}), ('ArchivoExpanded', 'Archivo', {'wdth': 125}),
     ('SpaceGrotesk', 'SpaceGrotesk', {}), ('Fraunces', 'Fraunces', {'SOFT': 0, 'WONK': 0, 'opsz': 72}), ('JetBrainsMono', 'JetBrainsMono', {}), ('MonaSans', 'MonaSans', {'wdth': 100})]
def one(j):
    src, name, file, loc, w = j
    f = TTFont(os.path.join(src, file))
    if loc is not None: f = instantiateVariableFont(f, dict(loc, wght=w))
    o = subset.Options(); o.layout_features = ['kern']; o.hinting = False; o.notdef_outline = True; o.name_IDs = [0, 1, 2, 13, 14]; o.drop_tables += ['meta']
    s = subset.Subsetter(o); s.populate(unicodes=list(range(0x20, 0x7f)) + list(range(0xa0, 0x180)) + [0x2013, 0x2018, 0x2019, 0x201c, 0x201d, 0x2026]); s.subset(f)
    f.save(os.path.join(OUT, f'{name}-{w}.ttf'))
if __name__ == '__main__':
    src = sys.argv[1]; jobs = []
    for n, f, loc in V:
        ax = {a.axisTag: a for a in TTFont(os.path.join(src, f + '.ttf'))['fvar'].axes}['wght']
        jobs += [(src, n, f + '.ttf', loc, w) for w in range(300, 901, 100) if ax.minValue <= w <= ax.maxValue]
    jobs += [(src, 'BarlowCondensed', f'BarlowCondensed-{w}.ttf', None, w) for w in range(300, 801, 100)] + [(src, 'InstrumentSerif', 'InstrumentSerif-400.ttf', None, 400)]
    with ProcessPoolExecutor(4) as ex: list(ex.map(one, jobs))
