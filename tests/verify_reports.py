"""Compare the reports downloaded by tests/reports.mjs. Requires PyMuPDF."""
import csv
import json
import re
import sys
from pathlib import Path
import fitz

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'qa-output')
total_rows = pages = refs = 0
for stem in ('dashboard','products','map','country','resources','risk','environment','compare','EV-cobalt'):
    data = json.loads((root / (stem+'.json')).read_text(encoding='utf8'))
    with (root / (stem+'.csv')).open(encoding='utf-8-sig', newline='') as handle:
        parsed = list(csv.DictReader(handle))
    assert parsed == data['rows'], stem+' CSV and JSON rows differ'
    urls = [s['url'] for s in data['sources']]
    assert all(not row['source'] or any(s['id']==row['source'] for s in data['sources']) for row in parsed)
    with fitz.open(root / (stem+'.pdf')) as doc:
        links = [link['uri'] for page in doc for link in page.get_links() if 'uri' in link]
        assert sorted(urls)==sorted(links), (stem, set(urls)-set(links))
        text = ''
        for page in doc:
            words = page.get_text('words')
            assert len(words)>10, (stem, page.number,'blank')
            assert all(34<=w[0]<w[2]<=563 and 10<=w[1]<w[3]<=824 for w in words),(stem,page.number,'text outside margins')
            text += page.get_text()
        assert '\ufffd' not in text
        compact = re.sub(r'\s+', '', text)
        for row in parsed:
            assert re.sub(r'\s+', '', row['section']) in compact
        assert data['snapshot'] in text and data['generated'] in text
        if stem=='EV-cobalt':
            for term in ('37.931','9.3529','Cobaltexposure·EVsupply','220000','tCo','usgs-cobalt'):
                assert term in compact,term
        if stem=='dashboard':
            assert 'Côted’Ivoire' in compact and '48.19' in text
        print(stem,len(parsed),'rows,',len(doc),'pages,',len(urls),'links')
        total_rows += len(parsed)
        pages += len(doc)
        refs += len(urls)
print('PASS 9 report sets,',total_rows,'matching CSV/JSON rows,',pages,'PDF pages,',refs,'reference links')
