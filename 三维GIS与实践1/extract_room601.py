import json, struct, math
from collections import defaultdict

filepath = r'd:\HuaweiMoveData\Users\18869\Desktop\三维GIS与实践1\三维GIS与实践\八栋＋灭火器601.glb'

with open(filepath, 'rb') as f:
    data = f.read()

json_chunk_length = struct.unpack('<I', data[12:16])[0]
gltf = json.loads(data[20:20+json_chunk_length])

bin_offset = 20 + json_chunk_length
bin_data = b''
if bin_offset < len(data):
    bin_chunk_length = struct.unpack('<I', data[bin_offset:bin_offset+4])[0]
    bin_data = data[bin_offset+8:bin_offset+8+bin_chunk_length]

accessors = gltf.get('accessors', [])
bufferViews = gltf.get('bufferViews', [])
meshes = gltf.get('meshes', [])
nodes = gltf.get('nodes', [])

COMPONENT_TYPES = {5120:('b',1), 5121:('B',1), 5122:('h',2), 5123:('H',2), 5125:('I',4), 5126:('f',4)}
TYPE_COUNTS = {'SCALAR':1, 'VEC2':2, 'VEC3':3, 'VEC4':4, 'MAT2':4, 'MAT3':9, 'MAT4':16}

def read_accessor(acc_idx):
    if acc_idx is None or acc_idx >= len(accessors):
        return []
    acc = accessors[acc_idx]
    bv = bufferViews[acc.get('bufferView', 0)]
    comp_type, comp_size = COMPONENT_TYPES[acc['componentType']]
    type_count = TYPE_COUNTS[acc['type']]
    count = acc['count']
    byteOffset = acc.get('byteOffset', 0) + bv.get('byteOffset', 0)
    stride = bv.get('byteStride', 0)
    if stride == 0:
        stride = comp_size * type_count
    vals = []
    for i in range(count):
        pos = byteOffset + i * stride
        row = []
        for j in range(type_count):
            v = struct.unpack(f'<{comp_type}', bin_data[pos+j*comp_size:pos+(j+1)*comp_size])[0]
            row.append(v)
        vals.append(row)
    return vals

def quat_to_matrix(qx, qy, qz, qw):
    m = [0]*16
    m[0] = 1 - 2*(qy*qy + qz*qz)
    m[1] = 2*(qx*qy + qz*qw)
    m[2] = 2*(qx*qz - qy*qw)
    m[4] = 2*(qx*qy - qz*qw)
    m[5] = 1 - 2*(qx*qx + qz*qz)
    m[6] = 2*(qy*qz + qx*qw)
    m[8] = 2*(qx*qz + qy*qw)
    m[9] = 2*(qy*qz - qx*qw)
    m[10] = 1 - 2*(qx*qx + qy*qy)
    m[12] = 0; m[13] = 0; m[14] = 0; m[3] = 0; m[7] = 0; m[11] = 0; m[15] = 1
    return m

def get_local_matrix(node):
    if 'matrix' in node:
        return node['matrix']
    t = node.get('translation', [0,0,0])
    r = node.get('rotation', [0,0,0,1])
    s = node.get('scale', [1,1,1])
    rm = quat_to_matrix(r[0], r[1], r[2], r[3])
    m = [0]*16
    m[0] = rm[0]*s[0]; m[1] = rm[1]*s[0]; m[2] = rm[2]*s[0]; m[3] = 0
    m[4] = rm[4]*s[1]; m[5] = rm[5]*s[1]; m[6] = rm[6]*s[1]; m[7] = 0
    m[8] = rm[8]*s[2]; m[9] = rm[9]*s[2]; m[10] = rm[10]*s[2]; m[11] = 0
    m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1
    return m

def mat_mul(a, b):
    r = [0]*16
    for i in range(4):
        for j in range(4):
            for k in range(4):
                r[i*4+j] += a[i*4+k] * b[k*4+j]
    return r

def transform_point(p, m):
    x, y, z = p
    nx = m[0]*x + m[4]*y + m[8]*z + m[12]
    ny = m[1]*x + m[5]*y + m[9]*z + m[13]
    nz = m[2]*x + m[6]*y + m[10]*z + m[14]
    return (nx, ny, nz)

parent_map = {}
for i, node in enumerate(nodes):
    for c in node.get('children', []):
        parent_map[c] = i

def compute_world_matrix(idx, cache={}):
    if idx in cache:
        return cache[idx]
    local = get_local_matrix(nodes[idx])
    if idx in parent_map:
        parent_w = compute_world_matrix(parent_map[idx], cache)
        result = mat_mul(parent_w, local)
    else:
        result = local
    cache[idx] = result
    return result

# Find node 601
room601_idx = None
for i, node in enumerate(nodes):
    if node.get('name') == '601':
        room601_idx = i
        break

if room601_idx is None:
    print("Room 601 not found!")
    exit()

print(f"Found room 601 at node index {room601_idx}")

# Collect all vertices for node 601 and its children
verts = []
def collect_vertices(node_idx, world_m):
    node = nodes[node_idx]
    mesh_idx = node.get('mesh')
    if mesh_idx is not None:
        mesh = meshes[mesh_idx]
        for prim in mesh.get('primitives', []):
            pos_acc = prim.get('attributes', {}).get('POSITION')
            if pos_acc is not None:
                positions = read_accessor(pos_acc)
                for pos in positions:
                    wp = transform_point(pos, world_m)
                    verts.append(wp)
    for child in node.get('children', []):
        child_w = compute_world_matrix(child)
        collect_vertices(child, child_w)

world_m = compute_world_matrix(room601_idx)
collect_vertices(room601_idx, world_m)

if not verts:
    print("No vertices found for room 601!")
    exit()

xs = [v[0] for v in verts]
ys = [v[1] for v in verts]
zs = [v[2] for v in verts]

print(f"\nRoom 601 vertices: {len(verts)}")
print(f"  x: {min(xs):.4f} ~ {max(xs):.4f}")
print(f"  y: {min(ys):.4f} ~ {max(ys):.4f}")
print(f"  z: {min(zs):.4f} ~ {max(zs):.4f}")

# Print JS-ready coordinates
print(f"\n// JavaScript coordinates for room 601 bounding box:")
print(f"const room601 = {{")
print(f"    xMin: {min(xs):.4f}, xMax: {max(xs):.4f},")
print(f"    yMin: {min(ys):.4f}, yMax: {max(ys):.4f},")
print(f"    zMin: {min(zs):.4f}, zMax: {max(zs):.4f}")
print(f"}};")
