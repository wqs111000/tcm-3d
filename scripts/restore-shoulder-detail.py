"""Restore selected shoulder and cervical meshes from the official BodyParts3D 4.0 IS-A OBJ zip.

Run with the archive path as the only argument. Unselected atlas chunks stay usable
as published, including the skin indices referenced by the baked acupoint markers.
"""
from array import array
import gzip
import json
import math
from pathlib import Path
import sys
from zipfile import ZipFile

MODELS = Path(__file__).resolve().parents[1] / 'public/models'
SHOULDER = {
    'FJ3237', 'FJ3262', 'FJ3279', 'FJ3362', 'FJ3368', 'FJ3384',
    'FJ1500', 'FJ1504', 'FJ1506', 'FJ1508', 'FJ1467', 'FJ1468',
    'FJ1513', 'FJ1520', 'FJ1521', 'FJ1554',
}
DETAIL_IDS = SHOULDER | {
    key + 'M' for key in SHOULDER if key.startswith('FJ15') or key.startswith('FJ14')
} | {'FJ3161', 'FJ3164', 'FJ3167', 'FJ3170', 'FJ3172', 'FJ3176', 'FJ3177'}


def read_mesh(data):
    positions, normals, indices = array('f'), array('h'), array('I')
    for line in data.splitlines():
        fields = line.split()
        if not fields:
            continue
        if fields[0] == b'v':
            x, y, z = map(float, fields[1:4])
            positions.extend((x * .001, z * .001 + .0781112, -y * .001 - .1))
        elif fields[0] == b'vn':
            x, y, z = map(float, fields[1:4])
            length = math.hypot(x, y, z)
            if not length:
                raise ValueError('Zero source normal')
            normals.extend(round(v * 32767 / length) for v in (x, z, -y))
        elif fields[0] == b'f':
            face = []
            for value in fields[1:]:
                components = value.split(b'/')
                vertex = int(components[0])
                if len(components) == 3 and components[2] and int(components[2]) != vertex:
                    raise ValueError('Source uses independently indexed normals')
                if vertex < 1:
                    raise ValueError('Expected one-based positive source indices')
                face.append(vertex - 1)
            for i in range(1, len(face) - 1):
                a, b = face[i:i+2]
                indices.extend((face[0], a, b))
    if not indices or len(normals) != len(positions) or max(indices) >= len(positions) // 3:
        raise ValueError('Invalid source mesh')
    return positions, normals, indices


def main(archive_path):
    manifest_path = MODELS / 'atlas.json'
    atlas = json.loads(manifest_path.read_text())
    detail_url = '/models/shoulder-detail.bin'
    existing = next((i for i, chunk in enumerate(atlas['chunks']) if chunk['url'] == detail_url), None)
    chunk_index = len(atlas['chunks']) if existing is None else existing
    payload = bytearray()

    def append(values):
        payload.extend(bytes((-len(payload)) % 4))
        offset = len(payload)
        if sys.byteorder != 'little':
            values.byteswap()
        payload.extend(values.tobytes())
        return offset

    before = after = 0
    with ZipFile(archive_path) as archive:
        files = {Path(name).stem: name for name in archive.namelist() if name.endswith('.obj')}
        for part in atlas['parts']:
            key = part['id']
            if key not in DETAIL_IDS:
                continue
            vertices, normals, triangles = read_mesh(archive.read(files[key]))
            bounds = [[fn(vertices[axis::3]) for axis in range(3)] for fn in (min, max)]
            if any(abs(a - b) > .001 for row, old in zip(bounds, part['bounds']) for a, b in zip(row, old)):
                raise ValueError(f'{key}: source bounds differ by more than 1 mm')
            if len(triangles) < part['indexCount']:
                raise ValueError(f'{key}: source has fewer triangles than published mesh')
            before += part['indexCount'] // 3
            after += len(triangles) // 3
            part.update(chunk=chunk_index, positions=append(vertices), normals=append(normals),
                        indices=append(triangles), bounds=bounds,
                        vertexCount=len(vertices) // 3, indexCount=len(triangles))
            if key in ('FJ1504', 'FJ1504M'):
                part['system'] = 'muscular'
            print(f'{key}: {part["name"]}: {len(triangles) // 3:,} triangles')
    if sum(part['chunk'] == chunk_index for part in atlas['parts']) != len(DETAIL_IDS):
        raise ValueError('Missing detail meshes')
    compressed = gzip.compress(payload, compresslevel=9, mtime=0)
    chunk = dict(url=detail_url, bytes=len(payload), gzip=detail_url + '.gz', gzipBytes=len(compressed))
    if existing is None:
        atlas['chunks'].append(chunk)
    else:
        atlas['chunks'][existing] = chunk
    atlas['triangles'] += after - before
    (MODELS / 'shoulder-detail.bin').write_bytes(payload)
    (MODELS / 'shoulder-detail.bin.gz').write_bytes(compressed)
    manifest_path.write_text(json.dumps(atlas, separators=(',', ':')))
    print(f'{len(DETAIL_IDS)} meshes: {before:,} → {after:,} triangles; extra gzip: {len(compressed):,} bytes')


if __name__ == '__main__':
    main(sys.argv[1])
