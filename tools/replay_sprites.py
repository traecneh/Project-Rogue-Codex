"""Pack replay sprites, terrain and matching reference tables.

Run python -m tools.replay_sprites RAW_JSON_DIRECTORY GRAPHICS_JSON_DIRECTORY
with unpacked data from the same game build as data/replay-world.json.
"""
import argparse
import base64
import gzip
import hashlib
import io
import json
import re
import struct
from itertools import groupby
from pathlib import Path

from PIL import Image

from tools.codex_pipeline.atlas_assets import AtlasFrame, _crop_frames, _load_atlas_image
from tools.codex_pipeline.extractors.monster_metadata import TYPE_LABELS
from tools.codex_pipeline.perk_catalog import PERK_LABELS

ROOT = Path(__file__).resolve().parents[1]
SIZE = 16
COLUMNS = 32


def load_locales(raw, world, locale_file):
    """Use the client's actual chunk boundaries, including gaps within a town."""
    source = json.loads((raw / "locales.json").read_text(encoding="utf-8-sig"))
    names = world.get("locales", {}).get("names", {})
    if locale_file:
        overlay = json.loads(locale_file.read_text(encoding="utf-8-sig"))
        names = {str(loc["id"]): loc["name"] for loc in overlay["locales"]}
    width = source["width"]
    grid = base64.b64decode(source["grid"])
    if width != 512 or len(grid) < 256 * width * 2:
        raise ValueError("Unexpected locale grid size")
    rows = {}
    for y in range(256):
        row = struct.unpack_from("<512h", grid, y * width * 2)
        start = 0
        for locale, run in groupby(row):
            end = start + sum(1 for _ in run)
            if locale:
                if str(locale) not in names:
                    raise ValueError(f"Missing name for locale {locale}. Refresh --locales.")
                rows.setdefault(str(y), []).append([start, end, locale])
            start = end
    return {"names": names, "rows": rows}


def add_frames(row, count, frames, offset=0):
    cells = [f for f in row["frames"] if f["w"] and f["h"]][:count]
    if not count or len(cells) != count or any((f["w"], f["h"]) != (SIZE, SIZE) for f in cells):
        raise ValueError(f"Unexpected sprite layout for {row['name']}")
    return [frames.setdefault((f["x"], f["y"]), offset + len(frames)) for f in cells]


def pack_terrain(raw, graphics):
    """Keep only the 8192 x 4096 replay world and the chunks it references."""
    source = json.loads((raw / "map.json").read_text(encoding="utf-8-sig"))
    dimensions = ("chunk_map_width", "chunk_map_height", "chunk_tile_width", "chunk_tile_height", "layer_count")
    if tuple(source[k] for k in dimensions) != (512, 512, 16, 16, 2):
        raise ValueError("Unexpected client map layout")
    indices = base64.b64decode(source["chunk_map"], validate=True)
    chunks = base64.b64decode(source["chunks"], validate=True)
    stride = SIZE * SIZE * 2
    layer_size = source["chunk_count"] * stride
    if len(indices) != 512 * 512 * 2 or len(chunks) != layer_size * 2:
        raise ValueError("Truncated client map")

    # Both tables are x-major. Keep the first 256 y entries of each column.
    # The packed stream is a uint16 LE chunk index followed by 16x16 tile IDs.
    index = [i for x in range(512) for i in struct.unpack_from("<256H", indices, x * 1024)]
    lookup = {key: i for i, key in enumerate(sorted(set(index)))}
    if max(lookup) >= source["chunk_count"]:
        raise ValueError("Out-of-range terrain chunk")
    packed = bytearray(struct.pack("<131072H", *(lookup[i] for i in index)))
    used = set()
    for key in lookup:
        pos = key * stride
        if any(chunks[layer_size + pos:layer_size + pos + stride]):
            raise ValueError("New terrain layer detected. Check compositing before refreshing the viewer.")
        cells = chunks[pos:pos + stride]
        used.update(struct.unpack("<256H", cells))
        packed.extend(cells)

    # Tile IDs address the graphics sheet directly in this build. Preserve
    # those IDs and leave unused cells out of the artwork shipped to browsers.
    definitions = json.loads((raw / "tiles.json").read_text(encoding="utf-8-sig"))
    tiles = {row["id"]: row for row in definitions["tiles"]}
    issues = []
    atlas = _load_atlas_image(graphics / "tiles.json", "terrain", issues)
    if atlas is None:
        raise ValueError(issues)
    if atlas.width != COLUMNS * SIZE or max(used) >= COLUMNS * (atlas.height // SIZE):
        raise ValueError("Terrain IDs do not fit the client tileset")
    sheet = Image.new("RGB", (atlas.width, (max(used) // COLUMNS + 1) * SIZE))
    for key in used:
        if any(tiles[key][field]["w"] for field in ("base_override_frame", "overlay_frame")):
            raise ValueError(f"Check new terrain frame override for tile {key}")
        x, y = key % COLUMNS * SIZE, key // COLUMNS * SIZE
        cell = atlas.crop((x, y, x + SIZE, y + SIZE))
        if cell.getextrema()[3][0] != 255:
            raise ValueError(f"Unexpected transparency in terrain tile {key}")
        sheet.paste(cell, (x, y))
    png = io.BytesIO()
    sheet.save(png, format="PNG", optimize=True)
    return gzip.compress(packed, mtime=0), png.getvalue()


def build(raw: Path, graphics: Path, locale_file=None) -> None:
    world_path = ROOT / "data/replay-world.json"
    world = json.loads(world_path.read_text(encoding="utf-8"))
    issues = []
    atlas = _load_atlas_image(graphics / "avatars.json", "replay", issues)
    if atlas is None:
        raise ValueError(issues)
    frames = {}
    animations = {}
    types = {}
    # Client template IDs are scoped by entity type. Names and Codex IDs
    # are not unique keys, and some templates share the same artwork.
    for group in ("npcs", "monsters"):
        data = json.loads((raw / f"{group}.json").read_text(encoding="utf-8-sig"))
        records = {str(row["id"]): row for row in data[group]}
        animations[group] = {}
        for key, name in world[group].items():
            row = records[key]
            if row["name"] != name:
                raise ValueError(f"Unexpected {group} template {key}, expected {name}")
            if group == "monsters":
                label = TYPE_LABELS.get(row["mon_type"])
                if label and row["mon_type"]:
                    types.setdefault(name, set()).add("Humanoid" if label == "Human" else label)
            count = row.get("frame_count", row.get("animation_frame_count")) if row["animated"] else 1
            animations[group][key] = add_frames(row, count, frames)

    # First four columns match the Codex race portraits. The transformation
    # strip starts at x=400, with avatar 73 at y=896 (Hells Warden).
    races = ["Human", "Brimlock", "Dark Elf", "Komodan", "Orc", "Gnoll", "Elf", "Tundrian"]
    world["baseNames"] = [f"{race} {sex}" for race in races for sex in ("Male", "Female")]
    armor = json.loads((raw / "armors.json").read_text(encoding="utf-8-sig"))
    overrides = {i["avatar"] for g in armor["armors"] for i in g["items"]
                 if i["name"] and i["name"] != "Unused" and 17 <= i["avatar"] <= 77}
    overrides.add(57)  # Rune Warrior is also triggered by a full Rune loadout.
    for group, ids, column, offset in (
        ("players", range(len(world["baseNames"])), 0, 0),
        ("overrides", sorted(overrides), 25, 17),
    ):
        animations[group] = {}
        for key in ids:
            animations[group][str(key)] = [
                frames.setdefault(((column + i) * SIZE, (key - offset) * SIZE), len(frames))
                for i in range(4)
            ]
    world["types"] = {name: next(iter(labels)) for name, labels in types.items() if len(labels) == 1}
    world["perks"] = PERK_LABELS
    world["locales"] = load_locales(raw, world, locale_file)
    cells = [AtlasFrame(x, y, SIZE, SIZE) for x, y in frames]
    crops = _crop_frames(atlas, cells, "replay", issues)
    # Object coordinates refer to a different atlas. Append their cells so
    # existing character indices stay stable and playback needs one sheet.
    objects = json.loads((raw / "objecttypes.json").read_text(encoding="utf-8-sig"))
    object_atlas = _load_atlas_image(graphics / "objects.json", "replay objects", issues)
    if object_atlas is None:
        raise ValueError(issues)
    world["objects"] = {}
    animations["objects"] = {}
    object_frames = {}
    for row in objects["objecttypes"]:
        key = str(row["id"])
        world["objects"][key] = row["name"]
        count = (row["animation_frames"] or 1) if row["animated"] else 1
        animations["objects"][key] = add_frames(row, count, object_frames, len(crops))
    cells = [AtlasFrame(x, y, SIZE, SIZE) for x, y in object_frames]
    crops.extend(_crop_frames(object_atlas, cells, "replay objects", issues))
    if issues:
        raise ValueError(issues)
    # Dirt Demon briefly disappears underground. Preserve blank frames as
    # long as each animation contains visible artwork.
    for group, entries in animations.items():
        for key, indices in entries.items():
            if not any(crops[i].getbbox() for i in indices):
                raise ValueError(f"Missing artwork for {group} template {key}")
    # Only label a transformation if its artwork matches a named template.
    def art(indices):
        return tuple(crops[i].tobytes() for i in indices)

    labels = {}
    for group in ("monsters", "npcs"):
        for key, indices in animations[group].items():
            labels.setdefault(art(indices), set()).add(world[group][key])
    world["overrideNames"] = {}
    for key, indices in animations["overrides"].items():
        names = labels.get(art(indices), set())
        if len(names) == 1:
            world["overrideNames"][key] = next(iter(names))
    sheet = Image.new("RGBA", (COLUMNS * SIZE, ((len(crops) + COLUMNS - 1) // COLUMNS) * SIZE))
    for i, frame in enumerate(crops):
        sheet.paste(frame, (i % COLUMNS * SIZE, i // COLUMNS * SIZE))
    terrain, tiles = pack_terrain(raw, graphics)
    (ROOT / "data/replay-terrain.bin").write_bytes(terrain)
    (ROOT / "images/replay-tiles.png").write_bytes(tiles)
    world["terrainRevision"] = hashlib.sha256(terrain + tiles).hexdigest()[:12]
    sprite_path = ROOT / "images/replay-sprites.png"
    sheet.save(sprite_path, optimize=True)
    world["spriteRevision"] = hashlib.sha256(sprite_path.read_bytes()).hexdigest()[:12]
    world["sprites"] = animations
    # Keep each animation on one line in the reference data.
    source = json.dumps(world, indent=2, ensure_ascii=False)
    source = re.sub(r"\[\s*\d+(?:,\s*\d+)*\s*\]", lambda m: json.dumps(json.loads(m[0])), source)
    world_path.write_text(source + "\n", encoding="utf-8", newline="\n")
    print(f"Packed {len(crops)} frames for {sum(map(len, animations.values()))} replay templates.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("raw", type=Path)
    parser.add_argument("graphics", type=Path)
    parser.add_argument("--locales", type=Path, help="Project Rogue Map data/locales.json for locale names")
    args = parser.parse_args()
    build(args.raw, args.graphics, args.locales)
