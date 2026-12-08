"""Project the checked-in Diraya v2 exports onto the site's unit model."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'content/source-of-truth'
TARGET = ROOT / 'src/data/units/source-of-truth.json'


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def text(*values):
    return next((v.strip() for v in values if isinstance(v, str) and v.strip()), '')


def paragraphs(values):
    return [{'type': 'paragraph', 'text': value} for value in values if text(value)]


def heading(value):
    return re.sub(r'[^\w]', '', re.sub(r'[\u064b-\u065fـ]', '', value)).replace('أ', 'ا').replace('إ', 'ا')


def table_blocks(lesson):
    for table in lesson['tables'] + lesson['distinction_tables']:
        headers = table.get('columns') or table.get('header') or []
        rows = []
        for row in table.get('rows', []):
            if isinstance(row, dict):
                row = [row.get(f'col_{i + 1}') for i in range(len(headers))]
            if len(row) == len(headers):
                rows.append([text(cell) or '—' for cell in row])
        if len(headers) >= 2 and rows:
            yield dict(type='table', caption=text(table.get('title'), table.get('section'), 'جدول المراجعة'),
                       headers=[text(h) or '—' for h in headers], rows=rows)
        yield from paragraphs([table.get('golden_rule')])


def branch_items(branch):
    for key in ('node', 'title', 'label', 'category', 'core_concept', 'evidence', 'details', 'children', 'sub_branches', 'items'):
        value = branch.get(key)
        if isinstance(value, dict) and key in ('children', 'sub_branches') and not any(
            k in value for k in ('node', 'title', 'label', 'children', 'details')
        ):
            value = list(value.values())
        for item in value if isinstance(value, list) else [value]:
            if isinstance(item, dict):
                yield from branch_items(item)
            elif text(item):
                yield text(item)


def project(source, legacy):
    meta, lesson, assessment = (source[k] for k in ('meta', 'lesson', 'assessment'))
    number = meta['folder_unit_number']
    slug = f'unit-{number:02}'
    title = meta['title'].split(':', 1)[-1].strip()
    sections = []

    def add_section(id_, title_, blocks):
        if blocks:
            label = title_.split(':', 1)[-1].strip() or title_
            sections.append(dict(id=id_, title=title_, label=label, blocks=blocks))

    # Use the source's explicit chapter headings where they occur in the DOCX
    # narrative. Unmatched narrative stays in the lesson rather than being dropped.
    chapters = {heading(s['title']): s for s in lesson['sections']}
    chapter = None
    current = []
    seen = set()
    for block in lesson['narrative']['blocks']:
        value = text(block.get('text'))
        normalized = heading(value)
        match = chapters.get(normalized) or next((
            s for prefix, s in chapters.items() if len(normalized) >= 20
            and ':' in value and prefix.startswith(normalized)
            and heading(value.split(':', 1)[0]) == heading(s['title'].split(':', 1)[0])
        ), None)
        if match and match['id'] not in seen:
            if chapter:
                add_section(chapter['id'], chapter['title'], paragraphs(current))
                current = []
            chapter = match
            seen.add(match['id'])
        elif value:
            current.append(value)
    add_section(chapter['id'] if chapter else 'lesson',
                chapter['title'] if chapter else lesson['narrative']['title'], paragraphs(current))
    add_section('concepts-reference', 'المفاهيم الأساسية', [
        {'type': 'callout', 'title': node['title'], 'text': '\n\n'.join(dict.fromkeys(filter(None, (
            text(node.get('core_summary')), text(node.get('explanation')), text(node.get('didactic_example'))))))}
        for node in source['nodes'] if text(node.get('explanation'), node.get('core_summary'), node.get('didactic_example'))
    ])
    add_section('memorization', lesson['memorization']['title'],
                paragraphs(b.get('text') for b in lesson['memorization']['blocks']))
    add_section('tables', 'جداول المراجعة والمقارنة', list(table_blocks(lesson)))
    texts = {item['id']: item for item in source['texts']}

    def passage(item):
        evidence = texts.get(item.get('text_id'), {})
        return text(item.get('evidence_snippet'), item.get('evidence'),
                    ' — '.join(filter(None, [text(evidence.get('body')), text(evidence.get('reference'))])))

    add_section('evidence', 'النصوص والشواهد', [
        {'type': 'callout', 'title': text(item.get('reference'), 'السند'), 'text': item['body']}
        for item in source['texts'] if text(item.get('body'))
    ])
    add_section('methodology', 'قواعد وفوائد منهجية', paragraphs(
        item.get('content') for key in ('methodological_rules', 'benefits', 'notes') for item in source['enrichment'][key]
    ))
    quiz, review = [], []

    def exercise(id_, prompt, answer='', evidence='', options=None, correct=None):
        if prompt:
            review.append(dict(id=id_, prompt=prompt, answer=answer, passage=evidence,
                               options=options or [], correct=correct or []))

    for i, item in enumerate(assessment['practice'], 1):
        options = [text(opt.get('text')) for opt in item.get('options') or []]
        correct = [j for j, opt in enumerate(item.get('options') or []) if opt.get('correct') is True]
        explanation = text(item.get('explanation'), item.get('methodological_justification'))
        prompt = text(item.get('prompt'))
        if prompt and len(options) >= 2 and all(options) and len(set(options)) == len(options) and len(correct) == 1:
            quiz.append(dict(id=i, question=prompt, options=options, correctAnswer=options[correct[0]],
                             explanation=explanation or options[correct[0]],
                             hint=text(item.get('hint'), 'اقرأ السؤال ثم قارن بين الخيارات.')))
        else:
            exercise(f'practice-{i}', prompt, text(item.get('model_answer'), item.get('answer'), explanation),
                     passage(item), options if all(options) else None, correct if all(options) else None)
    for key, prompt_key, answer_key in [('comprehension', 'prompt', 'model_answer'),
                                         ('qa_bank', 'questions', 'answer'), ('drills', 'prompt', 'answer')]:
        for i, item in enumerate(assessment[key], 1):
            exercise(f'{key}-{i}', text(item.get(prompt_key), item.get('title')),
                     text(item.get(answer_key)), passage(item))

    practice = []
    for i, item in enumerate(assessment['bac'], 1):
        pairs = [(text(q.get('prompt')), text(q.get('model_answer'))) for q in item.get('sub_questions') or []
                 if q.get('in_current_unit_scope') is not False]
        if not pairs:
            pairs = [(text(item.get('question'), item.get('prompt')), text(item.get('answer'), item.get('full_answer'),
                      item.get('proposed_bank_answer'), item.get('official_answer_summary'), item.get('model_answer')))]
        pairs = [(q, a) for q, a in pairs if q and a]
        if pairs:
            topic = ' · '.join(filter(None, (f"بكالوريا {item['year']}" if item.get('year') else 'بكالوريا',
                                           text(item.get('topic')))))
            question = dict(id=f'source-bac-{i}', topic=topic,
                            prompt='\n\n'.join(q for q, _ in pairs), modelAnswer=[a for _, a in pairs])
            if passage(item):
                question['passage'] = passage(item)
            practice.append(question)

    branches = []
    for branch in source['mindmap']['structure'].values():
        if not isinstance(branch, dict):
            continue
        branch_title = text(branch.get('title'), branch.get('node'))
        items = [item for item in dict.fromkeys(branch_items(branch)) if item != branch_title]
        if branch_title and items:
            entry = dict(title=branch_title, items=items)
            match = next((s for s in sections if heading(s['title']) == heading(branch_title)), None)
            if not match:
                match = next((s for s in sections if '-SEC-' in s['id'] and (
                    heading(branch_title).startswith(heading(s['title']))
                    or heading(s['title']).startswith(heading(branch_title))
                )), None)
            if match:
                entry['sectionId'] = match['id']
            branches.append(entry)
    if not branches:
        branches = [dict(title=title, items=meta['scope_in'])]

    return dict(id=meta['unit_id'], slug=slug, number=number, title=title, subject=meta['subject'], level=meta['level'],
                officialNumbers=meta['official_unit_numbers'], program=dict(label='التدرجات الرسمية · ' + meta['curriculum_version']), summary=meta['learning_objective'],
                objectives=[meta['learning_objective']], sections=sections, quiz=quiz,
                provenance=dict(sources=['ملفات دراية المرجعية', source['official']['reference']]),
                mindMap=dict(root=text(source['mindmap']['root_node'], title), branches=branches),
                flashcards=[dict(id=c['id'], front=c['front'], back=c['back']) for c in source['flashcards']],
                gallery=legacy['gallery'] if number == 6 else [],
                activities=legacy['activities'] if number == 6 else {}, practice=practice, review=review)


def main():
    index = read(SOURCE / 'diraya_source_of_truth_index.json')
    legacy = read(ROOT / 'src/data/units/unit06.json')
    units = []
    for entry in index['units']:
        source = read(SOURCE / entry['file'])
        if source['schema_version'] != '2.0.0' or source['meta']['unit_id'] != entry['unit_id']:
            raise ValueError(f"Source index mismatch: {entry['file']}")
        units.append(project(source, legacy))
    lines = [json.dumps(unit, ensure_ascii=False, separators=(',', ':')) for unit in units]
    TARGET.write_text('[\n' + ',\n'.join(lines) + '\n]\n', encoding='utf-8')


if __name__ == '__main__':
    main()
