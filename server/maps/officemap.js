// 🗺️ MAP GEDUNG — gambar sendiri pakai ASCII!
// Aturan: jaga panjang baris tetap sama (30 karakter), atau parser akan pad dengan '#'

const RAW = [
    "##############################", // 0
    "#PPPP#..N..#......r.......B..#", // 1
    "#....#.....#.................#", // 2
    "#..........#.................#", // 3  (pintu kamar spawn)
    "#....#.....#.................#", // 4
    "####.###.###.#######.#########", // 5  (pintu-pintu kamar atas)
    "#............................#", // 6  KORIDOR
    "#.........................E..#", // 7  KORIDOR + EXIT
    "#............................#", // 8  KORIDOR
    "###.######.########.####.#####", // 9
    "#..b.#....F....#......K......#", // 10
    "#....#.........#.............#", // 11
    "#....#.........#.............#", // 12
    "#.B..#.........#.....y.......#", // 13
    "##.########################.##", // 14
    "#............................#", // 15 KORIDOR BAWAH
    "#............M...............#", // 16 (sarang monster)
    "#............................#", // 17
    "#............................#", // 18
    "##############################", // 19
];

const TILE = 50;

function parse() {
    const rows = RAW.length;
    const cols = Math.max(...RAW.map(r => r.length));

    const walls = [];
    const spawns = [];
    const items = [];
    const puzzles = {};
    let monsterSpawn = { x: 700, y: 850 };

    RAW.forEach((row, ty) => {
        for (let tx = 0; tx < cols; tx++) {
            const ch = row[tx] || '#';
            const x = tx * TILE + TILE / 2;
            const y = ty * TILE + TILE / 2;

            switch (ch) {
                case '#': walls.push([tx, ty]); break;
                case 'P': spawns.push({ x, y }); break;
                case 'M': monsterSpawn = { x, y }; break;
                case 'F': puzzles.fusebox = { x, y }; break;
                case 'E': puzzles.exit_door = { x, y }; break;
                case 'N':
                    items.push({
                        id: 'note_' + ty + '_' + tx, type: 'note', x, y, name: 'Note',
                        content: 'Urutan fuse: MERAH -> BIRU -> KUNING'
                    });
                    break;
                case 'r': items.push({ id: 'fuse_red', type: 'fuse', color: 'red', x, y, name: 'Red Fuse' }); break;
                case 'b': items.push({ id: 'fuse_blue', type: 'fuse', color: 'blue', x, y, name: 'Blue Fuse' }); break;
                case 'y': items.push({ id: 'fuse_yellow', type: 'fuse', color: 'yellow', x, y, name: 'Yellow Fuse' }); break;
                case 'K': items.push({ id: 'key_exit', type: 'key', x, y, name: 'Exit Key' }); break;
                case 'B': items.push({ id: 'battery_' + ty + '_' + tx, type: 'battery', x, y, name: 'Battery' }); break;
            }
        }
    });

    return {
        tileSize: TILE, cols, rows,
        walls, spawns, items, puzzles, monsterSpawn,
        // Rute patrol monster (tile terbuka)
        patrolPoints: [[14, 7], [3, 7], [10, 11], [22, 12], [14, 16], [24, 7]]
            .map(([tx, ty]) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }))
    };
}

module.exports = parse();