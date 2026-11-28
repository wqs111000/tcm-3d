"""Curated display layers for the BodyParts3D 4.0 atlas.

Run without arguments to verify the published manifest. Use --apply after a
classification change. Rules use the atlas's FMA element lists, never substrings
of the display name. Vessels retain their own layers even within an organ.
"""
import argparse
import json
from pathlib import Path

# Only use concepts whose represented elements all belong to one display layer.
CONCEPTS = {
    'skeletal': {'FMA5018': 'bone organ'},
    'muscular': {'FMA5022': 'muscle organ'},
    'cardiac': {
        'FMA268955': 'region of papillary muscle',
        'FMA7265': 'anterolateral head of lateral papillary muscle of left ventricle',
        'FMA7232': 'cusp of cardiac valve',
        'FMA67598': 'leaf of cardiac valve',
        'FMA9457': 'wall of right atrium',
        'FMA9531': 'wall of left atrium',
        'FMA9464': 'cavity of cardiac chamber',
        'FMA13884': 'wall of ventricle',
    },
    'sensory': {
        'FMA52781': 'external ear',
        'FMA58078': 'anterior chamber of eyeball',
        'FMA58235': 'iris',
        'FMA58238': 'cornea',
        'FMA58241': 'lens',
        'FMA58269': 'sclera',
        'FMA58298': 'choroid',
        'FMA58431': 'corona ciliaris',
        'FMA58604': 'optic part of retina',
        'FMA58827': 'vitreous body',
        'FMA58838': 'suspensory ligament of lens',
        'FMA59086': 'tarsal plate of eyelid',
        'FMA59368': 'right lacrimal apparatus',
        'FMA59369': 'left lacrimal apparatus',
    },
    'nervous': {
        'FMA242787': 'ventricular system of brain',
        'FMA75351': 'interventricular foramen',
        'FMA61934': 'choroid plexus of cerebral hemisphere',
    },
    'connective': {
        'FMA7646': 'retinaculum',
        'FMA51048': 'iliotibial tract',
        'FMA49071': 'common tendinous ring',
    },
    'respiratory': {
        'FMA59502': 'nasal cartilage',
        'FMA55108': 'laryngeal cartilage',
    },
    'digestive': {
        'FMA15737': 'hepatovenous subsector',
        'FMA59762': 'gingiva',
        'FMA12516': 'tooth',
    },
}


def expected_layers(concepts):
    by_id = {concept['id']: concept for concept in concepts}
    layers = {}
    for system, rules in CONCEPTS.items():
        for concept_id, name in rules.items():
            concept = by_id[concept_id]
            if concept['name'].lower() != name or not concept['elements']:
                raise ValueError(f'{concept_id}: expected populated concept {name}')
            for part_id in concept['elements']:
                if layers.setdefault(part_id, system) != system:
                    raise ValueError(f'{part_id}: conflicting display layers')
    return layers


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--apply', action='store_true')
    args = cli.parse_args()
    path = Path(__file__).resolve().parents[1] / 'public/models/atlas.json'
    atlas = json.loads(path.read_text())
    parts = {part['id']: part for part in atlas['parts']}
    changes = []
    expected = expected_layers(atlas['concepts'])
    for part_id, system in expected.items():
        part = parts[part_id]
        if part['system'] != system:
            changes.append(f'{part_id} {part["name"]}: {part["system"]} -> {system}')
            part['system'] = system
    for part in parts.values():
        if part['system'] in ('sensory', 'cardiac') and part['id'] not in expected:
            raise SystemExit(f'Unrecognized {part["system"]} structure: {part["id"]} {part["name"]}')
    if changes:
        print('\n'.join(changes))
        if not args.apply:
            raise SystemExit(f'{len(changes)} unexpected layer assignments')
        path.write_text(json.dumps(atlas, separators=(',', ':')))
    print(f'{len(changes)} layer corrections')


if __name__ == '__main__':
    main()
